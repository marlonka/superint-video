//! Warm resident capture daemon for sub-100ms `snapshot`, `check`, and `polish` iterations.
//!
//! Keeps one headless Chrome session warm per active project (up to 2 projects, 90 s idle TTL)
//! so consecutive visual inspection calls reuse the running browser, compiled WebGL shaders, and
//! sprite caches instead of cold-starting Chrome on every CLI invocation.
use crate::{
    home,
    model::Manifest,
    renderer::{self, Capture},
};
use anyhow::{Context, Result, bail};
use axum::{
    Json, Router,
    extract::State,
    http::{HeaderMap, StatusCode},
    routing::{get, post},
};
use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    collections::VecDeque,
    path::{Path, PathBuf},
    sync::Arc,
    time::{Duration, Instant},
};
use tokio::{net::TcpListener, sync::Mutex};
use tokio_util::sync::CancellationToken;

const INFO_FILE: &str = "capture-daemon.json";
const IDLE_TTL: Duration = Duration::from_secs(90);
const MAX_SESSIONS: usize = 2;

#[derive(Clone, Debug, Serialize, Deserialize)]
struct DaemonInfo {
    port: u16,
    token: String,
    pid: u32,
    version: String,
    #[serde(default)]
    exe: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct CaptureRequest {
    root: PathBuf,
    manifest: Manifest,
    revision: String,
    frames: Vec<(u64, bool)>,
}

#[derive(Debug, Serialize, Deserialize)]
struct CapturedFrame {
    frame: u64,
    data_b64: String,
    state: Value,
}

#[derive(Debug, Serialize, Deserialize)]
struct CaptureResponse {
    frames: Vec<CapturedFrame>,
}

struct WarmSession {
    key: (PathBuf, u32, u32),
    revision: String,
    manifest_json: String,
    capture: Capture,
}

struct DaemonState {
    token: String,
    sessions: Mutex<VecDeque<WarmSession>>,
    last_used: Mutex<Instant>,
    shutdown: CancellationToken,
}

fn info_path() -> Option<PathBuf> {
    Some(home::dir()?.join(INFO_FILE))
}

fn daemon_eligible() -> bool {
    if std::env::var("SUPERINT_WARM_CAPTURE").ok().as_deref() == Some("0") {
        return false;
    }
    // Only the shipped CLI executable spawns a background daemon (never test harness binaries).
    std::env::current_exe()
        .ok()
        .and_then(|p| {
            p.file_stem()
                .map(|s| s.to_string_lossy().to_ascii_lowercase())
        })
        .is_some_and(|stem| stem == "superint-video")
}

fn current_exe_string() -> String {
    std::env::current_exe()
        .ok()
        .and_then(|p| std::fs::canonicalize(&p).ok().or(Some(p)))
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_default()
}

fn read_info() -> Option<DaemonInfo> {
    let path = info_path()?;
    let bytes = std::fs::read(path).ok()?;
    let info: DaemonInfo = serde_json::from_slice(&bytes).ok()?;
    let cur_exe = current_exe_string();
    (info.version == env!("CARGO_PKG_VERSION") && (info.exe.is_empty() || info.exe == cur_exe))
        .then_some(info)
}

fn check_auth(headers: &HeaderMap, expected: &str) -> bool {
    headers
        .get("x-superint-token")
        .and_then(|v| v.to_str().ok())
        == Some(expected)
}

async fn health(State(state): State<Arc<DaemonState>>) -> Json<Value> {
    *state.last_used.lock().await = Instant::now();
    Json(json!({ "ok": true, "version": env!("CARGO_PKG_VERSION") }))
}

async fn stop(State(state): State<Arc<DaemonState>>, headers: HeaderMap) -> StatusCode {
    if !check_auth(&headers, &state.token) {
        return StatusCode::FORBIDDEN;
    }
    state.shutdown.cancel();
    StatusCode::NO_CONTENT
}

async fn handle_capture(
    State(state): State<Arc<DaemonState>>,
    headers: HeaderMap,
    Json(req): Json<CaptureRequest>,
) -> Result<Json<CaptureResponse>, (StatusCode, String)> {
    if !check_auth(&headers, &state.token) {
        return Err((StatusCode::FORBIDDEN, "Invalid token".into()));
    }
    *state.last_used.lock().await = Instant::now();
    let canonical = std::fs::canonicalize(&req.root).unwrap_or_else(|_| req.root.clone());
    let key = (canonical.clone(), req.manifest.width, req.manifest.height);
    let manifest_json = serde_json::to_string(&req.manifest).unwrap_or_default();

    let mut sessions = state.sessions.lock().await;
    let existing = sessions.iter().position(|s| s.key == key);
    let session = match existing {
        Some(idx) => {
            let mut s = sessions.remove(idx).unwrap();
            if s.manifest_json != manifest_json {
                // Manifest changed: reopen cleanly so the frozen preview server matches.
                s.capture.close().await;
                let capture = Capture::open(canonical, req.manifest.clone())
                    .await
                    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, format!("{e:#}")))?;
                WarmSession {
                    key,
                    revision: req.revision.clone(),
                    manifest_json,
                    capture,
                }
            } else {
                if s.revision != req.revision {
                    if let Err(e) =
                        renderer::eval(&s.capture.page, "window.__superint.reload()").await
                    {
                        s.capture.close().await;
                        return Err((StatusCode::INTERNAL_SERVER_ERROR, format!("{e:#}")));
                    }
                    s.revision = req.revision.clone();
                }
                s
            }
        }
        None => {
            while sessions.len() >= MAX_SESSIONS {
                if let Some(old) = sessions.pop_front() {
                    old.capture.close().await;
                }
            }
            let capture = Capture::open(canonical, req.manifest.clone())
                .await
                .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, format!("{e:#}")))?;
            WarmSession {
                key,
                revision: req.revision.clone(),
                manifest_json,
                capture,
            }
        }
    };

    let mut out = Vec::with_capacity(req.frames.len());
    for (frame, jpeg) in req.frames {
        match session.capture.frame_state(frame, jpeg).await {
            Ok((bytes, frame_state)) => {
                out.push(CapturedFrame {
                    frame,
                    data_b64: BASE64.encode(&bytes),
                    state: frame_state,
                });
            }
            Err(error) => {
                // Close broken session rather than caching a wedged tab.
                session.capture.close().await;
                return Err((StatusCode::INTERNAL_SERVER_ERROR, format!("{error:#}")));
            }
        }
    }
    sessions.push_back(session);
    *state.last_used.lock().await = Instant::now();
    Ok(Json(CaptureResponse { frames: out }))
}

/// Runs the warm capture daemon until idle for `IDLE_TTL` or explicitly stopped.
pub async fn serve() -> Result<()> {
    let info_file = info_path().context("No SUPERINT_HOME directory")?;
    if let Some(parent) = info_file.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let listener = TcpListener::bind("127.0.0.1:0").await?;
    let port = listener.local_addr()?.port();
    let token = uuid::Uuid::new_v4().simple().to_string();
    let info = DaemonInfo {
        port,
        token: token.clone(),
        pid: std::process::id(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        exe: current_exe_string(),
    };
    crate::project::atomic_write(&info_file, &serde_json::to_vec(&info)?)?;

    let shutdown = CancellationToken::new();
    let state = Arc::new(DaemonState {
        token,
        sessions: Mutex::new(VecDeque::new()),
        last_used: Mutex::new(Instant::now()),
        shutdown: shutdown.clone(),
    });

    // Idle watchdog: exits cleanly when unused for IDLE_TTL.
    let watch_state = state.clone();
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(5));
        loop {
            tick.tick().await;
            if watch_state.shutdown.is_cancelled() {
                break;
            }
            if watch_state.last_used.lock().await.elapsed() >= IDLE_TTL {
                watch_state.shutdown.cancel();
                break;
            }
        }
    });

    let app = Router::new()
        .route("/health", get(health))
        .route("/capture", post(handle_capture))
        .route("/stop", post(stop))
        .with_state(state.clone());

    let signal = shutdown.clone();
    let _ = axum::serve(listener, app)
        .with_graceful_shutdown(signal.cancelled_owned())
        .await;

    let drained: Vec<WarmSession> = state.sessions.lock().await.drain(..).collect();
    for s in drained {
        s.capture.close().await;
    }
    // Remove info file only if it still points to this daemon.
    if read_info().is_some_and(|cur| cur.pid == std::process::id()) {
        let _ = std::fs::remove_file(&info_file);
    }
    Ok(())
}

async fn ensure_running() -> Option<DaemonInfo> {
    let client = reqwest::Client::builder()
        .no_proxy()
        .timeout(Duration::from_millis(400))
        .build()
        .ok()?;
    if let Some(info) = read_info() {
        let url = format!("http://127.0.0.1:{}/health", info.port);
        if client
            .get(&url)
            .send()
            .await
            .is_ok_and(|r| r.status().is_success())
        {
            return Some(info);
        }
    }
    // Spawn detached background daemon without inheriting caller's stdio handles.
    let exe = std::env::current_exe().ok()?;
    let build = || {
        let mut cmd = std::process::Command::new(&exe);
        cmd.arg("capture-daemon")
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null());
        cmd
    };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;
        const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;
        crate::live::keep_stdio_from_children();
        let flags = CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP;
        if build()
            .creation_flags(flags | CREATE_BREAKAWAY_FROM_JOB)
            .spawn()
            .is_err()
        {
            let _ = build().creation_flags(flags).spawn().ok()?;
        }
    }
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        let _ = build().process_group(0).spawn().ok()?;
    }
    let deadline = Instant::now() + Duration::from_secs(3);
    while Instant::now() < deadline {
        tokio::time::sleep(Duration::from_millis(50)).await;
        if let Some(info) = read_info() {
            let url = format!("http://127.0.0.1:{}/health", info.port);
            if client
                .get(&url)
                .send()
                .await
                .is_ok_and(|r| r.status().is_success())
            {
                return Some(info);
            }
        }
    }
    None
}

/// Attempts to capture frames through the warm resident browser daemon.
/// Returns `Ok(Some(frames))` when served by the daemon, or `Ok(None)` when the caller should
/// fall back to a local one-shot `Capture::open`.
pub async fn try_capture_frames(
    root: &Path,
    manifest: &Manifest,
    revision: &str,
    frames: &[(u64, bool)],
) -> Result<Option<Vec<(u64, Vec<u8>, Value)>>> {
    if !daemon_eligible() || frames.is_empty() {
        return Ok(None);
    }
    let Some(info) = ensure_running().await else {
        return Ok(None);
    };
    let client = reqwest::Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(60 + frames.len() as u64 * 2))
        .build()?;
    let url = format!("http://127.0.0.1:{}/capture", info.port);
    let resp = match client
        .post(&url)
        .header("x-superint-token", &info.token)
        .json(&CaptureRequest {
            root: root.to_path_buf(),
            manifest: manifest.clone(),
            revision: revision.to_string(),
            frames: frames.to_vec(),
        })
        .send()
        .await
    {
        Ok(r) => r,
        Err(_) => return Ok(None),
    };
    if !resp.status().is_success() {
        let msg = resp.text().await.unwrap_or_default();
        if msg.contains("Runtime frame") || msg.contains("Scene") || msg.contains("Font failed") {
            bail!("{msg}");
        }
        return Ok(None);
    }
    let parsed: CaptureResponse = resp.json().await?;
    let mut out = Vec::with_capacity(parsed.frames.len());
    for item in parsed.frames {
        let bytes = BASE64
            .decode(item.data_b64.as_bytes())
            .context("Invalid daemon frame encoding")?;
        out.push((item.frame, bytes, item.state));
    }
    Ok(Some(out))
}
