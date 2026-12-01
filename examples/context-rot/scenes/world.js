import { circle, curve, rrect } from './lib/stitches.js';

export const station = {
  hook: [-790, -324], context: [0, -324], cost: [790, -324], harness: [801, 292],
  compact: [265, 292], fresh: [-260, 292], skill: [-810, 292],
};

export const material = {
  pearl: { shades: ['#f4eee0', '#ebe4d3', '#fbf7ec'] },
  gold: { shades: ['#e8b54a', '#d49a2c', '#f4cf7c'], gloss: 0.92 },
  coral: { shades: ['#ff6a4d', '#f2553a', '#ff8266'] },
  mint: { shades: ['#4fd1b0', '#38b898', '#74e0c4'] },
  slate: { shades: ['#293248', '#313950'] },
  pencil: { shades: ['#8c89a0', '#9c97a1'] },
};

const { pearl, gold, coral, mint, slate, pencil } = material;
const paper = '#f6f0e2';
const coralPaper = '#f59a81';
const mintPaper = '#b7e5d6';
const kraft = '#e3bd7e';

export function harnessPath() {
  const [x, y] = station.harness;
  return curve([
    [x - 120, y - 25],
    [x - 54, y - 85, x + 7, y - 113, x + 64, y - 82],
    [x + 124, y - 50, x + 37, y + 22, x - 123, y + 17],
  ], 42);
}

export function buildWorld(book, titles) {
  const group = (name, draw, options) => {
    book.group(name, options);
    draw();
  };

  const words = (value, x, y, { size = 27, ink = pearl, width = 660, ...style } = {}) => {
    const type = { weight: 760, tracking: size * 0.014, ...style };
    const measured = book.measure(value, { ...type, size });
    book.text(value, x, y, { ...ink, ...type, size: size * Math.min(1, width / measured) });
  };

  const text = (name, value, x, y, options) => group(name, () => words(value, x, y, options));

  function thread(name, path, fiber = gold, options = {}) {
    group(name, () => book.back(path, { ...fiber, len: 8, w: 3.2, ...options }));
  }

  function chalk(name, path, options = {}) {
    group(name, () => book.ink(path, { dash: [8, 6], alpha: 0.44, w: 2, ...options }), { ink: true });
  }

  function card(name, x, y, width, height, {
    text: copy = '', color = paper, ink = slate, size = 27, depth = 1.9, lines = 0, rule = false, bound = false,
  } = {}) {
    group(name, () => {
      book.felt(x + 1.5, y + 3, width / 2, height / 2, { r: 8, color: '#b8a78d', z: depth - 1 });
      book.felt(x, y, width / 2, height / 2, { r: 8, color, z: depth });
      book.run(rrect(x - width / 2 + 5, y - height / 2 + 5, width - 10, height - 10, 5), {
        closed: true, color: '#b39872', vary: 0.12, len: 3.5, gap: 4.5, w: 1.4, z: depth + 0.4,
      });
      const rows = copy ? copy.split('\n') : [];
      rows.forEach((value, i) => words(value, x, y + (i - (rows.length - 1) / 2) * size * 1.19 + size * 0.36 - (lines ? 8 : 0), {
        size, width: width - 28, ink, z: depth + 1, weight: 790,
      }));
      for (let i = 0; i < lines; i += 1) {
        const row = y + height / 2 - 11 * (lines - i) - 7;
        const lineEnd = [0.41, 0.27, 0.34, 0.08][i % 4];
        book.run([[x - width / 2 + 17, row], [x + width * lineEnd, row]], {
          ...pencil, len: 4.5, gap: 2.2, w: 1.65, z: depth + 0.6,
        });
      }
      if (rule) {
        book.knot(x - width / 2 + 12, y - height / 2 + 11, { ...coral, d: 6, z: depth + 1 });
        book.knot(x + width / 2 - 12, y - height / 2 + 11, { ...coral, d: 6, z: depth + 1 });
      }
      if (bound) {
        const spineX = x - width / 2 + 12;
        book.felt(spineX, y, 10, height / 2 - 1, { r: 4, color: '#b1884b', z: depth + 0.6 });
        book.run([[spineX, y - height / 2 + 9], [spineX, y + height / 2 - 9]], {
          ...gold, len: 5, gap: 5, w: 1.8, z: depth + 2,
        });
      }
    }, { pivot: [x, y] });
  }

  const ruleCard = (name, x, y, w = 220, h = 63) => card(name, x, y, w, h, {
    text: titles.rule, color: coralPaper, size: 29, depth: 4.5, rule: true,
  });

  function headed(name, value, x, y, width) {
    text(`${name}-head`, value, x, y, { size: 41, width, weight: 830 });
    thread(`${name}-seam`, [[x - width * 0.27, y + 15], [x + width * 0.27, y + 15]], gold, { w: 2.5 });
  }

  function envelope(name, x, y, width, height, copy, options = {}) {
    card(name, x, y - 23, width - 22, height - 8, { text: copy, size: options.size ?? 32, color: options.color ?? paper, lines: 1 });
    group(`${name}-fold`, () => {
      const left = x - width / 2;
      const right = x + width / 2;
      const top = y + 18;
      const bottom = y + height / 2 + 14;
      book.felt(x + 1, (top + bottom) / 2 + 2.5, width / 2, (bottom - top) / 2, { r: 8, color: '#a28a62', z: 2.4 });
      book.felt(x, (top + bottom) / 2, width / 2, (bottom - top) / 2, { r: 8, color: options.fold ?? kraft, z: 3 });
      for (const edge of [left + 6, right - 6]) {
        const inner = x + (edge - x) * 0.66;
        book.run([[edge, bottom - 5], [inner, top + (bottom - top) * 0.44]], {
          color: '#b28c65', len: 4, gap: 2, w: 1.2, z: 3.6,
        });
      }
      book.back([[left + 6, top + 5], [x, bottom - 12], [right - 6, top + 5]], { ...gold, w: 2.4, z: 4 });
      book.button(x, bottom - 14, { d: 14, color: options.button ?? '#b38243', z: 4 });
      book.one([x - 3, bottom - 15], [x + 3, bottom - 12], { ...pearl, w: 1.5, z: 6 });
    }, { pivot: [x, y] });
  }

  // The travelling seam joins the seven working areas on one piece of cloth.
  group('binding', () => {
    book.chain(rrect(-1138, -595, 2276, 1190, 60), { ...gold, closed: true, len: 14, w: 2.7 });
    for (const x of [-1081, 1081]) {
      for (const y of [-540, 540]) {
        book.knot(x, y, { ...gold, d: 10 });
        book.run(circle(x, y, 18), { ...gold, closed: true, len: 4, gap: 3, w: 2 });
      }
    }
  });
  chalk('route-chalk', [[-1090, -60], [-350, -60], [350, -60], [1090, -60], [1090, 76], [-1090, 76]], { alpha: 0.28 });
  thread('route-out', [[-1070, -60], [1067, -60], [1090, -42], [1090, 58], [1072, 76], [-1070, 76]], gold, { w: 2.5 });
  group('route-junctions', () => {
    for (const [x, y] of Object.values(station)) {
      const upper = y < 0;
      const lineY = upper ? -60 : 76;
      const portY = upper ? y + (x === station.hook[0] ? 153 : x === station.context[0] ? 145 : 150) : 105;
      book.run([[x, lineY], [x, portY]], { ...gold, len: 7, gap: 5, w: 2.4 });
      book.knot(x, lineY, { ...gold, d: 8 });
      book.knot(x, portY, { ...gold, d: 4.5 });
    }
  });

  {
    const [x, y] = station.hook;
    chalk('hook-panel', rrect(x - 309, y - 137, 618, 290, 22), { closed: true });
    text('hook-label', 'Produktdemo', x - 278, y - 99, { size: 31, align: 'left' });
    text('hook-title', titles.title, x, y - 179, { size: 62, ink: coral, width: 580, weight: 850 });
    thread('hook-title-seam', [[x - 172, y - 163], [x + 172, y - 163]], gold, { w: 3.1 });
    ruleCard('hook-rule', x - 152, y - 39, 233, 64);
    card('hook-prompt', x - 151, y + 32, 224, 89, { text: 'Schreib die\nEinladung', color: mintPaper, size: 26 });
    card('hook-draft-a', x - 155, y + 42, 211, 69, { text: 'Agenda', lines: 1, size: 24 });
    card('hook-draft-b', x - 145, y + 79, 220, 63, { text: 'Entwürfe', color: '#e9d8bd', size: 24 });
    envelope('hook-reply', x + 131, y + 17, 314, 139, titles.greeting, { size: 30, fold: '#dcb285' });
    group('hook-error', () => {
      const cx = x + 252;
      const cy = y - 71;
      book.button(cx, cy, { d: 40, color: '#fa806a', z: 6 });
      book.back([[cx - 9, cy - 9], [cx + 9, cy + 9]], { ...slate, w: 3.2, z: 10 });
      book.back([[cx + 9, cy - 9], [cx - 9, cy + 9]], { ...slate, w: 3.2, z: 10 });
    }, { pivot: [x + 252, y - 71] });
  }

  {
    const [x, y] = station.context;
    const edge = rrect(x - 299, y - 137, 598, 282, 20);
    headed('context', 'Kontextfenster', x, y - 160, 558);
    chalk('context-chalk', edge, { closed: true });
    thread('context-edge', edge, mint, { closed: true, w: 3.3 });
    card('context-post', x - 145, y - 57, 224, 76, { color: paper, lines: 4 });
    [[-145, -57, 'Neue Frage', paper], [145, -57, 'Verlauf', kraft], [-145, 57, 'Dateien', paper], [145, 57, 'Anweisungen', mintPaper]]
      .forEach(([dx, dy, name, color], i) => card(`input-${i}`, x + dx, y + dy, 238, 76, { text: name, color, size: 28, lines: 1 }));
    card('token-a', x - 81, y + 61, 110, 67, { text: 'Ein', color: paper, size: 31 });
    card('token-b', x + 73, y + 61, 194, 67, { text: 'ladung', color: mintPaper, size: 31 });
    text('token-label', 'Token', x, y + 16, { size: 30 });

    ruleCard('rot-rule', x, y + 1, 210, 62);
    const scattered = [
      [-202, -65, 155, 'Agenda'], [-160, 33, 155, ''], [-90, -35, 177, 'Entwurf A'],
      [18, 19, 182, ''], [89, -34, 178, 'Entwurf B'], [166, 42, 163, ''], [213, -72, 131, 'Frage'],
    ];
    scattered.forEach(([dx, dy, width, copy], i) => card(`rot-paper-${i}`, x + dx, y + dy, width, 59, {
      text: copy, color: i % 3 === 1 ? '#dfccaa' : paper, size: 23, depth: 2.2 + i * 0.75, lines: copy ? 1 : 3,
    }));
    thread('rot-marker', rrect(x - 88, y - 2, 176, 54, 13), coral, { closed: true, w: 4.5 });
    group('rot-tangle', () => {
      const points = Array.from({ length: 142 }, (_, i) => {
        const u = i / 141;
        const a = u * Math.PI * 11.6;
        return [x + (65 - 22 * u) * Math.sin(a) + 32 * u, y + 24 + (18 + 4 * u) * Math.sin(a * 1.31 + 0.5)];
      });
      book.tube(points, { ...coral, z: 8, w: 4.7 });
    });
    const locations = [[-208, 'Anfang'], [0, 'Mitte'], [208, 'Ende']];
    locations.forEach(([dx, value], i) => {
      text(`rot-position-${i}`, value, x + dx, y + 105, { size: 27 });
      thread(`rot-position-line-${i}`, [[x + dx, y + 76], [x + dx, y + 63]], i === 1 ? coral : gold, { w: 3.1 });
    });
    text('rot-term', 'Lost in the Middle', x, y + 194, { size: 41, ink: coral });
    text('rot-name', 'Context Rot', x, y + 194, { size: 45, ink: coral });
    card('rot-current', x + 153, y - 78, 223, 71, { text: 'Aktuelles Programm', color: mintPaper, size: 24, depth: 9 });
  }

  {
    const [x, y] = station.cost;
    headed('cost', 'Eingabe-Token', x, y - 153, 468);
    chalk('cost-bench', rrect(x - 303, y - 119, 606, 269, 21), { closed: true });
    const rows = [[-57, '1.000', 1], [51, '10.000', 10]];
    rows.forEach(([dy, amount, count], j) => {
      card(`cost-ask-${j}`, x - 210, y + dy + 8, 164, 52, { text: 'Einladung?', size: 22 });
      text(`cost-amount-${j}`, amount, x - 105, y + dy - 19, { size: 28, align: 'left' });
      chalk(`cost-rail-${j}`, [[x - 108, y + dy + 9], [x + 265, y + dy + 9]], { alpha: 0.35 });
      for (let i = 0; i < count; i += 1) {
        const cx = x - 93 + i * 38;
        const cy = y + dy + 9;
        group(`coin-${j}-${i}`, () => {
          book.button(cx, cy, { d: 30, color: '#d5a74f', gloss: 0.9, z: 2 });
          book.one([cx - 4, cy - 4], [cx + 4, cy + 4], { ...pearl, w: 2.4, z: 5 });
          book.one([cx - 4, cy + 4], [cx + 4, cy - 4], { ...pearl, w: 2.4, z: 5 });
        }, { pivot: [cx, cy] });
      }
    });
    text('cost-output', '+ Ausgabe', x - 211, y + 119, { size: 25 });
    text('cache-label', 'Cache-Treffer', x, y - 153, { size: 41, ink: mint });
    [-39, 54].forEach((dy, j) => {
      text(`cache-request-${j}`, `Anfrage ${j === 0 ? 'A' : 'B'}`, x - 275, y + dy + 9, { size: 23, align: 'left' });
      for (let i = 0; i < (j === 0 ? 8 : 6); i += 1) {
        const bx = x - 109 + i * 45;
        const end = i < 4;
        group(`cache-block-${j}-${i}`, () => {
          book.felt(bx, y + dy, 18, 16, { r: 4, color: end ? '#7ecfb6' : '#dbb473', z: 2 });
          const sample = i + (end ? 0 : j * 2);
          for (let stitch = 0; stitch < 3; stitch += 1) {
            const sx = bx - 9 + stitch * 8;
            const slope = ((sample + 1) >> stitch) & 1 ? 3.6 : -3.6;
            book.one([sx - 2, y + dy - slope], [sx + 2, y + dy + slope], { ...slate, w: 1.8, z: 3.5 });
          }
        }, { pivot: [bx, y + dy] });
      }
    });
    thread('cache-prefix', rrect(x - 138, y - 70, 187, 157, 17), mint, { closed: true, w: 4 });
    text('cache-caption', 'Gleicher Anfang', x - 36, y + 119, { size: 25, ink: mint });
  }

  {
    const [x, y] = station.harness;
    headed('harness', 'Agent Harness', x, y - 159, 405);
    chalk('harness-frame', rrect(x - 240, y - 132, 480, 284, 21), { closed: true });
    chalk('harness-tool-sockets', rrect(x + 33, y - 131, 197, 104, 13), { closed: true, alpha: 0.48 });
    chalk('harness-request-guide', harnessPath(), { alpha: 0.68 });
    thread('harness-request', harnessPath(), mint, { w: 3.9 });
    group('harness-shuttle', () => {
      const [cx, cy] = harnessPath()[0];
      book.bead(cx, cy, { d: 15, color: '#ade9d4', z: 5.4 });
      book.knot(cx, cy, { d: 5, ...mint, z: 7 });
    });
    thread('harness-test-link', curve([[x - 126, y + 27], [x - 42, y + 97, x + 16, y + 129, x + 132, y + 83]]), gold);
    group('harness-model', () => {
      const center = [x - 157, y + 2];
      const edge = circle(...center, 58, 6);
      const core = circle(...center, 26, 6);
      edge.forEach((point, i) => book.fill([[point, edge[(i + 1) % 6], core[(i + 1) % 6], core[i]]], {
        shades: [['#6fa8e6', '#548ac7'], ['#8a8ed2', '#9a9dde'], ['#53aab7', '#72c3c4']][i % 3], angle: 30 + 60 * i, w: 3.8, gloss: 0.75,
      }));
      book.fill([core], { ...pearl, angle: -26, w: 3.8 });
      book.back(edge, { ...gold, closed: true, w: 4.4, z: 2.3 });
      edge.slice(0, 6).forEach(([cx, cy]) => book.knot(cx, cy, { ...gold, d: 5.2, z: 3.2 }));
      book.knot(...center, { ...gold, d: 10, z: 3.5 });
      words('Modell', center[0], y + 83, { size: 26 });
    });
    card('harness-search', x + 136, y - 78, 188, 96, { text: 'Dateisuche', size: 26, lines: 2 });
    card('harness-test', x + 136, y + 84, 181, 82, { text: 'Tests', color: kraft, size: 26, lines: 1 });
    group('harness-gate', () => {
      const cx = x + 5;
      const cy = y - 83;
      book.button(cx, cy, { d: 35, color: '#8acdb1', z: 6 });
      book.check(cx, cy, 11, { ...slate, w: 2.7, z: 10 });
    }, { pivot: [x + 5, y - 83] });
    text('harness-permission', 'Berechtigung', x - 27, y - 114, { size: 18, ink: mint });
    card('harness-result', x - 88, y + 112, 221, 57, { text: 'Freigabe.docx', color: mintPaper, size: 24, depth: 5 });
    for (let i = 0; i < 3; i += 1) {
      card(`harness-extract-${i}`, x + i * 54 - 11, y + 21 + i * 10, 115, 49, { color: paper, lines: 3, depth: i * 1.4 + 2 });
    }
  }

  {
    const [x, y] = station.compact;
    headed('compact', 'Kompaktierung', x, y - 154, 420);
    chalk('compact-panel', rrect(x - 216, y - 124, 432, 277, 19), { closed: true });
    for (let i = 0; i < 6; i += 1) {
      card(`compact-sheet-${i}`, x - 23 + i * 9, y - 61 + i * 27, 269, 63, { color: i % 2 ? '#dfcba7' : paper, lines: 3, depth: 2 + i * 0.8 });
    }
    card('compact-summary', x, y - 2, 325, 85, { text: 'Übergabe', color: kraft, size: 31, lines: 1 });
    card('compact-vague', x, y - 2, 325, 85, { text: 'Zielgruppe geklärt', color: kraft, size: 29, lines: 1 });
    card('compact-note', x, y + 9, 359, 207, { color: paper });
    text('compact-note-head', 'Projektnotiz', x - 150, y - 48, { size: 30, align: 'left', ink: slate, z: 4.7 });
    group('compact-note-stitch', () => book.run([[x - 148, y + 29], [x + 145, y + 29]], {
      ...pencil, len: 5, gap: 4, w: 1.3, z: 4.4,
    }));
    text('compact-source', 'Quelle · Programm', x - 150, y + 67, { size: 25, align: 'left', ink: slate, z: 4.7 });
    text('compact-open', 'Offen · Raum', x - 150, y + 100, { size: 25, align: 'left', ink: slate, z: 4.7 });
    ruleCard('compact-rule', x + 12, y + 2, 259, 58);
    group('compact-pin', () => {
      book.bead(x + 111, y - 21, { color: '#b27c25', d: 9, z: 7 });
    });
  }

  {
    const [x, y] = station.fresh;
    headed('fresh', 'Neuer Chat', x, y - 154, 409);
    chalk('fresh-panel', rrect(x - 218, y - 122, 436, 268, 22), { closed: true });
    card('fresh-goal', x, y - 57, 354, 75, { text: 'Einladung fürs Team', size: 28 });
    card('fresh-source', x - 84, y + 33, 182, 63, { text: 'Programm', color: mintPaper, size: 24 });
    ruleCard('fresh-rule', x + 89, y + 43, 157, 59);
    thread('fresh-baste', rrect(x - 190, y - 104, 380, 191, 16), mint, { closed: true, w: 3.3 });
    envelope('fresh-reply', x, y + 11, 324, 127, 'Liebes Team,', { size: 36, fold: '#a0c6ad', button: '#458c70' });
    group('fresh-check', () => {
      const cx = x + 144;
      const cy = y - 77;
      book.button(cx, cy, { d: 35, color: '#7ac9a7', z: 6 });
      book.check(cx, cy, 13, { ...slate, w: 3, z: 9 });
    }, { pivot: [x + 144, y - 77] });
  }

  {
    const [x, y] = station.skill;
    headed('skill', 'Skill', x, y - 151, 386);
    chalk('skill-panel', rrect(x - 233, y - 119, 466, 277, 21), { closed: true });
    envelope('skill-reuse', x - 8, y + 12, 326, 132, 'Liebes Team,', { size: 34, fold: '#a0c6ad', button: '#458c70' });
    card('skill-cover', x - 77, y + 15, 259, 206, { color: kraft, depth: 2.6, bound: true });
    text('skill-name', 'Einladungen', x - 170, y - 48, { size: 30, ink: slate, align: 'left', z: 5 });
    ['Schritte', 'Regeln', 'Muster'].forEach((value, i) => {
      const cy = y - 10 + i * 41;
      group(`skill-row-${i}`, () => {
        book.button(x - 172, cy - 4, { d: 17, color: '#ad8244', z: 4 });
        book.check(x - 172, cy - 4, 6, { ...pearl, w: 1.5, z: 7 });
        words(value, x - 147, cy + 3, { size: 25, ink: slate, align: 'left', z: 4.5 });
      });
    });
    chalk('skill-slot', rrect(x + 65, y - 73, 147, 173, 12), { closed: true, alpha: 0.76 });
    card('skill-new', x + 140, y + 19, 143, 148, { text: 'Öffentliche\nDemo', color: mintPaper, size: 24, lines: 2, depth: 4 });
    card('skill-ask', x + 119, y + 93, 186, 55, { text: 'Freigabe?', color: paper, size: 25, depth: 7 });
    thread('skill-link', [[x + 41, y + 15], [x + 62, y + 15], [x + 78, y + 27]], mint, { w: 3.7 });
  }

  text('final-title', titles.title, 0, -519, { size: 81, ink: coral, weight: 850, width: 650 });
  text('final-subtitle', titles.subtitle, 0, -470, { size: 31, width: 640, weight: 730 });
}
