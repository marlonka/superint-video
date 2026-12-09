// Measures what is on screen in a live product, for a film that rebuilds its interface.
// Run it in the page: Chrome DevTools MCP `evaluate_script` with `sourcePath` set to this
// file and `filePath` set to where the table should go (process/live/<state>.json).
// Pass one element uid in `args` to measure only inside that element (a menu, the input).
// It reads the page and changes nothing.
//
// One row per part that is on screen, in reading order: controls, blocks of text, icons, and
// every box that paints a surface, a border or a shadow of its own, also when ::before or
// ::after paints it. Sizes are CSS pixels of the product; multiply by the film's factor.
// Colours are #rrggbb, or #rrggbbaa when translucent. `font` is size/line-height weight of
// the text actually drawn; `on` is the colour behind the part.
(root) => {
  const scope = root && root.nodeType === 1 ? root : document.body;
  const round = (n) => Math.round(n * 100) / 100;

  // Any CSS colour (rgb, oklch, color-mix, a resolved custom property) as hex.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const hexCache = new Map();
  const h2 = (v) => Math.round(v).toString(16).padStart(2, '0');
  const hex = (css) => {
    if (!css || css === 'none') return null;
    if (hexCache.has(css)) return hexCache.get(css);
    let out = null;
    const m = /^rgba?\(([^)]+)\)$/.exec(css);
    const ch = m ? m[1].split(/[ ,/]+/).map(parseFloat) : null;
    if (ch && ch.length >= 3 && ch.every((v) => !Number.isNaN(v))) {
      const a = ch.length > 3 ? ch[3] : 1;
      if (a > 0) out = '#' + h2(ch[0]) + h2(ch[1]) + h2(ch[2]) + (a < 1 ? h2(a * 255) : '');
    } else {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000';
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      if (a === 255) out = '#' + h2(r) + h2(g) + h2(b);
      else if (a > 0) out = '#' + h2((r * 255) / a) + h2((g * 255) / a) + h2((b * 255) / a) + h2(a);
    }
    hexCache.set(css, out);
    return out;
  };
  const solid = (c) => Boolean(c) && c.length === 7;

  const styleCache = new Map();
  const css = (el) => {
    let s = styleCache.get(el);
    if (!s) styleCache.set(el, (s = getComputedStyle(el)));
    return s;
  };

  const onScreen = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (r.width <= 1 && r.height <= 1) return false; // a label kept for screen readers only
    if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = css(n);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
    }
    return true;
  };

  // The colour a viewer sees behind an element: the first opaque background on the way up.
  const groundOf = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = css(n);
      const c = hex(s.backgroundColor);
      if (solid(c)) return c;
      if (s.backgroundImage && s.backgroundImage !== 'none') return 'image';
    }
    return '#ffffff';
  };

  const ownText = (el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .filter(Boolean)
      .join(' ');

  const clean = (t, max = 160) => (t || '').replace(/\s+/g, ' ').trim().slice(0, max);
  const labelOf = (el) =>
    clean(
      el.getAttribute('aria-label') ||
        el.getAttribute('placeholder') ||
        el.getAttribute('data-placeholder') ||
        el.getAttribute('title') ||
        el.getAttribute('alt') ||
        el.innerText
    );

  const kindOf = (el) => {
    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute('role');
    if (role && role !== 'presentation' && role !== 'none') return role;
    if (tag === 'a') return 'link';
    if (tag === 'button' || tag === 'summary') return 'button';
    if (tag === 'input') return 'input:' + (el.type || 'text');
    if (tag === 'textarea' || el.isContentEditable) return 'textbox';
    if (tag === 'select') return 'select';
    if (/^h[1-6]$/.test(tag)) return 'heading' + tag[1];
    if (tag === 'svg') return 'icon';
    if (/^(img|picture|canvas|video)$/.test(tag)) return tag;
    if (/^(li|td|th|pre|code|blockquote|label)$/.test(tag)) return tag;
    return ownText(el) ? 'text' : 'box';
  };

  const skip = /^(script|style|noscript|template|head|meta|link|path|g|circle|rect|line|polyline|polygon|ellipse|defs|use|mask|clippath|lineargradient|stop|symbol|br|wbr)$/;
  const control = /^(a|button|input|textarea|select|summary|svg|img|canvas|video|h[1-6])$/;
  const ownerSel = 'a,button,summary,[role="button"],[role="menuitem"],[role="option"],[role="tab"],[role="link"]';
  const inline = (s) => s.display.startsWith('inline') || s.display === 'contents';
  const blockOf = (el) => {
    let n = el.parentElement;
    while (n && n !== document.body && inline(css(n))) n = n.parentElement;
    return n || document.body;
  };

  const paint = (s, parentGround) => {
    const bg = hex(s.backgroundColor);
    const out = {};
    if (s.backgroundImage && s.backgroundImage !== 'none') out.bgImage = s.backgroundImage.slice(0, 160);
    // A border may stand on one side only (the line beside a side rail).
    const edges = ['Top', 'Right', 'Bottom', 'Left']
      .map((d) => ({ d, w: parseFloat(s[`border${d}Width`]) || 0, c: hex(s[`border${d}Color`]), st: s[`border${d}Style`] }))
      .filter((e) => e.w > 0 && e.st !== 'none' && e.c);
    if (edges.length === 4 && edges.every((e) => e.w === edges[0].w && e.c === edges[0].c)) out.border = `${round(edges[0].w)} ${edges[0].c}`;
    else if (edges.length) out.border = edges.map((e) => `${e.d.toLowerCase()} ${round(e.w)} ${e.c}`).join(', ');
    if (s.boxShadow && s.boxShadow !== 'none') out.shadow = s.boxShadow;
    // A surface the same colour as its ground still counts when an edge or a shadow lifts it.
    if (bg && (bg !== parentGround || out.border || out.shadow)) out.bg = bg;
    return out;
  };

  const radiusOf = (s) => {
    const rad = [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].map((v) => round(parseFloat(v) || 0));
    if (!rad.some((v) => v > 0)) return undefined;
    return rad.every((v) => v === rad[0]) ? String(rad[0]) : rad.join(' ');
  };

  const sides = (s, name) => {
    const v = ['Top', 'Right', 'Bottom', 'Left'].map((d) => round(parseFloat(s[name + d]) || 0));
    if (v.every((x) => x === 0)) return undefined;
    return v.every((x) => x === v[0]) ? String(v[0]) : v.join(' ');
  };

  const fontOf = (s) => `${round(parseFloat(s.fontSize))}/${s.lineHeight === 'normal' ? 'normal' : round(parseFloat(s.lineHeight))} ${s.fontWeight}`;
  const typeInto = (row, s) => {
    row.font = fontOf(s);
    if (s.letterSpacing !== 'normal' && parseFloat(s.letterSpacing) !== 0) row.tracking = round(parseFloat(s.letterSpacing));
    row.color = hex(s.color);
    if (s.textDecorationLine && s.textDecorationLine !== 'none') row.decoration = s.textDecorationLine;
  };

  const rows = [];
  const rowOf = new Map();
  const blocks = new Map(); // a block of running text -> the styles of the pieces inside it
  const families = new Map();
  const all = [scope, ...scope.querySelectorAll('*')];

  for (const el of all) {
    const tag = el.tagName.toLowerCase();
    if (skip.test(tag) || !onScreen(el)) continue;
    const s = css(el);
    const r = el.getBoundingClientRect();
    const parentGround = groundOf(el.parentElement || el);
    const painted = paint(s, parentGround);
    const text = ownText(el);
    const isControl = control.test(tag) || el.hasAttribute('role') || el.isContentEditable;
    const owner = el.closest(ownerSel);
    if (text) families.set(s.fontFamily, (families.get(s.fontFamily) || 0) + 1);

    // Words and phrases inside a line of text belong to their block: one row per paragraph,
    // not one per word. Inside a control, the control's own row carries the label.
    if (text && !isControl && inline(s) && !Object.keys(painted).length) {
      if (!owner) {
        const b = blockOf(el);
        let e = blocks.get(b);
        if (!e) blocks.set(b, (e = new Map()));
        const key = `${fontOf(s)} ${hex(s.color)}`;
        e.set(key, (e.get(key) || 0) + text.length);
      }
    } else if (isControl || text || Object.keys(painted).length) {
      const kind = kindOf(el);
      const row = {
        kind,
        name: kind === 'icon' || (kind === 'box' && !text) ? labelOf(owner || el).slice(0, 70) : labelOf(el),
        x: round(r.left),
        y: round(r.top),
        w: round(r.width),
        h: round(r.height),
      };
      // The type of the label that is drawn: the control's own text, or the first text inside it.
      const labelled = /textbox|input|select|heading|link|button|menuitem|option|tab|checkbox|radio|switch|li|td|th|label|pre|code/.test(kind);
      if (text) typeInto(row, s);
      else if (labelled) {
        const t = [...el.querySelectorAll('*')].find((c) => ownText(c) && onScreen(c));
        if (t) {
          typeInto(row, css(t));
          const tr = t.getBoundingClientRect();
          row.textAt = `${round(tr.left)},${round(tr.top)} ${round(tr.width)}x${round(tr.height)}`;
        } else if (/textbox|input|select/.test(kind)) typeInto(row, s);
      }
      Object.assign(row, painted);
      row.on = parentGround;
      const rad = radiusOf(s);
      if (rad) row.radius = rad;
      const pad = sides(s, 'padding');
      if (pad) row.pad = pad;
      if (s.gap && s.gap !== 'normal' && parseFloat(s.gap) > 0) row.gap = s.gap;
      if (parseFloat(s.opacity) < 1) row.opacity = round(parseFloat(s.opacity));
      if (kind === 'icon') {
        if (s.stroke !== 'none') row.stroke = `${hex(s.stroke) || s.stroke} ${s.strokeWidth}`;
        if (s.fill !== 'none') row.fill = hex(s.fill) || s.fill;
        row.viewBox = el.getAttribute('viewBox') || undefined;
        row.color = hex(s.color);
      }
      if (tag === 'input' || tag === 'textarea') {
        if (el.getAttribute('placeholder')) row.placeholder = `${clean(el.getAttribute('placeholder'))} ${hex(getComputedStyle(el, '::placeholder').color)}`;
        if (el.value) row.value = clean(el.value);
      }
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') row.disabled = true;
      for (const a of ['aria-expanded', 'aria-pressed', 'aria-checked', 'aria-selected', 'aria-current', 'aria-haspopup', 'data-state']) {
        const v = el.getAttribute(a);
        if (v != null) (row.state ||= {})[a.replace(/^(aria|data)-/, '')] = v;
      }
      if (tag === 'a' && el.getAttribute('href')) row.href = el.getAttribute('href').slice(0, 140);
      rows.push(row);
      rowOf.set(el, row);
    }

    // Surfaces and labels drawn by ::before and ::after (a button's coloured disc often is one).
    for (const which of ['::before', '::after']) {
      const p = getComputedStyle(el, which);
      if (!p.content || p.content === 'none' || p.content === 'normal' || p.display === 'none') continue;
      const pp = paint(p, groundOf(el));
      const label = p.content.replace(/^"|"$/g, '');
      const hasText = Boolean(label) && !/^(counter|attr|url)\(/.test(label);
      if (!Object.keys(pp).length && !hasText) continue;
      const pw = parseFloat(p.width);
      const ph = parseFloat(p.height);
      const row = {
        kind: 'pseudo' + which,
        name: hasText ? clean(label) : labelOf(owner || el).slice(0, 70),
        x: round(r.left),
        y: round(r.top),
        w: Number.isNaN(pw) ? round(r.width) : round(pw),
        h: Number.isNaN(ph) ? round(r.height) : round(ph),
      };
      if (hasText) typeInto(row, p);
      Object.assign(row, pp);
      const rad = radiusOf(p);
      if (rad) row.radius = rad;
      if (parseFloat(p.opacity) < 1) row.opacity = round(parseFloat(p.opacity));
      rows.push(row);
    }
  }

  for (const [block, styles] of blocks) {
    const ranked = [...styles.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    let row = rowOf.get(block);
    if (row) {
      row.name = clean(block.innerText);
      const mine = `${row.font} ${row.color}`;
      const also = ranked.filter((k) => k !== mine);
      if (also.length) row.also = also.slice(0, 3);
      continue;
    }
    if (!onScreen(block) || block.closest(ownerSel)) continue;
    const r = block.getBoundingClientRect();
    const [font, weight, color] = ranked[0].split(' ');
    row = { kind: 'text', name: clean(block.innerText), x: round(r.left), y: round(r.top), w: round(r.width), h: round(r.height), font: `${font} ${weight}`, color };
    if (ranked.length > 1) row.also = ranked.slice(1, 4);
    row.on = groundOf(block);
    rows.push(row);
  }
  rows.sort((a, b) => a.y - b.y || a.x - b.x);

  // Which family of a font stack the browser actually draws with on this computer.
  const mctx = document.createElement('canvas').getContext('2d');
  const probe = 'mmmmmmmmmmlli10OQgW@';
  const width = (font) => {
    mctx.font = `72px ${font}`;
    return mctx.measureText(probe).width;
  };
  const drawn = (stack) => {
    for (const raw of stack.split(',')) {
      const bare = raw.trim().replace(/^["']|["']$/g, '');
      if (/^(serif|sans-serif|monospace|cursive|fantasy|math)$/.test(bare)) return bare;
      const q = /^[a-z-]+$/.test(bare) ? bare : `"${bare}"`;
      if (width(`${q}, monospace`) !== width('monospace') || width(`${q}, serif`) !== width('serif')) return bare;
    }
    return 'the browser default';
  };

  const base = css(document.body);
  return {
    page: {
      url: location.origin + location.pathname,
      title: document.title,
      lang: document.documentElement.lang || navigator.language,
      viewport: `${innerWidth}x${innerHeight}x${devicePixelRatio}`,
      scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
      scroll: `${Math.round(scrollX)},${Math.round(scrollY)}`,
      ground: groundOf(document.body),
      ink: hex(base.color),
      font: fontOf(base),
      fonts: [...families.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([stack, n]) => ({ drawnWith: drawn(stack), stack: stack.slice(0, 160), texts: n })),
      scoped: scope !== document.body,
    },
    count: rows.length,
    parts: rows,
  };
}
