// Whole sculptures that more than one scene sets up. The helix: one slat per value, laid round a brass
// spindle like the treads of a spiral stair, each as long as its value, on a turned walnut base.
import { Geo, box, lathe, discProfile } from './forms.js';
import { M, lin } from './m.js';

export const parseValues = s => String(s).split(/[;,\s]+/).map(Number).filter(v => Number.isFinite(v) && v >= 0);

const SLAT_H = .55, GAP = .08, ROD = .45, BASE_H = 1.6;

// S: the studio; vals: the values (bottom to top); hi: the painted slat (index) or -1.
export function helix(S, vals, { hi = -1, longest = 24, shortest = 4, paint = '#8e4632' } = {}) {
  const n = Math.max(1, vals.length), max = Math.max(...vals, 1e-6);
  const len = vals.map(v => shortest + (longest - shortest) * v / max);
  const slats = len.map((L, i) => {
    const mat = i === hi ? { kind: 'painted', rough: .55, axis: 'x' } : i % 4 === 3 ? { kind: 'maple', rough: .45, axis: 'x' } : { kind: 'walnut', rough: .4, axis: 'x' };
    return S.mesh(box(new Geo(), [ROD * .3, 0, -.85], [ROD * .3 + L, SLAT_H, .85], mat, { ch: .07, footH: .2, aoFoot: .8, col: i === hi ? lin(paint) : undefined }), { seed: i * .37 + .1 });
  });
  const H = BASE_H + n * (SLAT_H + GAP);
  const rod = S.mesh(lathe(new Geo(), discProfile(ROD, H + 1.6, .12), { kind: 'brass', rough: .22 }, { seg: 28, aoFoot: .9 }));
  const baseR = 6.5;
  const base = S.mesh(lathe(new Geo(), discProfile(baseR, BASE_H, .25), { kind: 'walnut', rough: .38, axis: 'x' }, { seg: 64, aoFoot: .85, footH: .6 }), { seed: 4.2 });
  const angle = (i, open, turns, spin) => spin + open * turns * Math.PI * 2 * i / Math.max(1, n - 1);
  return {
    n, len, H, baseR, slats, rod, base,
    // open: 0 all slats in one pile, 1 the whole turn; spin: the turntable (radians); lift: the whole
    // sculpture raised (cm), for scenes that set it down
    pose(open, turns, spin, model = M.id()) {
      slats.forEach((m, i) => { m.model = M.mul(model, M.mul(M.T(0, BASE_H + .02 + i * (SLAT_H + GAP), 0), M.RY(angle(i, open, turns, spin)))); });
      rod.model = model; base.model = model;
    },
    // points for fit(): the base and the ends of the slats when fully open
    points(turns, spin) {
      const P = [[-baseR, 0, -baseR], [baseR, 0, baseR], [-baseR, 0, baseR], [baseR, 0, -baseR], [0, H + 1.6, 0]];
      len.forEach((L, i) => {
        const a = angle(i, 1, turns, spin), y = BASE_H + i * (SLAT_H + GAP), r = L + ROD * .3;
        P.push([Math.cos(a) * r, y, -Math.sin(a) * r], [Math.cos(a) * r, y + SLAT_H, -Math.sin(a) * r]);
      });
      return P;
    },
  };
}
