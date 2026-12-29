/**
 * sketch draw: general-purpose sketchbook drawing helpers built on paper.js and pen.js.
 *
 * Returns `compose()`-compatible things (`{ seed, make(V, u) -> { lead, ink, fills, sil, depth } }`)
 * so any topic's subjects — objects, diagrams, charts, cards, icons, nature, machines, concepts —
 * render in the exact same fountain-pen, graphite-guide, and loose-watercolor-wash medium.
 *
 * Every helper is a pure function of its arguments and `time`.
 */
import { closed, ellipse, hatch, arrow, stroke, plan, pen } from './pen.js';
import { wash, lay, blot, fillPts, write, mix, R } from './paper.js';
import { SHADE } from './city.js';

/**
 * A hand-sketched polygon with optional graphite guide, fountain-pen outline, loose watercolor
 * wash, and pen hatching. Plugs straight into `compose(P, null, things)`.
 */
export function sketchPoly(pts, {
  pig = 'ochre',
  d = 0.72,
  mottle = 0.45,
  rim = 0.85,
  charge = [],
  drybrush = 0.1,
  w = 0.24,
  over = 0.45,
  wob = 0.9,
  lead = true,
  hatchSide = false,
  hatchAngle = -0.85,
  hatchGap = 0.95,
  hatchCover = 0.42,
  sil = true,
  depth = 0,
  seed = 'sp',
} = {}) {
  return {
    seed,
    make(_V, u) {
      const leadList = [];
      if (lead && pts.length >= 3) {
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5;
        leadList.push([[ [x0 - 1.4 * u, my], [x1 + 1.4 * u, my] ], { w: 0.12 * u, d: 0.5, over: 0.2 }]);
        leadList.push([[ [mx, y0 - 1.4 * u], [mx, y1 + 1.4 * u] ], { w: 0.12 * u, d: 0.5, over: 0.2 }]);
      }
      const ink = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        ink.push([[a, b], { w: w * u, over, wob }]);
      }
      if (hatchSide) {
        for (const hLine of hatch(pts, { angle: hatchAngle, gap: hatchGap * u, cover: hatchCover, from: 1, seed: `${seed}-h` })) {
          ink.push([hLine, { w: 0.14 * u, over: 0.15, wob: 0.6, d: 0.72 }]);
        }
      }
      const fills = pig ? [{ pts, pig, d, mottle, rim, charge, drybrush }] : [];
      return { lead: leadList, ink, fills, sil: sil ? pts : null, depth };
    },
  };
}

/**
 * A hand-sketched rectangle (diagram node, card, panel, frame) with overshot graphite guides,
 * loose watercolor wash, optional shadow glaze on the lower-right, and fountain-pen edges.
 */
export function sketchRect(x, y, w, h, {
  pig = 'ochre',
  d = 0.55,
  mottle = 0.45,
  rim = 0.85,
  charge = [],
  drybrush = 0.08,
  shadow = true,
  hatchShadow = false,
  lead = true,
  lineW = 0.24,
  over = 0.5,
  depth = 0,
  seed = 'sr',
} = {}) {
  const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  return {
    seed,
    make(_V, u) {
      const leadList = lead
        ? [
            [[[x - 1.8 * u, y], [x + w + 1.8 * u, y]], { w: 0.12 * u, d: 0.52, over: 0.2 }],
            [[[x - 1.8 * u, y + h], [x + w + 1.8 * u, y + h]], { w: 0.12 * u, d: 0.52, over: 0.2 }],
            [[[x, y - 1.5 * u], [x, y + h + 1.5 * u]], { w: 0.12 * u, d: 0.45, over: 0.2 }],
          ]
        : [];
      const ink = [
        [[[x, y], [x + w, y]], { w: lineW * u, over }],
        [[[x + w, y], [x + w, y + h]], { w: lineW * u, over }],
        [[[x + w, y + h], [x, y + h]], { w: lineW * u, over }],
        [[[x, y + h], [x, y]], { w: lineW * u, over }],
      ];
      const fills = [];
      if (shadow) {
        const sOff = 1.1 * u;
        fills.push({
          pts: [[x + sOff, y + h], [x + w + sOff, y + h], [x + w + sOff, y + sOff], [x + w, y + sOff], [x + w, y + h]],
          pig: SHADE,
          d: 0.48,
          mottle: 0.4,
          rim: 0.6,
          drybrush: 0.12,
        });
      }
      if (pig) fills.push({ pts, pig, d, mottle, rim, charge, drybrush });
      if (hatchShadow) {
        const strip = [[x + w * 0.72, y], [x + w, y], [x + w, y + h], [x + w * 0.72, y + h]];
        for (const hLine of hatch(strip, { angle: -0.9, gap: 0.85 * u, seed: `${seed}-hs` })) {
          ink.push([hLine, { w: 0.13 * u, over: 0.1, wob: 0.5, d: 0.7 }]);
        }
      }
      return { lead: leadList, ink, fills, sil: pts, depth };
    },
  };
}

/**
 * A hand-sketched ellipse / circle (diagram node, wheel, planet, lens, emblem) with an
 * overlapping fountain-pen lap, optional pencil crosshair, and loose watercolor wash.
 */
export function sketchEllipse(cx, cy, rx, ry = rx, {
  pig = 'cerulean',
  d = 0.62,
  mottle = 0.5,
  rim = 0.9,
  charge = [],
  drybrush = 0.08,
  lead = true,
  hatchSide = false,
  lineW = 0.24,
  laps = 1.1,
  depth = 0,
  seed = 'se',
} = {}) {
  return {
    seed,
    make(_V, u) {
      const pts = ellipse(cx, cy, rx, ry, { laps, n: 36, a0: -2.1 + R(seed, 1, -0.4, 0.4) });
      const sil = ellipse(cx, cy, rx, ry, { laps: 1, n: 28 });
      const leadList = lead
        ? [
            [[[cx - rx - 1.5 * u, cy], [cx + rx + 1.5 * u, cy]], { w: 0.11 * u, d: 0.48, over: 0.15 }],
            [[[cx, cy - ry - 1.5 * u], [cx, cy + ry + 1.5 * u]], { w: 0.11 * u, d: 0.48, over: 0.15 }],
          ]
        : [];
      const ink = [[pts, { w: lineW * u, over: 0, wob: 0.85 }]];
      if (hatchSide) {
        for (const hLine of hatch(sil, { angle: -0.95, gap: 0.9 * u, cover: 0.36, from: 1, seed: `${seed}-eh` })) {
          ink.push([hLine, { w: 0.13 * u, over: 0.12, wob: 0.55, d: 0.72 }]);
        }
      }
      const fills = pig ? [{ pts: sil, pig, d, mottle, rim, charge, drybrush }] : [];
      return { lead: leadList, ink, fills, sil, depth };
    },
  };
}

/**
 * A general hand-sketched chart bar / column for any data subject: graphite height guide,
 * loose granulating watercolor wash, subtle shaded right strip, and nib-weight ink edges.
 */
export function sketchBar(x, base, w, h, {
  pig = 'ochre',
  highlight = false,
  d = null,
  depth = 0,
  seed = 'sb',
} = {}) {
  const top = base - h;
  const pts = [[x, top], [x + w, top], [x + w, base], [x, base]];
  const shadeStrip = [[x + w * 0.76, top], [x + w, top], [x + w, base], [x + w * 0.76, base]];
  return {
    seed,
    make(_V, u) {
      const lead = [
        [[[x - 1.1 * u, top], [x + w + 1.1 * u, top]], { w: 0.12 * u, d: 0.5, over: 0.15 }],
        [[[x, base + 0.5 * u], [x, top - 1.0 * u]], { w: 0.11 * u, d: 0.4, over: 0.1 }],
      ];
      const ink = [
        [[[x, base], [x, top]], { w: 0.24 * u, over: 0.42 }],
        [[[x, top], [x + w, top]], { w: 0.26 * u, over: 0.45 }],
        [[[x + w, top], [x + w, base]], { w: 0.24 * u, over: 0.35 }],
      ];
      for (const hLine of hatch(shadeStrip, { angle: -0.95, gap: 0.85 * u, seed: `${seed}-bh` })) {
        ink.push([hLine, { w: 0.13 * u, over: 0.1, wob: 0.5, d: highlight ? 0.78 : 0.62 }]);
      }
      const washPig = highlight ? mix(['vermilion', 0.78], ['sienna', 0.22]) : pig;
      const fills = [
        {
          pts,
          pig: washPig,
          d: d ?? (highlight ? 0.86 : 0.56),
          mottle: 0.48,
          rim: 0.95,
          charge: highlight ? [['crimson', 0.38, 4, 4]] : [['ultramarine', 0.2, 5, 4]],
          drybrush: 0.1,
          grade: [0.85, 1.15],
        },
        {
          pts: shadeStrip,
          pig: SHADE,
          d: 0.34,
          mottle: 0.35,
          rim: 0.45,
          drybrush: 0.08,
        },
      ];
      return { lead, ink, fills, sil: pts, depth };
    },
  };
}

/**
 * A hand-sketched open path or connector (route, flow curve, timeline, diagram link),
 * optionally ending with a fountain-pen arrowhead.
 */
export function sketchCurve(pts, {
  w = 0.22,
  kind = 'ink',
  d = 1,
  over = 0.25,
  head = false,
  headSize = 1.4,
  depth = 0,
  seed = 'scv',
} = {}) {
  return {
    seed,
    make(_V, u) {
      const list = [[pts, { w: w * u, over, d }]];
      if (head && pts.length >= 2) {
        const a = pts[pts.length - 2], b = pts[pts.length - 1];
        const [, tip] = arrow(a[0], a[1], b[0], b[1], { bend: 0, head: headSize * u });
        list.push([tip, { w: w * u, over: 0.1, d }]);
      }
      return kind === 'lead'
        ? { lead: list, ink: [], fills: [], sil: null, depth }
        : { lead: [], ink: list, fills: [], sil: null, depth };
    },
  };
}

/**
 * Lays a soft organic watercolor wash splash directly on the page (behind a headline, number,
 * diagram cluster, or key focal area).
 */
export function sketchSplash(P, key, cx, cy, rx, ry, time, {
  pig = mix(['ochre', 0.55], ['gamboge', 0.25], ['cerulean', 0.2]),
  d = 0.45,
  mottle = 0.55,
  rim = 0.9,
  charge = [],
  drybrush = 0.12,
  at = 0.1,
  dur = 0.65,
  dry = 1.4,
  from = 'left',
  seed = 'spl',
} = {}) {
  const pad = Math.max(rx, ry) * 0.35;
  const S = wash(
    P,
    key,
    [cx - rx - pad, cy - ry - pad, (rx + pad) * 2, (ry + pad) * 2],
    g => fillPts(g, blot(cx, cy, rx, ry, { amp: 0.18, lobes: 5, seed })),
    { pig, d, mottle, rim, charge, drybrush, seed },
  );
  lay(P, S, time, { at, dur, dry, from });
}

/**
 * Draws a hand-sketched curved arrow from `from` to `to` and writes a margin note beside `from`.
 */
export function sketchCallout(P, from, to, text, time, {
  at = 0.8,
  dur = 0.45,
  size = null,
  align = 'left',
  bend = 0.14,
  lead = false,
  seed = 'cal',
} = {}) {
  const u = P.u;
  const [shaft, tip] = arrow(from[0], from[1], to[0], to[1], { bend, head: 1.3 * u });
  const strokes = [
    stroke(shaft, u, { w: 0.18 * u, kind: lead ? 'lead' : 'ink', d: lead ? 0.7 : 0.95, seed: `${seed}-s`, over: 0.1 }),
    stroke(tip, u, { w: 0.18 * u, kind: lead ? 'lead' : 'ink', d: lead ? 0.7 : 0.95, seed: `${seed}-t`, over: 0.05 }),
  ];
  plan(strokes, at, dur);
  pen(P, strokes, time);
  if (text) {
    const fs = size ?? 3.4 * u;
    const dx = align === 'right' ? -1.1 * u : align === 'center' ? 0 : 1.1 * u;
    write(P, text, from[0] + dx, from[1] + fs * 0.32, time, { size: fs, align, at: at + dur * 0.55, lead });
  }
}

export { closed };
