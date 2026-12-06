/**
 * What the projector casts on the ground of the model, drawn into the plan canvas (model.js, plate
 * centimetres): the ground in white light, the water, the green, the streets, what a line of light
 * has passed, words and the plate's legend. Colours are CSS colours; the plan is shown with
 * A.showPlan() once drawn. Buildings take their colours separately (A.paint). Every function draws
 * on the studio's plan (given A) or on a layer made with A.layer() (given that).
 */
import { PLATE, CITY, ERAS } from './city.js';

/**
 * The projector's colours: the ground of the plan (a little dimmer than the white on the buildings,
 * A.wash), the layers' own, white for words of light and a dark light for the legend.
 */
export const LIGHT = {
  ground: '#e4dfd6', water: '#3b78ff', green: '#45c96e', street: '#ffd04a', home: '#ff9a3c', work: '#9a6bff',
  public: '#ff4f7a', old: '#e9b949', new: '#ff5a1f', tower: '#35c6e0', line: '#ffffff', ink: '#3b3935',
};

/**
 * The layers a block can cast, by name: on the ground (water, green, streets) or on the buildings
 * (a test of each building), each in its colour. German names are understood too.
 */
export const LAYERS = {
  water: { ground: true, colour: LIGHT.water },
  green: { ground: true, colour: LIGHT.green },
  streets: { ground: true, colour: LIGHT.street },
  homes: { test: b => b.use === 'home', colour: LIGHT.home },
  work: { test: b => b.use === 'work', colour: LIGHT.work },
  public: { test: b => b.use === 'public', colour: LIGHT.public },
  old: { test: b => b.era === 0, colour: LIGHT.old },
  new: { test: b => b.era === ERAS - 1, colour: LIGHT.new },
  towers: { test: b => b.h > 4.5, colour: LIGHT.tower },
};
const ALIAS = {
  wasser: 'water', fluss: 'water', river: 'water', gruen: 'green', grun: 'green', parks: 'green', park: 'green', strassen: 'streets', street: 'streets', wege: 'streets',
  wohnen: 'homes', wohnungen: 'homes', home: 'homes', arbeit: 'work', gewerbe: 'work', jobs: 'work', oeffentlich: 'public', offentlich: 'public',
  alt: 'old', altbau: 'old', neu: 'new', neubau: 'new', tower: 'towers', hochhaeuser: 'towers', hochhauser: 'towers', tuerme: 'towers',
};
/** The name of the layer a word means (English or German), or ''. */
export function layerOf(word) {
  const k = String(word ?? '').trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  return LAYERS[k] ? k : ALIAS[k] || '';
}

// the plan to draw on: the studio's (given A) or a layer (given that)
const planOf = A => A.plan || A;

/** Fills the whole plate with a colour. */
export function fill(A, colour = LIGHT.ground) {
  const { ctx, N } = planOf(A);
  ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = colour; ctx.fillRect(0, 0, N, N); ctx.restore();
}

/** The plan of the city in white light: the ground a little dimmer than the houses, the streets a
 * little brighter than the yards, so the plan reads under the buildings. */
export function base(A, city, { k = .85, legendName = '' } = {}) {
  fill(A);
  streets(A, city, '#f3efe7', { w: 1.15 });
  ground(A, city, { k });
  if (legendName) legend(A, legendName);
}

/** The water and the parks in their colours, at strength k (0 .. 1) over what is there. */
export function ground(A, city, { water = LIGHT.water, green = LIGHT.green, k = 1, parks = true } = {}) {
  const pl = planOf(A), { ctx } = pl;
  ctx.save(); ctx.globalAlpha = k;
  if (water && city.water.length) { pl.path(city.water); ctx.fillStyle = water; ctx.fill(); }
  if (green && parks) for (const p of city.parks) { pl.path(p.poly); ctx.fillStyle = green; ctx.fill(); }
  ctx.restore();
}

/** The streets as bands of their width (scaled by w), in a colour, at strength k. */
export function streets(A, city, colour, { w = 1, k = 1, bridges = true } = {}) {
  const { ctx, S, P } = planOf(A);
  ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = colour; ctx.lineCap = 'butt';
  for (const s of city.streets) {
    if (s.wet && !bridges) continue;
    const a = P(s.a), b = P(s.b);
    ctx.lineWidth = s.w * S * w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  ctx.restore();
}

/** Draws with draw() only where dir · p < pos: the part a sweep along dir has passed. */
export function swept(A, dir, pos, draw) {
  const { ctx, P } = planOf(A), l = Math.hypot(dir[0], dir[1]) || 1, d = [dir[0] / l, dir[1] / l], n = [-d[1], d[0]];
  const far = PLATE * 3, at = (s, u) => P([d[0] * s + n[0] * u, d[1] * s + n[1] * u]);
  ctx.save(); ctx.beginPath();
  const q = [at(-far, -far), at(pos, -far), at(pos, far), at(-far, far)];
  q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.clip();
  draw(); ctx.restore();
}

/**
 * Words cast on the ground at [x, z]: size is the cap height in cm, angle the direction of the
 * baseline in degrees (0: along x). o: {font, weight, colour, spacing (em), align, k}.
 */
export function words(A, text, at, size, { angle = 0, font = 'Jost', weight = 500, colour = LIGHT.line, spacing = .08, align = 'center', k = 1, caps = true } = {}) {
  const { ctx, S, P } = planOf(A), [x, y] = P(at), px = size * S / .7;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle * Math.PI / 180); ctx.globalAlpha = k;
  ctx.font = `${weight} ${px}px "${font}"`; ctx.fillStyle = colour; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing * px}px`;
  const t = caps ? String(text).toUpperCase() : String(text);
  const wd = ctx.measureText(t).width;
  ctx.fillText(t, align === 'center' ? -wd / 2 : align === 'right' ? -wd : 0, 0);
  ctx.restore();
  return wd / S;
}

/**
 * The plate's legend along its front edge: the model's name on the left, a scale bar and a north
 * arrow on the right, all in dark light at strength k. per: metres a centimetre of the model stands
 * for (10 for the city at 1:1000); the bar takes a round length of 12 to 26 cm.
 */
export function legend(A, name, { k = 1, north = 0, per = 10 } = {}) {
  const { ctx, S, P } = planOf(A), y = CITY + (PLATE - CITY) / 2;
  if (!k) return;
  words(A, name, [-CITY, y], 1.05, { align: 'left', k, spacing: .14, colour: LIGHT.ink });
  // a round length for the bar, in black and white quarters
  const nice = [];
  for (let e = 0; e < 9; e++) for (const m of [1, 2, 2.5, 5]) nice.push(m * 10 ** e);
  const L = nice.find(v => v / per >= 12 && v / per <= 26) || 20 * per, B = L / per, x0 = CITY - 10 - B, bar = [x0, y - .3];
  ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = LIGHT.ink; ctx.strokeStyle = LIGHT.ink; ctx.lineWidth = .08 * S;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = P([bar[0] + i * B / 4, bar[1]]), w = B / 4 * S, h = .6 * S;
    if (i % 2 === 0) ctx.fillRect(ax, ay, w, h); else ctx.strokeRect(ax, ay, w, h);
  }
  ctx.restore();
  const say = v => (L >= 2000 ? `${(v / 1000).toLocaleString('de-DE')}` : `${v}`);
  [0, L / 2, L].forEach((m, i) => words(A, `${say(m)}${i === 2 ? (L >= 2000 ? ' km' : ' m') : ''}`, [x0 + i * B / 2, y + 1.3], .55, { k, spacing: .05, align: i === 2 ? 'left' : 'center', caps: false, colour: LIGHT.ink }));
  // a north arrow
  ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = LIGHT.ink;
  const c = [CITY - 4, y], r = 1.5, a = north * Math.PI / 180;
  const pt = (u, v) => P([c[0] + Math.sin(a) * v + Math.cos(a) * u, c[1] - Math.cos(a) * v + Math.sin(a) * u]);
  ctx.beginPath(); [pt(0, r), pt(r * .55, -r * .8), pt(0, -r * .35), pt(-r * .55, -r * .8)].forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.fill();
  ctx.restore();
  words(A, 'N', [c[0] - Math.sin(a) * -2.4, c[1] - Math.cos(a) * 2.4], .6, { k, spacing: 0, colour: LIGHT.ink });
}
