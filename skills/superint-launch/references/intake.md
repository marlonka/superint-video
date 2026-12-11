# Choosing a product format

## Formats

| Format | Length | Script | Deliverables |
| --- | --- | --- | --- |
| Launch film | 15–30 s (to 45) | what it is, 3–5 things it does, the close | 16:9 master, 9:16 and 1:1 variants, poster |
| Update film ("vX is out") | 8–20 s | name and version, one line per change, the close | master, 9:16, poster |
| Product or feature video | 8–30 s | what it is, what it does, 3–6 lines | master, poster |
| UI walkthrough | 20–90 s | what it is, one line per step | master, captions |
| Feature loop | 4–15 s, whole bars | 1–2 lines, reads muted | MP4, last frame flows into frame 0 |
| Logo sting | 3–8 s | the name and at most one line | MP4, poster |
| Social ad | 15–22 s | the opener, what it holds, the claim, the close | 9:16 and 1:1 masters |

## Intake

- **Brand kit** (logo, colours, fonts, screenshots, tone) wins over the preset's tokens and over every default here. Copy it into `assets/brand/`, fonts into `kit/fonts/` with their licence. Write what the brand bans into `brief.md` under Avoid.
- **No brand:** design one from three personality words the user gives (or you propose): a name if missing, one sans face, a ground, one accent, a simple mark built from the film's last element. Write it into `direction.md`.
- **The product's real material:** screenshots, the website, the changelog, real UI strings, real numbers. Rebuild screens in code at film size from them; never show a blurred screenshot where the product acts.
- **A website as the source:** when the Chrome DevTools MCP server is connected (the app's Setup offers it under Optional), open the site with `navigate_page`, set the viewport to the film's size, and save `take_screenshot` pictures (full page too) into `references/`. Read the real strings, colours and fonts from the page. The screenshots are what you rebuild from, not footage. Without the server, ask the user for screenshots or the site's address and the brand kit. An address in the request is the instruction to open it; nobody has to ask. For a product that is already live, walk every state the film shows and measure it: the superint-video skill's [live-interface.md](../../superint-video/references/live-interface.md) has the pass.
- **A program on the computer as the source:** a product that is an installed program has no page to open. `superint-video capture window <app> --project <film>` takes a picture of its window, on Windows and once the user has allowed it under Setup in the app (`doctor --json`, `capabilities.capture`). Ask the user to bring up each state with neutral content, look at every picture and rebuild from them; the same [live-interface.md](../../superint-video/references/live-interface.md) has the pass. Elsewhere, ask for screenshots.
- **Preset:** `launch` when the film shows the product (its interface rebuilt in code; the brand kit sets its colours), `blank` for a film without the product on screen, `flat-explainer` for an illustrated product story.
- **The case from a real run:** where the product makes something, use a real result as the case (a film it rendered, a document it wrote) with the real numbers from its logs, so every picture and count is true. Where that result shows other brands, hold a frame, crop or push past it so their names stay unreadable.
