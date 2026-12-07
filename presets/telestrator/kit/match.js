// The match, made in code: two teams of our own, their kits, and one move played out in metres
// on a pitch of 105 × 68 m (x along the length, Blau attacking +x; z across, −34 the near
// touchline under the main camera; y up). Players named in the move follow keys; the rest hold
// their team's shape around the ball. Everything is tabulated once at 30 samples a second, so a
// frame is a lookup: positions, speeds, headings, the stride's phase, kicks, the ball.
import { clamp, mix, hash, keyed, TAU } from './m.js';

export const PITCH = { L: 105, W: 68, hx: 52.5, hz: 34, goal: 3.66, bar: 2.44 };

/** The teams: names, kits (shirt, trim, shorts, socks) and the keepers' kits. Never a real club. */
export const TEAMS = {
  B: {
    name: 'Blau', short: 'Blau', color: '#2456e8',
    kit: { shirt: '#2456e8', trim: '#ffffff', shorts: '#f3f5f8', socks: '#2456e8', number: '#ffffff' },
    keeper: { shirt: '#8b5cf6', trim: '#1c1240', shorts: '#2a1d5c', socks: '#8b5cf6', number: '#ffffff' },
  },
  W: {
    name: 'Weiß', short: 'Weiß', color: '#eef0f2',
    kit: { shirt: '#eef0ec', trim: '#18213a', shorts: '#18213a', socks: '#eef0ec', number: '#18213a' },
    keeper: { shirt: '#24272e', trim: '#9aa3b2', shorts: '#24272e', socks: '#24272e', number: '#d7dbe2' },
  },
};

/** Roles by shirt number, as an analyst says them. */
export const ROLES = {
  B: { 1: 'Torwart', 2: 'Rechtsverteidiger', 3: 'Linksverteidiger', 4: 'Innenverteidiger', 5: 'Innenverteidiger', 6: 'Sechser', 7: 'Rechtsaußen', 8: 'Achter', 9: 'Mittelstürmer', 10: 'Zehner', 11: 'Linksaußen' },
  W: { 1: 'Torwart', 2: 'Rechtsverteidiger', 3: 'Linksverteidiger', 4: 'Innenverteidiger', 5: 'Innenverteidiger', 6: 'Sechser', 7: 'rechtes Mittelfeld', 8: 'Achter', 9: 'Stürmer', 10: 'Stürmer', 11: 'linkes Mittelfeld' },
};

const SKIN = ['#f0c8a6', '#dfab84', '#c58a61', '#9c6b48', '#6f4a33', '#4b3326'];
const HAIR = ['#17100c', '#2d1e15', '#4a3121', '#77542f', '#c8a268', '#0b0b0b'];
const BOOTS = ['#121418', '#f2f3f5', '#ff6b2c', '#b9c2cc', '#121418'];

/**
 * The default move, "Konter": Weiß lose the ball in midfield, Blau's 6 wins it, the 10 turns and
 * plays the 11 through the gap behind Weiß's right-back, the 11 cuts it back and the 9 scores at
 * the near post. Keys are [t, x, z]; events carry the ball.
 */
export const KONTER = {
  name: 'Konter',
  clock: [61, 12],
  length: 13,
  score: [0, 0],
  ball0: [-6.3, -3.5],
  base: {
    B1: [-47.5, -1], B2: [-14, -24], B3: [-11, 23], B4: [-22, -8.5], B5: [-22.5, 7.5], B8: [-1, -10],
    W6: [-3, 3.5], W7: [-4.5, 21], W9: [-16, 4], W11: [0.5, -22],
  },
  keys: {
    B6: [[-1, -7, -.5], [0, -8, -1], [.35, -8.9, -3.4], [.6, -9.4, -4.9], [1.3, -9.2, -4.6], [2.5, -6.5, -2.5], [4.5, .5, -1], [7, 10, 0], [10, 14, 1], [13, 15, 1]],
    W8: [[-1, -4.5, -2], [0, -6, -3.3], [.2, -6.4, -3.6], [.8, -7, -4.4], [1.6, -6.2, -3], [3, -1, -1], [5, 8, 0], [7.5, 16, 1], [13, 18, 1.5]],
    W10: [[-1, -11.5, -8], [0, -12.5, -7.5], [.6, -13, -7.2], [1.5, -12, -6.5], [4, -6, -4], [8, 2, -2], [13, 4, -1.5]],
    B10: [[-1, 2.5, 11], [0, 2, 10], [1, 1.2, 9.6], [1.6, .9, 9.3], [2.1, .6, 9.1], [2.8, 4.8, 9.6], [3.5, 9.3, 10.4], [4.3, 13.5, 10], [6, 22, 7.5], [8, 30, 4], [10, 36, 0], [13, 40, -4]],
    B11: [[-1, 13, 24.5], [0, 13.5, 24], [1.5, 14.5, 23.3], [2.4, 18, 21.2], [3, 21.8, 19.8], [3.5, 25.2, 18.8], [4, 28.6, 17.8], [4.6, 32.4, 16.8], [5.3, 37.6, 15], [6.1, 43.2, 12.4], [6.6, 44.6, 11.3], [7.5, 45.6, 7], [9.5, 47, -6], [12, 48.5, -16], [13, 49, -19]],
    B9: [[-1, 15, .5], [0, 16, .2], [1.5, 18, -.5], [3, 22.5, -1.8], [4, 27, -2.6], [5.2, 34.5, -2.6], [5.9, 39.5, -2], [6.4, 43, -1.2], [6.7, 44.2, -.8], [7.1, 45.6, -1.6], [8.5, 47.5, -9], [10.5, 49.5, -18], [13, 50.5, -25]],
    B7: [[-1, 13, -24], [0, 13.5, -24.2], [2, 17, -24], [4, 26, -22], [5.5, 34, -18.5], [6.6, 40.5, -14], [7.5, 44, -12], [9.5, 47.5, -13.5], [12, 49.5, -20], [13, 50, -22]],
    W2: [[-1, 10, 22.8], [0, 11.5, 22.4], [1.2, 12, 22], [2, 12.5, 21.6], [3, 14.8, 20.6], [3.5, 16.8, 20], [4.6, 23, 18.4], [5.5, 29.5, 16.4], [6.1, 34.5, 14.2], [6.8, 38.5, 10.8], [8, 41, 8.5], [13, 42, 7.5]],
    W5: [[-1, 23, 7.5], [0, 23.5, 7.4], [2, 24, 8], [3.5, 25, 8.8], [4.6, 29, 10.5], [5.6, 34.5, 9.5], [6.4, 39.5, 6.4], [7, 42, 3.8], [8.5, 43, 2.5], [13, 43.5, 2]],
    W4: [[-1, 23, -7], [0, 23.5, -7.2], [2, 24, -6.5], [3.5, 25.5, -5.2], [4.6, 29.5, -4.2], [5.6, 35, -3.6], [6.2, 39.5, -3], [6.7, 42.6, -2.7], [7.2, 44, -3], [9, 44.5, -4], [13, 44.5, -4.5]],
    W3: [[-1, 19, -21], [0, 19.5, -21.5], [3, 21.5, -18], [5, 30, -13.5], [6.5, 37, -9.5], [8, 39, -9], [13, 40, -9.5]],
    W1: [[-1, 48.5, 0], [0, 48.6, 0], [3, 48.8, 1.2], [4.6, 49.2, 2.8], [5.6, 49.8, 3.2], [6.2, 50.4, 1.4], [6.6, 50.6, .4], [6.85, 50.7, .2], [7.3, 51, 1.9], [8, 51, 2.2], [13, 50.5, 1]],
  },
  // who has the ball, and how it travels between them. A pass ends at the receiver's feet at
  // `arrive` (or at `at` [x, z] when it is cut out by `cut`).
  events: [
    { type: 'carry', by: 'W8', t: -1, until: .2 },
    { type: 'pass', from: 'W8', to: 'W10', t: .2, arrive: .6, cut: 'B6', label: 'Fehlpass' },
    { type: 'carry', by: 'B6', t: .6, until: 1.3, label: 'Ballgewinn' },
    { type: 'pass', from: 'B6', to: 'B10', t: 1.3, arrive: 2.1, label: 'Pass ins Zentrum' },
    { type: 'carry', by: 'B10', t: 2.1, until: 3.5, label: 'Aufdrehen' },
    { type: 'pass', from: 'B10', to: 'B11', t: 3.5, arrive: 4.6, kind: 'through', label: 'Steilpass' },
    { type: 'carry', by: 'B11', t: 4.6, until: 6.1, label: 'Tempodribbling' },
    { type: 'pass', from: 'B11', to: 'B9', t: 6.1, arrive: 6.65, kind: 'cutback', label: 'Rückpass' },
    { type: 'shot', by: 'B9', t: 6.7, arrive: 7.05, to: [52.7, .75, 2.5], goal: true, label: 'Tor' },
  ],
  poses: {
    W1: [{ type: 'dive', t: 6.85, side: 1 }],
    B9: [{ type: 'celebrate', t: 7.2 }],
    B11: [{ type: 'celebrate', t: 7.6 }],
    B7: [{ type: 'celebrate', t: 8 }],
  },
  stop: 7.2, // after the goal the team shapes stop moving
};

const DT = 1 / 30;

export class Match {
  constructor(move = KONTER) {
    this.move = move;
    this.T0 = -1.5; this.T1 = move.length + 1;
    this.ids = [];
    for (const team of ['B', 'W']) for (let no = 1; no <= 11; no++) this.ids.push(team + no);
    this.look = Object.fromEntries(this.ids.map((id, i) => [id, lookOf(id, i)]));
    this.kicks = {};
    for (const e of move.events) {
      if (e.type === 'pass') (this.kicks[e.from] ||= []).push({ t: e.t, leg: hash(e.t, 3) < .7 ? 1 : -1, power: e.kind === 'through' ? .8 : .65 });
      if (e.type === 'shot') (this.kicks[e.by] ||= []).push({ t: e.t, leg: 1, power: 1 });
      if (e.cut) (this.kicks[e.cut] ||= []).push({ t: e.arrive, leg: -1, power: .45 });
    }
    this._tabulate();
  }

  // ------------------------------------------------------------ the tables


  _keyPos(id, t) {
    const k = this.move.keys[id];
    return k ? keyed(k, t) : null;
  }

  _tabulate() {
    const n = Math.ceil((this.T1 - this.T0) / DT) + 1, mv = this.move;
    this.n = n;
    // the ball first, from the keyed carriers alone (shape players never touch it)
    const ball = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const b = this._ballAt(this.T0 + i * DT); ball.set(b, i * 3); }
    // the ball as the shapes see it: an average over the last 1.2 s
    const bs = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      let sx = 0, sz = 0, w = 0;
      for (let k = 0; k <= 12; k++) { const j = Math.max(0, i - k * 3), q = 1 - k / 14; sx += ball[j * 3] * q; sz += ball[j * 3 + 2] * q; w += q; }
      bs[i * 2] = sx / w; bs[i * 2 + 1] = sz / w;
    }
    const iStop = Math.round((mv.stop - this.T0) / DT), b0 = mv.ball0;
    this.tab = {};
    for (const [ix, id] of this.ids.entries()) {
      const P = new Float32Array(n * 2);
      if (mv.keys[id]) {
        for (let i = 0; i < n; i++) { const p = keyed(mv.keys[id], this.T0 + i * DT); P[i * 2] = p[0]; P[i * 2 + 1] = p[1]; }
      } else {
        const base = mv.base[id] || [0, 0], gk = id.endsWith('1') && id.length === 2;
        const kx = gk ? .14 : id[0] === 'B' ? .5 : .45, kz = gk ? .05 : .3;
        const tgt = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) {
          const j = Math.min(i, iStop);
          tgt[i * 2] = base[0] + kx * (bs[j * 2] - b0[0]) + Math.sin(this.T0 + i * DT + hash(ix, 7) * 9) * .25;
          tgt[i * 2 + 1] = base[1] + kz * (bs[j * 2 + 1] - b0[1]);
        }
        // inertia: a player reaches a moving target about 0.8 s late
        for (let i = 0; i < n; i++) {
          let sx = 0, sz = 0, w = 0;
          for (let k = 0; k <= 8; k++) { const j = Math.max(0, i - k * 3), q = 1 - k / 10; sx += tgt[j * 2] * q; sz += tgt[j * 2 + 1] * q; w += q; }
          P[i * 2] = sx / w; P[i * 2 + 1] = sz / w;
        }
      }
      // speed, heading and the stride's phase, integrated from the start
      const S = new Float32Array(n), H = new Float32Array(n), PH = new Float32Array(n);
      let ph = hash(ix, 11) * TAU, prevH = null;
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);
        const vx = (P[b * 2] - P[a * 2]) / ((b - a) * DT), vz = (P[b * 2 + 1] - P[a * 2 + 1]) / ((b - a) * DT);
        const v = Math.hypot(vx, vz); S[i] = v;
        let h;
        if (v > .9) h = Math.atan2(vz, vx);
        else { const bx = ball[i * 3] - P[i * 2], bz = ball[i * 3 + 2] - P[i * 2 + 1]; h = Math.atan2(bz, bx); }
        if (prevH !== null) { while (h - prevH > Math.PI) h -= TAU; while (h - prevH < -Math.PI) h += TAU; h = prevH + (h - prevH) * (v > .9 ? .35 : .12); }
        H[i] = h; prevH = h;
        if (i > 0) ph += TAU * v * DT / (2 + .32 * v);
        PH[i] = ph;
      }
      this.tab[id] = { P, S, H, PH };
    }
    this.ball = ball;
  }

  _idx(t) { const f = clamp((t - this.T0) / DT, 0, this.n - 1.001); const i = Math.floor(f); return [i, f - i]; }

  /** Position [x, z] of player `id` at t. */
  pos(id, t) {
    const T = this.tab[id]; if (!T) return null;
    const [i, f] = this._idx(t);
    return [mix(T.P[i * 2], T.P[i * 2 + 2], f), mix(T.P[i * 2 + 1], T.P[i * 2 + 3], f)];
  }

  /** Ball [x, y, z] at t. */
  ballAt(t) {
    const [i, f] = this._idx(t), B = this.ball;
    return [mix(B[i * 3], B[i * 3 + 3], f), mix(B[i * 3 + 1], B[i * 3 + 4], f), mix(B[i * 3 + 2], B[i * 3 + 5], f)];
  }

  /** The smoothed ball the cameras follow (the last 1.2 s weighted). */
  ballSmooth(t, span = 1.2) {
    let sx = 0, sz = 0, w = 0;
    for (let k = 0; k <= 12; k++) { const q = 1 - k / 14, b = this.ballAt(t - k * span / 12); sx += b[0] * q; sz += b[2] * q; w += q; }
    return [sx / w, sz / w];
  }

  /** Everything on the pitch at time t. */
  at(t) {
    const [i, f] = this._idx(t), mv = this.move;
    const players = this.ids.map(id => {
      const T = this.tab[id];
      const x = mix(T.P[i * 2], T.P[i * 2 + 2], f), z = mix(T.P[i * 2 + 1], T.P[i * 2 + 3], f);
      const kicks = (this.kicks[id] || []).filter(k => t > k.t - .45 && t < k.t + .5);
      const poses = (mv.poses[id] || []).filter(p => t >= p.t - .1);
      return {
        id, team: id[0], no: +id.slice(1), x, z, speed: mix(T.S[i], T.S[i + 1], f), heading: mix(T.H[i], T.H[i + 1], f),
        phase: mix(T.PH[i], T.PH[i + 1], f), kick: kicks[0] || null, pose: poses[poses.length - 1] || null, look: this.look[id], t,
      };
    });
    return { t, players, ball: this.ballAt(t), clock: this.clock(t), score: this.score(t) };
  }

  /** The match clock at t, "61:24". */
  clock(t) {
    const s = Math.max(0, Math.floor(this.move.clock[0] * 60 + this.move.clock[1] + t));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  /** The score at t (the move's goal counts once the ball is over the line). */
  score(t) {
    const s = this.move.score.slice();
    for (const e of this.move.events) if (e.type === 'shot' && e.goal && t >= e.arrive) s[e.by[0] === 'B' ? 0 : 1]++;
    return s;
  }

  /** A player's path from t0 to t1, [[x, z], …] every `step` seconds. */
  path(id, t0, t1, step = .1) {
    const out = [], n = Math.max(1, Math.ceil((t1 - t0) / step));
    for (let k = 0; k <= n; k++) out.push(this.pos(id, t0 + (t1 - t0) * k / n));
    return out;
  }

  /** The ball's path from t0 to t1, [[x, y, z], …]. */
  ballPath(t0, t1, step = .05) {
    const out = [], n = Math.max(1, Math.ceil((t1 - t0) / step));
    for (let k = 0; k <= n; k++) out.push(this.ballAt(t0 + (t1 - t0) * k / n));
    return out;
  }

  /** The move's events, in order. */
  get events() { return this.move.events; }

  /** The first event of player `id` (as carrier, passer or shooter) at or after t. */
  eventOf(id, t = -Infinity) {
    return this.move.events.find(e => (e.by === id || e.from === id) && e.t >= t - 1e-6) || null;
  }

  /** The pass or shot in flight from `from` (to `to`, if given). */
  passOf(from, to) {
    return this.move.events.find(e => (e.type === 'pass' && e.from === from && (!to || e.to === to)) || (e.type === 'shot' && e.by === from && !to)) || null;
  }

  // ------------------------------------------------------------ the ball

  _ballAt(t) {
    const evs = this.move.events;
    let k = 0;
    for (let i = 0; i < evs.length; i++) if (t >= evs[i].t) k = i;
    const e = evs[k], prev = evs[k - 1];
    if (e.type === 'carry') {
      const p = this._dribble(e.by, Math.min(t, e.until), e.t);
      // take the ball over from where the pass ended
      if (prev && prev.type === 'pass' && t < e.t + .25) {
        const b = this._passEnd(prev), u = clamp((t - e.t) / .25);
        return [mix(b[0], p[0], u), .11, mix(b[2], p[2], u)];
      }
      return p;
    }
    if (e.type === 'pass') {
      const a = this._dribble(e.from, e.t, this._carryStart(e.from, e.t)), b = this._passEnd(e);
      if (t >= e.arrive) return b;
      const u = clamp((t - e.t) / (e.arrive - e.t)), s = u * (1.3 - .3 * u);
      const lift = e.kind === 'cutback' ? .35 : e.kind === 'through' ? .15 : .05;
      return [mix(a[0], b[0], s), .11 + Math.sin(Math.PI * u) * lift, mix(a[2], b[2], s)];
    }
    if (e.type === 'shot') {
      const a = prev && prev.type === 'pass' ? this._passEnd(prev) : this._dribble(e.by, e.t, e.t - .05), g = e.to;
      if (t < e.arrive) {
        const u = clamp((t - e.t) / (e.arrive - e.t));
        return [mix(a[0], g[0], u), mix(.11, g[1], u) + Math.sin(Math.PI * u) * .25, mix(a[2], g[2], u)];
      }
      // into the net, then it drops and lies there
      const d = t - e.arrive, q = clamp(d / .3);
      return [g[0] + 1.5 * q, Math.max(.11, g[1] - 4.9 * Math.max(0, d - .1) ** 2), g[2] + .3 * q];
    }
    return [0, .11, 0];
  }

  _passEnd(e) {
    const who = e.cut || e.to, end = this._keyPos(who, e.arrive) || [0, 0], h = this._keyHeading(who, e.arrive);
    return [end[0] + Math.cos(h) * .45, .11, end[1] + Math.sin(h) * .45];
  }

  _carryStart(id, t) {
    let s = null;
    for (const e of this.move.events) if (e.type === 'carry' && e.by === id && e.t <= t) s = e.t;
    return s ?? t;
  }

  _keyHeading(id, t) {
    const a = this._keyPos(id, t - .1), b = this._keyPos(id, t + .1);
    if (!a || !b) return 0;
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  /** The ball at a carrier's feet: touched ahead every 0.45 s, then caught up with. */
  _dribble(id, t, t0) {
    const p = this._keyPos(id, t) || [0, 0], h = this._keyHeading(id, t);
    const a = this._keyPos(id, t - .1), b = this._keyPos(id, t + .1);
    const v = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) / .2 : 0;
    const ph = (((t - t0) / .45) % 1 + 1) % 1;
    const ahead = .35 + (v > 2 ? (.4 + .5 * (1 - ph)) * Math.min(1, v / 6) : .05);
    return [p[0] + Math.cos(h) * ahead, .11, p[1] + Math.sin(h) * ahead];
  }
}

/** A player's look: skin, hair, height, boots; keepers wear their own kit. */
function lookOf(id, i) {
  const team = id[0], no = +id.slice(1), T = TEAMS[team];
  const r = k => hash(i + 1, k);
  return {
    kit: no === 1 ? T.keeper : T.kit,
    skin: SKIN[Math.floor(r(1) * SKIN.length)],
    hair: HAIR[Math.floor(r(2) * HAIR.length)],
    style: r(3) < .2 ? 'buzz' : r(3) < .8 ? 'short' : 'curly',
    height: 1.74 + r(4) * .17,
    boots: BOOTS[Math.floor(r(5) * BOOTS.length)],
    gloves: no === 1,
    seed: i + 1,
  };
}

/** Parses "B11" or "Blau 11" or "11" (Blau) into an id. */
export function idOf(s, team = 'B') {
  const m = String(s ?? '').trim().match(/^([BWbw]|blau|weiß|weiss)?\s*(\d{1,2})$/i);
  if (!m) return null;
  const t = m[1] ? (m[1][0].toUpperCase() === 'W' ? 'W' : 'B') : team;
  const no = clamp(+m[2], 1, 11);
  return t + no;
}

export const roleOf = id => ROLES[id[0]][+id.slice(1)] || '';
