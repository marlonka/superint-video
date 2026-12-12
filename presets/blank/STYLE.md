# blank: no house look

This preset brings no art direction of its own, only a neutral starter: Geist, a dark ground, one blue accent and the style-neutral helpers in `kit/kit.js` (motion, text reveal, fit, SVG). Everything about the look is still open.

Before any scene, write the look into `direction.md` from, in this order:

1. what the user said about the look in `brief.md` and in the conversation;
2. a brand kit in `assets/brand/` (logo, colours, fonts, screenshots, tone), which wins over everything else;
3. the pictures in `references/`: name for each what to take from it (palette, type, light, composition, motion) and what not;
4. the workflow skill's defaults.

`direction.md` then states, in numbers: palette tokens (replace the ones in `kit/theme.css`), type (face, weights, sizes, tracking), shapes and materials, light, motion vocabulary (eases, durations, staggers), the composition grammar and the don'ts. Ship any other font locally under `kit/fonts/` with its licence and await it in `ready`.

## In the renderer

For a painted set, split the artwork along real overlaps. Put the subject on a plane at depth 1 and paint enough background behind its edges. Pass the layers as `[{el, depth}, …]` to `parallax(layers, {x, y, z}, {focus, aperture})` from `kit/kit.js`. A 40 px lateral move at z = 1 shifts a foreground plane at 0.5 by 80 px and a backdrop at 2 by 20 px. Focus uses the same depth units. Aperture is in pixels and defaults to zero. Keep titles outside this stack.

For an ink line on canvas set `ctx.fillStyle`, then use `pressureStroke(ctx, svgPath, progress, {width, pressure})`. An optional `pressure(u, angle)` varies the nib with path distance and direction. Keep `draw` for constant-width construction lines.

To reuse the look in later films, make it a preset of its own. Once the film is finished, `superint-video preset from-film <film folder> --name "<name>"` does it in one step. By hand: `superint-video preset new <name> --from blank --reference <stills…>`, copy the project's `kit/` and `scenes/lib/` into the new preset folder, and write the rules from `direction.md` into its `STYLE.md`.
