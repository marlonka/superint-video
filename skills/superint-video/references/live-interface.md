# A real product on screen: look at it first

When a film shows a real product's interface (a lesson about a tool, a walkthrough, a launch film for an existing product), build it from the live product, not from memory. What you remember of an interface is a version or two old and always plausible. A first film built that way had a black send button, a grey message bubble, buttons beside a three-line prompt and a notice under the input. On the day it was made the product had a blue button, a blue bubble, the buttons in a row under the text and the notice at the end of the conversation. Nobody could tell from the film alone; anybody could tell with the product open beside it.

So: before the style frames, open the product and measure it. It takes about twenty minutes.

## What you need

The Chrome DevTools MCP server (the app's Setup offers it under Optional). Its tools here: `new_page`, `emulate`, `take_snapshot`, `take_screenshot`, `evaluate_script`, `click`, `type_text`, `press_key`, `close_page`.

Without it, use whatever browser tool the host offers. Without any, ask the user for full-size screenshots of the states listed below and say that sizes and colours are read from pictures. If neither is possible, say so before you build, and name it in `report.md`. Never fill the gap from memory without saying it.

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

## What needs the user's go-ahead

Signing in, sending a message, uploading a file and accepting terms are the user's to allow. Ask once and early, and say what each one shows: much of an interface (a conversation, a file in the input, the signed-in menus) is only visible after one of them. Use a neutral test text, never the user's data, and never their account unless they say so. Whatever stays unseen, list it.

## From the measurements to the film

- **One factor.** Decide how many film pixels one of the product's pixels is (its 16 px text at the style's 34 px is 2.125) and multiply every measured size by it. Write the factor at the top of the film's CSS.
- **Tokens for the look, rules for the rest.** Colours, radii and shadows go into the kit's product tokens (`--app-…` in the `lernwerk` kit; the brand tokens in `launch`). Type sizes, line heights and paddings become rules in the film's own CSS, each with the measured value in a comment.
- **The product's accent is taken.** Do not give one of the film's meanings (a part, a step, right, wrong) the hue of the product's own buttons or bubbles: a mark in that hue disappears on them.
- **Leave out, do not invent.** Show the part of the interface the film is about. Navigation, sign-in buttons and side rails the film does not need are left out. What you could not see is built from the product's own documentation or left out, and listed.
- **Never copied:** the product's logo and marks, its icon drawings (draw your own in the same weight), its fonts unless they are free to use. Its name stands as plain text.
- **Captures are for your eyes.** They never appear in the film and never go into a preset's `references/` or into version control.

## Write down what you saw

`process/live/notes.md` holds: the date, the address, signed in or not, colour scheme, viewport and language; one row per part with the measured value and the film's value; "not seen live" with what was used instead; and every place where the film departs from the product on purpose, with the reason (a staging the lesson needs, for example). `report.md` repeats the last two lists under verification.

## Check

- Put each style frame beside its capture at the same scale before building on. Colour, shape and weight should match at a glance; then compare the strings.
- Before the polish pass, do the same for every state on the list.
- Products change. A capture from an earlier film is a starting point, not a source: look again.
