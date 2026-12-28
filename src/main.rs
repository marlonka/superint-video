use anyhow::{Context, Result, bail};
use clap::{Parser, Subcommand};
use include_dir::{Dir, include_dir};
use serde_json::{Value, json};
use std::{
    path::{Path, PathBuf},
    sync::Arc,
};
use superint_video::{
    app, capture, earshot,
    home::{self, Settings},
    live, mix,
    model::Manifest,
    music, polish,
    preset::{self, Brief, Preset},
    project::{self, ProjectStore, display_path},
    providers, rebuild, renderer, review, server, sfx, style,
    voice::{self, TakesOptions, TranscribeOptions},
};
use tokio_util::sync::CancellationToken;

/// Where the app listens unless told otherwise.
const APP_PORT: u16 = 47800;
static STARTER: Dir<'_> = include_dir!("$CARGO_MANIFEST_DIR/examples/starter");

#[derive(Parser)]
#[command(version, about = "Local HTML video authoring, Studio and rendering")]
struct Cli {
    #[command(subcommand)]
    command: Option<Commands>,
}
#[derive(Subcommand)]
enum Commands {
    /// Open the app: setup (coding agent with skills, tools, API keys), defaults for new films, styles
    /// and the films on this computer. Returns at once; the app keeps running in the background.
    App {
        #[arg(long, default_value_t = APP_PORT)]
        port: u16,
        /// Don't open a window.
        #[arg(long)]
        no_open: bool,
        /// Stop the running app.
        #[arg(long)]
        stop: bool,
        /// The background process itself: it ends after long without anyone looking.
        #[arg(long, hide = true)]
        detached: bool,
    },
    /// Whether a newer Superint Video is out: asks GitHub and prints the version, what is new and
    /// whether this copy can update itself. Only the copy the installer put on this computer can.
    Update {
        /// Download the new version and install it. The app and the Studios close for a moment
        /// and come back. Only when the user asked for it, and never while a film renders.
        #[arg(long)]
        install: bool,
        /// The helper that installs an update after the app has closed.
        #[arg(long, hide = true, requires_all = ["setup", "sha256", "to", "app_dir"])]
        finish: bool,
        #[arg(long, hide = true)]
        setup: Option<PathBuf>,
        #[arg(long, hide = true)]
        sha256: Option<String>,
        #[arg(long, hide = true)]
        to: Option<String>,
        #[arg(long, hide = true)]
        app_dir: Option<PathBuf>,
    },
    /// The user's choices on this computer: the default style, the films folder, how the app
    /// opens, the models. Without a subcommand: print them.
    Settings {
        #[command(subcommand)]
        command: Option<SettingsCommand>,
    },
    /// Which model does which job (narration, voice, timings, music, dictation), through which
    /// provider, what else is known to fit, and how to change it. Without a subcommand: print it.
    Models {
        #[command(subcommand)]
        command: Option<ModelsCommand>,
    },
    /// Create a minimal project with a working HTML scene.
    Init { directory: PathBuf },
    /// Start a new film from a copy of another: brief, scenes, kit, references and sound come
    /// along, so it plays at once; renders, the report, the status and reviews stay behind.
    /// Without --to the copy goes into the user's films folder, named after the new film.
    Duplicate {
        /// The film to copy (its folder or its video.json).
        film: PathBuf,
        /// What the new film is about. Names the copy and its folder unless --name says.
        #[arg(long)]
        topic: Option<String>,
        /// The copy's name (else the topic, else "<name> (copy)").
        #[arg(long)]
        name: Option<String>,
        /// Folder for the copy; it must not exist yet.
        #[arg(long)]
        to: Option<PathBuf>,
        /// Don't start Studio. Normally it opens so the user can watch.
        #[arg(long)]
        no_studio: bool,
    },
    /// Create a project from a style preset and write brief.md for the agent.
    New {
        /// Folder for the film. Without one it goes into the user's films folder, named after
        /// the topic.
        directory: Option<PathBuf>,
        /// Style preset (name or folder); the user's default style otherwise. List them with
        /// `preset list`.
        #[arg(long)]
        preset: Option<String>,
        /// Workflow skill that plans the film, e.g. superint-explainer or superint-launch
        /// (the preset's default otherwise).
        #[arg(long)]
        workflow: Option<String>,
        /// Stills, screenshots or clips of the look you want; copied into references/.
        #[arg(long = "reference", value_delimiter = ',')]
        references: Vec<PathBuf>,
        /// Topic, angle or working title.
        #[arg(long)]
        topic: Option<String>,
        /// The one sentence the film argues; the viewer should repeat it afterwards.
        #[arg(long)]
        message: Option<String>,
        /// Target length in seconds (else the preset's).
        #[arg(long)]
        seconds: Option<u32>,
        /// Aspect name from the preset, e.g. 16:9 or 9:16 (else the preset's).
        #[arg(long)]
        format: Option<String>,
        /// Don't start Studio. Normally it opens in the browser so the user can watch the work.
        #[arg(long)]
        no_studio: bool,
        /// Narration and on-screen language, e.g. de or en (else the preset's).
        #[arg(long)]
        language: Option<String>,
        #[arg(long)]
        audience: Option<String>,
        /// Facts, examples or points the video has to contain.
        #[arg(long)]
        must: Option<String>,
        /// Things the video must not contain or do.
        #[arg(long)]
        avoid: Option<String>,
        /// Existing script file; copied to script.md and kept verbatim.
        #[arg(long)]
        script: Option<PathBuf>,
        /// Where the agent waits for you, comma-separated; the workflow skill names its stops
        /// (explainer: concept, script, frames, contact). Omit to run through to the render.
        #[arg(long, value_delimiter = ',')]
        stop: Option<Vec<String>>,
        /// Rounds of polish before the render for this film, 1 to 3, written into brief.md.
        /// Without it the film follows the user's setting (`settings set polishRounds`).
        #[arg(long, value_parser = clap::value_parser!(u8).range(1..=3))]
        polish_rounds: Option<u8>,
    },
    /// List, show or copy presets.
    Preset {
        #[command(subcommand)]
        command: PresetCommand,
    },
    /// Open the local editor server. Ctrl+C stops its processes; with `--background` it starts
    /// on its own and the command returns at once.
    Studio {
        #[arg(default_value = ".")]
        project: PathBuf,
        #[arg(long, default_value_t = 0)]
        port: u16,
        /// Don't open the browser.
        #[arg(long)]
        no_open: bool,
        /// Stop this project's running Studio.
        #[arg(long)]
        stop: bool,
        /// Start it in the background and print its address at once, the way `new` and `render`
        /// do: it outlives this command and the program that ran it.
        #[arg(long, conflicts_with_all = ["stop", "detached"])]
        background: bool,
        /// Started by another command: no console, and it ends itself after long without a viewer.
        #[arg(long, hide = true)]
        detached: bool,
    },
    /// Change the film the way Studio does: scene props (texts, numbers, colours), timing,
    /// position, opacity, fades, gain, tracks; split, duplicate, delete, add. Checked like a
    /// Studio edit and written as one step; with the film's Studio open it goes through Studio,
    /// so the user sees it and can undo it there.
    Edit {
        project: PathBuf,
        /// Operations as JSON, one or a list ({"type":"updateClip","id":…,"changes":{…}},
        /// splitClip, duplicateClip, deleteClip, addClip, addTrack, updateTrack, updateProject).
        /// `-` reads them from stdin, `@file` from a file.
        operations: Option<String>,
        /// The clip that --prop and --set change.
        #[arg(long)]
        clip: Option<String>,
        /// A scene prop of the clip, key=value; repeatable.
        #[arg(long = "prop")]
        props: Vec<String>,
        /// A field of the clip, field=value (startFrame, durationFrames, opacity, gain,
        /// fadeInFrames, fadeOutFrames, hidden, muted, transform.x/y/scale/rotation); repeatable.
        #[arg(long = "set")]
        sets: Vec<String>,
        /// Check the change and print it without writing.
        #[arg(long)]
        dry_run: bool,
    },
    /// The film's main font: the one it has, the ones it can take (its own and the tool's), and
    /// with a family, the switch to it, through Studio when it is open.
    Fonts {
        project: PathBuf,
        family: Option<String>,
        /// Back to the style's own font.
        #[arg(long)]
        reset: bool,
    },
    /// Read the project, revision and timeline.
    Inspect {
        #[arg(default_value = ".")]
        project: PathBuf,
        #[arg(long)]
        json: bool,
    },
    /// Validate sources and render sampled frames in the real browser.
    Check {
        #[arg(default_value = ".")]
        project: PathBuf,
        #[arg(long)]
        json: bool,
    },
    /// Capture exact frames and a contact sheet.
    Snapshot {
        #[arg(default_value = ".")]
        project: PathBuf,
        #[arg(long, value_delimiter = ',', required = true)]
        frames: Vec<u64>,
        #[arg(long, default_value = "renders/snapshots")]
        output: PathBuf,
    },
    /// Frames for the critique loop: a grid every few seconds with a worksheet, frame-by-frame
    /// strips and check-camera close-ups, plus measured static stretches, edge slivers and
    /// highlights off their target.
    Review {
        #[arg(default_value = ".")]
        project: PathBuf,
        /// Seconds between grid frames (default 3; the grid is skipped when only --frames or
        /// --strip is given).
        #[arg(long)]
        every: Option<f64>,
        /// Start of the grid in seconds; half the interval samples between an earlier pass.
        #[arg(long, default_value_t = 0.0)]
        offset: f64,
        /// Extra exact frames, comma-separated.
        #[arg(long, value_delimiter = ',')]
        frames: Vec<u64>,
        /// Every frame of a range, e.g. 600-615; comma-separated for several.
        #[arg(long, value_delimiter = ',', value_parser = review::parse_range)]
        strip: Vec<(u64, u64)>,
        /// Check camera x,y,zoom for scenes that declare the camX, camY and camZ props.
        #[arg(long, value_delimiter = ',', allow_hyphen_values = true)]
        camera: Option<Vec<f64>>,
        /// Also save a native-resolution crop x,y,w,h of every still.
        #[arg(long, value_delimiter = ',')]
        crop: Option<Vec<u32>>,
        /// Skip sampling the whole film for static stretches and edge slivers.
        #[arg(long)]
        no_motion: bool,
        /// Output folder (default renders/review/<next number>).
        #[arg(long)]
        output: Option<PathBuf>,
    },
    /// The last look before a render, for eyes that did not build the film, one picture at a
    /// time: every call takes the next still (10 s apart, 5 s in a film of up to a minute) from
    /// the picture as it is now and names it; look at it, fix what is wrong, write its row, call
    /// again. A film gets 1 to 3 rounds (polishRounds in brief.md, else the user's setting); once
    /// a round is accepted, the next call starts the next round at the first still.
    Polish {
        #[arg(default_value = ".")]
        project: PathBuf,
        /// Seconds between stills when a round starts (default 10; 5 in a film of up to 60 s).
        #[arg(long)]
        every: Option<f64>,
        /// Record the walk: every row says ok, kept or fixed, and every still was taken.
        #[arg(long)]
        accept: bool,
    },
    /// Render a verified MP4. Existing output requires --overwrite. A film with a brief needs an
    /// accepted polish pass for its picture after all its rounds, unless --quality draft or
    /// --unpolished.
    Render {
        #[arg(default_value = ".")]
        project: PathBuf,
        #[arg(long)]
        output: PathBuf,
        #[arg(long,default_value="final",value_parser=["draft","final"])]
        quality: String,
        /// Video codec: x265 (HEVC, smaller files) or x264 (H.264, plays everywhere).
        #[arg(long, default_value = renderer::DEFAULT_CODEC, value_parser = renderer::CODECS)]
        codec: String,
        #[arg(long)]
        overwrite: bool,
        /// A finished master (from `mix`) muxed as AAC 256k instead of mixing the clips.
        #[arg(long)]
        audio: Option<PathBuf>,
        /// Browsers that capture frames in parallel (default: half the CPU threads, at most 8).
        #[arg(long, value_parser = clap::value_parser!(u16).range(1..=32))]
        workers: Option<u16>,
        /// Don't start Studio. Normally it opens so the user can watch the film being rendered.
        #[arg(long)]
        no_studio: bool,
        /// Render at final quality although no polish pass is accepted for this picture.
        #[arg(long)]
        unpolished: bool,
    },
    /// Narration: check voice.md, generate and measure takes or let the user record their own
    /// voice, cut voice.wav and words.json.
    Voice {
        #[command(subcommand)]
        command: VoiceCommand,
    },
    /// Transcribe one audio file with word times; compare with a reference text if given.
    Transcribe {
        audio: PathBuf,
        /// Transcription model (default gemini-transcribe-1 on AI Studio and EU/US Cloud projects; a/b ids go through OpenRouter).
        #[arg(long)]
        model: Option<String>,
        #[arg(long)]
        language: Option<String>,
        /// Words to listen for, comma-separated.
        #[arg(long, value_delimiter = ',')]
        terms: Vec<String>,
        /// voice.md or a plain text file with what should have been said.
        #[arg(long)]
        reference: Option<PathBuf>,
        /// Write the transcript JSON here instead of printing every word.
        #[arg(long)]
        output: Option<PathBuf>,
    },
    /// Check music-prompt.md, then generate and measure variants with Lyria.
    /// A film gets at most three generated pieces of music; more only when the user asks.
    Music {
        #[arg(default_value = ".")]
        project: PathBuf,
        #[arg(long, default_value_t = 3)]
        variants: u32,
        /// Check and count requests without calling the model.
        #[arg(long)]
        dry_run: bool,
    },
    /// Sound effects through Earshot: the bank, the kit, and cues from sfx.json.
    Sfx {
        #[command(subcommand)]
        command: SfxCommand,
    },
    /// Prepare a WAV for your agent (--local), or send audio via Earshot to Google (GEMINI_API_KEY).
    Listen {
        /// Make a local stereo clip and measure loudness. No upload. Up to 60 s per clip,
        /// with nextStart for the next passage. Use the agent's audio input to hear it.
        #[arg(long, conflicts_with_all = ["question", "video"])]
        local: bool,
        file: PathBuf,
        /// Project where process/listen/ receives the clip or the hosted review.
        #[arg(long, default_value = ".")]
        project: PathBuf,
        /// A specific question, answered next to Earshot's film-sound rubric.
        #[arg(long)]
        question: Option<String>,
        /// The film the soundtrack belongs to, for its picture-cut times (no frames are sent).
        #[arg(long)]
        video: Option<PathBuf>,
        #[arg(long)]
        start: Option<f64>,
        #[arg(long)]
        end: Option<f64>,
    },
    /// Mix every audio clip, duck the music under the words and master to audio/master.wav.
    Mix {
        #[arg(default_value = ".")]
        project: PathBuf,
    },
    /// Inspect local dependencies and API keys (names only, never values), and say what this
    /// computer can do: AI voice, word times, music, dictation, the user's own voice.
    Doctor {
        #[arg(long)]
        json: bool,
        /// Also ask the providers which route models the keys can reach, with live prices.
        #[arg(long)]
        online: bool,
    },
    /// Rebuild an existing video as an editable film and measure the film against it: open a
    /// film at the source's size with its sound and its shots, look at source frames, lift
    /// regions of the source into the film, compare the film with the source.
    Rebuild {
        #[command(subcommand)]
        command: RebuildCommand,
    },
    /// A picture or a clip of a program that is open on this computer, or of a whole screen: what
    /// a film about a real program is built from. Any window, whatever the program is made with.
    /// Windows only.
    Capture {
        #[command(subcommand)]
        command: CaptureCommand,
    },
    /// Print the versioned project JSON Schema.
    Schema,
    /// Resident warm capture browser used transparently by snapshot/check/polish.
    #[command(hide = true)]
    CaptureDaemon,
}

#[derive(Subcommand)]
enum CaptureCommand {
    /// The windows that are open and the screens, with the names and numbers `window` and
    /// `screen` take.
    List,
    /// One window, also while another window covers it. A minimized window is shown for the
    /// picture and minimized again.
    Window {
        /// The program's name (antigravity, excel) or part of the window's title.
        #[arg(required_unless_present = "id")]
        name: Option<String>,
        /// The window's `id` from `capture list`, when a name fits several.
        #[arg(long, conflicts_with = "name")]
        id: Option<u64>,
        /// Leave out the title bar and the border Windows draws. A title bar the program draws
        /// itself stays.
        #[arg(long)]
        no_title_bar: bool,
        /// The part of the screen the window covers instead of the window itself, with the
        /// menu, tooltip or dialog it has open over it, also where that reaches past the
        /// window. Whatever else is in front of it there is in the picture too.
        #[arg(long, conflicts_with = "no_title_bar")]
        on_screen: bool,
        #[command(flatten)]
        shot: ShotArgs,
    },
    /// A whole screen with everything on it. Only when the user asks for the screen.
    Screen {
        /// The screen's number from `capture list`; 1 is the main screen.
        #[arg(default_value_t = 1)]
        number: usize,
        #[command(flatten)]
        shot: ShotArgs,
    },
}

/// What `capture window` and `capture screen` share.
#[derive(clap::Args)]
struct ShotArgs {
    /// The film the picture is for: it gets the next free number in the film's process/live/.
    #[arg(long)]
    project: Option<PathBuf>,
    /// The file to write instead: .png for a still, .mp4 for a clip. It must not exist yet.
    #[arg(long)]
    output: Option<PathBuf>,
    /// A clip of this many seconds (0.5 to 600) instead of a still.
    #[arg(long, value_parser = clip_seconds)]
    seconds: Option<f64>,
    /// Frames per second of a clip.
    #[arg(long, default_value_t = 30, requires = "seconds", value_parser = clap::value_parser!(u32).range(1..=60))]
    fps: u32,
    /// Wait this many seconds first (up to 120), so the user can open the menu or the state
    /// the picture is to show.
    #[arg(long, default_value_t = 0.0, value_parser = wait_seconds)]
    delay: f64,
    /// Show the mouse pointer.
    #[arg(long)]
    cursor: bool,
}

impl From<ShotArgs> for capture::Shot {
    fn from(shot: ShotArgs) -> Self {
        Self {
            project: shot.project,
            output: shot.output,
            seconds: shot.seconds,
            fps: shot.fps,
            delay: shot.delay,
            cursor: shot.cursor,
        }
    }
}

/// A number of seconds between two bounds.
fn seconds_within(text: &str, least: f64, most: f64) -> Result<f64, String> {
    match text.trim().parse::<f64>() {
        Ok(seconds) if (least..=most).contains(&seconds) => Ok(seconds),
        _ => Err(format!("{least} to {most} seconds")),
    }
}

fn clip_seconds(text: &str) -> Result<f64, String> {
    seconds_within(text, 0.5, 600.0)
}

fn wait_seconds(text: &str) -> Result<f64, String> {
    seconds_within(text, 0.0, 120.0)
}

#[derive(Subcommand)]
enum RebuildCommand {
    /// A new film at the video's size, frame rate and length: the video copied into source/
    /// untouched, its sound as one clip over the whole film, every shot and change listed, and a
    /// sheet with the first frame of every shot. Opens Studio.
    Open {
        /// The video to rebuild (MP4, MOV, WebM or MKV), one the user has the right to use.
        video: PathBuf,
        /// The film's name (else the video's file name).
        #[arg(long)]
        name: Option<String>,
        /// Folder for the film; else the user's films folder.
        #[arg(long)]
        to: Option<PathBuf>,
        /// Don't start Studio.
        #[arg(long)]
        no_studio: bool,
    },
    /// Source frames of a range on one sheet, every frame when the range is short, and what can
    /// be measured on them inside a region: the frames where it changes (--events), the box and
    /// colour of what is drawn on its ground (--ink), the colours of a grid (--colours).
    Look {
        project: PathBuf,
        /// First and last frame, e.g. 240-262.
        #[arg(long, value_parser = frame_range)]
        range: (u64, u64),
        /// x,y,w,h in source pixels (default: the whole picture).
        #[arg(long, value_parser = pixel_box)]
        region: Option<[u32; 4]>,
        /// Most frames on the sheet; a longer range shows every nth frame.
        #[arg(long, default_value_t = 24)]
        max: usize,
        /// Frames where the region changes.
        #[arg(long)]
        events: bool,
        /// Box, colour and coverage of the ink in the region, per frame on the sheet.
        #[arg(long)]
        ink: bool,
        /// Mean colour of a grid over the region, e.g. 8x4, at the start, middle and end.
        #[arg(long, value_parser = grid)]
        colours: Option<(usize, usize)>,
    },
    /// Cut a region of the source into assets/lifted/ for the frames of a range, and print the
    /// clip that puts it back on its own box. Recorded, so `compare` scores the rest without it.
    Lift {
        project: PathBuf,
        /// First and last frame, e.g. 240-389; one frame with --still.
        #[arg(long, value_parser = frame_range)]
        range: (u64, u64),
        /// x,y,w,h in source pixels (default: the whole picture), widened to even pixels.
        #[arg(long, value_parser = pixel_box)]
        region: Option<[u32; 4]>,
        /// The clip's id and file name (else lift-<from>-<to>).
        #[arg(long)]
        id: Option<String>,
        /// One frame as a PNG image clip, for a photo, a logo or a still background.
        #[arg(long)]
        still: bool,
        /// x,y,w,h of burned-in text or a mark to paint out from its surroundings; repeatable.
        #[arg(long, value_parser = pixel_box)]
        clean: Vec<[u32; 4]>,
        /// Put the clip on the timeline at once (through Studio when it is open).
        #[arg(long)]
        add: bool,
        /// The track it goes on with --add.
        #[arg(long, default_value = "lifted")]
        track: String,
    },
    /// Score the film against the source. --at renders those frames straight from the scenes,
    /// without a render; --render compares a whole MP4: cuts missed, added or shifted, the
    /// sound's offset, weak and empty stretches and the weakest moments, pictured.
    Compare {
        project: PathBuf,
        /// Frames to compare without rendering, comma-separated.
        #[arg(long, value_delimiter = ',')]
        at: Vec<u64>,
        /// A render of the film to compare frame by frame.
        #[arg(long)]
        render: Option<PathBuf>,
        /// With --at: x,y,w,h to measure the ink of both in, for type size and weight.
        #[arg(long, value_parser = pixel_box)]
        region: Option<[u32; 4]>,
        /// With --render: only these frames, for a long film worked in sections.
        #[arg(long, value_parser = frame_range)]
        range: Option<(u64, u64)>,
        /// With --render: also write source and film next to each other in one MP4.
        #[arg(long)]
        side_by_side: bool,
    },
}

/// `240-262` or `240` (one frame).
fn frame_range(text: &str) -> Result<(u64, u64), String> {
    let parse = |s: &str| s.trim().parse::<u64>().map_err(|e| format!("{s}: {e}"));
    match text.split_once('-') {
        Some((a, b)) => {
            let (a, b) = (parse(a)?, parse(b)?);
            if b < a {
                return Err(format!("{a}-{b} ends before it starts"));
            }
            Ok((a, b))
        }
        None => parse(text).map(|a| (a, a)),
    }
}

/// `x,y,w,h` in pixels.
fn pixel_box(text: &str) -> Result<[u32; 4], String> {
    let parts: Vec<u32> = text
        .split(',')
        .map(|s| s.trim().parse::<u32>().map_err(|e| format!("{s}: {e}")))
        .collect::<Result<_, _>>()?;
    parts
        .try_into()
        .map_err(|_| "expected x,y,w,h in pixels, e.g. 80,900,1760,120".to_string())
}

/// `8x4`: columns and rows.
fn grid(text: &str) -> Result<(usize, usize), String> {
    let (c, r) = text
        .split_once(['x', 'X'])
        .ok_or("expected columns x rows, e.g. 8x4")?;
    let parse = |s: &str| match s.trim().parse::<usize>() {
        Ok(n) if (1..=32).contains(&n) => Ok(n),
        _ => Err(format!("{s}: 1 to 32")),
    };
    Ok((parse(c)?, parse(r)?))
}

#[derive(Subcommand)]
enum SettingsCommand {
    /// Set one value by its name in `settings` (window is app or browser, follow is true or
    /// false). An empty value clears it.
    Set { key: String, value: String },
}

#[derive(Subcommand)]
enum ModelsCommand {
    /// Whether a model can do a job: its form, its provider, the way it would go now and,
    /// unless --offline, whether the keys reach it. Costs nothing.
    Check {
        model: String,
        /// narration, timings, music or dictation.
        #[arg(long, default_value = "narration")]
        job: String,
        #[arg(long)]
        offline: bool,
    },
    /// Use a model for a job in every new film (or for dictation), after checking it. An empty
    /// model goes back to the usual one. `voice` takes a voice name.
    Set {
        job: String,
        model: String,
        /// Save it even when the check says the keys do not reach it.
        #[arg(long)]
        force: bool,
    },
}

#[derive(Subcommand)]
enum VoiceCommand {
    /// Check voice.md against the rules of its TTS model. Exit 2 on errors.
    Check {
        #[arg(default_value = ".")]
        project: PathBuf,
        /// Script to compare the words with (default script.md in the project).
        #[arg(long)]
        script: Option<PathBuf>,
    },
    /// Generate takes per paragraph, transcribe and measure them, and recommend one each.
    Takes {
        #[arg(default_value = ".")]
        project: PathBuf,
        /// Takes per paragraph (default from voice.md, else 3).
        #[arg(long)]
        takes: Option<u32>,
        /// Only these paragraphs, comma-separated.
        #[arg(long, value_delimiter = ',')]
        paragraphs: Option<Vec<usize>>,
        /// Check and count requests and cost without calling the model.
        #[arg(long)]
        dry_run: bool,
    },
    /// The user's own voice (voice.md with `source: own`): opens Studio's recording view, where
    /// they read the paragraphs aloud or bring an audio file. With --wait it returns once every
    /// paragraph has an accepted recording. Needs no key; nothing leaves the computer.
    Own {
        #[arg(default_value = ".")]
        project: PathBuf,
        /// Wait until every paragraph is recorded and accepted. Exit 3 when the time runs out;
        /// run it again to keep waiting.
        #[arg(long)]
        wait: bool,
        /// How long --wait waits, in seconds.
        #[arg(long, default_value_t = 540)]
        timeout: u64,
        /// An audio file the user already has (WAV, MP3, M4A, Ogg, WebM, FLAC) instead of the
        /// recording view: the whole narration, split into the paragraphs, or one paragraph
        /// with --paragraph.
        #[arg(long)]
        file: Option<PathBuf>,
        /// The paragraph --file is the recording of.
        #[arg(long, requires = "file")]
        paragraph: Option<usize>,
        /// Don't open Studio.
        #[arg(long)]
        no_studio: bool,
    },
    /// Cut the chosen takes, or the user's own recordings, into audio/voice.wav and write
    /// audio/words.json.
    Assemble {
        #[arg(default_value = ".")]
        project: PathBuf,
        /// `auto` for the recommended takes, or paragraph=take pairs like 1=2,3=1.
        #[arg(long, default_value = "auto")]
        pick: String,
        /// Skip the final transcription of voice.wav.
        #[arg(long)]
        no_verify: bool,
    },
}

#[derive(Subcommand)]
enum SfxCommand {
    /// The Earshot bank: timing, loudness and pitch range per sound.
    List {
        #[arg(long)]
        category: Option<String>,
    },
    /// Render audio/kit.json into audio/sfx/ and audit every take. Exit 2 on problems.
    Kit {
        #[arg(default_value = ".")]
        project: PathBuf,
    },
    /// Place the cues of sfx.json on the sfx track, each take on its frame by its sync point.
    Place {
        #[arg(default_value = ".")]
        project: PathBuf,
    },
}

#[derive(Subcommand)]
enum PresetCommand {
    /// Built-in and user presets. User presets shadow built-ins of the same name.
    List {
        #[arg(long)]
        json: bool,
    },
    /// Print a preset's configuration, location, files and references.
    Show { name: String },
    /// Copy a preset into the user preset directory under a new name.
    New {
        name: String,
        #[arg(long, default_value = "blank")]
        from: String,
        /// Reference stills or clips for the new style, comma-separated or repeated.
        #[arg(long = "reference", value_delimiter = ',')]
        references: Vec<PathBuf>,
    },
    /// Add reference stills or clips to a preset; every new project gets a copy.
    Reference {
        name: String,
        #[arg(required = true)]
        files: Vec<PathBuf>,
    },
    /// Write a preset as one file to pass on: `<name>.superint-style.zip`.
    Export {
        name: String,
        /// Folder for the file; the current folder otherwise.
        #[arg(long, default_value = ".")]
        output: PathBuf,
    },
    /// Add the preset in a style file to the user's presets. A taken name gets a number.
    Import { file: PathBuf },
    /// A style of the user's own from pictures they like and a description of the look: a
    /// vision model, asked with the user's API key, writes STYLE.md, the kit's colours and
    /// type and preset.json; the pictures become the style's references. Based on `blank`.
    Create {
        /// The style's name as the user says it ("Warm paper"); the model proposes one otherwise.
        #[arg(long)]
        name: Option<String>,
        /// Pictures that show the look (PNG, JPEG, WebP), comma-separated or repeated; up to 12.
        #[arg(long = "reference", value_delimiter = ',')]
        references: Vec<PathBuf>,
        /// The look in the user's words: colours, shapes, light, mood, what it must not be.
        #[arg(long)]
        describe: Option<String>,
        /// The language films in this style speak unless a film says otherwise, e.g. de.
        #[arg(long)]
        language: Option<String>,
        /// The model for this one call (else `models set style`, else the usual one).
        #[arg(long)]
        model: Option<String>,
    },
    /// A style from a finished film: its STYLE.md, direction, kit, drawing libraries, blocks,
    /// references and stills, generalised by the vision model so nothing of the film's topic
    /// stays. The film is not changed.
    FromFilm {
        /// The film (its folder or its video.json).
        film: PathBuf,
        #[arg(long)]
        name: Option<String>,
        /// What to keep or leave, in the user's words.
        #[arg(long)]
        describe: Option<String>,
        #[arg(long)]
        model: Option<String>,
    },
}

/// Generator jobs keep large async state on the stack, and Windows gives the main thread
/// only 1 MiB, so the runtime runs on a thread with room to spare.
const STACK: usize = 32 * 1024 * 1024;

fn main() {
    #[cfg(windows)]
    if live::relay() {
        return;
    }
    #[cfg(target_os = "macos")]
    superint_video::process::widen_search_path();
    #[cfg(windows)]
    home::move_in();
    let result = std::thread::Builder::new()
        .stack_size(STACK)
        .spawn(|| {
            tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .thread_stack_size(STACK)
                .build()?
                .block_on(run())
        })
        .map_err(anyhow::Error::from)
        .and_then(|thread| {
            thread
                .join()
                .unwrap_or_else(|_| Err(anyhow::anyhow!("the command panicked")))
        });
    if let Err(error) = result {
        eprintln!(
            "{}",
            json!({"error":"operation_failed","message":format!("{error:#}")})
        );
        std::process::exit(1);
    }
}
/// What a style is written with from the command line: the user's keys, the model named for
/// this call or chosen in Setup, and the folder the user's styles live in.
fn style_maker(model: Option<String>) -> Result<(providers::Generators, Option<String>, PathBuf)> {
    let generators = providers::Generators::new(
        superint_video::env::Keys::load(&std::env::current_dir()?)?,
        std::env::temp_dir().join("superint-video-style"),
    )?;
    let model = model
        .map(|model| home::model_id(&model))
        .filter(|model| !model.is_empty())
        .or(Settings::current().style_model);
    let styles = preset::user_dir().context("No user preset directory; set SUPERINT_PRESETS")?;
    std::fs::create_dir_all(&styles)?;
    Ok((generators, model, styles))
}

/// A made style as the command prints it, with what to do next.
fn made_style(made: style::Made) -> Result<Value> {
    let mut printed = serde_json::to_value(&made)?;
    printed["preset"] = json!(made.name);
    printed["styleMd"] = json!(made.path.join("STYLE.md"));
    printed["next"] = json!(format!(
        "Read STYLE.md and look at kit/theme.css next to the pictures in references/; correct by hand what the model missed. The style is in the app under Styles and starts a film with: superint-video new --preset {} --topic \"…\"",
        made.name
    ));
    Ok(printed)
}

/// What a long command tells Studio while it runs.
fn running(command: &Commands) -> Option<live::Running> {
    let (project, label) = match command {
        Commands::Check { project, .. } => (project, "Checking every scene"),
        Commands::Snapshot { project, .. } => (project, "Taking snapshots"),
        Commands::Review { project, .. } => (project, "Review pass over the film"),
        Commands::Polish {
            project,
            accept: false,
            ..
        } => (project, "Polish: taking the next still to look at"),
        Commands::Music { project, .. } => (project, "Generating music"),
        Commands::Mix { project } => (project, "Mixing"),
        Commands::Listen {
            project,
            local: true,
            ..
        } => (project, "Preparing audio clip"),
        Commands::Listen { project, .. } => (project, "Listening"),
        Commands::Voice {
            command: VoiceCommand::Takes { project, .. },
        } => (project, "Recording voice takes"),
        Commands::Preset {
            command: PresetCommand::FromFilm { film, .. },
        } => (film, "Making a style from this film"),
        Commands::Voice {
            command: VoiceCommand::Assemble { project, .. },
        } => (project, "Assembling the voice"),
        Commands::Sfx {
            command: SfxCommand::Kit { project },
        } => (project, "Rendering sound effects"),
        Commands::Sfx {
            command: SfxCommand::Place { project, .. },
        } => (project, "Placing sound effects"),
        Commands::Rebuild {
            command: RebuildCommand::Look { project, .. },
        } => (project, "Looking at source frames"),
        Commands::Rebuild {
            command: RebuildCommand::Lift { project, .. },
        } => (project, "Lifting a region of the source"),
        Commands::Rebuild {
            command: RebuildCommand::Compare { project, .. },
        } => (project, "Comparing the film with the source"),
        Commands::Capture {
            command:
                CaptureCommand::Window {
                    shot:
                        ShotArgs {
                            project: Some(project),
                            ..
                        },
                    ..
                },
        } => (project, "Taking a picture of a program"),
        Commands::Capture {
            command:
                CaptureCommand::Screen {
                    shot:
                        ShotArgs {
                            project: Some(project),
                            ..
                        },
                    ..
                },
        } => (project, "Taking a picture of the screen"),
        _ => return None,
    };
    live::Running::start(project, label)
}

/// True when this process has a console window all to itself: it was started by a double-click,
/// not from a shell.
fn started_by_double_click() -> bool {
    #[cfg(windows)]
    {
        unsafe extern "system" {
            fn GetConsoleProcessList(list: *mut u32, count: u32) -> u32;
        }
        let mut list = [0u32; 2];
        // SAFETY: the buffer holds the two entries the call is told about.
        unsafe { GetConsoleProcessList(list.as_mut_ptr(), 2) == 1 }
    }
    #[cfg(not(windows))]
    {
        false
    }
}

/// The app's address, starting it in the background when it is not running. An app that runs
/// from another copy of this program, such as an older one unpacked elsewhere, makes way: the
/// app someone starts is the one they see. The Studios of its films stay, so that a render in
/// one of them goes on.
async fn open_app(home: &std::path::Path, port: u16, open: bool) -> Result<Value> {
    let app = live::Server::app(home);
    let mut replaced = None;
    if let Some((url, ping)) = app.answer().await {
        let theirs = ping["exe"].as_str().map(PathBuf::from);
        let ours = superint_video::app::own_exe();
        // A Mac app replaced in Applications has the old one's path but not its version.
        if theirs.is_some()
            && same_program(theirs.as_deref(), ours.as_deref())
            && ping["version"] == env!("CARGO_PKG_VERSION")
        {
            if open {
                live::open_browser(&url);
            }
            return Ok(json!({"url": url, "home": home, "alreadyRunning": true}));
        }
        app.stop().await;
        replaced = Some(json!({"version": ping["version"], "exe": ping["exe"]}));
    }
    let port = port.to_string();
    let url = app
        .launch(&["app".as_ref(), "--port".as_ref(), port.as_ref()], open)
        .await
        .context("The app did not start")?;
    Ok(json!({"url": url, "home": home, "alreadyRunning": false, "replaced": replaced}))
}

/// Two paths name the same program; on Windows without regard to case.
fn same_program(a: Option<&Path>, b: Option<&Path>) -> bool {
    let plain = |path: &Path| {
        let text = path.display().to_string();
        if cfg!(windows) {
            text.replace('/', "\\").to_lowercase()
        } else {
            text
        }
    };
    matches!((a, b), (Some(a), Some(b)) if plain(a) == plain(b))
}

/// Shows the recording view and, with `wait`, stays until every paragraph has an accepted
/// recording or the time is up. Progress goes to stderr, the state at the end is returned.
async fn own_voice(
    root: &Path,
    mut status: Value,
    wait: bool,
    timeout: u64,
    no_studio: bool,
) -> Result<Value> {
    // While this value lives, an open Studio brings the recording view to the front.
    let _asking = live::Running::asking(root, "Waiting for your voice", "recording");
    let studio = match no_studio {
        true => None,
        false => live::ensure_studio(root)
            .await
            .map(|url| format!("{url}/#record")),
    };
    if let Some(url) = &studio {
        eprintln!("voice: the user records in Studio: {url}");
    }
    let started = std::time::Instant::now();
    let mut said = None;
    while wait && status["complete"] != true {
        if said != Some(status["recorded"].clone()) {
            eprintln!(
                "voice: {} of {} paragraphs recorded",
                status["recorded"], status["total"]
            );
            said = Some(status["recorded"].clone());
        }
        if started.elapsed().as_secs() >= timeout {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_secs(1)).await;
        status = voice::own::status_with(root, Some(status["timing"] == "measured"))?;
    }
    status["studio"] = json!(studio);
    status["next"] = json!(if status["complete"] == true {
        "Every paragraph is recorded: run `superint-video voice assemble <dir>`."
    } else if wait {
        "Not every paragraph is recorded yet. Run the same command again to keep waiting; do not go on without the voice."
    } else {
        "Ask the user to record in Studio, then run `superint-video voice own <dir> --wait`."
    });
    Ok(status)
}

fn user_home() -> Result<PathBuf> {
    home::dir().context("No user folder on this computer; set SUPERINT_HOME")
}

fn settings_report(home: &std::path::Path) -> Result<Value> {
    let settings = Settings::load(home)?;
    Ok(json!({
        "filmsFolder": home::films_dir(&settings),
        "settings": settings,
        "file": home.join("settings.json"),
        "keys": home::setting_keys(),
        "note": "`preset` is the style `new` takes when none is given; `filmsFolder` is where `new` puts a film when no folder is given (projectsDir, else Superint Video in the user's Videos folder); `polishRounds` (1 to 3) is how many rounds of polish, each by fresh eyes, a film gets before its render unless its brief.md sets polishRounds; `checkForUpdates` lets the app ask GitHub now and then for a newer version. The user changes these in the app (`superint-video app`) or with `settings set <key> <value>`. `allowCapture` is the user's permission for `capture`, pictures of the programs open on this computer: it is given in the app only, under Setup, never from here and never by you. For the models, `superint-video models` says what each job uses and checks a model before `models set`.",
    }))
}

async fn run() -> Result<()> {
    let cli = Cli::parse();
    let Some(command) = cli.command else {
        // Opened like an app, by a double-click: show the app instead of a console of help.
        if started_by_double_click() {
            open_app(&user_home()?, APP_PORT, true).await?;
            return Ok(());
        }
        use clap::CommandFactory;
        Cli::command().print_help()?;
        return Ok(());
    };
    let _running = running(&command);
    match command {
        Commands::App {
            port,
            no_open,
            stop,
            detached,
        } => {
            let home = user_home()?;
            if stop {
                let (stopped, studios) = live::stop_all(&home).await;
                print_json(json!({"stopped": stopped, "studios": studios}));
            } else if detached {
                server::app(
                    home,
                    port,
                    server::StudioOptions {
                        open: !no_open,
                        detached: true,
                    },
                )
                .await?;
            } else {
                print_json(open_app(&home, port, !no_open).await?);
            }
        }
        Commands::Update {
            install,
            finish,
            setup,
            sha256,
            to,
            app_dir,
        } => {
            use superint_video::update;
            let home = user_home()?;
            if finish {
                let job = update::install::Finish {
                    setup: setup.context("--setup is missing")?,
                    sha256: sha256.context("--sha256 is missing")?,
                    to: to.context("--to is missing")?,
                    app_dir: app_dir.context("--app-dir is missing")?,
                };
                print_json(update::install::finish(&home, job).await?);
            } else if install {
                let ready = update::install::prepare(&home).await?;
                eprintln!("update: downloading version {}", ready.version());
                let mut said = 0;
                let value = update::install::run(&home, ready, |step| {
                    let update::install::Step::Downloading { received, total } = step else {
                        return;
                    };
                    let percent = (received * 100).checked_div(total).unwrap_or(0);
                    if percent >= said + 10 || received == total {
                        said = percent;
                        eprintln!("update: {percent} %");
                    }
                })
                .await?;
                print_json(value);
            } else {
                let checked = update::check(&home, true).await;
                let mut report = update::report(&home);
                if let Err(error) = checked {
                    report["error"] = json!(format!("{error:#}"));
                }
                print_json(report);
            }
        }
        Commands::Settings { command } => {
            let home = user_home()?;
            if let Some(SettingsCommand::Set { key, value }) = command {
                let mut settings = Settings::load(&home)?;
                settings.set(&key, &value)?;
                settings.save(&home)?;
            }
            print_json(settings_report(&home)?);
        }
        Commands::Models { command } => {
            let start = std::env::current_dir()?;
            print_json(match command {
                None => superint_video::models::report(&start)?,
                Some(ModelsCommand::Check {
                    model,
                    job,
                    offline,
                }) => superint_video::models::check(&start, &model, &job, !offline).await?,
                Some(ModelsCommand::Set { job, model, force }) => {
                    superint_video::models::set(&start, &user_home()?, &job, &model, force).await?
                }
            });
        }
        Commands::Init { directory } => {
            if directory.exists() && std::fs::read_dir(&directory)?.next().is_some() {
                bail!("Project directory is not empty");
            }
            std::fs::create_dir_all(&directory)?;
            STARTER.extract(&directory)?;
            std::fs::create_dir_all(directory.join("assets"))?;
            std::fs::create_dir_all(directory.join("renders"))?;
            std::fs::write(directory.join(".gitignore"), ".superint/\nrenders/\n")?;
            print_json(json!({
                "project": display_path(&directory)?,
                "manifest": "video.json",
                "next": format!("superint-video studio \"{}\"", directory.display()),
            }));
        }
        Commands::Duplicate {
            film,
            topic,
            name,
            to,
            no_studio,
        } => {
            let source = ProjectStore::open(&film)?;
            let name = name
                .or(topic)
                .and_then(|text| home::film_name(&text))
                .unwrap_or_else(|| format!("{} (copy)", source.manifest.name));
            let directory = match to {
                Some(directory) => directory,
                None => {
                    let folder = home::films_dir(&Settings::current())
                        .context("No films folder on this computer: give a folder with --to")?;
                    home::new_film_dir(&folder, &name)
                }
            };
            let root = home::duplicate(&source.root, &directory, &name)?;
            if let Some(home) = home::dir() {
                home::remember(&home, &root, &name, true);
            }
            let mut copied = json!({
                "project": root,
                "from": display_path(&source.root)?,
                "name": name,
                "next": "Rewrite brief.md for the new film (topic, message, audience, length), then change only what it needs. Renders, report, status and reviews stayed behind: polish and render run fresh.",
            });
            if !no_studio {
                copied["studio"] = json!(live::ensure_studio(&root).await);
            }
            print_json(copied);
        }
        Commands::New {
            directory,
            preset,
            workflow,
            references,
            topic,
            message,
            seconds,
            format,
            language,
            audience,
            must,
            avoid,
            script,
            stop,
            no_studio,
            polish_rounds,
        } => {
            // The style comes from the request, else the user's default; what else the request
            // leaves open comes from the preset.
            let settings = Settings::current();
            let mut from_settings = Vec::new();
            let Some(preset) = preset.or_else(|| {
                settings
                    .preset
                    .clone()
                    .inspect(|_| from_settings.push("preset"))
            }) else {
                let names = preset::list()?
                    .into_iter()
                    .map(|p| p.name)
                    .collect::<Vec<_>>()
                    .join(", ");
                bail!(
                    "Choose a style preset with --preset: the one that suits the topic best, or ask the user when the look is unclear. A default style can be set in the app (`superint-video app`). Available: {names}"
                );
            };
            let preset = Preset::resolve(&preset)?;
            // Without a folder the film goes to the user's films folder: the one they chose,
            // else `Superint Video` in their Videos folder.
            let directory = match directory {
                Some(directory) => directory,
                None => {
                    let folder = home::films_dir(&settings)
                        .context("No films folder on this computer: give a folder for the film")?;
                    let topic = topic
                        .as_deref()
                        .context("Without a folder the film is named after --topic")?;
                    if settings.projects_dir.is_some() {
                        from_settings.push("projectsDir");
                    }
                    std::fs::create_dir_all(&folder).with_context(|| {
                        format!("Creating the films folder {}", folder.display())
                    })?;
                    home::new_film_dir(&folder, topic)
                }
            };
            let script = script
                .map(|path| {
                    std::fs::read_to_string(&path)
                        .with_context(|| format!("Reading script {}", path.display()))
                })
                .transpose()?;
            let mut created = preset::create_project(
                &preset,
                &directory,
                &Brief {
                    workflow: workflow.as_deref(),
                    topic: topic.as_deref(),
                    message: message.as_deref(),
                    seconds,
                    format: format.as_deref(),
                    language: language.as_deref(),
                    audience: audience.as_deref(),
                    must: must.as_deref(),
                    avoid: avoid.as_deref(),
                    stops: stop,
                    script,
                    references,
                    polish_rounds,
                },
            )?;
            created["fromSettings"] = json!(from_settings);
            let root = ProjectStore::open(&directory)?.root;
            let (rounds, from) = polish::rounds(&root)?;
            created["polish"] = json!({"rounds": rounds, "from": from});
            if let Some(home) = home::dir() {
                let name = home::film_name(topic.as_deref().unwrap_or_default())
                    .unwrap_or_else(|| "Untitled".into());
                home::remember(&home, &root, &name, true);
            }
            // The user watches from the first minute: Studio opens right away, or the app's
            // start page goes to the new film by itself when it is open in front of them.
            if !no_studio {
                created["studio"] = json!(live::ensure_studio(&root).await);
            }
            print_json(created);
        }
        Commands::Preset { command } => match command {
            PresetCommand::List { json: machine } => {
                let presets = preset::list()?;
                if machine {
                    print_json(serde_json::to_value(presets)?);
                } else {
                    for p in presets {
                        println!(
                            "{}  {}  [{}]  {}",
                            p.name,
                            p.title,
                            p.formats.join(", "),
                            p.description
                        );
                    }
                }
            }
            PresetCommand::Show { name } => {
                let preset = Preset::resolve(&name)?;
                print_json(json!({
                    "config": preset.config,
                    "source": preset.source,
                    "location": preset.location,
                    "references": preset.references(),
                    "files": preset.files.keys().collect::<Vec<_>>(),
                }));
            }
            PresetCommand::New {
                name,
                from,
                references,
            } => {
                print_json(
                    json!({"preset": name, "path": preset::fork(&from, &name, &references)?}),
                );
            }
            PresetCommand::Reference { name, files } => {
                let written = preset::add_references(&name, &files)?;
                print_json(json!({"preset": name, "added": written}));
            }
            PresetCommand::Export { name, output } => {
                let file = preset::export_to(&name, &output)?;
                print_json(json!({"preset": name, "file": file}));
            }
            PresetCommand::Import { file } => {
                let bytes =
                    std::fs::read(&file).with_context(|| format!("Reading {}", file.display()))?;
                print_json(serde_json::to_value(preset::import(&bytes)?)?);
            }
            PresetCommand::Create {
                name,
                references,
                describe,
                language,
                model,
            } => {
                let mut wish = style::Wish {
                    name,
                    describe: describe.unwrap_or_default(),
                    references: Vec::new(),
                    language,
                };
                for path in references {
                    wish.references.push(style::Reference {
                        name: path
                            .file_name()
                            .map(|name| name.to_string_lossy().to_string())
                            .unwrap_or_default(),
                        bytes: std::fs::read(&path)
                            .with_context(|| format!("Reading reference {}", path.display()))?,
                    });
                }
                let (generators, model, styles) = style_maker(model)?;
                let made =
                    style::from_references(&generators, model.as_deref(), wish, &styles).await?;
                print_json(made_style(made)?);
            }
            PresetCommand::FromFilm {
                film,
                name,
                describe,
                model,
            } => {
                let root = ProjectStore::open(&film)?.root;
                let (generators, model, styles) = style_maker(model)?;
                let made = style::from_film(
                    &generators,
                    model.as_deref(),
                    &root,
                    name.as_deref(),
                    describe.as_deref().unwrap_or_default(),
                    &styles,
                )
                .await?;
                print_json(made_style(made)?);
            }
        },
        Commands::Studio {
            project,
            port,
            no_open,
            stop,
            background,
            detached,
        } => {
            let root = ProjectStore::open(&project)?.root;
            let studio = live::Server::studio(&root);
            if stop {
                print_json(json!({"stopped": studio.stop().await}));
            } else {
                let running = studio.running().await;
                // A background child is already covered by its parent's start lock.
                let start_lock = if !detached && running.is_none() {
                    Some(live::starting(&root).await?)
                } else {
                    None
                };
                let running = if start_lock.is_some() {
                    studio.running().await
                } else {
                    running
                };
                if let Some(url) = running {
                    if !detached && !no_open && studio.claim_view().await == Some(false) {
                        live::open_browser(&url);
                    }
                    print_json(json!({"url": url, "project": root, "alreadyRunning": true}));
                } else if background {
                    let port = port.to_string();
                    let url = studio
                        .launch(
                            &[
                                "studio".as_ref(),
                                root.as_os_str(),
                                "--port".as_ref(),
                                port.as_ref(),
                            ],
                            !no_open,
                        )
                        .await
                        .context("Studio did not start in the background")?;
                    print_json(json!({"url": url, "project": root, "background": true}));
                } else {
                    server::studio(
                        root,
                        port,
                        server::StudioOptions {
                            open: !no_open,
                            detached,
                        },
                        start_lock,
                    )
                    .await?;
                }
            }
        }
        Commands::Edit {
            project,
            operations,
            clip,
            props,
            sets,
            dry_run,
        } => {
            let request = superint_video::edit::Request {
                operations: operations.as_deref(),
                clip: clip.as_deref(),
                props: &props,
                sets: &sets,
                dry_run,
            };
            print_json(superint_video::edit::run(&project, &request).await?);
        }
        Commands::Fonts {
            project,
            family,
            reset,
        } => print_json(superint_video::fonts::run(&project, family.as_deref(), reset).await?),
        Commands::Inspect {
            project,
            json: machine,
        } => {
            let store = ProjectStore::open(project)?;
            let result = json!({
                "manifest": store.manifest, "revision": store.revision, "projectPath": store.root,
            });
            if machine {
                print_json(result);
            } else {
                println!(
                    "{} · {} × {} · {}/{} fps · {} frames",
                    store.manifest.name,
                    store.manifest.width,
                    store.manifest.height,
                    store.manifest.fps.num,
                    store.manifest.fps.den,
                    store.manifest.duration_frames
                );
                for clip in &store.manifest.clips {
                    println!(
                        "{}  {}–{}  {}",
                        clip.id,
                        clip.start_frame,
                        clip.start_frame + clip.duration_frames,
                        clip.src
                    );
                }
            }
        }
        Commands::Check {
            project,
            json: machine,
        } => {
            let mut store = ProjectStore::open(project)?;
            let result = renderer::check(store.settled_snapshot()?).await?;
            if machine {
                print_json(result.clone());
            } else {
                println!(
                    "{} · {} frames checked",
                    if result["ok"] == true {
                        "Passed"
                    } else {
                        "Failed"
                    },
                    result["sampledFrames"]
                );
                for issue in result["diagnostics"]
                    .as_array()
                    .context("Missing diagnostics")?
                {
                    println!("{}: {}", issue["code"], issue["message"]);
                }
            }
            if result["ok"] != true {
                std::process::exit(2);
            }
        }
        Commands::Snapshot {
            project,
            frames,
            output,
        } => {
            let mut store = ProjectStore::open(project)?;
            let output = relative_output(&store.root, output);
            print_json(renderer::snapshots(store.settled_snapshot()?, &frames, &output).await?);
        }
        Commands::Review {
            project,
            every,
            offset,
            frames,
            strip,
            camera,
            crop,
            no_motion,
            output,
        } => {
            let mut store = ProjectStore::open(project)?;
            let output = output.map_or_else(
                || review::next_output(&store.root),
                |path| relative_output(&store.root, path),
            );
            let camera = camera
                .map(|v| {
                    <[f64; 3]>::try_from(v).map_err(|_| anyhow::anyhow!("--camera takes x,y,zoom"))
                })
                .transpose()?;
            let crop = crop
                .map(|v| {
                    <[u32; 4]>::try_from(v)
                        .map_err(|_| anyhow::anyhow!("--crop takes x,y,width,height"))
                })
                .transpose()?;
            let every = every.or((frames.is_empty() && strip.is_empty()).then_some(3.0));
            let options = review::Options {
                every,
                offset,
                frames,
                strips: strip,
                camera,
                crop,
                motion: every.is_some() && !no_motion,
            };
            print_json(review::review(store.settled_snapshot()?, &options, &output).await?);
        }
        Commands::Polish {
            project,
            every,
            accept,
        } => {
            let mut store = ProjectStore::open(project)?;
            let picture = project::picture_revision(&store.root)?;
            let (rounds, from) = polish::rounds(&store.root)?;
            let mut result = if accept {
                polish::accept(&store.root, &picture, rounds)?
            } else {
                let next = polish::next(&store.root, rounds, &picture);
                polish::polish(store.settled_snapshot()?, &picture, every, &next).await?
            };
            result["roundsFrom"] = json!(from);
            print_json(result);
        }
        Commands::Render {
            project,
            output,
            quality,
            codec,
            overwrite,
            audio,
            workers,
            no_studio,
            unpolished,
        } => {
            let mut store = ProjectStore::open(project)?;
            // A film made from a brief is polished before its final render, in as many rounds as
            // it gets; a bare project is not held up.
            let briefed = store.root.join("brief.md").is_file();
            let rounds = if briefed {
                polish::rounds(&store.root)?.0
            } else {
                polish::DEFAULT_ROUNDS
            };
            let polished = polish::state(&store.root, rounds)?;
            if quality == "final" && !unpolished && polished["state"] != "accepted" && briefed {
                let skip = "For a test render pass --quality draft; to render at final quality anyway pass --unpolished.";
                if polished["state"] == "next-round" {
                    let done = polished["round"].as_u64().unwrap_or(1);
                    bail!(
                        "Round {done} of {rounds} polish rounds is accepted; round {} needs fresh eyes. Start a new polisher, cold, with the brief in references/polish.md of the superint-video skill: its `superint-video polish <dir>` starts that round at the first still, and it ends with `polish --accept`. {skip}",
                        done + 1
                    );
                }
                bail!(
                    "No polish pass is accepted for this picture ({}). Run `superint-video polish <dir>`: it shows one still at a time. Fix what is wrong in each, write its row, run it again for the next, then `polish --accept`. {skip}",
                    polished["state"].as_str().unwrap_or("missing")
                );
            }
            let output = relative_output(&store.root, output);
            let audio = audio.map(|path| relative_output(&store.root, path));
            if output.extension().and_then(|s| s.to_str()) != Some("mp4") {
                bail!("Output must have .mp4 extension");
            }
            let cancel = CancellationToken::new();
            let signal = cancel.clone();
            tokio::spawn(async move {
                let _ = tokio::signal::ctrl_c().await;
                signal.cancel();
            });
            let snapshot = store.settled_snapshot()?;
            let reporter = live::LiveRender::start(
                &store.root,
                &output,
                snapshot.manifest.duration_frames,
                snapshot.manifest.fps.num as f64 / snapshot.manifest.fps.den as f64,
            );
            if !no_studio && !live::studio_disabled() {
                let root = store.root.clone();
                tokio::spawn(async move {
                    if let Some(url) = live::ensure_studio(&root).await {
                        eprintln!("Watch it in Studio: {url}");
                    }
                });
            }
            let progress = reporter.clone();
            let callback: renderer::ProgressFn = Arc::new(move |stage, done, total| {
                progress.progress(stage, done, total);
                if done == 0 || done == total || done % 30 == 0 {
                    eprintln!("{}", progress.line(stage, done, total));
                }
            });
            let watcher = reporter.clone();
            let watch: renderer::FrameFn = Arc::new(move |frame, png| watcher.frame(frame, png));
            let finished = cancel.clone();
            let result = renderer::render_watched(
                snapshot,
                output,
                &quality,
                &codec,
                overwrite,
                audio,
                workers.map(usize::from),
                cancel,
                callback,
                Some(watch),
            )
            .await;
            reporter.finish(&result, finished.is_cancelled());
            let mut result = result?;
            result["polish"] = polished;
            print_json(result);
        }
        Commands::Voice { command } => match command {
            VoiceCommand::Check { project, script } => {
                let result = voice::check_project(&project, script.as_deref())?;
                print_json(result.clone());
                if result["ok"] != true {
                    std::process::exit(2);
                }
            }
            VoiceCommand::Takes {
                project,
                takes,
                paragraphs,
                dry_run,
            } => print_json(
                voice::takes(
                    &project,
                    &TakesOptions {
                        takes,
                        paragraphs,
                        dry_run,
                    },
                )
                .await?,
            ),
            VoiceCommand::Own {
                project,
                wait,
                timeout,
                file,
                paragraph,
                no_studio,
            } => {
                let root = ProjectStore::open(&project)?.root;
                let status = voice::own::status(&root)?;
                if status["source"] != "own" {
                    bail!(
                        "voice.md is written for an AI voice. For the user's own voice add `source: own` to its front matter, run `voice check`, then this again"
                    );
                }
                let result = match file {
                    Some(file) => {
                        let bytes = std::fs::read(&file)
                            .with_context(|| format!("Reading {}", file.display()))?;
                        match paragraph {
                            Some(number) => voice::own::record(&root, number, &bytes, true).await?,
                            None => voice::own::whole(&root, &bytes).await?,
                        }
                        voice::own::status(&root)?
                    }
                    None => own_voice(&root, status, wait, timeout, no_studio).await?,
                };
                let complete = result["complete"] == true;
                print_json(result);
                if wait && !complete {
                    std::process::exit(3);
                }
            }
            VoiceCommand::Assemble {
                project,
                pick,
                no_verify,
            } => print_json(voice::assemble(&project, &pick, !no_verify).await?),
        },
        Commands::Transcribe {
            audio,
            model,
            language,
            terms,
            reference,
            output,
        } => print_json(
            voice::transcribe_file(&TranscribeOptions {
                audio: &audio,
                model: model.as_deref(),
                language: language.as_deref(),
                terms,
                reference: reference.as_deref(),
                output: output.as_deref(),
            })
            .await?,
        ),
        Commands::Music {
            project,
            variants,
            dry_run,
        } => print_json(music::generate(&project, variants, dry_run).await?),
        Commands::Sfx { command } => match command {
            SfxCommand::List { category } => print_json(earshot::list(category.as_deref()).await?),
            SfxCommand::Kit { project } => {
                let result = sfx::kit(&project).await?;
                print_json(result.clone());
                if result["ok"] != true {
                    std::process::exit(2);
                }
            }
            SfxCommand::Place { project } => print_json(sfx::place(&project).await?),
        },
        Commands::Listen {
            local: true,
            file,
            project,
            start,
            end,
            ..
        } => print_json(superint_video::audio::listening_clip(&project, &file, start, end).await?),
        Commands::Listen {
            local: false,
            file,
            project,
            question,
            video,
            start,
            end,
        } => print_json(
            earshot::listen(
                &project,
                earshot::Listen {
                    file: &file,
                    question: question.as_deref(),
                    video: video.as_deref(),
                    start,
                    end,
                },
            )
            .await?,
        ),
        Commands::Mix { project } => print_json(mix::mix(&project).await?),
        Commands::Doctor {
            json: machine,
            online,
        } => {
            let dependencies = app::dependencies().await;
            let (mut generators, reachable) =
                providers::doctor(&std::env::current_dir()?, online).await?;
            // What a film can use here. An agent reads this instead of guessing from the keys.
            let mut capabilities = generators["capabilities"].take();
            capabilities["ownVoice"] = json!(true);
            let installed = |name: &str| {
                dependencies
                    .iter()
                    .any(|d| d["name"] == name && d["ok"] == true)
            };
            capabilities["soundEffects"] = json!(installed("earshot"));
            let gemini = generators["keys"].as_array().is_some_and(|keys| {
                keys.iter()
                    .any(|key| key["name"] == superint_video::env::GEMINI && key["present"] == true)
            });
            capabilities["audioReview"] = json!({
                "localClip": installed("ffmpeg"),
                "earshotGemini": installed("earshot") && gemini,
                "agentInput": "Check the current session for an audio attachment tool. Use listen --local to prepare a WAV without uploading. Plain listen sends audio to Google."
            });
            // Pictures of other programs need the computer to be able to and the user to allow.
            let can_capture = capture::available().await;
            capabilities["capture"] = json!(can_capture && capture::allowed());
            capabilities["narration"] = json!(if capabilities["aiVoice"] == true {
                "ai"
            } else {
                "own"
            });
            capabilities["note"] = json!(
                "No capability here is needed for a film; never wait for a key. `narration` is the route a film takes unless its prompt names one: `ai` (TTS takes), `own` (the user records: `source: own` in voice.md, then `voice own --wait`), or none at all. Without `music` a film has no music; without `transcription` the word times of an own voice are estimated. `capture` says whether `capture window` can take pictures of the programs open on this computer: that needs Windows, a current FFmpeg and the user's permission (`settings.allowCapture`), which only the user gives, under Setup in the app."
            );
            // Earshot is needed for sfx only, so it does not fail the doctor.
            let ok = dependencies
                .iter()
                .all(|d| d["ok"] == true || d["optional"] == true)
                && reachable;
            let result = json!({
                "ok": ok,
                "version": env!("CARGO_PKG_VERSION"),
                "capabilities": capabilities,
                "dependencies": dependencies,
                "generators": generators,
                "home": home::dir(),
                "settings": Settings::current(),
                "configuration": [
                    "SUPERINT_CHROME", "SUPERINT_FFMPEG", "SUPERINT_FFPROBE", "SUPERINT_EARSHOT",
                    "SUPERINT_ENV", "SUPERINT_HOME", "SUPERINT_FILMS", "SUPERINT_PRESETS",
                    "SUPERINT_DOWNLOADS",
                ],
            });
            if machine {
                print_json(result);
            } else {
                for dependency in dependencies {
                    println!(
                        "{}: {}",
                        dependency["name"],
                        dependency
                            .get("version")
                            .or(dependency.get("path"))
                            .or(dependency.get("error"))
                            .unwrap()
                    );
                }
                for (name, label) in [
                    ("aiVoice", "AI voice"),
                    ("transcription", "Measured word times"),
                    ("music", "Generated music"),
                    ("dictation", "Dictation"),
                    ("ownVoice", "Your own voice"),
                    ("soundEffects", "Sound effects"),
                    ("capture", "Pictures of other programs"),
                ] {
                    println!(
                        "{label}: {}",
                        if result["capabilities"][name] == true {
                            "yes"
                        } else if name == "soundEffects" {
                            "no (needs Earshot)"
                        } else if name == "capture" && can_capture {
                            "no (off until you allow it under Setup in the app)"
                        } else if name == "capture" {
                            "no (needs Windows and a current FFmpeg)"
                        } else {
                            "no (needs an API key)"
                        }
                    );
                }
                for key in result["generators"]["keys"]
                    .as_array()
                    .into_iter()
                    .flatten()
                {
                    println!(
                        "{}: {}",
                        key["name"],
                        if key["present"] == true {
                            "present"
                        } else {
                            "missing"
                        }
                    );
                }
            }
            if !ok {
                std::process::exit(2);
            }
        }
        Commands::Rebuild { command } => match command {
            RebuildCommand::Open {
                video,
                name,
                to,
                no_studio,
            } => {
                let (root, mut opened) = rebuild::open(rebuild::Open {
                    video: &video,
                    name: name.as_deref(),
                    to,
                })
                .await?;
                if !no_studio {
                    opened["studio"] = json!(live::ensure_studio(&root).await);
                }
                print_json(opened);
            }
            RebuildCommand::Look {
                project,
                range,
                region,
                max,
                events,
                ink,
                colours,
            } => {
                let root = ProjectStore::open(&project)?.root;
                let look = rebuild::Look {
                    range,
                    region,
                    max,
                    events,
                    colours,
                    ink,
                };
                print_json(rebuild::look(&root, look).await?);
            }
            RebuildCommand::Lift {
                project,
                range,
                region,
                id,
                still,
                clean,
                add,
                track,
            } => {
                let root = ProjectStore::open(&project)?.root;
                let lift = rebuild::LiftOptions {
                    region,
                    range,
                    id,
                    still,
                    clean,
                    add,
                    track,
                };
                print_json(rebuild::lift(&root, lift).await?);
            }
            RebuildCommand::Compare {
                project,
                at,
                render,
                region,
                range,
                side_by_side,
            } => {
                let root = ProjectStore::open(&project)?.root;
                let compare = rebuild::CompareOptions {
                    at,
                    render,
                    region,
                    range,
                    side_by_side,
                };
                print_json(rebuild::compare(&root, compare).await?);
            }
        },
        Commands::Capture { command } => {
            let taken = async {
                match command {
                    CaptureCommand::List => capture::list().await,
                    CaptureCommand::Window {
                        name,
                        id,
                        no_title_bar,
                        on_screen,
                        shot,
                    } => {
                        let target = capture::WindowShot {
                            name: name.as_deref(),
                            id,
                            no_title_bar,
                            on_screen,
                        };
                        capture::window(target, &shot.into()).await
                    }
                    CaptureCommand::Screen { number, shot } => {
                        capture::screen(number, &shot.into()).await
                    }
                }
            };
            // Ctrl+C gives the capture up from the inside, so that it puts back what it
            // changed: a window it showed is minimized again and no half file stays.
            tokio::select! {
                result = taken => print_json(result?),
                _ = tokio::signal::ctrl_c() => bail!("cancelled"),
            }
        }
        Commands::Schema => print_json(Manifest::schema()),
        Commands::CaptureDaemon => superint_video::daemon::serve().await?,
    }
    Ok(())
}
fn relative_output(root: &Path, output: PathBuf) -> PathBuf {
    if output.is_absolute() {
        output
    } else {
        root.join(output)
    }
}
fn print_json(value: Value) {
    println!("{}", serde_json::to_string_pretty(&value).unwrap());
}
