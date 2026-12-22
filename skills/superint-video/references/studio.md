# Studio and progress

Studio shows the production live: the brief, the preset and skills in use, the references, your current step, the working documents, the latest changes, and the preview, which reloads whenever a scene or `video.json` changes.

- `new` starts Studio in the background, opens it in the browser and prints its address as `studio`. Name that URL in your reply so the user can watch from the first minute. Reuse the printed address. If you need the address again, run `superint-video studio <dir> --background --no-open`. Without `--no-open`, Studio opens a window only when the project has no viewer. `--stop` ends it. Without `--background`, a new server runs in the foreground. It ends by itself after two hours without a viewer or a render. Started again it takes the address it had, so a window the user still has open connects again by itself. Pass `--no-studio` to `new` or `render` only if the user asks.
- The app is the user's window on everything: `superint-video app` opens its start page (setup, a prompt builder, every film on this computer, the defaults) in a window of its own and returns at once. While that page is open it goes to a new film by itself, so `new` opens no second window. In a film's Studio the logo leads back to it.
- Studio's Progress panel shows the polish walk live: the still being looked at, how many are done, and every row with its picture, finding and fix. Write each row when its still is done, not at the end, so the user sees the film get better.
- `render` shows itself there, whoever started it: the picture fills with the frame being rendered, with percent, frames per second, time left and a film strip of what is done, and the finished film plays in the same place. Never leave the user guessing whether a render is still running: name the URL again when you start one.
- Long commands (`check`, `snapshot`, `review`, `polish`, `voice takes`, `music`, `mix`, `listen` and so on) appear under "Running now", and the newest contact sheet under "Looked at last", without you doing anything.
- Keep `process/status.json` current at every step change and whenever you start something that takes a while:

  ```json
  {"step": "Beats", "note": "Timing the hook to the word timestamps", "steps": [
    {"name": "Research", "state": "done"}, {"name": "Beats", "state": "active"}, {"name": "Build"}]}
  ```

  `steps` are the workflow's steps in order (`state`: `done`, `active`, or omitted for not yet); `note` is one plain sentence about what you are doing right now. Write step names and the note in the language the user writes to you in, even when the film speaks another: the start page and Studio show them to the user as they are.
- Put scenes on the timeline early, even rough, so the user sees the film grow instead of a blank preview until the end.
