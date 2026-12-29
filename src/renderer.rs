use crate::{
    audio::Loudness,
    media,
    model::{Clip, ClipType, Manifest},
    process,
    project::{ProjectSnapshot, safe_path},
    server::{self, CaptureSink},
};
use anyhow::{Context, Result, bail};
use chromiumoxide::{
    Browser,
    browser::BrowserConfig,
    cdp::{
        browser_protocol::{
            page::{CaptureScreenshotFormat, CaptureScreenshotParams},
            target::{CreateBrowserContextParams, CreateTargetParams},
        },
        js_protocol::runtime::EvaluateParams,
    },
    error::CdpError,
    handler::viewport::Viewport,
    page::{Page, ScreenshotParams},
};
use futures::StreamExt;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    path::{Path, PathBuf},
    process::Stdio,
    sync::Arc,
    time::{Duration, Instant},
};
use tokio::io::AsyncWriteExt;
use tokio_util::sync::CancellationToken;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    pub id: String,
    pub status: String,
    pub stage: String,
    pub completed: u64,
    pub total: u64,
    pub output: String,
    pub error: Option<String>,
}
pub type ProgressFn = Arc<dyn Fn(&str, u64, u64) + Send + Sync>;
/// Sees each finished PNG on its way to the encoder.
pub type FrameFn = Arc<dyn Fn(u64, &[u8]) + Send + Sync>;

const CHROME_ARGS: [&str; 9] = [
    "--force-color-profile=srgb",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-sync",
    "--no-first-run",
    "--mute-audio",
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
    "--ignore-gpu-blocklist",
];

async fn launch_chrome(
    width: u32,
    height: u32,
) -> Result<(
    Browser,
    tokio::task::JoinHandle<()>,
    tempfile::TempDir,
    Option<u32>,
)> {
    let profile = tempfile::Builder::new()
        .prefix("superint-chrome-")
        .tempdir()?;
    let config = BrowserConfig::builder()
        .chrome_executable(process::chrome()?)
        .user_data_dir(profile.path())
        .new_headless_mode()
        .window_size(width, height)
        .viewport(Viewport {
            width,
            height,
            device_scale_factor: Some(1.0),
            ..Default::default()
        })
        .launch_timeout(Duration::from_secs(30))
        .request_timeout(Duration::from_secs(45))
        .args(CHROME_ARGS)
        .build()
        .map_err(anyhow::Error::msg)?;
    let (mut browser, mut handler) = Browser::launch(config)
        .await
        .context("Could not launch rendering browser")?;
    let pid = browser.get_mut_child().and_then(|c| c.inner.id());
    let handler = tokio::spawn(async move {
        while let Some(result) = handler.next().await {
            if result.is_err() {
                break;
            }
        }
    });
    Ok((browser, handler, profile, pid))
}

async fn open_ready_page(
    browser: &Browser,
    preview_url: &str,
    width: u32,
    height: u32,
    isolated: bool,
) -> Result<Page> {
    let url = format!("{preview_url}/player.html?capture=1");
    let page = if isolated {
        // Each BrowserContext gets its own V8 renderer process so workers run in parallel across
        // CPU cores while sharing one Chrome launch, one GPU process, and one preview server.
        let ctx = browser
            .create_browser_context(CreateBrowserContextParams::default())
            .await?;
        browser
            .new_page(
                CreateTargetParams::builder()
                    .url(url)
                    .width(width as i64)
                    .height(height as i64)
                    .browser_context_id(ctx)
                    .new_window(true)
                    .build()
                    .map_err(anyhow::Error::msg)?,
            )
            .await?
    } else {
        browser.new_page(url).await?
    };
    eval(
        &page,
        "(async()=>{await window.__superint.ready;return window.__superint.getState()})()",
    )
    .await?;
    Ok(page)
}

async fn shutdown_browser(
    mut browser: Browser,
    handler: tokio::task::JoinHandle<()>,
    pid: Option<u32>,
) {
    let _ = browser.kill().await;
    if let Some(pid) = pid
        && browser.try_wait().ok().flatten().is_none()
    {
        process::kill_tree(pid).await;
    }
    handler.abort();
}

pub struct Capture {
    browser: Browser,
    pub page: Page,
    handler: tokio::task::JoinHandle<()>,
    _profile: tempfile::TempDir,
    preview: server::PreviewHandle,
    pid: Option<u32>,
}
impl Capture {
    pub async fn open(root: PathBuf, manifest: Manifest) -> Result<Self> {
        let preview = server::start_preview(root, Some(manifest.clone()), None).await?;
        let (browser, handler, profile, pid) =
            launch_chrome(manifest.width, manifest.height).await?;
        match open_ready_page(
            &browser,
            &preview.url,
            manifest.width,
            manifest.height,
            false,
        )
        .await
        {
            Ok(page) => Ok(Self {
                browser,
                page,
                handler,
                _profile: profile,
                preview,
                pid,
            }),
            Err(error) => {
                shutdown_browser(browser, handler, pid).await;
                preview.stop();
                Err(error)
            }
        }
    }
    pub async fn frame(&self, frame: u64) -> Result<Vec<u8>> {
        Ok(self.frame_state(frame, false).await?.0)
    }
    /// Seek and capture one frame; returns the image (PNG, or JPEG for measuring only) and the
    /// player state of that frame, which carries the actors the scenes reported.
    pub async fn frame_state(&self, frame: u64, jpeg: bool) -> Result<(Vec<u8>, Value)> {
        capture_page_state(&self.page, frame, jpeg).await
    }
    pub async fn close(self) {
        shutdown_browser(self.browser, self.handler, self.pid).await;
        self.preview.stop();
    }
}

/// One shared preview server + `workers` parallel Chrome processes (each with its own V8 and GPU
/// process so WebGL2, Canvas2D, and screenshot capture scale linearly across cores).
struct CapturePool {
    browsers: Vec<Browser>,
    pages: Vec<Page>,
    handlers: Vec<tokio::task::JoinHandle<()>>,
    _profiles: Vec<tempfile::TempDir>,
    pids: Vec<Option<u32>>,
    preview: server::PreviewHandle,
    sink: CaptureSink,
    width: u32,
    height: u32,
}

impl CapturePool {
    async fn open(root: PathBuf, manifest: Manifest, initial_workers: usize) -> Result<Self> {
        let sink = CaptureSink::new();
        let preview =
            server::start_preview_with_sink(root, Some(manifest.clone()), None, Some(sink.clone()))
                .await?;
        let mut pool = Self {
            browsers: Vec::new(),
            pages: Vec::new(),
            handlers: Vec::new(),
            _profiles: Vec::new(),
            pids: Vec::new(),
            preview,
            sink,
            width: manifest.width,
            height: manifest.height,
        };
        if let Err(error) = pool.ensure_workers(initial_workers.max(1)).await {
            pool.close().await;
            return Err(error);
        }
        Ok(pool)
    }

    async fn ensure_workers(&mut self, target: usize) -> Result<()> {
        if self.pages.len() >= target {
            return Ok(());
        }
        let extra = target - self.pages.len();
        let url = self.preview.url.clone();
        let (w, h) = (self.width, self.height);
        let opened = futures::future::join_all((0..extra).map(|_| {
            let url = url.clone();
            async move {
                let (browser, handler, profile, pid) = launch_chrome(w, h).await?;
                match open_ready_page(&browser, &url, w, h, false).await {
                    Ok(page) => Ok((browser, page, handler, profile, pid)),
                    Err(error) => {
                        shutdown_browser(browser, handler, pid).await;
                        Err(error)
                    }
                }
            }
        }))
        .await;
        let mut failure = None;
        for res in opened {
            match res {
                Ok((browser, page, handler, profile, pid)) => {
                    self.browsers.push(browser);
                    self.pages.push(page);
                    self.handlers.push(handler);
                    self._profiles.push(profile);
                    self.pids.push(pid);
                }
                Err(error) => failure = failure.or(Some(error)),
            }
        }
        if let Some(error) = failure {
            return Err(error);
        }
        Ok(())
    }

    async fn browser_version(&self) -> String {
        if let Some(browser) = self.browsers.first() {
            browser
                .version()
                .await
                .map(|v| v.product)
                .unwrap_or_default()
        } else {
            String::new()
        }
    }

    async fn close(self) {
        futures::future::join_all(
            self.browsers
                .into_iter()
                .zip(self.handlers)
                .zip(self.pids)
                .map(|((browser, handler), pid)| shutdown_browser(browser, handler, pid)),
        )
        .await;
        self.preview.stop();
    }
}

async fn capture_page_state(page: &Page, frame: u64, jpeg: bool) -> Result<(Vec<u8>, Value)> {
    let seek = format!(
        "(async()=>{{await window.__superint.seek({frame});return window.__superint.getState()}})()"
    );
    let state = eval(page, &seek)
        .await
        .with_context(|| format!("Frame {frame} failed"))?;
    if state["errors"].as_array().is_some_and(|e| !e.is_empty()) {
        bail!("Runtime frame {frame}: {}", state["errors"]);
    }
    let cdp_params = if jpeg {
        CaptureScreenshotParams::builder()
            .format(CaptureScreenshotFormat::Jpeg)
            .quality(80)
    } else {
        CaptureScreenshotParams::builder()
            .format(CaptureScreenshotFormat::Png)
            .optimize_for_speed(true)
    };
    let params = ScreenshotParams {
        cdp_params: cdp_params.build(),
        full_page: Some(false),
        omit_background: None,
    };
    let image = page.screenshot(params).await?;
    Ok((image, state))
}

pub async fn eval(page: &Page, expression: &str) -> Result<Value> {
    eval_with_timeout(page, expression, Duration::from_secs(45)).await
}

async fn eval_with_timeout(page: &Page, expression: &str, timeout: Duration) -> Result<Value> {
    let params = EvaluateParams::builder()
        .expression(expression)
        .await_promise(true)
        .return_by_value(true)
        .build()
        .map_err(anyhow::Error::msg)?;
    let answer = tokio::time::timeout(timeout, page.evaluate(params))
        .await
        .context("Scene readiness timed out")?;
    match answer {
        Ok(value) => Ok(value.into_value()?),
        Err(CdpError::JavascriptException(details)) => {
            let said = details
                .exception
                .as_ref()
                .and_then(|thrown| thrown.description.as_deref())
                .unwrap_or(&details.text);
            bail!("{}", plain_exception(said))
        }
        Err(error) => Err(error.into()),
    }
}

/// What the page threw, in its own words: without the browser's wrapping, the player's own
/// stack and the preview server's address, so a project file reads as its path.
fn plain_exception(said: &str) -> String {
    let said = said.strip_prefix("Uncaught (in promise) ").unwrap_or(said);
    let said = said.strip_prefix("Error: ").unwrap_or(said);
    said.lines()
        .filter(|line| {
            !(line.trim_start().starts_with("at ") && line.contains("/runtime/player.js"))
        })
        .map(without_server)
        .collect::<Vec<_>>()
        .join("\n")
}

fn without_server(line: &str) -> String {
    const SERVER: &str = "http://127.0.0.1:";
    let (mut plain, mut rest) = (String::new(), line);
    while let Some(at) = rest.find(SERVER) {
        plain.push_str(&rest[..at]);
        let path = rest[at + SERVER.len()..].trim_start_matches(|c: char| c.is_ascii_digit());
        rest = path.strip_prefix("/asset/").unwrap_or(path);
    }
    plain + rest
}

/// Video codecs `render` can write. x265 (HEVC) is the default: about half the file size of x264
/// at the same look; x264 (H.264) plays everywhere, also where HEVC needs an extension.
pub const CODECS: [&str; 2] = ["x265", "x264"];
pub const DEFAULT_CODEC: &str = "x265";

/// Browsers that capture in parallel by default. Chrome's PNG encoding is CPU-bound; half the
/// logical cores measured best (8 on a 16-thread CPU), more only queue for the same cores.
pub fn default_workers() -> usize {
    std::thread::available_parallelism()
        .map_or(1, |n| n.get() / 2)
        .clamp(1, 8)
}

#[allow(clippy::too_many_arguments)]
pub async fn render(
    snapshot: ProjectSnapshot,
    output: PathBuf,
    quality: &str,
    codec: &str,
    overwrite: bool,
    master: Option<PathBuf>,
    workers: Option<usize>,
    cancel: CancellationToken,
    progress: ProgressFn,
) -> Result<Value> {
    render_watched(
        snapshot, output, quality, codec, overwrite, master, workers, cancel, progress, None,
    )
    .await
}

/// `render`, and every finished frame also passes `watch` (Studio's live picture).
#[allow(clippy::too_many_arguments)]
pub async fn render_watched(
    snapshot: ProjectSnapshot,
    output: PathBuf,
    quality: &str,
    codec: &str,
    overwrite: bool,
    master: Option<PathBuf>,
    workers: Option<usize>,
    cancel: CancellationToken,
    progress: ProgressFn,
    watch: Option<FrameFn>,
) -> Result<Value> {
    if !snapshot.manifest.width.is_multiple_of(2) || !snapshot.manifest.height.is_multiple_of(2) {
        bail!("MP4 export requires even width and height; adjust project dimensions");
    }
    if !CODECS.contains(&codec) {
        bail!("Codec must be one of {}", CODECS.join(", "));
    }
    if cancel.is_cancelled() {
        bail!("cancelled");
    }
    if output.exists() && !overwrite {
        bail!("Output exists; choose another name or pass --overwrite");
    }
    let errors = media::validate_media(&snapshot.root, &snapshot.manifest).await;
    if !errors.is_empty() {
        bail!("Media validation failed: {}", json!(errors));
    }
    let audio_plan = AudioPlan::prepare(&snapshot, master.as_deref()).await?;
    let parent = output
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    std::fs::create_dir_all(parent)?;
    let work = tempfile::Builder::new()
        .prefix(".superint-render-")
        .tempdir_in(parent)?;
    let final_path = work.path().join("complete.mp4");
    let total = snapshot.manifest.duration_frames;
    let started = Instant::now();
    progress("Preparing browser", 0, total);
    let requested_workers = workers
        .unwrap_or_else(default_workers)
        .clamp(1, total.max(1) as usize);
    // Start with up to 4 Chrome workers immediately (optimal for WebCodecs GPU encoding and fast
    // cold-start); PNG fallback scales up to `requested_workers` if needed.
    let initial_workers = workers.map_or_else(
        || requested_workers.min(4),
        |w| w.clamp(1, total.max(1) as usize),
    );
    let mut pool = CapturePool::open(
        snapshot.root.clone(),
        snapshot.manifest.clone(),
        initial_workers,
    )
    .await?;
    let browser_version = pool.browser_version().await;
    let result = async {
        let manifest = &snapshot.manifest;
        let allow_fast = std::env::var("SUPERINT_GPU_CAPTURE").ok().as_deref() != Some("0");
        let probe = if allow_fast {
            eval(
                &pool.pages[0],
                &format!(
                    "window.__superint.probeFastPath({}, {})",
                    serde_json::to_string(codec)?,
                    serde_json::to_string(quality)?
                ),
            )
            .await
            .ok()
        } else {
            None
        };
        let fast_mode = probe
            .as_ref()
            .filter(|v| v["fast"] == true)
            .and_then(|v| v["mode"].as_str())
            .unwrap_or("png");
        let (pipeline, encoder_name, active_workers) = if fast_mode == "webcodecs" {
            let wc_workers = initial_workers;
            match encode_webcodecs_pool(
                &pool,
                wc_workers,
                manifest,
                &audio_plan,
                work.path(),
                &final_path,
                codec,
                quality,
                &cancel,
                &progress,
                watch.as_ref(),
            )
            .await
            {
                Ok(wc_codec) => ("gpu-webcodecs", wc_codec, wc_workers),
                Err(error) if format!("{error:#}").contains("__SUPERINT_FALLBACK__") => {
                    let png_workers = if total <= 180 {
                        pool.pages.len()
                    } else {
                        requested_workers
                    };
                    pool.ensure_workers(png_workers).await?;
                    let encoder_spec = resolve_encoder(codec, quality == "draft").await;
                    encode_png_pool(
                        &pool.pages[..png_workers],
                        manifest,
                        &audio_plan,
                        &final_path,
                        &encoder_spec,
                        &cancel,
                        &progress,
                        watch.as_ref(),
                    )
                    .await?;
                    ("png", encoder_spec.name.to_string(), png_workers)
                }
                Err(error) => return Err(error),
            }
        } else if fast_mode == "gpu-yuv" {
            pool.ensure_workers(requested_workers).await?;
            let encoder_spec = resolve_encoder(codec, quality == "draft").await;
            match encode_gpu_yuv(
                &pool,
                requested_workers,
                manifest,
                &audio_plan,
                &final_path,
                &encoder_spec,
                &cancel,
                &progress,
                watch.as_ref(),
            )
            .await
            {
                Ok(()) => ("gpu-yuv", encoder_spec.name.to_string(), requested_workers),
                Err(error) if format!("{error:#}").contains("__SUPERINT_FALLBACK__") => {
                    encode_png_pool(
                        &pool.pages[..requested_workers],
                        manifest,
                        &audio_plan,
                        &final_path,
                        &encoder_spec,
                        &cancel,
                        &progress,
                        watch.as_ref(),
                    )
                    .await?;
                    ("png", encoder_spec.name.to_string(), requested_workers)
                }
                Err(error) => return Err(error),
            }
        } else {
            let png_workers = if total <= 180 {
                pool.pages.len()
            } else {
                requested_workers
            };
            pool.ensure_workers(png_workers).await?;
            let encoder_spec = resolve_encoder(codec, quality == "draft").await;
            encode_png_pool(
                &pool.pages[..png_workers],
                manifest,
                &audio_plan,
                &final_path,
                &encoder_spec,
                &cancel,
                &progress,
                watch.as_ref(),
            )
            .await?;
            ("png", encoder_spec.name.to_string(), png_workers)
        };
        progress("Verifying output", total, total);
        let verified = verify(&final_path, manifest).await?;
        // Every film has a soundtrack, a silent one when nothing is to be heard.
        let has_audio = verified["streams"]
            .as_array()
            .is_some_and(|s| s.iter().any(|s| s["codec_type"] == "audio"));
        if !has_audio {
            bail!("The export has no audio stream");
        }
        let loudness = if matches!(audio_plan, AudioPlan::Silent) {
            Loudness {
                integrated_lufs: crate::mix::SILENCE_LUFS,
                true_peak_db: -200.0,
                range_lu: 0.0,
                peak_to_loudness_db: 0.0,
            }
        } else {
            crate::mix::measure(&final_path).await?
        };
        if cancel.is_cancelled() {
            bail!("cancelled");
        }
        if output.exists() && !overwrite {
            bail!("Output appeared during render; refusing overwrite");
        }
        let byte_count = tokio::fs::metadata(&final_path).await?.len();
        publish_atomic(&final_path, &output, parent, overwrite)?;
        Ok(json!({
            "output": crate::project::without_verbatim(&output),
            "frames": total,
            "seconds": started.elapsed().as_secs_f64(),
            "workers": active_workers,
            "codec": codec,
            "encoder": encoder_name,
            "pipeline": pipeline,
            "fps": manifest.fps,
            "width": manifest.width,
            "height": manifest.height,
            "revision": snapshot.revision,
            "browser": browser_version,
            "bytes": byte_count,
            "audio": loudness,
            "silent": loudness.integrated_lufs <= crate::mix::SILENCE_LUFS,
        }))
    }
    .await;
    pool.close().await;
    result
}

/// Zero-copy atomic publish on the same filesystem, falling back to temp-copy if cross-device.
fn publish_atomic(source: &Path, output: &Path, parent: &Path, overwrite: bool) -> Result<()> {
    if overwrite {
        if std::fs::rename(source, output).is_ok() {
            return Ok(());
        }
    } else if std::fs::hard_link(source, output).is_ok() {
        return Ok(());
    } else if output.exists() {
        bail!("Output appeared during render; refusing overwrite");
    }
    let mut prepared = tempfile::NamedTempFile::new_in(parent)?;
    std::io::copy(&mut std::fs::File::open(source)?, prepared.as_file_mut())?;
    prepared.as_file_mut().sync_all()?;
    if overwrite {
        prepared.persist(output).map_err(|e| e.error)?;
    } else {
        prepared.persist_noclobber(output).map_err(|e| e.error)?;
    }
    Ok(())
}

/// Written into every exported MP4, so players and platforms can see how the film was made.
/// Voice and music usually come from generative models; the EU AI Act asks for such content
/// to be recognisable, and the IPTC term is the common machine-readable way to say it.
const PROVENANCE: [&str; 4] = [
    "-metadata",
    concat!(
        "comment=Made with Superint Video (https://github.com/marlonka/superint-video). ",
        "Picture written as code with an AI coding agent; voice and music may be AI-generated. ",
        "IPTC digital source type: compositeWithTrainedAlgorithmicMedia"
    ),
    "-metadata",
    "description=Contains AI-generated or AI-assisted content (Superint Video)",
];

/// Browser pixels are full-range sRGB; the film is limited-range BT.709, tagged as such. zscale
/// (zimg) undoes the sRGB curve and puts BT.1886's in its place, gamma 2.4.
const COLOUR: &str = concat!(
    "format=gbrp,zscale=matrixin=gbr:transferin=iec61966-2-1:primariesin=709:rangein=full",
    ":matrix=709:transfer=709:primaries=709:range=limited,format=yuv420p"
);

/// One channel from the sRGB curve to gamma 2.4, as zscale converts it, for `lutrgb`.
macro_rules! srgb_to_bt1886 {
    () => {
        "'st(0,val/255);st(1,if(lte(ld(0),0.04045),ld(0)/12.92,pow((ld(0)+0.055)/1.055,2.4)));255*pow(ld(1),1/2.4)'"
    };
}

/// The same for an FFmpeg built without zimg, such as Homebrew's on a Mac: the curve through a
/// table, then FFmpeg's own scaler for the matrix and the range. Within one level of zscale.
const COLOUR_WITHOUT_ZSCALE: &str = concat!(
    "format=rgb24,lutrgb=r=",
    srgb_to_bt1886!(),
    ":g=",
    srgb_to_bt1886!(),
    ":b=",
    srgb_to_bt1886!(),
    ",scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
);

/// Whether this FFmpeg has the zscale filter. Asked once a run.
async fn has_zscale() -> bool {
    static ANSWER: tokio::sync::OnceCell<bool> = tokio::sync::OnceCell::const_new();
    *ANSWER
        .get_or_init(|| async {
            process::command(process::binary("ffmpeg"))
                .args(["-hide_banner", "-filters"])
                .output()
                .await
                .is_ok_and(|output| lists_zscale(&String::from_utf8_lossy(&output.stdout)))
        })
        .await
}

/// `ffmpeg -filters` writes a filter's flags, then its name: ` ... zscale  V->V  Apply …`.
fn lists_zscale(filters: &str) -> bool {
    filters
        .lines()
        .any(|line| line.split_whitespace().nth(1) == Some("zscale"))
}

#[derive(Clone)]
struct EncoderSpec {
    name: &'static str,
    args: &'static [&'static str],
}

/// Probes whether a hardware video encoder actually initializes on this machine (1-frame test).
async fn probe_hw_encoder(encoder: &str) -> bool {
    let mut cmd = process::command(process::binary("ffmpeg"));
    cmd.args([
        "-v",
        "error",
        "-nostdin",
        "-f",
        "lavfi",
        "-i",
        "color=black:size=256x256:rate=30:duration=0.04",
        "-frames:v",
        "1",
        "-pix_fmt",
        "yuv420p",
        "-c:v",
        encoder,
        "-f",
        "null",
        "-",
    ]);
    tokio::time::timeout(Duration::from_secs(6), cmd.output())
        .await
        .ok()
        .and_then(std::result::Result::ok)
        .is_some_and(|out| out.status.success())
}

async fn detect_hw(codec: &str) -> Option<&'static str> {
    if std::env::var("SUPERINT_HW_ENCODE").ok().as_deref() == Some("0") {
        return None;
    }
    static HEVC_HW: tokio::sync::OnceCell<Option<&'static str>> =
        tokio::sync::OnceCell::const_new();
    static H264_HW: tokio::sync::OnceCell<Option<&'static str>> =
        tokio::sync::OnceCell::const_new();
    if codec == "x264" {
        *H264_HW
            .get_or_init(|| async {
                let candidates: &[&'static str] = if cfg!(target_os = "macos") {
                    &["h264_videotoolbox"]
                } else {
                    &["h264_nvenc", "h264_qsv", "h264_amf"]
                };
                for &enc in candidates {
                    if probe_hw_encoder(enc).await {
                        return Some(enc);
                    }
                }
                None
            })
            .await
    } else {
        *HEVC_HW
            .get_or_init(|| async {
                let candidates: &[&'static str] = if cfg!(target_os = "macos") {
                    &["hevc_videotoolbox"]
                } else {
                    &["hevc_nvenc", "hevc_qsv", "hevc_amf"]
                };
                for &enc in candidates {
                    if probe_hw_encoder(enc).await {
                        return Some(enc);
                    }
                }
                None
            })
            .await
    }
}

async fn resolve_encoder(codec: &str, draft: bool) -> EncoderSpec {
    if let Some(hw) = detect_hw(codec).await {
        return match (hw, draft) {
            ("hevc_nvenc", true) => EncoderSpec {
                name: "hevc_nvenc",
                args: &[
                    "-c:v",
                    "hevc_nvenc",
                    "-preset",
                    "p1",
                    "-rc",
                    "vbr",
                    "-cq",
                    "28",
                    "-b:v",
                    "0",
                    "-tag:v",
                    "hvc1",
                ],
            },
            ("hevc_nvenc", false) => EncoderSpec {
                name: "hevc_nvenc",
                args: &[
                    "-c:v",
                    "hevc_nvenc",
                    "-preset",
                    "p4",
                    "-tune",
                    "hq",
                    "-rc",
                    "vbr",
                    "-cq",
                    "22",
                    "-b:v",
                    "0",
                    "-tag:v",
                    "hvc1",
                ],
            },
            ("h264_nvenc", true) => EncoderSpec {
                name: "h264_nvenc",
                args: &[
                    "-c:v",
                    "h264_nvenc",
                    "-preset",
                    "p1",
                    "-rc",
                    "vbr",
                    "-cq",
                    "25",
                    "-b:v",
                    "0",
                ],
            },
            ("h264_nvenc", false) => EncoderSpec {
                name: "h264_nvenc",
                args: &[
                    "-c:v",
                    "h264_nvenc",
                    "-preset",
                    "p4",
                    "-tune",
                    "hq",
                    "-rc",
                    "vbr",
                    "-cq",
                    "19",
                    "-b:v",
                    "0",
                ],
            },
            ("hevc_videotoolbox", true) => EncoderSpec {
                name: "hevc_videotoolbox",
                args: &["-c:v", "hevc_videotoolbox", "-q:v", "50", "-tag:v", "hvc1"],
            },
            ("hevc_videotoolbox", false) => EncoderSpec {
                name: "hevc_videotoolbox",
                args: &["-c:v", "hevc_videotoolbox", "-q:v", "68", "-tag:v", "hvc1"],
            },
            ("h264_videotoolbox", true) => EncoderSpec {
                name: "h264_videotoolbox",
                args: &["-c:v", "h264_videotoolbox", "-q:v", "55"],
            },
            ("h264_videotoolbox", false) => EncoderSpec {
                name: "h264_videotoolbox",
                args: &["-c:v", "h264_videotoolbox", "-q:v", "72"],
            },
            ("hevc_qsv", true) => EncoderSpec {
                name: "hevc_qsv",
                args: &[
                    "-c:v",
                    "hevc_qsv",
                    "-global_quality",
                    "28",
                    "-tag:v",
                    "hvc1",
                ],
            },
            ("hevc_qsv", false) => EncoderSpec {
                name: "hevc_qsv",
                args: &[
                    "-c:v",
                    "hevc_qsv",
                    "-global_quality",
                    "21",
                    "-tag:v",
                    "hvc1",
                ],
            },
            ("h264_qsv", true) => EncoderSpec {
                name: "h264_qsv",
                args: &["-c:v", "h264_qsv", "-global_quality", "25"],
            },
            ("h264_qsv", false) => EncoderSpec {
                name: "h264_qsv",
                args: &["-c:v", "h264_qsv", "-global_quality", "19"],
            },
            ("hevc_amf", true) => EncoderSpec {
                name: "hevc_amf",
                args: &[
                    "-c:v", "hevc_amf", "-rc", "cqp", "-qp_i", "28", "-qp_p", "28", "-tag:v",
                    "hvc1",
                ],
            },
            ("hevc_amf", false) => EncoderSpec {
                name: "hevc_amf",
                args: &[
                    "-c:v", "hevc_amf", "-rc", "cqp", "-qp_i", "21", "-qp_p", "21", "-tag:v",
                    "hvc1",
                ],
            },
            ("h264_amf", true) => EncoderSpec {
                name: "h264_amf",
                args: &[
                    "-c:v", "h264_amf", "-rc", "cqp", "-qp_i", "25", "-qp_p", "25",
                ],
            },
            ("h264_amf", false) => EncoderSpec {
                name: "h264_amf",
                args: &[
                    "-c:v", "h264_amf", "-rc", "cqp", "-qp_i", "19", "-qp_p", "19",
                ],
            },
            _ => software_encoder(codec, draft),
        };
    }
    software_encoder(codec, draft)
}

fn software_encoder(codec: &str, draft: bool) -> EncoderSpec {
    match (codec, draft) {
        ("x264", true) => EncoderSpec {
            name: "libx264",
            args: &["-c:v", "libx264", "-preset", "ultrafast", "-crf", "25"],
        },
        ("x264", false) => EncoderSpec {
            name: "libx264",
            args: &["-c:v", "libx264", "-preset", "fast", "-crf", "18"],
        },
        (_, true) => EncoderSpec {
            name: "libx265",
            args: &[
                "-c:v",
                "libx265",
                "-preset",
                "ultrafast",
                "-crf",
                "28",
                "-tag:v",
                "hvc1",
                "-x265-params",
                "log-level=error",
            ],
        },
        (_, false) => EncoderSpec {
            name: "libx265",
            args: &[
                "-c:v",
                "libx265",
                "-preset",
                "medium",
                "-crf",
                "20",
                "-tag:v",
                "hvc1",
                "-x265-params",
                "log-level=error",
            ],
        },
    }
}

enum AudioPlan {
    Master(PathBuf),
    Clips(Vec<(Clip, PathBuf, bool)>),
    Silent,
}

impl AudioPlan {
    async fn prepare(snapshot: &ProjectSnapshot, master: Option<&Path>) -> Result<Self> {
        if let Some(master) = master {
            if !master.is_file() {
                bail!(
                    "Audio master {} does not exist; run superint-video mix",
                    master.display()
                );
            }
            return Ok(Self::Master(master.to_path_buf()));
        }
        let manifest = &snapshot.manifest;
        let mut clips = Vec::new();
        for clip in &manifest.clips {
            let track = manifest
                .tracks
                .iter()
                .find(|t| t.id == clip.track)
                .context("Missing track")?;
            if clip.hidden
                || clip.muted
                || track.hidden
                || track.muted
                || !(clip.clip_type == ClipType::Audio
                    || (clip.clip_type == ClipType::Video && clip.include_audio))
            {
                continue;
            }
            let path = safe_path(&snapshot.root, &clip.src)?;
            let info = media::probe(&path).await?;
            let audio = info["streams"]
                .as_array()
                .and_then(|s| s.iter().find(|s| s["codec_type"] == "audio"));
            if let Some(stream) = audio {
                clips.push((clip.clone(), path, stream["channels"].as_u64() == Some(1)));
            }
        }
        if clips.is_empty() {
            Ok(Self::Silent)
        } else {
            Ok(Self::Clips(clips))
        }
    }

    fn apply(
        &self,
        cmd: &mut tokio::process::Command,
        manifest: &Manifest,
        video_filter: Option<&str>,
    ) {
        let duration = manifest.fps.seconds(manifest.duration_frames);
        match self {
            Self::Master(master) => {
                cmd.arg("-i").arg(master);
                if let Some(vf) = video_filter {
                    cmd.args(["-vf", vf]);
                }
                cmd.args([
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a:0",
                    "-af",
                    &format!("apad,atrim=duration={duration:.9}"),
                    "-c:a",
                    "aac",
                    "-b:a",
                    "256k",
                    "-ar",
                    "48000",
                ]);
            }
            Self::Silent => {
                cmd.args(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]);
                if let Some(vf) = video_filter {
                    cmd.args(["-vf", vf]);
                }
                cmd.args([
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a:0",
                    "-af",
                    &format!("atrim=duration={duration:.9}"),
                    "-c:a",
                    "aac",
                    "-b:a",
                    "192k",
                    "-ar",
                    "48000",
                ]);
            }
            Self::Clips(clips) => {
                for (_, path, _) in clips {
                    cmd.arg("-i").arg(path);
                }
                let mut filters = Vec::new();
                let video_map = if let Some(vf) = video_filter {
                    filters.push(format!("[0:v:0]{vf}[vout]"));
                    "[vout]"
                } else {
                    "0:v:0"
                };
                for (i, (clip, _, mono)) in clips.iter().enumerate() {
                    let start = manifest.fps.seconds(clip.source_offset_frames);
                    let clip_dur = manifest.fps.seconds(clip.duration_frames);
                    let delay = (manifest.fps.seconds(clip.start_frame) * 48000.0).round() as u64;
                    let mut filter = format!(
                        "[{}:a]atrim=start={start:.9}:duration={clip_dur:.9},asetpts=PTS-STARTPTS,aresample=48000,volume={:.9}",
                        i + 1,
                        clip.gain
                    );
                    if clip.fade_in_frames > 0 {
                        filter += &format!(
                            ",afade=t=in:st=0:d={:.9}",
                            manifest.fps.seconds(clip.fade_in_frames)
                        );
                    }
                    if clip.fade_out_frames > 0 {
                        let fade = manifest.fps.seconds(clip.fade_out_frames);
                        filter += &format!(",afade=t=out:st={:.9}:d={fade:.9}", clip_dur - fade);
                    }
                    filter += if *mono {
                        ",pan=stereo|c0=c0|c1=c0"
                    } else {
                        ",aformat=channel_layouts=stereo"
                    };
                    filter += &format!(",adelay={delay}S:all=1[a{i}]");
                    filters.push(filter);
                }
                let labels = (0..clips.len())
                    .map(|i| format!("[a{i}]"))
                    .collect::<String>();
                let inputs = clips.len();
                filters.push(format!(
                    "{labels}amix=inputs={inputs}:normalize=0:duration=longest,apad,atrim=duration={duration:.9}[mix]"
                ));
                cmd.args([
                    "-filter_complex",
                    &filters.join(";"),
                    "-map",
                    video_map,
                    "-map",
                    "[mix]",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "192k",
                    "-ar",
                    "48000",
                ]);
            }
        }
    }
}

/// Converts a BT.709 limited-range YUV420p frame to a downscaled PNG for Studio's live watch strip.
fn yuv420p_preview_png(yuv: &[u8], width: u32, height: u32) -> Option<Vec<u8>> {
    let w = width as usize;
    let h = height as usize;
    let y_len = w * h;
    let c_len = (w / 2) * (h / 2);
    if yuv.len() < y_len + c_len * 2 {
        return None;
    }
    let scale = (w / 640).max(1);
    let out_w = (w / scale).max(1);
    let out_h = (h / scale).max(1);
    let mut img = image::RgbImage::new(out_w as u32, out_h as u32);
    let u_plane = &yuv[y_len..y_len + c_len];
    let v_plane = &yuv[y_len + c_len..y_len + c_len * 2];
    let half_w = w / 2;
    for oy in 0..out_h {
        let sy = oy * scale;
        let cy = sy / 2;
        for ox in 0..out_w {
            let sx = ox * scale;
            let y = (yuv[sy * w + sx] as f32 - 16.0) * (1.0 / 219.0);
            let cb = (u_plane[cy * half_w + sx / 2] as f32 - 128.0) * (1.0 / 224.0);
            let cr = (v_plane[cy * half_w + sx / 2] as f32 - 128.0) * (1.0 / 224.0);
            let r = (y + 1.5748 * cr).clamp(0.0, 1.0);
            let g = (y - 0.187324 * cb - 0.468124 * cr).clamp(0.0, 1.0);
            let b = (y + 1.8556 * cb).clamp(0.0, 1.0);
            img.put_pixel(
                ox as u32,
                oy as u32,
                image::Rgb([(r * 255.0) as u8, (g * 255.0) as u8, (b * 255.0) as u8]),
            );
        }
    }
    let mut png = Vec::new();
    let mut cursor = std::io::Cursor::new(&mut png);
    img.write_to(&mut cursor, image::ImageFormat::Png).ok()?;
    Some(png)
}

#[allow(clippy::too_many_arguments)]
async fn encode_webcodecs_pool(
    pool: &CapturePool,
    workers: usize,
    manifest: &Manifest,
    audio: &AudioPlan,
    work_dir: &Path,
    output: &Path,
    codec: &str,
    quality: &str,
    cancel: &CancellationToken,
    progress: &ProgressFn,
    watch: Option<&FrameFn>,
) -> Result<String> {
    let total = manifest.duration_frames;
    let n = workers.clamp(1, total.max(1) as usize);
    let pages = &pool.pages[..n];
    // Capture frame 0 immediately when Studio is watching so the live stage shows a real picture
    // right away instead of an empty loader during fast GPU WebCodecs renders.
    if let Some(watch_fn) = watch
        && total > 0
        && let Ok((png, _)) = capture_page_state(&pages[0], 0, false).await
    {
        watch_fn(0, &png);
    }
    let progress_cb = progress.clone();
    pool.sink.bind_segments(
        n,
        Arc::new(move |done| {
            progress_cb("Rendering frames", done.min(total), total);
        }),
    );
    // Partition into contiguous slices so every worker starts on an IDR keyframe and keeps its
    // sprite/wash/scene caches 100% hot.
    let base = total / n as u64;
    let rem = total % n as u64;
    let mut ranges = Vec::with_capacity(n);
    let mut cursor = 0u64;
    for w in 0..n {
        let len = base + u64::from((w as u64) < rem);
        ranges.push((w, cursor, cursor + len));
        cursor += len;
    }
    let codec_json = serde_json::to_string(codec)?;
    let quality_json = serde_json::to_string(quality)?;
    let range_timeout = Duration::from_secs(60 + total);
    let jobs = futures::future::try_join_all(ranges.iter().map(|&(w, start, end)| {
        let page = &pages[w];
        let codec_json = codec_json.clone();
        let quality_json = quality_json.clone();
        async move {
            let expr = format!(
                "window.__superint.encodeWebCodecsSegment({w}, {start}, {end}, {codec_json}, {quality_json})"
            );
            let reply = eval_with_timeout(page, &expr, range_timeout)
                .await
                .with_context(|| format!("WebCodecs worker {w} failed"))?;
            if reply["ok"] != true {
                bail!("__SUPERINT_FALLBACK__: frame {:?}", reply["fallbackAt"]);
            }
            Ok::<String, anyhow::Error>(
                reply["codec"]
                    .as_str()
                    .unwrap_or("webcodecs")
                    .to_string(),
            )
        }
    }));
    let codecs = tokio::select! {
        _ = cancel.cancelled() => bail!("cancelled"),
        res = jobs => res?,
    };
    let wc_codec = codecs
        .into_iter()
        .next()
        .unwrap_or_else(|| "webcodecs".into());
    // Sample a handful of filmstrip frames in parallel on the already-warm pages when Studio is watching.
    if let Some(watch_fn) = watch
        && total > 30
    {
        let strip_step = (total / 120).max(30);
        let mut samples: Vec<u64> = (strip_step..total).step_by(strip_step as usize).collect();
        if samples.len() > 8 {
            let stride = samples.len().div_ceil(8);
            samples = samples.into_iter().step_by(stride).collect();
        }
        let thumbs = futures::future::join_all(samples.into_iter().enumerate().map(|(i, f)| {
            let page = &pages[i % n];
            async move {
                (
                    f,
                    capture_page_state(page, f, false).await.ok().map(|r| r.0),
                )
            }
        }))
        .await;
        for (f, png) in thumbs {
            if let Some(bytes) = png {
                watch_fn(f, &bytes);
            }
        }
    }
    progress("Finalizing video", total, total);

    // Byte-concatenate all contiguous Annex-B elementary streams (each begins with IDR + headers).
    let (demux_fmt, ext) = if codec == "x264" {
        ("h264", "h264")
    } else {
        ("hevc", "hevc")
    };
    let bitstream = work_dir.join(format!("stream.{ext}"));
    {
        use std::io::Write;
        let mut out = std::fs::File::create(&bitstream)?;
        for w in 0..n {
            let seg = pool
                .sink
                .take_segment(w)
                .with_context(|| format!("Missing encoded segment from worker {w}"))?;
            out.write_all(&seg)?;
        }
        out.flush()?;
    }

    // Zero-reencode stream-copy mux into MP4 with exact fps, BT.709 tags, hvc1, audio, +faststart.
    let fps = format!("{}/{}", manifest.fps.num, manifest.fps.den);
    let mut cmd = process::command(process::binary("ffmpeg"));
    cmd.args([
        "-v", "error", "-nostdin", "-y", "-fflags", "+genpts", "-r", &fps, "-f", demux_fmt, "-i",
    ])
    .arg(&bitstream);
    audio.apply(&mut cmd, manifest, None);
    cmd.args(["-c:v", "copy", "-r", &fps]);
    if codec != "x264" {
        cmd.args(["-tag:v", "hvc1"]);
    }
    cmd.args([
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-colorspace",
        "bt709",
    ])
    .args(PROVENANCE)
    .args(["-movflags", "+faststart"])
    .arg(output);
    process::output(cmd, cancel, Duration::from_secs(120)).await?;
    Ok(format!("webcodecs:{wc_codec}"))
}

#[allow(clippy::too_many_arguments)]
async fn encode_gpu_yuv(
    pool: &CapturePool,
    workers: usize,
    manifest: &Manifest,
    audio: &AudioPlan,
    path: &Path,
    encoder: &EncoderSpec,
    cancel: &CancellationToken,
    progress: &ProgressFn,
    watch: Option<&FrameFn>,
) -> Result<()> {
    let fps = format!("{}/{}", manifest.fps.num, manifest.fps.den);
    let size = format!("{}x{}", manifest.width, manifest.height);
    let expected_bytes = (manifest.width as usize) * (manifest.height as usize) * 3 / 2;
    let mut cmd = process::command(process::binary("ffmpeg"));
    cmd.args([
        "-v",
        "error",
        "-nostdin",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "yuv420p",
        "-s",
        &size,
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-colorspace",
        "bt709",
        "-color_range",
        "tv",
        "-framerate",
        &fps,
        "-i",
        "pipe:0",
    ]);
    audio.apply(&mut cmd, manifest, None);
    cmd.args(encoder.args)
        .args([
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-colorspace",
            "bt709",
            "-color_range",
            "tv",
        ])
        .args(PROVENANCE)
        .args(["-movflags", "+faststart"])
        .arg(path)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn().context("Could not start FFmpeg encoder")?;
    let pid = child.id();
    let mut input = child.stdin.take().context("Encoder stdin missing")?;
    let stderr = child.stderr.take().context("Encoder stderr missing")?;
    let mut err_task = tokio::spawn(process::read_diagnostics(stderr));
    let total = manifest.duration_frames;
    let mut queues = pool.sink.bind(workers);
    let pages = &pool.pages[..workers];
    let range_timeout = Duration::from_secs(60 + total);
    let result = async {
        let capturing =
            futures::future::try_join_all(pages.iter().enumerate().map(|(w, page)| async move {
                let expr = format!("window.__superint.captureRange({w}, {total}, {workers})");
                let reply = eval_with_timeout(page, &expr, range_timeout)
                    .await
                    .with_context(|| format!("GPU capture worker {w} failed"))?;
                if reply["ok"] != true {
                    bail!("__SUPERINT_FALLBACK__: frame {:?}", reply["fallbackAt"]);
                }
                anyhow::Ok(())
            }));
        let writing = async {
            let mut last_watch = Instant::now() - Duration::from_secs(1);
            let mut pending: Vec<std::collections::BTreeMap<u64, axum::body::Bytes>> = (0..workers)
                .map(|_| std::collections::BTreeMap::new())
                .collect();
            for frame in 0..total {
                let slot = frame as usize % workers;
                let yuv = loop {
                    if let Some(buf) = pending[slot].remove(&frame) {
                        break buf;
                    }
                    let (got, buf) = queues[slot]
                        .recv()
                        .await
                        .with_context(|| format!("Frame {frame} was not captured"))?;
                    if got == frame {
                        break buf;
                    }
                    pending[slot].insert(got, buf);
                };
                if yuv.len() != expected_bytes {
                    bail!(
                        "Frame {frame} size {} != expected {expected_bytes}",
                        yuv.len()
                    );
                }
                if let Some(watch_fn) = watch
                    && (frame == 0 || last_watch.elapsed() >= Duration::from_millis(250))
                {
                    last_watch = Instant::now();
                    let watch_fn = watch_fn.clone();
                    let bytes = yuv.clone();
                    let (w, h) = (manifest.width, manifest.height);
                    tokio::task::spawn_blocking(move || {
                        if let Some(png) = yuv420p_preview_png(&bytes, w, h) {
                            watch_fn(frame, &png);
                        }
                    });
                }
                input
                    .write_all(&yuv)
                    .await
                    .context("Encoder stopped receiving frames")?;
                progress("Rendering frames", frame + 1, total);
            }
            anyhow::Ok(())
        };
        tokio::select! {
            _ = cancel.cancelled() => bail!("cancelled"),
            done = futures::future::try_join(capturing, writing) => { done?; }
        }
        progress("Finalizing video", total, total);
        input.shutdown().await?;
        drop(input);
        let status = tokio::select! {
            _ = cancel.cancelled() => bail!("cancelled"),
            waited = tokio::time::timeout(Duration::from_secs(60), child.wait()) => {
                waited.context("Encoder finalization timeout")??
            }
        };
        if !status.success() {
            bail!("Encoder exited with {status}");
        }
        anyhow::Ok(())
    }
    .await;
    if result.is_err() {
        if let Some(pid) = pid {
            process::kill_tree(pid).await;
        }
        let _ = child.kill().await;
    }
    let err = match tokio::time::timeout(Duration::from_secs(3), &mut err_task).await {
        Ok(task) => task.context("Encoder diagnostics task failed")??,
        Err(_) => {
            err_task.abort();
            bail!("Encoder diagnostics stream did not close");
        }
    };
    result.with_context(|| format!("FFmpeg: {}", String::from_utf8_lossy(&err)))
}

#[allow(clippy::too_many_arguments)]
async fn encode_png_pool(
    pages: &[Page],
    manifest: &Manifest,
    audio: &AudioPlan,
    path: &Path,
    encoder: &EncoderSpec,
    cancel: &CancellationToken,
    progress: &ProgressFn,
    watch: Option<&FrameFn>,
) -> Result<()> {
    let fps = format!("{}/{}", manifest.fps.num, manifest.fps.den);
    let colour = if has_zscale().await {
        COLOUR
    } else {
        COLOUR_WITHOUT_ZSCALE
    };
    let mut cmd = process::command(process::binary("ffmpeg"));
    cmd.args([
        "-v",
        "error",
        "-nostdin",
        "-y",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "-framerate",
        &fps,
        "-i",
        "pipe:0",
    ]);
    audio.apply(&mut cmd, manifest, Some(colour));
    cmd.args(encoder.args)
        .args([
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-colorspace",
            "bt709",
        ])
        .args(PROVENANCE)
        .args(["-movflags", "+faststart"])
        .arg(path)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn().context("Could not start FFmpeg encoder")?;
    let pid = child.id();
    let mut input = child.stdin.take().context("Encoder stdin missing")?;
    let stderr = child.stderr.take().context("Encoder stderr missing")?;
    let mut err_task = tokio::spawn(process::read_diagnostics(stderr));
    let result = async {
        let total = manifest.duration_frames;
        let n = pages.len();
        let (senders, mut queues): (Vec<_>, Vec<_>) = (0..n)
            .map(|_| tokio::sync::mpsc::channel::<Vec<u8>>(2))
            .unzip();
        let capturing = futures::future::try_join_all(pages.iter().zip(senders).enumerate().map(
            |(w, (page, queue))| async move {
                for frame in (w as u64..total).step_by(n) {
                    let png = capture_page_state(page, frame, false).await?.0;
                    if queue.send(png).await.is_err() {
                        break;
                    }
                }
                anyhow::Ok(())
            },
        ));
        let writing = async {
            for frame in 0..total {
                let png = queues[frame as usize % n]
                    .recv()
                    .await
                    .with_context(|| format!("Frame {frame} was not captured"))?;
                if let Some(watch) = watch {
                    watch(frame, &png);
                }
                input
                    .write_all(&png)
                    .await
                    .context("Encoder stopped receiving frames")?;
                progress("Rendering frames", frame + 1, total);
            }
            anyhow::Ok(())
        };
        tokio::select! {
            _ = cancel.cancelled() => bail!("cancelled"),
            done = futures::future::try_join(capturing, writing) => { done?; }
        }
        progress("Finalizing video", total, total);
        input.shutdown().await?;
        drop(input);
        let status = tokio::select! {
            _ = cancel.cancelled() => bail!("cancelled"),
            waited = tokio::time::timeout(Duration::from_secs(60), child.wait()) => {
                waited.context("Encoder finalization timeout")??
            }
        };
        if !status.success() {
            bail!("Encoder exited with {status}");
        }
        anyhow::Ok(())
    }
    .await;
    if result.is_err() {
        if let Some(pid) = pid {
            process::kill_tree(pid).await;
        }
        let _ = child.kill().await;
    }
    let err = match tokio::time::timeout(Duration::from_secs(3), &mut err_task).await {
        Ok(task) => task.context("Encoder diagnostics task failed")??,
        Err(_) => {
            err_task.abort();
            bail!("Encoder diagnostics stream did not close");
        }
    };
    result.with_context(|| format!("FFmpeg: {}", String::from_utf8_lossy(&err)))
}

pub async fn verify(path: &Path, manifest: &Manifest) -> Result<Value> {
    let info = media::probe(path).await?;
    let streams = info["streams"]
        .as_array()
        .context("Export has no streams")?;
    let video = streams
        .iter()
        .find(|s| s["codec_type"] == "video")
        .context("Export has no video stream")?;
    let count = video["nb_frames"]
        .as_str()
        .and_then(|s| s.parse::<u64>().ok())
        .context("Export has no verified frame count")?;
    if count != manifest.duration_frames {
        bail!(
            "Export frame count: expected {}, found {count}",
            manifest.duration_frames
        );
    }
    if video["width"] != manifest.width || video["height"] != manifest.height {
        bail!("Export dimensions differ from project");
    }
    let expected = manifest.fps.seconds(manifest.duration_frames);
    let actual = media::duration(&info).context("Export duration unknown")?;
    if (actual - expected).abs() > 0.1 {
        bail!("Export duration {actual} differs from {expected}");
    }
    let rate = video["avg_frame_rate"]
        .as_str()
        .unwrap_or("")
        .split('/')
        .filter_map(|s| s.parse::<f64>().ok())
        .collect::<Vec<_>>();
    if rate.len() != 2
        || (rate[0] / rate[1] - manifest.fps.num as f64 / manifest.fps.den as f64).abs() > 0.001
    {
        bail!("Export frame rate differs from project");
    }
    Ok(info)
}

pub async fn snapshots(snapshot: ProjectSnapshot, frames: &[u64], output: &Path) -> Result<Value> {
    std::fs::create_dir_all(output)?;
    for &frame in frames {
        if frame >= snapshot.manifest.duration_frames {
            bail!("Snapshot frame {frame} is outside project");
        }
    }
    let req: Vec<(u64, bool)> = frames.iter().map(|&f| (f, false)).collect();
    let captured = match crate::daemon::try_capture_frames(
        &snapshot.source_root,
        &snapshot.manifest,
        &snapshot.revision,
        &req,
    )
    .await?
    {
        Some(items) => items
            .into_iter()
            .map(|(f, b, _)| (f, b))
            .collect::<Vec<_>>(),
        None => {
            let capture = Capture::open(snapshot.root.clone(), snapshot.manifest.clone()).await?;
            let result = async {
                let mut out = Vec::with_capacity(frames.len());
                for &frame in frames {
                    out.push((frame, capture.frame(frame).await?));
                }
                anyhow::Ok(out)
            }
            .await;
            capture.close().await;
            result?
        }
    };
    let mut files = Vec::new();
    let mut thumbs = Vec::new();
    for (frame, bytes) in captured {
        let file = output.join(format!("frame-{frame:06}.png"));
        std::fs::write(&file, &bytes)?;
        let thumb = image::load_from_memory(&bytes)?.thumbnail(384, 216);
        thumbs.push((format!("F {frame}"), thumb.to_rgb8()));
        files.push(crate::project::without_verbatim(&file));
    }
    let contact = output.join("contact-sheet.png");
    contact_sheet(&thumbs).save(&contact)?;
    let record = json!({
        "frames": frames, "files": files, "columns": frames.len().clamp(1, 4),
        "revision": snapshot.revision,
    });
    std::fs::write(
        output.join("frames.json"),
        serde_json::to_vec_pretty(&record)?,
    )?;
    Ok(json!({
        "frames": frames, "files": files,
        "contactSheet": crate::project::without_verbatim(&contact),
        "revision": snapshot.revision,
    }))
}

/// Thumbnails of 384 × 216 in rows of four, each with its label underneath.
pub fn contact_sheet(thumbs: &[(String, image::RgbImage)]) -> image::RgbImage {
    let columns = thumbs.len().clamp(1, 4) as u32;
    let rows = (thumbs.len() as u32).div_ceil(columns).max(1);
    let mut sheet =
        image::RgbImage::from_pixel(columns * 384, rows * 244, image::Rgb([16, 17, 19]));
    for (i, (text, thumb)) in thumbs.iter().enumerate() {
        let x = i as u32 % columns * 384;
        let y = i as u32 / columns * 244;
        image::imageops::overlay(&mut sheet, thumb, x as i64, y as i64);
        label(&mut sheet, x + 10, y + 222, text);
    }
    sheet
}

// A tiny bitmap label keeps contact sheets self-identifying without host fonts.
pub fn label(image: &mut image::RgbImage, x: u32, y: u32, text: &str) {
    let digits: [[u8; 5]; 10] = [
        [7, 5, 5, 5, 7],
        [2, 6, 2, 2, 7],
        [7, 1, 7, 4, 7],
        [7, 1, 7, 1, 7],
        [5, 5, 7, 1, 1],
        [7, 4, 7, 1, 7],
        [7, 4, 7, 5, 7],
        [7, 1, 1, 1, 1],
        [7, 5, 7, 5, 7],
        [7, 5, 7, 1, 7],
    ];
    for (index, ch) in text.chars().enumerate() {
        let glyph = match ch {
            'F' => [7, 4, 6, 4, 4],
            's' => [0, 3, 4, 1, 6],
            '.' => [0, 0, 0, 0, 2],
            '-' => [0, 0, 7, 0, 0],
            _ => ch.to_digit(10).map_or([0; 5], |n| digits[n as usize]),
        };
        for (row, bits) in glyph.iter().enumerate() {
            for col in 0..3 {
                if bits & (1 << (2 - col)) != 0 {
                    for dy in 0..2 {
                        for dx in 0..2 {
                            let px = x + index as u32 * 10 + col * 2 + dx;
                            let py = y + row as u32 * 2 + dy;
                            if px < image.width() && py < image.height() {
                                image.put_pixel(px, py, image::Rgb([211, 215, 218]));
                            }
                        }
                    }
                }
            }
        }
    }
}

pub async fn check(snapshot: ProjectSnapshot) -> Result<Value> {
    let mut diagnostics = media::validate_media(&snapshot.root, &snapshot.manifest).await;
    if !diagnostics.is_empty() {
        return Ok(json!({"ok":false,"diagnostics":diagnostics,"sampledFrames":0}));
    }
    let mut frames = vec![0, snapshot.manifest.duration_frames - 1];
    for clip in &snapshot.manifest.clips {
        frames.push(clip.start_frame);
        frames.push(clip.start_frame + clip.duration_frames / 2);
    }
    frames.sort_unstable();
    frames.dedup();
    let mut sampled = 0;
    let req: Vec<(u64, bool)> = frames.iter().map(|&f| (f, true)).collect();
    match crate::daemon::try_capture_frames(
        &snapshot.source_root,
        &snapshot.manifest,
        &snapshot.revision,
        &req,
    )
    .await
    {
        Ok(Some(items)) => sampled = items.len(),
        Ok(None) => match Capture::open(snapshot.root.clone(), snapshot.manifest.clone()).await {
            Ok(capture) => {
                for frame in frames {
                    match capture.frame(frame).await {
                        Ok(_) => sampled += 1,
                        Err(e) => diagnostics.push(json!({
                            "severity": "error", "code": "runtime", "message": format!("{e:#}"),
                            "frame": frame,
                        })),
                    }
                }
                capture.close().await;
            }
            Err(e) => diagnostics
                .push(json!({"severity":"error","code":"runtime_init","message":format!("{e:#}")})),
        },
        Err(e) => diagnostics
            .push(json!({"severity":"error","code":"runtime","message":format!("{e:#}")})),
    }
    Ok(json!({
        "ok": diagnostics.is_empty() && sampled > 0,
        "diagnostics": diagnostics,
        "sampledFrames": sampled,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_a_scene_threw_reads_as_its_own_words() {
        let thrown = "Error: scenes/film.html [film]: Image failed: http://127.0.0.1:50811/asset/assets/strip.jpg (404)
    at http://127.0.0.1:50811/runtime/html-in-canvas.js:34:31
    at http://127.0.0.1:50811/runtime/player.js:63:38";
        assert_eq!(
            plain_exception(thrown),
            "scenes/film.html [film]: Image failed: assets/strip.jpg (404)
    at /runtime/html-in-canvas.js:34:31"
        );
        assert_eq!(
            plain_exception("Uncaught (in promise) TypeError: no such thing"),
            "TypeError: no such thing"
        );
        assert_eq!(without_server("at 127.0.0.1"), "at 127.0.0.1");
    }

    /// One frame of a fixed colour ramp through a filter, as raw 4:2:0 bytes. None without FFmpeg.
    fn through(filter: &str) -> Option<Vec<u8>> {
        let output = std::process::Command::new(process::binary("ffmpeg"))
            .args(["-v", "error", "-f", "lavfi", "-i"])
            .arg("color=black:size=320x180:rate=1,format=rgb24,geq=r='255*X/W':g='255*Y/H':b='255*(W-X)/W'")
            .args(["-frames:v", "1", "-vf", filter, "-f", "rawvideo", "-"])
            .stdin(Stdio::null())
            .output()
            .ok()?;
        assert!(
            output.status.success(),
            "{filter}: {}",
            String::from_utf8_lossy(&output.stderr)
        );
        Some(output.stdout)
    }

    #[test]
    fn films_have_the_same_colours_without_zscale() {
        assert!(lists_zscale(
            " ... zscale            V->V       Apply resizing."
        ));
        assert!(!lists_zscale(
            " ... scale             V->V       Scale the input video."
        ));
        // A machine without FFmpeg has nothing to compare.
        let Some(without) = through(COLOUR_WITHOUT_ZSCALE) else {
            return;
        };
        assert_eq!(without.len(), 320 * 180 * 3 / 2);
        let filters = std::process::Command::new(process::binary("ffmpeg"))
            .args(["-hide_banner", "-filters"])
            .output()
            .unwrap();
        if !lists_zscale(&String::from_utf8_lossy(&filters.stdout)) {
            return;
        }
        let with = through(COLOUR).unwrap();
        let worst = with
            .iter()
            .zip(&without)
            .map(|(a, b)| a.abs_diff(*b))
            .max()
            .unwrap();
        assert!(worst <= 2, "the colours differ by up to {worst} levels");
    }
}
