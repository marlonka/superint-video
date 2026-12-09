/**
 * silent-film pictograms: counted figures in the manner of the picture statistics of the
 * twenties, one plain silhouette for one fixed quantity, set in rows, the last one cut where
 * the quantity ends. Each is drawn into a box `s` px wide with its foot on y; the fill is the
 * caller's. Kinds: person, house, bulb, car, factory, ship, tree.
 */
const P = (g, pts, x, y, s) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(x + a * s, y - b * s) : g.moveTo(x + a * s, y - b * s))); g.closePath(); g.fill(); };
const C = (g, cx, cy, r, x, y, s) => { g.beginPath(); g.arc(x + cx * s, y - cy * s, r * s, 0, Math.PI * 2); g.fill(); };

export const KINDS = {
  person(g, x, y, s) {
    C(g, 0.5, 0.86, 0.11, x, y, s);
    P(g, [[0.3, 0.72], [0.7, 0.72], [0.74, 0.36], [0.64, 0.36], [0.62, 0], [0.52, 0], [0.5, 0.3], [0.48, 0], [0.38, 0], [0.36, 0.36], [0.26, 0.36]], x, y, s);
  },
  house(g, x, y, s) {
    P(g, [[0.12, 0], [0.12, 0.5], [0.04, 0.5], [0.5, 0.92], [0.96, 0.5], [0.88, 0.5], [0.88, 0], [0.6, 0], [0.6, 0.3], [0.42, 0.3], [0.42, 0]], x, y, s);
    P(g, [[0.68, 0.72], [0.8, 0.72], [0.8, 0.86], [0.68, 0.86]], x, y, s);
  },
  bulb(g, x, y, s) {
    C(g, 0.5, 0.64, 0.3, x, y, s);
    P(g, [[0.32, 0.46], [0.68, 0.46], [0.62, 0.26], [0.38, 0.26]], x, y, s);
    P(g, [[0.38, 0.24], [0.62, 0.24], [0.62, 0.17], [0.38, 0.17]], x, y, s);
    P(g, [[0.38, 0.14], [0.62, 0.14], [0.58, 0.07], [0.42, 0.07]], x, y, s);
    P(g, [[0.45, 0.06], [0.55, 0.06], [0.52, 0.0], [0.48, 0.0]], x, y, s);
  },
  car(g, x, y, s) {
    P(g, [[0.02, 0.14], [0.02, 0.36], [0.2, 0.4], [0.3, 0.66], [0.66, 0.66], [0.74, 0.42], [0.96, 0.38], [0.98, 0.14]], x, y, s);
    C(g, 0.24, 0.13, 0.13, x, y, s); C(g, 0.76, 0.13, 0.13, x, y, s);
  },
  factory(g, x, y, s) {
    P(g, [[0.02, 0], [0.02, 0.5], [0.26, 0.68], [0.26, 0.5], [0.5, 0.68], [0.5, 0.5], [0.74, 0.68], [0.74, 0.96], [0.86, 0.96], [0.86, 0.5], [0.98, 0.5], [0.98, 0]], x, y, s);
  },
  ship(g, x, y, s) {
    P(g, [[0.0, 0.34], [1.0, 0.34], [0.86, 0.04], [0.12, 0.04]], x, y, s);
    P(g, [[0.2, 0.34], [0.78, 0.34], [0.78, 0.5], [0.2, 0.5]], x, y, s);
    P(g, [[0.32, 0.5], [0.44, 0.5], [0.44, 0.8], [0.32, 0.8]], x, y, s);
    P(g, [[0.54, 0.5], [0.66, 0.5], [0.66, 0.8], [0.54, 0.8]], x, y, s);
  },
  tree(g, x, y, s) {
    P(g, [[0.44, 0], [0.56, 0], [0.56, 0.2], [0.44, 0.2]], x, y, s);
    P(g, [[0.12, 0.2], [0.88, 0.2], [0.5, 0.62]], x, y, s);
    P(g, [[0.2, 0.46], [0.8, 0.46], [0.5, 0.82]], x, y, s);
    P(g, [[0.3, 0.68], [0.7, 0.68], [0.5, 0.98]], x, y, s);
  },
};
/** The pictogram kind a prop names (German or English), person if none fits. */
export function kindOf(v) {
  const k = String(v || '').trim().toLowerCase();
  const map = { mensch: 'person', menschen: 'person', person: 'person', people: 'person', haus: 'house', house: 'house', häuser: 'house', lampe: 'bulb', birne: 'bulb', glühbirne: 'bulb', bulb: 'bulb', lamp: 'bulb', auto: 'car', car: 'car', wagen: 'car', fabrik: 'factory', factory: 'factory', schiff: 'ship', ship: 'ship', baum: 'tree', tree: 'tree' };
  return map[k] || (KINDS[k] ? k : 'person');
}
/** One pictogram, cut at `part` (0–1) of its width. */
export function picto(g, kind, x, y, s, part = 1) {
  if (part <= 0) return;
  g.save();
  if (part < 1) { g.beginPath(); g.rect(x - s * 0.05, y - s * 1.1, s * part + s * 0.05, s * 1.2); g.clip(); }
  (KINDS[kind] || KINDS.person)(g, x, y, s);
  g.restore();
}
