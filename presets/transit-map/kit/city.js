/**
 * The invented city every block draws from: five lines on a grid of 48 × 32 steps (a ring and
 * four lines across it, three of them meeting at the main station), a river from the north
 * that turns south through the centre, and two parks. No real network, place or line colours
 * are copied; a block may rename the stations or bring its own definition.
 */

/** The line colours, in the order the lines are numbered. */
export const LINES = ['#e0442e', '#2a5db0', '#1d9566', '#f0a91c', '#8c4a9e', '#1b9db5', '#e46f9a', '#8f8a2a'];

export const CITY = {
  bounds: [-1, -1, 50, 34],
  // where the printed sheet was folded
  folds: { x: [16.5, 32.5], y: [18.5] },
  lines: [
    {
      id: '1', colour: LINES[0], pts: [[2, 20], [6, 16], [40, 16], [44, 12], [47, 12]],
      stops: [
        { name: 'Westend', at: [2, 20] }, { name: 'Lindenhof', at: [8, 16] }, { name: 'Westtor', at: [11, 16] },
        { name: 'Stadtpark', at: [15, 16] }, { name: 'Theater', at: [21, 16] }, { name: 'Hauptbahnhof', at: [24, 16] },
        { name: 'Brückenplatz', at: [27, 16] }, { name: 'Messe', at: [33, 16] }, { name: 'Osttor', at: [37, 16] },
        { name: 'Gartenstadt', at: [42, 14] }, { name: 'Ostpark', at: [47, 12] },
      ],
    },
    {
      id: '2', colour: LINES[1], pts: [[24, 1], [24, 27], [27, 30], [34, 30]],
      stops: [
        { name: 'Nordheide', at: [24, 1] }, { name: 'Nordtor', at: [24, 6] }, { name: 'Rathaus', at: [24, 9] },
        { name: 'Markt', at: [24, 13] }, { name: 'Hauptbahnhof', at: [24, 16] }, { name: 'Südstadt', at: [24, 20] },
        { name: 'Südtor', at: [24, 26] }, { name: 'Gewerbepark', at: [30, 30] }, { name: 'Flughafen', at: [34, 30] },
      ],
    },
    {
      id: '3', colour: LINES[2], pts: [[2, 1], [9, 1], [36, 28], [46, 28]],
      stops: [
        { name: 'Waldheim', at: [2, 1] }, { name: 'Mühlenweg', at: [12, 4] }, { name: 'Lindenallee', at: [15, 7] },
        { name: 'Universität', at: [19, 11] }, { name: 'Hauptbahnhof', at: [24, 16] }, { name: 'Kanal', at: [30, 22] },
        { name: 'Hafentor', at: [32.5, 24.5] }, { name: 'Werft', at: [40, 28] }, { name: 'Hafen', at: [46, 28] },
      ],
    },
    {
      id: '4', name: 'Ringlinie', colour: LINES[3], pts: [[24, 6], [32, 6], [37, 11], [37, 20], [31, 26], [16, 26], [11, 21], [11, 11], [16, 6], [24, 6]],
      stops: [
        { name: 'Nordtor', at: [24, 6] }, { name: 'Sternwarte', at: [29, 6] }, { name: 'Zoo', at: [34, 8] },
        { name: 'Osttor', at: [37, 16] }, { name: 'Hafentor', at: [32.5, 24.5] }, { name: 'Südtor', at: [24, 26] },
        { name: 'Südpark', at: [18, 26] }, { name: 'Klinikum', at: [12, 22] }, { name: 'Westtor', at: [11, 16] },
        { name: 'Lindenallee', at: [15, 7] },
      ],
    },
    {
      id: '5', colour: LINES[4], pts: [[18, 31], [18, 19], [29, 8], [29, 1]],
      stops: [
        { name: 'Südhafen', at: [18, 31] }, { name: 'Südpark', at: [18, 26] }, { name: 'Am Kanal', at: [18, 22] },
        { name: 'Theater', at: [21, 16] }, { name: 'Markt', at: [24, 13] }, { name: 'Domplatz', at: [26, 11] },
        { name: 'Sternwarte', at: [29, 6] }, { name: 'Nordufer', at: [29, 1] },
      ],
    },
  ],
  rivers: [{ pts: [[40, -4], [40, 5], [28, 17], [28, 36]], w: 1.5, name: 'Silberbach', label: [32.9, 12.1, -45] }],
  lakes: [],
  parks: [
    { pts: [[13, 17.6], [17.6, 17.6], [17.6, 21], [13, 21], [13, 17.6]] },
    { pts: [[40, 2], [46, 2], [46, 7], [40, 7], [40, 2]] },
  ],
};

/** A line's two ends, for the legend ("Westend – Ostpark"); a loop is a ring. */
/** What the legend says for a line: its own name, or its two ends ("Westend – Ostpark"). */
export const legendOf = (net, L) => L.name || (endsOf(net, L) || []).join(' – ');
export function endsOf(net, L) {
  if (L.R.closed) return null;
  const a = L.stops[0], b = L.stops[L.stops.length - 1];
  const name = sp => (net.byName ? [...net.stations].find(s => s.at[0] === sp.at[0] && s.at[1] === sp.at[1])?.name : sp.name) || sp.name;
  return [name(a), name(b)];
}
