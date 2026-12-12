/**
 * text-flash-cuts drawn frames: the few pictures that cut in between the words.
 *
 * Flat shapes in the two inks, no outlines around fills, no shading, no gradients: what is
 * lit is white, what is in shadow is black, and a thin line is the only grey a frame has.
 * Each picture is drawn into a box and returns SVG markup; `fg` is the ink it is drawn in and
 * `bg` the ground it stands on, so every picture works on the white card and, inverted, on
 * the black one. Anything that moves moves in held steps (pass `held(time)` from cuts.js),
 * a few drawings a second.
 *
 *   stairs(box, o)   a flight of steps in side view, with a handrail
 *   poles(box, o)    utility poles, sagging wires and crows sitting on them
 *   moon(cx, cy, r)  a full or a crescent moon
 *   windows(box, o)  a block of flats at night, one window lit, its blind coming down
 *   lamp(box, o)     a street lamp and its cone of light, with rain in the light
 *   clock(cx, cy, r) a wall clock whose second hand jumps
 *   nightPoles(box)  the poles in front of a big moon, in fg on the sky and in bg on the disc
 *
 * `motif(kind, box, o)` draws any of them by name; `MOTIFS` lists the names.
 */
import { random } from '/runtime/scene.js';

const r1 = v => Math.round(v * 10) / 10;
const pts = list => list.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');
const poly = (list, fill) => `<polygon points="${pts(list)}" fill="${fill}"/>`;
const circle = (cx, cy, r, fill, extra = '') => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Math.max(0, r))}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const line = (x1, y1, x2, y2, stroke, width, extra = '') => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${stroke}" stroke-width="${r1(width)}"${extra ? ' ' + extra : ''}/>`;
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;

// ---------------------------------------------------------------- stairs

/**
 * A flight of `n` steps in side view, filling the box: solid below its treads, a handrail on
 * balusters that stand at the treads' front edges. `down` runs from the top left to the
 * bottom right (else up). `built` (0…n) fills only the first steps; with `ghost` the rest
 * are drawn as a thin outline, waiting. `foot` keeps room under the lowest tread. Returns
 * { markup, treads }, the treads as [{ x, y, w }] (y the tread's top).
 */
export function stairs({ x, y, w, h }, { fg, n = 4, down = true, built = n, rail = true, top = 0.18, railHeight = 0.62, foot = 0, ghost = false } = {}) {
  const dx = w / n;
  const y0 = y + h * top, dy = (h * (1 - top) - foot) / Math.max(1, n - 1 + (foot > 0 ? 0 : 1));
  const treads = [];
  for (let i = 0; i < n; i++) {
    const k = down ? i : n - 1 - i;
    treads.push({ x: x + i * dx, y: y0 + k * dy, w: dx });
  }
  const shown = Math.max(0, Math.min(n, Math.floor(built)));
  const bottom = y + h + 2;
  const outline = count => {
    const list = [[treads[0].x, bottom]];
    for (let i = 0; i < count; i++) list.push([treads[i].x, treads[i].y], [treads[i].x + dx, treads[i].y]);
    list.push([treads[count - 1].x + dx, bottom]);
    return list;
  };
  const s = Math.min(dx, dy);
  const lw = Math.max(1.4, s * 0.02);
  let markup = '';
  if (ghost && shown < n) markup += `<polygon points="${pts(outline(n))}" fill="none" stroke="${fg}" stroke-width="${r1(lw)}"/>`;
  if (shown) markup += poly(outline(shown), fg);
  const railed = ghost ? n : shown;
  if (rail && railed > 0) {
    const rh = dy * railHeight + s * 0.3;
    // balusters at the front edge of each tread (its lower end when the flight runs down)
    const posts = treads.slice(0, railed).map(t => [down ? t.x + t.w * 0.9 : t.x + t.w * 0.1, t.y]);
    for (const [bx, by] of posts) markup += line(bx, by, bx, by - rh, fg, lw);
    if (posts.length > 1) {
      const [ax, ay] = posts[0], [bx, by] = posts[posts.length - 1];
      const k = (by - ay) / (bx - ax), ext = dx * 0.15;
      markup += line(ax - ext, ay - rh - k * ext, bx + ext, by - rh + k * ext, fg, lw * 2.2, 'stroke-linecap="round"');
    } else {
      const [ax, ay] = posts[0];
      markup += line(ax - dx * 0.3, ay - rh, ax + dx * 0.1, ay - rh, fg, lw * 2.2, 'stroke-linecap="round"');
    }
  }
  return { markup, treads };
}

// ---------------------------------------------------------------- poles and wires

/** A point on a sagging wire from a to b (a quadratic curve whose middle hangs `sag` lower). */
function wireAt(ax, ay, bx, by, sag, t) {
  const cx = (ax + bx) / 2, cy = (ay + by) / 2 + sag * 2;
  const u = 1 - t;
  return [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by];
}
const wirePath = (ax, ay, bx, by, sag) => `M${r1(ax)} ${r1(ay)} Q${r1((ax + bx) / 2)} ${r1((ay + by) / 2 + sag * 2)} ${r1(bx)} ${r1(by)}`;

/** A crow sitting on a wire at x, y (its feet), facing right (or left), `s` its size. */
function crow(x, y, s, fg, { left = false, look = 0 } = {}) {
  const f = left ? -1 : 1;
  const X = v => r1(x + v * s * f), Y = v => r1(y + v * s);
  // body, tail, head and beak in one silhouette; legs as two short lines
  const body = `M${X(-0.95)} ${Y(-0.42)} C${X(-0.6)} ${Y(-0.62)} ${X(-0.05)} ${Y(-1.02)} ${X(0.32)} ${Y(-1.02)}`
    + ` C${X(0.5)} ${Y(-1.32)} ${X(0.86)} ${Y(-1.34)} ${X(0.98)} ${Y(-1.12 + look)} L${X(1.32)} ${Y(-1.0 + look)} L${X(0.95)} ${Y(-0.94 + look * 0.6)}`
    + ` C${X(0.9)} ${Y(-0.7)} ${X(0.62)} ${Y(-0.28)} ${X(0.18)} ${Y(-0.2)} C${X(-0.2)} ${Y(-0.14)} ${X(-0.6)} ${Y(-0.26)} ${X(-0.95)} ${Y(-0.42)}`
    + ` L${X(-1.55)} ${Y(-0.18)} L${X(-1.42)} ${Y(-0.36)} Z`;
  return path(body, fg) + line(x + 0.05 * s * f, y - 0.22 * s, x - 0.02 * s * f, y, fg, Math.max(1, s * 0.07)) + line(x + 0.22 * s * f, y - 0.2 * s, x + 0.18 * s * f, y, fg, Math.max(1, s * 0.07));
}

/**
 * Utility poles against the sky: tapered posts with two cross-arms and their insulators, a
 * transformer, step bolts, wires hanging in parallel curves between the poles and off both
 * sides of the frame, two heavy cables lower down, crows sitting on the top wire. `at` lists
 * the poles' x as shares of the box; the poles reach from the box's foot to near its top.
 * `time` (held) makes the wires sway and the crows turn and shuffle. Returns markup.
 */
export function poles({ x, y, w, h }, { fg, time = 0, at = [0.2, 0.84], crows = 3, seed = 'poles' } = {}) {
  const U = h / 100;
  let back = '', front = '';
  const tops = at.map(a => ({ px: x + a * w, top: y + 5 * U }));
  const arms = [{ dy: 5, half: 15, pins: [-13, -5.5, 5.5, 13] }, { dy: 13, half: 12, pins: [-10.5, -4, 4, 10.5] }];
  const sway = Math.sin(time * 2.1) * 0.7 * U;
  for (const [n, { px, top }] of tops.entries()) {
    const bw = 2.3 * U, tw = 1.5 * U, bottom = y + h + 2;
    front += poly([[px - tw / 2, top - 1.2 * U], [px + tw / 2, top - 1.2 * U], [px + bw / 2, bottom], [px - bw / 2, bottom]], fg);
    for (const arm of arms) {
      const ay = top + arm.dy * U, half = arm.half * U;
      front += rect(px - half, ay, half * 2, 1.4 * U, fg);
      front += line(px - half * 0.5, ay + 1.3 * U, px - tw * 0.45, ay + 5.5 * U, fg, 0.55 * U);
      front += line(px + half * 0.5, ay + 1.3 * U, px + tw * 0.45, ay + 5.5 * U, fg, 0.55 * U);
      for (const p of arm.pins) {
        front += rect(px + p * U - 0.55 * U, ay - 2.4 * U, 1.1 * U, 2.4 * U, fg, `rx="${r1(0.35 * U)}"`);
        front += rect(px + p * U - 0.9 * U, ay - 1.9 * U, 1.8 * U, 0.45 * U, fg);
        front += rect(px + p * U - 0.8 * U, ay - 1.1 * U, 1.6 * U, 0.45 * U, fg);
      }
    }
    if (n === 0) {
      const ty = top + 20 * U;
      front += rect(px + 1.1 * U, ty, 6 * U, 10 * U, fg, `rx="${r1(1.1 * U)}"`);
      front += rect(px + 0.5 * U, ty + 1.8 * U, 1.4 * U, 0.9 * U, fg) + rect(px + 0.5 * U, ty + 7.4 * U, 1.4 * U, 0.9 * U, fg);
      for (let k = 0; k < 3; k++) front += rect(px + 2.2 * U + k * 1.6 * U, ty - 1.6 * U, 0.8 * U, 1.6 * U, fg);
    }
    for (const dy of [27, 31]) front += rect(px - 1.6 * U, top + dy * U - 0.4 * U, 3.2 * U, 1.3 * U, fg);
    for (let k = 0; k < 10; k++) {
      const sy = top + (42 + k * 5) * U, side = k % 2 ? 1 : -1;
      front += rect(side > 0 ? px + 0.5 * U : px - 2.3 * U, sy, 1.8 * U, 0.5 * U, fg);
    }
  }
  // the wires hang in parallel: one sag for all of them between the poles, one off each side
  const wires = [];
  const first = tops[0], last = tops[tops.length - 1];
  const sag = 8 * U + sway;
  for (const arm of arms) {
    for (const p of arm.pins) {
      const wy = dy => dy + arm.dy * U - 2.4 * U;
      for (let i = 0; i + 1 < tops.length; i++) {
        wires.push([tops[i].px + p * U, wy(tops[i].top), tops[i + 1].px + p * U, wy(tops[i + 1].top), sag, 0]);
      }
      wires.push([x - 0.35 * w, wy(first.top) + 6 * U, first.px + p * U, wy(first.top), sag * 0.9, 0]);
      wires.push([last.px + p * U, wy(last.top), x + w * 1.35, wy(last.top) + 7 * U, sag * 0.9, 0]);
    }
  }
  for (const dy of [27.4, 31.4]) {
    for (let i = 0; i + 1 < tops.length; i++) wires.push([tops[i].px, tops[i].top + dy * U, tops[i + 1].px, tops[i + 1].top + dy * U, sag * 1.5, 1]);
    wires.push([x - 0.35 * w, first.top + (dy + 9) * U, first.px, first.top + dy * U, sag * 1.2, 1]);
    wires.push([last.px, last.top + dy * U, x + 1.35 * w, last.top + (dy + 10) * U, sag * 1.2, 1]);
  }
  for (const [ax, ay, bx, by, sg, heavy] of wires) {
    back += `<path d="${wirePath(ax, ay, bx, by, sg)}" fill="none" stroke="${fg}" stroke-width="${r1(heavy ? 0.8 * U : 0.3 * U)}"/>`;
  }
  // crows on the top wire between the first two poles: they turn and shuffle in held steps
  if (crows > 0 && tops.length > 1) {
    const [ax, ay, bx, by, sg] = wires[0];
    const step = Math.floor(time * 1.25);
    for (let c = 0; c < crows; c++) {
      let t = 0.3 + c * 0.13 + random(seed, c) * 0.04;
      if (c === crows - 1 && step % 3 === 2) t += 0.04;
      const [cx, cy] = wireAt(ax, ay, bx, by, sg, t);
      const left = (Math.floor(step / (c + 1)) + c) % 2 === 1;
      front += crow(cx, cy - 0.1 * U, 4 * U, fg, { left, look: (step + c) % 4 === 1 ? 0.12 : 0 });
    }
  }
  return back + front;
}

// ---------------------------------------------------------------- moon

/** A moon: a disc, or a crescent when `phase` > 0 (cut by a disc of the ground). */
export function moon(cx, cy, r, { fg, bg, phase = 0, halo = false } = {}) {
  let markup = circle(cx, cy, r, fg);
  if (phase > 0) markup += circle(cx + r * (2 - phase * 1.4) * 0.5, cy - r * 0.16 * phase, r * (0.96 - phase * 0.04), bg);
  if (halo) markup += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r * 1.22)}" fill="none" stroke="${fg}" stroke-width="${r1(Math.max(1.2, r * 0.012))}"/>`;
  return markup;
}

// ---------------------------------------------------------------- windows

/**
 * A block of flats at night: a grid of windows drawn as thin frames, one of them lit (white
 * panes behind a black cross of glazing bars, a plant on the sill), its blind coming down
 * (`blind` 0…1). With `lit` -1 no window is lit. Returns markup.
 */
export function windows({ x, y, w, h }, { fg, bg, cols = 3, rows = 2, lit = 4, blind = 0, time = 0, gapX = 0.42, gapY = 0.55 } = {}) {
  const cw = w / (cols + (cols - 1) * gapX), ch = h / (rows + (rows - 1) * gapY);
  const s = Math.min(cw, ch);
  let markup = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + c * cw * (1 + gapX), wy = y + r * ch * (1 + gapY);
      const i = r * cols + c, lw = Math.max(1.4, s * 0.016);
      const sill = rect(wx - s * 0.06, wy + ch + s * 0.02, cw + s * 0.12, s * 0.035, fg);
      if (i !== lit) {
        markup += `<rect x="${r1(wx)}" y="${r1(wy)}" width="${r1(cw)}" height="${r1(ch)}" fill="none" stroke="${fg}" stroke-width="${r1(lw)}"/>` + sill;
        markup += line(wx + cw / 2, wy, wx + cw / 2, wy + ch, fg, lw);
        continue;
      }
      // the lit window: white panes, a black blind from the top, the glazing bars, a plant
      markup += rect(wx, wy, cw, ch, fg);
      const bh = ch * Math.max(0, Math.min(1, blind));
      if (bh > 0) {
        markup += rect(wx, wy, cw, bh, bg);
        markup += rect(wx, wy + bh - s * 0.03, cw, s * 0.03, bg);
        markup += line(wx + cw * 0.78, wy + bh, wx + cw * 0.78, wy + bh + s * 0.1, bg, lw) + circle(wx + cw * 0.78, wy + bh + s * 0.115, s * 0.018, bg);
      }
      const bar = s * 0.045;
      markup += rect(wx + cw / 2 - bar / 2, wy, bar, ch, bg) + rect(wx, wy + ch * 0.42 - bar / 2, cw, bar, bg);
      // the plant: a pot and leaves in silhouette, on the sill
      const px = wx + cw * 0.22, py = wy + ch;
      if (bh < ch * 0.97) {
        markup += poly([[px - s * 0.07, py], [px + s * 0.07, py], [px + s * 0.085, py - s * 0.1], [px - s * 0.085, py - s * 0.1]], bg);
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (k - 2) * 0.42, L = s * (0.17 + (k % 2) * 0.06);
          const tx = px + Math.cos(a) * L, ty = py - s * 0.1 + Math.sin(a) * L;
          markup += path(`M${r1(px)} ${r1(py - s * 0.1)} Q${r1(px + Math.cos(a - 0.5) * L * 0.6)} ${r1(py - s * 0.1 + Math.sin(a - 0.5) * L * 0.6)} ${r1(tx)} ${r1(ty)} Q${r1(px + Math.cos(a + 0.5) * L * 0.6)} ${r1(py - s * 0.1 + Math.sin(a + 0.5) * L * 0.6)} ${r1(px)} ${r1(py - s * 0.1)}Z`, bg);
        }
      }
      // A cat turns at the sound of the blind. Held poses keep the silhouette sharp.
      const turn = Math.floor(time * 1.5) % 4;
      const head = turn === 1 ? 2 : turn === 2 ? -2 : 0;
      const tail = turn === 1 ? 8 : turn === 2 ? 3 : 0;
      markup += `<g transform="translate(${r1(wx + cw * .74)},${r1(py)}) scale(${s / 100})" fill="${bg}">
        <path d="M-11 0 Q-13 -13 -5 -21 L5 -21 Q12 -13 11 0 Z"/>
        <path transform="translate(${head} 0)" d="M-10 -35 L-4 -30 Q0 -31 4 -30 L10 -35 L9 -22 Q0 -14 -9 -22 Z"/>
        <path d="M5 -2 Q18 1 17 -8 Q16 ${-17 - tail} 21 ${-13 - tail}" fill="none" stroke="${bg}" stroke-width="3" stroke-linecap="round"/>
      </g>`;
      markup += `<rect x="${r1(wx)}" y="${r1(wy)}" width="${r1(cw)}" height="${r1(ch)}" fill="none" stroke="${fg}" stroke-width="${r1(lw)}"/>` + sill;
    }
  }
  return markup;
}

// ---------------------------------------------------------------- lamp

/**
 * A street lamp in the dark: a crooked post whose head throws a cone of light onto the ground.
 * What stands in the light is black, the post outside it a thin white line. `on` false puts
 * the light out; `rain` draws streaks falling through the light at held `time`. The post
 * stands at `at` (share of the box width). Returns markup.
 */
export function lamp({ x, y, w, h }, { fg, bg, on = true, rain = true, time = 0, at = 0.5, seed = 'lamp' } = {}) {
  const U = h / 100;
  const px = x + w * at, foot = y + h, top = y + 10 * U;
  const hx = px + 16 * U, hy = top + 3 * U;        // the lamp head hangs off a crook
  const spread = Math.min(w * 0.42, 40 * U);
  const cone = [[hx - 3.2 * U, hy + 3 * U], [hx + 3.2 * U, hy + 3 * U], [hx + spread, foot - 4 * U], [hx - spread, foot - 4 * U]];
  let markup = '';
  const lw = Math.max(1.4, 0.45 * U);
  if (on) {
    markup += poly(cone, fg);
    markup += `<ellipse cx="${r1(hx)}" cy="${r1(foot - 4 * U)}" rx="${r1(spread * 1.04)}" ry="${r1(3.2 * U)}" fill="${fg}"/>`;
    if (rain) {
      // streaks fall through the light only: black on the white cone, clipped by it
      const step = Math.floor(time * 10);
      let streaks = '';
      for (let k = 0; k < 46; k++) {
        const sx = hx - spread + random(seed, k) * spread * 2;
        const sy = hy + ((random(seed, k + 100) * (foot - hy)) + step * 6.5 * U) % (foot - hy);
        streaks += line(sx, sy, sx - 0.9 * U, sy + 4.2 * U, bg, Math.max(1, 0.22 * U));
      }
      markup += `<clipPath id="cone-${seed}"><polygon points="${pts(cone)}"/></clipPath><g clip-path="url(#cone-${seed})">${streaks}</g>`;
    }
  }
  // the post: a thin white contour in the dark, a black silhouette where the light falls on it
  const postW = 1.6 * U, outline = `stroke="${fg}" stroke-width="${r1(lw)}"`;
  const post = (fill, extra = '') => rect(px - postW / 2, top + 6 * U, postW, foot - top - 6 * U, fill, extra)
    + rect(px - postW * 0.9, foot - 9 * U, postW * 1.8, 9 * U, fill, extra);
  markup += `<path d="M${r1(px)} ${r1(top + 7 * U)} C${r1(px)} ${r1(top - 2 * U)} ${r1(hx - 6 * U)} ${r1(top - 3 * U)} ${r1(hx)} ${r1(hy - 1 * U)}" fill="none" stroke="${fg}" stroke-width="${r1(1.1 * U)}"/>`;
  markup += post('none', outline);
  if (on) markup += `<clipPath id="post-${seed}"><polygon points="${pts(cone)}"/><ellipse cx="${r1(hx)}" cy="${r1(foot - 4 * U)}" rx="${r1(spread * 1.04)}" ry="${r1(3.2 * U)}"/></clipPath><g clip-path="url(#post-${seed})">${post(bg)}</g>`;
  // the head: a hood over a glass that is lit or dark
  markup += poly([[hx - 4.5 * U, hy + 0.5 * U], [hx + 4.5 * U, hy + 0.5 * U], [hx + 2.2 * U, hy - 2.2 * U], [hx - 2.2 * U, hy - 2.2 * U]], fg);
  markup += on ? rect(hx - 3.2 * U, hy + 0.5 * U, 6.4 * U, 2.6 * U, fg) : rect(hx - 3.2 * U, hy + 0.5 * U, 6.4 * U, 2.6 * U, 'none', `stroke="${fg}" stroke-width="${r1(lw)}"`);
  return markup;
}

// ---------------------------------------------------------------- clock

/**
 * A wall clock with a didone face: a ring, sixty minute ticks, the twelve hours in numerals of
 * the title type, three hands. The time is `hours`, `minutes` and `seconds`; the second hand
 * jumps from second to second.
 */
export function clock(cx, cy, r, { fg, bg, hours = 10, minutes = 8, seconds = 0, numerals = true } = {}) {
  let markup = circle(cx, cy, r, fg) + circle(cx, cy, r * 0.94, bg);
  markup += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r * 0.9)}" fill="none" stroke="${fg}" stroke-width="${r1(Math.max(1.2, r * 0.008))}"/>`;
  for (let k = 0; k < 60; k++) {
    const a = (k / 60) * Math.PI * 2, hour = k % 5 === 0;
    const r0 = r * (hour ? 0.8 : 0.845), r2 = r * 0.9, wdt = hour ? r * 0.022 : r * 0.009;
    markup += line(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0, cx + Math.sin(a) * r2, cy - Math.cos(a) * r2, fg, wdt);
  }
  if (numerals) {
    const size = r * 0.2;
    for (let k = 1; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 2, rr = r * 0.66;
      markup += `<text x="${r1(cx + Math.sin(a) * rr)}" y="${r1(cy - Math.cos(a) * rr + size * 0.37)}" class="serif" style="font-size:${r1(size)}px;font-weight:560" text-anchor="middle" fill="${fg}">${k}</text>`;
    }
  }
  const hand = (turn, len, back, wdt, tip) => {
    const a = turn * Math.PI * 2, sx = Math.sin(a), cy0 = -Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
    const P = (l, o) => [cx + sx * l + nx * o, cy + cy0 * l + ny * o];
    return poly([P(-back, -wdt / 2), P(len * 0.82, -wdt * 0.62), P(len, 0), P(len * 0.82, wdt * 0.62), P(-back, wdt / 2)], fg);
  };
  const s = Math.floor(seconds);
  markup += hand(((hours % 12) + minutes / 60) / 12, r * 0.5, r * 0.1, r * 0.075, 0);
  markup += hand((minutes + s / 60) / 60, r * 0.76, r * 0.12, r * 0.055, 0);
  markup += circle(cx, cy, r * 0.05, fg);
  const a = (s / 60) * Math.PI * 2;
  markup += line(cx - Math.sin(a) * r * 0.2, cy + Math.cos(a) * r * 0.2, cx + Math.sin(a) * r * 0.86, cy - Math.cos(a) * r * 0.86, fg, Math.max(1.4, r * 0.011));
  markup += circle(cx, cy, r * 0.022, bg);
  return markup;
}

// ---------------------------------------------------------------- poles under the moon

/**
 * Poles and wires in front of a big moon: drawn in `fg` against the sky and in `bg` where they
 * cross the disc, so they show on both. `moonAt` [x, y, r] as shares of the box (r of its
 * height).
 */
export function nightPoles(box, o = {}) {
  const { x, y, w, h } = box;
  const [mx, my, mr] = o.moonAt || [0.62, 0.3, 0.19];
  const cx = x + w * mx, cy = y + h * my, r = h * mr;
  const id = `moon-${String(o.seed || 'poles').replace(/[^a-z0-9-]/gi, '')}`;
  const P = fg => poles(box, { fg, time: o.time, seed: o.seed || 'poles', at: o.at, crows: o.crows ?? 3 });
  // A cut-paper horizon below the cables. The nearest black ridge
  // eats into a white one, so the snowcap follows the slope.
  const peaks = [[0,.82],[.12,.69],[.23,.86],[.36,.71],[.42,.8],[.59,.66],[.68,.74],[.78,.6],[.88,.75],[1,.64]];
  const first = peaks.map(([a,b]) => [x+a*w,y+b*h]);
  const cut = peaks.map(([a,b],i) => [x+a*w,y+(b+.046+(i%3)*.035)*h]);
  const foot = [[x+w,y+h],[x,y+h]];
  let ridge = poly([...first,...foot],o.fg) + poly([...cut,...foot],o.bg);
  for (let i=0;i<36;i++) {
    const px=x+w*(i+.3)/36, py=y+h, H=h*(.042+random('pine',i)*.112);
    ridge += poly([[px-.21*H,py],[px,py-H],[px+.21*H,py]],o.fg);
  }
  return ridge + moon(cx, cy, r, { fg: o.fg, bg: o.bg, halo: o.halo })
    + P(o.fg)
    + `<clipPath id="${id}"><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}"/></clipPath><g clip-path="url(#${id})">${P(o.bg)}</g>`;
}

// ---------------------------------------------------------------- by name

export const MOTIFS = ['stairs', 'poles', 'moon', 'windows', 'lamp', 'clock'];

/**
 * Any picture by name, filling a box: stairs, poles (with a moon behind them), moon,
 * windows, lamp or clock. `o` carries fg, bg and time (held). Unknown names draw nothing.
 */
export function motif(kind, box, o = {}) {
  const { x, y, w, h } = box;
  const s = Math.min(w, h);
  switch (String(kind || '').trim().toLowerCase()) {
    case 'stairs': return stairs(box, { fg: o.fg, n: 5, down: false }).markup;
    case 'poles': return nightPoles(box, o);
    case 'moon': return moon(x + w / 2, y + h / 2, s * 0.36, { fg: o.fg, bg: o.bg, phase: 0.55 });
    case 'windows': {
      // as many columns as keep the windows upright (about 5 : 8), one row when the box is flat
      const rows = o.rows ?? (h / w > 0.42 ? 2 : 1);
      const fitCols = Math.max(1, Math.round(((w / h) * (rows + (rows - 1) * 0.55) / 0.62 + 0.42) / 1.42));
      const cols = o.cols ?? Math.min(6, fitCols);
      return windows(box, { time: o.time, fg: o.fg, bg: o.bg, blind: o.blind ?? 0, cols, rows, lit: o.lit ?? (rows - 1) * cols + Math.max(0, cols - 2) });
    }
    case 'lamp': return lamp(box, { fg: o.fg, bg: o.bg, time: o.time, on: o.on ?? true, at: o.at ?? 0.35 });
    case 'clock': return clock(x + w / 2, y + h / 2, s * 0.42, { fg: o.fg, bg: o.bg, hours: o.hours ?? 10, minutes: o.minutes ?? 8, seconds: o.time ?? 0 });
    default: return '';
  }
}
