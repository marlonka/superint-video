//! No picture of another program is taken until the user has allowed it, and the command line
//! cannot give that permission. Allowed, a program's window comes out as it looks: in its own
//! colours, also when it was minimized, on the screen with nothing lost, and as a clip of the
//! length asked for although it stands still. What a capture touches on the way is put back, and
//! nothing is written over.
#![cfg(windows)]
use anyhow::{Context, Result, ensure};
use serde_json::Value;
use std::{path::Path, time::Duration};
use superint_video::process;

/// A plain window, a third red, a third green, a third blue, that stays until its process ends.
/// It keeps itself in front of other windows, so a picture of its part of the screen shows it.
const WINDOW: &str = r#"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$form = New-Object System.Windows.Forms.Form
$form.Text = $env:SUPERINT_TEST_TITLE
$form.StartPosition = 'Manual'
$form.Location = New-Object System.Drawing.Point(80, 80)
$form.ClientSize = New-Object System.Drawing.Size(900, 560)
$form.BackColor = [System.Drawing.Color]::FromArgb(32, 64, 128)
$form.TopMost = $true
$red = New-Object System.Windows.Forms.Panel
$red.BackColor = [System.Drawing.Color]::FromArgb(220, 30, 30)
$red.SetBounds(0, 0, 300, 560)
$green = New-Object System.Windows.Forms.Panel
$green.BackColor = [System.Drawing.Color]::FromArgb(30, 200, 60)
$green.SetBounds(300, 0, 300, 560)
$form.Controls.AddRange(@($red, $green))
[System.Windows.Forms.Application]::Run($form)
"#;

/// Puts the window into the state `SUPERINT_TEST_SHOW` names: 3 maximized, 6 minimized.
const SHOW: &str = r#"
Add-Type -Namespace Superint -Name Win -MemberDefinition @'
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowW(string cls, string title);
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int command);
'@
$window = [Superint.Win]::FindWindowW([NullString]::Value, $env:SUPERINT_TEST_TITLE)
if ($window -eq [IntPtr]::Zero) { exit 2 }
[void][Superint.Win]::ShowWindow($window, [int]$env:SUPERINT_TEST_SHOW)
"#;

const RED: [u8; 3] = [220, 30, 30];
const GREEN: [u8; 3] = [30, 200, 60];
const BLUE: [u8; 3] = [32, 64, 128];

fn powershell(script: &str, title: &str) -> tokio::process::Command {
    let mut shell = process::command("powershell");
    shell
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .env("SUPERINT_TEST_TITLE", title);
    shell
}

async fn show(title: &str, state: &str) -> Result<()> {
    let shown = powershell(SHOW, title)
        .env("SUPERINT_TEST_SHOW", state)
        .status()
        .await?;
    ensure!(
        shown.success(),
        "the window could not be put in state {state}"
    );
    Ok(())
}

/// The program with a user folder of its own: the test neither reads nor changes the settings of
/// whoever runs it, and it says itself whether pictures of other programs are allowed.
struct Tool {
    home: tempfile::TempDir,
}

impl Tool {
    fn new() -> Result<Self> {
        let home = tempfile::Builder::new()
            .prefix("superint-capture-home-")
            .tempdir()?;
        Ok(Self { home })
    }

    /// What the switch under Setup in the app saves when the user ticks it.
    fn allow(&self) -> Result<()> {
        let settings = self.home.path().join("settings.json");
        Ok(std::fs::write(settings, r#"{"allowCapture": true}"#)?)
    }

    async fn run(&self, arguments: &[&str]) -> Result<std::process::Output> {
        Ok(process::command(env!("CARGO_BIN_EXE_superint-video"))
            .args(arguments)
            .env("SUPERINT_HOME", self.home.path())
            .output()
            .await?)
    }

    /// What `capture` with these arguments reports.
    async fn capture(&self, arguments: &[&str]) -> Result<Value> {
        let ran = self.run(&[&["capture"], arguments].concat()).await?;
        ensure!(
            ran.status.success(),
            "capture {arguments:?} failed: {}",
            String::from_utf8_lossy(&ran.stderr)
        );
        Ok(serde_json::from_slice(&ran.stdout)?)
    }

    /// What a capture that must fail says.
    async fn refused(&self, arguments: &[&str]) -> Result<String> {
        let ran = self.run(&[&["capture"], arguments].concat()).await?;
        ensure!(!ran.status.success(), "capture {arguments:?} went through");
        Ok(String::from_utf8_lossy(&ran.stderr).into_owned())
    }

    /// The window as `capture list` has it, once it is there.
    async fn listed(&self, title: &str) -> Result<Value> {
        for _ in 0..60 {
            let list = self.capture(&["list"]).await?;
            let found = list["windows"]
                .as_array()
                .into_iter()
                .flatten()
                .find(|window| window["title"] == title);
            if let Some(window) = found {
                return Ok(window.clone());
            }
            tokio::time::sleep(Duration::from_millis(250)).await;
        }
        anyhow::bail!("the window never opened")
    }
}

/// The colours in the middle of the three thirds of a picture, each within `levels`.
fn thirds(file: &Path, levels: u8) -> Result<()> {
    let picture = image::open(file)?.to_rgb8();
    for (third, wanted) in [RED, GREEN, BLUE].into_iter().enumerate() {
        let x = picture.width() * (2 * third as u32 + 1) / 6;
        let found = picture.get_pixel(x, picture.height() / 2).0;
        let near = found
            .iter()
            .zip(wanted)
            .all(|(found, wanted)| found.abs_diff(wanted) <= levels);
        ensure!(
            near,
            "third {third} of {} is {found:?}, not {wanted:?}",
            file.display()
        );
    }
    Ok(())
}

/// One frame of a clip as a PNG beside it.
async fn frame(clip: &Path, number: u32) -> Result<std::path::PathBuf> {
    let picture = clip.with_file_name(format!("frame-{number}.png"));
    let took = process::command(process::binary("ffmpeg"))
        .args(["-v", "error", "-i"])
        .arg(clip)
        .args(["-vf", &format!("select=eq(n\\,{number})")])
        .args(["-frames:v", "1", "-update", "1"])
        .arg(&picture)
        .output()
        .await?;
    ensure!(
        took.status.success() && picture.is_file(),
        "frame {number} could not be read: {}",
        String::from_utf8_lossy(&took.stderr)
    );
    Ok(picture)
}

#[tokio::test]
#[ignore = "requires a Windows desktop session"]
async fn a_window_is_captured_once_allowed_as_it_looks_also_minimized_and_standing_still()
-> Result<()> {
    let tool = Tool::new()?;
    let folder = tempfile::Builder::new()
        .prefix("superint-capture-contract-")
        .tempdir()?;
    let at = |name: &str| folder.path().join(name).to_string_lossy().into_owned();
    let title = format!("Superint capture contract {}", std::process::id());
    // Ends with the test: the command kills what it started when it is dropped.
    let _window = powershell(WINDOW, &title).spawn()?;

    // Off until the user allows it: nothing is listed and nothing is taken, the command line
    // cannot give the permission, and no file is left behind.
    for arguments in [
        &["list"][..],
        &["window", &title, "--output", &at("still.png")],
        &["screen", "--output", &at("screen.png")],
    ] {
        let said = tool.refused(arguments).await?;
        ensure!(said.contains("only the user can allow them"), "{said}");
    }
    let given = tool
        .run(&["settings", "set", "allowCapture", "true"])
        .await?;
    ensure!(
        !given.status.success(),
        "the command line gave the permission"
    );
    let said = tool.refused(&["list"]).await?;
    ensure!(said.contains("switched off"), "{said}");
    ensure!(
        std::fs::read_dir(folder.path())?.next().is_none(),
        "a capture that was refused left a file"
    );

    tool.allow()?;
    let opened = tool.listed(&title).await?;
    ensure!(opened["minimized"] == false, "the window opened minimized");
    let id = opened["id"].as_u64().context("the window has no id")?;
    let id = id.to_string();

    // By its title, without the title bar: the three thirds fill the picture.
    let still = at("still.png");
    let taken = tool
        .capture(&["window", &title, "--no-title-bar", "--output", &still])
        .await?;
    ensure!(
        taken["kind"] == "still" && taken["restored"] == false && taken["blank"] == false,
        "{taken}"
    );
    ensure!(
        taken["window"]["id"] == opened["id"],
        "another window was taken: {taken}"
    );
    thirds(Path::new(&still), 6)?;

    // With its title bar the picture is taller.
    let framed = at("framed.png");
    let with_frame = tool
        .capture(&["window", "--id", &id, "--output", &framed])
        .await?;
    ensure!(
        with_frame["height"].as_u64() > taken["height"].as_u64(),
        "no title bar: {with_frame}"
    );

    // Its part of the screen is the same picture: nothing of it is cut off or shifted.
    let on_screen = at("on-screen.png");
    let seen = tool
        .capture(&["window", "--id", &id, "--on-screen", "--output", &on_screen])
        .await?;
    ensure!(
        seen["cut"] == false
            && seen["width"] == with_frame["width"]
            && seen["height"] == with_frame["height"],
        "{seen}"
    );
    thirds(Path::new(&on_screen), 6)?;

    // Minimized: shown for the picture, and minimized again afterwards.
    show(&title, "6").await?;
    let hidden = at("minimized.png");
    let restored = tool
        .capture(&["window", &title, "--no-title-bar", "--output", &hidden])
        .await?;
    ensure!(restored["restored"] == true, "{restored}");
    thirds(Path::new(&hidden), 6)?;
    ensure!(
        tool.listed(&title).await?["minimized"] == true,
        "the window was not minimized again"
    );

    // A clip of a window that does not move has its full length all the same, and every frame
    // of it is the window: the first, the last, and the first one on its sheet.
    let clip = at("clip.mp4");
    let filmed = tool
        .capture(&["window", &title, "--seconds", "1.5", "--output", &clip])
        .await?;
    ensure!(
        filmed["kind"] == "clip" && filmed["frames"] == 45 && filmed["restored"] == true,
        "{filmed}"
    );
    for number in [0, 44] {
        thirds(&frame(Path::new(&clip), number).await?, 16)?;
    }
    let sheet = filmed["sheet"].as_str().context("the clip has no sheet")?;
    ensure!(
        Path::new(sheet) == folder.path().join("clip-sheet.png") && Path::new(sheet).is_file(),
        "the sheet is missing: {filmed}"
    );

    // A window that filled its screen before it was minimized comes back that way, and is
    // minimized again as well.
    show(&title, "3").await?;
    show(&title, "6").await?;
    let large = at("maximized.png");
    let filled = tool
        .capture(&["window", &title, "--output", &large])
        .await?;
    ensure!(
        filled["restored"] == true && filled["width"].as_u64() > with_frame["width"].as_u64(),
        "{filled}"
    );
    ensure!(
        tool.listed(&title).await?["minimized"] == true,
        "the window was not minimized again"
    );

    // Nothing is written over: the picture that is there stays as it is.
    let before = std::fs::read(&still)?;
    let said = tool
        .refused(&["window", &title, "--output", &still])
        .await?;
    ensure!(said.contains("is there already"), "{said}");
    let said = tool
        .refused(&["window", &title, "--seconds", "1", "--output", &at("clip")])
        .await?;
    ensure!(said.contains("is there already"), "{said}");
    ensure!(std::fs::read(&still)? == before, "the picture was changed");

    // A name that fits nothing says so, a frame rate belongs to a clip, and none of them
    // leaves a file behind.
    let said = tool
        .refused(&[
            "window",
            "no such program anywhere",
            "--output",
            &at("none.png"),
        ])
        .await?;
    ensure!(said.contains("No open window fits"), "{said}");
    let said = tool
        .refused(&["window", &title, "--fps", "10", "--output", &at("none.png")])
        .await?;
    ensure!(said.contains("--seconds"), "{said}");

    // The command line can take the permission back, and then nothing is taken again.
    let taken_back = tool
        .run(&["settings", "set", "allowCapture", "false"])
        .await?;
    ensure!(
        taken_back.status.success(),
        "the permission could not be taken back: {}",
        String::from_utf8_lossy(&taken_back.stderr)
    );
    let said = tool
        .refused(&["window", &title, "--output", &at("none.png")])
        .await?;
    ensure!(said.contains("switched off"), "{said}");
    let mut left: Vec<String> = std::fs::read_dir(folder.path())?
        .filter_map(|entry| Some(entry.ok()?.file_name().to_string_lossy().into_owned()))
        .collect();
    left.sort();
    ensure!(
        left == [
            "clip-sheet.png",
            "clip.mp4",
            "frame-0.png",
            "frame-44.png",
            "framed.png",
            "maximized.png",
            "minimized.png",
            "on-screen.png",
            "still.png",
        ],
        "files are left over: {left:?}"
    );
    Ok(())
}
