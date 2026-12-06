/**
 * satellite-briefing: the land. Every place here is invented and generated in code; nothing is a
 * photograph or a map tile. One valley, 64 km across, from a glacier under the peaks in the
 * north-west down to a delta on the sea in the south-east: the glacier and the lake that grows
 * where it melts back, a gorge, a valley with a village, forested hills, a plain of fields with a
 * market town, a port town at the mouth, the delta with its marshes, a lagoon behind a sand bar.
 * This file only holds the land's skeleton (the river's line with its valley, the other
 * streams, the roads, the towns, the glacier's history); earth.js grows the height, the cover,
 * the water and the light from it on the graphics card.
 *
 *   import { VALLEY } from './land.js';
 *   S.earth(VALLEY)            // see earth.js
 *   VALLEY.at.port             // [x, y] km of a named place, for cameras and marks
 *
 * x runs east and y north, in kilometres from the middle of the map.
 */
import { clamp } from './m.js';

/** Centripetal-free Catmull-Rom through points [[x, y, ...attrs]], about every `step` km. */
function spline(pts, step = 0.5) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const row = p1.map((_, d) => d < 2
        ? 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)
        : p1[d] + (p2[d] - p1[d]) * t);
      out.push(row);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

/** Adds arclength (km) as column `at` of every row. */
function measure(rows) {
  let s = 0;
  return rows.map((r, i) => {
    if (i) s += Math.hypot(r[0] - rows[i - 1][0], r[1] - rows[i - 1][1]);
    return [...r, s];
  });
}

// The river from the glacier's head to the delta's apex:
// x, y (km), valley floor (m), valley half width (km), channel half width (m), meander amplitude (m), meander wavelength (m)
const MAIN = [
  [-25.6, 27.4, 3120, 1.25, 4, 0, 900],
  [-22.6, 25.9, 2880, 1.4, 4, 0, 900],
  [-20.7, 23.3, 2560, 1.5, 4, 0, 900],
  [-19.9, 20.3, 2230, 1.45, 5, 0, 900],
  [-18.4, 17.5, 1800, 1.35, 6, 0, 900],
  [-16.5, 15.5, 1640, 1.3, 6, 0, 900],
  [-14.5, 13.9, 1650, 1.25, 6, 0, 900],
  [-12.9, 12.5, 1716, 1.05, 7, 0, 900],
  [-11.2, 9.4, 1330, 0.75, 9, 6, 500],
  [-9.0, 6.3, 990, 0.85, 11, 12, 600],
  [-6.3, 3.2, 720, 1.0, 13, 30, 700],
  [-3.3, -0.1, 430, 1.05, 16, 60, 900],
  [0.2, -3.0, 225, 1.3, 22, 160, 1300],
  [4.0, -5.7, 120, 1.6, 28, 260, 1600],
  [8.0, -8.5, 62, 1.8, 34, 330, 1800],
  [11.4, -11.6, 26, 1.8, 38, 300, 1800],
  [13.9, -14.5, 7, 1.6, 42, 170, 1500],
  [15.6, -16.6, 2.5, 1.4, 46, 60, 1200],
];

// The lake that the glacier leaves behind fills its basin between these points of the river.
const LAKE = { from: 4, to: 7, level: 1705, depth: 85 };

// Where the glacier's snout was, by year (index into MAIN plus a fraction, then km up or down).
const SNOUT = [[1850, 7, 0.7], [1920, 7, 0.1], [1960, 6, 0.6], [1990, 6, 0.15], [2005, 5, 0.6], [2025, 4, 0.25], [2050, 3, 0.4], [2100, 2, 0.2]];

// Other water: the delta's arms (from the apex to the sea) and three side streams.
// Each is a line of [x, y, half width m].
const ARMS = [
  [[15.6, -16.6, 34], [16.6, -18.4, 30], [17.5, -20.3, 26], [18.3, -22.6, 22]],
  [[15.6, -16.6, 30], [17.4, -17.3, 26], [19.4, -18.1, 22], [21.4, -18.8, 18]],
  [[15.6, -16.6, 24], [15.7, -18.6, 20], [15.3, -20.8, 17], [14.6, -23.0, 14]],
  [[16.6, -18.4, 14], [18.6, -19.6, 12], [20.2, -21.0, 10]],
];
const STREAMS = [
  [[-1.0, 9.5, 5], [-2.0, 6.5, 6], [-2.6, 3.4, 7], [-3.0, 0.9, 8], [-3.3, -0.1, 8]],
  [[7.5, 3.0, 5], [6.4, 0.2, 6], [5.4, -2.6, 7], [4.0, -5.6, 8]],
  [[-17.5, 3.5, 4], [-14.0, 2.0, 5], [-10.5, 2.8, 6], [-8.0, 2.6, 7], [-6.2, 3.1, 8]],
  [[-4.0, -18.0, 4], [-0.5, -15.5, 5], [3.5, -13.2, 6], [7.5, -11.8, 7], [11.4, -11.6, 8]],
];
// Roads: [x, y, half width m]
const ROADS = [
  [[-13.9, 11.3, 4], [-12.2, 9.4, 4], [-10.2, 7.6, 5], [-8.1, 5.0, 5], [-6.6, 2.5, 6], [-4.2, -0.4, 7], [-1.6, -2.8, 8], [1.6, -4.6, 8], [4.6, -6.4, 8], [8.0, -9.0, 8], [10.8, -11.9, 8], [13.0, -13.5, 8]],
  [[13.0, -13.5, 7], [15.6, -12.0, 7], [18.6, -9.8, 7], [22.0, -7.3, 7], [26.0, -4.4, 7], [31.8, -0.4, 7]],
  [[-31.8, -12.2, 7], [-22.0, -11.0, 7], [-12.0, -9.6, 7], [-4.0, -9.8, 7], [2.0, -5.4, 7]],
  [[2.0, -5.4, 5], [3.0, -1.0, 5], [5.8, 4.0, 5], [8.4, 9.0, 5], [12.0, 14.0, 5]],
];
// Towns: x, y (km), radius (km), street grid turn (rad), oldest core (year), how fast it grew
const TOWNS = [
  [13.0, -13.3, 1.75, 0.62, 1250, 1.0],
  [2.1, -4.9, 0.95, -0.32, 1300, 0.8],
  [-6.3, 2.2, 0.42, 0.82, 1400, 0.5],
  [6.8, -11.6, 0.36, 0.18, 1500, 0.6],
  [-3.9, -9.9, 0.38, -0.62, 1500, 0.6],
  [-12.6, -10.2, 0.33, 0.05, 1500, 0.6],
  [22.2, -7.0, 0.32, 0.64, 1600, 0.7],
];

function build() {
  const main = measure(spline(MAIN, 0.45));
  // s of the control points: the spline passes through them
  const sAt = MAIN.map(c => {
    let best = 0, bd = 1e9;
    main.forEach(r => { const d = Math.hypot(r[0] - c[0], r[1] - c[1]); if (d < bd) { bd = d; best = r[7]; } });
    return best;
  });
  // the meander's phase, so its wavelength can change along the river
  let th = 0;
  main.forEach((r, i) => { if (i) th += (r[7] - main[i - 1][7]) * 1000 / r[6] * Math.PI * 2; r.push(th); });
  const snout = SNOUT.map(([y, i, f]) => [y, sAt[i] + f * (sAt[i + 1] - sAt[i] || 1)]);
  const lines = [...ARMS, ...STREAMS].map(l => spline(l, 0.4));
  const roads = ROADS.map(l => spline(l, 0.4));
  const at = {
    head: MAIN[0].slice(0, 2), glacier: MAIN[2].slice(0, 2), lake: MAIN[5].slice(0, 2), gorge: MAIN[8].slice(0, 2),
    village: TOWNS[2].slice(0, 2), mouth: MAIN[12].slice(0, 2), market: TOWNS[1].slice(0, 2), port: TOWNS[0].slice(0, 2),
    apex: MAIN[17].slice(0, 2), delta: [17.6, -19.4], lagoon: [21.0, -12.6], fields: [-2.0, -11.0], hills: [4.0, 4.0], peaks: [-21.0, 14.5],
  };
  return {
    size: 64, rect: [-32, -32, 32, 32],
    main, sAt, lake: { ...LAKE, s0: sAt[LAKE.from], s1: sAt[LAKE.to] }, snout, lines, roads, towns: TOWNS, at,
    /** Where the glacier's snout is (km along the river) in a year. */
    snoutAt(year) {
      const k = snout.findIndex(r => r[0] >= year);
      if (k <= 0) return k === 0 ? snout[0][1] : snout[snout.length - 1][1];
      const [y0, s0] = snout[k - 1], [y1, s1] = snout[k];
      return s0 + (s1 - s0) * clamp((year - y0) / (y1 - y0));
    },
    /**
     * The valley glacier's outline in a year, as an analyst would trace it: points [x, y] (km)
     * down one side from the head to the snout and back up the other.
     */
    glacierOutline(year, step = 0.08) {
      const sn = this.snoutAt(year);
      const shrink = 1 - 0.3 * clamp((year - 1850) / 250);
      const left = [], right = [];
      for (let k = 1; k < main.length; k++) {
        const r = main[k], q = main[k - 1];
        if (r[7] > sn) break;
        if (left.length && r[7] - left[left.length - 1][2] < step) continue;
        const dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1;
        const w = 0.64 * r[3] * shrink * Math.sqrt(clamp((sn - r[7]) / 1.1));
        left.push([r[0] - dy / l * w, r[1] + dx / l * w, r[7]]);
        right.push([r[0] + dy / l * w, r[1] - dx / l * w, r[7]]);
      }
      const tip = this.alongRiver(sn);
      return [...left.map(p => [p[0], p[1]]), tip, ...right.reverse().map(p => [p[0], p[1]])];
    },
    /** A polygon's area (km²). */
    area(pts) {
      let a = 0;
      for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; a += x0 * y1 - x1 * y0; }
      return Math.abs(a) / 2;
    },
    /** The point on the river `s` km from the glacier's head. */
    alongRiver(s) {
      const k = Math.max(1, main.findIndex(r => r[7] >= s));
      const a = main[k - 1], b = main[k] || a, t = clamp((s - a[7]) / ((b[7] - a[7]) || 1));
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    },
  };
}

/** The valley, built once. */
export const VALLEY = build();
