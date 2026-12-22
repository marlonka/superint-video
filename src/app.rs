//! The app around the films: what is set up, what a new film defaults to, the styles and the
//! films this computer knows. Every Studio serves these routes next to its project, and
//! `superint-video app` serves them without one, so the start page is the same everywhere.
use crate::{
    earshot,
    env::{self, Keys},
    home::{self, KeyStore, Settings},
    live, polish, preset, process, production,
    project::{modified_ms, without_verbatim},
    providers::{self, Provider},
    server::{ApiError, ApiResult, bytes_response},
    shortcut,
    skills::{self, Agent},
    style, update,
};
use anyhow::{Context, Result, bail};
use axum::{
    Json, Router,
    body::Bytes,
    extract::{DefaultBodyLimit, Multipart, Path as RoutePath, Query, State},
    http::StatusCode,
    response::{
        Response, Sse,
        sse::{Event, KeepAlive},
    },
    routing::{get, post, put},
};
use futures::StreamExt;
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tokio_util::sync::CancellationToken;

/// Tools are asked for their version at most this often; the start page asks every few seconds.
const TOOLS_FOR: Duration = Duration::from_secs(90);
const STYLES_FOR: Duration = Duration::from_secs(20);
/// Comparing the installed skills with the app's reads every file of both.
const AGENTS_FOR: Duration = Duration::from_secs(20);
const MOST_FILMS: usize = 60;
const PICTURE_WIDTH: u32 = 640;
/// The largest style file the start page may send.
const MOST_STYLE_BYTES: usize = 256 * 1024 * 1024;
/// The largest dictation: ten minutes of 16 kHz mono 16-bit WAV, and room for its header.
const MOST_DICTATION_BYTES: usize = 20 * 1024 * 1024;
/// The most a new style's reference pictures weigh together, with room for the form around them.
const MOST_REFERENCES_BYTES: usize = 96 * 1024 * 1024;
/// Where the skills an update replaced are kept, below the user folder.
const REPLACED_SKILLS: &str = "replaced-skills";

/// An answer kept for a while, because working it out starts programs or reads many files.
/// Tracks an epoch so an in-flight read that began before a mutation cannot write stale data back.
#[derive(Clone, Default)]
struct Cache(Arc<Mutex<CacheEntry>>);

#[derive(Default)]
struct CacheEntry {
    epoch: u64,
    value: Option<(Instant, Value)>,
}

impl Cache {
    /// Returns a fresh cached value, or the current epoch so a later store can verify nothing
    /// invalidated or replaced the cache while the caller was reading from disk or running tools.
    fn get_or_epoch(&self, lasts: Duration, fresh: bool) -> std::result::Result<Value, u64> {
        let kept = self.0.lock().unwrap();
        if !fresh
            && let Some((at, value)) = &kept.value
            && at.elapsed() < lasts
        {
            return Ok(value.clone());
        }
        Err(kept.epoch)
    }

    fn put_if(
        &self,
        expected: u64,
        value: Value,
        lasts: Duration,
    ) -> std::result::Result<Value, ()> {
        let mut kept = self.0.lock().unwrap();
        if kept.epoch != expected {
            if let Some((at, newer)) = &kept.value
                && at.elapsed() < lasts
            {
                return Ok(newer.clone());
            }
            return Err(());
        }
        kept.epoch += 1;
        kept.value = Some((Instant::now(), value.clone()));
        Ok(value)
    }

    fn resolve<E>(
        &self,
        lasts: Duration,
        fresh: bool,
        mut load: impl FnMut() -> std::result::Result<Value, E>,
    ) -> std::result::Result<Value, E> {
        for _ in 0..3 {
            let expected = match self.get_or_epoch(lasts, fresh) {
                Ok(value) => return Ok(value),
                Err(epoch) => epoch,
            };
            let value = load()?;
            if let Ok(stored) = self.put_if(expected, value, lasts) {
                return Ok(stored);
            }
        }
        load()
    }

    async fn resolve_async<F, Fut>(&self, lasts: Duration, fresh: bool, mut load: F) -> Value
    where
        F: FnMut() -> Fut,
        Fut: std::future::Future<Output = Value>,
    {
        for _ in 0..3 {
            let expected = match self.get_or_epoch(lasts, fresh) {
                Ok(value) => return value,
                Err(epoch) => epoch,
            };
            let value = load().await;
            if let Ok(stored) = self.put_if(expected, value, lasts) {
                return stored;
            }
        }
        load().await
    }

    fn put(&self, value: Value) -> Value {
        let mut kept = self.0.lock().unwrap();
        kept.epoch += 1;
        kept.value = Some((Instant::now(), value.clone()));
        value
    }

    fn clear(&self) {
        let mut kept = self.0.lock().unwrap();
        kept.epoch += 1;
        kept.value = None;
    }
}

/// Small pictures of the films by id, each with the time its source was written.
type Pictures = Arc<Mutex<HashMap<String, (u64, Vec<u8>)>>>;

#[derive(Clone)]
pub struct AppState {
    pub home: PathBuf,
    /// The project this server belongs to; none for the app itself.
    pub project: Option<PathBuf>,
    pub token: String,
    /// When a start page last asked: the app ends itself after long without one.
    pub seen: Arc<Mutex<Instant>>,
    /// One receiver per open start page. Only the latest update progress matters.
    pub pages: tokio::sync::watch::Sender<Option<Value>>,
    /// Cancelled when the server ends, so that it does not wait for the open pages.
    pub closing: CancellationToken,
    tools: Cache,
    earshot: Cache,
    styles: Cache,
    agents: Cache,
    shortcut: Cache,
    pictures: Pictures,
}

impl AppState {
    pub fn new(home: PathBuf, project: Option<PathBuf>, token: String) -> Self {
        Self {
            home,
            project,
            token,
            seen: Arc::new(Mutex::new(Instant::now())),
            pages: tokio::sync::watch::channel(None).0,
            closing: CancellationToken::new(),
            tools: Cache::default(),
            earshot: Cache::default(),
            styles: Cache::default(),
            agents: Cache::default(),
            shortcut: Cache::default(),
            pictures: Default::default(),
        }
    }

    /// Ends with this signal instead of one of its own.
    pub fn closing_with(mut self, closing: CancellationToken) -> Self {
        self.closing = closing;
        self
    }

    /// Where keys are looked for: the project's folder, else the user folder.
    fn start(&self) -> &Path {
        self.project.as_deref().unwrap_or(&self.home)
    }
}

pub fn routes(state: AppState) -> Router {
    Router::new()
        .route("/api/app", get(overview))
        .route("/api/app/ping", get(ping))
        .route("/api/app/open", get(open_page))
        .route("/api/app/settings", put(save_settings))
        .route("/api/app/capture", put(allow_capture))
        .route("/api/app/keys/adopt", post(adopt_keys))
        .route("/api/app/keys/{name}", post(save_key).delete(remove_key))
        .route("/api/app/keys/{name}/test", post(test_key))
        .route(
            "/api/app/dictate",
            post(dictate).layer(DefaultBodyLimit::max(MOST_DICTATION_BYTES)),
        )
        .route("/api/app/films/{id}/open", post(open_film))
        .route("/api/app/films/{id}/forget", post(forget_film))
        .route("/api/app/films/{id}/duplicate", post(duplicate_film))
        .route("/api/app/films/{id}/reveal", post(reveal_film))
        .route("/api/app/films/{id}/picture", get(film_picture))
        .route("/api/app/films/{id}/style", post(style_from_film))
        .route("/api/app/styles", post(copy_style))
        .route(
            "/api/app/styles/create",
            post(create_style).layer(DefaultBodyLimit::max(MOST_REFERENCES_BYTES)),
        )
        .route(
            "/api/app/styles/import",
            post(import_style).layer(DefaultBodyLimit::max(MOST_STYLE_BYTES)),
        )
        .route("/api/app/styles/{name}/export", post(export_style))
        .route("/api/app/styles/{name}/reveal", post(reveal_style))
        .route(
            "/api/app/styles/{name}/reference/{file}",
            get(style_reference),
        )
        .route("/api/app/styles/{name}/preview/{file}", get(style_preview))
        .route("/api/app/agents/{id}/skills", post(install_skills))
        .route("/api/app/skills/export", post(export_skills))
        .route("/api/app/tools/{id}/install", post(install_tool))
        .route("/api/app/shortcut", post(make_shortcut))
        .route("/api/app/google/sign-in", post(google_sign_in))
        .route("/api/app/reveal/{what}", post(reveal_place))
        .route("/api/app/update/check", post(check_update))
        .route("/api/app/update/install", post(install_update))
        .route("/api/app/update/skip", post(skip_update))
        .route("/api/app/update/seen", post(seen_update))
        .with_state(state)
}

/// Says which program answers, so that starting the app from another copy, such as a newer
/// one, replaces this one instead of showing it.
async fn ping(State(state): State<AppState>) -> Json<Value> {
    Json(json!({
        "app": true,
        "project": state.project,
        "version": env!("CARGO_PKG_VERSION"),
        "exe": own_exe(),
    }))
}

/// This program, as the ping names it.
pub fn own_exe() -> Option<PathBuf> {
    std::env::current_exe()
        .and_then(|exe| exe.canonicalize())
        .ok()
        .map(|exe| without_verbatim(&exe))
}

/// A start page holds this open for as long as it is open. While one does, the app stays:
/// a page behind another window, or on a display that has switched itself off, is asked for
/// again. Its questions cannot say that, because a browser slows the timers of a page nobody
/// sees until they come too rarely to count.
async fn open_page(
    State(state): State<AppState>,
) -> Sse<impl futures::Stream<Item = Result<Event, std::convert::Infallible>>> {
    let stream = tokio_stream::wrappers::WatchStream::from_changes(state.pages.subscribe())
        .take_until(state.closing.clone().cancelled_owned())
        .map(|progress| {
            Ok(Event::default()
                .event("update")
                .data(progress.unwrap_or_default().to_string()))
        });
    Sse::new(stream).keep_alive(KeepAlive::default())
}

// ------------------------------------------------------------------------------------ overview

#[derive(Deserialize)]
struct OverviewQuery {
    /// The page is in front of the user right now.
    #[serde(default)]
    visible: Option<u8>,
    /// Ask the tools again instead of answering from memory.
    #[serde(default)]
    fresh: Option<u8>,
}

async fn overview(
    State(state): State<AppState>,
    Query(query): Query<OverviewQuery>,
) -> ApiResult<Json<Value>> {
    *state.seen.lock().unwrap() = Instant::now();
    if query.visible == Some(1) {
        home::mark_watched(&state.home);
    }
    Ok(Json(payload(&state, query.fresh == Some(1)).await?))
}

async fn payload(state: &AppState, fresh: bool) -> Result<Value> {
    let (tools, shortcut) = tokio::join!(tools(state, fresh), shortcut_status(state, fresh));
    let state = state.clone();
    // Keys, settings, styles, skills and films are all read from disk.
    tokio::task::spawn_blocking(move || {
        let Access {
            keys,
            settings,
            sign_in,
            place,
        } = Access::load(&state)?;
        let reaches = |route| providers::ready(&keys, sign_in.as_ref(), &place, route);
        let can = providers::capabilities(reaches);
        let setup_keys = key_rows(&keys, &settings, sign_in.as_ref(), &place);
        // Only whether keys lie open in a `.env` file, and where: never a value.
        let env_file = keys.file.clone().filter(|_| !keys.from_file().is_empty());
        let models = usual_models(reaches, &place);
        // The model a style would be written with now, and the provider it would go to.
        let style_model = settings.style_model.clone();
        let generators = providers::Generators::with(
            keys,
            std::env::temp_dir().join("superint-video-style"),
            &settings,
            sign_in,
        )?;
        let writes = generators
            .style_tries(style_model.as_deref())
            .into_iter()
            .next();
        let films = films(&state, &settings);
        let project = state.project.as_ref().map(|root| {
            let manifest = home::read_json(&root.join("video.json"));
            json!({"name": manifest.and_then(|m| m["name"].as_str().map(str::to_owned))})
        });
        Ok(json!({
            "version": env!("CARGO_PKG_VERSION"),
            "home": state.home,
            "project": project,
            "token": state.token,
            "setup": {
                // What works now. Only `picture` is needed for a film; a key adds the rest,
                // and the user's own voice needs nothing but a microphone or a file.
                "can": {
                    "picture": ready(&tools, "chrome") && ready(&tools, "ffmpeg"),
                    "voice": can.ai_voice,
                    "timings": can.transcription,
                    "music": can.music,
                    "soundEffects": ready(&tools, "earshot"),
                    "dictate": can.dictation,
                    "style": writes.as_ref().is_some_and(|(route, _)| generators.ready(*route)),
                },
                "tools": tools,
                "shortcut": shortcut,
                "keys": setup_keys,
                "envFile": env_file,
                "models": models,
                "voices": voices(),
                // Whose model it is: Google on either of its ways, as one of them steps in
                // for the other.
                "style": writes.map(|(route, model)| json!({
                    "model": model,
                    "provider": if route.google() { "Google" } else { route.label() },
                })),
                "agents": agents(&state, fresh),
            },
            "cli": cli(),
            // Where a text differs by system, as where the keys are kept.
            "system": std::env::consts::OS,
            "filmsFolder": home::films_dir(&settings),
            "update": update::status_with(&state.home, &settings, update::busy_in(&films), state.pages.borrow().clone()),
            "settings": settings,
            "styles": styles(&state)?,
            "films": films,
        }))
    })
    .await?
}

/// Where this program is, and whether a coding agent's shell finds this very one by its name.
/// When it does not, the prompt says where it is.
fn cli() -> Value {
    let exe = std::env::current_exe()
        .and_then(|exe| exe.canonicalize())
        .ok();
    let name = if cfg!(windows) {
        "superint-video.exe"
    } else {
        "superint-video"
    };
    let found = process::find_command(name).and_then(|found| found.canonicalize().ok());
    json!({
        "path": exe.as_deref().map(without_verbatim),
        "onPath": exe.is_some() && found == exe,
    })
}

fn ready(tools: &Value, id: &str) -> bool {
    tools
        .as_array()
        .into_iter()
        .flatten()
        .any(|tool| tool["id"] == id && tool["ok"] == true)
}

/// ffmpeg, ffprobe, the browser and Earshot, as `doctor` reports them. The programs are asked
/// at the same time.
pub async fn dependencies() -> Vec<Value> {
    let (mut required, sound) = tokio::join!(picture_dependencies(), earshot_dependency());
    required.push(sound);
    required
}

async fn picture_dependencies() -> Vec<Value> {
    let version = |name: &'static str| async move {
        let mut command = process::command(process::binary(name));
        command.arg("-version");
        match process::output(command, &CancellationToken::new(), Duration::from_secs(10)).await {
            Ok(data) => json!({
                "name": name, "ok": true,
                "version": String::from_utf8_lossy(&data).lines().next().unwrap_or(""),
            }),
            Err(error) => json!({"name": name, "ok": false, "error": error.to_string()}),
        }
    };
    let (ffmpeg, ffprobe) = tokio::join!(version("ffmpeg"), version("ffprobe"));
    let chromium = match process::chrome() {
        Ok(path) => json!({"name": "Chromium", "ok": true, "path": path}),
        Err(error) => json!({"name": "Chromium", "ok": false, "error": error.to_string()}),
    };
    vec![ffmpeg, ffprobe, chromium]
}

async fn earshot_dependency() -> Value {
    match earshot::version().await {
        Some(found) => json!({
            "name": "earshot", "ok": true, "optional": true,
            "version": found["version"], "sounds": found["sounds"],
        }),
        None => json!({
            "name": "earshot", "ok": false, "optional": true,
            "error": "not reachable; needed for sfx",
        }),
    }
}

/// Earshot can take up to a minute to import Python and enumerate its sound bank. One
/// background probe serves all polls. Null is reserved for an in-flight check.
fn earshot_status(cache: &Cache, fresh: bool) -> Value {
    let epoch = {
        let mut kept = cache.0.lock().unwrap();
        if let Some((at, value)) = &kept.value
            && at.elapsed() < TOOLS_FOR
            && (!fresh || value.is_null())
        {
            return value.clone();
        }
        kept.epoch += 1;
        kept.value = Some((Instant::now(), Value::Null));
        kept.epoch
    };
    let cache = cache.clone();
    tokio::spawn(async move {
        let _ = cache.put_if(epoch, earshot_dependency().await, TOOLS_FOR);
    });
    Value::Null
}

/// A tool the start page shows in Setup. What it is for is the page's text, in its language.
struct Tool {
    id: &'static str,
    title: &'static str,
    /// The names `dependencies` reports it under; all of them have to be there.
    parts: &'static [&'static str],
    optional: bool,
    get: &'static str,
    /// What winget calls it, when winget can install it.
    #[cfg_attr(not(windows), allow(dead_code))]
    winget: Option<&'static str>,
    /// What Homebrew calls it on a Mac, with `--cask` for an app.
    #[cfg_attr(windows, allow(dead_code))]
    brew: Option<&'static str>,
    /// The command that installs it outside winget, for the user or a coding agent to run.
    command: Option<&'static str>,
    /// A script that installs it in a window of its own.
    script: Option<Script>,
}

/// An installer the app writes into its folder and runs in a terminal window. It needs one
/// command first, which it fetches through winget or Homebrew when it is missing.
#[derive(Clone, Copy)]
struct Script {
    /// The file's name without its ending, which is the system's.
    name: &'static str,
    text: &'static str,
    needs: &'static str,
}

/// Writes an installer script into the app's folder and gives its path: a `.cmd` with Windows
/// line ends, elsewhere a `.command` that Terminal runs when it opens it.
fn write_script(home: &Path, name: &str, text: &str) -> Result<String> {
    std::fs::create_dir_all(home)?;
    #[cfg(windows)]
    let (path, text) = (home.join(format!("{name}.cmd")), text.replace('\n', "\r\n"));
    #[cfg(not(windows))]
    let (path, text) = (home.join(format!("{name}.command")), text.to_string());
    std::fs::write(&path, text)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o755))?;
    }
    Ok(path.display().to_string())
}

/// Earshot as its README installs it (checked 2026-11-12): from GitHub with uv, which brings
/// its own Python. `pip install earshot` would fetch another project of the same name.
macro_rules! earshot_source {
    () => {
        r#""earshot[mcp,llm] @ git+https://github.com/Leonxlnx/earshot""#
    };
}
pub(crate) const EARSHOT_INSTALL: &str = concat!("uv tool install ", earshot_source!());
/// The window that installs Earshot: uv first through winget when it is missing, then
/// Earshot. Nothing is agreed to for the user; winget asks in the window.
#[cfg(windows)]
const EARSHOT_SCRIPT: &str = concat!(
    r#"@echo off
echo Superint Video installs Earshot, the sound effects tool (github.com/Leonxlnx/earshot).
echo.
call :find
if not defined UV (
  echo First uv, which installs Python tools:
  winget install --id astral-sh.uv --exact --source winget
  call :find
)
if not defined UV (
  echo uv could not be installed. See https://docs.astral.sh/uv/
  exit /b 1
)
"%UV%" tool install --force "#,
    earshot_source!(),
    r#"
if errorlevel 1 exit /b 1
echo.
echo Done. Close this window and choose "Check again" in Superint Video.
exit /b 0

rem uv on the search path, in winget's links, in winget's package folder (where winget leaves
rem it when Windows lets it make no link), or where uv's own installer puts it.
:find
set "UV="
where uv >nul 2>nul && set "UV=uv"
if not defined UV if exist "%LOCALAPPDATA%\Microsoft\WinGet\Links\uv.exe" set "UV=%LOCALAPPDATA%\Microsoft\WinGet\Links\uv.exe"
if not defined UV if exist "%USERPROFILE%\.local\bin\uv.exe" set "UV=%USERPROFILE%\.local\bin\uv.exe"
if not defined UV for /d %%D in ("%LOCALAPPDATA%\Microsoft\WinGet\Packages\astral-sh.uv_*") do if exist "%%D\uv.exe" set "UV=%%D\uv.exe"
exit /b 0
"#
);
/// The same on a Mac: uv first through Homebrew when it is missing, then Earshot.
#[cfg(not(windows))]
const EARSHOT_SCRIPT: &str = concat!(
    r#"#!/bin/sh
echo "Superint Video installs Earshot, the sound effects tool (github.com/Leonxlnx/earshot)."
echo
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"
if ! command -v uv >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then
    echo "First uv, which installs Python tools:"
    brew install uv
  fi
fi
if ! command -v uv >/dev/null 2>&1; then
  echo "uv could not be installed. See https://docs.astral.sh/uv/"
  exit 1
fi
uv tool install --force "#,
    earshot_source!(),
    r#" || exit 1
echo
echo 'Done. Close this window and choose "Check again" in Superint Video.'
"#
);

const TOOLS: &[Tool] = &[
    Tool {
        id: "chrome",
        title: "Chrome",
        parts: &["Chromium"],
        optional: false,
        get: "https://www.google.com/chrome/",
        winget: Some("Google.Chrome"),
        brew: Some("--cask google-chrome"),
        command: None,
        script: None,
    },
    Tool {
        id: "ffmpeg",
        title: "FFmpeg",
        parts: &["ffmpeg", "ffprobe"],
        optional: false,
        get: "https://ffmpeg.org/download.html",
        winget: Some("Gyan.FFmpeg"),
        brew: Some("ffmpeg"),
        command: None,
        script: None,
    },
    Tool {
        id: "earshot",
        title: "Earshot",
        parts: &["earshot"],
        optional: true,
        get: "https://github.com/Leonxlnx/earshot",
        winget: None,
        brew: None,
        command: Some(EARSHOT_INSTALL),
        script: Some(Script {
            name: "install-earshot",
            text: EARSHOT_SCRIPT,
            needs: "uv",
        }),
    },
];

/// The tools as the start page shows them: found or not, and how to get a missing one.
/// Whether the app is on the desktop and in the Start menu. Reading a shortcut starts a program,
/// so the answer is kept as long as the tools'.
async fn shortcut_status(state: &AppState, fresh: bool) -> Value {
    state
        .shortcut
        .resolve_async(TOOLS_FOR, fresh, || async {
            serde_json::to_value(shortcut::status().await).unwrap_or(Value::Null)
        })
        .await
}

/// Puts the app on the desktop and in the Start menu.
async fn make_shortcut(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    state.shortcut.clear();
    let status = shortcut::create()
        .await
        .map_err(|error| ApiError::told("shortcut-failed", &format!("{error:#}")))?;
    let status = state.shortcut.put(serde_json::to_value(status)?);
    Ok(Json(json!({"shortcut": status})))
}

async fn tools(state: &AppState, fresh: bool) -> Value {
    let sound = earshot_status(&state.earshot, fresh);
    let mut tools = state
        .tools
        .resolve_async(TOOLS_FOR, fresh, || async {
            let found = picture_dependencies().await;
            let part = |name: &str| found.iter().find(|d| d["name"] == name);
            let manager = process::package_manager();
            let tools: Vec<Value> = TOOLS
                .iter()
                .map(|tool| {
                    let first = part(tool.parts[0]);
                    json!({
                        "id": tool.id,
                        "title": tool.title,
                        "ok": tool.parts.iter().all(|name| part(name).is_some_and(|d| d["ok"] == true)),
                        "optional": tool.optional,
                        "sounds": first.and_then(|d| d["sounds"].as_u64()),
                        "get": tool.get,
                        // A script brings what it needs through winget or Homebrew when that is missing.
                        "install": match tool.script {
                            Some(script) => manager || process::installed(script.needs),
                            None => manager && install_command(tool).is_some(),
                        },
                        "command": tool.command,
                    })
                })
                .collect();
            json!(tools)
        })
        .await;
    if let Some(row) = tools
        .as_array_mut()
        .and_then(|list| list.iter_mut().find(|row| row["id"] == "earshot"))
    {
        row["checking"] = json!(sound.is_null());
        row["ok"] = json!(sound["ok"] == true);
        row["sounds"] = sound["sounds"].clone();
    }
    tools
}

/// The command line that installs a tool through winget, on a Mac through Homebrew. No
/// agreement is accepted for the user: winget asks in its own window.
#[cfg(windows)]
fn install_command(tool: &Tool) -> Option<String> {
    tool.winget
        .map(|id| format!("winget install --id {id} --exact --source winget"))
}
#[cfg(not(windows))]
fn install_command(tool: &Tool) -> Option<String> {
    tool.brew.map(|name| format!("brew install {name}"))
}

/// Starts the installation in a terminal window of its own, so the user sees what happens and
/// answers winget's questions there.
async fn install_tool(
    State(state): State<AppState>,
    RoutePath(id): RoutePath<String>,
) -> ApiResult<Json<Value>> {
    let tool = TOOLS
        .iter()
        .find(|tool| tool.id == id)
        .ok_or_else(|| ApiError::bad("Unknown tool"))?;
    let command = match tool.script {
        Some(script) => Some(write_script(&state.home, script.name, script.text)?),
        None => install_command(tool).filter(|_| process::package_manager()),
    }
    .ok_or_else(|| {
        ApiError::told(
            "tool-not-installable",
            "This tool cannot be installed from here",
        )
    })?;
    let installed = if tool.id == "earshot" {
        earshot::version().await.is_some()
    } else {
        ready(&tools(&state, true).await, tool.id)
    };
    if installed {
        return Err(ApiError::told(
            "tool-installed",
            "This tool is already installed",
        ));
    }
    open_terminal(
        &state.home,
        &format!("Superint Video: {}", tool.title),
        &command,
    )?;
    // The next question about the tools is answered fresh.
    state.tools.clear();
    state.earshot.clear();
    Ok(Json(json!({"started": true, "command": command})))
}

/// Runs one fixed command in a new, visible terminal window that stays open afterwards.
#[cfg(windows)]
fn open_terminal(_home: &Path, title: &str, command: &str) -> Result<()> {
    // `start` gives the new window a console of its own; this process has none. The line is
    // handed to cmd as written, because cmd does not read arguments the way other programs do.
    process::command("cmd.exe")
        .raw_arg(format!(r#"/d /c start "{title}" cmd.exe /k "{command}""#))
        .kill_on_drop(false)
        .spawn()
        .context("The terminal window did not open")?;
    Ok(())
}
/// The same on a Mac, in Terminal. Terminal runs a `.command` file it opens and keeps the window
/// afterwards; a single command line gets such a file first. `open` asks for no permission, as
/// steering Terminal by AppleScript would.
#[cfg(target_os = "macos")]
fn open_terminal(home: &Path, title: &str, command: &str) -> Result<()> {
    let script = if command.ends_with(".command") && Path::new(command).is_file() {
        command.to_string()
    } else {
        write_script(home, "install", &terminal_script(title, command))?
    };
    process::command("open")
        .args(["-a", "Terminal"])
        .arg(script)
        .kill_on_drop(false)
        .spawn()
        .context("The Terminal window did not open")?;
    Ok(())
}
#[cfg(all(not(windows), not(target_os = "macos")))]
fn open_terminal(_home: &Path, _title: &str, _command: &str) -> Result<()> {
    bail!("Installing from the app works on Windows and macOS only")
}

/// A one-command installer for Terminal. Homebrew's folders come along, because a shell whose
/// profile does not name them would not find `brew`.
#[cfg(not(windows))]
fn terminal_script(title: &str, command: &str) -> String {
    format!(
        "#!/bin/sh\necho '{title}'\necho\nPATH=\"$PATH:/opt/homebrew/bin:/usr/local/bin\"\n{command} || exit 1\necho\necho 'Done. Close this window and choose \"Check again\" in Superint Video.'\n",
        title = title.replace('\'', ""),
    )
}

/// What this computer can reach, read once per request: the keys, the settings, the user's
/// Google sign-in and where Google Cloud requests go.
struct Access {
    keys: Keys,
    settings: Settings,
    sign_in: Option<providers::gauth::Adc>,
    place: providers::cloud::Place,
}

impl Access {
    fn load(state: &AppState) -> Result<Self> {
        let keys = Keys::load(state.start())?;
        let settings = Settings::load(&state.home)?;
        let sign_in = providers::gauth::find();
        let place = providers::cloud::Place::of(&keys, &settings, sign_in.as_ref());
        Ok(Self {
            keys,
            settings,
            sign_in,
            place,
        })
    }

    fn key_rows(&self) -> Vec<Value> {
        key_rows(
            &self.keys,
            &self.settings,
            self.sign_in.as_ref(),
            &self.place,
        )
    }
}

/// One row per provider. Never a value: only whether a key is there, where it comes from and
/// the models it is used with unless the user, a style or a film names others. With an
/// OpenRouter key alone, Google's models are reached through OpenRouter, and Google Cloud
/// reaches the same models as AI Studio; OpenAI writes down dictations only. Google Cloud and
/// OpenAI are for few users and are folded away in Setup (`more`) until they hold a key.
fn key_rows(
    keys: &Keys,
    settings: &Settings,
    sign_in: Option<&providers::gauth::Adc>,
    place: &providers::cloud::Place,
) -> Vec<Value> {
    let status = keys.status();
    let row = |route: Provider, title: &str, get: &str| {
        let name = route.key();
        let found = status.iter().find(|s| s.name == name);
        let models: serde_json::Map<String, Value> = providers::usual_models(route, place)
            .into_iter()
            .map(|(job, model)| (job.to_string(), json!(model)))
            .collect();
        json!({
            "name": name, "title": title, "recommended": route == Provider::AiStudio, "get": get,
            "more": matches!(route, Provider::GoogleCloud | Provider::OpenAi),
            "present": found.is_some_and(|s| s.present),
            "source": found.and_then(|s| s.source.as_ref()).map(env::Source::kind),
            "models": models,
        })
    };
    let mut cloud = row(
        Provider::GoogleCloud,
        "Google Cloud",
        "https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/start/api-keys",
    );
    cloud["place"] = json!({
        "project": place.project, "location": place.location, "servedIn": place.served_in(),
        // Set outside the app (GOOGLE_CLOUD_PROJECT, GOOGLE_CLOUD_LOCATION), so Setup shows it.
        "fixed": keys.cloud_project.is_some() || keys.cloud_location.is_some(),
    });
    // Google's recommended way in is the user's Google sign-in. A saved key stays the user's
    // choice and wins; without one, the sign-in counts as the key.
    if keys.get(env::GOOGLE_CLOUD).is_none() && sign_in.is_some() {
        cloud["present"] = json!(true);
        cloud["source"] = json!("google");
    }
    cloud["ready"] = json!(providers::ready(
        keys,
        sign_in,
        place,
        Provider::GoogleCloud
    ));
    let mut openai = row(
        Provider::OpenAi,
        "OpenAI",
        "https://platform.openai.com/api-keys",
    );
    openai["region"] = json!(settings.open_ai_region.as_deref().unwrap_or("global"));
    vec![
        row(
            Provider::AiStudio,
            "Google AI Studio",
            "https://aistudio.google.com/apikey",
        ),
        row(
            Provider::OpenRouter,
            "OpenRouter",
            "https://openrouter.ai/settings/keys",
        ),
        cloud,
        openai,
    ]
}

/// The models a film and a dictation use when the user names none, for Setup's models form.
fn usual_models(ready: impl Fn(Provider) -> bool, place: &providers::cloud::Place) -> Value {
    let usual = providers::AI_STUDIO;
    json!({
        "narration": usual.speech, "voice": usual.voice, "transcription": providers::usual_transcription(&ready, place),
        "music": providers::usual_music(&ready), "dictation": providers::usual_dictation(&ready, place),
        "style": providers::usual_style(&ready),
    })
}

/// The window that signs the user in to Google Cloud: the Google Cloud CLI first through winget
/// when it is missing, then `gcloud auth application-default login`, which opens the browser.
/// Nothing is agreed to for the user; winget and Google ask in their own windows.
#[cfg(windows)]
const GOOGLE_SIGN_IN_SCRIPT: &str = r#"@echo off
echo Superint Video signs you in to Google Cloud with your Google account.
echo Google calls this Application Default Credentials: no API key, no secret to copy.
echo.
call :find
if not defined GCLOUD (
  echo First the Google Cloud CLI, which does the sign-in. This takes a minute or two.
  echo Windows may ask for administrator rights: if nothing shows up, look for a
  echo flashing shield in the taskbar.
  winget install --id Google.CloudSDK --exact --source winget
  call :find
)
if not defined GCLOUD (
  echo The Google Cloud CLI could not be installed. See https://cloud.google.com/sdk/docs/install
  exit /b 1
)
echo Your browser opens for the sign-in.
call "%GCLOUD%" auth application-default login
if errorlevel 1 exit /b 1
echo.
echo Done. Close this window; Superint Video sees the sign-in by itself.
exit /b 0

rem The Google Cloud CLI on the search path, or where its installer puts it (as gauth::cli).
:find
set "GCLOUD="
for %%G in (gcloud.cmd) do if not "%%~$PATH:G"=="" set "GCLOUD=%%~$PATH:G"
if not defined GCLOUD if exist "%LOCALAPPDATA%\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd" set "GCLOUD=%LOCALAPPDATA%\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
if not defined GCLOUD if exist "%ProgramFiles(x86)%\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd" set "GCLOUD=%ProgramFiles(x86)%\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
if not defined GCLOUD if exist "%ProgramFiles%\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd" set "GCLOUD=%ProgramFiles%\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
exit /b 0
"#;
/// The same on a Mac, with the Google Cloud CLI from Homebrew.
#[cfg(not(windows))]
const GOOGLE_SIGN_IN_SCRIPT: &str = r#"#!/bin/sh
echo "Superint Video signs you in to Google Cloud with your Google account."
echo "Google calls this Application Default Credentials: no API key, no secret to copy."
echo
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v gcloud >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then
    echo "First the Google Cloud CLI, which does the sign-in. This takes a minute or two."
    brew install --cask gcloud-cli
  fi
fi
if ! command -v gcloud >/dev/null 2>&1; then
  echo "The Google Cloud CLI could not be installed. See https://cloud.google.com/sdk/docs/install"
  exit 1
fi
echo "Your browser opens for the sign-in."
gcloud auth application-default login || exit 1
echo
echo "Done. Close this window; Superint Video sees the sign-in by itself."
"#;

/// Opens the sign-in window. Google's own CLI keeps the sign-in; the app saves nothing of it.
async fn google_sign_in(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let script = write_script(&state.home, "google-sign-in", GOOGLE_SIGN_IN_SCRIPT)?;
    open_terminal(&state.home, "Superint Video: Google sign-in", &script)?;
    Ok(Json(json!({"started": true})))
}

// ---------------------------------------------------------------------------------------- keys

fn known_key(name: &str) -> ApiResult<&'static str> {
    env::KNOWN
        .iter()
        .copied()
        .find(|known| *known == name)
        .ok_or_else(|| ApiError::bad("Unknown key name"))
}

#[derive(Deserialize)]
struct KeyBody {
    value: String,
}

async fn save_key(
    State(state): State<AppState>,
    RoutePath(name): RoutePath<String>,
    Json(body): Json<KeyBody>,
) -> ApiResult<Json<Value>> {
    let name = known_key(&name)?;
    KeyStore::at(&state.home).set(name, &body.value)?;
    Ok(Json(json!({"keys": Access::load(&state)?.key_rows()})))
}

/// Moves the keys of a `.env` file into the app, where they are encrypted, and the file into
/// the recycle bin when it held nothing else. A file with more in it stays where it is: the
/// answer says so, and the keys in it keep winning until the user takes them out.
async fn adopt_keys(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let keys = Keys::load(state.start())?;
    let found = keys.from_file();
    let Some(file) = keys.file.clone().filter(|_| !found.is_empty()) else {
        return Err(ApiError::told(
            "no-env-keys",
            "No keys come from a .env file",
        ));
    };
    let store = KeyStore::at(&state.home);
    let mut adopted = Vec::new();
    for (name, secret) in found {
        store.set(name, secret.expose())?;
        adopted.push(name);
    }
    // A file named by `SUPERINT_ENV` was chosen on purpose and stays where it is.
    let named = std::env::var_os("SUPERINT_ENV").is_some();
    let text = std::fs::read_to_string(&file).unwrap_or_default();
    let removed = !named && env::only_keys(&text) && process::recycle(&file).is_ok();
    Ok(Json(json!({
        "adopted": adopted,
        "file": file,
        "removed": removed,
        "keys": Access::load(&state)?.key_rows(),
    })))
}

async fn remove_key(
    State(state): State<AppState>,
    RoutePath(name): RoutePath<String>,
) -> ApiResult<Json<Value>> {
    let name = known_key(&name)?;
    KeyStore::at(&state.home).remove(name)?;
    Ok(Json(json!({"keys": Access::load(&state)?.key_rows()})))
}

async fn test_key(
    State(state): State<AppState>,
    RoutePath(name): RoutePath<String>,
) -> ApiResult<Json<Value>> {
    let name = known_key(&name)?;
    let settings = Settings::load(&state.home)?;
    Ok(Json(
        providers::try_key(
            state.start(),
            name,
            settings.dictation_model.as_deref(),
            settings.style_model.as_deref(),
        )
        .await?,
    ))
}

// ----------------------------------------------------------------------------------- dictation

/// Writes down what the user said into the start page. The page records and sends a WAV
/// file; the answer is the text, the model and the route that wrote it. The recording is
/// kept nowhere but in the request to the provider.
async fn dictate(State(state): State<AppState>, body: Bytes) -> ApiResult<Json<Value>> {
    let seconds = providers::wav_seconds(&body).map_err(|e| ApiError::bad(&e.to_string()))?;
    if seconds < 0.2 {
        return Err(ApiError::told(
            "recording-short",
            "The recording is too short",
        ));
    }
    if seconds > providers::MOST_DICTATION_SECONDS {
        return Err(ApiError::told(
            "recording-long",
            "The recording is longer than ten minutes",
        ));
    }
    let Access {
        keys,
        settings,
        sign_in,
        place,
    } = Access::load(&state)?;
    // The same answer the start page gave when it showed the microphone.
    let any = [
        Provider::AiStudio,
        Provider::GoogleCloud,
        Provider::OpenAi,
        Provider::OpenRouter,
    ]
    .into_iter()
    .any(|route| providers::ready(&keys, sign_in.as_ref(), &place, route));
    if !any {
        return Err(ApiError::told(
            "dictation-needs-key",
            "Dictation needs an API key: add one under Setup",
        ));
    }
    let generators = providers::Generators::with(
        keys,
        std::env::temp_dir().join("superint-video-dictation"),
        &settings,
        sign_in,
    )?;
    let dictation = generators
        .dictate(&body, settings.dictation_model.as_deref())
        .await?;
    Ok(Json(json!(dictation)))
}

// ------------------------------------------------------------------------------------- updates

fn update_response(state: &AppState) -> ApiResult<Json<Value>> {
    let settings = Settings::load(&state.home)?;
    let status = update::status_with(
        &state.home,
        &settings,
        update::busy(&state.home),
        state.pages.borrow().clone(),
    );
    Ok(Json(json!({"update": status})))
}

/// Asks GitHub now, for someone who clicked.
async fn check_update(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    update::check(&state.home, true).await.map_err(|error| {
        let message = format!("{error:#}");
        let code = match message.contains("limit for requests") {
            true => "update-limit",
            false => "update-check",
        };
        ApiError::told(code, &message)
    })?;
    update_response(&state)
}

#[derive(Deserialize)]
struct InstallQuery {
    version: Option<String>,
}

async fn install_update(
    State(state): State<AppState>,
    Query(query): Query<InstallQuery>,
) -> ApiResult<(StatusCode, Json<Value>)> {
    let ready = update::install::prepare(&state.home)
        .await
        .map_err(|refused| {
            let error = ApiError::told(refused.code, &refused.message);
            match refused.conflict {
                true => ApiError::new(StatusCode::CONFLICT, &refused.message).coded(refused.code),
                false => error,
            }
        })?;
    let version = ready.version().to_string();
    if query.version.is_some_and(|requested| requested != version) {
        return Err(ApiError::new(
            StatusCode::CONFLICT,
            "The release changed. Review it before installing.",
        )
        .coded("update-changed"));
    }
    // A GET immediately after the 202 must already see the accepted update, even if
    // the download task has not been scheduled yet.
    state
        .pages
        .send_replace(Some(json!({"phase": "preparing", "version": version})));
    let target = version.clone();
    tokio::spawn(async move {
        let result = update::install::run(&state.home, ready, |step| {
            let mut progress = json!(step);
            progress["version"] = json!(target);
            state.pages.send_replace(Some(progress));
        })
        .await;
        if result.is_err() {
            state.pages.send_replace(None);
        }
    });
    Ok((StatusCode::ACCEPTED, Json(json!({"installing": version}))))
}

#[derive(Deserialize)]
struct Skip {
    version: String,
}

async fn skip_update(
    State(state): State<AppState>,
    Json(skip): Json<Skip>,
) -> ApiResult<Json<Value>> {
    update::skip(&state.home, &skip.version)?;
    update_response(&state)
}

async fn seen_update(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    update::seen(&state.home)?;
    update_response(&state)
}

// ------------------------------------------------------------------------------------ settings

async fn save_settings(
    State(state): State<AppState>,
    Json(mut settings): Json<Settings>,
) -> ApiResult<Json<Value>> {
    settings.normalize();
    // A page sends every setting back with the one it changed, the way it last saw them. A
    // permission does not travel that way: it changes on its own route, by its own switch.
    settings.allow_capture = Settings::load(&state.home)?.allow_capture;
    settings.save(&state.home)?;
    Ok(Json(json!({"settings": settings})))
}

#[derive(Deserialize)]
struct Permission {
    allow: bool,
}

/// The user's switch for pictures of other programs (`capture`): the one place where that
/// permission is given, and one where it is taken back.
async fn allow_capture(
    State(state): State<AppState>,
    Json(permission): Json<Permission>,
) -> ApiResult<Json<Value>> {
    let mut settings = Settings::load(&state.home)?;
    settings.allow_capture = permission.allow;
    settings.save(&state.home)?;
    Ok(Json(json!({"settings": settings})))
}

// -------------------------------------------------------------------------------------- styles

fn styles(state: &AppState) -> Result<Value> {
    state.styles.resolve(STYLES_FOR, false, || {
        let styles: Vec<Value> = preset::catalog()?
            .into_iter()
            .map(|p| {
                let references: Vec<_> =
                    p.references.into_iter().filter(|f| is_picture(f)).collect();
                let preview: Vec<_> = p.preview.into_iter().filter(|f| is_picture(f)).collect();
                json!({
                    "name": p.config.name,
                    "title": p.config.title,
                    "description": p.config.description,
                    "translations": p.config.translations,
                    "formats": p.config.formats.keys().collect::<Vec<_>>(),
                    "defaultFormat": p.config.default_format,
                    "seconds": p.config.defaults.seconds,
                    "language": p.config.defaults.language,
                    "voice": p.config.narration.voice,
                    "music": p.config.music.is_some(),
                    "own": matches!(p.source, preset::Source::User),
                    "references": references,
                    "preview": preview,
                })
            })
            .collect();
        Ok(json!(styles))
    })
}

fn is_picture(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    ["png", "jpg", "jpeg", "webp", "gif", "avif"]
        .iter()
        .any(|ext| name.ends_with(&format!(".{ext}")))
}

async fn style_reference(
    RoutePath((name, file)): RoutePath<(String, String)>,
) -> ApiResult<Response> {
    style_picture(&file, || preset::reference(&name, &file))
}

/// A picture on a style's card.
async fn style_preview(
    RoutePath((name, file)): RoutePath<(String, String)>,
) -> ApiResult<Response> {
    style_picture(&file, || preset::preview(&name, &file))
}

fn style_picture(file: &str, read: impl FnOnce() -> Result<Vec<u8>>) -> ApiResult<Response> {
    if !is_picture(file) {
        return Err(ApiError::bad("Only pictures are shown"));
    }
    let bytes = read().map_err(|_| ApiError::new(StatusCode::NOT_FOUND, "No such picture"))?;
    Ok(bytes_response(
        bytes,
        mime_guess::from_path(file).first_or_octet_stream().as_ref(),
    ))
}

#[derive(Deserialize)]
struct CopyStyle {
    from: String,
    name: String,
}

async fn copy_style(
    State(state): State<AppState>,
    Json(body): Json<CopyStyle>,
) -> ApiResult<Json<Value>> {
    let path = preset::fork(&body.from, body.name.trim(), &[])?;
    state.styles.clear();
    Ok(Json(
        json!({"name": body.name.trim(), "path": path, "styles": styles(&state)?}),
    ))
}

async fn reveal_style(
    State(state): State<AppState>,
    RoutePath(name): RoutePath<String>,
) -> ApiResult<Json<Value>> {
    let folder = preset::references_folder(&name)?;
    state.styles.clear();
    reveal(&folder)?;
    Ok(Json(json!({"opened": folder})))
}

/// Writes a style as one file into the user's Downloads folder and shows it there.
async fn export_style(RoutePath(name): RoutePath<String>) -> ApiResult<Json<Value>> {
    preset::valid_name(&name)?;
    let folder = home::downloads_dir().context("No Downloads folder on this computer")?;
    let file = preset::export_to(&name, &folder)?;
    // The file is written either way; showing it is a courtesy.
    let _ = process::reveal_file(&file);
    Ok(Json(json!({"file": file})))
}

/// Takes a style file the user picked and adds it to their styles under a free name.
async fn import_style(State(state): State<AppState>, body: Bytes) -> ApiResult<Json<Value>> {
    let imported = tokio::task::spawn_blocking(move || preset::import(&body))
        .await
        .context("Reading the style file")??;
    state.styles.clear();
    Ok(Json(json!({
        "name": imported.name,
        "title": imported.title,
        "styles": styles(&state)?,
    })))
}

/// The voices a narration model takes by name, for Setup to offer, with the one each family
/// speaks with unless the user picks another: Gemini's 30, each with the word Google
/// describes it by, and the ElevenLabs voices OpenRouter lists.
fn voices() -> Value {
    use crate::voice::check::{ELEVENLABS_VOICES, GEMINI_VOICES};
    json!({
        "gemini": {
            "usual": providers::AI_STUDIO.voice,
            "voices": GEMINI_VOICES
                .iter()
                .map(|(name, sound)| json!({"name": name, "sound": sound}))
                .collect::<Vec<_>>(),
        },
        "elevenlabs": {
            "usual": providers::OPENROUTER.voice,
            "voices": ELEVENLABS_VOICES
                .iter()
                .map(|name| json!({"name": name}))
                .collect::<Vec<_>>(),
        },
    })
}

/// What a style is written with: the generators with the user's keys, the model they chose, if
/// any, and the folder their styles live in.
fn style_maker(state: &AppState) -> Result<(providers::Generators, Option<String>, PathBuf)> {
    let Access {
        keys,
        settings,
        sign_in,
        ..
    } = Access::load(state)?;
    let generators = providers::Generators::with(
        keys,
        std::env::temp_dir().join("superint-video-style"),
        &settings,
        sign_in,
    )?;
    let styles = preset::user_dir().context("No user folder for styles")?;
    std::fs::create_dir_all(&styles)?;
    Ok((generators, settings.style_model, styles))
}

/// The answer to a style that was made: what it is called, who wrote it, and every style.
fn made_style(state: &AppState, made: style::Made) -> Result<Json<Value>> {
    state.styles.clear();
    Ok(Json(json!({
        "name": made.name,
        "title": made.title,
        "model": made.model,
        "route": made.route,
        "styles": styles(state)?,
    })))
}

/// Makes a style from the pictures and the description the start page sends as a form:
/// `name` and `describe` as text, each picture as a `reference` file. The pictures and the
/// words go to the provider whose key the user saved, and nowhere else.
async fn create_style(
    State(state): State<AppState>,
    mut form: Multipart,
) -> ApiResult<Json<Value>> {
    let mut wish = style::Wish::default();
    while let Some(field) = form.next_field().await? {
        match field.name() {
            Some("name") => wish.name = Some(field.text().await?),
            Some("describe") => wish.describe = field.text().await?,
            Some("language") => wish.language = Some(field.text().await?),
            // Every part is read before anything is refused (the style checks the count): a
            // connection closed on an unread upload reaches the page as a reset, not an answer.
            Some("reference") => {
                let name = field.file_name().unwrap_or("picture").to_string();
                let bytes = field.bytes().await?.to_vec();
                wish.references.push(style::Reference { name, bytes });
            }
            _ => {}
        }
    }
    let (generators, model, styles) = style_maker(&state)?;
    let made = style::from_references(&generators, model.as_deref(), wish, &styles).await?;
    Ok(made_style(&state, made)?)
}

#[derive(Deserialize)]
struct FilmStyle {
    #[serde(default)]
    name: String,
    #[serde(default)]
    describe: String,
}

/// Makes a style from a film on the list: its look contract, kit, references and stills,
/// generalised by the model so nothing of the film's topic stays.
async fn style_from_film(
    State(state): State<AppState>,
    RoutePath(id): RoutePath<String>,
    Json(body): Json<FilmStyle>,
) -> ApiResult<Json<Value>> {
    let root = film_root(&state, &id)?;
    if !root.join("video.json").is_file() {
        return Err(ApiError::told(
            "film-folder-gone",
            "The folder of this film is gone",
        ));
    }
    let (generators, model, styles) = style_maker(&state)?;
    let name = Some(body.name.trim()).filter(|name| !name.is_empty());
    let made = style::from_film(
        &generators,
        model.as_deref(),
        &root,
        name,
        &body.describe,
        &styles,
    )
    .await?;
    Ok(made_style(&state, made)?)
}

// --------------------------------------------------------------------------------------- films

/// A short name for a film in addresses, so no folder path travels in a URL.
fn film_id(root: &Path) -> String {
    hex::encode(&Sha256::digest(home::folder_key(root).as_bytes())[..8])
}

fn film_root(state: &AppState, id: &str) -> ApiResult<PathBuf> {
    home::films(&state.home)
        .into_iter()
        .map(|film| film.path)
        .chain(state.project.clone())
        .find(|path| film_id(path) == id)
        .ok_or_else(|| {
            ApiError::new(StatusCode::NOT_FOUND, "This film is not on the list")
                .coded("film-not-listed")
        })
}

/// The picture that stands for a film: its thumbnail, else a style frame, else a still from the
/// middle of the latest polish pass, else the frame a render showed last.
fn picture_file(root: &Path) -> Option<PathBuf> {
    let pictures = |folder: PathBuf, prefix: &str| {
        let mut found: Vec<PathBuf> = std::fs::read_dir(folder)
            .into_iter()
            .flatten()
            .flatten()
            .map(|entry| entry.path())
            .filter(|path| {
                path.extension().is_some_and(|ext| ext == "png")
                    && path
                        .file_name()
                        .is_some_and(|name| name.to_string_lossy().starts_with(prefix))
            })
            .collect();
        found.sort();
        found
    };
    let file = |path: PathBuf| path.is_file().then_some(path);
    file(root.join("renders/thumbnail.png"))
        .or_else(|| pictures(root.join("renders/frames"), "").into_iter().next())
        .or_else(|| {
            let stills = pictures(polish::latest_pass(root)?, "frame-");
            stills.get(stills.len() / 3).cloned()
        })
        .or_else(|| file(root.join(live::DIR).join(live::LATEST)))
}

fn films(state: &AppState, settings: &Settings) -> Vec<Value> {
    // Films already in the films folder belong on the list, whoever made them and when.
    if let Some(folder) = home::films_dir(settings) {
        home::adopt(&state.home, &folder);
    }
    let current = state.project.as_deref().map(film_id);
    home::films(&state.home)
        .into_iter()
        .take(MOST_FILMS)
        .map(|film| {
            let root = &film.path;
            let id = film_id(root);
            let exists = root.join("video.json").is_file();
            let mut entry = json!({
                "current": current.as_ref() == Some(&id),
                "id": id,
                "name": film.name,
                "path": root,
                "createdAt": film.created_at,
                "seenAt": film.seen_at,
                "exists": exists,
            });
            if !exists {
                return entry;
            }
            let live = live::read(root);
            let render = &live["render"];
            if render.is_object() {
                entry["render"] = json!({
                    "status": render["status"],
                    "completed": render["completed"],
                    "total": render["total"],
                });
            }
            entry["running"] = live["running"]
                .as_array()
                .and_then(|r| r.first())
                .map(|r| r["label"].clone())
                .unwrap_or(Value::Null);
            let status = production::status(root).unwrap_or_default();
            // Ready: rendered, and the agent is at the last step of its plan or has no plan.
            let last = status["steps"].as_array().and_then(|steps| steps.last());
            entry["ready"] = json!(
                render["status"] == "completed"
                    && last.is_none_or(
                        |step| step["name"] == status["step"] || step["state"] == "done"
                    )
            );
            entry["step"] = status["step"].clone();
            entry["note"] = status["note"].clone();
            entry["picture"] = json!(picture_file(root).map(|path| modified_ms(&path)));
            entry
        })
        .collect()
}

async fn film_picture(
    State(state): State<AppState>,
    RoutePath(id): RoutePath<String>,
) -> ApiResult<Response> {
    let root = film_root(&state, &id)?;
    let path = picture_file(&root)
        .ok_or_else(|| ApiError::new(StatusCode::NOT_FOUND, "No picture yet"))?;
    let modified = modified_ms(&path);
    if let Some((at, bytes)) = state.pictures.lock().unwrap().get(&id)
        && *at == modified
    {
        return Ok(bytes_response(bytes.clone(), "image/jpeg"));
    }
    let jpeg = tokio::task::spawn_blocking(move || {
        live::jpeg_thumbnail(&std::fs::read(&path)?, PICTURE_WIDTH)
    })
    .await??;
    let mut pictures = state.pictures.lock().unwrap();
    if pictures.len() > 128 {
        pictures.clear();
    }
    pictures.insert(id, (modified, jpeg.clone()));
    Ok(bytes_response(jpeg, "image/jpeg"))
}

#[derive(Deserialize)]
struct OpenFilm {
    /// The page follows a film the coding agent just began, nobody clicked it.
    #[serde(default)]
    follow: Option<u8>,
}

/// Starts a film's Studio for the page that goes there. `shown` tells a page that follows a
/// new film that a window shows it already, Studio's own or another page's: it stays where it
/// is, so the film does not open twice. A click always goes there.
async fn open_film(
    State(state): State<AppState>,
    RoutePath(id): RoutePath<String>,
    Query(query): Query<OpenFilm>,
) -> ApiResult<Json<Value>> {
    let root = film_root(&state, &id)?;
    if !root.join("video.json").is_file() {
        return Err(ApiError::told(
            "film-folder-gone",
            "The folder of this film is gone",
        ));
    }
    let root = crate::project::ProjectStore::open(&root)?.root;
    let url = live::start_studio(&root, false).await.ok_or_else(|| {
        ApiError::told("studio-not-started", "Studio did not start for this film")
    })?;
    // Asked for a click too: while that page loads, Studio opens no window of its own.
    let shown = live::Server::studio(&root).claim_view().await == Some(true);
    Ok(Json(
        json!({"url": url, "shown": shown && query.follow == Some(1)}),
    ))
}

#[derive(Deserialize)]
struct DuplicateFilm {
    /// The copy's name, in the language of the start page.
    name: String,
}

/// Copies a film as the start of another one, into the films folder, and puts it on the list.
async fn duplicate_film(
    State(state): State<AppState>,
    RoutePath(id): RoutePath<String>,
    Json(body): Json<DuplicateFilm>,
) -> ApiResult<Json<Value>> {
    let root = film_root(&state, &id)?;
    if !root.join("video.json").is_file() {
        return Err(ApiError::told(
            "film-folder-gone",
            "The folder of this film is gone",
        ));
    }
    let Some(name) = home::film_name(&body.name) else {
        return Err(ApiError::told("copy-needs-name", "The copy needs a name"));
    };
    let settings = Settings::load(&state.home)?;
    let folder = home::films_dir(&settings).context("No films folder is set")?;
    let target = home::new_film_dir(&folder, &name);
    let named = name.clone();
    let copy = tokio::task::spawn_blocking(move || home::duplicate(&root, &target, &named))
        .await
        .context("Copying the film stopped")??;
    // Listed like a film that was opened, not one the agent began: the start page opens it
    // itself instead of following it.
    home::remember(&state.home, &copy, &name, false);
    Ok(Json(
        json!({"id": film_id(&copy), "films": films(&state, &settings)}),
    ))
}

async fn forget_film(
    State(state): State<AppState>,
    RoutePath(id): RoutePath<String>,
) -> ApiResult<Json<Value>> {
    let root = film_root(&state, &id)?;
    home::forget(&state.home, &root)?;
    Ok(Json(
        json!({"films": films(&state, &Settings::load(&state.home)?)}),
    ))
}

async fn reveal_film(
    State(state): State<AppState>,
    RoutePath(id): RoutePath<String>,
) -> ApiResult<Json<Value>> {
    let root = film_root(&state, &id)?;
    reveal(&root)?;
    Ok(Json(json!({"opened": root})))
}

// --------------------------------------------------------------------------------------- agents

/// The coding agents and their skills, remembered for a moment: comparing reads many files and
/// the start page asks every few seconds.
fn agents(state: &AppState, fresh: bool) -> Value {
    state
        .agents
        .resolve(AGENTS_FOR, fresh, || {
            Ok::<_, std::convert::Infallible>(json!(skills::describe()))
        })
        .unwrap()
}

async fn export_skills() -> ApiResult<Json<Value>> {
    let folder = home::downloads_dir().context("No Downloads folder on this computer")?;
    let file = tokio::task::spawn_blocking(move || skills::export_to(&folder)).await??;
    let _ = process::reveal_file(&file);
    Ok(Json(json!({"file": file})))
}

/// Brings an agent's skills to the app's version: adds the missing ones and replaces the ones
/// that differ. What it replaces is kept in the user folder.
async fn install_skills(
    State(state): State<AppState>,
    RoutePath(id): RoutePath<String>,
) -> ApiResult<Json<Value>> {
    let agent = Agent::find(&id).ok_or_else(|| ApiError::bad("Unknown coding agent"))?;
    if !agent.installed() {
        return Err(ApiError::told(
            "agent-not-installed",
            "This coding agent is not installed on this computer",
        ));
    }
    let shipped = skills::shipped().ok_or_else(|| {
        ApiError::told(
            "skills-missing",
            "The skills folder is not next to superint-video",
        )
    })?;
    let installed = agent.skills_dir().context("No user folder")?;
    let replaced = state.home.join(REPLACED_SKILLS).join(agent.id);
    // Invalidate before and after syncing so an overlapping overview poll cannot cache stale
    // pre-sync or mid-sync skill states.
    state.agents.clear();
    let done = tokio::task::spawn_blocking(move || skills::sync(&shipped, &installed, &replaced))
        .await??;
    state.agents.clear();
    Ok(Json(json!({
        "copied": done.added,
        "updated": done.updated,
        "agents": agents(&state, true),
    })))
}

// -------------------------------------------------------------------------------------- reveal

/// Opens a folder in the file manager.
fn reveal(path: &Path) -> Result<()> {
    if !path.is_dir() {
        bail!("Folder not found: {}", path.display());
    }
    process::open_path(path)
}

async fn reveal_place(
    State(state): State<AppState>,
    RoutePath(what): RoutePath<String>,
) -> ApiResult<Json<Value>> {
    let folder = match what.as_str() {
        "home" => state.home.clone(),
        "films" => {
            let folder =
                home::films_dir(&Settings::load(&state.home)?).context("No films folder is set")?;
            std::fs::create_dir_all(&folder)?;
            folder
        }
        "styles" => {
            let folder = preset::user_dir().context("No user folder")?;
            std::fs::create_dir_all(&folder)?;
            folder
        }
        // Where the installer's log of the last update is.
        "update" => {
            let folder = state.home.join(update::FOLDER);
            std::fs::create_dir_all(&folder)?;
            folder
        }
        _ => return Err(ApiError::bad("Unknown place")),
    };
    reveal(&folder)?;
    Ok(Json(json!({"opened": folder})))
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[tokio::test]
    async fn an_open_start_page_counts_until_it_closes() {
        let home = TempDir::new().unwrap();
        let state = AppState::new(home.path().into(), None, "token".into());
        assert_eq!(state.pages.receiver_count(), 0);
        let held = open_page(State(state.clone())).await;
        assert_eq!(state.pages.receiver_count(), 1);
        drop(held);
        assert_eq!(state.pages.receiver_count(), 0);
    }

    #[tokio::test]
    async fn the_permission_for_pictures_changes_by_its_own_switch_only() {
        let home = TempDir::new().unwrap();
        let state = AppState::new(home.path().into(), None, "token".into());
        let kept = || Settings::load(home.path()).unwrap().allow_capture;
        // A page saves another setting and sends the permission along as it believes it to be.
        let believed = Settings {
            allow_capture: true,
            follow: false,
            ..Settings::default()
        };
        let saved = save_settings(State(state.clone()), Json(believed))
            .await
            .ok()
            .unwrap();
        assert_eq!(saved["settings"]["follow"], false);
        assert_eq!(saved["settings"]["allowCapture"], false);
        assert!(!kept());

        // Its own switch gives it, and then no other save takes it away.
        let given = allow_capture(State(state.clone()), Json(Permission { allow: true }))
            .await
            .ok()
            .unwrap();
        assert_eq!(given["settings"]["allowCapture"], true);
        assert_eq!(given["settings"]["follow"], false);
        let without = save_settings(State(state.clone()), Json(Settings::default()))
            .await
            .ok()
            .unwrap();
        assert_eq!(without["settings"]["allowCapture"], true);
        assert!(kept());
        let taken = allow_capture(State(state), Json(Permission { allow: false }))
            .await
            .ok()
            .unwrap();
        assert_eq!(taken["settings"]["allowCapture"], false);
        assert!(!kept());
    }

    #[test]
    fn a_film_keeps_its_id_and_two_films_differ() {
        let a = film_id(Path::new("C:/Films/Sleep"));
        if cfg!(windows) {
            assert_eq!(a, film_id(Path::new(r"c:\films\sleep")));
        }
        assert_ne!(a, film_id(Path::new("C:/Films/Sleep-2")));
        assert_eq!(a.len(), 16);
    }

    #[test]
    fn the_list_shows_what_each_film_is_doing() {
        let home = TempDir::new().unwrap();
        let film = home.path().join("sleep");
        std::fs::create_dir_all(film.join("process")).unwrap();
        std::fs::write(film.join("video.json"), b"{}").unwrap();
        std::fs::write(
            film.join(production::STATUS),
            br#"{"step":"Beats","note":"Timing the hook"}"#,
        )
        .unwrap();
        home::remember(home.path(), &film, "Sleep", true);
        home::remember(home.path(), &home.path().join("gone"), "Gone", false);
        // An empty films folder of its own, so nothing of this computer's films comes in.
        let settings = Settings {
            projects_dir: Some(home.path().join("films")),
            ..Settings::default()
        };
        let state = AppState::new(home.path().to_path_buf(), Some(film.clone()), "t".into());
        let list = films(&state, &settings);
        let sleep = list.iter().find(|f| f["name"] == "Sleep").unwrap();
        assert_eq!(sleep["step"], "Beats");
        assert_eq!(sleep["exists"], true);
        assert_eq!(sleep["current"], true);
        assert!(sleep["picture"].is_null());
        let gone = list.iter().find(|f| f["name"] == "Gone").unwrap();
        assert_eq!(gone["exists"], false);
        assert!(film_root(&state, sleep["id"].as_str().unwrap()).is_ok());
        assert!(film_root(&state, "0000000000000000").is_err());
    }

    #[test]
    fn tools_are_installed_by_a_fixed_command_only() {
        let command = |id: &str| install_command(TOOLS.iter().find(|t| t.id == id).unwrap());
        #[cfg(windows)]
        {
            assert_eq!(
                command("ffmpeg").as_deref(),
                Some("winget install --id Gyan.FFmpeg --exact --source winget")
            );
            assert!(command("chrome").unwrap().contains("Google.Chrome"));
        }
        #[cfg(not(windows))]
        {
            assert_eq!(command("ffmpeg").as_deref(), Some("brew install ffmpeg"));
            assert_eq!(
                command("chrome").as_deref(),
                Some("brew install --cask google-chrome")
            );
            let script = terminal_script("Superint Video: FFmpeg", "brew install ffmpeg");
            assert!(script.starts_with("#!/bin/sh\n"));
            assert!(script.contains("\nbrew install ffmpeg || exit 1\n"));
        }
        // Earshot is in neither: its script installs it, else the page shows its command.
        assert_eq!(command("earshot"), None);
        // No agreement is accepted on the user's behalf.
        assert!(
            TOOLS
                .iter()
                .filter_map(install_command)
                .all(|c| !c.contains("accept"))
        );
        // The sign-in agrees to nothing for the user either.
        assert!(!GOOGLE_SIGN_IN_SCRIPT.contains("accept"));
        assert!(GOOGLE_SIGN_IN_SCRIPT.contains("auth application-default login"));
        // Earshot comes from GitHub: the PyPI package of that name is another project.
        let source = r#""earshot[mcp,llm] @ git+https://github.com/Leonxlnx/earshot""#;
        assert!(EARSHOT_INSTALL.ends_with(source) && EARSHOT_SCRIPT.contains(source));
        assert!(!EARSHOT_SCRIPT.contains("accept") && !EARSHOT_SCRIPT.contains("pip install"));
    }

    #[test]
    fn setup_shows_each_providers_models_without_revealing_keys() {
        let keys = Keys::for_test(&[env::GEMINI]);
        let mut settings = Settings::default();
        settings.set("openAiRegion", "eu").unwrap();
        let place = providers::cloud::Place::of(&keys, &settings, None);
        let rows = key_rows(&keys, &settings, None, &place);
        assert!(
            !json!(rows)
                .to_string()
                .contains(keys.get(env::GEMINI).unwrap().expose())
        );
        let row = |name: &str| rows.iter().find(|r| r["name"] == name).unwrap();
        let studio = row(env::GEMINI);
        assert_eq!(studio["present"], true);
        assert_eq!(studio["get"], "https://aistudio.google.com/apikey");
        assert_eq!(studio["models"]["voice"], "gemini-3.8-flash-tts");
        assert_eq!(studio["models"]["music"], "lyria-4");
        assert_eq!(
            row(env::GOOGLE_CLOUD)["models"]["music"],
            "lyria-3-pro-preview"
        );
        assert_eq!(studio["models"]["style"], "gemini-4-neon");
        let router = &row(env::OPENROUTER)["models"];
        assert_eq!(router["voice"], "google/gemini-3.8-flash-tts");
        assert_eq!(router["music"], "google/lyria-3-pro-preview");
        assert_eq!(router["style"], "google/gemini-4-neon");
        assert_eq!(router["dictation"], "microsoft/mai-transcribe-2");
        let openai = row(env::OPENAI);
        assert_eq!(openai["region"], "eu");
        assert_eq!(
            openai["models"],
            json!({"dictation":"gpt-transcribe","style":"gpt-6.1-sol"})
        );
        for &name in env::KNOWN {
            assert_eq!(
                row(name)["more"],
                matches!(name, env::GOOGLE_CLOUD | env::OPENAI),
                "{name}"
            );
        }
    }

    #[test]
    fn cache_drops_stale_store_after_clear_or_newer_put() {
        let cache = Cache::default();
        let ttl = Duration::from_secs(20);

        let expected = cache.get_or_epoch(ttl, false).unwrap_err();
        cache.clear();
        cache.put(json!({"state": "current"}));

        let stored = cache
            .put_if(expected, json!({"state": "outdated"}), ttl)
            .expect("newer value already in cache should be returned");
        assert_eq!(stored, json!({"state": "current"}));
        assert_eq!(
            cache.get_or_epoch(ttl, false).unwrap(),
            json!({"state": "current"})
        );

        let before_clear = cache.get_or_epoch(ttl, true).unwrap_err();
        cache.clear();
        assert!(
            cache
                .put_if(before_clear, json!({"state": "stale"}), ttl)
                .is_err()
        );
        assert!(cache.get_or_epoch(ttl, false).is_err());

        let mut attempts = 0;
        let resolved = cache
            .resolve::<()>(ttl, false, || {
                attempts += 1;
                if attempts == 1 {
                    cache.clear();
                    return Ok(json!({"attempt": 1}));
                }
                Ok(json!({"attempt": 2}))
            })
            .unwrap();
        assert_eq!(attempts, 2);
        assert_eq!(resolved, json!({"attempt": 2}));
    }
}
