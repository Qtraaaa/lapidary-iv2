// HUD (HTML, four corners): gem card, birthstone picker, gem toggles, rock-shell list, "자세히" popup, off button
import { NL, LKO, SW, CARD_MAX, SHELL_MS, FOCUS_MS, MONTHS, TR } from './config.js';
import { GEMS } from './data.js';
import { V, S, reduce } from './state.js';
import { POS, POST, ease } from './projection.js';
import { prep, aim, reproj, hasShards, landed, markLayer } from './shards.js';
import { startFlash } from './flash.js';
import { renderBase } from './base.js';
import { inPick } from './gems.js';
import { kick, refresh } from './main.js';
import { storyOn, storyOff, storyCard } from './story.js';

const info = document.getElementById('info'), land = document.getElementById('land'), tg = document.getElementById('toggles');

// gem card (v2.6.0): left = the name's colour (disc, name, meaning, month, survey responses),
// right = the recorded ground (record coordinates, faces, units on one shared log scale; top countries; Korean peninsula; gems on the same ground).
// Every gem fills the same rows, so the card never changes height.
// v2.6.2: the card is built once and every change eases: bars slide, numbers count (on the bars' log scale),
// words and chips fade up in, and the disc morphs cell by cell into the next gem's disc
const LMAX = Math.log10(CARD_MAX), lw = v => Math.max(0, Math.log10(Math.max(1, v)) / LMAX * 100);
const TK = [10, 100, 1000, 10000].map(v => `<u style="left:${lw(v)}%"></u>`).join('');
const ticks = `<div class="ticks" aria-hidden="true"><span></span><span>${[10, 100, '1천', '1만'].map((t, i) => `<em style="left:${lw([10, 100, 1000, 10000][i])}%">${t}</em>`).join('')}</span><span></span></div>`;
const pct = x => x >= 0.095 ? Math.round(x * 100) + '%' : (x * 100).toFixed(1) + '%';
const TONE = ['#f3f2ee', '#a9a7a2', '#6b6a66'];
const EO = 'cubic-bezier(.2,.7,.2,1)';

// fade-up for words, tags and chips; staggered along a row
const swapIn = (el, delay = 0) => { if (!reduce && el && el.animate) el.animate([{ opacity: 0, transform: 'translateY(.35em)' }, { opacity: 1, transform: 'none' }], { duration: TR.SWAP, delay, easing: EO, fill: 'backwards' }) };
const stagger = els => els.forEach((e, i) => swapIn(e, i * TR.STAGGER));
function setText(el, t) { if (el.textContent !== t) { el.textContent = t; swapIn(el) } }
function setHTML(el, h) { if (el._h === h) return false; el._h = h; el.innerHTML = h; return true }
// numbers count from what is shown now to the new value; '-' and back fade instead
const fmtN = v => Math.round(v).toLocaleString();
function num(el, v, pre = '') {
  const from = el._v; const id = el._tw = (el._tw || 0) + 1;
  if (v == null || from == null || reduce || from === v) {
    el._v = v; const t = v == null ? '-' : pre + fmtN(v); if (el.textContent !== t) { el.textContent = t; if (from !== v) swapIn(el) } return;
  }
  const lg = from > 0 && v > 0, a = lg ? Math.log(from) : from, b = lg ? Math.log(v) : v, t0 = performance.now();
  const step = now => {
    if (el._tw !== id) return; const u = Math.min(1, (now - t0) / TR.NUM), x = a + (b - a) * (1 - Math.pow(1 - u, 3));
    el._v = u < 1 ? (lg ? Math.exp(x) : x) : v; el.textContent = pre + fmtN(el._v); if (u < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// one bar row: label, bar on the shared log scale (width eased by CSS), value
function mkRow(sec, label) {
  const d = document.createElement('div'); d.className = 'row';
  d.innerHTML = `<span class="k">${label}</span><span class="bar">${TK}<i style="width:0"></i></span><span class="v">-</span>`; sec.appendChild(d);
  return { k: d.children[0], i: d.querySelector('.bar i'), v: d.children[2] };
}
function setRow(r, v, col, label) { if (label) setText(r.k, label); r.i.style.width = (v == null ? 0 : lw(v)) + '%'; r.i.style.background = col; num(r.v, v) }

let KEYMAP = null;
const keyOf = k => (KEYMAP || (KEYMAP = new Map(GEMS.map(x => [x.key, x])))).get(k);
const tagsOf = g => (g.name && g.name !== '-' ? `<span class="tag" title="이름의 뜻 · 출처는 이야기 ① 이름">${g.name}</span>` : '')
  + `<span class="tag m">${g.bm ? g.bm + '월' : '그 밖'}</span>`
  + (g.ph ? '<span class="tag g">임의 색</span>' : '')
  + (g.parent ? '<span class="tag m">청금석 기록</span>' : '') + (g.basis ? '<span class="tag m">문헌 산지</span>' : '');
const nearOf = g => (g.near || []).map(([k, s]) => { const o = keyOf(k); return o ? `<button type="button" data-k="${k}" aria-label="${o.ko}, 같은 면 ${s.toLocaleString()}"><i style="background:${o.rep}"></i>${o.ko}<em>${s.toLocaleString()}</em></button>` : '' }).join('') || '<span class="v">-</span>';
const ctyOf = g => g.ctot ? g.cty.map((c, i) => `<span><s style="background:${TONE[i]}"></s>${c[0]} <em>${pct(c[1] / g.ctot)}</em></span>`).join('') : '<span>-</span>';

let C = null, cardG = null;
function buildCard() {
  // two halves in two corners (v2.6.0): the name's colour bottom-left, the recorded ground bottom-right, across the globe
  info.innerHTML = `<section class="cn"><h3>이름의 색</h3><div class="hd"><canvas aria-hidden="true"></canvas><div><b></b><div class="tags"></div></div></div></section>`;
  const cn = info.firstChild, r0 = mkRow(cn, '설문 응답'); cn.insertAdjacentHTML('beforeend', ticks);
  // v2.7.0: data-e = the story chapter(s) a part belongs to; while a chapter is open the other parts step back (CSS body[data-ch])
  r0.k.parentNode.dataset.e = 'c'; cn.lastElementChild.dataset.e = 'c';
  land.innerHTML = `<section class="cg"><h3>기록된 땅 · <span class="gn"></span></h3></section>`;
  const cg = land.firstChild, r1 = mkRow(cg, '기록 좌표'), r2 = mkRow(cg, '색이 든 면'), r3 = mkRow(cg, '기록 닿은 단위');
  r1.k.parentNode.dataset.e = 'r'; r2.k.parentNode.dataset.e = 'l'; r3.k.parentNode.dataset.e = 'l';
  cg.insertAdjacentHTML('beforeend', ticks.replace('class="ticks"', 'class="ticks" data-e="l r"')
    + `<div class="sub" data-e="r"><div class="k"><span>기록 많은 나라</span><b>-</b></div><div class="cs" aria-hidden="true"><i></i><i></i><i></i></div><div class="cl"></div></div>`
    + `<div class="pair kr" data-e="r"><span class="k">한반도</span><span class="v">-</span></div>`
    + `<div class="pair nb" data-e="l"><span class="k">같은 땅</span><div class="nr"></div></div>`);
  C = { cv: cn.querySelector('canvas'), nm: cn.querySelector('.hd b'), tags: cn.querySelector('.tags'), r0, r1, r2, r3, gn: cg.querySelector('.gn'),
    ct: cg.querySelector('.sub .k b'), seg: [...cg.querySelectorAll('.cs i')], cl: cg.querySelector('.cl'), kr: cg.querySelector('.kr .v'), nr: cg.querySelector('.nr') };
  C.seg.forEach((e, i) => { e.style.background = TONE[i]; e.style.width = '0%' });
}
export function show(g) {
  if (!C) buildCard(); storyCard(g); if (g === cardG) return; cardG = g;
  const fc = (g.F.length || g.S.length), mix = g.rep;
  setText(C.nm, g.ko); setText(C.gn, g.ko); if (setHTML(C.tags, tagsOf(g))) stagger([...C.tags.children]);
  setRow(C.r0, g.n, '#8d8b88');
  setRow(C.r1, g.recs, '#8d8b88'); setRow(C.r2, fc, mix, g.S.length && !g.F.length ? '색이 든 바다 면' : '색이 든 면'); setRow(C.r3, g.U.size ? g.U.size : null, mix);
  num(C.ct, g.ctot || null, '전체 '); C.seg.forEach((e, i) => { const c = g.ctot && g.cty[i]; e.style.width = c ? (c[1] / g.ctot * 100).toFixed(2) + '%' : '0%' });
  if (setHTML(C.cl, ctyOf(g))) stagger([...C.cl.children]);
  num(C.kr, g.ctot ? g.kr : null);
  if (setHTML(C.nr, nearOf(g))) stagger([...C.nr.children]);
  discTo(C.cv, g);
}

// card disc morph (v2.6.2). Cells of both discs are put in Hilbert-curve order by their centre and paired by rank,
// so each cell travels a short way; each outline starts at its rightmost point and runs the same way round, so it does not twist
function hil(x, y) {
  let d = 0;
  for (let s = 128; s > 0; s >>= 1) { const rx = (x & s) ? 1 : 0, ry = (y & s) ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = 255 - x; y = 255 - y } const t = x; x = y; y = t } }
  return d;
}
function cellsOf(g) {
  if (g.mo) return g.mo;
  return g.mo = g.cu.map(q => {
    const s = q.s, n = s.length, [cx, cy] = q.sc; let A = 0; for (let j = 0; j < n; j++) { const a = s[j], b = s[(j + 1) % n]; A += a[0] * b[1] - b[0] * a[1] }
    const ix = j => A >= 0 ? j : n - 1 - j; let j0 = 0, best = -Infinity;
    for (let m = 0; m < n; m++) { const p = s[ix(m)], c = (p[0] - cx) / (Math.hypot(p[0] - cx, p[1] - cy) || 1); if (c > best) { best = c; j0 = m } }
    const p = new Float32Array(2 * n); for (let m = 0; m < n; m++) { const v = s[ix((j0 + m) % n)]; p[2 * m] = v[0]; p[2 * m + 1] = v[1] }
    const cl = v => Math.max(0, Math.min(255, Math.round((v + 1) * 127.5)));
    return { p, c: [1, 3, 5].map(i => parseInt(q.c.substr(i, 2), 16)), cs: q.c, h: hil(cl(cx), cl(cy)) };
  }).sort((a, b) => a.h - b.h);
}
let MS = null, discId = 0;
function discNow(now) {
  if (!MS.from) return MS.to; const u = Math.min(1, (now - MS.t0) / TR.CARD); if (u >= 1) return MS.to;
  const k = ease(u), A = MS.from, B = MS.to, n = Math.max(A.length, B.length), o = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = A[Math.floor(i * A.length / n)], b = B[Math.floor(i * B.length / n)], p = new Float32Array(a.p.length);
    for (let j = 0; j < p.length; j++) p[j] = a.p[j] + (b.p[j] - a.p[j]) * k;
    const c = [0, 1, 2].map(m => a.c[m] + (b.c[m] - a.c[m]) * k); o[i] = { p, c, cs: `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})` };
  }
  return o;
}
const meanOf = cells => { const m = [0, 0, 0]; for (const q of cells) for (let i = 0; i < 3; i++) m[i] += q.c[i] / cells.length; return m };
// bg: while morphing, a disc of the two gems' mean colours sits under the cells, so the gaps between reshaping cells are not black (0 at both ends)
function paintDisc(cv, cells, bg) {
  const d = Math.min(2, devicePixelRatio || 1), w = Math.round((cv.clientWidth || 74) * d); if (cv.width !== w) cv.width = cv.height = w;
  const x = cv.getContext('2d'), k = w / 2 - 1; x.setTransform(1, 0, 0, 1, w / 2, w / 2); x.clearRect(-w / 2, -w / 2, w, w); x.lineWidth = 0.6 * d; x.lineJoin = 'round';
  if (bg && bg.a > 0.005) { x.beginPath(); x.arc(0, 0, k, 0, Math.PI * 2); x.fillStyle = `rgba(${bg.c.map(Math.round).join(',')},${bg.a.toFixed(3)})`; x.fill() }
  for (const q of cells) { const p = q.p; x.beginPath(); x.moveTo(p[0] * k, p[1] * k); for (let j = 2; j < p.length; j += 2) x.lineTo(p[j] * k, p[j + 1] * k); x.closePath(); x.fillStyle = x.strokeStyle = q.cs; x.fill(); x.stroke() }
}
function discTo(cv, g) {
  const to = cellsOf(g), now = performance.now(), id = ++discId;
  if (!MS || reduce) { MS = { to }; paintDisc(cv, to); return }
  const from = discNow(now), ma = meanOf(from), mb = g.moMean || (g.moMean = meanOf(to)); MS = { from, to, t0: now };
  const step = t => {
    if (id !== discId) return; const c = discNow(t), u = Math.min(1, (t - now) / TR.CARD), k = ease(u);
    paintDisc(cv, c, { c: ma.map((v, i) => (v + (mb[i] - v) * k) * 0.85), a: 0.9 * Math.sin(Math.PI * u) }); if (c !== MS.to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// turn a gem on (shards fly out) or off (shards fly back); one gem on the globe at a time (v2.5.0):
// turning one on sends the gem already there back to its disc first
const btn = {};
export function toggle(g, force) {
  const on = g.st === 'fly' || g.st === 'landed'; const want = force === undefined ? !on : force; if (want === on) return;
  if (!hasShards(g)) { show(g); return }
  if (want) GEMS.forEach(x => { if (x !== g && (x.st === 'fly' || x.st === 'landed')) toggle(x, false) });
  if (want) { prep(g); g.st = reduce ? 'landed' : 'fly'; S.order = S.order.filter(x => x !== g); S.order.push(g); if (reduce) { landed(g); startFlash(g) } }
  else {
    if (g.st === 'landed') markLayer();
    if (!reduce) aim(g); // fly back from where the shards are now (the view may have turned since they landed)
    g.st = reduce ? 'gem' : 'back'; if (reduce) S.order = S.order.filter(x => x !== g); if (S.flash && S.flash.g === g) { if (reduce) S.flash = null; else S.flash.out = S.flash.out || performance.now() } // v2.6.2: fades out
  }
  g.t0 = performance.now(); S.last = g; show(g); btn[g.key].setAttribute('aria-pressed', want); syncPick();
  if (want) storyOn(g); else storyOff(g); // v2.7.0: a lit gem opens its story at ① 이름
  kick();
}

// birthstone picker (v2.6.0): 12 months + the rest. A month with one stone sends it straight to the globe; otherwise its stones are listed as buttons
const mBtn = [], pk = document.getElementById('pk');
const isOn = g => g.st === 'fly' || g.st === 'landed';
function syncPick() { pk.querySelectorAll('button[data-k]').forEach(b => { const g = GEMS.find(x => x.key === b.dataset.k); if (g) b.setAttribute('aria-pressed', isOn(g)) }) }
export function setMonth(m) {
  S.month = m; mBtn.forEach((b, i) => b && b.setAttribute('aria-pressed', i === m));
  if (!m) { pk.innerHTML = '<span class="hint">달을 누르면 그 달의 보석</span>'; stagger([...pk.children]); kick(); return }
  const list = GEMS.filter(inPick);
  pk.innerHTML = list.map(g => `<button type="button" data-k="${g.key}" aria-pressed="${isOn(g)}"><i style="background:${g.rep}"></i>${g.ko}</button>`).join(''); stagger([...pk.children]);
  if (list.length === 1 && m !== 13) toggle(list[0], true); else show(list[0]);
  kick();
}

export function initHud() {
  // screen-reader toggles (the canvas itself is aria-hidden)
  GEMS.forEach(g => { const b = document.createElement('button'); b.type = 'button'; b.id = 't-' + g.key; b.textContent = g.ko; b.setAttribute('aria-pressed', 'false'); b.onclick = () => toggle(g); tg.appendChild(b); btn[g.key] = b });
  // month picker
  const ms = document.getElementById('ms');
  MONTHS.forEach((t, m) => {
    if (!m) return; const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (m === 13) b.className = 'ot';
    b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', m === 13 ? '탄생석 아닌 보석' : `${m}월 탄생석`);
    b.onclick = () => setMonth(S.month === m ? 0 : m); ms.appendChild(b); mBtn[m] = b;
  });
  setMonth(0);
  const byKey = k => GEMS.find(x => x.key === k);
  pk.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) toggle(byKey(b.dataset.k)) });
  pk.addEventListener('pointerover', e => { const b = e.target.closest('button[data-k]'); if (b) show(byKey(b.dataset.k)) });
  // card: "같은 땅" chips jump to that gem (still one gem on the globe at a time)
  land.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) toggle(byKey(b.dataset.k), true) });
  // rock shells: list in the top-right corner, click lifts that layer outermost
  const lk = document.getElementById('lk');
  const lkb = LKO.map((t, ly) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.innerHTML = `<i style="background:${SW[ly]}"></i>${t}`;
    if (ly === NL - 1) b.disabled = true; else b.onclick = () => setFocus(ly); lk.appendChild(b); return b;
  });
  function setFocus(ly) {
    V.focus = V.focus === ly ? -1 : ly; lkb.forEach((b, i) => b.setAttribute('aria-pressed', i === V.focus));
    const rest = [...Array(NL - 1).keys()].filter(i => i !== V.focus); const seq = V.focus >= 0 ? [V.focus, ...rest] : rest; seq.forEach((l, i) => POST[l] = i); POST[NL - 1] = NL - 1;
    const from = POS.slice(), t0 = performance.now();
    const step = now => { const u = reduce ? 1 : Math.min(1, (now - t0) / FOCUS_MS), k = ease(u); for (let i = 0; i < NL; i++)POS[i] = from[i] + (POST[i] - from[i]) * k; renderBase(); reproj(); kick(); if (u < 1) requestAnimationFrame(step) };
    requestAnimationFrame(step);
  }
  function animEx() {
    const t0 = performance.now(), e0 = V.e, e1 = V.ex;
    const step = now => { const u = Math.min(1, (now - t0) / SHELL_MS); V.e = e0 + (e1 - e0) * ease(u); renderBase(); reproj(); kick(); if (u < 1) requestAnimationFrame(step) };
    reduce ? (V.e = e1, refresh()) : requestAnimationFrame(step);
  }
  const shellBtn = document.getElementById('shells');
  shellBtn.onclick = () => {
    if (V.focus >= 0) { V.focus = -1; lkb.forEach(b => b.setAttribute('aria-pressed', false)); for (let i = 0; i < NL; i++) { POS[i] = i; POST[i] = i } }
    V.ex = V.ex ? 0 : 1; lk.classList.toggle('on', !!V.ex); shellBtn.setAttribute('aria-pressed', !!V.ex); setText(shellBtn, V.ex ? '껍질 합치기' : '암석 껍질(베타)'); if (V.ex) stagger(lkb); animEx();
  };
  // "자세히": short table popup
  const moreBtn = document.getElementById('moreBtn'), more = document.getElementById('more');
  moreBtn.onclick = () => { const on = more.classList.toggle('on'); moreBtn.setAttribute('aria-expanded', on) };
  addEventListener('keydown', e => { if (e.key === 'Escape' && more.classList.contains('on')) { more.classList.remove('on'); moreBtn.setAttribute('aria-expanded', false) } });
  document.getElementById('none').onclick = () => GEMS.forEach(g => toggle(g, false));
}
