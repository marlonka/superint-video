// Places for the diorama, written with world.js: houses, a well, a market stall, lamps, trees, and the
// village they make on its terraces, with a road out of it, a stream with a bridge, a pond and a clearing
// at the edge of the wood. Front faces look south (+z), toward the camera's usual side.
import { LAMP } from './world.js';
import { hash2 } from './m.js';

const WIN = [0, 0, 16, 20], DOOR = [0, 0, 16, 28];

// A house: footprint [x, x + w] × [z, z + d] on the ground there. mat: plaster (with a timber frame),
// planks or brick; roof: roof, slate or thatch; floors: 1 or 2; door: x offset of the door from x.
export function house(D, x, z, { w = 5, d = 4, mat = 'plaster', roof = 'roof', floors = 1, door = null, chimney = true, axis = 'x', boxes = true, lit = .9, smoke = true } = {}) {
  const y = D.heightAt(x + w / 2, z + d / 2), wallH = floors === 2 ? 4.4 : 2.8, rh = axis === 'x' ? d * .55 : w * .55;
  D.box([x - .08, y, z - .08], [x + w + .08, y + .45, z + d + .08], { top: 'brick', side: 'brick' });
  D.box([x, y + .45, z], [x + w, y + wallH, z + d], { side: mat });
  // the timber frame of a plaster house
  if (mat === 'plaster') {
    const beam = (a, b) => D.box(a, b, { top: 'timber', side: 'timber' });
    for (const [bx, bz] of [[x, z + d], [x + w, z + d], [x, z], [x + w, z]]) beam([bx - .1, y + .45, bz - .1], [bx + .1, y + wallH, bz + .1]);
    beam([x - .06, y + wallH - .22, z + d - .02], [x + w + .06, y + wallH, z + d + .1]);
    if (floors === 2) beam([x - .06, y + 2.45, z + d - .02], [x + w + .06, y + 2.65, z + d + .1]);
    for (const ex of [x - .1, x + w - .02]) beam([ex, y + wallH - .22, z], [ex + .12, y + wallH, z + d]);
  }
  // door, step, windows and their flower boxes
  const dx = x + (door ?? Math.floor(w / 2) - .5) + .5;
  D.decal(dx, y + .45, z + d, 1, 1.75, 's', 'door', DOOR);
  D.box([dx - .65, y, z + d], [dx + .65, y + .2, z + d + .4], { top: 'flags', side: 'brick' });
  const rows = floors === 2 ? [y + 1.0, y + 2.95] : [y + 1.0];
  for (const wy of rows) for (let wx = x + 1; wx < x + w - .5; wx += 1.6) {
    if (Math.abs(wx - dx) < 1.2 && wy < y + 2) continue;
    D.decal(wx, wy, z + d, 1, 1.25, 's', 'window', WIN, { glow: lit });
    if (boxes) {
      D.box([wx - .55, wy - .2, z + d], [wx + .55, wy - .02, z + d + .22], { top: 'dirt', side: 'timber' });
      const fl = ['flower-red', 'flower-yellow', 'flower-white', 'flower-violet'][Math.floor(hash2(wx, wy) * 4)];
      for (const o of [-.3, 0, .3]) D.sprite(fl, wx + o, z + d + .11, { y: wy - .02, scale: .8, cast: false });
    }
  }
  // Deep, overhanging sills with short return brackets catch the raking sun.
  for (const wy of rows) {
    D.box([x - .08, wy + 1.25, z + d], [x + w + .08, wy + 1.38, z + d + .17], { top: 'timber', side: 'timber' });
    for (const end of [x + .06, x + w - .2]) {
      D.box([end, wy - .74, z + d], [end + .14, wy + 1.25, z + d + .09], { top: 'timber', side: 'timber' });
    }
  }
  for (const [face, fx] of [['e', x + w], ['w', x]]) for (const wy of rows) D.decal(fx, wy, z + d / 2, 1, 1.25, face, 'window', WIN, { glow: lit });
  D.gable(x, z, x + w, z + d, y + wallH, rh, { axis, roof, wall: mat === 'plaster' ? 'plaster' : mat });
  if (chimney) {
    const cx = x + w * .72, cz = z + d * .3, top = y + wallH + rh + .9;
    D.box([cx - .35, y + wallH, cz - .35], [cx + .35, top, cz + .35], { top: 'cliff', side: 'brick' });
    D.box([cx - .45, top - .25, cz - .45], [cx + .45, top, cz + .45], { top: 'cliff', side: 'brick' });
    if (smoke) D.smoke([cx, top + .1, cz]);
  }
  return { x, z, w, d, y, top: y + wallH + rh, door: [dx, y, z + d] };
}

// A street lamp with its light (glows by night).
export function lamp(D, x, z, { color = LAMP, radius = 7 } = {}) {
  const y = D.heightAt(x, z);
  D.sprite('lamppost', x, z, { lamp: true, glow: 1.6 });
  D.light([x, y, z + .02], color, radius, { lamp: true, halo: .9, power: 2.4, up: 2.42 });
}
// A fire that burns day and night: campfire, brazier or torch.
export function fire(D, kind, x, z, { radius = 7, strength = 1 } = {}) {
  const y = D.heightAt(x, z), hy = { campfire: .45, brazier: 1.15, torch: 1.05 }[kind];
  D.sprite(kind, x, z, { fps: 9, unlit: true, glow: 1.3 });
  D.light([x, y, z + .05], '#ff9a4a', radius, { lamp: false, flicker: .22, halo: .9 * strength, k: .35, power: 2.2, up: hy + .3 });
  return [x, y + hy, z];
}
export function well(D, x, z) {
  const y = D.heightAt(x, z);
  D.box([x - .8, y, z - .8], [x + .8, y + .8, z + .8], { top: 'timber', side: 'brick' });
  for (const px of [x - .75, x + .55]) D.box([px, y + .8, z - .1], [px + .2, y + 2.3, z + .1], { top: 'timber', side: 'timber' });
  D.box([x - .75, y + 2.0, z - .06], [x + .75, y + 2.12, z + .06], { side: 'timber' });
  D.gable(x - .95, z - .7, x + .95, z + .7, y + 2.3, .7, { axis: 'x', roof: 'slate', wall: 'timber', over: .15 });
}
// A market stall: a table of planks under a striped awning, goods on and around it.
export function stall(D, x, z, { w = 3 } = {}) {
  const y = D.heightAt(x, z);
  D.box([x, y, z], [x + w, y + .9, z + 1.1], { top: 'planks', side: 'planks' });
  for (const px of [x + .05, x + w - .2]) for (const pz of [z + .05, z + 1.4]) D.box([px, y, pz], [px + .14, y + 2.2, pz + .14], { top: 'timber', side: 'timber' });
  D.gable(x - .1, z - .2, x + w + .1, z + 1.8, y + 2.1, .45, { axis: 'x', roof: 'awning', wall: 'timber', over: .25 });
  D.sprite('barrel', x - .5, z + .8); D.sprite('sack', x + w + .45, z + .9); D.sprite('sack', x + w + .2, z + 1.4, { scale: .85 });
  D.box([x + .3, y + .9, z + .25], [x + 1.1, y + 1.4, z + .85], { top: 'crate', side: 'crate' });
  D.sprite('bush2', x + 1.9, z + .55, { y: y + .9, scale: .55, cast: false });
}
// A footbridge over a stream along z.
export function bridge(D, x0, x1, z, y) {
  D.box([x0, y, z - .9], [x1, y + .22, z + .9], { top: 'planks', side: 'timber' });
  for (const px of [x0 + .2, (x0 + x1) / 2, x1 - .4]) for (const pz of [z - .95, z + .75]) D.box([px, y - 1.2, pz], [px + .2, y + 1.1, pz + .2], { top: 'timber', side: 'timber' });
  for (const pz of [z - .95, z + .75]) D.box([x0, y + .85, pz + .02], [x1, y + .98, pz + .16], { top: 'timber', side: 'timber' });
}
// Trees scattered over a rectangle, kept off cells where keep(x, z) is false.
export function grove(D, [x0, z0, x1, z1], n, seed = 1, { kinds = ['oak', 'oak2', 'pine', 'oak'], keep = () => true, scale = [.9, 1.25] } = {}) {
  let placed = 0;
  for (let i = 0; i < n * 6 && placed < n; i++) {
    const x = x0 + hash2(i, seed) * (x1 - x0), z = z0 + hash2(seed, i * 1.7) * (z1 - z0);
    if (!keep(x, z)) continue;
    const kind = kinds[Math.floor(hash2(i * 3.1, seed + 2) * kinds.length)];
    D.sprite(kind, x, z, { scale: scale[0] + hash2(i, seed + 5) * (scale[1] - scale[0]), sway: .05, flip: hash2(i, seed + 7) > .5 });
    placed++;
  }
}
// Grass, flowers and stones over a rectangle (no shadows, a little sway).
export function scatter(D, [x0, z0, x1, z1], n, seed = 3, { keep = () => true, kinds = ['grass0', 'grass1', 'grass2', 'grass0', 'flower-yellow', 'flower-white', 'flower-red', 'grass1', 'flower-violet', 'fern'] } = {}) {
  for (let i = 0; i < n; i++) {
    const x = x0 + hash2(i * 1.3, seed) * (x1 - x0), z = z0 + hash2(seed * 1.9, i * 2.1) * (z1 - z0);
    if (!keep(x, z)) continue;
    const kind = kinds[Math.floor(hash2(i * 7.7, seed) * kinds.length)];
    D.sprite(kind, x, z, { cast: false, sway: kind.startsWith('grass') || kind === 'fern' ? .02 : .012, flip: hash2(i, seed) > .5 });
  }
}

// The village: a cobbled square with a well and a stall, houses round it, a terrace and a wooded ridge
// behind, a road out to the east and south, a stream and bridge to the west, a pond, a clearing with a
// campfire at the wood's edge to the south-west. Everything a scene frames comes from here.
export const SPOTS = {
  square: [0, 0, 1], well: [0, 0, 0], stall: [3.5, 0, 1.5], campfire: [-13, 0, 9], footbridge: [-17, 0, 13.6], road: [[2, 4], [8, 6], [14, 8], [22, 10]],
  bridge: [-17, 0, 2], pond: [11, 0, 12], flag: [-4.6, 0, 3.6],
};
export const VILLAGE = { size: [80, 60], origin: { x0: -40, z0: -34 } };
export function village(D, { stall: withStall = true, square = true, campfire = true, extra = null } = {}) {
  // ground: meadow, a terrace behind the square, a ridge of rock behind that and a higher one behind it
  D.fill(-40, -34, 40, 26, { h: 0, top: 'grass' });
  D.fill(-40, -34, 40, -9, { h: 1.5, top: 'grass' });
  D.fill(-40, -34, 40, -13, { h: 4, top: 'grass', side: 'cliff' });
  D.fill(-40, -34, 40, -24, { h: 7.5, top: 'grass', side: 'cliff' });
  for (let x = -40; x < 40; x += 2) { const k = Math.floor(hash2(x, 3) * 3); D.fill(x, -24, x + 2, -24 + k, { h: 7.5, top: 'grass', side: 'cliff' }); }
  D.fill(-7, -5, 7, 4, { top: 'cobble' });
  D.path([[0, 4], [0, 18]], 1.3, 'path');
  D.path(SPOTS.road, 1.2, 'path');
  D.path([[-6, 0], [-16, 2], [-24, 3]], 1.1, 'path');
  D.path([[-13, 4], [-13, 9]], .8, 'path');
  // and on from the clearing over the stream into the wood, by an old footbridge
  D.path([[-13, 9], [-15.4, 13.2], [-20, 13.9], [-25, 15.5]], .75, 'path');
  // a stream from the ridge down the west, under a bridge, into the pond's ditch
  for (let z = -13; z < 26; z++) { const x = -18 + Math.round(Math.sin(z * .25) * 1.5); D.pond(x, z, x + 2, z + 1, -.3, .55); }
  D.pond(9, 10, 15, 15, -.3, .6);
  D.fill(8, 9, 16, 10, { top: 'sand' }); D.fill(8, 15, 16, 16, { top: 'sand' }); D.fill(8, 10, 9, 15, { top: 'sand' }); D.fill(15, 10, 16, 15, { top: 'sand' });
  D.fill(16, -8, 23, -3, { top: 'farmland' });
  // houses
  house(D, -12, -8, { w: 5, d: 4, roof: 'roof' });
  house(D, -4, -9, { w: 7, d: 4, floors: 2, roof: 'slate', mat: 'plaster', door: 3 });
  house(D, 6, -8, { w: 5, d: 4, mat: 'planks', roof: 'thatch' });
  house(D, -15, -3, { w: 4, d: 4, mat: 'brick', roof: 'roof', axis: 'z' });
  house(D, 10, -2, { w: 4, d: 4, mat: 'plaster', roof: 'slate', axis: 'z', boxes: false });
  house(D, 4, -17, { w: 5, d: 3, mat: 'plaster', roof: 'roof', smoke: false });
  house(D, -11, -17, { w: 4, d: 3, mat: 'planks', roof: 'slate', smoke: false });
  // the square
  if (square) well(D, 0, 0);
  if (square && withStall) stall(D, 3, 1);
  for (const [x, z] of [[-6.6, 3.6], [6.6, 3.6], [-6.6, -4.4], [6.6, -4.4], [1.6, 9], [9.5, 6.4], [-11, 2.6]]) lamp(D, x, z);
  if (square) D.sprite('banner', SPOTS.flag[0], SPOTS.flag[2], { fps: 6 });
  for (const [x, z] of [[-5.5, -4.6], [5.6, -4.6], [-6.2, -3.6]]) D.sprite('barrel', x, z);
  D.sprite('signpost', 2.4, 5.2);
  // fences along the terrace and the field
  for (let x = -23.5; x < 24; x += 1) if (Math.abs(x) > 1.5 && Math.abs(x + 17.5) > 2) D.sprite('fence', x, -9.2, { y: 1.5 });
  for (let x = 16.5; x < 23; x += 1) D.sprite('fence', x, -2.6);
  for (let x = 16.5; x < 23; x++) for (let z = -7.5; z < -3; z += 1.4) D.sprite('wheat', x + (z % 2) * .3, z, { cast: false, sway: .02 });
  // trees: the wooded ridge, the edges, a few in the village
  const clear = (x, z) => !(x > -9 && x < 9 && z > -6 && z < 5) && !(Math.abs(x - 12) < 4.5 && Math.abs(z - 12.5) < 3.5) && !(Math.abs(x + 13) < 3 && Math.abs(z - 9) < 3) && Math.abs(x + 17.5) > 2 && !(z > 3.5 && Math.abs(x) < 2.5) && !(Math.abs(z - 0.25 * x - 6) < 2 && x > 2)
    && !(x < -13 && x > -26 && Math.abs(z - 13.6 - (x + 15) * -.2) < 1.6);
  grove(D, [-40, -34, 40, -13.5], 260, 4, { kinds: ['pine', 'pine2', 'pine', 'oak2'], scale: [1.1, 1.6] });
  grove(D, [-40, -13, -24, 26], 120, 21, { keep: clear, scale: [1.1, 1.5] });
  grove(D, [24, -13, 40, 26], 120, 22, { keep: clear, scale: [1.1, 1.5] });
  grove(D, [-24, 18, 24, 26], 60, 23, { keep: clear, scale: [1, 1.4] });
  grove(D, [-24, 5, -8, 18], 24, 9, { keep: clear });
  grove(D, [16, 0, 24, 18], 14, 13, { keep: clear });
  grove(D, [-24, -12, -16, 5], 9, 17, { keep: clear, kinds: ['oak', 'birch', 'oak2'] });
  for (const [k, x, z] of [['apple', -9, 3.6], ['blossom', 8.6, 2.8], ['oak', -1.2, -12.4], ['birch', 13.5, -9.5]]) D.sprite(k, x, z, { sway: .05 });
  scatter(D, [-24, -12, 24, 18], 520, 5, { keep: (x, z) => clear(x, z) && D.top[D.idx(...D.cellOf(x, z))] === 'grass' });
  for (const [x, z] of [[9.3, 11.2], [9.4, 13.6], [14.6, 10.6], [10.6, 14.6], [-16.4, -6], [-16.2, 7]]) D.sprite('reeds', x, z, { cast: false, sway: .03 });
  for (const [x, z] of [[-8.3, 6.5], [7.6, 9], [-20, -1], [18.5, 4]]) D.sprite('rock', x, z, { cast: true });
  for (const [x, z] of [[-7.5, -4.8], [7.4, -5], [-8, 3.2], [7.9, 3.3]]) D.sprite('bush', x, z);
  // the clearing
  if (campfire) {
    const [cx, , cz] = SPOTS.campfire;
    fire(D, 'campfire', cx, cz, { radius: 8 });
    D.mote('ember', [cx - .3, .6, cz - .3, cx + .3, 3.6, cz + .3], 14, 2);
    // two logs to sit on, either side of the fire
    for (const [x, z] of [[cx - 1.95, cz + .1], [cx + 1.85, cz - .4]]) D.box([x - .22, 0, z - .6], [x + .22, .3, z + .6], { top: 'timber', side: 'timber' });
  }
  bridge(D, -19, -15, 2.5, .05);
  bridge(D, -19.2, -15.2, SPOTS.footbridge[2], .05);
  // air: birds and butterflies by day, fireflies by night
  D.mote('firefly', [-22, .4, 4, -6, 2.2, 16], 26, 3);
  D.mote('firefly', [8, .3, 9, 17, 1.8, 16], 14, 5);
  D.mote('butterfly', [-6, .4, 4, 6, 1.6, 10], 4, 7);
  D.mote('bird', [-30, 9, -20, 30, 12, -14], 3, 11);
  for (const [x, z, w] of [[-12.6, 9, 1.4], [-17.5, 12.5, 1.1], [-21, 6, 1.6], [19, 7, 1.3], [-9, -14, 1.5], [9, -15, 1.2]]) D.shaft([x, D.heightAt(x, z), z], w, .9);
  extra?.(D);
  return D;
}
