// Models written brick by brick. Each takes a Build, a corner (x, z) in studs, a level y in plates and
// options, and adds its pieces in the order a child would build them: bottom up, walls before windows,
// the roof last. b.at(t, gap) before a model sets when its first piece drops and the beat between pieces.

// A house 6 studs wide and 4 deep, walls three bricks high with a door and four windows, a sloped roof
// and a chimney. Front faces +z.
export function house(b, x, y, z, { wall = 'white', roof = 'red', door = 'brown', glass = 'glass', trim = 'yellow' } = {}) {
  const B = (dx, dy, dz, w, d, c) => b.brick(x + dx, y + dy, z + dz, w, d, c);
  // ground floor: back wall, sides, front with the door
  B(0, 0, 0, 4, 1, wall); B(4, 0, 0, 2, 1, wall);
  B(0, 0, 1, 1, 2, wall); B(5, 0, 1, 1, 2, wall);
  B(0, 0, 3, 2, 1, wall); B(2, 0, 3, 2, 1, door); B(4, 0, 3, 2, 1, wall);
  // windows
  B(0, 3, 0, 2, 1, wall); B(2, 3, 0, 2, 1, glass); B(4, 3, 0, 2, 1, wall);
  B(0, 3, 1, 1, 2, glass); B(5, 3, 1, 1, 2, glass);
  B(0, 3, 3, 2, 1, glass); B(2, 3, 3, 2, 1, door); B(4, 3, 3, 2, 1, glass);
  // the lintel course, staggered
  B(0, 6, 0, 2, 1, wall); B(2, 6, 0, 4, 1, wall);
  B(0, 6, 1, 1, 2, wall); B(5, 6, 1, 1, 2, wall);
  B(0, 6, 3, 4, 1, trim); B(4, 6, 3, 2, 1, trim);
  // roof: slopes down to the front and the back, a ridge of plates, a chimney
  for (const dx of [0, 2, 4]) b.slope(x + dx, y + 9, z + 2, 2, 2, roof, 0);
  for (const dx of [0, 2, 4]) b.slope(x + dx, y + 9, z, 2, 2, roof, 2);
  b.plate(x, y + 12, z + 1, 6, 2, roof);
  b.brick(x + 4, y + 13, z + 1, 1, 1, 'dkgrey');
}

// A tree: a trunk of two brown bricks under a stepped crown. (x, z) is the trunk's corner.
export function tree(b, x, y, z, { leaf = 'green', top = 'lime', trunk = 'brown' } = {}) {
  b.brick(x, y, z, 2, 2, trunk); b.brick(x, y + 3, z, 2, 2, trunk);
  b.brick(x - 1, y + 6, z - 1, 2, 2, leaf); b.brick(x + 1, y + 6, z - 1, 2, 2, leaf);
  b.brick(x - 1, y + 6, z + 1, 2, 2, leaf); b.brick(x + 1, y + 6, z + 1, 2, 2, leaf);
  b.brick(x, y + 9, z, 2, 2, top);
}

// A flower: a green stem and a coloured head.
export function flower(b, x, y, z, c = 'yellow') { b.round(x, y, z, 'green'); b.plate(x, y + 3, z, 1, 1, c); }

// A path of tiles.
export function path(b, x, y, z, w, d, c = 'tan') { for (let i = 0; i < w; i += 2) for (let j = 0; j < d; j += 2) b.tile(x + i, y, z + j, Math.min(2, w - i), Math.min(2, d - j), c); }

// A column of 2×2 bricks, n high (charts).
export function column(b, x, y, z, n, c) { for (let i = 0; i < n; i++) b.brick(x, y + i * 3, z, 2, 2, c); }

// A robot four studs wide: feet, legs, a red body, arms that hang from the shoulders, a head with two
// round eyes and an antenna. Groups: 'head', 'armL', 'armR'; their pivots: robotPivots(x, y, z).
export function robot(b, x, y, z, { body = 'red', limbs = 'yellow', metal = 'dkgrey', face = 'white', eyes = 'azure' } = {}) {
  const P = (k, dx, dy, dz, w, d, c, g) => b.add(k, x + dx, y + dy, z + dz, w, d, c, g ? { group: g } : {});
  P('plate', 0, 0, 0, 1, 2, 'black'); P('plate', 3, 0, 0, 1, 2, 'black');
  P('brick', 0, 1, 0, 1, 2, metal); P('brick', 3, 1, 0, 1, 2, metal);
  P('brick', 0, 4, 0, 1, 2, metal); P('brick', 3, 4, 0, 1, 2, metal);
  P('plate', 0, 7, 0, 4, 2, metal);
  P('brick', 0, 8, 0, 4, 2, body); P('brick', 0, 11, 0, 4, 2, body);
  P('plate', -1, 14, 0, 6, 2, limbs);
  P('brick', -1, 11, 0, 1, 2, limbs, 'armL'); P('brick', -1, 8, 0, 1, 2, limbs, 'armL'); P('plate', -1, 7, 0, 1, 2, metal, 'armL');
  P('brick', 4, 11, 0, 1, 2, limbs, 'armR'); P('brick', 4, 8, 0, 1, 2, limbs, 'armR'); P('plate', 4, 7, 0, 1, 2, metal, 'armR');
  P('plate', 1, 15, 0, 2, 2, metal);
  P('brick', 0, 16, 0, 4, 2, face, 'head');
  P('round', 1, 19, 1, 1, 1, eyes, 'head'); P('round', 2, 19, 1, 1, 1, eyes, 'head'); P('brick', 0, 19, 1, 1, 1, face, 'head'); P('brick', 3, 19, 1, 1, 1, face, 'head'); P('brick', 0, 19, 0, 4, 1, face, 'head');
  P('plate', 0, 22, 0, 4, 2, face, 'head');
  P('round', 1, 23, 0, 1, 1, metal, 'head'); P('plate', 1, 26, 0, 1, 1, 'red', 'head');
}

// Where the robot's moving groups turn (world units), for a robot built at (x, y, z).
export const robotPivots = (x, y, z) => ({ head: [x + 2, (y + 16) * .4, z + 1], armL: [x - .5, (y + 14) * .4, z + 1], armR: [x + 4.5, (y + 14) * .4, z + 1] });

// A coastal village diorama: a 2-story gabled house, a striped lighthouse with glowing lantern,
// an azure pond with a sailboat and arched bridge, streetlamp, layered trees, flowers, and fence.
export function garden(b, { wall = 'white', roof = 'red', beat = .06 } = {}) {
  const fast = beat * .42;
  b.at(b.t, fast);
  // Shimmering azure harbour water + shoreline stones on the right side
  for (let x = 2; x <= 8; x += 2) for (let z = 1; z <= 5; z += 2) b.tile(x, 0, z, 2, 2, z === 1 ? 'glass' : 'azure');
  b.tile(3, 1, 3, 2, 1, 'white'); // sailboat hull
  b.plate(3, 2, 3, 2, 1, 'red');
  b.brick(4, 3, 3, 1, 1, 'white'); b.brick(4, 6, 3, 1, 1, 'white'); // mast & sail
  // Cobblestone garden path & red footbridge crossing the water edge
  path(b, -2, 0, 0, 2, 7, 'tan');
  path(b, -8, 0, 4, 6, 2, 'ltgrey');
  b.plate(0, 1, 2, 3, 2, 'brown'); b.plate(0, 2, 2, 1, 2, 'red'); b.plate(2, 2, 2, 1, 2, 'red');
  // Main gabled house + second-story dormer & cozy warm-lit windows
  house(b, -5, 0, -5, { wall, roof, trim: 'yellow' });
  b.brick(-5, 3, -1, 1, 1, 'green'); b.plate(-5, 6, -1, 1, 1, 'pink'); // flowerbox
  b.brick(0, 3, -1, 1, 1, 'green'); b.plate(0, 6, -1, 1, 1, 'yellow');
  // Striped coastal lighthouse perched on rocky stone base at back-right
  b.at(b.t + .04, fast);
  b.plate(4, 0, -6, 4, 4, 'ltgrey'); b.brick(5, 1, -5, 2, 2, 'dkgrey');
  b.brick(5, 4, -5, 2, 2, 'white'); b.brick(5, 7, -5, 2, 2, 'red');
  b.brick(5, 10, -5, 2, 2, 'white'); b.brick(5, 13, -5, 2, 2, 'red');
  b.plate(4, 16, -6, 4, 4, 'black'); // gallery balcony
  b.brick(5, 17, -5, 2, 2, 'yellow'); // glowing lantern room
  b.plate(5, 20, -5, 2, 2, 'red'); b.round(5, 21, -5, 'red');
  // Cozy neighbouring yellow cottage / shop at back-left with blue awning
  b.at(b.t + .04, fast);
  b.brick(-9, 0, -5, 3, 3, 'yellow'); b.brick(-9, 3, -5, 3, 1, 'yellow');
  b.brick(-9, 3, -4, 1, 2, 'glass'); b.brick(-8, 3, -4, 2, 2, 'yellow');
  b.slope(-9, 6, -3, 3, 2, 'blue', 0); b.slope(-9, 6, -5, 3, 2, 'blue', 2);
  b.plate(-9, 9, -4, 3, 1, 'blue');
  // Streetlamp beside the path
  b.round(-3, 0, 3, 'black'); b.round(-3, 3, 3, 'black'); b.round(-3, 6, 3, 'yellow'); b.plate(-3, 9, 3, 1, 1, 'black');
  // Layered trees, flowers, and white picket fence
  b.at(b.t + .04, fast * 1.2);
  tree(b, 7, 0, -1, { leaf: 'green', top: 'lime' });
  tree(b, -8, 0, 1, { leaf: 'dkgreen', top: 'green' });
  for (const [x, z, c] of [[-6, 3, 'yellow'], [1, 5, 'pink'], [6, 6, 'red'], [-7, -1, 'orange'], [8, 3, 'yellow'], [4, 6, 'orange'], [-4, 6, 'pink']]) flower(b, x, 0, z, c);
  for (const x of [-9, -7, -5]) b.brick(x, 0, 6, 2, 1, 'white');
  for (const x of [3, 5, 7]) b.brick(x, 0, 7, 2, 1, 'white');
}

// A street of two houses with trees between them and a road in front. Fits a 28 × 16 plate.
export function street(b) {
  house(b, -11, 0, -6, { wall: 'white', roof: 'red' });
  house(b, 3, 0, -6, { wall: 'yellow', roof: 'blue', trim: 'white' });
  tree(b, -2, 0, -5); tree(b, 11, 0, -4, { leaf: 'dkgreen', top: 'green' });
  for (const [x, z, c] of [[-4, -1, 'pink'], [1, -1, 'yellow'], [-13, -1, 'orange'], [10, 0, 'red'], [12, 0, 'yellow']]) flower(b, x, 0, z, c);
  path(b, -9, 0, -2, 2, 2, 'tan'); path(b, 5, 0, -2, 2, 2, 'tan');
  for (let x = -14; x < 14; x += 4) b.plate(x, 0, 1, 4, 5, 'dkgrey');
  for (let x = -13; x < 14; x += 4) b.tile(x, 1, 3, 2, 1, 'white');
}
