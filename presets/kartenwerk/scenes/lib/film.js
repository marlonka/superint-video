// The film: one map, one camera, and the plan's beats drawn on it in their order. Every value is
// a function of the frame, so seeking backwards shows the same picture as playing forwards.
import { projection } from './geo.js';
import { makeMap } from './map.js';
import * as ink from './ink.js';
import * as paper from './paper.js';
import { along, boil, boilSlot, bow, clamp, lerp, slap, smooth, spline, twos } from './util.js';
import { ransomAt, typeFrames } from './events.js';

const KINDS = ['paint', 'piece', 'tag', 'note', 'ransom', 'arrow', 'ring', 'cross', 'splash', 'title', 'sheet', 'custom'];
const RAD = Math.PI / 180;

/**
 * @param plan   {map, camera, beats} from scenes/plan.js
 * @param look   colours and font families (main.js reads them from kit/theme.css)
 * @param W, H   the frame in pixels
 */
export function makeFilm({ plan, look, W, H }) {
  const u = W / 1920;
  const P = projection(plan.map.bounds, plan.map.width || 7200);
  const map = makeMap(P, plan.map, look);
  const texture = paper.paperTexture(W, H);
  const layer = new OffscreenCanvas(W, H), lctx = layer.getContext('2d');
  let layerKey = '';
  const sprites = new Map(), layouts = new Map();

  // ------------------------------------------------------------ the plan, checked once
  const beats = plan.beats.map((b, i) => ({ ...b, id: b.id || `${b.kind}${i}` }));
  const byId = Object.fromEntries(beats.map(b => [b.id, b]));
  const fail = (b, text) => { throw new Error(`plan.js, beat "${b.id}": ${text}`); };
  for (const b of beats) {
    if (!KINDS.includes(b.kind)) fail(b, `unknown kind "${b.kind}". Kinds: ${KINDS.join(', ')}`);
    if (!Number.isFinite(b.at)) fail(b, '"at" must be a frame number (use cue("word"))');
    if (b.end != null && !(b.end > b.at)) fail(b, '"end" must come after "at"');
    if (b.kind === 'piece' && !(b.piece && b.piece.draw && b.piece.w && b.piece.h)) fail(b, 'needs "piece": {w, h, draw}');
    if (b.kind === 'arrow' && !(b.from && b.to)) fail(b, 'needs "from" and "to" as [lon, lat]');
    if (b.kind === 'paint' && !map.regions[b.region]) fail(b, `no region "${b.region}" in the plan's map.regions`);
    for (const ref of [b.on?.id, b.along?.id]) if (ref && byId[ref]?.kind !== 'arrow') fail(b, `"${ref}" is not the id of an arrow`);
    if (!['paint', 'arrow', 'title', 'sheet', 'custom'].includes(b.kind) && !b.pin && !b.screen && !b.on && !b.along) fail(b, 'needs a place: "pin": [lon, lat], "screen": [x, y] or "on": {id, t}');
  }

  // ------------------------------------------------------------ camera
  const fit = c => {
    const hw = W / 2 / (c.zoom * u), hh = H / 2 / (c.zoom * u);
    return { x: clamp(c.x, hw, map.width - hw), y: clamp(c.y, hh, map.height - hh), zoom: c.zoom };
  };
  const keys = plan.camera.map((k, i) => {
    if (W / (k.zoom * u) > map.width + 1 || H / (k.zoom * u) > map.height + 1) throw new Error(`plan.js, camera key ${i}: at zoom ${k.zoom} the frame shows more than the map holds. Widen map.bounds or zoom in.`);
    const [x, y] = P.project([k.lon, k.lat]);
    return { at: k.at, move: k.move ?? 22, ...fit({ x, y, zoom: k.zoom }) };
  });
  /** The camera on a frame: {x, y, zoom}, the map pixel in the middle of the frame. Stepped on twos. */
  function camera(frame) {
    const f = twos(frame);
    let s = keys[0];
    for (let i = 1; i < keys.length; i++) {
      const k = keys[i];
      if (f < k.at) break;
      const t = smooth((f - k.at) / k.move);
      if (t >= 1) { s = k; continue; }
      const zoom = Math.exp(lerp(Math.log(s.zoom), Math.log(k.zoom), t));
      // A straight flight: the way across the map goes with the height, so the target never swings past.
      const g = Math.abs(s.zoom - k.zoom) < 1e-6 ? t : (1 / s.zoom - 1 / zoom) / (1 / s.zoom - 1 / k.zoom);
      s = fit({ x: lerp(s.x, k.x, g), y: lerp(s.y, k.y, g), zoom });
      break;
    }
    return s;
  }
  const screenOf = (lonlat, cam) => { const [mx, my] = P.project(lonlat), z = cam.zoom * u; return [(mx - cam.x) * z + W / 2, (my - cam.y) * z + H / 2]; };

  // ------------------------------------------------------------ places and paths
  function trim(pts, a, b) {
    if (!a && !b) return pts;
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = len[len.length - 1];
    if (total <= a + b + 4) return pts;
    const out = [along(pts, a / total).slice(0, 2)];
    for (let i = 0; i < pts.length; i++) if (len[i] > a && len[i] < total - b) out.push(pts[i]);
    out.push(along(pts, 1 - b / total).slice(0, 2));
    return out;
  }
  /** An arrow's line on screen for this camera. */
  function pathOf(b, cam) {
    const pts = [b.from, ...(b.via || []), b.to].map(p => screenOf(p, cam));
    pts[0] = [pts[0][0] + (b.fromDx || 0) * u, pts[0][1] + (b.fromDy || 0) * u];
    const n = pts.length - 1;
    pts[n] = [pts[n][0] + (b.toDx || 0) * u, pts[n][1] + (b.toDy || 0) * u];
    const line = pts.length === 2 ? bow(pts[0], pts[1], b.bend ?? .18) : spline(pts);
    const gap = b.gap || [0, 0];
    return trim(line, gap[0] * u, gap[1] * u);
  }
  function placeOf(b, f, cam) {
    let p;
    if (b.along) {
      const t = smooth((f - b.along.start) / (b.along.frames ?? 30));
      p = along(pathOf(byId[b.along.id], cam), t).slice(0, 2);
    } else if (b.screen) p = [b.screen[0] * u, b.screen[1] * u];
    else if (b.on) p = along(pathOf(byId[b.on.id], cam), b.on.t ?? .5).slice(0, 2);
    else p = screenOf(b.pin, cam);
    return [p[0] + (b.dx || 0) * u, p[1] + (b.dy || 0) * u];
  }

  // ------------------------------------------------------------ the kinds
  const actors = [];
  const actor = (id, x, y, w, h) => actors.push({ id, x: x - w / 2, y: y - h / 2, w, h });

  const draw = {
    paint(ctx, b, f, frame, cam) {
      map.paint(ctx, cam, W, H, b.region, smooth((f - b.at + 2) / (b.sweep ?? 16)), b.id, b.from || 'south');
    },

    piece(ctx, b, f, frame, cam) {
      const st = slap(frame, b.at);
      if (!st) return;
      const scale = ((b.size || b.piece.h) / b.piece.h) * u * 1.1;
      let sp = sprites.get(b.piece);
      if (!sp || sp.scale !== scale) { sp = { scale, ...paper.cutout(b.piece, scale, b.id, look) }; sprites.set(b.piece, sp); }
      const [x, y] = placeOf(b, f, cam), bo = boil(b.id, frame);
      let wobble = 0;
      if (b.along) { const t = (f - b.along.start) / (b.along.frames ?? 30); if (t > 0 && t < 1) wobble = Math.sin((f - b.along.start) * .9) * (b.along.wobble ?? 4); }
      const w = sp.w / 1.1, h = sp.h / 1.1, lift = Math.max(st.lift, wobble ? .5 : 0);
      ctx.save();
      ctx.translate(x + bo.x * u, y + bo.y * u);
      ctx.rotate(((b.rot || 0) + bo.a + wobble) * RAD);
      ctx.scale(st.scale * (b.flip ? -1 : 1), st.scale);
      paper.shadow(ctx, u, lift);
      const top = b.anchor === 'bottom' ? -h + sp.m / 1.1 : -h / 2;
      ctx.drawImage(sp.canvas, -w / 2, top, w, h);
      ctx.restore();
      actor(b.id, x, y + top + h / 2, w - (2 * sp.m) / 1.1, h - (2 * sp.m) / 1.1);
    },

    tag(ctx, b, f, frame, cam) {
      const st = slap(frame, b.at);
      if (!st) return;
      const size = (b.size || 24) * u, sp = size * .14, text = String(b.text).toUpperCase();
      const [x, y] = placeOf(b, f, cam), bo = boil(b.id, frame);
      ctx.save();
      ctx.font = `700 ${size}px ${look.typer}`; ctx.letterSpacing = `${sp}px`;
      const tw = ctx.measureText(text).width - sp, w = tw + size * 1.25, h = size * 1.72;
      ctx.translate(x + bo.x * u, y + bo.y * u);
      ctx.rotate(((b.rot ?? -1.5) + bo.a) * RAD);
      ctx.scale(st.scale, st.scale);
      paper.sheet(ctx, w, h, b.paper === 'sheet' ? look.sheet : b.paper === 'ink' ? look.ink : look.yellow, b.id, u, st.lift, .6);
      ctx.fillStyle = b.paper === 'ink' ? look.sheet : look.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(text, -tw / 2, size * .36);
      ctx.restore();
      actor(b.id, x, y, w, h);
    },

    note(ctx, b, f, frame, cam) {
      if (f < twos(b.at)) return;
      const size = (b.size || 64) * u, lines = String(b.text).split('\n');
      const p = clamp((f - b.at + 2) / typeFrames(b.text, 1.3));
      const [x, y] = placeOf(b, f, cam), bo = boil(b.id, frame, 1.2, .35);
      ctx.save();
      ctx.font = `700 ${size}px ${look.marker}`;
      const w = Math.max(...lines.map(l => ctx.measureText(l).width)), h = size * 1.02 * (lines.length - 1) + size * .8;
      ctx.translate(x + bo.x * u, y + bo.y * u);
      ctx.rotate(((b.rot ?? -3) + bo.a) * RAD);
      ctx.translate(-w / 2, -h / 2 + size * .74);
      paper.note(ctx, lines, size, p, look, b.align || 'left');
      ctx.restore();
      actor(b.id, x, y, w, h);
    },

    ransom(ctx, b, f, frame, cam) {
      if (f < twos(b.at)) return;
      const size = (b.size || 96) * u, key = `${b.id}|${size}|${look.serif}`;
      let lay = layouts.get(key);
      if (!lay) { lay = paper.ransomLayout(ctx, b.text, size, b.id, look); layouts.set(key, lay); }
      const [x, y] = placeOf(b, f, cam);
      ctx.save();
      ctx.translate(x - lay.width / 2, y);
      ctx.rotate((b.rot || 0) * RAD);
      paper.ransom(ctx, lay, b.id, box => { const st = slap(frame, ransomAt(b.at, box.n, b.every)); return st && { ...st, ...boil(b.id + box.n, frame, 1, .5) }; }, u);
      ctx.restore();
      actor(b.id, x, y, lay.width, lay.height);
    },

    arrow(ctx, b, f, frame, cam) {
      if (f < twos(b.at)) return;
      const p = clamp((f - b.at + 2) / (b.draw ?? 12)), opts = { p, width: (b.width || 5.5) * u, seed: b.id, slot: boilSlot(frame), color: look.ink, dash: b.dashed ? [27 * u, 19 * u] : null };
      (b.head === false ? ink.stroke : ink.arrow)(ctx, pathOf(b, cam), { ...opts, head: 26 * u });
    },

    ring(ctx, b, f, frame, cam) {
      if (f < twos(b.at)) return;
      const c = placeOf(b, f, cam), rx = (b.rx || 70) * u, ry = (b.ry || b.rx || 70) * u;
      ink.stroke(ctx, ink.ringPoints(c, rx, ry, b.id, b.turn ?? -.6), { p: clamp((f - b.at + 2) / (b.draw ?? 12)), width: (b.width || 5.5) * u, seed: b.id, slot: boilSlot(frame), color: look.ink });
    },

    cross(ctx, b, f, frame, cam) {
      if (f < twos(b.at)) return;
      ink.cross(ctx, placeOf(b, f, cam), { p: clamp((f - b.at + 2) / (b.draw ?? 6)), size: (b.size || 20) * u, width: (b.width || 6) * u, seed: b.id, slot: boilSlot(frame), color: look.ink });
    },

    splash(ctx, b, f, frame, cam) {
      if (f < twos(b.at)) return;
      ink.splash(ctx, placeOf(b, f, cam), { p: clamp((f - b.at + 2) / (b.draw ?? 4)), r0: (b.r0 || 54) * u, r1: (b.r1 || 86) * u, count: b.count || 6, from: b.from ?? -2.6, to: b.to ?? -.5, width: 5.5 * u, seed: b.id, slot: boilSlot(frame), color: look.ink });
    },

    title(ctx, b, f, frame) {
      const st = slap(frame, b.at);
      if (!st) return;
      const cw = 560 * u, pad = 38 * u, bo = boil(b.id, frame, 1.2, .25);
      let size = 68 * u, lines;
      ctx.save();
      for (; ; size -= 3 * u) {
        ctx.font = `600 ${size}px ${look.serif}`;
        lines = b.lines || paper.wrap(ctx, b.text || '', cw - 2 * pad);
        if (size <= 34 * u || Math.max(...lines.map(l => ctx.measureText(l).width)) <= cw - 2 * pad) break;
      }
      const lh = size * 1.2, ch = pad * 1.5 + lines.length * lh + pad * .7;          // the card is as tall as its lines need
      const x = (b.x ?? 64) * u + cw / 2, y = (b.y ?? 58) * u + ch / 2;
      ctx.translate(x + bo.x * u, y + bo.y * u);
      ctx.rotate((-1.2 + bo.a) * RAD);
      ctx.scale(st.scale, st.scale);
      paper.sheet(ctx, cw, ch, look.sheet, b.id, u, st.lift);
      // Typed on, one letter a frame.
      let left = Math.max(0, f - b.at - 4 + 2);
      ctx.fillStyle = look.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      lines.forEach((line, i) => {
        const shown = line.slice(0, left);
        left = Math.max(0, left - line.length);
        ctx.fillText(shown, -cw / 2 + pad, -ch / 2 + pad * 1.5 + size * .86 + i * lh);
      });
      // The small yellow tag with the figure's number.
      const fig = slap(frame, b.at + 2);
      if (fig && b.fig !== false) {
        const ts = 22 * u, text = typeof b.fig === 'string' ? b.fig : `FIG. ${String(b.fig ?? 1).padStart(2, '0')}`;
        ctx.font = `700 ${ts}px ${look.typer}`; ctx.letterSpacing = `${ts * .14}px`;
        const tw = ctx.measureText(text).width - ts * .14, w = tw + ts * 1.3, h = ts * 1.75;
        ctx.translate(-cw / 2 + pad + w / 2 - 8 * u, -ch / 2 + 3 * u);
        ctx.rotate(-2.2 * RAD);
        ctx.scale(fig.scale, fig.scale);
        paper.sheet(ctx, w, h, look.yellow, b.id + 'fig', u, fig.lift, .6);
        ctx.fillStyle = look.ink;
        ctx.fillText(text, -tw / 2, ts * .36);
      }
      ctx.restore();
      actor(b.id, x, y, cw, ch);
    },

    sheet(ctx, b, f, frame) {
      const st = slap(frame, b.at);
      if (!st) return;
      const size = (b.size || 46) * u, rs = (b.wordSize || 92) * u, pad = 42 * u, bo = boil(b.id, frame, 1.2, .25);
      ctx.save();
      ctx.font = `900 ${size}px ${look.serif}`;
      const lines = b.line ? paper.wrap(ctx, b.line, 1180 * u) : [];
      const lw = Math.max(0, ...lines.map(l => ctx.measureText(l).width)), lh = size * 1.26;
      const key = `${b.id}|${rs}|${look.serif}`;
      let lay = layouts.get(key);
      if (!lay && b.word) { lay = paper.ransomLayout(ctx, b.word, rs, b.id, look); layouts.set(key, lay); ctx.font = `900 ${size}px ${look.serif}`; }
      const gapY = lines.length && lay ? 26 * u : 0, band = lay ? 24 * u : 0;
      const cw = Math.max(lw, lay ? lay.width : 0) + pad * 2, ch = pad * 1.7 + lines.length * lh + gapY + (lay ? lay.height + band : 0);
      const x = (b.x ?? 960) * u, y = H - (b.bottom ?? 64) * u - ch / 2;
      ctx.translate(x + bo.x * u, y + bo.y * u);
      ctx.rotate(((b.rot ?? .8) + bo.a) * RAD);
      ctx.scale(st.scale, st.scale);
      paper.sheet(ctx, cw, ch, look.sheet, b.id, u, st.lift);
      // The line is typed on, two letters a frame.
      let left = Math.max(0, (f - b.at - 2) * 2);
      ctx.fillStyle = look.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      lines.forEach((line, i) => {
        const shown = line.slice(0, left);
        left = Math.max(0, left - line.length);
        ctx.fillText(shown, -ctx.measureText(line).width / 2, -ch / 2 + pad * .85 + size * .86 + i * lh);
      });
      if (lay) {
        const wordAt = b.wordAt ?? b.at + 10, count = lay.boxes.length, cy = -ch / 2 + pad * .85 + lines.length * lh + gapY + lay.height / 2;
        const markAt = b.markAt ?? ransomAt(wordAt, count) + 4;
        // The highlighter runs under the word, so the letters lie on it.
        ink.highlighter(ctx, [-lay.width / 2 - 14 * u, cy + lay.height * .5 + 2 * u], [lay.width / 2 + 14 * u, cy + lay.height * .5 - 2 * u], { p: clamp((f - markAt + 2) / 8), width: 30 * u, color: look.yellow, seed: b.id });
        ctx.translate(-lay.width / 2, cy);
        paper.ransom(ctx, lay, b.id, box => slap(frame, ransomAt(wordAt, box.n)), u);
      }
      ctx.restore();
      actor(b.id, x, y, cw, ch);
    },

    custom(ctx, b, f, frame, cam) {
      b.draw(ctx, { frame, f, cam, u, W, H, look, screenOf: p => screenOf(p, cam), place: o => placeOf(o, f, cam), ink, paper, slot: boilSlot(frame) });
    },
  };

  // ------------------------------------------------------------ a frame
  /** Draws the frame and returns the boxes of its paper pieces for `superint-video review`. */
  function render(ctx, frame) {
    const f = twos(frame), cam = camera(frame);
    const key = `${cam.x}|${cam.y}|${cam.zoom}`;
    if (key !== layerKey) { map.draw(lctx, cam, W, H); layerKey = key; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(layer, 0, 0);
    actors.length = 0;
    const on = b => f >= twos(b.at) - 2 && (b.end == null || f < twos(b.end));
    const top = b => b.kind === 'title' || b.kind === 'sheet';
    for (const pass of [false, true]) for (const b of beats) {
      if (top(b) !== pass || !on(b)) continue;
      ctx.save();
      draw[b.kind](ctx, b, f, frame, cam);
      ctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(texture, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    paper.dust(ctx, W, H, boilSlot(frame), look.ink);
    return actors.slice();
  }

  return { render, camera, screenOf, projection: P, map };
}
