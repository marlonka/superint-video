import { cue, seconds } from './cues.js';
import { hex } from './lib/stitches.js';
import { harnessPath, material, station } from './world.js';

const clamp = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, x) => a + (b - a) * x;
const smooth = (x) => x * x * (3 - 2 * x);
const sway = (x) => x * x * x * (x * (6 * x - 15) + 10);
const spring = (x) => x >= 1 ? 1 : 1 - Math.exp(-7 * x) * Math.cos(9 * x);

export function makeStory(book) {
  const entrances = new Map();
  const exits = new Map();
  const jobs = [];
  const lenses = [];

  function show(names, start, duration = 0.43, from = null, angle = 0) {
    for (const name of names.split(' ')) {
      book.g(name);
      entrances.set(name, { start, duration, from, angle });
    }
  }

  function fly(names, start, from = [25, 16, -0.035], angle = 0, duration = 0.72) {
    show(names, start, duration, from, angle);
  }

  function leave(names, start, to, duration = 0.54) {
    for (const name of names.split(' ')) exits.set(name, { start, to, duration });
  }

  function sew(name, start, duration, fiber, rest) {
    show(name, start, duration);
    jobs.push({ g: book.g(name), start, duration, color: hex(fiber.shades[0]), rest, posture: name.endsWith('-seam') ? 0.26 : -2.35 });
  }

  function shot(name, at, duration, zoom, dx = 0, dy = 0) {
    const [x, y] = station[name] ?? [0, 0];
    lenses.push({ at, duration, x: x + dx, y: y + dy, zoom });
  }

  const a = (name) => cue[name] / 30;
  const s = (scene) => seconds[scene];
  const end = seconds.end;
  const gold = material.gold;
  const mint = material.mint;
  const coral = material.coral;

  show('binding route-chalk', -1);
  show('route-out', s('context') - 0.8, end - s('context') - 2);
  show('route-junctions', a('skill-message') + 0.85, 2.1);

  shot('hook', 0, 0, 2.69, 29, -2);
  shot('hook', a('hook-moment') - 0.35, 1.65, 2.48, 0, -2);
  shot('hook', a('hook-history') - 0.48, 2.15, 2.45, 0, -57);
  show('hook-panel hook-label hook-reply hook-reply-fold', -1);
  fly('hook-prompt', a('hook-prompt'), [-38, 21, -0.09], -0.065);
  leave('hook-prompt', a('hook-history') - 0.19, [-63, -32, 0.08]);
  fly('hook-error', a('hook-moment'), [0, -28, 0.13]);
  fly('hook-rule', a('hook-rule'), [-39, -18, -0.1], -0.049);
  fly('hook-draft-a', a('hook-history'), [-48, 22, -0.12], -0.061);
  fly('hook-draft-b', a('hook-history') + 1.34, [-48, 16, 0.08], 0.032);
  show('hook-title', a('hook-history') + 1.37, 0.79);
  sew('hook-title-seam', a('hook-history') + 1.78, 1.22, gold, [-540, -500]);

  shot('context', s('context') - 0.97, 2.18, 2.48, 0, -26);
  shot('context', a('context-frame') - 0.46, 1.6, 2.58, 0, -22);
  shot('context', a('context-token') - 0.44, 1.35, 2.49, 0, -13);
  show('context-chalk', s('context') - 0.08, 0.78);
  fly('context-post', s('context') + 0.39, [-100, 19, -0.09], -0.024, 1.15);
  leave('context-post', a('context-new') - 0.29, [32, -40, 0.3], 0.55);
  ['context-new', 'context-before', 'context-file', 'context-instructions'].forEach((anchor, i) => {
    fly(`input-${i}`, a(anchor), [i % 2 ? 69 : -69, i > 1 ? 40 : -42, 0.12], i % 2 ? 0.023 : -0.028);
  });
  show('context-head', a('context-frame'), 0.7);
  sew('context-seam', a('context-frame') + 0.48, 1.08, gold, [248, -470]);
  show('context-edge', a('context-limited'), 1.65);
  leave('input-2 input-3', a('context-token') - 0.22, [0, 74, 0.05]);
  show('token-label', a('context-token'));
  fly('token-a', a('context-pieces'), [42, 0, 0], -0.026, 0.62);
  fly('token-b', a('context-pieces') + 0.18, [-42, 0, 0], 0.024, 0.62);

  shot('context', s('rot') - 0.54, 1.4, 2.56, 0, -12);
  shot('context', a('rot-middle') - 0.52, 1.38, 2.43, 0, -6);
  shot('context', a('rot-term') - 0.32, 1.6, 2.20, 0, 5);
  shot('context', a('rot-current') - 0.47, 1.56, 2.54, 2, 0);
  leave('input-0 input-1 token-a token-b token-label', s('rot') - 0.35, [78, 75, 0.15], 0.66);
  fly('rot-rule', s('rot') + 0.09, [-242, -47, -0.16], -0.08, 1.12);
  const paperCues = [a('rot-agenda'), a('rot-agenda') + 0.3, a('rot-draft'), a('rot-draft') + 0.53, a('rot-draft') + 0.86, a('rot-question') + 0.39, a('rot-question')];
  paperCues.forEach((time, i) => fly(`rot-paper-${i}`, time, [i % 2 ? 69 : -75, -16, 0.16], [-0.09, 0.1, -0.13, 0.06, -0.09, 0.1, 0.05][i]));
  ['rot-start', 'rot-middle', 'rot-last'].forEach((name, i) => show(`rot-position-${i} rot-position-line-${i}`, a(name), 0.5));
  sew('rot-marker', a('rot-middle'), 1.06, coral, [159, -303]);
  show('rot-term', a('rot-term'), 0.72);
  sew('rot-tangle', a('rot-tangle'), 1.4, coral, [115, -252]);
  leave('rot-term', a('rot-name') - 0.24, [0, 13, 0], 0.25);
  show('rot-name', a('rot-name'), 0.7);
  fly('rot-current', a('rot-current'), [104, -44, 0.08], -0.071);

  shot('cost', s('cost') - 0.95, 2.25, 2.58, 0, -1);
  shot('cost', a('cost-compare') - 0.49, 1.55, 2.64, -3, 3);
  shot('cost', a('cost-cache') - 0.44, 1.35, 2.55, 0, -2);
  shot('cost', a('cost-fewer') - 0.52, 1.6, 2.57, 8, -8);
  show('cost-bench', s('cost') - 0.27, 0.8);
  fly('cost-ask-0', s('cost') + 0.28, [-51, 15, 0.04], -0.024);
  fly('cost-ask-1', a('cost-bill'), [-51, 17, -0.07], 0.036);
  show('cost-head cost-seam', a('cost-bill'), 0.7);
  show('cost-rail-0', s('cost') + 0.7, 1.32);
  show('cost-rail-1', a('cost-input') - 0.12, 1.32);
  show('cost-amount-0 cost-amount-1', a('cost-compare'), 0.5);
  fly('coin-0-0', a('cost-compare'), [0, -23, 0.06]);
  for (let i = 0; i < 10; i += 1) fly(`coin-1-${i}`, a('cost-compare') + 0.31 + i * 0.13, [0, -22, 0.08], 0, 0.54);
  show('cost-output', a('cost-output'));
  const amounts = 'cost-head cost-seam cost-ask-0 cost-ask-1 cost-amount-0 cost-amount-1 cost-rail-0 cost-rail-1 cost-output coin-0-0';
  leave(`${amounts} ${Array.from({ length: 10 }, (_, i) => `coin-1-${i}`).join(' ')}`, a('cost-cache') - 0.24, [0, 54, 0], 0.4);
  show('cache-label', a('cost-cache'), 0.6);
  for (const [j, count] of [[0, 8], [1, 6]]) {
    const at = a('cost-cache') + 0.43 + j * 0.77;
    show(`cache-request-${j}`, at);
    for (let i = 0; i < count; i += 1) fly(`cache-block-${j}-${i}`, at + i * 0.1, [0, -19, 0.04], 0, 0.48);
  }
  sew('cache-prefix', a('cache-match'), 1.16, mint, [xOf('cost') + 102, yOf('cost') + 116]);
  show('cache-caption', a('cache-match') + 0.35, 0.56);
  leave('cache-block-1-4 cache-block-1-5', a('cost-fewer'), [48, 5, 0.1], 0.64);

  shot('harness', s('harness') - 0.98, 2.15, 2.85, 0, -7);
  shot('harness', a('harness-search') - 0.62, 1.8, 3.17, 15, -22);
  shot('harness', a('harness-result') - 0.4, 1.45, 2.86, 0, -22);
  shot('harness', a('harness-test') - 0.5, 1.55, 2.71, -3, -19);
  show('harness-frame', s('harness') - 0.26, 0.65);
  show('harness-tool-sockets', a('harness-tools'), 0.78);
  show('harness-model', s('harness') - 0.04, 0.92);
  show('harness-request-guide', a('harness-model'), 0.9);
  fly('harness-search', a('harness-search'), [35, -23, 0.04]);
  show('harness-request', a('harness-search'), 1.78);
  fly('harness-gate', a('harness-gate'), [0, -17, 0.1]);
  show('harness-permission', a('harness-gate') + 0.13);
  fly('harness-result', a('harness-result'), [165, -108, -0.15], -0.042, 0.95);
  show('harness-head', a('harness-name') - 0.1, 0.62);
  sew('harness-seam', a('harness-name') + 0.38, 0.9, gold, [xOf('harness') + 188, yOf('harness') - 138]);
  show('harness-test-link', a('harness-test') - 0.04, 0.75);
  fly('harness-test', a('harness-test'), [54, 21, 0.09], 0.04);
  for (let i = 0; i < 3; i += 1) fly(`harness-extract-${i}`, a('harness-files') + i * 0.25, [78, -55, 0.19], (i - 1) * 0.1);

  shot('compact', s('compact') - 1.15, 1.95, 2.91, 0, -22);
  shot('compact', a('compact-brief') - 0.45, 1.55, 3.05, 0, -33);
  shot('compact', a('compact-save') - 0.48, 1.75, 2.98, -4, -26);
  show('compact-panel', s('compact') - 0.44, 0.68);
  for (let i = 0; i < 6; i += 1) {
    fly(`compact-sheet-${i}`, s('compact') - 0.1 + i * 0.33, [128 - i * 13, -22, 0.25], (i - 3) * 0.062, 0.78);
    leave(`compact-sheet-${i}`, a('compact-brief') - 0.65 + (5 - i) * 0.105, [26 - i * 9, 62 - i * 27, -0.06], 0.58);
  }
  show('compact-head', a('compact-name'), 0.75);
  sew('compact-seam', a('compact-name') + 0.29, 0.94, gold, [xOf('compact') + 162, yOf('compact') - 130]);
  fly('compact-summary', a('compact-brief') - 0.02, [-13, 30, -0.06], -0.026, 0.65);
  leave('compact-summary', a('compact-vague') - 0.55, [-64, -35, 0.12], 0.49);
  fly('compact-vague', a('compact-vague') - 0.28, [0, 29, 0.06], -0.026);
  leave('compact-vague', a('compact-save') - 0.12, [99, -25, -0.14], 0.58);
  fly('compact-note compact-note-head', a('compact-save'), [-45, 35, 0], 0, 0.76);
  show('compact-note-stitch', a('compact-decision'), 0.71);
  show('compact-source', a('compact-source') + 0.02);
  show('compact-open', a('compact-open') + 0.08);
  fly('compact-rule', a('compact-rule') - 0.14, [-111, 28, -0.14], -0.03, 0.92);
  show('compact-pin', a('compact-rule') + 0.91, 0.41);

  shot('fresh', s('fresh') - 0.91, 1.8, 2.94, 0, -23);
  shot('fresh', a('fresh-example') - 0.5, 1.55, 3.06, 0, -32);
  shot('fresh', a('fresh-check') - 0.48, 1.45, 3.06, 3, -27);
  show('fresh-panel', s('fresh') - 0.35, 0.65);
  show('fresh-head', s('fresh') + 0.18, 0.71);
  sew('fresh-seam', a('fresh-chat') + 0.2, 0.84, gold, [xOf('fresh') + 168, yOf('fresh') - 131]);
  fly('fresh-goal', a('fresh-goal'), [80, -42, 0.19], -0.022);
  fly('fresh-source', a('fresh-source'), [68, 0, -0.15], 0.039);
  fly('fresh-rule', a('fresh-rule'), [115, 3, 0.18], -0.035);
  show('fresh-baste', a('fresh-example'), 1.72);
  leave('fresh-baste', a('fresh-check') - 0.22, [0, 0, 0], 0.46);
  leave('fresh-goal fresh-source fresh-rule', a('fresh-check') - 0.26, [0, 43, 0], 0.58);
  fly('fresh-reply fresh-reply-fold', a('fresh-check'), [0, 45, 0], 0, 0.73);
  fly('fresh-check', a('fresh-check') + 0.78, [0, -25, 0.1]);

  shot('skill', s('skill') - 0.96, 1.94, 3.03, 0, -5);
  shot('skill', a('skill-steps') - 0.39, 1.7, 3.2, -39, -25);
  shot('skill', a('skill-data') - 0.62, 1.65, 3.04, 0, -26);
  shot('skill', a('skill-public') - 0.42, 1.7, 3.16, 23, -29);
  show('skill-panel', s('skill') - 0.18, 0.66);
  fly('skill-reuse skill-reuse-fold', a('skill-repeat'), [135, -24, 0], 0, 1.12);
  leave('skill-reuse skill-reuse-fold', a('skill-guide') - 0.34, [-65, 16, 0], 0.66);
  fly('skill-cover skill-name', a('skill-guide'), [-77, 29, 0], 0, 0.86);
  ['skill-steps', 'skill-rules', 'skill-example'].forEach((name, i) => show(`skill-row-${i}`, a(name), 0.5));
  show('skill-head', a('skill-name'), 0.64);
  sew('skill-seam', a('skill-name') + 0.25, 0.97, gold, [xOf('skill') + 169, yOf('skill') - 135]);
  show('skill-slot skill-link', a('skill-data'), 0.8);
  fly('skill-new', a('skill-public'), [67, 25, 0.13], 0.053, 0.78);
  fly('skill-ask', a('skill-permission'), [57, 27, -0.11], -0.032, 0.73);
  shot('end', a('skill-message') - 0.46, 3.4, 0.659, 0, -3);
  const titleAt = a('skill-message') + 1.35;
  leave('hook-title hook-title-seam context-head context-seam rot-name', titleAt - 0.3, [0, -35, 0], 0.56);
  show('final-title', titleAt, 1.3);
  show('final-subtitle', titleAt + 1.55, 0.9);

  const path = harnessPath();
  const shuttleRuns = [
    [a('harness-search') - 0.13, a('harness-gate') - 0.06, 0, 0.39],
    [a('harness-gate') + 0.22, a('harness-result') + 0.05, 0.39, 1],
  ];

  function transform(g, time) {
    if (g.name === 'harness-shuttle') {
      const run = shuttleRuns.find(([start, stop]) => start <= time && time <= stop);
      if (!run) return [0, 0, 0, 0, 1];
      const [start, stop, from, to] = run;
      const point = path[Math.round(mix(from, to, smooth(clamp((time - start) / (stop - start)))) * (path.length - 1))];
      return [1, point[0] - path[0][0], point[1] - path[0][1], 0, 1];
    }
    const action = entrances.get(g.name);
    if (!action || time <= action.start) return [0, 0, 0, 0, 1];
    const t = clamp((time - action.start) / action.duration);
    const [dx, dy, da] = action.from ?? [0, 0, 0];
    const distance = 1 - spring(t);
    const progress = action.from ? 1 : t;
    const out = exits.get(g.name);
    if (out && time >= out.start) {
      const f = sway(clamp((time - out.start) / out.duration));
      return [f >= 1 ? 0 : progress, out.to[0] * f, out.to[1] * f, action.angle + out.to[2] * f, mix(1, 0.12, f)];
    }
    return [progress, dx * distance, dy * distance, action.angle + da * distance, action.from ? mix(0.82, 1, 1 - distance) : 1];
  }

  function camera(time) {
    const i = lenses.findLastIndex((lens) => lens.at <= time);
    const target = lenses[Math.max(0, i)];
    const old = lenses[Math.max(0, i - 1)];
    const u = target.duration ? sway(clamp((time - target.at) / target.duration)) : 1;
    const span = Math.hypot(target.x - old.x, target.y - old.y);
    const dip = Math.min(0.31, span / 3100) * Math.sin(Math.PI * u);
    const idle = target.zoom < 1 ? 0.35 : 1;
    return {
      x: mix(old.x, target.x, u) + idle * 3.2 * Math.sin(time * 0.37),
      y: mix(old.y, target.y, u) + idle * 2.5 * Math.sin(time * 0.28),
      zoom: mix(old.zoom, target.zoom, u) * (1 - dip) * (1 + idle * 0.012 * Math.sin(time * 0.28)),
      rot: -0.012 + idle * 0.004 * Math.sin(time * 0.33),
    };
  }

  function needle(time) {
    const job = jobs.find(({ start, duration }) => start - 0.49 <= time && time <= start + duration + 0.78);
    if (!job) return null;
    const t = clamp((time - job.start) / job.duration);
    const [px, py, vx, vy] = book.tip(job.g, job.g.n * t);
    const tail = book.tip(job.g, Math.max(0, job.g.n * t - 0.75));
    const entering = smooth(clamp((job.start - time) / 0.49));
    const parking = smooth(clamp((time - job.start - job.duration) / 0.62));
    const k = Math.max(entering, parking);
    const angle = job.posture + 0.17 * Math.sin(2 * Math.atan2(vy, vx)) - 0.37 * k;
    return {
      x: mix(px, job.rest[0], k), y: mix(py, job.rest[1], k), angle,
      lift: clamp(Math.sin(Math.PI * (job.g.n * t % 1)) * 0.35 + Math.sin(Math.PI * k) * 0.75),
      lie: k, anchor: tail, tension: (1 - k) * smooth(clamp(t * 11)), color: job.color,
    };
  }

  return { end, camera, needle, transform };
}

const xOf = (name) => station[name][0];
const yOf = (name) => station[name][1];
