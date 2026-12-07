/**
 * ornament-gold: modelled forms. The round half of this look: skin (faces, necks, hands) and
 * the thing a picture is about are painted soft and full, with a lit side, a shadow side and a
 * fine contour. Everything else in the picture stays flat ornament (kit/ornament.js), and a
 * modelled form always rises out of a flat field: a face out of a robe, a hand out of a sleeve.
 *
 * The light on modelled forms comes from the upper left in the frame, whatever way the form is
 * turned: a tilted head keeps its shadow on the lower right.
 */
import { PAINT, TAU, place, smooth } from './gild.js';
import { shade, alpha } from './kit.js';
import { field, order } from './ornament.js';

/** Skin tones: each a base, a half shadow, a deep shadow, a light, a blush, a lip and a contour. */
export const SKIN = {
  pearl: { base: '#f3dcc4', shadow: '#b48c84', deep: '#8b6259', light: '#fff5e6', blush: '#e2917f', lip: '#b9483f', line: '#5b3a2d' },
  honey: { base: '#e2b98f', shadow: '#a47250', deep: '#774c34', light: '#f8e0bd', blush: '#d67a5e', lip: '#a8433a', line: '#4b2d20' },
  umber: { base: '#a9764f', shadow: '#6c432e', deep: '#4a2b1d', light: '#d09d73', blush: '#b85c44', lip: '#8a362c', line: '#361f15' },
  ebony: { base: '#704933', shadow: '#42281b', deep: '#291710', light: '#99694a', blush: '#8c4533', lip: '#6b2923', line: '#1f110b' },
};

/** The tones of any modelled thing from its one colour: `tones('#b3372a')` for an apple. */
export const tones = base => ({ base, shadow: shade(base, -0.38), deep: shade(base, -0.62), light: shade(base, 0.45), line: shade(base, -0.72) });

const scaleOf = c => { const t = c.getTransform(); return Math.hypot(t.a, t.b); };

/** Skin and modelled things are painted smooth: the tooth of the ground does not show through. */
export const SMOOTH = [0, 0, 1];

// The dark of everything outside a form, cut out of a scratch canvas: its shadow, thrown
// inward, is what turns the form. A scratch mask instead of an even-odd fill, so a form may be
// built from parts that overlap (a palm and its fingers).
const scratch = document.createElement('canvas');
let scratchContext = null;
function outside(c, path, box, margin) {
  const t = c.getTransform(), xs = [], ys = [];
  for (const [x, y] of [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]]) {
    xs.push(t.a * x + t.c * y + t.e); ys.push(t.b * x + t.d * y + t.f);
  }
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - margin)), y0 = Math.max(0, Math.floor(Math.min(...ys) - margin));
  const x1 = Math.min(c.canvas.width, Math.ceil(Math.max(...xs) + margin)), y1 = Math.min(c.canvas.height, Math.ceil(Math.max(...ys) + margin));
  if (x1 <= x0 || y1 <= y0) return null;
  if (scratch.width < c.canvas.width || scratch.height < c.canvas.height) {
    scratch.width = Math.max(scratch.width, c.canvas.width); scratch.height = Math.max(scratch.height, c.canvas.height);
    scratchContext = null;
  }
  const m = scratchContext ??= scratch.getContext('2d');
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.globalCompositeOperation = 'source-over';
  m.fillStyle = '#000';
  m.fillRect(x0, y0, x1 - x0, y1 - y0);
  m.setTransform(t);
  m.globalCompositeOperation = 'destination-out';
  m.fill(path);
  return [x0, y0, x1 - x0, y1 - y0];
}

/**
 * Models a form: fills `path` in its base tone and turns it, with a shadow that grows in from
 * the edges away from the light, a tight dark at the turning edge, a light inside the lit
 * side, and a fine contour. `box` ({x, y, w, h}) is the form's bounding box and `depth` how far
 * the shadow reaches in, both in the path's own units.
 */
export function model(P, path, { tone, depth, box, light = [-0.55, -0.78], line = 0.1, shadow = 1, highlight = 0.5 } = {}) {
  // The contour goes under the fill at twice its width: a form built from overlapping parts
  // then shows only its outer line.
  if (line > 0) P.stroke(path, tone.line, line * 2, PAINT);
  P.fill(path, tone.base, SMOOTH);
  P.soft(c => {
    const s = scaleOf(c), [lx, ly] = light, d = depth * s;
    const region = outside(c, path, box, d * 3.2);
    if (!region) return;
    c.save();
    c.clip(path);
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (const [blur, reach, colour, a] of [[1.5, 1.05, tone.shadow, 0.62 * shadow], [0.55, 0.36, tone.deep, 0.4 * shadow]]) {
      c.shadowColor = alpha(colour, a);
      c.shadowBlur = d * blur;
      c.shadowOffsetX = lx * d * reach; c.shadowOffsetY = ly * d * reach;
      c.drawImage(scratch, ...region, ...region);
    }
    c.restore();
    if (highlight > 0) {
      c.save();
      c.clip(path);
      const hx = box.x + box.w * (0.5 + lx * 0.24), hy = box.y + box.h * (0.5 + ly * 0.24), r = Math.max(box.w, box.h) * 0.42;
      const g = c.createRadialGradient(hx, hy, 0, hx, hy, r);
      g.addColorStop(0, alpha(tone.light, highlight)); g.addColorStop(1, alpha(tone.light, 0));
      c.fillStyle = g;
      c.fillRect(box.x, box.y, box.w, box.h);
      c.restore();
    }
  });
}

/** A soft, blurred touch of colour inside a form: a blush, a socket, the shadow under a lip. */
function touch(c, path, colour, a, blur) {
  c.save();
  c.filter = `blur(${Math.max(0.3, blur * scaleOf(c))}px)`;
  c.fillStyle = alpha(colour, a);
  c.fill(path);
  c.restore();
}

const ellipsePath = (x, y, rx, ry, r = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, r, 0, TAU); return p; };

/** A ball: a pearl, a fruit, a planet held in the hand. */
export function orb(P, x, y, r, colour, { light, line = true } = {}) {
  const path = new Path2D();
  path.arc(x, y, r, 0, TAU);
  model(P, path, { tone: tones(colour), depth: r * 0.62, box: { x: x - r, y: y - r, w: r * 2, h: r * 2 }, line: line ? r * 0.035 : 0, highlight: 0.75, ...(light ? { light } : {}) });
}

/** Any thing from its silhouette and one colour: `thing(P, path, '#b3372a', box)`. */
export function thing(P, path, colour, box, { depth = Math.min(box.w, box.h) * 0.28, line = Math.min(box.w, box.h) * 0.03, highlight = 0.6 } = {}) {
  model(P, path, { tone: typeof colour === 'string' ? tones(colour) : colour, depth, box, line, highlight });
}

// ---------------------------------------------------------------- the head

const FACE = 'M0,-0.5 C0.23,-0.5 0.38,-0.35 0.38,-0.12 C0.38,0.05 0.35,0.2 0.275,0.32 C0.2,0.43 0.1,0.5 0,0.5 C-0.1,0.5 -0.2,0.43 -0.275,0.32 C-0.35,0.2 -0.38,0.05 -0.38,-0.12 C-0.38,-0.35 -0.23,-0.5 0,-0.5 Z';

/** Hair is flat: one dark mass behind the head and one over the brow, each a `[x, y]` outline in face heights. */
export const HAIR = {
  // A high cloud round the whole head.
  crown: {
    back: [[-0.5, 0.2], [-0.72, -0.12], [-0.66, -0.52], [-0.36, -0.82], [0.04, -0.9], [0.44, -0.78], [0.7, -0.46], [0.72, -0.08], [0.5, 0.22], [0.2, 0.3], [-0.2, 0.3]],
    brow: [[-0.4, -0.02], [-0.37, -0.26], [-0.2, -0.4], [0.04, -0.37], [0.24, -0.4], [0.38, -0.24], [0.4, -0.02], [0.6, -0.3], [0.38, -0.66], [0, -0.76], [-0.38, -0.66], [-0.6, -0.3]],
  },
  // Long hair that falls past the shoulders on both sides.
  long: {
    back: [[-0.42, 0.9], [-0.62, 0.3], [-0.6, -0.3], [-0.36, -0.66], [0.02, -0.74], [0.4, -0.64], [0.6, -0.28], [0.62, 0.3], [0.46, 0.92], [0.3, 1.25], [0.12, 0.6], [-0.14, 0.6], [-0.3, 1.2]],
    brow: [[-0.4, 0.06], [-0.38, -0.24], [-0.2, -0.38], [0.0, -0.3], [0.2, -0.38], [0.38, -0.24], [0.4, 0.06], [0.52, -0.3], [0.34, -0.6], [0, -0.68], [-0.34, -0.6], [-0.52, -0.3]],
  },
  // A close cap.
  cap: {
    back: [[-0.4, -0.02], [-0.44, -0.3], [-0.3, -0.54], [0, -0.6], [0.3, -0.54], [0.44, -0.3], [0.4, -0.02], [0.2, 0.1], [-0.2, 0.1]],
    brow: [[-0.39, -0.06], [-0.34, -0.3], [-0.14, -0.4], [0.14, -0.4], [0.34, -0.3], [0.39, -0.06], [0.44, -0.3], [0.3, -0.54], [0, -0.6], [-0.3, -0.54], [-0.44, -0.3]],
  },
};

const curve = (points, tension = 0.5) => {
  const path = new Path2D(), n = points.length, at = i => points[(i + n) % n], k = tension / 3;
  path.moveTo(points[0][0], points[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    path.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k, p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]);
  }
  path.closePath();
  return path;
};

/**
 * The outlines of a head's hair in the picture, for a field: `hairShapes(x, y, size, {tilt,
 * style})` returns `{back, brow}` as Path2D. Paint `back` before the head and `brow` after.
 */
export function hairShapes(x, y, size, { tilt = 0, style = 'crown' } = {}) {
  const h = typeof style === 'string' ? HAIR[style] : style;
  return { back: place(curve(h.back), x, y, { r: tilt, s: size }), brow: place(curve(h.brow), x, y, { r: tilt, s: size }) };
}

/**
 * A face, modelled: the one place in a picture where a person is. (x, y) is its middle, `size`
 * its height from crown to chin. `tilt` leans the head (radians), `turn` (-1 to 1) turns it a
 * little to one side, `eyes` are `closed`, `down` or `open`, `mouth` is `calm` or `smile`.
 * Paint the neck and the hair's back before it, the hair's brow after it.
 */
export function face(P, x, y, size, { skin = SKIN.pearl, tilt = 0, turn = 0, eyes = 'closed', mouth = 'calm', iris = '#3f6257', brow = skin.line } = {}) {
  P.at(x, y, () => {
    const path = new Path2D(FACE), t = turn * 0.05;
    model(P, path, { tone: skin, depth: 0.24, box: { x: -0.38, y: -0.5, w: 0.76, h: 1 }, line: 0.009, highlight: 0.4 });
    P.soft(c => {
      c.save();
      c.clip(path);
      // The brow lies in the hair's shadow, the far cheek turns away from the light; the
      // sockets, the side of the nose and the hollow under the lip are half shadows; cheeks
      // carry the blush, and the ridge of the nose, the lower lip and the chin the light.
      const top = c.createLinearGradient(0, -0.5, 0, -0.14);
      top.addColorStop(0, alpha(skin.shadow, 0.62)); top.addColorStop(1, alpha(skin.shadow, 0));
      c.fillStyle = top; c.fillRect(-0.4, -0.5, 0.8, 0.38);
      touch(c, ellipsePath(0.3 + t, 0.1, 0.1, 0.34), skin.shadow, 0.5, 0.06);
      for (const side of [-1, 1]) {
        const narrow = 1 - 0.22 * Math.max(0, side * turn);
        touch(c, ellipsePath(side * 0.172 * narrow + t, -0.05, 0.11 * narrow, 0.062), skin.shadow, 0.5, 0.03);
        touch(c, ellipsePath(side * 0.205 * narrow + t * 0.6, 0.155, 0.1 * narrow, 0.072), skin.blush, 0.5, 0.045);
      }
      const noseSide = new Path2D();
      noseSide.moveTo(0.014 + t, -0.09); noseSide.lineTo(0.07 + t, 0.19); noseSide.lineTo(0.0 + t, 0.215); noseSide.closePath();
      touch(c, noseSide, skin.shadow, 0.62, 0.016);
      touch(c, ellipsePath(-0.014 + t, 0.05, 0.016, 0.13), skin.light, 0.7, 0.012);
      touch(c, ellipsePath(-0.008 + t, 0.168, 0.03, 0.026), skin.light, 0.65, 0.012);
      touch(c, ellipsePath(t, 0.4, 0.075, 0.02), skin.shadow, 0.55, 0.014);
      touch(c, ellipsePath(-0.012 + t * 0.6, 0.445, 0.06, 0.028), skin.light, 0.4, 0.02);
      touch(c, ellipsePath(t, 0.248, 0.05, 0.012), skin.shadow, 0.34, 0.012);

      c.lineCap = 'round'; c.lineJoin = 'round';
      // The line of the nose on its shadow side, and the wings.
      c.strokeStyle = alpha(skin.deep, 0.5); c.lineWidth = 0.006;
      c.beginPath(); c.moveTo(0.03 + t, -0.06); c.bezierCurveTo(0.036 + t, 0.05, 0.05 + t, 0.13, 0.058 + t, 0.185); c.stroke();
      c.strokeStyle = alpha(skin.deep, 0.85); c.lineWidth = 0.008;
      c.beginPath(); c.moveTo(-0.052 + t, 0.19); c.quadraticCurveTo(-0.03 + t, 0.218, -0.006 + t, 0.208); c.quadraticCurveTo(0.03 + t, 0.222, 0.058 + t, 0.185); c.stroke();
      // Brows: long, thin, a little raised.
      for (const side of [-1, 1]) {
        const narrow = 1 - 0.22 * Math.max(0, side * turn), ex = side * 0.172 * narrow + t;
        const b = new Path2D();
        b.moveTo(ex - side * 0.095 * narrow, -0.132); b.quadraticCurveTo(ex + side * 0.02, -0.19, ex + side * 0.115 * narrow, -0.142);
        b.quadraticCurveTo(ex + side * 0.02, -0.168, ex - side * 0.095 * narrow, -0.117); b.closePath();
        c.fillStyle = alpha(brow, 0.9); c.fill(b);
      }
      // Eyes: heavy lids, drawn with one dark line.
      for (const side of [-1, 1]) {
        const narrow = 1 - 0.22 * Math.max(0, side * turn), ex = side * 0.172 * narrow + t, ey = -0.035, w = 0.092 * narrow;
        if (eyes === 'closed') {
          const lid = new Path2D();
          lid.moveTo(ex - w, ey - 0.004); lid.quadraticCurveTo(ex, ey + 0.056, ex + w, ey - 0.004); lid.quadraticCurveTo(ex, ey + 0.03, ex - w, ey - 0.004); lid.closePath();
          c.fillStyle = skin.line; c.fill(lid);
          c.strokeStyle = alpha(skin.deep, 0.4); c.lineWidth = 0.006;
          c.beginPath(); c.moveTo(ex - w * 0.85, ey - 0.022); c.quadraticCurveTo(ex, ey - 0.05, ex + w * 0.85, ey - 0.022); c.stroke();
        } else {
          const open = eyes === 'down' ? 0.4 : 1, lift = 0.062 * open, look = eyes === 'down' ? 0.014 : 0, almond = new Path2D();
          almond.moveTo(ex - w, ey + 0.006); almond.quadraticCurveTo(ex, ey - lift, ex + w, ey + 0.006); almond.quadraticCurveTo(ex, ey + 0.046, ex - w, ey + 0.006); almond.closePath();
          c.fillStyle = '#f3ebdf'; c.fill(almond);
          c.save(); c.clip(almond);
          c.fillStyle = iris; c.beginPath(); c.arc(ex + t * 0.5, ey + look, 0.037, 0, TAU); c.fill();
          c.strokeStyle = shade(iris, -0.5); c.lineWidth = 0.006; c.beginPath(); c.arc(ex + t * 0.5, ey + look, 0.037, 0, TAU); c.stroke();
          c.fillStyle = '#17110b'; c.beginPath(); c.arc(ex + t * 0.5, ey + look, 0.016, 0, TAU); c.fill();
          c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.arc(ex + t * 0.5 - 0.013, ey + look - 0.014, 0.0075, 0, TAU); c.fill();
          touch(c, ellipsePath(ex, ey - lift * 0.85, w, 0.022), skin.deep, 0.6, 0.008);
          c.restore();
          c.strokeStyle = skin.line; c.lineWidth = 0.015;
          c.beginPath(); c.moveTo(ex - w, ey + 0.006); c.quadraticCurveTo(ex, ey - lift, ex + w * 1.08, ey + 0.002); c.stroke();
          c.strokeStyle = alpha(skin.deep, 0.55); c.lineWidth = 0.005;
          c.beginPath(); c.moveTo(ex - w, ey + 0.006); c.quadraticCurveTo(ex, ey + 0.046, ex + w, ey + 0.006); c.stroke();
          c.strokeStyle = alpha(skin.deep, 0.36); c.lineWidth = 0.005;
          c.beginPath(); c.moveTo(ex - w * 0.8, ey - lift * 0.6 - 0.012); c.quadraticCurveTo(ex, ey - lift - 0.022, ex + w * 0.9, ey - lift * 0.6 - 0.01); c.stroke();
        }
      }
      // Mouth: a full lower lip in the light, a darker upper lip.
      const up = mouth === 'smile' ? -0.016 : 0, mw = 0.094, my = 0.318;
      const upper = new Path2D();
      upper.moveTo(-mw + t, my + up); upper.bezierCurveTo(-0.045 + t, my - 0.036, -0.016 + t, my - 0.032, t, my - 0.017);
      upper.bezierCurveTo(0.016 + t, my - 0.032, 0.045 + t, my - 0.036, mw + t, my + up);
      upper.quadraticCurveTo(t, my + 0.014, -mw + t, my + up); upper.closePath();
      const lower = new Path2D();
      lower.moveTo(-mw + t, my + up); lower.quadraticCurveTo(t, my + 0.014, mw + t, my + up); lower.quadraticCurveTo(t, my + 0.085, -mw + t, my + up); lower.closePath();
      c.fillStyle = shade(skin.lip, -0.18); c.fill(upper);
      c.fillStyle = skin.lip; c.fill(lower);
      touch(c, ellipsePath(-0.014 + t, my + 0.036, 0.034, 0.011), '#ffffff', 0.42, 0.006);
      c.strokeStyle = shade(skin.lip, -0.55); c.lineWidth = 0.007;
      c.beginPath(); c.moveTo(-mw + t, my + up); c.quadraticCurveTo(t, my + 0.014, mw + t, my + up); c.stroke();
      c.restore();
    });
  }, { r: tilt, s: size });
}

/**
 * Neck and shoulders, modelled, for under a head: (x, y) and `size` are the face's. The robe
 * is painted over its lower edge and gives it its neckline. `width` is the span of the
 * shoulders in face heights, `lean` shifts them sideways under a tilted head.
 */
export function bust(P, x, y, size, { skin = SKIN.pearl, lean = 0, width = 1.75 } = {}) {
  P.at(x, y, () => {
    const w = width / 2, path = new Path2D();
    path.moveTo(-0.125, 0.28); path.bezierCurveTo(-0.125, 0.5, -0.13 + lean * 0.5, 0.62, -0.2 + lean, 0.72);
    path.bezierCurveTo(-0.42 + lean, 0.84, -w + 0.1 + lean, 0.86, -w + lean, 1.04);
    path.lineTo(-w - 0.03 + lean, 1.8); path.lineTo(w + 0.03 + lean, 1.8); path.lineTo(w + lean, 1.04);
    path.bezierCurveTo(w - 0.1 + lean, 0.86, 0.42 + lean, 0.84, 0.2 + lean, 0.72);
    path.bezierCurveTo(0.13 + lean * 0.5, 0.62, 0.125, 0.5, 0.125, 0.28); path.closePath();
    model(P, path, { tone: skin, depth: 0.2, line: 0.009, box: { x: -w + lean, y: 0.28, w: width, h: 1.5 }, highlight: 0.3 });
    P.soft(c => {
      c.save(); c.clip(path);
      // The head's shadow on the neck, and the hollow between the collarbones.
      touch(c, ellipsePath(0.03, 0.44, 0.2, 0.12), skin.shadow, 0.8, 0.035);
      touch(c, ellipsePath(lean, 0.9, 0.045, 0.03), skin.shadow, 0.35, 0.02);
      c.restore();
    });
  }, { s: size });
}

// ---------------------------------------------------------------- the hand

const finger = (length, width) => {
  const p = new Path2D(), w = width / 2, tip = w * 0.82;
  p.moveTo(-w, 0.02); p.lineTo(-tip, -length + tip); p.quadraticCurveTo(-tip, -length, 0, -length); p.quadraticCurveTo(tip, -length, tip, -length + tip); p.lineTo(w, 0.02); p.closePath();
  return p;
};

/**
 * A hand, modelled, with long fingers held together: (x, y) is the wrist, `size` the length to
 * the tip of the middle finger. `r` turns it (0 points up), `flip` mirrors it, `spread` fans
 * the fingers (0 to 1), `arm` adds a forearm of that length (in hand lengths) below the wrist.
 */
export function hand(P, x, y, size, { skin = SKIN.pearl, r = 0, flip = false, spread = 0.2, arm = 0 } = {}) {
  P.at(x, y, () => {
    const path = new Path2D(), lines = [];
    const palm = new Path2D();
    palm.moveTo(-0.15, 0.04); palm.bezierCurveTo(-0.2, -0.14, -0.225, -0.34, -0.21, -0.52); palm.lineTo(0.21, -0.52);
    palm.bezierCurveTo(0.225, -0.34, 0.19, -0.14, 0.14, 0.04); palm.closePath();
    path.addPath(palm);
    const fingers = [[-0.156, 0.39, 0.108, -1.5], [-0.052, 0.47, 0.11, -0.5], [0.052, 0.445, 0.11, 0.5], [0.156, 0.35, 0.104, 1.5]];
    fingers.forEach(([fx, length, width, fan], i) => {
      const a = fan * spread * 0.14;
      path.addPath(place(finger(length, width), fx, -0.5, { r: a }));
      if (i) {
        const reach = Math.min(length, fingers[i - 1][1]) - 0.05, gx = fx - 0.052, ga = (fan - 0.5) * spread * 0.14;
        lines.push([gx, -0.5, gx + Math.sin(ga) * reach, -0.5 - Math.cos(ga) * reach]);
      }
    });
    path.addPath(place(finger(0.33, 0.125), -0.165, -0.2, { r: -0.62 - spread * 0.3 }));
    if (arm > 0) {
      const fore = new Path2D();
      fore.moveTo(-0.15, 0); fore.bezierCurveTo(-0.17, arm * 0.4, -0.22, arm * 0.8, -0.24, arm); fore.lineTo(0.23, arm); fore.bezierCurveTo(0.2, arm * 0.7, 0.16, arm * 0.3, 0.14, 0); fore.closePath();
      path.addPath(fore);
    }
    model(P, path, { tone: skin, depth: 0.085, line: 0.012, box: { x: -0.42, y: -1, w: 0.7, h: 1.05 + arm }, highlight: 0.28 });
    P.soft(c => {
      c.strokeStyle = alpha(skin.line, 0.7); c.lineWidth = 0.01; c.lineCap = 'round';
      for (const [x0, y0, x1, y1] of lines) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
      c.strokeStyle = alpha(skin.deep, 0.45); c.lineWidth = 0.009;
      c.beginPath(); c.moveTo(-0.16, -0.24); c.quadraticCurveTo(-0.06, -0.3, -0.04, -0.14); c.stroke();
    });
  }, { r, sx: flip ? -size : size, sy: size });
}

// ---------------------------------------------------------------- the figure

/**
 * A figure: a modelled head, neck and hands that rise out of one flat robe. The body under the
 * robe is never drawn: the robe is a silhouette filled with a pattern field, without a fold or
 * a shadow. Build it once, paint it every frame:
 *
 *   const muse = figure({ x, y, size, skin: SKIN.honey, tilt: -0.14,
 *     hair: { style: 'crown', tone: 'umber' },
 *     robe: { base: 'black', tiles: box => blocks(box, { size: 3.4 * u }), line: 'gold' },
 *     hands: [{ x: 0.5, y: 2.2, size: 0.85, r: -0.4 }] });
 *   muse.paint(P, { p, show, eyes: 'closed' });
 *
 * (x, y) is the middle of the face and `size` its height; everything else is in face heights
 * from there. `robe.hem` is half the robe's width at its lower end, `robe.length` how far down
 * it reaches, `robe.sway` shifts its lower end sideways, `robe.panels` are fields inside the
 * field: `{x0, x1, y0, y1}` as shares of the robe's box, each with `base` and `tiles`.
 */
export function figure({ x, y, size, skin = SKIN.pearl, tilt = 0, turn = 0, lean = tilt * 0.35, hair = {}, robe = {}, hands = [] }) {
  const { style = 'crown', tone = 'umber', tiles: hairTiles = null } = hair;
  const { base = 'black', tiles = null, line = 'gold', hem = 1.5, length = 5.2, shoulder = 0.95, neck = 0.3, sway = 0, panels = [], from = 'bottom', column = false } = robe;
  const at = (px, py) => [x + px * size, y + py * size];
  // A column robe is one upright rectangle with rounded shoulders: its bands are true shares.
  const upright = () => {
    const path = new Path2D(), go = (px, py) => path.lineTo(...at(px, py)), bend = (cx, cy, px, py) => path.quadraticCurveTo(...at(cx, cy), ...at(px, py));
    path.moveTo(...at(-0.3 + lean, 0.74)); go(lean, 0.74 + neck); go(0.3 + lean, 0.74); go(hem - 0.4, 0.84); bend(hem, 0.86, hem, 1.3);
    go(hem, length); go(-hem, length); go(-hem, 1.3); bend(-hem, 0.86, -hem + 0.4, 0.84); path.closePath();
    return path;
  };
  const shape = column ? upright() : smooth([
    at(-0.3 + lean, 0.74), at(lean, 0.74 + neck), at(0.3 + lean, 0.74), at(shoulder + lean, 0.9), at(shoulder + 0.14 + lean * 0.5, 1.6),
    at(hem * 0.82 + sway * 0.5, length * 0.56), at(hem + sway, length), at(-hem + sway, length), at(-hem * 0.82 + sway * 0.5, length * 0.56),
    at(-shoulder - 0.14 + lean * 0.5, 1.6), at(-shoulder + lean, 0.9),
  ], { tension: 0.4 });
  const half = column ? hem : Math.max(hem + Math.abs(sway), shoulder + 0.2) + 0.1;
  const box = { x: x - half * size, y: y + 0.6 * size, w: half * 2 * size, h: (length - 0.6) * size };
  const robeTiles = tiles ? order(tiles(box), { from }) : [];
  const insets = panels.map(panel => {
    const b = { x: box.x + box.w * panel.x0, y: box.y + box.h * panel.y0, w: box.w * (panel.x1 - panel.x0), h: box.h * (panel.y1 - panel.y0) };
    const path = new Path2D();
    path.roundRect(b.x, b.y, b.w, b.h, (panel.round ?? 0) * size);
    return { path, base: panel.base ?? 'gold', line: panel.line ?? null, tiles: panel.tiles ? order(panel.tiles(b), { from }) : [] };
  });
  const locks = hairShapes(x, y, size, { tilt, style });
  const hb = { x: x - size, y: y - size, w: size * 2, h: size * 2.4 };
  const hairField = hairTiles ? hairTiles(hb) : [];
  return {
    x, y, size, shape, box,
    /** The whole figure's box in the picture, for `actors`. */
    bounds: { x: box.x, y: y - 0.95 * size, w: box.w, h: box.h + 1.55 * size },
    /** A point in face heights from the middle of the face, in the picture. */
    at,
    /**
     * `p` sets the robe's tiles (0 to 1), `show` lets the modelled parts and the robe's ground
     * come out of the picture (0 to 1); `eyes` and `mouth` as in face().
     */
    paint(P, { p = 1, show = 1, eyes = 'closed', mouth = 'calm' } = {}) {
      if (show <= 0) return;
      P.alpha(show, () => {
        field(P, locks.back, { base: tone, tiles: hairField });
        // While the figure comes out of the picture, the shoulders must not show through the robe.
        if (show < 1) { const around = new Path2D(); around.rect(x - 9 * size, y - 9 * size, 18 * size, 18 * size); around.addPath(shape); P.clip(around, () => bust(P, x, y, size, { skin, lean }), 'evenodd'); }
        else bust(P, x, y, size, { skin, lean });
        P.clip(shape, () => {
          field(P, shape, { base, tiles: robeTiles, p });
          for (const inset of insets) field(P, inset.path, { base: inset.base, tiles: inset.tiles, p, line: inset.line, width: 0.22 });
        });
        if (line) P.stroke(shape, line === 'gold' ? '#c89a36' : line, 0.26 * P.u, line === 'gold' ? [1, 0.75, 0.9] : PAINT);
        face(P, x, y, size, { skin, tilt, turn, eyes, mouth });
        field(P, locks.brow, { base: tone, tiles: hairField });
        for (const h of hands) hand(P, x + h.x * size, y + h.y * size, (h.size ?? 0.85) * size, { skin, r: h.r ?? 0, flip: h.flip, spread: h.spread, arm: h.arm });
      });
    },
  };
}
