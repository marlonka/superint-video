# A real product on screen: look at it first

When a film shows a real product's interface (a lesson about a tool, a walkthrough, a launch film for an existing product), build it from the live product, not from memory. What you remember of an interface is a version or two old and always plausible. A first film built that way had a black send button, a grey message bubble, buttons beside a three-line prompt and a notice under the input. On the day it was made the product had a blue button, a blue bubble, the buttons in a row under the text and the notice at the end of the conversation. Nobody could tell from the film alone; anybody could tell with the product open beside it.

**When this applies, without being asked.** The user names a website, a page, an app or a tool and wants a film that explains it or shows how to use it. An address or a product name in the request is the instruction to open it. Start the pass on your own, before concept and script; do not ask whether you should look. The only questions are the ones under [What needs the user's go-ahead](#what-needs-the-users-go-ahead).

A film about a tool gets two looks. The first finds the lesson: which clicks lead a newcomer to a result, and what the product does on the way. The second measures every state the film shows. Together they take about forty minutes.

## What you need

For a product that runs in the browser: the Chrome DevTools MCP server (the app's Setup offers it under Optional). Its tools here: `new_page`, `navigate_page`, `emulate`, `take_snapshot`, `take_screenshot`, `evaluate_script`, `click`, `hover`, `type_text`, `press_key`, `wait_for`, `screencast_start`, `screencast_stop`, `list_pages`, `close_page`.

- **Where it may write.** The server saves files (screenshots, recordings, the output of a script) only inside its workspace roots, usually the folder the agent session was started in. When a path in the film folder is refused, save into a folder of the session that version control ignores, then move the files into the film's `process/live/` with the shell. The same holds for a script it is to read (`sourcePath`): copy it into the session's folder first.
- **The measuring script.** [measure-interface.js](measure-interface.js), beside this file, returns one row per part on screen: position, size, type, colours, radius, border, shadow, padding, state, including what `::before`, `::after` and `::placeholder` paint. Call `evaluate_script` with `sourcePath` set to the script and `filePath` set to `<state>.json`; pass one element's uid in `args` to measure only a menu, a dialog or the input. It reads the page and changes nothing. Do not write a new measuring snippet for each state: one script gives one table format for the whole film.

Without the server, use whatever browser tool the host offers. Without any, ask the user for full-size screenshots of the states listed below and say that sizes and colours are read from pictures. If neither is possible, say so before you build, and name it in `report.md`. Never fill the gap from memory without saying it.

For a program installed on the computer (an editor, an office program, a coding agent's own app): `superint-video capture`, once the user has allowed it. It has its own pass, [A program on the computer](#a-program-on-the-computer) below.

## Opening the product

1. **Apart from the user.** `new_page` with an `isolatedContext`, so no account, history or cookie of the user is touched. A film about the signed-out product stays in that context from start to end.
2. **Set up like the film.** `emulate` with the colour scheme the film uses (the default follows the computer: a dark capture is useless for a white film), the viewport at twice the pixels (so a colour can be sampled from a picture) and an `Accept-Language` header for the film's language; then reload. `emulate` replaces the earlier settings, so pass all three every time.
3. **Choose the window size by trying it.** Layouts change with the width: a side rail folds away, buttons move under the text, a dialog becomes a sheet. Pick the size whose layout the film shows and whose shape suits the frame (a window of 1040 × 640 product pixels fills most of a 16:9 frame at a factor of 2.125). Then keep it: write the viewport into every capture's name or table, because a capture at another height puts everything that hangs on the lower edge somewhere else.
4. **Decline** everything in a consent banner that is not essential, and note what the banner looks like and what declining changes: a first visit shows it, so a lesson about a first visit shows it too.
5. **Stop at a wall.** A bot check, a CAPTCHA or a sign-in the user has not allowed ends that path. Say so and go on with what is reachable; never work around it.

## First look: find the lesson

Do this before research is finished and before the script. Walk the journey the film is to teach as a newcomer would, from the address bar to a result worth having, with a neutral example of the kind the film will use.

- **Write the path down as you go:** each step with the exact name of what is clicked or typed, and what the product answers. This list becomes the lessons, and the names become the words on screen.
- **Note what the product does by itself:** a banner, a hint, a window that asks to sign in after a few messages, a dialog before something is thrown away, a view that scrolls. A newcomer meets all of it, so the film names it. Close such a window with the product's own control and note that control.
- **Note what differs** signed out, on a first visit, with an empty field: the send button's sign with and without text, what is greyed out, what is missing.
- **Try every action the voice will name.** "A click on the arrow sends it, and so does Enter" is two actions; do both. A control's label is no proof of what it does.
- **Take the example's real result.** If the film shows an answer, a document or a search, run the film's own example and keep what the product returned, word for word. The film shows that, not something written to look like it.
- **Keep the address honest.** A deep link may land somewhere else when signed out; note where it lands.

What you saw is evidence for what the product does today. What its maker promises (what is stored, for how long, what an account adds) comes from the maker's own pages. Keep the two apart in the claim register, and let the script say no more than both carry ("it can happen" where no rule is published).

## Second look: measure every state

After the script and `beats.md` exist:

1. **List the states first.** Go through `beats.md` and write down every state of the interface the film shows: the empty state, text being typed on one line and on several, each menu it opens, a sent message, an answer while it is written and when it is finished (with the kinds of content the film shows: a heading, a list, a table, code), whatever stands under an answer, each dialog, the end of a conversation.
2. **Walk them at the film's window size, with the film's example.** For each one:
   - `take_screenshot` into the film's `process/live/` (`01-start.png`, `02-typed.png`, …).
   - the measuring script into the `.json` of the same name; for a menu or dialog, scoped to its element.
   - `take_snapshot` for the exact strings: placeholder, labels, notices. Copy them letter for letter. Give it a `selector` (the form, the dialog): a snapshot of a whole long page runs to thousands of lines.
   - Where a colour hides in a child or a picture, sample the pixel from the screenshot. A dimmed page behind a dialog is the dialog's `::backdrop`.
3. **Record how it behaves**, not only how it looks. `screencast_start` before an action and `screencast_stop` after it gives a short video of sending, of an answer arriving, of a menu opening or a view scrolling; a contact sheet of its frames shows the order and the durations (how long the waiting sign pulses, how fast the answer fills, where the input goes). For an exact time, let a script in the page poll and return timestamps.
   - Before typing, read the field's value: a draft from the step before may still be in it.
   - A copy button: replace `navigator.clipboard.writeText` in the page with a function that keeps its argument, click, and read what was copied. That tells whether a heading or a subject line comes along, and it never touches the user's clipboard.
   - Hover states and tooltips: `hover`, then screenshot and measure.
4. **Do not press what publishes.** "Share", "Publish", "Create link" and their like make something public or permanent. Look at the control, leave it alone, and list it as not followed.
5. **Close the page** when you are done.

## A program on the computer

A program that is installed on the computer has no page to open. You look at its window: `superint-video capture window` takes a picture of any window, whatever the program is made with, also while another window lies over it. It works on Windows, and only once the user has allowed it: under Setup in the app, "Pictures of other programs" (in German "Programme aufnehmen") is off until they tick it. `doctor --json` says under `capabilities.capture` whether both hold. While it is off the command refuses, `capture list` included. Then tell the user which program you want to look at and what for, and ask them to switch it on. The switch is theirs alone: never change `settings.json` yourself, and never take the picture another way. If they would rather not, or on another system, ask for full-size screenshots, as above.

1. **Two looks here too**, with the user's hands. For the first, they walk the journey while you take a picture or a clip of each step and write the path down. For the second, list the states as above.
2. **Ask before the first picture.** A window shows what the user has open in it: their files, their conversations, their mail. Say which program you will look at, and ask the user to bring up something neutral (an empty project, a test file) and the colour scheme the film uses.
3. **Find the window.** `capture list` names every open window with `app`, `title` and `id`.
4. **Take each state.** `capture window <app> --project <film>` writes the next numbered PNG into the film's `process/live/` and prints its path: look at it. The command looks and never clicks. Say which state comes next, let the user bring it up, then take the picture. A minimized window is shown for the picture and minimized again; the keyboard stays where the user has it, unless the window was maximized, which gets it for that second.
5. **The active look.** A window the user is not working in draws itself as inactive: a paler title bar, often dimmed buttons. `window.active` in the result says which one you got. For the look in use, the user clicks into the window while `--delay 5` runs.
6. **Menus, tooltips and dialogs** are windows of their own, so a window's picture leaves them out. `capture window <app> --on-screen --delay 5` takes the part of the screen the window and what it has open cover, five seconds later: time for the user to open the menu. Whatever else lies in front there is in that picture too, and `cut: true` says part of it lay outside the screen.
7. **Watch how it behaves.** `--seconds 4` records a clip instead and lays its frames out on a contact sheet (`sheet` in the result), from the first frame on, each with its second underneath: how a panel opens, how an answer arrives, where the view scrolls.
8. **Read the values from the picture.** There is no `getComputedStyle` here. Sample each colour from the PNG, measure sizes in its pixels and copy the strings letter for letter. The pixels are the screen's own, display scaling included, so the one factor below is film pixels per picture pixel. Say in `notes.md` and in the report that the values are read from pictures.

A program can keep itself out of captures, as password managers and some banking and video programs do. Then no picture comes (an error after 15 seconds) or a picture of one colour (`blank: true`), and an `--on-screen` picture shows what lies behind the window instead of it. Never work around that. If the user wants such a window in the film, ask them for a screenshot. `blank: true` can also mean the window had drawn nothing yet: try once more.

`capture screen` takes a whole screen with everything on it. Use it only when the user asks for the screen.

## What needs the user's go-ahead

Signing in, sending a message, uploading a file and accepting terms are the user's to allow. Ask once and early, in the same round as any other question, and say what each one shows: much of an interface (a conversation, a file in the input, the signed-in menus) is only visible after one of them. Use a neutral test text, never the user's data, and never their account unless they say so. Whatever stays unseen, list it. When the user has said how to look ("signed out", "with my test account"), that is the answer; do not ask again.

A picture of a program on the user's computer is theirs to allow too, twice over. The switch under Setup in the app is theirs to tick, never yours. And the window is theirs to prepare: take the one the film is about and no other, and only once they have said it shows what you may see.

## From the measurements to the film

- **One factor.** Decide how many film pixels one of the product's pixels is (its 16 px text at the style's 34 px is 2.125) and write it at the top of the film's CSS.
- **Build the page in the product's own pixels.** Give the rebuilt page the captured window's size (1040 × 640, say) and scale that one element by the factor. Then every measured position and size goes into the CSS as it stands in the table, and a second capture can be laid over the result. Everything the lesson adds (rings, the pointer, labels, the teaching column) lives outside that element in film pixels.
- **Tokens for the look, rules for the rest.** Colours, radii and shadows go into the kit's product tokens (`--app-…` in the `lernwerk` kit; the brand tokens in `launch`). Type sizes, line heights and paddings become rules in the film's own CSS, each with the measured value.
- **Keep the product's line breaks.** The film's font is rarely the product's and runs wider or narrower. Where a paragraph breaks at another word than in the capture, tighten or open the tracking by a few hundredths of an em, or keep two words together, until the lines end where the product's do.
- **The product's accent is taken.** Do not give one of the film's meanings (a part, a step, right, wrong) the hue of the product's own buttons or bubbles: a mark in that hue disappears on them.
- **Leave out, do not invent.** Show the part of the interface the film is about. What the film does not need may step back or be left out. What you could not see is built from the product's own documentation or left out, and listed.
- **Small print is quoted, not enlarged.** A notice or a legal line the voice refers to is ringed where it stands and quoted in reading size beside the page, in the product's exact words.
- **Slow down on purpose, and say so.** A product answers in half a second; a voice needs three to name what happens. Stretch such a moment (the waiting sign, an answer filling in) and list it among the departures.
- **Never copied:** the product's logo and marks, its icon drawings (draw your own in the same weight), the marks of other companies on its buttons, its fonts unless they are free to use. Its name stands as plain text.
- **Captures are for your eyes.** They never appear in the film and never go into a preset's `references/` or into version control.

## Write down what you saw

`process/live/notes.md` holds: the date, the address, signed in or not, colour scheme, viewport and language (for a program on the computer: its name and version and the size of its window); the path of the first look, step by step; one row per part with the measured value; how the product behaves (with the durations you measured); "not seen live" with what was used instead; and every place where the film departs from the product on purpose, with the reason. `report.md` repeats the last two lists under verification.

## Check

- Put each style frame beside its capture at the same scale before building on. Colour, shape and weight should match at a glance; then compare the strings.
- Before the polish pass, do the same for every state on the list, and read each on-screen sentence of the product against its snapshot.
- Tell the polisher that the page is a measured rebuild: its sizes, colours and words stay, and what gets better is the lesson around it.
- Products change. A capture from an earlier film is a starting point, not a source: look again.
