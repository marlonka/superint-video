# A real product on screen: look at it first

When a film shows a real product's interface (a lesson about a tool, a walkthrough, a launch film for an existing product), build it from the live product, not from memory. What you remember of an interface is a version or two old and always plausible. A first film built that way had a black send button, a grey message bubble, buttons beside a three-line prompt and a notice under the input. On the day it was made the product had a blue button, a blue bubble, the buttons in a row under the text and the notice at the end of the conversation. Nobody could tell from the film alone; anybody could tell with the product open beside it.

So: before the style frames, open the product and measure it. It takes about twenty minutes.

## What you need

For a product that runs in the browser: the Chrome DevTools MCP server (the app's Setup offers it under Optional). Its tools here: `new_page`, `emulate`, `take_snapshot`, `take_screenshot`, `evaluate_script`, `click`, `type_text`, `press_key`, `close_page`.

Without it, use whatever browser tool the host offers. Without any, ask the user for full-size screenshots of the states listed below and say that sizes and colours are read from pictures. If neither is possible, say so before you build, and name it in `report.md`. Never fill the gap from memory without saying it.

For a program installed on the computer (an editor, an office program, a coding agent's own app): `superint-video capture`. It has its own pass, [A program on the computer](#a-program-on-the-computer) below.

## The pass

1. **List the states first.** Go through `beats.md` and write down every state of the interface the film shows: the empty state, text being typed on one line and on several, each menu it opens, a sent message, an answer while it is written and when it is finished (with the kinds of content the film shows: a heading, a list, a table, code), whatever stands under an answer, the end of a conversation.
2. **Open it apart from the user.** `new_page` with an `isolatedContext`, so no account, history or cookie of the user is touched.
3. **Set it up like the film.** `emulate` with the colour scheme the film uses (the default follows the computer: a dark capture is useless for a white film), a viewport like `1440x900x2` (twice the pixels, so a colour can be sampled from a picture) and an `Accept-Language` header for the film's language; then reload.
4. **Decline** everything in a consent banner that is not essential.
5. **Walk the states.** For each one:
   - `take_screenshot` into the film's `process/live/` (`01-start.png`, `02-typed.png`, …).
   - `take_snapshot` for the exact strings: placeholder, labels, notices. Copy them letter for letter.
   - `evaluate_script` with `getComputedStyle` and `getBoundingClientRect` for each part: font size, weight, line height, colour, background, radius, border, shadow, padding, width and height. Where a colour hides in a child or a picture, sample the pixel from the screenshot.
6. **Watch how it behaves**, not only how it looks: where the buttons go when the text runs to a second line, what the send button shows with nothing typed and while an answer is written, where a menu opens and what it covers, how an answer arrives, where the view scrolls when a message is sent.
7. **Close the page** and clear anything you typed.

## A program on the computer

A program that is installed on the computer has no page to open. You look at its window: `superint-video capture window` takes a picture of any window, whatever the program is made with, also while another window lies over it. It works on Windows, and only once the user has allowed it: under Setup in the app, "Pictures of other programs" (in German "Programme aufnehmen") is off until they tick it. `doctor --json` says under `capabilities.capture` whether both hold. While it is off the command refuses, `capture list` included. Then tell the user which program you want to look at and what for, and ask them to switch it on. The switch is theirs alone: never change `settings.json` yourself, and never take the picture another way. If they would rather not, or on another system, ask for full-size screenshots, as above.

1. **List the states first**, as in the pass above.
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

Signing in, sending a message, uploading a file and accepting terms are the user's to allow. Ask once and early, and say what each one shows: much of an interface (a conversation, a file in the input, the signed-in menus) is only visible after one of them. Use a neutral test text, never the user's data, and never their account unless they say so. Whatever stays unseen, list it.

A picture of a program on the user's computer is theirs to allow too: take the window the film is about and no other, and only once they have said it shows what you may see.

## From the measurements to the film

- **One factor.** Decide how many film pixels one of the product's pixels is (its 16 px text at the style's 34 px is 2.125) and multiply every measured size by it. Write the factor at the top of the film's CSS.
- **Tokens for the look, rules for the rest.** Colours, radii and shadows go into the kit's product tokens (`--app-…` in the `lernwerk` kit; the brand tokens in `launch`). Type sizes, line heights and paddings become rules in the film's own CSS, each with the measured value in a comment.
- **The product's accent is taken.** Do not give one of the film's meanings (a part, a step, right, wrong) the hue of the product's own buttons or bubbles: a mark in that hue disappears on them.
- **Leave out, do not invent.** Show the part of the interface the film is about. Navigation, sign-in buttons and side rails the film does not need are left out. What you could not see is built from the product's own documentation or left out, and listed.
- **Never copied:** the product's logo and marks, its icon drawings (draw your own in the same weight), its fonts unless they are free to use. Its name stands as plain text.
- **Captures are for your eyes.** They never appear in the film and never go into a preset's `references/` or into version control.

## Write down what you saw

`process/live/notes.md` holds: the date, the address, signed in or not, colour scheme, viewport and language (for a program on the computer: its name and version and the size of its window); one row per part with the measured value and the film's value; "not seen live" with what was used instead; and every place where the film departs from the product on purpose, with the reason (a staging the lesson needs, for example). `report.md` repeats the last two lists under verification.

## Check

- Put each style frame beside its capture at the same scale before building on. Colour, shape and weight should match at a glance; then compare the strings.
- Before the polish pass, do the same for every state on the list.
- Products change. A capture from an earlier film is a starting point, not a source: look again.
