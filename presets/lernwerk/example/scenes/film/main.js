// Prompting ChatGPT: the basics. One white workspace, one camera, one prompt that grows by a part
// per lesson. Everything on screen is a pure function of the film's time; the times come from
// the voice (scenes/cues.js).
import { defineScene } from '/runtime/scene.js';
import {
  fontsReady, eases, span, during, keyed, cameraAt, applyCamera, enter, show, press, mark, caretOn,
  typist, typedCount, typedSeconds, streamer, h, icon, cursorSvg, composer, message, fileChip, tag, hud,
  checkCameraProps, checkCamera, clamp01, lerp,
} from '../../kit/lernwerk.js';
import { T } from '../cues.js';
import * as C from './content.js';

const $ = id => document.getElementById(id);
const world = $('world');

// ---------------------------------------------------------------- the workspace

const Z0 = 0.7;                                   // the overview shows the world at 70 %
const VIEW = { w: 1920 / Z0, h: 1080 / Z0 };
const M = { x: 1340, y: 44, w: 1300, h: 1336 };   // the main window
const MX = M.x + M.w / 2;
const CPS = 34;                                   // typing speed, characters a second
const WPS = 15;                                   // an answer streams at this many words a second

h('div', 'dots', '', world);

// ---- the teaching column
const left = h('div', '', '', world);
left.id = 'left';

const title = h('div', 'blk', `
  <span class="lw-tag c-ink plain">E-training</span>
  <h1 class="t-display" data-prop="title"></h1>
  <p class="t-statement" data-prop="subtitle"></p>
  <div class="facts"><span class="lw-chip soft">${icon('book', 32)}5 lessons</span><span class="lw-chip soft">${icon('clock', 32)}3 minutes</span></div>`, left);
title.id = 'title';

const promise = h('div', 'blk lesson', `
  <div class="row"><span class="lw-tag c-ink plain">For a bigger task</span></div>
  <h2 class="t-headline">A good briefing</h2>
  <p class="sub">Four parts and one habit</p>
  <div class="tags">${C.RECAP.map(r => `<span class="lw-tag ${r.colour}${r.colour === 'c-ink' ? ' plain' : ''}">${r.label}</span>`).join('')}</div>`, left);
promise.id = 'promise';
const promiseTags = [...promise.querySelectorAll('.tags .lw-tag')];

// one small sign from the icon family in front of each lesson's extra line
const lessonIcons = ['target', 'users', 'bulb', 'shield', 'chat'];
const lessons = C.LESSONS.map((l, i) => h('div', 'blk lesson', `
  <div class="row"><span class="lw-num">${i + 1}</span><span class="lw-tag ${l.colour}${l.colour === 'c-ink' ? ' plain' : ''}">${l.tag}</span></div>
  <h2 class="t-headline">${l.head}</h2>
  <p class="sub">${l.sub}</p>${l.extra ? `<span class="lw-chip soft extra">${icon(lessonIcons[i], 32)}${l.extra}</span>` : ''}`, left));
const lessonExtras = lessons.map(el => el.querySelector('.extra'));

const recap = h('div', 'blk', `<p class="t-statement">Before you send</p>${C.RECAP.map(r => `
  <div class="lw-check ${r.colour}"><span class="box">${icon('check', 36, 2.8)}</span><span class="txt"><b>${r.label}</b><span>${r.text}</span></span></div>`).join('')}`, left);
recap.id = 'recap';
const recapRows = [...recap.querySelectorAll('.lw-check')];

const messageBlk = h('div', 'blk', `
  <h2 class="t-headline">No tricks.<br>A good briefing.</h2>
  <div class="tags">${C.RECAP.map(r => `<span class="lw-tag ${r.colour}${r.colour === 'c-ink' ? ' plain' : ''}">${r.label}</span>`).join('')}</div>`, left);
messageBlk.id = 'message';

// ---- window parts
// The window's bar is the lesson's own frame: the product's name as plain text and the one button
// the film presses. The product's rail of icons and its sign-in buttons are left out, not rebuilt.
const bar = () => `<span class="lw-model"><span class="name">ChatGPT</span></span><span class="grow"></span><span class="lw-iconbtn newchat">${icon('edit', 36)}</span>`;
const partsHtml = C.PARTS.map(p => `<span class="lw-mark ${p.colour}" data-part="${p.id}">${p.text}</span>`).join(' ');

// ---- the weak window
const bwin = h('div', 'lw-window', `<div class="lw-bar">${bar()}</div><div class="lw-thread"></div><div class="lw-foot"></div>`, world);
bwin.id = 'bwin';
const bthread = bwin.querySelector('.lw-thread');
const bwrap = h('div', 'wrap', '', bthread);
const bfile = fileChip(bwrap, C.FILE.name, C.FILE.kind);
const brow = h('div', 'brow', '', bwrap);
const btag = tag(brow, 'Two words', 'c-red');
const bbubble = message(brow, 'user', C.WEAK.prompt);
const banswer = message(bthread, 'ai', C.WEAK.answer);
const bstream = streamer(banswer);
// the line at the end of a conversation stands over the input, as in the product
h('div', 'disc', C.DISCLAIMER, bwin.querySelector('.lw-foot'));
const bcomp = composer(bwin.querySelector('.lw-foot'), { placeholder: C.PLACEHOLDER });

// what the two words got, said beside the window while the camera is close
const verdict = h('div', 'verdict', '<span>Four paragraphs.</span><span class="dim">Nothing you can use.</span>', world);

// ---- the main window
const mwin = h('div', 'lw-window', `<div class="lw-bar">${bar()}</div><div class="lw-thread"><div id="greet">${C.GREETING}</div><div id="flow"></div></div><div class="lw-foot"><div id="slot"><div id="tags"></div></div></div>`, world);
mwin.id = 'mwin';
const flow = $('flow');
const foot = mwin.querySelector('.lw-foot');
const newchat = mwin.querySelector('.newchat');
const item = cls => h('div', `item ${cls || ''}`, '', flow);

const itemBubble = item('clip');
const mwrap = h('div', 'wrap', '', itemBubble);
const mfile = fileChip(mwrap, C.FILE.name, C.FILE.kind);
const bubble = message(mwrap, 'user', partsHtml);
const bubbleMarks = [...bubble.querySelectorAll('.lw-mark')];

const itemAnswer = item();
const answerwrap = h('div', '', '', itemAnswer);
answerwrap.id = 'answerwrap';
const answer = message(answerwrap, 'ai', C.ANSWER);
const ghost = h('div', '', '', answerwrap);
ghost.id = 'ghost';
const ghostNotes = ['5 bullets', 'Under 120 words', '1 recommendation'].map(text => h('span', 'lw-tag c-amber note', text));
const wrongNote = h('span', 'lw-tag c-red note', 'A wrong number?');
const think = h('div', 'lw-thinking', 'Thinking', answerwrap);
think.id = 'think';
think.style.position = 'absolute';
think.style.left = '0';
think.style.top = '0';
const actions = h('div', 'lw-actions', ['copy', 'share'].map(n => `<span>${icon(n, 42, 1.6)}</span>`).join(''), itemAnswer);
const astream = streamer(answer);
const gapMark = $('gap');

const follow = C.FOLLOW.map(f => {
  const ib = item();
  const wrap = h('div', 'wrap', '', ib);
  const b = message(wrap, 'user', f.prompt);
  const ia = item();
  const a = message(ia, 'ai', f.answer);
  return { ib, b, ia, a, stream: streamer(a, { fade: 3 }), prompt: f.prompt };
});

// ---- the input
const tagsRow = $('tags');
const tags = C.PARTS.map(p => tag(tagsRow, p.tag, p.colour));
const comp = composer(foot, { placeholder: C.PLACEHOLDER });
comp.field.innerHTML = `<span class="lw-caret" id="phc"></span><span class="ph">${C.PLACEHOLDER}</span><span id="pw">${C.WEAK.prompt}</span><span id="pm">${partsHtml}</span><span id="pf0">${C.FOLLOW[0].prompt}</span><span id="pf1">${C.FOLLOW[1].prompt}</span>`;
const ph = comp.field.querySelector('.ph');
const phCaret = $('phc');
const pm = $('pm');
const pmMarks = [...pm.querySelectorAll('.lw-mark')];
const typeMain = typist(pm);
const typeFollow = [typist($('pf0')), typist($('pf1'))];
// "Instead of 'summarize this', we write": the two-word prompt is typed into the same input, its
// second word is deleted, and the goal goes on from the word the two prompts share.
const pw = $('pw');
const typeWeak = typist(pw);
let KEEP = 0;
while (KEEP < C.WEAK.prompt.length && C.WEAK.prompt[KEEP] === C.PARTS[0].text[KEEP]) KEEP++;
const weakTag = tag(tagsRow, 'Two words', 'c-red');
weakTag.classList.add('weak');
const cfile = fileChip(comp.files, C.FILE.name, C.FILE.kind);
h('span', 'rm', icon('x', 18, 2.6), cfile);     // a file in the input can still be taken out: the small round button on its corner
const disc = h('div', '', `<span class="lw-under">${C.DISCLAIMER}</span>`, $('slot'));
disc.id = 'disc';
const discMark = disc.firstElementChild;

// what special syntax looks like, to be crossed out
const syntax = ['### TASK ###', '{{context}}', '<format>'].map(text => {
  const chip = h('span', 'lw-chip soft syn', `<span class="lw-strike t-mono"></span>`, world);
  chip.firstElementChild.textContent = text;
  chip.style.position = 'absolute';
  return chip;
});

// ---- the plus menu, the pointer, the "same" rings
const menu = h('div', 'lw-menu', C.MENU.map(r => `<div class="row">${icon(r.icon, 42, 1.7)}<span class="txt"><b>${r.label}</b></span></div>`).join(''), world);
menu.id = 'menu';
const menuRows = [...menu.querySelectorAll('.row')];
const rings = [0, 1, 2, 3].map(() => h('div', 'same', '', world));
const habitRing = h('div', 'same', '', world);
const firstRings = [h('div', 'same', '', world), h('div', 'same', '', world)];
const diffRing = h('div', 'same', '', world);
const cursor = h('div', 'lw-cursor', cursorSvg, world);

// ---- lesson counter and end card
const counter = hud($('footer'), { course: C.COURSE, steps: 5 });
const end = $('end');
end.innerHTML = `<h1 class="t-display" data-prop="endLine"></h1><div class="tags">${C.RECAP.map(r => `<span class="lw-tag ${r.colour}${r.colour === 'c-ink' ? ' plain' : ''}">${r.label}</span>`).join('')}</div><div class="sub" data-prop="endSub"></div>`;
const endParts = [...end.children];

// ---------------------------------------------------------------- layout, measured once

let L = null;
const box = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
const mid = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

function measure() {
  world.style.transform = 'none';
  // the finished thread: every item in place
  for (const node of flow.children) { node.style.display = ''; node.style.height = ''; }
  tagsRow.style.display = 'none';
  comp.files.style.display = 'none';
  typeMain.type(0, 0);
  typeFollow.forEach(tp => tp.type(0, 0));
  typeWeak.type(0, 0);
  pw.style.display = 'none';
  ph.style.display = '';
  comp.fit();
  flow.style.transform = '';
  const threadBox = box(mwin.querySelector('.lw-thread'));
  // Seen from the top (the recap, the last scene), the thread ends under the first answer's row
  // of icons: the gap to the first follow-up is wide enough to keep its bubble below the input,
  // instead of half of it fading at the thread's lower edge.
  itemAnswer.style.paddingBottom = '';
  const iconsEnd = box(actions).y + box(actions).h;
  itemAnswer.style.paddingBottom = `${Math.max(30, Math.ceil(threadBox.y + threadBox.h + 6 - iconsEnd))}px`;
  // The follow-ups are watched through cams.follow, whose top edge lies inside the thread. The
  // thread is scrolled so that this edge lies between two things and never across a line of text:
  // under the prompt's bubble while the first follow-up is typed (scroll0), and just over the
  // first follow-up's bubble from its send on (scroll1: a new message goes to the top, as in the
  // product), and just over the table when the second follow-up is sent (scroll2), so the table,
  // the second follow-up and its answer all stand clear of the thread's lower edge.
  const edge = cams.follow.y - 540 / cams.follow.z;
  L = {
    bubbleH: itemBubble.offsetHeight,
    threadH: threadBox.h,
    scroll0: Math.max(0, box(bubble).y + box(bubble).h - (edge - 12)),
    scroll1: Math.max(0, box(follow[0].ib).y - (edge + 27)),
    scroll2: Math.max(0, box(follow[0].ia).y - (edge + 16)),
    newchat: mid(box(newchat)),
    plus: mid(box(comp.plus)),
    send: mid(box(comp.send)),
    compBox: box(comp.el),
    names: [box(bwin.querySelector('.lw-model')), box(mwin.querySelector('.lw-model'))],
    files: [box(bfile), box(mfile)],
  };
  // the outline of the answer: one bar per block, where the block will stand
  const blocks = [answer.querySelector('h4'), ...answer.querySelectorAll('li'), answer.querySelector('#rec')];
  const widths = [0.52, 0.78, 0.56, 0.62, 0.6, 0.4, 0.44];
  const FULL = 0.8;                                // a bar at full length ends before the notes' column at the right
  ghost.innerHTML = '';
  L.ghost = blocks.map((el, i) => {
    const isItem = el.tagName === 'LI';
    const first = el.querySelector('.w');
    const firstBox = first.getBoundingClientRect();
    const wrapBox = answerwrap.getBoundingClientRect();
    const top = firstBox.top - wrapBox.top + (firstBox.height - 30) / 2;
    const x = isItem ? Math.round(firstBox.left - wrapBox.left) : 0;   // a bullet's bar starts where its text starts
    // the outline keeps the answer's own build: a strong bar for the heading, and in each bullet
    // and in the recommendation a strong first part for the bold lead-in
    const bar = h('i', i === 0 ? 'head' : 'lead', '', ghost);
    bar.style.setProperty('--lead', `${[0, 47, 40, 44, 49, 50, 41][i]}%`);   // lead-ins differ in length, as the real ones do
    bar.style.left = `${x}px`;
    bar.style.top = `${top}px`;
    const w = (wrapBox.width - x) * FULL;
    bar.style.width = `${w}px`;
    let dot = null;
    if (isItem) {
      dot = h('b', '', '', ghost);
      dot.style.left = `${x - 44}px`;
      dot.style.top = `${top + 9}px`;
    }
    // a block that runs to a second line gets a second, shorter bar
    const all = [...el.querySelectorAll('.w')];
    const lastBox = all[all.length - 1].getBoundingClientRect();
    let bar2 = null;
    if (lastBox.top > firstBox.top + 12) {
      bar2 = h('i', '', '', ghost);
      bar2.style.left = `${x}px`;
      bar2.style.top = `${top + (lastBox.top - firstBox.top)}px`;
      bar2.style.width = `${(wrapBox.width - x) * 0.3}px`;
    }
    const index = [...answer.querySelectorAll('.w')].indexOf(first);
    return { bar, bar2, dot, short: widths[i] / FULL, index, top, w, w2: (wrapBox.width - x) * 0.3 };
  });
  // three notes name what the outline shows, in the output's colour
  ghostNotes.forEach(note => ghost.appendChild(note));
  ghostNotes[0].style.top = `${(L.ghost[3].top + L.ghost[5].top) / 2 - 12}px`;
  ghostNotes[1].style.top = `${L.ghost[0].top - 12}px`;
  ghostNotes[2].style.top = `${L.ghost[6].top - 12}px`;
  ghost.appendChild(wrongNote);
  wrongNote.style.top = `${L.ghost[2].top - 12}px`;
  think.style.top = `${L.ghost[0].bar.offsetTop - 8}px`;
  // The menu hangs on its button and opens upward: its bottom edge stands just over the row of
  // buttons, under the input's last line of text, and it is wide and tall enough to cover the file
  // chip and the tags whole. It cuts through no line of text from above or below, and it ends
  // 3 px under the last line's box, so the highlighter (a little taller than its line) leaves no
  // coloured hairline along the menu's edge.
  menu.style.top = `${L.plus.y - 34 - 7 - menu.offsetHeight}px`;
  // The pointer lands in the free right part of a row, past the row's name and a little under its
  // middle: it presses the row and covers no letter of the name the voice is saying.
  L.rows = menuRows.map(row => { const b = box(row); return { x: b.x + b.w * 0.8, y: b.y + b.h / 2 + 6 }; });
  // the crossed-out syntax chips stand in a row above the input
  const total = syntax.reduce((sum, chip) => sum + chip.offsetWidth, 0) + 2 * 22;
  let x = MX - total / 2;
  for (const chip of syntax) {
    chip.style.left = `${x}px`;
    chip.style.top = `${M.y + M.h - 494}px`;       // midway between the greeting (to 790) and the tag row (from 1064)
    x += chip.offsetWidth + 22;
  }
  // rings on the two names and the two files
  // A ring is a 4 px line outside its box. Its pad stays small enough that the line clears the
  // neighbours: the file chip 20 px above a bubble, the bubble under a file, the icons under the answer.
  const ring = (el, b, pad, top = pad, bottom = pad) => { el.style.left = `${b.x - pad}px`; el.style.top = `${b.y - top}px`; el.style.width = `${b.w + 2 * pad}px`; el.style.height = `${b.h + top + bottom}px`; };
  // (the names' rings are flatter than wide: 16 px of the title row stay free over them, so the ring
  // does not crowd the window's top edge)
  ring(rings[0], L.names[0], 14, 7, 7); ring(rings[1], L.names[1], 14, 7, 7);
  ring(rings[2], L.files[0], 5); ring(rings[3], L.files[1], 5);
  rings[0].style.borderRadius = rings[1].style.borderRadius = '22px';
  rings[2].style.borderRadius = rings[3].style.borderRadius = '31px';
  ring(habitRing, L.compBox, 10);
  habitRing.style.borderRadius = '70px';
  ring(diffRing, box(bbubble), 6);
  diffRing.style.borderRadius = '53px';
  ring(firstRings[0], box(bubble), 6);
  firstRings[0].style.borderRadius = '53px';
  ring(firstRings[1], box(answer), 22, 14, 8);
  firstRings[1].style.borderRadius = '30px';
}

// ---------------------------------------------------------------- the camera's route

const OV = { x: VIEW.w / 2, y: VIEW.h / 2, z: Z0 };
// Without the lesson counter the frame is 88 px taller: the overview then sits on the windows'
// own middle, so they stand with the same air above and below.
const OV0 = { ...OV, y: M.y + M.h / 2 };
// The two windows side by side ("same ChatGPT, same report"): the frame sits on the pair's own
// middle, so the page left of the weak window is as wide as the page right of the main one.
const PAIR = { ...OV0, x: (150 + M.x + M.w) / 2 };
const cams = {
  weak: { x: 1065, y: 712, z: 0.76 },
  comp1: { x: MX, y: 1081, z: 1.3 },             // the window's bottom edge stands clear of the counter
  comp2: { x: MX, y: 1076, z: 1.24 },              // (the same at the end of each hold's creep:
  comp3: { x: MX, y: 1055, z: 1.2 },               //  y >= 1380 - 412 / (z * cap), 40 px of page over the counter)
  ghost: { x: MX, y: 450, z: 1.16 },               // the outline alone: the counter crosses the empty thread, not the input
  comp4: { x: MX, y: 1078, z: 1.26 },              // tags, the whole input, the line under it; the outline stays above the frame
  thread: { x: MX, y: 650, z: 1.0 },
  // After the send the frame's top edge always lies between two things, never across a line of text:
  // "gap" shows the whole answer and the input (its top edge, 618 to 622, in the room between the
  // prompt's bubble, to 603, and the answer's heading, from 643), "disc" pushes in on the five
  // bullets, the line at the conversation's end and the input (its top edge, 691 to 699, between
  // the heading, to 679, and bullet 1, from 719).
  gap: { x: MX, y: 1084, z: 1.16 },
  disc: { x: MX, y: 1106, z: 1.3 },
  follow: { x: MX, y: 1007, z: 1.1 },              // from inside the thread down to the window's edge: the whole input, where the follow-ups are typed
};
/**
 * Stations `[arrive, camera, travel, cap]`: the camera is there at `arrive` after `travel` seconds on
 * the way, and creeps in by half a percent a second (at most `cap`) until it leaves for the next one.
 * Every lesson card brings it back to the overview, so the film breathes with its chapters.
 */
const CREEP = 0.005;
const route = [
  [0, OV0, 0, 1.04],
  [T.sum + 0.2, cams.weak, 1.6, 1.04],
  [T.same - 0.1, PAIR, 1.1, 1.026],
  [T.bigger + 0.35, OV0, 1.1, 1.026],            // the weak window leaves: back to column and window
  [T.l1 + 0.3, OV, 1.3, 1.03],
  [T.l1type - 0.4, cams.comp1, 3.2, 1.06],      // a slow push; the lesson card steps aside as it starts
  [T.l2 + 0.5, OV, 1.5, 1.03],
  [T.l2attach - 1.6, cams.comp2, 1.7, 1.09],
  [T.l3 + 0.8, OV, 1.3, 1.03],
  [T.l3type - 0.1, cams.comp3, 1.5, 1.05],
  [T.l3five - 0.3, cams.ghost, 1.2, 1.05],
  [T.l3use + 0.2, OV, 1.5, 1.03],
  [T.l4 + 0.4, OV, 1.3, 1.03],
  [T.l4type - 0.3, cams.comp4, 1.5, 1.05],
  [T.answer - 0.1, cams.thread, 1.1, 1.05],
  [T.gap - 0.3, cams.gap, 1.3, 1.04],
  [T.read + 0.1, cams.disc, 1.2, 1.04],
  [T.l5 + 0.6, OV, 1.2, 1.03],
  [T.f1 - 0.8, cams.follow, 1.6, 1.02],          // a small creep: its top edge has to stay in a gap of the thread
  [T.recap + 0.5, OV, 1.5, 1.03],
  [T.message + 0.4, PAIR, 1.4, 1.03],
  [T.tricks + 0.1, OV0, 1.2, 1.055],             // the creep runs to the last frame: under the end card only the dot grid travels
];
const camKeys = [];
route.forEach(([at, cam, , cap], i) => {
  const next = route[i + 1];
  const leave = next ? Math.max(at + 0.05, next[0] - next[2]) : T.end;
  camKeys.push([at, cam, eases.travel]);
  camKeys.push([leave, { ...cam, z: cam.z * Math.min(cap, 1 + CREEP * (leave - at)) }, eases.linear]);
});

// ---------------------------------------------------------------- small helpers

/** In at `a`, out at `b`, from an offset: sets opacity, transform and visibility. */
function pose(el, t, a, b = Infinity, { x = 0, y = 22, len = 0.45, outLen = 0.28, ox = 0, oy = -12, scale = 1 } = {}) {
  const pin = span(t, a, a + len, eases.out);
  const pout = b === Infinity ? 0 : span(t, b - outLen, b, eases.in);
  const o = clamp01(pin * 1.25) * (1 - pout);
  el.style.opacity = o.toFixed(4);
  el.style.visibility = o <= 0.001 ? 'hidden' : '';
  el.style.transform = `translate(${((1 - pin) * x + pout * ox).toFixed(2)}px, ${((1 - pin) * y + pout * oy).toFixed(2)}px) scale(${lerp(scale, 1, pin).toFixed(4)})`;
  return o;
}
const setShown = (el, on) => { el.style.display = on ? '' : 'none'; };

// ---------------------------------------------------------------- the film

const lessonStart = [T.l1, T.l2, T.l3, T.l4, T.l5];
const lessonNames = C.LESSONS.map(l => l.tag);
const partTimes = [T.l1type, T.l2type, T.l3type, T.l4type];
const partTexts = C.PARTS.map((p, i) => p.text + (i < C.PARTS.length - 1 ? ' ' : ''));
const partDone = partTimes.map((at, i) => at + typedSeconds(partTexts[i], CPS));
const answerDone = T.answer + astream.length / WPS;
const f = [
  { type: T.f1 - 0.15, send: T.f1 + 1.35 },
  { type: T.f2 - 0.15, send: T.f2 + 1.75 },
];
let titleText = null, subText = null, endText = null, endSubText = null;

defineScene({
  ready: fontsReady,
  props: {
    title: { type: 'text', default: 'Prompting ChatGPT', label: 'Title' },
    subtitle: { type: 'text', default: 'The basics', label: 'Line under the title' },
    endLine: { type: 'text', default: C.END.line, label: 'End card: the message' },
    endSub: { type: 'text', default: C.END.sub, label: 'End card: line under it' },
    ...checkCameraProps,
  },
  render({ time: t, props, width, height }) {
    if (titleText !== props.title) { titleText = props.title; title.querySelector('h1').textContent = props.title; }
    if (subText !== props.subtitle) { subText = props.subtitle; title.querySelector('p').textContent = props.subtitle; }
    if (endText !== props.endLine) { endText = props.endLine; endParts[0].textContent = props.endLine; }
    if (endSubText !== props.endSub) { endSubText = props.endSub; endParts[2].textContent = props.endSub; }
    if (!L) measure();

    const hookOn = t < T.build + 0.25;          // the finished chat of the opening
    const sent = t >= T.send + 0.1;             // the built prompt is in the thread
    // The end card is the same dotted page with everything else gone: the column and the window
    // fade out, the dot grid stays and keeps its slow travel under the last statement.
    const endIn = span(t, T.last + 0.7, T.last + 1.3, eases.inOut);
    left.style.opacity = (1 - endIn).toFixed(3);

    // ---- teaching column
    pose(title, t, -9, T.weak - 0.35, { oy: -18 });
    pose(promise, t, T.bigger + 0.2, T.build + 0.8, { y: 30 });
    pose(promise.querySelector('.sub'), t, T.parts - 0.35, Infinity, { y: 16 });
    promiseTags.forEach((el, i) => pose(el, t, i < 4 ? T.parts + i * 0.2 : T.habit, Infinity, { y: 14 }));
    lessons.forEach((el, i) => {
      const from = lessonStart[i] - 0.15;
      // card 1 stays until the push would carry its left edge out of the frame
      const to = i === 0 ? T.l1type - 2.7 : i < 4 ? lessonStart[i + 1] - 0.5 : T.recap - 0.5;
      pose(el, t, from, to, { y: 30 });
    });
    [T.l1steps, T.l2give, T.l3use + 0.9, T.l4rule, T.l5first].forEach((at, i) => pose(lessonExtras[i], t, at, Infinity, { y: 16 }));
    pose(recap, t, T.recap - 0.1, T.message - 0.35, { y: 0, len: 0.2 });
    pose(recap.firstElementChild, t, T.recap - 0.05, Infinity, { y: 20 });
    const ticks = [T.r1, T.r2, T.r3, T.r4, T.r5];
    // "Four questions": the four boxes stand empty with their names in grey from those words on
    // (they begin 1.4 s before the first question). Each question then arrives on its own words:
    // the name rises and takes its hue, the question appears under it, the box is ticked. The
    // habit's row comes only when it is named.
    recapRows.forEach((row, i) => {
      pose(row, t, i < 4 ? T.r1 - 1.4 + i * 0.1 : ticks[i] - 0.45, Infinity, { y: 22 });
      const q = span(t, ticks[i] - 0.45, ticks[i], eases.out);
      const name = row.querySelector('b');
      const ask = row.querySelector('.txt span');
      row.classList.toggle('on', t >= ticks[i] - 0.45);
      name.style.transform = `translateY(${((1 - q) * 20).toFixed(2)}px)`;
      ask.style.opacity = q.toFixed(4);
      ask.style.transform = `translateY(${((1 - q) * 10).toFixed(2)}px)`;
      const done = t >= ticks[i] + 0.25;
      row.classList.toggle('done', done);
      row.querySelector('.box').style.transform = `scale(${press(t, ticks[i] + 0.15, 0.86).toFixed(4)})`;
      row.querySelector('svg').style.opacity = done ? 1 : 0;
    });
    pose(messageBlk, t, T.tricks - 0.15, Infinity, { y: 30 });
    [...messageBlk.querySelectorAll('.lw-tag')].forEach((el, i) => pose(el, t, T.tricks + 1.2 + i * 0.09, Infinity, { y: 14 }));

    // ---- the weak window
    const again = t > T.l1;                      // the last scene brings it back: same ChatGPT, same report
    if (again) pose(bwin, t, T.message - 0.2, T.tricks - 0.45, { x: -70, y: 0, len: 0.55, ox: -90, oy: 0, outLen: 0.4 });
    else pose(bwin, t, T.weak - 0.25, T.bigger - 0.1, { x: -70, y: 0, len: 0.55, ox: -90, oy: 0, outLen: 0.4 });
    pose(btag, t, T.sum + 0.55, Infinity, { x: 14, y: 0 });
    pose(bwrap, t, T.weak + 0.25, Infinity, { y: 26 });
    [...verdict.children].forEach((el, i) => pose(el, t, T.wall + i * 0.35, T.same - 1.25, { y: 24 }));
    bstream.show(again ? bstream.length + 9 : (t - (T.sum + 0.75)) * 30);
    // while an answer is being written, the send button is a stop button, as in the product
    bcomp.send.classList.toggle('busy', !again && t >= T.sum + 0.75 && t < T.sum + 0.75 + bstream.length / 30);

    // ---- the main window: it steps back while the camera looks at the two-word chat
    mwin.style.opacity = ((1 - span(t, T.sum - 1.2, T.sum - 0.4, eases.inOut) + span(t, T.same - 1.3, T.same - 0.5, eases.inOut)) * (1 - endIn)).toFixed(3);

    // ---- the main window: thread
    const clear = span(t, T.build, T.build + 0.25, eases.in);
    flow.style.opacity = hookOn ? (1 - clear).toFixed(3) : 1;
    // The greeting stands in the empty thread, as in the product, from the new chat until the
    // answer's outline takes the thread in lesson 3. It has a fixed place (film.css), clear of the
    // syntax chips, of the plus menu and of the input however tall that grows.
    pose($('greet'), t, T.build + 0.4, T.l3five - 0.7, { y: 14 });

    // the prompt as a bubble: complete in the opening, gone for the lessons, back when sent
    setShown(itemBubble, hookOn || sent);
    if (hookOn) {
      itemBubble.style.height = '';
      mwrap.style.opacity = 1;
      mwrap.style.transform = '';
    } else {
      const grow = span(t, T.send + 0.1, T.send + 0.6, eases.out);
      itemBubble.style.height = `${(L.bubbleH * grow).toFixed(2)}px`;
      mwrap.style.opacity = clamp01(grow * 1.4).toFixed(3);
      mwrap.style.transform = `translateY(${((1 - grow) * 40).toFixed(2)}px)`;
    }
    // its marks: there from the first frame; on "four parts" they sweep in again one by one;
    // in the recap each sweeps as its question is asked
    let boundsP = 1;
    bubbleMarks.forEach((el, i) => {
      let p = 1;
      if (t > T.bigger - 0.4 && t < T.build + 0.3) p = t < T.parts - 0.15 ? 1 - span(t, T.bigger - 0.4, T.bigger - 0.05, eases.out) : span(t, T.parts + i * 0.2, T.parts + 0.45 + i * 0.2, eases.out);
      if (t > T.recap - 0.6) p = t < T.r1 - 0.5 ? 1 - span(t, T.recap - 0.6, T.recap - 0.2, eases.out) : span(t, ticks[i] - 0.1, ticks[i] + 0.4, eases.out);
      mark(el, p);
      if (i === 3) boundsP = p;
    });

    // the answer: complete in the opening; later it streams into its outline
    const words = hookOn ? astream.length + 9 : sent ? (t - T.answer) * WPS : 0;
    astream.show(words);
    setShown(answer, hookOn || t >= T.answer - 0.05);
    // The flagged gap is what the boundary got: its violet goes and comes with the boundary's mark
    // in the prompt (the opening's "four parts", the recap's fourth question), so it never stands
    // alone as the one colour in an unmarked chat.
    mark(gapMark, hookOn || t > T.recap - 0.6 ? boundsP : span(t, T.gap - 0.15, T.gap + 0.4, eases.out));
    // the two signs under the answer come as the camera leaves for the whole answer: at the station
    // before, they would stand half behind the lesson counter
    actions.style.opacity = hookOn ? 1 : span(t, answerDone + 0.7, answerDone + 1.1, eases.out).toFixed(3);
    // the outline: five bullets and a recommendation, in the output's colour
    const ghostOn = !hookOn && t > T.l3five - 0.6 && words < astream.length + 4;
    ghost.style.visibility = ghostOn ? '' : 'hidden';
    if (ghostOn) {
      const shrink = span(t, T.l3short - 0.1, T.l3short + 0.5, eases.inOut);
      L.ghost.forEach((g, i) => {
        const at = i === 0 ? T.l3five - 0.25 : i === 6 ? T.l3rec - 0.1 : T.l3five + (i - 1) * 0.11;
        const pin = span(t, at, at + 0.42, eases.out);
        const filled = sent ? clamp01((words - g.index + 1.5) / 3) : 0;   // unsent, no bar is half gone
        const thinking = i === 0 && t > T.send + 0.3 ? 0 : 1;
        const o = clamp01(pin * 1.3) * (1 - filled) * thinking;
        g.bar.style.opacity = o.toFixed(3);
        // a bar grows and shortens by its width, not by a stretch, so its round ends stay round
        g.bar.style.width = `${(g.w * lerp(0.3, 1, pin) * lerp(1, g.short, shrink)).toFixed(2)}px`;
        if (g.bar2) {
          g.bar2.style.opacity = o.toFixed(3);
          g.bar2.style.width = `${(g.w2 * lerp(0.3, 1, pin)).toFixed(2)}px`;
        }
        if (g.dot) g.dot.style.opacity = (o * 0.55).toFixed(3);
      });
      pose(ghostNotes[0], t, T.l3five + 0.45, T.send + 0.35, { x: 14, y: 0 });
      pose(ghostNotes[1], t, T.l3short + 0.35, T.send + 0.35, { x: 14, y: 0 });
      pose(ghostNotes[2], t, T.l3rec + 0.3, T.send + 0.35, { x: 14, y: 0 });
      pose(wrongNote, t, T.l4wrong, partDone[3] + 0.9, { x: 14, y: 0 });
    }
    const thinkOn = during(t, T.send + 0.65, T.answer + 0.1, 0.3, 0.2);
    think.style.opacity = thinkOn.toFixed(3);
    think.style.visibility = thinkOn > 0.001 ? '' : 'hidden';
    think.style.backgroundPosition = `${(120 - ((t * 70) % 240)).toFixed(2)}% 0`;

    // follow-ups: each is typed, sent, and answered
    follow.forEach((fu, i) => {
      const on = t >= f[i].send;
      setShown(fu.ib, on);
      setShown(fu.ia, on);
      if (on) {
        enter(fu.b, span(t, f[i].send, f[i].send + 0.45, eases.out), { y: 34 });
        fu.stream.show((t - f[i].send - 0.75) * (i === 0 ? 9 : 12));
      }
    });
    const scroll = keyed([[T.f1 - 2.4, 0], [T.f1 - 0.8, L.scroll0], [f[0].send, L.scroll0], [f[0].send + 0.8, L.scroll1], [f[1].send, L.scroll1], [f[1].send + 0.8, L.scroll2], [T.recap - 0.5, L.scroll2], [T.recap + 0.7, 0]], t, eases.inOut);
    flow.style.transform = `translateY(${(-scroll).toFixed(2)}px)`;

    // ---- the main window: the input
    const building = t >= T.l1 - 0.3 && t < T.send + 0.1;
    const tagsOn = t >= T.l1type - 2.4 && t < T.l5 - 0.4;
    setShown(tagsRow, tagsOn);
    // "Instead of 'summarize this', we write": the two-word prompt is typed a little ahead of its
    // words (they begin 2.27 s before the goal is typed), "this." goes on "we write" (0.73 s
    // before), and the goal is typed on from the word that stays
    const weakAt = T.l1type - 2.57;
    const weakBack = T.l1type - 0.65;
    const weakFull = weakAt + typedSeconds(C.WEAK.prompt, 16);
    const weakOff = weakBack + (C.WEAK.prompt.length - KEEP) * 0.055;
    const weakOn = t >= weakAt && t < weakOff;
    const weakN = weakOn ? typedCount(C.WEAK.prompt, t, weakAt, 16) - Math.max(0, Math.floor((t - weakBack) / 0.055)) : 0;
    typeWeak.type(weakN, weakOn ? caretOn(t, t < weakFull + 0.4 || t >= weakBack ? t : -9) : 0);
    setShown(pw, weakN > 0);
    pose(weakTag, t, weakFull + 0.05, weakBack + 0.2, { y: 12, oy: -8 });
    let n = 0;
    if (building) partTimes.forEach((at, i) => { n += typedCount(partTexts[i], t, at, CPS); });
    if (building && t >= weakOff) n = Math.max(n, KEEP);
    const typingMain = building && partTimes.some((at, i) => t > at && t < partDone[i] + 0.45);
    typeMain.type(n, building ? caretOn(t, typingMain ? t : -9) : 0);
    setShown(pm, building && n > 0);
    pmMarks.forEach((el, i) => mark(el, span(t, partDone[i] + 0.2, partDone[i] + 0.68, eases.out)));
    tags.forEach((el, i) => pose(el, t, partDone[i] + 0.2, T.send + 0.25, { y: 12, oy: -8 }));
    let followN = 0;
    typeFollow.forEach((tp, i) => {
      const text = C.FOLLOW[i].prompt;
      const active = t >= f[i].type && t < f[i].send;
      const count = active ? typedCount(text, t, f[i].type, 30) : 0;
      followN += count;
      tp.type(count, active ? caretOn(t, count < text.length ? t : -9) : 0);
      setShown(tp.caret.parentElement, active && count > 0);
    });
    const empty = n === 0 && followN === 0 && weakN === 0;
    setShown(ph, empty);
    // an empty input has the focus and shows its caret before the placeholder, as in the product:
    // from the first frame to the last, the one thing that moves while a card or a chat is read
    const focused = empty;
    setShown(phCaret, focused);
    phCaret.style.opacity = focused ? caretOn(t) : 0;
    // An empty input in a new chat offers voice; in a running chat it shows the arrow, pale.
    const voice = empty && !hookOn && !sent;
    comp.send.classList.toggle('voice', voice);
    comp.send.classList.toggle('off', empty && !voice);
    const writing = (t >= T.send + 0.12 && t < answerDone)
      || follow.some((fu, i) => t >= f[i].send + 0.05 && t < f[i].send + 0.75 + fu.stream.length / (i === 0 ? 9 : 12));
    comp.send.classList.toggle('busy', writing);
    setShown(comp.files, t >= T.l2attach + 0.1 && t < T.send + 0.1);
    enter(cfile, span(t, T.l2attach + 0.1, T.l2attach + 0.5, eases.out), { y: 16 });
    comp.fit();                                  // one line: buttons beside the text; more, or a file: in a row under it
    // the line at the end of a conversation: there with the finished chat, gone while a new one is written
    const discOn = hookOn ? 1 - clear : span(t, answerDone + 0.3, answerDone + 0.8, eases.out);
    disc.style.opacity = discOn.toFixed(3);
    disc.style.visibility = discOn > 0.001 ? '' : 'hidden';
    const sendPress = press(t, T.send, 0.9) * press(t, f[0].send - 0.08, 0.9) * press(t, f[1].send - 0.08, 0.9);
    comp.send.style.transform = `scale(${sendPress.toFixed(4)})`;
    comp.plus.style.transform = `scale(${(press(t, T.l2attach - 1.0, 0.9) * press(t, T.l2web - 0.7, 0.9)).toFixed(4)})`;
    // under the pointer and while its menu is open the plus lies on a soft disc, as a pressed button does
    comp.plus.classList.toggle('soft', (t > T.l2attach - 1.2 && t < T.l2attach + 0.1) || (t > T.l2web - 0.9 && t < T.l3 - 0.55));
    newchat.style.transform = `scale(${press(t, T.build, 0.88).toFixed(4)})`;
    newchat.classList.toggle('soft', t > T.build - 0.25 && t < T.build + 0.5);
    // the underline stays through the pause after "make mistakes" (a second at full length, it had
    // half of one) and goes as the camera lands on lesson 5's overview
    mark(discMark, span(t, T.mistakes - 0.2, T.mistakes + 0.4, eases.out) - span(t, T.l5 + 0.15, T.l5 + 0.55, eases.in));

    // the plus menu: once to attach the report, once to point at web search
    const menu1 = during(t, T.l2attach - 0.9, T.l2attach + 0.12, 0.18, 0.12);
    const menu2 = during(t, T.l2web - 0.6, T.l3 - 0.5, 0.18, 0.14);
    const menuOn = Math.max(menu1, menu2);
    menu.style.opacity = clamp01(menuOn * 1.2).toFixed(3);
    menu.style.visibility = menuOn > 0.001 ? '' : 'hidden';
    menu.style.transform = `translateY(${((1 - menuOn) * 10).toFixed(2)}px) scale(${lerp(0.97, 1, menuOn).toFixed(4)})`;
    menuRows[0].classList.toggle('on', t > T.l2attach - 0.35 && t < T.l2attach + 0.2);
    menuRows[1].classList.toggle('on', t > T.l2web - 0.05 && t < T.l3 - 0.4);
    menuRows[0].style.transform = `scale(${press(t, T.l2attach, 0.97).toFixed(4)})`;

    // special syntax, crossed out
    syntax.forEach((chip, i) => {
      pose(chip, t, T.l1plain - 0.5 + i * 0.1, T.l2 - 0.8, { y: 16 });
      mark(chip.firstElementChild, span(t, T.l1plain + 0.35 + i * 0.22, T.l1plain + 0.7 + i * 0.22, eases.out));
      chip.style.color = t > T.l1plain + 0.6 + i * 0.22 ? 'var(--ink-2)' : '';   // set aside, still readable under the line
    });

    // "the same": rings on both names, then on both files; then the input for "one habit"
    const ringA = Math.max(during(t, T.same - 0.05, T.report - 0.1, 0.25, 0.2), during(t, T.same2 + 0.35, T.report2 - 0.1, 0.25, 0.2));
    const ringB = Math.max(during(t, T.report - 0.05, T.difference - 0.2, 0.25, 0.2), during(t, T.report2 - 0.05, T.told - 0.3, 0.25, 0.2));
    rings.forEach((el, i) => {
      const o = i < 2 ? ringA : ringB;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.001 ? '' : 'hidden';
      el.style.transform = `scale(${lerp(1.08, 1, o).toFixed(4)})`;
    });
    // the first sentence points: this prompt, that summary
    // ... and later: how it was briefed, what we told it
    const briefed = Math.max(during(t, T.briefing - 0.15, T.bigger - 0.7, 0.3, 0.25), during(t, T.told - 0.1, T.tricks - 0.6, 0.3, 0.25));
    [Math.max(during(t, T.this + 0.05, T.summary - 0.15, 0.3, 0.2), briefed), during(t, T.summary - 0.05, T.weak - 0.7, 0.3, 0.25)].forEach((o, i) => {
      firstRings[i].style.opacity = o.toFixed(3);
      firstRings[i].style.visibility = o > 0.001 ? '' : 'hidden';
      firstRings[i].style.transform = `scale(${lerp(1.04, 1, o).toFixed(4)})`;
    });
    const diff = during(t, T.difference - 0.05, T.briefing - 0.25, 0.25, 0.2);
    diffRing.style.opacity = diff.toFixed(3);
    diffRing.style.visibility = diff > 0.001 ? '' : 'hidden';
    diffRing.style.transform = `scale(${lerp(1.04, 1, diff).toFixed(4)})`;
    const habit = during(t, T.habit - 0.05, T.build - 0.35, 0.25, 0.2);
    habitRing.style.opacity = habit.toFixed(3);
    habitRing.style.visibility = habit > 0.001 ? '' : 'hidden';

    // ---- the pointer
    const idle = { x: MX + 150, y: M.y + 520 };
    const rest = { x: MX - 260, y: M.y + M.h - 330 };
    // the tip lands a little below and right of a button's middle, so the button's sign stays in view
    const hit = Object.fromEntries(['newchat', 'plus', 'send'].map(k => [k, { x: L[k].x + 12, y: L[k].y + 14 }]));
    const path = [
      [T.build - 1.25, idle, 0], [T.build - 1.0, idle, 1], [T.build - 0.1, hit.newchat, 1], [T.build + 0.55, hit.newchat, 1], [T.build + 0.85, hit.newchat, 0],
      [T.l2attach - 2.0, rest, 0], [T.l2attach - 1.75, rest, 1], [T.l2attach - 1.08, hit.plus, 1], [T.l2attach - 0.7, hit.plus, 1], [T.l2attach - 0.12, L.rows[0], 1], [T.l2attach + 0.4, L.rows[0], 1], [T.l2attach + 0.7, L.rows[0], 0],
      [T.l2web - 1.6, rest, 0], [T.l2web - 1.4, rest, 1], [T.l2web - 0.78, hit.plus, 1], [T.l2web - 0.5, hit.plus, 1], [T.l2web - 0.02, L.rows[1], 1], [T.l3 - 0.8, L.rows[1], 1], [T.l3 - 0.55, L.rows[1], 0],
      [T.send - 1.15, { x: L.send.x - 330, y: L.send.y - 240 }, 0], [T.send - 0.95, { x: L.send.x - 330, y: L.send.y - 240 }, 1], [T.send - 0.1, hit.send, 1], [T.send + 0.5, hit.send, 1], [T.send + 0.8, hit.send, 0],
    ];
    const cx = keyed(path.map(([at, p]) => [at, p.x]), t, eases.inOut);
    const cy = keyed(path.map(([at, p]) => [at, p.y]), t, eases.inOut);
    const co = keyed(path.map(([at, , o]) => [at, o]), t, eases.linear);
    cursor.style.transform = `translate(${(cx - 6).toFixed(2)}px, ${(cy - 4).toFixed(2)}px)`;
    cursor.style.opacity = co.toFixed(3);
    cursor.style.visibility = co > 0.001 ? '' : 'hidden';

    // ---- lesson counter
    const footIn = span(t, T.l1 - 0.5, T.l1 - 0.05, eases.out) - span(t, T.message - 0.3, T.message + 0.15, eases.in);
    $('footer').style.transform = `translateY(${((1 - footIn) * 90).toFixed(2)}px)`;
    let index = -1;
    lessonStart.forEach((at, i) => { if (t >= at - 0.2) index = i; });
    if (t >= T.recap - 0.2) counter.set(5, 1, 'Recap');
    else if (index >= 0) {
      const from = lessonStart[index];
      const to = index < 4 ? lessonStart[index + 1] : T.recap;
      counter.set(index, (t - from) / (to - from), lessonNames[index]);
    } else counter.set(0, 0, '');

    // ---- end card
    end.style.visibility = endIn > 0.001 ? 'visible' : 'hidden';
    end.style.opacity = endIn.toFixed(3);
    endParts.forEach((el, i) => enter(el, span(t, T.last + 1.0 + i * 0.16, T.last + 1.6 + i * 0.16, eases.out), { y: 26 }));
    end.style.transform = `scale(${(1 + 0.004 * Math.max(0, t - T.last - 0.7)).toFixed(5)})`;

    // ---- camera
    const cam = checkCamera(props) || cameraAt(camKeys, t);
    applyCamera(world, cam, width, height);

    const win = { x: (M.x - cam.x) * cam.z + width / 2, y: (M.y - cam.y) * cam.z + height / 2, w: M.w * cam.z, h: M.h * cam.z };
    return { actors: endIn > 0.5 ? [] : [{ id: 'chatgpt-window', ...win }] };
  },
});
