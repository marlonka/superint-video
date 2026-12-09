//! Pictures and clips of what other programs show on this computer: one window, or a screen.
//!
//! A film about a real program is built from what that program looks like today, and a program
//! installed on the computer cannot be opened in the browser an agent drives. This takes its
//! window the way the screen recorder of Windows does, through FFmpeg's `gfxcapture` source
//! (Windows.Graphics.Capture): any window, whatever the program is built with, also while
//! another window covers it.
//!
//! A picture of another program shows whatever the user has open in it. So all of this is off
//! until the user allows it, under Setup in the app; nothing here and nothing on the command
//! line gives that permission.
//!
//! Three habits of that source shape the code:
//! - A window sends a frame when its picture changes. A window that stands still sends one frame
//!   and then nothing, and FFmpeg waits for the next one without end, also when it was asked for
//!   a single frame. So nothing here waits for the capturing FFmpeg to finish: a still is read up
//!   to the end of its PNG, a clip is cut to length by a second FFmpeg, and the capturing one is
//!   ended from here.
//! - FFmpeg encodes raw video on several threads unless told otherwise, and those hold the first
//!   frames back until later ones come. With one thread every frame leaves at once.
//! - A minimized window sends no frame at all. It is shown for the picture and minimized again.
//!
//! What a capture changes on the way is put back by guards, also when it fails or is cancelled:
//! the window is minimized again, the file's name is given up, the half clip is removed. And the
//! FFmpegs are tied to this program's life, so none goes on recording after it.

use crate::{home::Settings, media, model::Fps, process, project, rebuild::decode, renderer};
use anyhow::{Context, Result, bail, ensure};
use futures::{StreamExt, TryStreamExt};
use serde::Serialize;
use serde_json::{Value, json};
use std::{
    path::{Path, PathBuf},
    process::Stdio,
    time::Duration,
};
use tokio::io::{AsyncRead, AsyncReadExt};

/// How long a still may take. One comes within half a second; the rest is for a busy computer.
const STILL_TIMEOUT: Duration = Duration::from_secs(15);
/// What a capture needs before its first frame is out, with room to spare. The capture of a clip
/// runs this much longer than the clip.
const START: Duration = Duration::from_millis(1500);
/// How long the encoder may take to finish once the capture has ended.
const FINISH: Duration = Duration::from_secs(120);

const ONLY_WINDOWS: &str = "capture works on Windows only so far. On this computer, take the picture with the system's own screenshot and give the agent the file.";

/// A window as the taskbar knows it.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Window {
    /// Its handle, the number `--id` takes. It is good for as long as the window is open.
    pub id: u64,
    /// The program's file name without `.exe`; empty when Windows does not tell.
    pub app: String,
    pub title: String,
    pub minimized: bool,
    /// Its size on the screen in the screen's own pixels. A minimized window has none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
}

/// A screen. 1 is the main one, the others count from left to right, then from the top.
#[derive(Clone, Debug, Serialize)]
pub struct Screen {
    pub number: usize,
    pub width: u32,
    pub height: u32,
    pub primary: bool,
    #[serde(skip)]
    handle: u64,
}

/// What every capture takes: where the file goes, and whether it is a still or a clip.
#[derive(Clone, Debug, Default)]
pub struct Shot {
    /// The film the picture is for; it goes into the film's `process/live/`.
    pub project: Option<PathBuf>,
    pub output: Option<PathBuf>,
    /// A clip of this length instead of a still.
    pub seconds: Option<f64>,
    pub fps: u32,
    /// Wait this long first, so the user can bring up what the picture is to show.
    pub delay: f64,
    pub cursor: bool,
}

/// Which window, and how much of it.
#[derive(Clone, Copy, Debug, Default)]
pub struct WindowShot<'a> {
    pub name: Option<&'a str>,
    pub id: Option<u64>,
    /// Without the title bar and the border Windows draws.
    pub no_title_bar: bool,
    /// The part of the screen the window and what it has open over it cover, with whatever
    /// else is in front there.
    pub on_screen: bool,
}

/// What FFmpeg is pointed at.
#[derive(Clone, Debug, PartialEq)]
enum Source {
    /// One window, with or without its title bar and border.
    Window { id: u64, frame: bool },
    /// A screen, less what is cut off each side: left, top, right, bottom.
    Screen { handle: u64, crop: [u32; 4] },
}

/// Whether this computer can capture: Windows, and an FFmpeg that has the source for it.
pub async fn available() -> bool {
    cfg!(windows) && filters().await.is_ok_and(|filters| lists_source(&filters))
}

/// The windows that are open and the screens, as `capture list` prints them.
pub async fn list() -> Result<Value> {
    ready().await?;
    Ok(json!({
        "windows": platform::windows(),
        "screens": platform::screens(),
        "next": "A window: `superint-video capture window <app>` with the program's name, or `--id <id>` when a name fits several. A whole screen: `capture screen <number>`. Take only what the user asked to have looked at: a screen shows everything that is on it.",
    }))
}

/// A still or a clip of one window.
pub async fn window(target: WindowShot<'_>, shot: &Shot) -> Result<Value> {
    ready().await?;
    let open = platform::windows();
    let (found, others) = choose(&open, target.name, target.id)?;
    let mut output = claim(shot, &slug(&found.app), &std::env::current_dir()?)?;
    wait(shot.delay).await;
    // The wait is the user's time to act: the window may be gone or put away by now.
    let minimized = platform::minimized(found.id).context("The window was closed")?;
    let mut cut = None;
    let active;
    let mut result = {
        // A minimized window sends no picture: it is shown until this one is taken.
        let _shown = match minimized {
            true => Some(platform::show(found.id, target.on_screen).await?),
            false => None,
        };
        active = platform::active(found.id);
        let source = if target.on_screen {
            let (source, outside) = platform::region(found.id)?;
            cut = Some(outside);
            source
        } else {
            Source::Window {
                id: found.id,
                frame: !target.no_title_bar,
            }
        };
        take(&source, shot, &mut output).await?
    };
    // `active`: the window had the keyboard. One that has not draws its title bar paler.
    result["window"] =
        json!({"id": found.id, "app": found.app, "title": found.title, "active": active});
    result["restored"] = json!(minimized);
    if let Some(cut) = cut {
        result["cut"] = json!(cut);
    }
    if !others.is_empty() {
        result["others"] = json!(others);
    }
    result["next"] = json!(next_step(&result, target.on_screen, !others.is_empty()));
    Ok(result)
}

/// A still or a clip of a whole screen.
pub async fn screen(number: usize, shot: &Shot) -> Result<Value> {
    ready().await?;
    let screens = platform::screens();
    let screen = screens
        .iter()
        .find(|screen| screen.number == number)
        .with_context(|| {
            format!(
                "There is no screen {number}; this computer has {}",
                screens.len()
            )
        })?;
    let mut output = claim(shot, &format!("screen-{number}"), &std::env::current_dir()?)?;
    wait(shot.delay).await;
    let source = Source::Screen {
        handle: screen.handle,
        crop: [0; 4],
    };
    let mut result = take(&source, shot, &mut output).await?;
    result["screen"] = json!(screen);
    result["next"] = json!(
        "Look at the picture. It shows everything that was on the screen: use it for what the user asked about and nothing else."
    );
    Ok(result)
}

/// What to do with the file, said once in the result.
fn next_step(result: &Value, on_screen: bool, others: bool) -> String {
    let mut next = String::new();
    if result["blank"] == true {
        next.push_str("The picture is one colour: the window had drawn nothing yet, or the program keeps itself out of captures. Try once more. If it stays that way, do not work around it: ask the user for a screenshot. ");
    } else if result["kind"] == "clip" && result["sheet"].is_null() {
        next.push_str("You cannot watch the clip, and its contact sheet could not be made (`sheetError`): take stills of the moments you need. ");
    } else if result["kind"] == "clip" {
        next.push_str("You cannot watch the clip: look at `sheet`, its frames at an even pace with the second under each. For one moment in full size take a still. ");
    } else {
        next.push_str("Look at the picture before you build from it. ");
    }
    if result["cut"] == true {
        next.push_str("Part of the window lies outside its screen and is not in the picture: ask the user to move it onto one screen. ");
    }
    if result["window"]["active"] == false {
        next.push_str("The window did not have the keyboard and is drawn as inactive, with a paler title bar: for the active look the user clicks into it during --delay 5. ");
    }
    if others {
        next.push_str("Other windows fit the name too (`others`): if this is the wrong one, take the right one with --id. ");
    }
    if !on_screen {
        next.push_str("A menu, a tooltip or a dialog is a window of its own and is not in the picture: ask the user to open it and capture with --on-screen --delay 5. ");
    }
    next.push_str("How a film is built from a capture: references/live-interface.md in the superint-video skill.");
    next
}

/// Whether the user has allowed pictures of other programs on this computer.
pub fn allowed() -> bool {
    permitted(&Settings::current()).is_ok()
}

/// A picture of another program shows whatever the user has open in it, so taking one is theirs
/// to allow: off until they switch it on under Setup in the app. Settings that cannot be read
/// count as off.
fn permitted(settings: &Settings) -> Result<()> {
    ensure!(
        settings.allow_capture,
        "Pictures of other programs are switched off, and only the user can allow them: under Setup in the app (`superint-video app`), \"Pictures of other programs\" (in German \"Programme aufnehmen\"). Ask them, and say which program you want to look at and what for. Do not switch it on yourself, and do not take the picture another way."
    );
    Ok(())
}

/// Refuses early, and says the way out, where capturing cannot work or is not allowed.
async fn ready() -> Result<()> {
    ensure!(cfg!(windows), ONLY_WINDOWS);
    permitted(&Settings::current())?;
    let filters = filters()
        .await
        .context("Could not start FFmpeg; run superint-video doctor")?;
    ensure!(
        lists_source(&filters),
        "This FFmpeg cannot capture windows: it has no `gfxcapture` source. Update it (`winget upgrade --id Gyan.FFmpeg --exact --source winget`) and run the command again."
    );
    Ok(())
}

/// What `ffmpeg -filters` lists.
async fn filters() -> std::io::Result<String> {
    let listed = process::command(process::binary("ffmpeg"))
        .args(["-hide_banner", "-filters"])
        .output()
        .await?;
    Ok(String::from_utf8_lossy(&listed.stdout).into_owned())
}

/// `ffmpeg -filters` writes a filter's flags, then its name: ` .. gfxcapture  |->V  Capture …`.
fn lists_source(filters: &str) -> bool {
    filters
        .lines()
        .any(|line| line.split_whitespace().nth(1) == Some("gfxcapture"))
}

async fn wait(seconds: f64) {
    if seconds > 0.0 {
        eprintln!("capture: taking the picture in {seconds} s");
        tokio::time::sleep(Duration::from_secs_f64(seconds)).await;
    }
}

/// The windows a name means, the best first: the program called exactly that, then programs
/// whose name starts with it or holds it, then windows with it in their title. So a program wins
/// over a browser tab that only mentions it. Among equals the window used last comes first,
/// which is the order Windows lists them in.
pub fn matching<'a>(windows: &'a [Window], name: &str) -> Vec<&'a Window> {
    let wanted = name.trim().to_lowercase();
    let wanted = wanted.strip_suffix(".exe").unwrap_or(&wanted);
    if wanted.is_empty() {
        return Vec::new();
    }
    let rank = |window: &Window| {
        let app = window.app.to_lowercase();
        let title = window.title.to_lowercase();
        if app == wanted {
            Some(0)
        } else if app.starts_with(wanted) {
            Some(1)
        } else if app.contains(wanted) {
            Some(2)
        } else if title == wanted {
            Some(3)
        } else if title.contains(wanted) {
            Some(4)
        } else {
            None
        }
    };
    let mut found: Vec<(u8, &Window)> = windows
        .iter()
        .filter_map(|window| rank(window).map(|rank| (rank, window)))
        .collect();
    // A stable sort: within one rank the order of the list stays.
    found.sort_by_key(|(rank, _)| *rank);
    found.into_iter().map(|(_, window)| window).collect()
}

/// The window to take and the others the name fits as well.
fn choose<'a>(
    windows: &'a [Window],
    name: Option<&str>,
    id: Option<u64>,
) -> Result<(&'a Window, Vec<&'a Window>)> {
    if let Some(id) = id {
        let window = windows
            .iter()
            .find(|window| window.id == id)
            .with_context(|| {
                format!(
                    "No open window has the id {id}; `superint-video capture list` shows the ones there are"
                )
            })?;
        return Ok((window, Vec::new()));
    }
    let name = name.context("Name the program, or give --id")?;
    let mut found = matching(windows, name).into_iter();
    let Some(first) = found.next() else {
        bail!(
            "No open window fits \"{name}\". Open now: {}. A window on another virtual desktop is not seen.",
            programs(windows)
        );
    };
    Ok((first, found.collect()))
}

/// The programs that have a window open, each once, for the message that none fits.
fn programs(windows: &[Window]) -> String {
    let mut names: Vec<&str> = Vec::new();
    for window in windows {
        let name = if window.app.is_empty() {
            window.title.as_str()
        } else {
            window.app.as_str()
        };
        if !names.contains(&name) {
            names.push(name);
        }
    }
    if names.is_empty() {
        "nothing".into()
    } else {
        names.join(", ")
    }
}

/// A file name from a program's name: lower case, everything else a dash.
fn slug(name: &str) -> String {
    let mut slug = String::new();
    for letter in name.chars() {
        if letter.is_ascii_alphanumeric() {
            slug.push(letter.to_ascii_lowercase());
        } else if !slug.is_empty() && !slug.ends_with('-') {
            slug.push('-');
        }
    }
    let slug = slug.trim_end_matches('-');
    if slug.is_empty() {
        "window".into()
    } else {
        slug.into()
    }
}

/// The file a capture writes, held from the start. An empty file takes the name, so nothing
/// that turns up there while the user sets the picture up or the clip runs is written over, and
/// two captures at once never get the same number. A capture that does not fill the file takes
/// the empty one away again.
struct Claim {
    path: PathBuf,
    filled: bool,
}

impl Drop for Claim {
    fn drop(&mut self) {
        if !self.filled {
            let _ = std::fs::remove_file(&self.path);
        }
    }
}

/// Takes the name [`output_path`] gives. A number another capture took in the same moment is
/// passed over.
fn claim(shot: &Shot, stem: &str, here: &Path) -> Result<Claim> {
    for _ in 0..50 {
        let path = output_path(shot, stem, here)?;
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let taken = std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path);
        match taken {
            Ok(_) => {
                return Ok(Claim {
                    path,
                    filled: false,
                });
            }
            Err(error)
                if error.kind() == std::io::ErrorKind::AlreadyExists && shot.output.is_none() => {}
            Err(error) => {
                return Err(error).with_context(|| format!("{} cannot be written", path.display()));
            }
        }
    }
    bail!("process/live/ has no free number left")
}

/// Where a clip's contact sheet lies: beside the clip, as `<name>-sheet.png`.
fn sheet_path(clip: &Path) -> PathBuf {
    let name = clip.file_stem().unwrap_or_default().to_string_lossy();
    clip.with_file_name(format!("{name}-sheet.png"))
}

/// Where the file goes. `--output` names it: inside the film when a film is named, else from the
/// folder the command runs in. Without it the file gets the next free number in the film's
/// `process/live/`, where the pictures of a live product are kept; the film is the one named or
/// the folder the command runs in. Stills and clips share one run of numbers, so the files sort
/// in the order they were taken. Nothing is ever written over, a clip's sheet included.
fn output_path(shot: &Shot, stem: &str, here: &Path) -> Result<PathBuf> {
    let (extension, kind) = match shot.seconds {
        Some(_) => ("mp4", "a clip"),
        None => ("png", "a still"),
    };
    let named = shot.project.as_deref().map(film_folder).transpose()?;
    if let Some(output) = &shot.output {
        let mut path = match (output.is_absolute(), &named) {
            (true, _) => output.clone(),
            (false, Some(film)) => film.join(output),
            (false, None) => here.join(output),
        };
        ensure!(
            !output.to_string_lossy().ends_with(['/', '\\']) && !path.is_dir(),
            "--output names a folder ({}); give the file's name",
            output.display()
        );
        match path.extension().and_then(|extension| extension.to_str()) {
            None => {
                path.set_extension(extension);
            }
            Some(found) if found.eq_ignore_ascii_case(extension) => {}
            Some(found) => bail!("--output ends in .{found}, but {kind} is a .{extension} file"),
        }
        let beside = shot.seconds.map(|_| sheet_path(&path));
        for taken in std::iter::once(&path).chain(&beside) {
            ensure!(
                !taken.exists(),
                "{} is there already; give the file another name",
                taken.display()
            );
        }
        // Whole and with one kind of slash, as the result prints it.
        return Ok(std::path::absolute(&path)?);
    }
    let film = named
        .or_else(|| {
            here.join("video.json")
                .is_file()
                .then(|| here.to_path_buf())
        })
        .context(
            "Say where the file goes: --output <file>, or --project <film> for the film's process/live/",
        )?;
    let folder = film.join("process").join("live");
    let free = |number: &u32| {
        [".png", ".mp4", "-sheet.png"]
            .iter()
            .all(|ending| !folder.join(format!("{stem}-{number:02}{ending}")).exists())
    };
    (1..1000)
        .find(free)
        .map(|number| folder.join(format!("{stem}-{number:02}.{extension}")))
        .context("process/live/ has no free number left")
}

/// The folder of a film named by its folder or by its `video.json`.
fn film_folder(project: &Path) -> Result<PathBuf> {
    let folder = match project.file_name() {
        // A bare `video.json` has the empty path for a parent: the folder the command runs in.
        Some(name) if name == "video.json" => match project.parent() {
            Some(parent) if !parent.as_os_str().is_empty() => parent,
            _ => Path::new("."),
        },
        _ => project,
    };
    ensure!(
        folder.join("video.json").is_file(),
        "{} is not a film: it has no video.json",
        folder.display()
    );
    project::display_path(folder)
}

/// The `gfxcapture` source for a still, or with `fps` for a clip: then no more frames than the
/// clip keeps, and even sides, which H.264 needs.
fn source(source: &Source, cursor: bool, fps: Option<u32>) -> String {
    let mut text = match source {
        Source::Window { id, frame } => {
            format!("gfxcapture=hwnd={id}:capture_border={}", u8::from(*frame))
        }
        Source::Screen {
            handle,
            crop: [left, top, right, bottom],
        } => format!(
            "gfxcapture=hmonitor={handle}:crop_left={left}:crop_top={top}:crop_right={right}:crop_bottom={bottom}"
        ),
    };
    text.push_str(&format!(":capture_cursor={}", u8::from(cursor)));
    if let Some(fps) = fps {
        text.push_str(&format!(":max_framerate={fps}:width=-2:height=-2"));
    }
    text
}

/// Takes the still or the clip into the file claimed for it and says what it is.
async fn take(source: &Source, shot: &Shot, output: &mut Claim) -> Result<Value> {
    // A clip starts with a still too: it shows within half a second whether the window sends a
    // picture at all, and whether that picture is empty.
    let png = still(source, shot.cursor).await?;
    let picture = image::load_from_memory_with_format(&png, image::ImageFormat::Png)
        .context("FFmpeg sent a picture that cannot be read")?
        .to_rgb8();
    let blank = one_colour(&picture);
    let Some(seconds) = shot.seconds else {
        std::fs::write(&output.path, &png)
            .with_context(|| format!("{} cannot be written", output.path.display()))?;
        output.filled = true;
        return Ok(json!({
            "file": output.path,
            "kind": "still",
            "width": picture.width(),
            "height": picture.height(),
            "blank": blank,
        }));
    };
    let video = clip(source, shot.cursor, shot.fps, seconds, &output.path).await?;
    output.filled = true;
    let size = |side: &str| video[side].as_u64().unwrap_or(0) as u32;
    let frames = video["nb_frames"]
        .as_str()
        .and_then(|frames| frames.parse::<u64>().ok());
    let mut result = json!({
        "file": output.path,
        "kind": "clip",
        "width": video["width"],
        "height": video["height"],
        "seconds": seconds,
        "fps": shot.fps,
        "frames": frames,
        "blank": blank,
    });
    // The clip is there whatever becomes of its sheet.
    let whole = frames.unwrap_or((seconds * f64::from(shot.fps)) as u64);
    match sheet(
        &output.path,
        shot.fps,
        whole,
        (size("width"), size("height")),
    )
    .await
    {
        Ok(sheet) => result["sheet"] = json!(sheet),
        Err(error) => {
            result["sheet"] = Value::Null;
            result["sheetError"] = json!(format!("{error:#}"));
        }
    }
    Ok(result)
}

/// A picture of one colour: what a program that forbids capturing gives, or a window that had
/// drawn nothing yet.
fn one_colour(picture: &image::RgbImage) -> bool {
    let mut pixels = picture.pixels();
    let Some(first) = pixels.next() else {
        return true;
    };
    pixels.all(|pixel| pixel == first)
}

/// One frame as a PNG.
async fn still(source: &Source, cursor: bool) -> Result<Vec<u8>> {
    let mut child = {
        let mut command = process::command(process::binary("ffmpeg"));
        command
            .args([
                "-hide_banner",
                "-loglevel",
                "error",
                "-nostdin",
                "-filter_complex",
            ])
            .arg(format!(
                "{},hwdownload,format=bgra,format=rgb24",
                self::source(source, cursor, None)
            ))
            .args([
                "-frames:v",
                "1",
                "-threads",
                "1",
                "-c:v",
                "png",
                "-f",
                "image2pipe",
                "pipe:1",
            ])
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        command
            .spawn()
            .context("Could not start FFmpeg; run superint-video doctor")?
    };
    platform::tie(&child);
    let stdout = child.stdout.take().context("Missing stdout")?;
    let stderr = child.stderr.take().context("Missing stderr")?;
    let said = tokio::spawn(process::read_diagnostics(stderr));
    let read = tokio::time::timeout(STILL_TIMEOUT, read_png(stdout)).await;
    // The picture is here or it is not coming: FFmpeg does not end by itself while the window
    // stays as it is.
    let _ = child.kill().await;
    let said = said.await.ok().and_then(Result::ok).unwrap_or_default();
    match read {
        Ok(Ok(png)) => Ok(png),
        Ok(Err(error)) => bail!(
            "No picture came from FFmpeg ({error:#}): {}",
            process::diagnostic_tail(&said).trim()
        ),
        Err(_) => bail!(
            "No picture came within {} seconds. A window on another virtual desktop sends none; neither does a program that keeps itself out of captures, as a password manager does. Do not work around that: ask the user for a screenshot.",
            STILL_TIMEOUT.as_secs()
        ),
    }
}

/// Reads one PNG from a stream that does not end with it: up to its closing chunk.
async fn read_png(mut from: impl AsyncRead + Unpin) -> Result<Vec<u8>> {
    const SIGNATURE: &[u8; 8] = b"\x89PNG\r\n\x1a\n";
    // A screen of 8192×8192 as RGB, uncompressed, with room.
    const MOST: usize = 256 * 1024 * 1024;
    let mut png = vec![0u8; SIGNATURE.len()];
    from.read_exact(&mut png)
        .await
        .context("the stream ended before a picture")?;
    ensure!(png == SIGNATURE, "the stream is not a PNG");
    loop {
        // A chunk: four bytes of length, four of name, the data, four of checksum.
        let mut head = [0u8; 8];
        from.read_exact(&mut head)
            .await
            .context("the picture broke off")?;
        let length = u32::from_be_bytes([head[0], head[1], head[2], head[3]]) as usize;
        let start = png.len();
        ensure!(start + length + 12 <= MOST, "the picture is too large");
        png.extend_from_slice(&head);
        png.resize(start + 8 + length + 4, 0);
        from.read_exact(&mut png[start + 8..])
            .await
            .context("the picture broke off")?;
        if &head[4..] == b"IEND" {
            return Ok(png);
        }
    }
}

/// A clip of exactly `seconds`, written to `output`. Answers with what FFprobe says of its
/// picture.
///
/// Two FFmpegs. The first sends every frame as it comes, with the time it came at. The second
/// spreads them over an even pace, holds the last one for as long as the clip is, so a window
/// that stood still at the end fills its seconds, cuts at the length and encodes. A window in
/// motion gives the second its seconds and it ends by itself; for a still one the first is
/// ended when the time is up, which ends the frames.
async fn clip(
    source: &Source,
    cursor: bool,
    fps: u32,
    seconds: f64,
    output: &Path,
) -> Result<Value> {
    let ffmpeg = process::binary("ffmpeg");
    let mut capture = {
        let mut command = process::command(&ffmpeg);
        command
            .args([
                "-hide_banner",
                "-loglevel",
                "error",
                "-nostdin",
                "-filter_complex",
            ])
            .arg(format!(
                "{},hwdownload,format=bgra",
                self::source(source, cursor, Some(fps))
            ))
            .args([
                "-fps_mode",
                "passthrough",
                "-c:v",
                "rawvideo",
                "-threads",
                "1",
                "-f",
                "nut",
                "pipe:1",
            ])
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        command
            .spawn()
            .context("Could not start FFmpeg; run superint-video doctor")?
    };
    platform::tie(&capture);
    let frames: Stdio = capture
        .stdout
        .take()
        .context("Missing stdout")?
        .try_into()
        .context("The frames could not be passed on")?;
    let said = tokio::spawn(process::read_diagnostics(
        capture.stderr.take().context("Missing stderr")?,
    ));

    // Under a name of its own until it is whole. Named before the encoder, so that a clip
    // that is given up ends the encoder first and takes the half file away after it.
    let part = Half::new(output.parent().context("The clip has no folder")?)?;
    let mut encode = {
        let mut command = process::command(&ffmpeg);
        command
            .args([
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "nut",
                "-i",
                "pipe:0",
                "-an",
                "-vf",
            ])
            .arg(format!(
                "setpts=PTS-STARTPTS,fps={fps},tpad=stop_mode=clone:stop_duration={seconds},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
            ))
            .args(["-t", &seconds.to_string()])
            .args(["-c:v", "libx264", "-preset", "veryfast", "-crf", "16"])
            .args([
                "-color_primaries",
                "bt709",
                "-color_trc",
                "bt709",
                "-colorspace",
                "bt709",
            ])
            .args(["-movflags", "+faststart"])
            .arg(&part.path)
            .stdin(frames)
            .stdout(Stdio::null())
            .stderr(Stdio::piped());
        // The command goes out of scope here, and with it this program's end of the pipe.
        command.spawn().context("Could not start FFmpeg")?
    };
    platform::tie(&encode);
    let complained = tokio::spawn(process::read_diagnostics(
        encode.stderr.take().context("Missing stderr")?,
    ));

    let enough = Duration::from_secs_f64(seconds) + START;
    let early = tokio::time::timeout(enough, encode.wait()).await;
    let _ = capture.kill().await;
    if early.is_err() && tokio::time::timeout(FINISH, encode.wait()).await.is_err() {
        let _ = encode.kill().await;
        bail!("The clip was not finished in time");
    }
    // Judged by the file, not by how FFmpeg ended: a capture ended in the middle of a frame
    // makes the encoder end with an error, and the clip is whole all the same.
    let (video, unread) = match media::probe(&part.path).await {
        Ok(info) => (
            info["streams"]
                .as_array()
                .into_iter()
                .flatten()
                .find(|stream| stream["codec_type"] == "video")
                .cloned(),
            None,
        ),
        Err(error) => (None, Some(error)),
    };
    let Some(video) = video else {
        // No file, or none FFprobe can read: what the two FFmpegs said tells why.
        let complained = complained
            .await
            .ok()
            .and_then(Result::ok)
            .unwrap_or_default();
        let said = said.await.ok().and_then(Result::ok).unwrap_or_default();
        let told = format!(
            "{} {}",
            process::diagnostic_tail(&said).trim(),
            process::diagnostic_tail(&complained).trim()
        );
        match (told.trim(), unread) {
            ("", Some(error)) => bail!("The clip could not be checked: {error:#}"),
            ("", None) => bail!("No clip came, and FFmpeg did not say why"),
            (told, _) => bail!("No clip came: {told}"),
        }
    };
    // Over the empty file that held the name.
    part.put(output)?;
    Ok(video)
}

/// The clip while it is written, under a name of its own in the folder it will lie in. Given
/// up, it is removed; Windows keeps a file for a moment while the FFmpeg that wrote it ends, so
/// that is tried for up to a second.
struct Half {
    path: PathBuf,
    done: bool,
}

impl Half {
    fn new(folder: &Path) -> Result<Self> {
        let (_, path) = tempfile::Builder::new()
            .prefix(".superint-capture-")
            .suffix(".mp4")
            .tempfile_in(folder)?
            .keep()
            .context("The clip has no file to be written to")?;
        Ok(Self { path, done: false })
    }

    /// The whole clip under its real name, over the empty file that held it.
    fn put(mut self, output: &Path) -> Result<()> {
        std::fs::rename(&self.path, output)
            .with_context(|| format!("The clip could not be put at {}", output.display()))?;
        self.done = true;
        Ok(())
    }
}

impl Drop for Half {
    fn drop(&mut self) {
        if self.done {
            return;
        }
        for _ in 0..100 {
            match std::fs::remove_file(&self.path) {
                Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
                    std::thread::sleep(Duration::from_millis(10));
                }
                _ => return,
            }
        }
    }
}

/// A clip as one picture, because an agent cannot watch a clip: frames at an even pace from the
/// first one on, two a second for a short clip and twelve in all for a long one, each with the
/// second it is from underneath. It lies beside the clip as `<name>-sheet.png`.
async fn sheet(clip: &Path, fps: u32, frames: u64, full: (u32, u32)) -> Result<PathBuf> {
    ensure!(
        frames > 0 && full.0 > 0 && full.1 > 0,
        "The clip has no frames to show"
    );
    let rate = Fps { num: fps, den: 1 };
    let count = ((rate.seconds(frames) * 2.0).ceil() as u64)
        .clamp(4, 12)
        .min(frames);
    // A thumbnail fits 384 × 216 in the clip's own proportions.
    let fit = f64::min(384.0 / f64::from(full.0), 216.0 / f64::from(full.1));
    let side = |pixels: u32| ((f64::from(pixels) * fit).round() as u32).max(1);
    let small = (side(full.0), side(full.1));
    // Each frame is sought for by itself, a few at a time: a long clip costs no more than a
    // short one, and the second under a thumbnail is the frame's own.
    let thumb = |index: u64| async move {
        let frame = index * frames / count;
        let one = decode::Take {
            range: Some((frame, frame)),
            scale: Some(small),
            ..decode::Take::default()
        };
        let read = async {
            let mut stream = decode::Stream::open(clip, rate, full, &one, decode::Pixels::Rgb)?;
            let mut pixels = Vec::new();
            let came = stream.next(&mut pixels).await?;
            stream.finish().await?;
            ensure!(came, "Frame {frame} is missing from the clip");
            image::RgbImage::from_raw(small.0, small.1, pixels).context("Frame of the wrong size")
        };
        let picture = tokio::time::timeout(Duration::from_secs(60), read)
            .await
            .context("A frame of the clip took too long to read")??;
        anyhow::Ok((format!("{:.1}s", rate.seconds(frame)), picture))
    };
    let thumbs: Vec<(String, image::RgbImage)> = futures::stream::iter((0..count).map(thumb))
        .buffered(4)
        .try_collect()
        .await?;
    let path = sheet_path(clip);
    let mut png = std::io::Cursor::new(Vec::new());
    renderer::contact_sheet(&thumbs).write_to(&mut png, image::ImageFormat::Png)?;
    // Like the clip itself, a sheet never replaces a file.
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .with_context(|| format!("The sheet could not be written to {}", path.display()))?;
    std::io::Write::write_all(&mut file, png.get_ref())
        .with_context(|| format!("The sheet could not be written to {}", path.display()))?;
    Ok(path)
}

/// A rectangle on the desktop in the screen's own pixels: left, top, right, bottom.
#[cfg(any(windows, test))]
type Area = [i32; 4];

/// The smallest rectangle that holds both.
#[cfg(any(windows, test))]
fn around(one: Area, other: Area) -> Area {
    [
        one[0].min(other[0]),
        one[1].min(other[1]),
        one[2].max(other[2]),
        one[3].max(other[3]),
    ]
}

/// Whether two rectangles share at least one pixel.
#[cfg(any(windows, test))]
fn overlap(one: Area, other: Area) -> bool {
    one[0] < other[2] && other[0] < one[2] && one[1] < other[3] && other[1] < one[3]
}

/// What to cut off a screen's left, top, right and bottom so that `frame` is left, and whether
/// part of the frame lies outside the screen and is lost. None when next to nothing of the
/// frame is on the screen.
#[cfg(any(windows, test))]
fn crop(frame: Area, screen: Area) -> Option<([u32; 4], bool)> {
    let edges = [
        i64::from(frame[0]) - i64::from(screen[0]),
        i64::from(frame[1]) - i64::from(screen[1]),
        i64::from(screen[2]) - i64::from(frame[2]),
        i64::from(screen[3]) - i64::from(frame[3]),
    ];
    let cut = edges.iter().any(|edge| *edge < 0);
    let [left, top, right, bottom] = edges.map(|edge| edge.max(0));
    let width = i64::from(screen[2]) - i64::from(screen[0]) - left - right;
    let height = i64::from(screen[3]) - i64::from(screen[1]) - top - bottom;
    (width >= 2 && height >= 2).then(|| ([left, top, right, bottom].map(|edge| edge as u32), cut))
}

#[cfg(windows)]
mod platform {
    use super::{Area, Screen, Source, Window, around, overlap};
    use anyhow::{Context, Result, bail};
    use std::ffi::c_void;
    use std::path::Path;
    use std::ptr::{null, null_mut};
    use std::sync::OnceLock;
    use std::time::Duration;

    /// A window that was minimized has drawn itself again after about this long.
    const SETTLE: Duration = Duration::from_millis(800);

    type Handle = *mut c_void;
    type EachWindow = unsafe extern "system" fn(Handle, isize) -> i32;
    type EachMonitor = unsafe extern "system" fn(Handle, Handle, *mut Rect, isize) -> i32;
    type SetThreadDpi = unsafe extern "system" fn(Handle) -> Handle;

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    impl Rect {
        fn area(self) -> Area {
            [self.left, self.top, self.right, self.bottom]
        }
    }

    /// `MONITORINFO`.
    #[repr(C)]
    struct MonitorInfo {
        size: u32,
        monitor: Rect,
        work: Rect,
        flags: u32,
    }

    /// `WINDOWPLACEMENT`.
    #[repr(C)]
    struct Placement {
        size: u32,
        flags: u32,
        show: u32,
        minimized_at: [i32; 2],
        maximized_at: [i32; 2],
        normal: Rect,
    }

    /// `JOBOBJECT_EXTENDED_LIMIT_INFORMATION`. Only `flags` is ever set.
    #[repr(C)]
    struct JobLimits {
        process_time: i64,
        job_time: i64,
        flags: u32,
        least_memory: usize,
        most_memory: usize,
        processes: u32,
        affinity: usize,
        priority: u32,
        scheduling: u32,
        io: [u64; 6],
        process_memory: usize,
        job_memory: usize,
        peak_process_memory: usize,
        peak_job_memory: usize,
    }
    // The sizes Windows expects; a wrong field would show here.
    const _: () = assert!(size_of::<Placement>() == 44);
    #[cfg(target_pointer_width = "64")]
    const _: () = assert!(size_of::<JobLimits>() == 144);

    #[link(name = "user32")]
    unsafe extern "system" {
        fn EnumWindows(each: EachWindow, data: isize) -> i32;
        fn IsWindow(window: Handle) -> i32;
        fn IsWindowVisible(window: Handle) -> i32;
        fn IsIconic(window: Handle) -> i32;
        fn GetWindowTextLengthW(window: Handle) -> i32;
        fn GetWindowTextW(window: Handle, text: *mut u16, most: i32) -> i32;
        fn GetClassNameW(window: Handle, text: *mut u16, most: i32) -> i32;
        fn GetWindowThreadProcessId(window: Handle, process_id: *mut u32) -> u32;
        fn GetWindowLongPtrW(window: Handle, index: i32) -> isize;
        fn GetWindow(window: Handle, relation: u32) -> Handle;
        fn FindWindowExW(
            parent: Handle,
            after: Handle,
            class: *const u16,
            title: *const u16,
        ) -> Handle;
        fn ShowWindowAsync(window: Handle, command: i32) -> i32;
        fn GetWindowPlacement(window: Handle, placement: *mut Placement) -> i32;
        fn GetForegroundWindow() -> Handle;
        fn EnumDisplayMonitors(
            context: Handle,
            clip: *const Rect,
            each: EachMonitor,
            data: isize,
        ) -> i32;
        fn GetMonitorInfoW(monitor: Handle, info: *mut MonitorInfo) -> i32;
        fn MonitorFromWindow(window: Handle, otherwise: u32) -> Handle;
    }

    #[link(name = "dwmapi")]
    unsafe extern "system" {
        fn DwmGetWindowAttribute(
            window: Handle,
            attribute: u32,
            value: *mut c_void,
            size: u32,
        ) -> i32;
    }

    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn OpenProcess(access: u32, inherit: i32, process_id: u32) -> Handle;
        fn QueryFullProcessImageNameW(
            process: Handle,
            flags: u32,
            name: *mut u16,
            size: *mut u32,
        ) -> i32;
        fn CloseHandle(handle: Handle) -> i32;
        fn GetModuleHandleW(name: *const u16) -> Handle;
        fn GetProcAddress(module: Handle, name: *const u8) -> *const c_void;
        fn CreateJobObjectW(security: *const c_void, name: *const u16) -> Handle;
        fn SetInformationJobObject(
            job: Handle,
            class: u32,
            information: *const c_void,
            size: u32,
        ) -> i32;
        fn AssignProcessToJobObject(job: Handle, process: Handle) -> i32;
    }

    /// `GWL_EXSTYLE` and the two styles that say whether a window is one of the taskbar's.
    const EXTENDED_STYLE: i32 = -20;
    const TOOL_WINDOW: isize = 0x80;
    const APP_WINDOW: isize = 0x4_0000;
    /// `GW_OWNER`.
    const OWNER: u32 = 4;
    /// `DWMWA_EXTENDED_FRAME_BOUNDS` and `DWMWA_CLOAKED`.
    const FRAME_BOUNDS: u32 = 9;
    const CLOAKED: u32 = 14;
    /// `SW_SHOWNOACTIVATE`, `SW_MINIMIZE`, `SW_SHOWMINNOACTIVE` and `SW_RESTORE`.
    const SHOW_QUIETLY: i32 = 4;
    const MINIMIZE: i32 = 6;
    const MINIMIZE_QUIETLY: i32 = 7;
    const RESTORE: i32 = 9;
    /// `WPF_RESTORETOMAXIMIZED`.
    const MAXIMIZED_BEFORE: u32 = 2;
    /// `JobObjectExtendedLimitInformation` and `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`.
    const JOB_LIMITS: u32 = 9;
    const END_WITH_JOB: u32 = 0x2000;
    /// `MONITOR_DEFAULTTONEAREST` and `MONITORINFOF_PRIMARY`.
    const NEAREST: u32 = 2;
    const PRIMARY: u32 = 1;
    /// `PROCESS_QUERY_LIMITED_INFORMATION`.
    const ASK_ONLY: u32 = 0x1000;
    /// `DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2`.
    const PER_MONITOR: isize = -4;

    fn wide(text: &str) -> Vec<u16> {
        text.encode_utf16().chain(std::iter::once(0)).collect()
    }

    fn handle(id: u64) -> Handle {
        id as usize as Handle
    }

    fn id(handle: Handle) -> u64 {
        handle as usize as u64
    }

    /// While this lives, sizes and places asked for on this thread are in the screen's own
    /// pixels, also where Windows scales a screen to 150 %. A program that has not said it
    /// understands scaling gets them divided down otherwise. The call came with Windows 10
    /// 1607 and is looked up by name, so that an older Windows still starts this program.
    struct TruePixels {
        set: Option<SetThreadDpi>,
        before: Handle,
    }

    impl TruePixels {
        fn new() -> Self {
            let user32 = wide("user32.dll");
            // SAFETY: both names are NUL-terminated and outlive the calls; a missing module or
            // function comes back as null.
            let found = unsafe {
                let module = GetModuleHandleW(user32.as_ptr());
                if module.is_null() {
                    null()
                } else {
                    GetProcAddress(module, c"SetThreadDpiAwarenessContext".as_ptr().cast())
                }
            };
            if found.is_null() {
                return Self {
                    set: None,
                    before: null_mut(),
                };
            }
            // SAFETY: the address is that of `SetThreadDpiAwarenessContext`, which has this
            // signature.
            let set: SetThreadDpi = unsafe { std::mem::transmute(found) };
            // SAFETY: the value is one of the contexts Windows defines; it answers with the
            // one before, or null when it refuses.
            let before = unsafe { set(PER_MONITOR as Handle) };
            Self {
                set: Some(set),
                before,
            }
        }
    }

    impl Drop for TruePixels {
        fn drop(&mut self) {
            if let Some(set) = self.set
                && !self.before.is_null()
            {
                // SAFETY: `before` is the context this thread had, as Windows returned it.
                unsafe { set(self.before) };
            }
        }
    }

    /// Every window that stands on the desktop by itself, front to back.
    fn top_level() -> Vec<Handle> {
        unsafe extern "system" fn each(window: Handle, list: isize) -> i32 {
            // SAFETY: `list` is the vector `top_level` passed, alive for the whole enumeration.
            unsafe { (*(list as *mut Vec<Handle>)).push(window) };
            1
        }
        let mut handles: Vec<Handle> = Vec::new();
        // SAFETY: the callback gets the address of `handles`, which outlives the call.
        unsafe { EnumWindows(each, &raw mut handles as isize) };
        handles
    }

    /// The windows the taskbar and Alt+Tab show, front to back.
    pub fn windows() -> Vec<Window> {
        let _pixels = TruePixels::new();
        top_level().into_iter().filter_map(describe).collect()
    }

    /// A window as the list shows it; none for one the taskbar would not show either.
    fn describe(window: Handle) -> Option<Window> {
        // SAFETY: each call takes a window handle and nothing else. A handle that has gone
        // stale since the enumeration makes them answer no or zero, which reads as "not shown".
        let (visible, minimized, style, owned) = unsafe {
            (
                IsWindowVisible(window) != 0,
                IsIconic(window) != 0,
                GetWindowLongPtrW(window, EXTENDED_STYLE),
                !GetWindow(window, OWNER).is_null(),
            )
        };
        let app_window = style & APP_WINDOW != 0;
        if !visible || ((style & TOOL_WINDOW != 0 || owned) && !app_window) || cloaked(window) {
            return None;
        }
        let title = title(window);
        let class = class(window);
        // The desktop is a window with a title too.
        if title.is_empty() || matches!(class.as_str(), "Progman" | "WorkerW") {
            return None;
        }
        let size = match minimized {
            true => None,
            false => {
                let frame = bounds(window)?;
                let (width, height) = (frame.right - frame.left, frame.bottom - frame.top);
                if width <= 0 || height <= 0 {
                    return None;
                }
                Some((width as u32, height as u32))
            }
        };
        Some(Window {
            id: id(window),
            app: program(window, &class),
            title,
            minimized,
            width: size.map(|(width, _)| width),
            height: size.map(|(_, height)| height),
        })
    }

    /// Hidden by Windows although it counts as visible: a Store app that is asleep, or a
    /// window on another virtual desktop.
    fn cloaked(window: Handle) -> bool {
        let mut cloaked = 0u32;
        // SAFETY: `cloaked` is the four bytes the attribute is, and outlives the call.
        let asked = unsafe {
            DwmGetWindowAttribute(
                window,
                CLOAKED,
                (&raw mut cloaked).cast(),
                size_of::<u32>() as u32,
            )
        };
        asked == 0 && cloaked != 0
    }

    /// Where the window's visible frame is on the desktop, in the screen's own pixels.
    fn bounds(window: Handle) -> Option<Rect> {
        let mut frame = Rect::default();
        // SAFETY: `frame` is the sixteen bytes the attribute is, and outlives the call.
        let asked = unsafe {
            DwmGetWindowAttribute(
                window,
                FRAME_BOUNDS,
                (&raw mut frame).cast(),
                size_of::<Rect>() as u32,
            )
        };
        (asked == 0).then_some(frame)
    }

    fn title(window: Handle) -> String {
        // SAFETY: the buffer holds the length Windows named plus the closing NUL, and the call
        // is told so.
        unsafe {
            let length = GetWindowTextLengthW(window);
            if length <= 0 {
                return String::new();
            }
            let mut text = vec![0u16; length as usize + 1];
            let written = GetWindowTextW(window, text.as_mut_ptr(), text.len() as i32);
            String::from_utf16_lossy(&text[..written.clamp(0, length) as usize])
        }
    }

    fn class(window: Handle) -> String {
        let mut text = [0u16; 256];
        // SAFETY: the buffer is as long as the call is told; a class name has at most 256
        // characters.
        let written = unsafe { GetClassNameW(window, text.as_mut_ptr(), text.len() as i32) };
        String::from_utf16_lossy(&text[..written.clamp(0, 255) as usize])
    }

    /// The file name of the program a window belongs to, without `.exe`.
    fn program(window: Handle, class: &str) -> String {
        // A Store app's window belongs to a host program that frames all of them; the app
        // itself is a window inside it.
        let inside = match class {
            "ApplicationFrameWindow" => {
                let core = wide("Windows.UI.Core.CoreWindow");
                // SAFETY: the class name is NUL-terminated and outlives the call.
                unsafe { FindWindowExW(window, null_mut(), core.as_ptr(), null()) }
            }
            _ => null_mut(),
        };
        let owner = if inside.is_null() { window } else { inside };
        let mut process_id = 0u32;
        // SAFETY: `process_id` outlives the call.
        unsafe { GetWindowThreadProcessId(owner, &mut process_id) };
        image_name(process_id).unwrap_or_default()
    }

    fn image_name(process_id: u32) -> Option<String> {
        // SAFETY: the handle is checked before use and closed once; the buffer is as long as
        // `size` says.
        let path = unsafe {
            let process = OpenProcess(ASK_ONLY, 0, process_id);
            if process.is_null() {
                return None;
            }
            let mut name = [0u16; 1024];
            let mut size = name.len() as u32;
            let asked = QueryFullProcessImageNameW(process, 0, name.as_mut_ptr(), &mut size);
            CloseHandle(process);
            if asked == 0 {
                return None;
            }
            String::from_utf16_lossy(&name[..(size as usize).min(name.len())])
        };
        Some(Path::new(&path).file_stem()?.to_string_lossy().into_owned())
    }

    fn monitor_info(monitor: Handle) -> Option<MonitorInfo> {
        let mut info = MonitorInfo {
            size: size_of::<MonitorInfo>() as u32,
            monitor: Rect::default(),
            work: Rect::default(),
            flags: 0,
        };
        // SAFETY: `info` says its own size and outlives the call.
        (unsafe { GetMonitorInfoW(monitor, &mut info) } != 0).then_some(info)
    }

    pub fn screens() -> Vec<Screen> {
        unsafe extern "system" fn each(
            monitor: Handle,
            _context: Handle,
            _area: *mut Rect,
            list: isize,
        ) -> i32 {
            // SAFETY: `list` is the vector `screens` passed, alive for the whole enumeration.
            unsafe { (*(list as *mut Vec<Handle>)).push(monitor) };
            1
        }
        let _pixels = TruePixels::new();
        let mut handles: Vec<Handle> = Vec::new();
        // SAFETY: the callback gets the address of `handles`, which outlives the call.
        unsafe { EnumDisplayMonitors(null_mut(), null(), each, &raw mut handles as isize) };
        let mut found: Vec<(Handle, MonitorInfo)> = handles
            .into_iter()
            .filter_map(|monitor| Some((monitor, monitor_info(monitor)?)))
            .collect();
        // The main screen first, the others from left to right, then from the top.
        found.sort_by_key(|(_, info)| {
            (
                info.flags & PRIMARY == 0,
                info.monitor.left,
                info.monitor.top,
            )
        });
        found
            .into_iter()
            .enumerate()
            .map(|(index, (monitor, info))| Screen {
                number: index + 1,
                width: (info.monitor.right - info.monitor.left).max(0) as u32,
                height: (info.monitor.bottom - info.monitor.top).max(0) as u32,
                primary: info.flags & PRIMARY != 0,
                handle: id(monitor),
            })
            .collect()
    }

    /// Whether the window is minimized now; none when it is gone.
    pub fn minimized(window: u64) -> Option<bool> {
        // SAFETY: both calls take a window handle and answer no for one that is gone.
        unsafe { (IsWindow(handle(window)) != 0).then(|| IsIconic(handle(window)) != 0) }
    }

    /// A minimized window shown for as long as this lives, then minimized again.
    pub struct Shown {
        window: u64,
        /// It was shown the way that also puts it in front of the user.
        in_front: bool,
    }

    /// Shows a minimized window and waits until it has drawn itself.
    ///
    /// Where that is enough it is shown without being made the active window: a picture needs
    /// the window drawn, not in front, and the keyboard stays where the user has it. Two cases
    /// need the real thing, which also gives the window the keyboard for that moment:
    /// `in_front`, for a picture of the screen, and a window that was maximized before it was
    /// minimized, which only a restore brings back at that size.
    ///
    /// The window is asked to show itself, not shown from here, so a program that does not
    /// answer cannot hold this up.
    pub async fn show(window: u64, in_front: bool) -> Result<Shown> {
        let in_front = in_front || maximized_before(window);
        let command = if in_front { RESTORE } else { SHOW_QUIETLY };
        // SAFETY: the call takes a window handle and only leaves a request with the window.
        unsafe { ShowWindowAsync(handle(window), command) };
        let shown = Shown { window, in_front };
        tokio::time::sleep(SETTLE).await;
        match minimized(window) {
            Some(false) => Ok(shown),
            Some(true) => bail!(
                "The window is minimized and could not be shown. A program that runs as administrator does not let others show it, and one that does not answer cannot. Ask the user to open the window, then capture again."
            ),
            None => bail!("The window was closed"),
        }
    }

    /// Whether the window is the one the user works in: it has the keyboard, and draws itself
    /// as the active window.
    pub fn active(window: u64) -> bool {
        // SAFETY: the call takes nothing and answers with a handle or null.
        unsafe { GetForegroundWindow() == handle(window) }
    }

    /// Whether a minimized window goes back to filling its screen when it is shown again.
    fn maximized_before(window: u64) -> bool {
        let mut placement = Placement {
            size: size_of::<Placement>() as u32,
            flags: 0,
            show: 0,
            minimized_at: [0; 2],
            maximized_at: [0; 2],
            normal: Rect::default(),
        };
        // SAFETY: `placement` says its own size and outlives the call.
        let asked = unsafe { GetWindowPlacement(handle(window), &mut placement) };
        asked != 0 && placement.flags & MAXIMIZED_BEFORE != 0
    }

    impl Drop for Shown {
        fn drop(&mut self) {
            let window = handle(self.window);
            // SAFETY: the calls take a window handle or nothing; a window that is gone by now
            // makes the request fail.
            unsafe {
                // Minimized the usual way, a window that is in front hands the keyboard to the
                // window behind it: back to where the user was. One that is not in front, or
                // no longer, goes without touching that.
                let ahead = self.in_front && GetForegroundWindow() == window;
                ShowWindowAsync(window, if ahead { MINIMIZE } else { MINIMIZE_QUIETLY });
            }
        }
    }

    /// Where the windows a window has open over it are: its menus, tooltips and dialogs are
    /// windows of their own that it owns, directly or through one another.
    fn owned(target: Handle) -> Vec<Area> {
        let belongs = |window: Handle| {
            let mut owner = window;
            // An owner's owner, a few steps up; far more than any program nests them.
            for _ in 0..16 {
                // SAFETY: the call takes a window handle and answers null for none or a
                // stale one.
                owner = unsafe { GetWindow(owner, OWNER) };
                if owner.is_null() {
                    return false;
                }
                if owner == target {
                    return true;
                }
            }
            false
        };
        top_level()
            .into_iter()
            .filter(|window| *window != target && belongs(*window))
            .filter(|window| {
                // SAFETY: both calls take a window handle and answer no for a stale one.
                let shown = unsafe { IsWindowVisible(*window) != 0 && IsIconic(*window) == 0 };
                shown && !cloaked(*window)
            })
            .filter_map(|window| bounds(window).map(Rect::area))
            .filter(|area| area[2] > area[0] && area[3] > area[1])
            .collect()
    }

    /// The screen a window is on, less what lies outside the window and what it has open over
    /// it: that part of the screen. And whether some of it lies outside the screen, where no
    /// picture of the screen has it.
    pub fn region(window: u64) -> Result<(Source, bool)> {
        let _pixels = TruePixels::new();
        let target = handle(window);
        let mut frame = bounds(target)
            .context("The window has no place on a screen")?
            .area();
        // SAFETY: the call takes a window handle and answers with the nearest screen.
        let monitor = unsafe { MonitorFromWindow(target, NEAREST) };
        let screen = monitor_info(monitor)
            .context("The window's screen could not be read")?
            .monitor
            .area();
        // What it owns on another screen stays out: it would only widen the picture.
        for area in owned(target) {
            if overlap(area, screen) {
                frame = around(frame, area);
            }
        }
        let (crop, cut) = super::crop(frame, screen).context("The window is not on its screen")?;
        Ok((
            Source::Screen {
                handle: id(monitor),
                crop,
            },
            cut,
        ))
    }

    /// Ties a child to this program's life: when this program ends, however it ends, Windows
    /// ends the child with it. An FFmpeg that captures a window which stands still would
    /// otherwise wait for its next frame for as long as the window stays as it is.
    pub fn tie(child: &tokio::process::Child) {
        // The job's handle as a number, 0 for none. It is never closed: Windows closes it when
        // this program ends, and that is what ends the children.
        static JOB: OnceLock<usize> = OnceLock::new();
        let job = *JOB.get_or_init(|| {
            // SAFETY: a job without a name and with default security; `limits` is all zeros
            // but for its flags, which is a valid value of every field, says its own size and
            // outlives the call. A handle that could not be set up is closed again.
            unsafe {
                let job = CreateJobObjectW(null(), null());
                if job.is_null() {
                    return 0;
                }
                let mut limits: JobLimits = std::mem::zeroed();
                limits.flags = END_WITH_JOB;
                let set = SetInformationJobObject(
                    job,
                    JOB_LIMITS,
                    (&raw const limits).cast(),
                    size_of::<JobLimits>() as u32,
                );
                if set == 0 {
                    CloseHandle(job);
                    return 0;
                }
                job as usize
            }
        });
        if job != 0
            && let Some(process) = child.raw_handle()
        {
            // SAFETY: both handles are open: the job's for as long as this program runs, the
            // child's for as long as `child` lives. A child that cannot be added stays as it
            // was, ended by this program when it lets go of it.
            unsafe { AssignProcessToJobObject(job as Handle, process) };
        }
    }
}

#[cfg(not(windows))]
mod platform {
    use super::{ONLY_WINDOWS, Screen, Source, Window};
    use anyhow::{Result, bail};

    pub fn windows() -> Vec<Window> {
        Vec::new()
    }

    pub fn screens() -> Vec<Screen> {
        Vec::new()
    }

    pub fn minimized(_window: u64) -> Option<bool> {
        None
    }

    pub struct Shown;

    pub async fn show(_window: u64, _in_front: bool) -> Result<Shown> {
        Ok(Shown)
    }

    pub fn active(_window: u64) -> bool {
        false
    }

    pub fn region(_window: u64) -> Result<(Source, bool)> {
        bail!(ONLY_WINDOWS)
    }

    pub fn tie(_child: &tokio::process::Child) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    fn window(id: u64, app: &str, title: &str) -> Window {
        Window {
            id,
            app: app.into(),
            title: title.into(),
            minimized: false,
            width: Some(800),
            height: Some(600),
        }
    }

    #[test]
    fn a_program_wins_over_a_window_that_only_mentions_it() {
        let open = [
            window(1, "chrome", "Google Antigravity - Google Chrome"),
            window(2, "Antigravity", "film.rs - Antigravity"),
            window(3, "AntigravityHelper", "Updater"),
            window(4, "notepad", "notes"),
        ];
        let ids = |name: &str| -> Vec<u64> {
            matching(&open, name)
                .into_iter()
                .map(|window| window.id)
                .collect()
        };
        assert_eq!(ids("antigravity"), [2, 3, 1]);
        assert_eq!(ids(" Antigravity.exe "), [2, 3, 1]);
        assert_eq!(ids("gravity"), [2, 3, 1]);
        assert_eq!(ids("notes"), [4]);
        assert!(ids("excel").is_empty());
        assert!(ids("  ").is_empty());
    }

    #[test]
    fn the_window_used_last_comes_first_among_equals() {
        let open = [
            window(7, "chrome", "Mail"),
            window(5, "chrome", "Docs"),
            window(9, "code", "chrome.rs"),
        ];
        let (first, others) = choose(&open, Some("chrome"), None).unwrap();
        assert_eq!(first.id, 7);
        assert_eq!(
            others.iter().map(|window| window.id).collect::<Vec<_>>(),
            [5, 9]
        );
        assert_eq!(choose(&open, None, Some(9)).unwrap().0.id, 9);
        assert!(choose(&open, None, Some(4)).is_err());
        let none = choose(&open, Some("excel"), None).unwrap_err().to_string();
        assert!(none.contains("chrome, code"), "{none}");
    }

    #[test]
    fn pictures_of_other_programs_wait_for_the_users_permission() {
        let refused = permitted(&Settings::default()).unwrap_err().to_string();
        assert!(
            refused.contains("Setup in the app") && refused.contains("Do not switch it on"),
            "{refused}"
        );
        let allowed = Settings {
            allow_capture: true,
            ..Settings::default()
        };
        assert!(permitted(&allowed).is_ok());
    }

    #[test]
    fn a_file_is_named_after_the_program() {
        assert_eq!(slug("Antigravity"), "antigravity");
        assert_eq!(slug("Adobe Premiere Pro (Beta)"), "adobe-premiere-pro-beta");
        assert_eq!(slug("WINWORD"), "winword");
        assert_eq!(slug("Über"), "ber");
        assert_eq!(slug("  "), "window");
    }

    #[test]
    fn ffmpeg_is_pointed_at_the_window_or_the_screen() {
        let window = Source::Window {
            id: 3869786,
            frame: true,
        };
        assert_eq!(
            source(&window, false, None),
            "gfxcapture=hwnd=3869786:capture_border=1:capture_cursor=0"
        );
        assert_eq!(
            source(&window, true, Some(30)),
            "gfxcapture=hwnd=3869786:capture_border=1:capture_cursor=1:max_framerate=30:width=-2:height=-2"
        );
        let part = Source::Screen {
            handle: 65537,
            crop: [120, 80, 1538, 768],
        };
        assert_eq!(
            source(&part, false, None),
            "gfxcapture=hmonitor=65537:crop_left=120:crop_top=80:crop_right=1538:crop_bottom=768:capture_cursor=0"
        );
        assert!(lists_source(
            " .. gfxcapture        |->V       Capture graphics/screen content as a video source"
        ));
        assert!(!lists_source(
            " .. ddagrab           |->V       Grab Windows Desktop images using Desktop Duplication API"
        ));
    }

    #[test]
    fn a_film_gets_the_next_free_number_and_nothing_is_written_over() {
        let folder = tempfile::tempdir().unwrap();
        let film = project::display_path(folder.path()).unwrap();
        let elsewhere = tempfile::tempdir().unwrap();
        let still = Shot::default();
        // No film and no name: nowhere to put it.
        assert!(output_path(&still, "app", elsewhere.path()).is_err());
        let named = Shot {
            project: Some(film.clone()),
            ..Shot::default()
        };
        assert!(output_path(&named, "app", elsewhere.path()).is_err());

        std::fs::write(film.join("video.json"), "{}").unwrap();
        let live = film.join("process").join("live");
        assert_eq!(
            output_path(&named, "app", elsewhere.path()).unwrap(),
            live.join("app-01.png")
        );
        // The film can be named by its video.json, or be the folder the command runs in.
        let by_file = Shot {
            project: Some(film.join("video.json")),
            seconds: Some(4.0),
            ..Shot::default()
        };
        assert_eq!(
            output_path(&by_file, "app", elsewhere.path()).unwrap(),
            live.join("app-01.mp4")
        );
        std::fs::create_dir_all(&live).unwrap();
        std::fs::write(live.join("app-01.png"), "").unwrap();
        assert_eq!(
            output_path(&still, "app", &film).unwrap(),
            live.join("app-02.png")
        );
        // Stills and clips share the numbers, and a sheet left behind keeps its number taken.
        assert_eq!(
            output_path(&by_file, "app", elsewhere.path()).unwrap(),
            live.join("app-02.mp4")
        );
        std::fs::write(live.join("app-02.mp4"), "").unwrap();
        std::fs::write(live.join("app-03-sheet.png"), "").unwrap();
        assert_eq!(
            output_path(&still, "app", &film).unwrap(),
            live.join("app-04.png")
        );
        assert_eq!(
            output_path(&still, "other", &film).unwrap(),
            live.join("other-01.png")
        );

        // A name: inside the film when one is named, with the ending the kind has.
        let inside = Shot {
            output: Some("references/menu".into()),
            ..named.clone()
        };
        assert_eq!(
            output_path(&inside, "app", elsewhere.path()).unwrap(),
            film.join("references").join("menu.png")
        );
        let loose = Shot {
            output: Some("menu.PNG".into()),
            ..Shot::default()
        };
        assert_eq!(
            output_path(&loose, "app", elsewhere.path()).unwrap(),
            elsewhere.path().join("menu.PNG")
        );
        let wrong = Shot {
            output: Some("menu.png".into()),
            seconds: Some(2.0),
            ..Shot::default()
        };
        let refused = output_path(&wrong, "app", elsewhere.path()).unwrap_err();
        assert!(refused.to_string().contains(".mp4"), "{refused}");
        std::fs::write(elsewhere.path().join("menu.PNG"), "").unwrap();
        let taken = output_path(&loose, "app", elsewhere.path()).unwrap_err();
        assert!(taken.to_string().contains("is there already"), "{taken}");

        // A clip is refused where its sheet would be written over.
        let clip = Shot {
            output: Some("open.mp4".into()),
            seconds: Some(2.0),
            ..Shot::default()
        };
        assert!(output_path(&clip, "app", elsewhere.path()).is_ok());
        std::fs::write(elsewhere.path().join("open-sheet.png"), "").unwrap();
        let sheet = output_path(&clip, "app", elsewhere.path()).unwrap_err();
        assert!(sheet.to_string().contains("open-sheet.png"), "{sheet}");

        // A folder is not a file's name.
        for folder in ["references/", "references\\", "."] {
            let named = Shot {
                output: Some(folder.into()),
                ..named.clone()
            };
            let refused = output_path(&named, "app", elsewhere.path()).unwrap_err();
            assert!(refused.to_string().contains("names a folder"), "{refused}");
        }
    }

    #[test]
    fn a_film_is_named_by_its_folder_or_its_video_json() {
        let folder = tempfile::tempdir().unwrap();
        let film = project::display_path(folder.path()).unwrap();
        std::fs::write(film.join("video.json"), "{}").unwrap();
        assert_eq!(film_folder(&film).unwrap(), film);
        assert_eq!(film_folder(&film.join("video.json")).unwrap(), film);
        assert!(film_folder(&film.join("scenes")).is_err());
        // A bare `video.json` means the one in the folder the command runs in: its parent is
        // that folder, not the empty path, which names nothing.
        let bare = film_folder(Path::new("video.json"));
        let here = std::env::current_dir().unwrap();
        match here.join("video.json").is_file() {
            true => assert_eq!(bare.unwrap(), project::display_path(&here).unwrap()),
            false => assert!(bare.unwrap_err().to_string().contains("is not a film")),
        }
    }

    #[test]
    fn a_name_is_held_from_the_start_and_given_up_when_nothing_comes() {
        let folder = tempfile::tempdir().unwrap();
        let film = project::display_path(folder.path()).unwrap();
        std::fs::write(film.join("video.json"), "{}").unwrap();
        let live = film.join("process").join("live");
        let shot = Shot {
            project: Some(film.clone()),
            ..Shot::default()
        };
        // Two captures at once get two numbers.
        let first = claim(&shot, "app", &film).unwrap();
        let mut second = claim(&shot, "app", &film).unwrap();
        assert_eq!(first.path, live.join("app-01.png"));
        assert_eq!(second.path, live.join("app-02.png"));
        assert!(first.path.is_file() && second.path.is_file());
        // The one that came to nothing gives its name up, the other keeps its file.
        drop(first);
        std::fs::write(&second.path, "picture").unwrap();
        second.filled = true;
        drop(second);
        assert!(!live.join("app-01.png").exists());
        assert_eq!(
            std::fs::read_to_string(live.join("app-02.png")).unwrap(),
            "picture"
        );

        // A name that is taken is refused, and the file there stays as it is.
        let named = Shot {
            output: Some(live.join("app-02.png")),
            ..Shot::default()
        };
        assert!(claim(&named, "app", &film).is_err());
        assert_eq!(
            std::fs::read_to_string(live.join("app-02.png")).unwrap(),
            "picture"
        );
    }

    #[test]
    fn a_screen_is_cut_down_to_the_window_and_what_it_has_open() {
        let screen = [0, 0, 2560, 1440];
        // Inside the screen: what is cut off each side, and nothing is lost.
        assert_eq!(
            crop([100, 50, 1100, 650], screen),
            Some(([100, 50, 1460, 790], false))
        );
        // A second screen to the left of the main one has negative places.
        assert_eq!(
            crop([-1820, 100, -820, 700], [-1920, 0, 0, 1080]),
            Some(([100, 100, 820, 380], false))
        );
        // Hanging over an edge: the picture ends at the screen, and that is said.
        assert_eq!(
            crop([2000, 1000, 3000, 1600], screen),
            Some(([2000, 1000, 0, 0], true))
        );
        // Filling the screen exactly loses nothing.
        assert_eq!(crop(screen, screen), Some(([0; 4], false)));
        // Next to nothing or nothing at all on the screen.
        assert_eq!(crop([2559, 0, 3559, 600], screen), None);
        assert_eq!(crop([3000, 0, 4000, 600], screen), None);
        assert_eq!(crop([i32::MIN, 0, i32::MIN + 5, 600], screen), None);

        // A menu that reaches past the window widens the frame; one elsewhere does not touch it.
        let window = [100, 50, 1100, 650];
        let menu = [1000, 600, 1300, 900];
        assert_eq!(around(window, menu), [100, 50, 1300, 900]);
        assert_eq!(around(menu, window), [100, 50, 1300, 900]);
        assert!(overlap(menu, screen) && overlap(window, menu));
        assert!(!overlap([2560, 0, 4480, 1080], screen));
        assert!(!overlap([0, 0, 0, 0], screen));
    }

    /// A PNG of one pixel row, as the encoder writes it.
    fn png(pixels: &[[u8; 3]]) -> Vec<u8> {
        let picture = image::RgbImage::from_fn(pixels.len() as u32, 1, |x, _| {
            image::Rgb(pixels[x as usize])
        });
        let mut bytes = std::io::Cursor::new(Vec::new());
        picture
            .write_to(&mut bytes, image::ImageFormat::Png)
            .unwrap();
        bytes.into_inner()
    }

    #[tokio::test]
    async fn a_picture_is_read_to_its_end_from_a_stream_that_goes_on() {
        let picture = png(&[[255, 0, 0], [0, 255, 0]]);
        let mut stream = picture.clone();
        stream.extend_from_slice(b"whatever comes after");
        assert_eq!(read_png(stream.as_slice()).await.unwrap(), picture);
        // Cut short, or something else altogether.
        assert!(read_png(&picture[..picture.len() - 3]).await.is_err());
        assert!(read_png(b"BM not a png at all".as_slice()).await.is_err());
        assert!(read_png(b"".as_slice()).await.is_err());
    }

    #[test]
    fn a_picture_of_one_colour_is_empty() {
        let read = |bytes: &[u8]| image::load_from_memory(bytes).unwrap().to_rgb8();
        assert!(one_colour(&read(&png(&[[0, 0, 0], [0, 0, 0], [0, 0, 0]]))));
        assert!(!one_colour(&read(&png(&[[0, 0, 0], [0, 0, 1], [0, 0, 0]]))));
    }

    #[cfg(windows)]
    #[test]
    fn the_screens_and_windows_of_this_computer_are_listed() {
        // A build machine without a desktop has neither; with one, the main screen is first
        // and the only main one, and every screen has a size.
        let screens = platform::screens();
        assert_eq!(
            screens.iter().filter(|screen| screen.primary).count(),
            usize::from(!screens.is_empty())
        );
        for (index, screen) in screens.iter().enumerate() {
            assert_eq!(screen.primary, index == 0);
            assert!(screen.width > 0 && screen.height > 0 && screen.handle != 0);
        }
        // No window is listed twice, and one that is shown has a size.
        let windows = platform::windows();
        for (index, window) in windows.iter().enumerate() {
            assert!(window.id != 0 && !windows[..index].iter().any(|other| other.id == window.id));
            assert!(window.minimized || window.width.zip(window.height).is_some());
        }
    }
}
