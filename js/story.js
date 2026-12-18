// Story (v2.7.0 가안, stage v2.8.0 가안): the lit gem in four chapters — ① 이름 ② 색 ③ 땅 ④ 기록 (사용자 261217 "A + B 일부")
// v2.8.0 (사용자 261217 "궤도를 비워 무대로", "장 번호만 남김"): while a story is open the gems step back to two arcs above and below the globe
// (gems.js) and the chapter is told on a stage either side of the globe — left = words (headline, one sourced line), right = pictures;
// the card in the bottom-left keeps only the chapter tabs. Each chapter also moves the globe once:
//   ① 이름  where the name came from, word by word; the 4 place-name gems turn the globe to the land in the name and mark it
//   ② 색    the name's colour in five old colour dictionaries and the 2010 survey; the landed shards wear each dictionary's colours, then their own
//   ③ 땅    where it forms (setting words, elements needed); the globe turns to where most of its coloured faces lie
//   ④ 기록  dated events (confidence high/medium only) on one time axis; the globe turns to the site pins, old sites first, then today's
// pages turn on the tabs, ‹ ›, ← →, or a click on the empty globe (after ④ back to ①); picking a gem starts at ①
// v2.9.0 (가안, 사용자 261217 "안B 시추 코어"): the right side of the stage is the gem's core (see coreSvg); its sections open the chapters
// v2.10.0 (사용자 261218 "레이아웃 좌우 안 맞음" · "색 막대는 지구 아래 가로 띠"): the core lies on its side under the globe (sgB, left = 2010 survey → right = land),
// the right side keeps only this chapter's labels, and both sides share one band centred on the globe at the same distance from it
import { TALE, TR, RING } from './config.js?v=2141';
import { STORY, SITES, GEMS } from './data.js?v=2141';
import { V, L, S, ctx, cv, reduce } from './state.js?v=2141';
import { GL, GS, rot, ease, trace } from './projection.js?v=2141';
import { markLayer } from './shards.js?v=2141';
import { flyTo } from './view.js?v=2141';
import { kick } from './main.js?v=2141';
import { sheetOpen, sheetClose, sheetOn, sheetSwitching } from './sheet.js?v=2141';

const CHS = [['n', '이름'], ['c', '색'], ['l', '땅'], ['r', '기록']];
const CHK = ['이름이 온 곳', '이름이 가리킨 색', '생기는 환경', '기록의 역사']; // v2.11.13 ③ shortened so the 2×2 tabs stay one line // v2.11.2 chapter kicker
const CFW = { h: ['●', '높음'], m: ['◐', '중간'], l: ['○', '낮음'] };
const DEG = Math.PI / 180, EYRS = [1814, 1912, 1930, 1941, 1948];
let SG = null, CH = 0, T = null, eraRun = null, LK = null, markT0 = 0, pinT0 = 0;
const stTimers = [];
const later = (f, ms) => { if (ms > 0 && !reduce) stTimers.push(setTimeout(f, ms)); else f() };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const stFade = els => { if (!reduce) els.forEach((el, i) => el && el.animate && el.animate([{ opacity: 0, transform: 'translateY(.45em)' }, { opacity: 1, transform: 'none' }], { duration: TR.SWAP + 120, delay: i * TR.STAGGER * 1.5, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' })) };
const yTxt = y => y < 0 ? `기원전 ${(-y).toLocaleString()}` : String(y);
const dirOf = (x, y, z) => { const h = Math.hypot(x, y, z) || 1; return { lon: Math.atan2(x / h, z / h) / DEG, lat: Math.asin(y / h) / DEG } };
const unit = (lat, lng) => { const la = lat * DEG, lo = lng * DEG, c = Math.cos(la); return [c * Math.sin(lo), Math.sin(la), c * Math.cos(lo)] };

// ---- the tabs (bottom-left, under the name's colour) and the stage (either side of the globe)
// v2.11.0 (사용자 261218 "뭘 눌러야 하는지 가이드가 없거나 구석에 몰려 있음"): one line at the top centre says what to do next,
// changing with the state (nothing lit → lit gem, chapter by chapter); its 안내 button opens the guide (#more)
// v2.11.8 (사용자 261218 "이거 아직도 이럼"): the next chapter by its kicker name, not a bare '② 색'
const NEXT = () => CH === 3 ? '⑤ 기록 데이터' : `${'①②③④'[CH + 1]} ${CHK[CH + 1]}`; // v2.12.0 after ④ comes the data sheet
function coach() {
  // v2.11.4 (가상 사용자 테스트 261218 "아무것도 안 골랐는데 가넷 카드가 떠 있음"): with nothing lit and nothing under the pointer the two cards wait empty
  document.body.classList.toggle('idle', !(S.taleOn && SG) && !S.hover);
  const el = document.getElementById('coach'); if (!el) return; let a, b;
  if (T && T.sx) { T.sx.disabled = !SG; T.sx.setAttribute('aria-pressed', sheetOn()) }
  if (!S.taleOn || !SG) { a = '궤도 위 보석을 하나 눌러 보세요'; b = '지구는 끌어서 돌리고, 휠이나 두 손가락으로 확대 · 안쪽 궤도는 1월~12월 탄생석' }
  else if (sheetOn()) { a = `⑤ 기록 데이터 · ${SG.ko}`; b = '← 키, Esc, ‘지구로’ 버튼은 ④로 돌아감 · 26종 비교에서 다른 보석 줄을 누르면 그 보석으로' }
  else {
    a = `지구를 누르면 다음 장, ${NEXT()}`;
    b = CH === 2 ? '왼쪽 환경 이름에 마우스를 올리면 같은 환경 보석들이 지구에 겹쳐 보임 · 빈 곳이나 Esc는 처음 화면'
      : CH === 1 ? '아래 호의 구역에 마우스를 올리거나 누르면 그 색으로 고정 · 빈 곳이나 Esc는 처음 화면'
      : '← → 키, 왼쪽 아래 ① ~ ⑤ 탭으로도 넘김 · 빈 곳이나 Esc는 처음 화면';
  }
  const k = a + '|' + b; if (el.dataset.k === k) return; el.dataset.k = k;
  el.querySelector('b').textContent = a; el.querySelector('i').textContent = b;
  if (!reduce) el.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 400 });
}
export function initStory() {
  setInterval(coach, 250);
  const info = document.getElementById('info');
  info.insertAdjacentHTML('beforeend', `<section class="st" aria-label="이야기"><h3>이야기 · <span class="gn">보석을 누르면 ① ~ ④</span></h3>
<div class="sn"><div class="tabs" role="tablist" aria-label="이야기 ① ~ ④">${CHS.map(([, t], i) => `<button type="button" role="tab" data-i="${i}" aria-selected="false" aria-controls="story" disabled><em>${'①②③④'[i]}</em>${CHK[i]}</button>`).join('')}</div><button type="button" class="pv" aria-label="앞 장" disabled>‹</button><button type="button" class="nx" aria-label="다음 장" disabled>›</button><button type="button" class="sx" aria-pressed="false" disabled>⑤ 기록 데이터 · 표로 보기</button></div></section>`);
  document.querySelector('.stagebox').insertAdjacentHTML('afterend', `<div class="story off" id="story" role="tabpanel" aria-live="polite">
<section class="sgL"><div class="in"><p class="sk"></p><div class="sh"></div><p class="sl"></p><p class="ss"></p></div></section><section class="sgR"><div class="in"><div class="sv"></div></div></section><section class="sgB"><div class="sb"></div></section></div>`);
  const st = info.lastElementChild, box = document.getElementById('story');
  T = { st, box, gn: st.querySelector('.gn'), tabs: [...st.querySelectorAll('[role=tab]')], pv: st.querySelector('.pv'), nx: st.querySelector('.nx'),
    L: box.querySelector('.sgL'), R: box.querySelector('.sgR'), B: box.querySelector('.sgB'), sb: box.querySelector('.sb'), iL: box.querySelector('.sgL .in'), iR: box.querySelector('.sgR .in'), sk: box.querySelector('.sk'), sh: box.querySelector('.sh'), sl: box.querySelector('.sl'), ss: box.querySelector('.ss'), sv: box.querySelector('.sv') };
  T.tabs.forEach(b => { b.onclick = () => storyGo(+b.dataset.i) });
  T.sb.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) storyGo(+b.dataset.go) }); // v2.9.0: core sections
  T.sb.addEventListener('keydown', e => { const b = e.target.closest('[data-go]'); if (b && (e.key === 'Enter' || e.key === ' ')) { storyGo(+b.dataset.go); e.preventDefault() } });
  // v2.13.7 (사용자 261218 "호의 각 구역에 호버링하거나 클릭하면 그 색상 그룹으로 고정"): the arc's sections pick the colours on the shards and keep them
  const cgOf = e => e.target.closest && e.target.closest('.core .cg');
  T.sb.addEventListener('pointerover', e => { const g = cgOf(e); if (g && e.pointerType === 'mouse') eraLock(+g.dataset.s) });
  T.sb.addEventListener('click', e => { const g = cgOf(e); if (g) eraLock(+g.dataset.s) });
  T.sb.addEventListener('focusin', e => { const g = cgOf(e); if (g) eraLock(+g.dataset.s) });
  T.sb.addEventListener('keydown', e => { const g = cgOf(e); if (g && (e.key === 'Enter' || e.key === ' ')) { eraLock(+g.dataset.s); e.preventDefault() } });
  T.pv.onclick = () => storyStep(-1); T.nx.onclick = () => storyStep(1);
  // v2.13.1 (사용자 261218 "호버링해도 그해 사건 안 뜸"): the year's event shows at once in its own tip (the browser title tip was slow and the 1px tick hard to hit)
  const tip = document.createElement('div'); tip.id = 'tlTip'; tip.className = 'tlt'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  const tipOn = el => { const r = (el.querySelector('b') || el).getBoundingClientRect(); tip.innerHTML = `<b>${el.dataset.yt}</b><p>${el.dataset.t}</p><small>${el.dataset.s}</small>`; tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right + 12)) + 'px'; tip.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2)) + 'px' };
  const tipOff = () => tip.classList.remove('on'), tkOf = e => e.target.closest && e.target.closest('.ax i[data-t]');
  T.sv.addEventListener('pointerover', e => { const el = tkOf(e); if (el) tipOn(el) });
  T.sv.addEventListener('pointerout', e => { const el = tkOf(e); if (el && !el.contains(e.relatedTarget)) tipOff() });
  T.sv.addEventListener('focusin', e => { const el = tkOf(e); if (el) tipOn(el) }); T.sv.addEventListener('focusout', tipOff);
  T.sx = st.querySelector('.sx'); T.sx.onclick = () => sheetOn() ? sheetClose() : toSheet();
  // ③ setting buttons: hover / focus shows the overlay, leaving clears it; a press toggles it (touch)
  const evOf = e => e.target.closest && e.target.closest('.ev:not([disabled])');
  T.sh.addEventListener('pointerover', e => { const b = evOf(e); if (b && e.pointerType === 'mouse') envSet(b.dataset.env) });
  T.sh.addEventListener('pointerout', e => { const b = evOf(e); if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) envSet(null) });
  T.sh.addEventListener('focusin', e => { const b = evOf(e); if (b) envSet(b.dataset.env) });
  T.sh.addEventListener('focusout', () => envSet(null));
  T.sh.addEventListener('click', e => { const b = evOf(e); if (b) envSet(ENV && ENV.t === b.dataset.env && e.pointerType !== 'mouse' ? null : b.dataset.env) });
  addEventListener('keydown', e => {
    if (!SG || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,textarea,select'))) return;
    if (e.key === 'ArrowRight') { storyStep(1); e.preventDefault() } else if (e.key === 'ArrowLeft') { storyStep(-1); e.preventDefault() }
  });
  // the stage keeps clear of the corner cards, which change height (picked month, card rows)
  const ro = new ResizeObserver(() => storyLayout()); ['.hud.tl', '.hud.tr', '.hud.bl', '.hud.br'].forEach(q => ro.observe(document.querySelector(q)));
  paint(); storyLayout();
}
// stage panels: left ends GAP globe radii left of the globe (at 100%), right starts as far right of it; each spans the free band between the corner cards.
// v2.8.2 (사용자 261217 "텍스트들이 지구본보다 항상 밖으로"): that is the panels' home; storyFit then keeps their contents outside the globe as it is
// drawn now (zoom), sliding them outward and scaling them down when the free space shrinks, and fading them out below FIT_MIN
let stGeo = null, stFitKey = '';
export function storyLayout() {
  if (!T || !L.R0) return;
  // phones: the stage flows under the globe (CSS) and the chapter tabs sit between the two (v2.8.1, 사용자 261217 "지구 바로 아래로"); wider: back in the card
  const phone = matchMedia('(max-width:760px)').matches, info = document.getElementById('info');
  if (phone && T.st.nextElementSibling !== T.box) T.box.before(T.st); else if (!phone && T.st.parentNode !== info) info.append(T.st);
  if (phone) { [T.L, T.R, T.B, T.iL, T.iR].forEach(el => el.removeAttribute('style')); [T.L, T.R, T.B].forEach(el => el.classList.remove('gone')); stGeo = null; return }
  const rr = q => document.querySelector(q).getBoundingClientRect(), tl = rr('.hud.tl'), tr = rr('.hud.tr'), bl = rr('.hud.bl'), br = rr('.hud.br'), pad = 22;
  const gap = L.R0 * TALE.GAP, xl = L.cx0 - L.R0 - gap, xr = L.cx0 + L.R0 + gap, x0 = tl.left, x1 = tr.right;
  // and between the two gem arcs (their ends: outer ring radius at 100%, ARC degrees from straight up / down, plus a gem)
  const Ra = L.R0 * RING[2].k, ay = Ra * Math.cos(TALE.ARC * DEG) - L.gr0 - pad, cy = L.cy0;
  const put = (el, left, right, top, bottom) => Object.assign(el.style, { left: left + 'px', width: Math.max(0, right - left) + 'px', top: top + 'px', height: Math.max(0, bottom - top) + 'px' });
  // v2.10.0: one band for both sides (it was each side's own free band, so the two sat at different heights): below both top cards,
  // above both bottom cards, between the gem arcs; both sides centre their contents in it, so they line up with each other
  const bb = [Math.max(tl.bottom + pad, tr.bottom + pad, cy - ay), Math.min(bl.top - pad, br.top - pad, cy + ay)];
  put(T.L, x0, xl, bb[0], bb[1]); put(T.R, xr, x1, bb[0], bb[1]);
  // the core strip: centred under the globe, CORE_W globe radii wide (less if the bottom cards come closer), GAP below the globe
  // as far as ④ zooms it (PIN_Z), so the strip stays clear in every chapter
  // v2.10.9: the arc round the globe's centre (arcGeo); the box is the arc's bounding box, rebuilt when its size changes
  const G = arcGeo(), bx = L.cx0 - G.cx, by = L.cy0 - G.cy;
  Object.assign(T.B.style, { left: bx + 'px', width: G.W + 'px', top: by + 'px' });
  if (SG && STORY[SG.key] && (!A || Math.abs(A.W - G.W) > .5 || Math.abs(A.Rin - G.Rin) > .5)) { T.sb.innerHTML = coreSvg(STORY[SG.key], SG); T.sb.querySelectorAll('.hits [data-go]').forEach(b => b.setAttribute('aria-current', +b.dataset.go === CH)) }
  stLay();
  // natural sizes (layout boxes, not affected by the fit transform)
  stGeo = { gap, x0, x1, xl, xr, L: { b: bb, h: T.iL.offsetHeight }, R: { b: bb, h: T.iR.offsetHeight, w: T.iR.scrollWidth }, B: { x0: bx, x1: bx + G.W, y0: by, y1: by + G.H, Ri: G.Ri } }; stFitKey = ''; storyFit();
}
// every frame (main.js) and after each layout: one side = the content's vertical span, the globe's half-width there, the room left beside it
export function storyFit() {
  if (!stGeo || !SG) return; const k = `${L.gR.toFixed(1)}|${L.gx}|${L.gy}`; if (k === stFitKey) return; stFitKey = k;
  const side = (el, inn, g, left) => {
    const H = g.b[1] - g.b[0], c = (g.b[0] + g.b[1]) / 2, home = left ? stGeo.xl - stGeo.x0 : stGeo.x1 - stGeo.xr;
    let s = Math.min(1, H / Math.max(1, g.h)); const hh = g.h * s / 2, dy = Math.max(0, c - hh - L.gy, L.gy - (c + hh));
    const ext = dy < L.gR ? Math.sqrt(L.gR * L.gR - dy * dy) : 0, edge = left ? L.gx - ext - stGeo.gap : L.gx + ext + stGeo.gap;
    const room = left ? edge - stGeo.x0 : stGeo.x1 - edge; s = Math.min(s, room / Math.max(1, home, g.w || 0)); // v2.11.5: wider-than-column labels scale too
    const dx = left ? Math.min(0, edge - stGeo.xl) : Math.max(0, edge - stGeo.xr);
    inn.style.transform = dx || s < 1 ? `translateX(${dx.toFixed(1)}px) scale(${Math.max(0, s).toFixed(3)})` : '';
    el.classList.toggle('gone', s < TALE.FIT_MIN);
  };
  side(T.L, T.iL, stGeo.L, true); side(T.R, T.iR, stGeo.R, false);
  // the strip stays put and fades out while the globe (zoomed or moved) covers it or it runs off the bottom
  const B = stGeo.B, off = Math.hypot(L.gx - L.cx0, L.gy - L.cy0);
  T.B.classList.toggle('gone', B.x1 - B.x0 < 120 || L.gR + off + 4 > B.Ri || L.cy0 + B.Ri > L.H - 6);
  S.stageVis = !(T.L.classList.contains('gone') && T.R.classList.contains('gone')); // pins.js: no label columns under a visible stage
}
// the card follows the pointer; the story stays with the lit gem and steps back while the card shows another one
export function storyCard(g) { if (T) { const d = !!SG && g !== SG; T.st.classList.toggle('dim', d); T.box.classList.toggle('dim', d) } }

// a gem was lit (start at ①) or turned off
export function storyOn(g) { SG = g; CH = 0; S.taleOn = true; MP = pickMine(g); enter(true) }
// v2.8.2 (사용자 261217): on each press the globe turns to one of the gem's site pins (sites.json). The data has no output or fame per site,
// so it is a random one, mine-level coordinates first (p = mine); place-name gems show the land in the name first, then the site
let MP = null, mineT0 = 0;
function pickMine(g) { const ps = sitesOf(g), ms = ps.filter(s => s.p === 'mine'), L = ms.length ? ms : ps; return L.length ? L[Math.floor(Math.random() * L.length)] : null }
export function storyOff(g) { if (SG !== g) return; if (!sheetSwitching()) sheetClose(); quiet(); SG = null; S.taleOn = false; delete document.body.dataset.ch; paint(); kick() }
// next / previous page: after ④ comes ① again; before ① nothing
export function storyStep(d) { if (!SG) return; if (d > 0 && CH === 3) { toSheet(); return } storyGo(d > 0 ? CH + 1 : Math.max(0, CH - 1)) }
// v2.12.0 ⑤: the sheet slides in over the globe; going back lands on ④
function toSheet() { if (SG) sheetOpen(SG, () => { if (SG && CH !== 3) storyGo(3) }) }
// the same tab again replays its move (the viewer may have turned the globe away meanwhile)
export function storyGo(i) { if (!SG) return; if (sheetOn()) sheetClose(); CH = i; enter(false) }

function quiet() {
  while (stTimers.length) clearTimeout(stTimers.pop()); mineT0 = 0; envSet(null);
  if (eraRun || S.pal || LK) { eraRun = null; LK = null; S.pal = null; markLayer() }
  if (T) T.box.classList.remove('era');
  S.pinGrp = null; S.pinK = null;
}
function enter(first) {
  quiet(); document.body.dataset.ch = CHS[CH][0]; paint(); act(first); kick();
}

// ---- one move of the globe per chapter
function act(first) {
  const d = STORY[SG.key], c = CHS[CH][0], back = () => { if (Math.abs(V.z - 1) > 0.05) flyTo(null, null, 1) };
  if (c === 'n') {
    const pl = d && d.n.pl, t0 = first ? TALE.DELAY : 0; markT0 = performance.now() + (first && !reduce ? TALE.DELAY : 0);
    const toMine = () => { mineT0 = performance.now(); flyTo(MP.lng, MP.lat, 1); kick() };
    if (pl) { later(() => flyTo(pl.lng, pl.lat, 1), t0); if (MP) later(toMine, reduce ? 0 : t0 + TALE.NAME_HOLD) }
    else if (MP) later(toMine, t0); else if (!first) back();
  } else if (c === 'c') { back(); if (d) eraStart(d) }
  else if (c === 'l') { const p = densest(SG); if (p) flyTo(p.lon, p.lat, 1); else back() }
  else pinTour();
}
// where most of the gem's coloured faces lie: the face whose TALE.CAP-degree cap holds the most of them (sampled), then the mean of that cap
function densest(g) {
  if (g.stDn !== undefined) return g.stDn;
  const land = g.F.length > 0, G = land ? GL : GS, F = land ? g.F : g.S, n = F.length; if (!n) return g.stDn = null;
  const cap = Math.cos(TALE.CAP * DEG), si = Math.max(1, Math.floor(n / 300)), sj = Math.max(1, Math.floor(n / 2000));
  let best = -1, bi = F[0];
  for (let i = 0; i < n; i += si) {
    const a = F[i], ax = G.CX[a], ay = G.CY[a], az = G.CZ[a]; let k = 0;
    for (let j = 0; j < n; j += sj) { const b = F[j]; if (ax * G.CX[b] + ay * G.CY[b] + az * G.CZ[b] > cap) k++ }
    if (k > best) { best = k; bi = a }
  }
  const ax = G.CX[bi], ay = G.CY[bi], az = G.CZ[bi]; let mx = 0, my = 0, mz = 0;
  for (const b of F) if (ax * G.CX[b] + ay * G.CY[b] + az * G.CZ[b] > cap) { mx += G.CX[b]; my += G.CY[b]; mz += G.CZ[b] }
  return g.stDn = dirOf(mx, my, mz);
}
// ④: turn to the site pins (sites.json), old sites (s = historic) first, then the rest; each step faces the tightest bunch of that group
const sitesOf = g => SITES.filter(s => s.g === g.key), isOld = s => s.s === 'historic';
function pinTour() {
  const ps = sitesOf(SG), old = ps.filter(isOld), now = ps.filter(s => !isOld(s));
  if (!ps.length) { if (Math.abs(V.z - 1) > 0.05) flyTo(null, null, 1); return }
  const steps = [['old', old], ['now', now]].filter(s => s[1].length);
  steps.forEach(([grp, list], i) => later(() => {
    const c = bunch(list); S.pinGrp = grp; S.pinK = reduce ? 1 : 0; pinT0 = performance.now(); pinMark(grp); flyTo(c.lon, c.lat, TALE.PIN_Z); kick();
  }, i * TALE.PIN_HOLD));
}
function bunch(list) {
  const v = list.map(s => unit(s.lat, s.lng)), cap = Math.cos(TALE.CAP * 1.5 * DEG), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let best = -1, bi = 0; v.forEach((a, i) => { const k = v.filter(b => dot(a, b) > cap).length; if (k > best) { best = k; bi = i } });
  const m = [0, 0, 0]; v.forEach(b => { if (dot(v[bi], b) > cap) { m[0] += b[0]; m[1] += b[1]; m[2] += b[2] } });
  return dirOf(m[0], m[1], m[2]);
}

// ---- ② the old dictionaries' colours on the shards, one after another, then back to the gem's own (survey) colours
function eraStart(d) {
  const er = d.c.er; if (!er.length || reduce) return;
  const rgb = h => [1, 3, 5].map(j => parseInt(h.substr(j, 2), 16));
  eraRun = { g: SG, steps: er.map(e => e[2].map(c => rgb(c[1]))).concat([null]), slot: er.map(e => EYRS.indexOf(e[0])).concat([5]),
    head: er.map(e => [e[2].map(c => c[0]).filter((v, i, a) => a.indexOf(v) === i).join(' · '), `${e[1]} ${e[0]}`]).concat([[`${SG.ko}의 설문 색`, '2010 xkcd 색 설문']]), t0: performance.now() + TALE.ERA, i: -1 };
  // v2.10.4 (사용자 261218): the summary headline ("옛 색 사전 n권 → 2010 설문") stays one ERA before the first dictionary (was 0.25 s, it flashed)
}
function eraMark(slot, head) {
  if (!T) return; T.box.classList.add('era'); T.box.querySelectorAll('[data-s]').forEach(el => el.classList.toggle('on', +el.dataset.s === slot));
  if (head) { T.sh.innerHTML = eraHead(head[0], head[1]); remeasure(); stFade([T.sh]) }
}
// slot 0–4 = an old dictionary (EYRS), 5 = the 2010 survey (the gem's own colours); the shards blend over MIX from what they show now, then stay
function eraLock(slot) {
  if (!SG || CH !== 1 || (LK && LK.slot === slot && !eraRun)) return;
  const d = STORY[SG.key], e = slot === 5 ? null : d && d.c.er.find(x => EYRS.indexOf(x[0]) === slot); if (slot !== 5 && !e) return;
  const rgb = h => [1, 3, 5].map(j => parseInt(h.substr(j, 2), 16)), p = S.pal && S.pal.g === SG ? S.pal : null;
  const cur = p ? (p.k >= .5 ? p.b : p.a) : null, b = e ? e[2].map(c => rgb(c[1])) : null;
  eraRun = null; LK = { slot, g: SG, a: cur, b, t0: performance.now() };
  eraMark(slot, e ? [e[2].map(c => c[0]).filter((v, i, a) => a.indexOf(v) === i).join(' · '), `${e[1]} ${e[0]}`] : [`${SG.ko}의 설문 색`, '2010 xkcd 색 설문']); kick();
}
const eraHead = (b, i) => `<div class="erh"><b>${esc(b)}</b><i>${esc(i)}</i></div>`;
function pinMark(grp) { if (T) T.sv.querySelectorAll('.sites [data-g]').forEach(el => el.classList.toggle('on', el.dataset.g === grp)) }

// every frame (main.js): eases the colour steps and the pin groups; true while something still moves
export function storyTick(now) {
  let busy = false;
  if (eraRun) {
    const R = eraRun, u = now - R.t0;
    if (u >= 0) {
      const i = Math.min(R.steps.length - 1, Math.floor(u / TALE.ERA)), k = ease(Math.min(1, (u - i * TALE.ERA) / TALE.MIX)), a = i ? R.steps[i - 1] : null, b = R.steps[i];
      if (!S.pal || S.pal.g !== R.g) S.pal = { g: R.g, a, b, k: -1 };
      if (S.pal.a !== a || S.pal.b !== b || S.pal.k !== k) { S.pal.a = a; S.pal.b = b; S.pal.k = k; markLayer() }
      if (i !== R.i) { R.i = i; eraMark(R.slot[i], R.head[i]) }
      if (i === R.steps.length - 1 && k >= 1) { eraRun = null; S.pal = null; markLayer(); if (T) T.box.classList.remove('era') }
    }
    busy = true;
  }
  if (LK) {
    const k = reduce ? 1 : ease(Math.min(1, (now - LK.t0) / TALE.MIX));
    if (!S.pal || S.pal.g !== LK.g || S.pal.a !== LK.a || S.pal.b !== LK.b || S.pal.k !== k) { S.pal = { g: LK.g, a: LK.a, b: LK.b, k }; markLayer() }
    if (k < 1) busy = true;
  }
  if (S.pinGrp && S.pinK != null && S.pinK < 1) { S.pinK = Math.min(1, (now - pinT0) / 420); busy = true }
  return busy;
}

// ③ overlay: the other gems' record faces for the hovered setting, faded in, under the lit gem's shards
let ENV = null;
function envSet(t) {
  if ((ENV && ENV.t) === (t || undefined) || (!ENV && !t)) return;
  ENV = t ? { t, gems: envGems(t), t0: performance.now() } : null;
  if (T) T.sh.querySelectorAll('.ev').forEach(b => b.classList.toggle('on', !!ENV && b.dataset.env === ENV.t)); kick();
}
export function drawEnvOverlay(now) {
  if (!ENV || !SG || CH !== 2) return false;
  // v2.10.6: the frame time can be a little before t0; a negative alpha is ignored by the canvas (= full opacity for a frame, the flash) -> clamp at 0
  const k = reduce ? 1 : Math.max(0, Math.min(1, (now - ENV.t0) / 450)); if (k <= 0) return true;
  ctx.save(); ctx.globalAlpha = 0.72 * k * k;
  for (const g of ENV.gems) { ctx.beginPath(); let any = false; for (const fi of g.F) any = trace(ctx, 0, fi, true, false) || any; if (any) { ctx.fillStyle = g.rep; ctx.fill() } }
  ctx.restore(); return k < 1;
}

// v2.10.6 (사용자 261218 "같은 보석으로 가이드라인"): while a setting is hovered, a thin dashed line in each gem's colour runs from the
// setting's button to that gem on the arc, and the gem gets a ring and its name, drawn over the gems
// v2.12.7 (사용자 261218 "가이드라인의 우선도만 높이면 될 걸"): the lines are drawn on their own layer above the arc strip, so the arc never cuts them
let GV = null, gvOn = false;
function guideLayer(cr) {
  if (!GV) { GV = document.createElement('canvas'); GV.id = 'guidecv'; GV.setAttribute('aria-hidden', 'true'); GV.style.cssText = 'position:fixed;pointer-events:none;z-index:1'; T.box.after(GV) }
  const d = L.dpr || 1, w = Math.round(cr.width * d), h = Math.round(cr.height * d);
  if (GV.width !== w || GV.height !== h) { GV.width = w; GV.height = h }
  Object.assign(GV.style, { left: cr.left + 'px', top: cr.top + 'px', width: cr.width + 'px', height: cr.height + 'px' });
  const x = GV.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, cr.width, cr.height); gvOn = true; return x;
}
const guideOff = () => { if (gvOn && GV) { GV.getContext('2d').clearRect(0, 0, GV.width, GV.height); gvOn = false } return false };
export function drawEnvGuide(now) {
  if (!ENV || !SG || CH !== 2 || !T) return guideOff();
  const b = T.sh.querySelector('.ev.on'); if (!b) return guideOff();
  const k = reduce ? 1 : Math.max(0, Math.min(1, (now - ENV.t0) / 450)); if (k <= 0) { guideOff(); return true }
  const cr = cv.getBoundingClientRect(), br = (b.querySelector('b') || b).getBoundingClientRect();
  const sr = T.sh.getBoundingClientRect(), ax = Math.max(br.right, sr.right) - cr.left + 10, ay = br.top + br.height / 2 - cr.top;
  const ctx = guideLayer(cr); ctx.save(); ctx.lineCap = 'round';
  // v2.11.5 (사용자 261218 "ui 다 가린다"): the lines pass behind every text and panel — cut out of the drawing with an even-odd clip
  ctx.beginPath(); ctx.rect(0, 0, cr.width, cr.height);
  const HO = [], hole = (el, p = 6) => { if (!el || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return; const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; const h = [r.left - cr.left - p, r.top - cr.top - p, r.width + 2 * p, r.height + 2 * p]; HO.push(h); ctx.rect(...h) };
  const hit = (x, y, w, h) => HO.some(([a, b, c, d]) => x < a + c && x + w > a && y < b + d && y + h > b);
  document.querySelectorAll('#coach, #guide.on, #more.on, .hud, #ipanel').forEach(e => hole(e));
  T.L.querySelectorAll('.sk, .sl, .ss').forEach(e => hole(e)); hole(T.sh, 3);
  if (!T.R.classList.contains('gone')) T.R.querySelectorAll('.lb, .tlv, .sites').forEach(e => hole(e));
  ctx.clip('evenodd');
  // the names keep clear of the panels, of every circled gem and of the names already set
  const LB = [], OB = GEMS.filter(g => isFinite(g.cx)).map(g => [g.cx, g.cy, (g.r || 8) + (ENV.gems.includes(g) ? 7 : 3)]);
  const free = (x, y, w, h) => !hit(x, y, w, h) && !LB.some(([a, b, c, d]) => x < a + c + 3 && x + w + 3 > a && y < b + d + 2 && y + h + 2 > b) && !OB.some(([cx, cy, r]) => Math.hypot(Math.max(x - cx, 0, cx - x - w), Math.max(y - cy, 0, cy - y - h)) < r) && x > 2 && y > 2 && x + w < cr.width - 2 && y + h < cr.height - 2;
  ctx.globalAlpha = k; ctx.fillStyle = '#f3f2ee'; ctx.beginPath(); ctx.arc(ax, ay, 3, 0, Math.PI * 2); ctx.fill();
  for (const g of ENV.gems) {
    if (!isFinite(g.cx)) continue; const dx = g.cx - ax, dy = g.cy - ay, d = Math.hypot(dx, dy), rr = (g.r || 8) + 5; if (d < rr + 4) continue;
    const ex = g.cx - dx / d * rr, ey = g.cy - dy / d * rr, mx = (ax + ex) / 2, my = (ay + ey) / 2 - Math.sign(dy || 1) * Math.min(80, d * 0.18);
    ctx.globalAlpha = 0.8 * k; ctx.strokeStyle = g.rep; ctx.lineWidth = 1.3; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = k; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(g.cx, g.cy, rr, 0, Math.PI * 2); ctx.stroke();
    // the name goes on the side away from the globe, else the other side, else it is left out (never half under a panel)
    ctx.font = '700 13px "Noto Sans KR",sans-serif'; ctx.textBaseline = 'middle'; const tw = ctx.measureText(g.ko).width;
    // v2.12.1 (사용자 261218 "요소끼리 겹치지 않게, 아니면 텍스트를 밖으로"): beside, then above / below, then pushed further out on a short leader
    const out = g.cx < L.gx ? -1 : 1, o = rr + 6, C = [];
    for (const s2 of [out, -out]) C.push([s2 > 0 ? g.cx + o : g.cx - o - tw, g.cy - 9]);
    C.push([g.cx - tw / 2, g.cy - o - 18], [g.cx - tw / 2, g.cy + o]);
    for (const step of [22, 44, 66]) for (const dy2 of [0, -20, 20]) C.push([out > 0 ? g.cx + o + step : g.cx - o - step - tw, g.cy - 9 + dy2]);
    const pos = C.find(([x, y]) => free(x, y, tw, 18)); if (!pos) continue;
    const [tx, ty] = pos; LB.push([tx, ty, tw, 18]);
    const near = Math.hypot(Math.max(tx - g.cx, 0, g.cx - tx - tw), Math.max(ty - g.cy, 0, g.cy - ty - 18)) > o + 8;
    if (near) { const lx2 = tx + tw / 2 < g.cx ? tx + tw + 2 : tx - 2; ctx.globalAlpha = .6 * k; ctx.lineWidth = 1; ctx.beginPath(); const a2 = Math.atan2(ty + 9 - g.cy, lx2 - g.cx); ctx.moveTo(g.cx + Math.cos(a2) * rr, g.cy + Math.sin(a2) * rr); ctx.lineTo(lx2, ty + 9); ctx.stroke(); ctx.globalAlpha = k }
    ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(14,14,15,0.9)'; ctx.lineWidth = 3; ctx.strokeText(g.ko, tx, ty + 9); ctx.fillStyle = '#f3f2ee'; ctx.fillText(g.ko, tx, ty + 9);
  }
  ctx.restore(); return k < 1;
}

// ① the land in the name and (v2.8.2) the site the globe turned to: a ring on the globe with the place's name (drawn over the pins)
export function drawStoryMark(now) {
  if (!SG || CH !== 0) return false; const d = STORY[SG.key], pl = d && d.n.pl; let busy = false;
  if (pl) busy = ringAt(now, pl.lat, pl.lng, markT0, pl.ko, '이름 속 땅') || busy;
  if (MP && mineT0) busy = ringAt(now, MP.lat, MP.lng, mineT0, MP.lab, MP.s === 'historic' ? '옛 산지' : '산지', SG.rep) || busy;
  return busy;
}
function ringAt(now, lat, lng, t0, t1, t2, col) {
  const r = rot(), [x, y, z] = unit(lat, lng), dd = r.fx * x + r.fy * y + r.fz * z; if (dd <= 0.04) return now < t0 + TALE.FLY;
  const sx = L.gx + L.gR * (r.rx * x + r.rz * z), sy = L.gy - L.gR * (r.ux * x + r.uy * y + r.uz * z);
  const a = Math.max(0, Math.min(1, (now - t0 - TALE.FLY * 0.5) / 500)) * Math.min(1, dd / 0.2); if (a <= 0) return true;
  const ph = reduce ? 1 : ((now - t0) % 2000) / 2000;
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = ctx.fillStyle = '#f3f2ee'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.stroke();
  if (!reduce) { ctx.globalAlpha = a * (1 - ph) * 0.8; ctx.beginPath(); ctx.arc(sx, sy, 6 + 22 * ease(ph), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = a }
  ctx.beginPath(); ctx.arc(sx, sy, col ? 3.2 : 2, 0, Math.PI * 2); ctx.fillStyle = col || '#f3f2ee'; ctx.fill(); ctx.fillStyle = '#f3f2ee';
  // name (bold) and what it is (small, muted) on one line beside the ring
  ctx.font = '700 13px "Noto Sans KR",sans-serif'; const w1 = ctx.measureText(t1).width; ctx.font = '400 11px "Noto Sans KR",sans-serif'; const w2 = ctx.measureText(t2).width, w = w1 + 6 + w2;
  const side = sx + 24 + w > L.W - 12 ? -1 : 1, lx = Math.max(8, side > 0 ? sx + 24 : sx - 24 - w), ly = sy - 20 < 16 ? sy + 30 : sy - 14;
  ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(243,242,238,0.55)'; ctx.beginPath(); ctx.moveTo(sx + 5 * side, sy - 5); ctx.lineTo(side > 0 ? lx - 3 : lx + w + 3, ly + 4); ctx.lineTo(side > 0 ? lx + w : lx, ly + 4); ctx.stroke();
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(14,14,15,0.85)'; ctx.lineWidth = 3; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = '700 13px "Noto Sans KR",sans-serif'; ctx.strokeText(t1, lx, ly); ctx.fillText(t1, lx, ly);
  ctx.font = '400 11px "Noto Sans KR",sans-serif'; ctx.strokeText(t2, lx + w1 + 6, ly); ctx.fillStyle = 'rgba(243,242,238,0.62)'; ctx.fillText(t2, lx + w1 + 6, ly);
  ctx.restore(); return !reduce;
}

// ---- stage contents: left = headline (sh), right = the gem's core (v2.9.0) with this chapter's labels beside it
const sup = t => t.replace(/([A-Z][a-z]?)(\d?[+-])/g, '$1<sup>$2</sup>');
function headN(d, g) { return eraHead(g.name && g.name !== '-' ? g.name : '-', '이름의 뜻') }
function headC(d) { return !d.c.hs ? eraHead('-', '옛 색 사전 · 설문 자료 없음') : d.c.er.length ? eraHead(`옛 색 사전 ${d.c.er.length}권`, '→ 2010 설문') : eraHead('옛 색 사전 5권에 없음', '→ 2010 설문') }
// v2.10.3 (사용자 261218): ③ shows only the gem's main formation setting(s) (st with p = 1; the elements and side settings are gone).
// Each is a button: hovering (or pressing) it lays the record faces of every other gem whose source names the same main setting
// over the globe, each in its own disc colour. Same words in the sources, not a shared cause
function envGems(t) { return GEMS.filter(g => g !== SG && STORY[g.key] && STORY[g.key].l.st.some(([x, p]) => p && x === t)) }
function headL(d) {
  const M = d.l.st.filter(([, p]) => p).map(([t]) => t); if (!M.length) return '<div class="stk"><b class="p">-</b></div>';
  return `<div class="stk env">${M.map(t => { const o = envGems(t);
    return `<button type="button" class="ev" data-env="${esc(t)}"${o.length ? '' : ' disabled'}><b>${esc(t)}</b><i>${o.length ? `같은 환경 ${o.length}종 · ${o.map(g => `<em style="background:${g.rep}"></em>${esc(g.ko)}`).join(' ')}` : '같은 환경으로 적힌 보석 없음'}</i></button>` }).join('')}</div>`;
}
// v2.10.7 (사용자 261218 "75가 무슨 숫자인지 모름"): the headline is a year, so it says 년 (서기 for years before 1000), and the line under it says which years these are
const yHead = y => y < 0 ? `기원전 ${(-y).toLocaleString()}년` : y < 1000 ? `서기 ${y}년` : `${y}년`;
function headR(d) {
  const tl = d.r.tl; if (!tl.length) return eraHead('-', '연표에 남은 기록 없음');
  return tl.length > 1 ? eraHead(`${yHead(tl[0][0])} — ${yHead(tl[tl.length - 1][0])}`, `연표의 가장 오래된 기록과 가장 최근 기록의 해 · ${tl.length}건`)
    : eraHead(yHead(tl[0][0]), '연표에 남은 기록 1건의 해');
}

// v2.9.0 (사용자 261217 "안B 시추 코어" · "평면" · "지구본 유지, 무대에 코어" · "층을 누르면 그 장"): one flat core per gem, young layers on top —
// 2010 survey colours · the old colour dictionaries (youngest first) · the name chain (latest first) · the land in the name (record 0 = a gap) · the land,
// one stratum per country, thickness = its share of the gem's records (gems.json ccs, counts only), grey (the land keeps no colour).
// Section heights are fixed (design, not data; the same as the 26-core sheet in 시안_시추코어). The paper-coloured stratum = the country the name points to.
// A press on a section opens its chapter (colour → ②, name → ①, land → ③); ④ puts a time axis beside the core (top = now, like the core)
const Z = { s: [0, .16], d: [.16, .36], n: [.36, .48], v: [.48, .57], l: [.57, 1] }, ZH = 1000;
const PAPER = ['#d9d6cf', '#c9c6bf', '#b9b6af', '#e6e3dc'], ROCK = ['#3b3b3d', '#4a4946', '#57554f', '#45464a', '#615e57', '#525356', '#6b6861', '#403f3c'];
const pctOf = x => x >= 0.095 ? Math.round(x * 100) + '%' : (x * 100).toFixed(1) + '%'; // hud.js의 pct와 같은 규칙
function strata(g, d) { // land strata: [{v, y0, y1, k}] in core units; k = rank index, -1 = not a country (unknown)
  const tot = g.ctot || 0, cc = g.ccs || [], unk = tot - cc.reduce((a, b) => a + b, 0), [a, b] = Z.l.map(v => v * ZH), out = [];
  if (!tot) return { tot, out, pi: -1 };
  let y = a; cc.forEach((v, k) => { const h = (b - a) * v / tot; out.push({ v, y0: y, y1: y + h, k }); y += h });
  if (unk > 0) out.push({ v: unk, y0: y, y1: b, k: -1 });
  const pl = d && d.n.pl; let pi = -1;
  if (pl && pl.rec > 0) { pi = pl.rank ? pl.rank - 1 : -1; if (cc[pi] !== pl.rec) pi = cc.indexOf(pl.rec) }
  return { tot, out, pi };
}
// v2.10.9 (사용자 261218 "모든 UI가 원형 환인데 얘 혼자 직선"): the strip is bent into an arc round the globe's centre, under it.
// Strip units are kept (length 0–ZH left → right, thickness 0–60 inside → outside) and mapped to angle and radius; A = the arc (arcGeo)
let A = null;
function arcGeo() {
  const phone = matchMedia('(max-width:760px)').matches, th = 38, capG = 17, ind = 8;
  let Rin, half;
  // phones: a gentle arc exactly as wide as the column (W = w)
  if (phone || !L.R0) { const w = Math.max(240, (T && T.B.clientWidth) || 340); Rin = w * 1.1; half = Math.asin(Math.min(0.9, (w / 2 - 60) / (Rin + th + capG))) }
  else {
    const rr = q => document.querySelector(q).getBoundingClientRect(), bl = rr('.hud.bl'), br = rr('.hud.br'), pad = 22;
    Rin = L.R0 * TALE.PIN_Z + L.R0 * TALE.GAP;
    const bw = Math.max(0, Math.min(L.R0 * TALE.CORE_W, 2 * Math.min(L.cx0 - bl.right, br.left - L.cx0) - 2 * pad));
    half = Math.min(35 * DEG, bw / 2 / (Rin + th / 2)); // a calm arc: past ±35° the ends turned too steep to read
  }
  const Rc = Rin + th + capG, W = 2 * (Rc * Math.sin(half) + 60), cy = 4 - (Rin - ind) * Math.cos(half), H = cy + Rc + 8;
  return { phone, Rin, th, Rc, Ri: Rin - ind, half, W, H, cx: W / 2, cy };
}
const aT = u => Math.PI / 2 + A.half - 2 * A.half * u; // 0 = left end, 1 = right end
const aP = (r, t) => `${(A.cx + r * Math.cos(t)).toFixed(2)} ${(A.cy + r * Math.sin(t)).toFixed(2)}`;
function sector(u0, u1, r0, r1) {
  const ta = aT(u1), tb = aT(u0), lg = tb - ta > Math.PI ? 1 : 0;
  return `M${aP(r1, ta)}A${r1.toFixed(2)} ${r1.toFixed(2)} 0 ${lg} 1 ${aP(r1, tb)}L${aP(r0, tb)}A${r0.toFixed(2)} ${r0.toFixed(2)} 0 ${lg} 0 ${aP(r0, ta)}Z`;
}
const arcLine = (u0, u1, r) => `M${aP(r, aT(u0))}A${r.toFixed(2)} ${r.toFixed(2)} 0 0 0 ${aP(r, aT(u1))}`;
// one band: along the strip from y to y + h (0–ZH), across from x to x + w (0–60); a hair longer so neighbours meet without seams
const rect = (y, h, f, x = 0, w = 60) => `<path d="${sector(Math.max(0, y / ZH), Math.min(1, (y + h + .6) / ZH), A.Rin + A.th * x / 60, A.Rin + A.th * (x + w) / 60)}" fill="${f}"/>`;
const dictsOf = d => d.c.er.slice().sort((p, q) => q[0] - p[0]);
// v2.13.5 (사용자 261218 "색상이 메인인데 반 이상이 회색이면 띄우는 의미가 없음 · 반원까지 확장해 색의 바리에이션을"): the arc shows in ② only and
// holds only colour — the 2010 survey and the old dictionaries share the whole arc (no dictionary → the survey takes it all); ①/③ sections are gone
function coreSvg(d, g) {
  A = arcGeo(); const er = dictsOf(d), ZC = er.length ? { s: [0, .5], d: [.5, 1] } : { s: [0, 1], d: [1, 1] }, Y = k => ZC[k].map(v => v * ZH); let h = '';
  { const [a, b] = Y('s'), cs = g.cells.map(c => c.c), st = Math.max(1, Math.ceil(cs.length / 240)), pick = cs.filter((_, i) => i % st === 0), n = pick.length, rows = Math.ceil(n / 3), hh = (b - a) / rows;
    h += `<g class="cg" data-c="c" data-s="5" tabindex="0" role="button" aria-label="2010 설문 색으로 고정">${pick.map((c, i) => rect(a + Math.floor(i / 3) * hh, hh, c, (i % 3) * 20, 20.6)).join('')}</g>` }
  if (er.length) { const [a, b] = Y('d'), sh = (b - a) / er.length;
    h += er.map((e, i) => { const y0 = a + i * sh, bh = sh / e[2].length; return `<g class="cg" data-c="c" data-s="${EYRS.indexOf(e[0])}" tabindex="0" role="button" aria-label="${e[0]} ${esc(e[1])} 색으로 고정">${e[2].map((c, j) => rect(y0 + j * bh, bh, c[1])).join('')}</g>` }).join('') }
  const cap = (a, b, t) => { const q = aT((a + b) / 2), x = A.cx + A.Rc * Math.cos(q), y = A.cy + A.Rc * Math.sin(q); return `<text data-c="c" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${t}</text>` };
  return `<div class="cw" style="height:${A.H.toFixed(1)}px"><svg class="core" width="${A.W.toFixed(1)}" height="${A.H.toFixed(1)}" viewBox="0 0 ${A.W.toFixed(1)} ${A.H.toFixed(1)}">`
    + h + `<g class="cap">${cap(...ZC.s, '2010 설문 색')}${er.length ? cap(...ZC.d, `옛 색 사전 ${er.length}권`) : ''}</g></svg></div>`;
}
// labels: [y (0–1 of the core), html, data-s]; v2.10.0: a plain list in the core's order (top → bottom), y kept only for that order
const lab = (y, html, cls = '', s = null) => `<div class="lb ${cls}" data-y="${y.toFixed(4)}"${s === null ? '' : ` data-s="${s}"`}>${html}</div>`;
const mid = k => (Z[k][0] + Z[k][1]) / 2;
function labC(d, g) {
  // v2.11.2 (사용자 261218 "무슨 맥락의 숫자인지 설명이 없음"): a heading says what the list is
  let h = lab(0, `<p class="lh">이 보석 이름이 어떤 색으로 불려 왔나 · 오래된 색 사전 5권과 2010년 색 설문</p>`, 'g0');
  h += lab(mid('s'), `<b>2010 · xkcd 색 설문</b> <i>${g.n ? `'${esc(g.ko)}' 이름에 사람들이 고른 색 ${g.n.toLocaleString()}개` : '설문에 이 이름이 없어 임의 색'}</i>`, '', 5);
  const er = dictsOf(d), [a, b] = Z.d, sh = (b - a) / Math.max(1, er.length);
  if (!er.length) h += lab(mid('d'), `<b>옛 색 사전</b> <i>${d.c.hs ? '5권 어디에도 이 이름의 색이 없음' : '-'}</i>`);
  er.forEach((e, i) => { const nm = e[2].map(c => c[0]).filter((v, j, A) => A.indexOf(v) === j);
    h += lab(a + (i + .5) * sh, `<b>${e[0]} · ${esc(e[1])}</b> <i>${esc(nm.length > 2 ? `${nm[0]} 외 ${nm.length - 1}` : nm.join(' · '))}</i>`, '', EYRS.indexOf(e[0])) });
  return h;
}
// v2.10.10 (사용자 261218 "정보 위계가 난잡해서 뭐가 뭔지 모름"): three groups, each with a small heading —
// the words the name passed through (oldest first, today's name last and bold) · the land in the name · the site the globe turned to
function labN(d, g) {
  const ch = d.n.ch, pl = d.n.pl, gh = t => `<p class="lh">${t}</p>`;
  let h = lab(Z.n[0], gh('이름이 거쳐 온 말 · 오래된 순') + `<ol class="nch">${ch.map(([w, l], j) => `<li${j === ch.length - 1 ? ' class="now"' : ''}><b>${esc(w)}</b> <i>${esc(l || '-')}</i></li>`).join('')}</ol>`, 'g');
  h += lab(mid('v'), gh('이름 속 땅') + (pl
    ? `<div class="pv"><b class="num">${pl.rec.toLocaleString()}</b><span class="vt"><b>${esc(pl.ko)}의 ${esc(g.ko)} 기록 수</b><i>${pl.unit === '섬' ? `섬 기준 · ${esc(pl.alt[0])} 기록 ${pl.alt[1]}` : `전체 ${pl.tot.toLocaleString()}건 중${pl.rank ? ` · 나라별 ${pl.rank}위` : ''}`}</i></span></div>`
    : `<p class="none">이름에 땅 이름이 없음</p>`), 'g');
  if (MP) { const n = sitesOf(g).length; h += lab(Z.l[0] + .06, gh('지구가 돈 곳') + `<p><b class="mn">${esc(MP.lab)}</b> <i>${MP.s === 'historic' ? '옛 산지' : '산지'}</i></p><p class="ft">산지 핀 ${n}곳 중 무작위 한 곳 · 좌표 위키백과</p>`, 'g') }
  return h;
}
function labL(d, g) {
  const S = strata(g, d); if (!S.tot) return lab(mid('l'), '<b>나라별 산지 기록 없음</b>');
  const at = o => (o.y0 + o.y1) / 2 / ZH, cs = S.out.filter(o => o.k >= 0), un = S.out.find(o => o.k < 0);
  // v2.11.2: a heading says what is counted (Mindat에 보고된 이 광물의 산지 기록, 나라별), rows say 건
  let h = lab(0, `<p class="lh">${esc(g.ko)} 산지 기록이 많은 나라 · Mindat에 보고된 ${S.tot.toLocaleString()}건 중</p>`, 'g0');
  h += (g.cty || []).map(([nm, v], i) => cs[i] ? lab(at(cs[i]), `<b>${esc(nm)}</b> <i>${v.toLocaleString()}건 · ${pctOf(v / S.tot)}</i>`) : '').join('');
  const rest = cs.slice(3); if (rest.length) { const v = rest.reduce((s, o) => s + o.v, 0); h += lab((rest[0].y0 + rest[rest.length - 1].y1) / 2 / ZH, `<b>그 밖 ${rest.length}개 나라</b> <i>${v.toLocaleString()}건 · ${pctOf(v / S.tot)}</i>`) }
  const pl = d.n.pl, p = S.out[S.pi]; if (p && S.pi >= 3) h += lab(at(p), `<b>${esc(pl.ko)}</b> <i>${p.v.toLocaleString()}건 · ${pctOf(p.v / S.tot)} · 이름 속 땅</i>`, 'p');
  if (un) h += lab(at(un), `<b>나라를 알 수 없음</b> <i>${un.v.toLocaleString()}건 · ${pctOf(un.v / S.tot)}</i>`);
  return h;
}
// ④ time axis beside the core, top = now (as in the core), log of years before 2030: ancient centuries pressed together, recent decades spread out
const AGO = y => Math.log10(Math.max(2, 2030 - y)), AG0 = AGO(-4100), AG1 = AGO(2026), TX = y => 1 - (AG0 - AGO(y)) / (AG0 - AG1);
function labR(d, g) {
  const tl = d.r.tl, GR = [[-3000, '기원전 3000'], [1, '1'], [1500, '1500'], [1900, '1900'], [2000, '2000']];
  const grid = GR.map(([y, t]) => `<u style="top:${(TX(y) * 100).toFixed(2)}%"><em>${t}</em></u>`).join('');
  const ticks = tl.map(([y, c, ev, src]) => `<i class="${c}" data-y="${TX(y)}" style="top:${(TX(y) * 100).toFixed(2)}%" tabindex="0" data-t="${esc(ev)}" data-s="${esc(`${src} · 신뢰도 ${CFW[c][1]}`)}" data-yt="${esc(yTxt(y))}"><b>${yTxt(y)}</b></i>`).join('');
  const ps = sitesOf(g), grp = (k, name, list) => list.length ? `<div data-g="${k}"><i>${name} ${list.length}</i>${list.slice(0, 6).map(s => `<span>${esc(s.lab)}</span>`).join('')}${list.length > 6 ? `<span class="m">외 ${list.length - 6}곳</span>` : ''}</div>` : '';
  const sites = ps.length ? grp('old', '옛 산지', ps.filter(isOld)) + grp('now', '지금 · 미상', ps.filter(s => !isOld(s))) : '<div><i>산지 핀 -</i></div>';
  // v2.11.2: each column says what it is
  return `<div class="tlv"><p class="lh">연표 · 눈금에 올리면 그해 사건</p><div class="ax">${grid}${ticks}</div></div><div class="sites"><p class="lh">산지 핀 · 크게 확대하면 지구 위에 보임</p>${sites}</div>`;
}
// year labels beside the ticks, pushed apart so they do not overlap (px, after the panel has its height)
function tlLay() {
  // v2.13.1 (사용자 261218 "확대됨에 따라 아랫부분 잘림"): labels pushed apart are then kept inside the axis — pushed back up from the bottom,
  // and when there are more than fit, the gap shrinks to what fits
  const ax = T.sv.querySelector('.ax'); if (!ax) return; const H = ax.clientHeight, O = [...ax.querySelectorAll('i')].map(el => ({ el, y: +el.dataset.y * H })).sort((a, b) => a.y - b.y);
  // v2.13.6 (사용자 261218 "나머지 데이터를 다 밀어 버림"): every year keeps its label — when they do not fit, the labels get smaller instead of hidden
  if (!O.length) return; O.forEach(o => { const b = o.el.querySelector('b'); b.style.fontSize = ''; b.style.visibility = '' });
  const fs0 = parseFloat(getComputedStyle(O[0].el.querySelector('b')).fontSize) || 12, fs = Math.max(7, Math.min(fs0, H / O.length / 1.2)), gapPx = fs * 1.2;
  if (fs < fs0) O.forEach(o => { o.el.querySelector('b').style.fontSize = fs + 'px' });
  O.forEach(o => { o.show = true }); let last = -Infinity; O.forEach(o => { o.ly = Math.max(o.y, last + gapPx); last = o.ly });
  let next = H - fs * .5; for (let i = O.length - 1; i >= 0; i--) { O[i].ly = Math.min(O[i].ly, next); next = O[i].ly - gapPx }
  // v2.13.4 (사용자 261218 "1500이랑 2009가 같은 높이로 보임 · 대각선으로 선을 끌고 오기"): a leader runs from each tick's end to its pushed label
  O.forEach(o => { const b = o.el.querySelector('b'); o.el.style.top = o.y + 'px'; b.style.transform = `translateY(${(o.ly - o.y).toFixed(1)}px)`; b.style.visibility = o.show ? '' : 'hidden';
    let ld = o.el.querySelector('.ld'); if (!ld) { ld = document.createElement('s'); ld.className = 'ld'; o.el.prepend(ld) }
    const x0 = o.el.offsetWidth + 2, x1 = b.offsetLeft - 1, dy = o.ly - o.y, len = Math.hypot(x1 - x0, dy);
    ld.style.cssText = o.show && len > 2 ? `left:${x0}px;width:${len.toFixed(1)}px;transform:rotate(${Math.atan2(dy, x1 - x0).toFixed(4)}rad)` : 'display:none' });
}
// v2.10.0: the labels are a plain list (no core beside them to point at); only ④'s year labels still need pushing apart
const stLay = () => { if (SG && CHS[CH][0] === 'r') tlLay() };

function paint() {
  if (!T) return; const tt = document.getElementById('tlTip'); if (tt) tt.classList.remove('on'); const g = SG, d = g && STORY[g.key];
  T.gn.textContent = g ? g.ko : '보석을 누르면 ① ~ ④'; T.box.classList.toggle('off', !g);
  T.tabs.forEach((b, i) => { b.disabled = !g; b.setAttribute('aria-selected', !!g && i === CH) }); T.pv.disabled = T.nx.disabled = !g;
  if (!g) { T.coreKey = null; return }
  const c = CHS[CH][0], q = d ? d[c] : null;
  T.box.dataset.ch = c;
  // v2.11.2 (사용자 261218 "'3 땅'은 문법에도 안 맞음"): the kicker names what the chapter is about, not a bare number + noun
  T.sk.innerHTML = `<b>${esc(g.ko)}</b> · ${'①②③④'[CH]} ${CHK[CH]}`;
  T.sh.innerHTML = !d ? '<b>-</b>' : c === 'n' ? headN(d, g) : c === 'c' ? headC(d) : c === 'l' ? headL(d) : headR(d);
  // the core is built once per gem (so the sections fade between chapters); the labels change with the chapter
  let fresh = false;
  if (T.coreKey !== g.key) { T.sb.innerHTML = d ? coreSvg(d, g) : ''; T.sv.innerHTML = d ? '<div class="lbs"></div>' : ''; T.coreKey = g.key; fresh = true }
  const cl = T.sv.querySelector('.lbs');
  if (cl) cl.innerHTML = c === 'n' ? labN(d, g) : c === 'c' ? labC(d, g) : c === 'l' ? labL(d, g) : labR(d, g);
  T.sb.querySelectorAll('.hits [data-go]').forEach(b => b.setAttribute('aria-current', +b.dataset.go === CH));
  T.sl.textContent = q && q.t ? q.t : '-';
  T.ss.innerHTML = q && q.t ? `${esc(q.s)} · <span title="신뢰도 ${CFW[q.c][1]}">${CFW[q.c][0]} ${CFW[q.c][1]}</span>` : '';
  stLay();
  remeasure();
  stFade([T.sk, T.sh, T.sl, T.ss, ...(fresh ? [T.sb.querySelector('.cw'), T.sb.querySelector('.cap')] : []), ...(cl ? cl.children : [])]);
}
// the contents changed height (new chapter, new colour dictionary): fit again
function remeasure() { if (stGeo) { stGeo.L.h = T.iL.offsetHeight; stGeo.R.h = T.iR.offsetHeight; stGeo.B.y1 = stGeo.B.y0 + T.B.offsetHeight; stFitKey = ''; storyFit() } }
