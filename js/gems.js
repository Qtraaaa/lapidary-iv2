// Gems: Voronoi-cell discs orbiting the globe as 2D satellites; sprites, hover glow, names
import { N, RING, PRIMARY, PH0, BAND, HS, HOVER_TAU, GLOW, GZ0, GZ1, MINOR_R, MINOR_A, PICK_DIM, TR, TALE } from './config.js?v=2128';
import { MAP, GEMS } from './data.js?v=2128';
import { V, L, S, ctx, reduce } from './state.js?v=2128';
import { resample, cen, ease } from './projection.js?v=2128';

export function initGems() {
  GEMS.forEach(g => { g.st = 'gem'; g.t0 = 0; g.sh = []; g.F = Object.keys(g.facets).map(Number); g.S = Object.keys(g.sea || {}).map(Number); g.U = new Set(g.F.map(i => MAP.fu[i])) });
  // cells in unit space (radius 1), resampled once
  GEMS.forEach(g => { g.cu = g.cells.map(c => { const p = []; for (let j = 0; j < c.p.length; j += 2)p.push([c.p[j], c.p[j + 1]]); const s = resample(p, N); return { c: c.c, s, sc: cen(s) } }) });
  // v2.10.0: inner ring = one birthstone a month (PRIMARY), in month order; the rest by record coordinates (RING min), most records first
  GEMS.forEach(g => { g.ring = PRIMARY[g.key] ? 0 : RING.findIndex(r => g.recs >= r.min) });
  RING.forEach((r, ri) => { const m = GEMS.filter(g => g.ring === ri).sort((a, b) => ri ? b.recs - a.recs : PRIMARY[a.key] - PRIMARY[b.key]); m.forEach((g, j) => { g.slot = j / m.length }) });
  // mean response colour (card dots and bars)
  GEMS.forEach(g => {
    let r = 0, gg = 0, b = 0; for (const c of g.cells) { r += parseInt(c.c.substr(1, 2), 16); gg += parseInt(c.c.substr(3, 2), 16); b += parseInt(c.c.substr(5, 2), 16) }
    const n = g.cells.length; g.rep = `rgb(${r / n | 0},${gg / n | 0},${b / n | 0})`;
  });
}
// in the picked month (13 = the non-birthstones)
export const inPick = g => S.month === 13 ? !g.bm : g.bm === S.month;

// orbit: counterclockwise, inner rings faster; hover progress eased per gem
const PH = PH0.slice(); let lastT = 0;
// v2.8.0 (가안): while a story is open every gem leaves the orbit for one of two still arcs above and below the globe (outer ring radius at 100%),
// so the sides of the globe are free for the story stage. Slots are handed out in the order of the gems' angles now, turned to the shortest total move
let arcOf = null;
function arcSlots() {
  const n = GEMS.length, top = Math.ceil(n / 2), bot = n - top, sp = TALE.ARC * Math.PI / 180, norm = a => Math.atan2(Math.sin(a), Math.cos(a)), sl = [];
  for (let i = 0; i < top; i++) sl.push(-Math.PI / 2 - sp + 2 * sp * (top > 1 ? i / (top - 1) : 0.5));
  for (let i = 0; i < bot; i++) sl.push(Math.PI / 2 + sp - 2 * sp * (bot > 1 ? i / (bot - 1) : 0.5));
  sl.sort((a, b) => norm(a) - norm(b)); const sn = sl.map(norm);
  const gs = GEMS.map(g => ({ g, a: Math.atan2(g.cy - L.gy, g.cx - L.gx) })).sort((a, b) => a.a - b.a);
  let best = Infinity, bk = 0;
  for (let k = 0; k < n; k++) { let t = 0; for (let i = 0; i < n; i++) t += Math.abs(norm(gs[i].a - sn[(i + k) % n])); if (t < best) { best = t; bk = k } }
  arcOf = new Map(gs.map((o, i) => [o.g, sn[(i + bk) % n]]));
}
export function place(now) {
  const dt = lastT ? Math.min(60, now - lastT) : 0; lastT = now;
  // v2.11.4 (가상 사용자 테스트 261218 "보석이 계속 움직여 누르기 어려움"): the orbits hold still while the pointer is on a gem
  if (!reduce && !S.hover) RING.forEach((r, i) => { PH[i] -= dt / r.per });
  // v2.8.0: story stage — ease toward the arcs (or back to the orbit)
  const tt = S.taleOn ? 1 : 0; if (tt && !arcOf && GEMS[0].cx !== undefined) arcSlots();
  S.tale = reduce ? tt : S.tale + (tt - S.tale) * (1 - Math.exp(-dt / TALE.TAU)); if (!tt && S.tale < 0.002) { S.tale = 0; arcOf = null }
  const k = 1 - Math.exp(-dt / HOVER_TAU); GEMS.forEach(g => { g.hv = (g.hv || 0) + (((g === S.hover) ? 1 : 0) - (g.hv || 0)) * (reduce ? 1 : k) });
  // v2.6.2: brightness (fa) and the kept name (lk) ease toward their targets instead of switching when a month is picked or a gem is lit
  const kd = 1 - Math.exp(-dt / TR.DIM_TAU);
  GEMS.forEach(g => {
    const pk = S.month ? inPick(g) : false, on = g.st !== 'gem', tf = (on ? 1 : S.month ? (pk ? 1 : PICK_DIM) : (g.bm ? 1 : MINOR_A)) * (on ? 1 : 1 - TALE.DIM * S.tale), tl = on || pk ? 1 : 0;
    if (g.fa === undefined || reduce) { g.fa = tf; g.lk = tl } else { g.fa += (tf - g.fa) * kd; g.lk += (tl - g.lk) * kd }
  });
  const te = ease(S.tale), Ra = L.R0 * RING[2].k;
  GEMS.forEach(g => {
    const a = (PH[g.ring] + g.slot) * 2 * Math.PI, R = L.gR * RING[g.ring].k; g.cx = L.gx + Math.cos(a) * R; g.cy = L.gy + Math.sin(a) * R; g.z = g.bm ? 2 : 1; g.r = L.gr * (g.bm ? 1 : MINOR_R);
    if (te > 0 && arcOf) { const b = arcOf.get(g); g.cx += (L.gx + Math.cos(b) * Ra - g.cx) * te; g.cy += (L.gy + Math.sin(b) * Ra - g.cy) * te; g.r += (L.gr0 * (g.bm ? 1 : MINOR_R) * (1 - TALE.SHRINK) - g.r) * te } // arcs: unzoomed radius and size
  });
}
// gems fade out once zoomed past GZ0 and are gone (and not clickable) by GZ1
export const gemVis = () => Math.max(0, Math.min(1, (GZ1 - V.z) / (GZ1 - GZ0)));
export const hitGem = (x, y) => gemVis() < 0.25 ? undefined : GEMS.filter(g => Math.hypot(x - g.cx, y - g.cy) < g.r * 1.15).sort((a, b) => b.z - a.z)[0];

// sprites follow the zoom, capped in size; rebuilt only when their pixel size changes and the gems are visible
let sprPx = 0;
export function makeSprites() {
  const dpr = L.dpr, rmax = Math.min(L.gr * 1.08, 140), px = Math.ceil(2 * rmax * dpr) + 2;
  if (px === sprPx || gemVis() === 0) return; sprPx = px;
  GEMS.forEach(g => {
    const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), k = (px - 2) / 2; x.translate(px / 2, px / 2);
    for (const q of g.cu) { x.beginPath(); x.moveTo(q.s[0][0] * k, q.s[0][1] * k); for (let j = 1; j < N; j++)x.lineTo(q.s[j][0] * k, q.s[j][1] * k); x.closePath(); x.fillStyle = q.c; x.fill() } g.spr = c;
  });
}
// glow = the cells enlarged and each blurred (costly), so it is made once per gem, small, and scaled up when drawn
// (a blur has no fine detail to lose); built in idle time after start, or at first hover if that comes sooner
const GLOW_GM = 9;
function glowOf(g) {
  if (g.glow) return g.glow;
  const gm = GLOW_GM, gp = Math.ceil(2 * gm * GLOW) + 2, kk = gm * 1.35;
  const gc = document.createElement('canvas'); gc.width = gc.height = gp; const y = gc.getContext('2d'); y.translate(gp / 2, gp / 2);
  y.filter = `blur(${gm * 0.45}px)`; for (const q of g.cu) { y.beginPath(); y.moveTo(q.s[0][0] * kk, q.s[0][1] * kk); for (let j = 1; j < N; j++)y.lineTo(q.s[j][0] * kk, q.s[j][1] * kk); y.closePath(); y.fillStyle = q.c; y.fill() }
  return g.glow = gc;
}
export function prebuildGlows() {
  const idle = window.requestIdleCallback || (f => setTimeout(f, 60)); let i = 0;
  const next = () => { if (i < GEMS.length) { glowOf(GEMS[i++]); idle(next) } }; idle(next);
}

// one gem: sprite (or a dark socket when lit), overlay glow while hovered, name after the scale-up
export function drawGem(g, GA) {
  const h = g.hv || 0, sc = 1 + (HS - 1) * ease(Math.min(1, h)), r = g.r * sc;
  // v2.6.0: non-birthstones dimmer, and a picked month fades every other gem; hover or a lit gem brings it back (v2.6.2: eased, see place)
  GA *= g.fa + (1 - g.fa) * ease(Math.min(1, h * 2)); ctx.globalAlpha = GA; // set per gem: a lit gem's name resets alpha to 1, which used to leave every later gem unfaded while zoomed (v2.3.1–v2.3.2)
  if (g.st === 'gem' || !(g.F.length || g.S.length)) {
    if (h > 0.01) {
      const gr = g.r * 1.08 * GLOW * (0.85 + 0.25 * ease(h)); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = GA * 0.9 * ease(h);
      ctx.drawImage(glowOf(g), g.cx - gr, g.cy - gr, 2 * gr, 2 * gr); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = GA;
    }
    const rr = r * 1.08; ctx.drawImage(g.spr, g.cx - rr, g.cy - rr, 2 * rr, 2 * rr);
  } else { ctx.beginPath(); ctx.arc(g.cx, g.cy, r, 0, Math.PI * 2); ctx.fillStyle = '#1b1b1e'; ctx.fill() }
  // v2.10.7 (사용자 261218 "몇월 탄생석인지 궤도 위에서도"): the inner ring's birthstones carry their month above the disc from the start; gone on the story arcs
  const mo = PRIMARY[g.key]; if (mo && S.tale < 0.98) {
    ctx.globalAlpha = GA * 0.9 * (1 - S.tale); ctx.fillStyle = "#e6e3dc"; ctx.font = `600 ${L.lab}px "Noto Sans KR",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(`${mo}월`, g.cx, g.cy - r - 3); ctx.globalAlpha = GA;
  }
  const on = g.st !== 'gem', la = Math.max(0, Math.min(1, (h - 0.55) / 0.45)), al = Math.max(0.85 * g.lk, la); // lit sockets and the picked month keep their name
  if (al < 0.01) return; ctx.globalAlpha = GA * al; ctx.fillStyle = on ? '#f3f2ee' : '#d9d7d2'; ctx.font = `${g.lk > 0.5 ? 700 : 500} ${L.lab}px "Noto Sans KR",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillText(g.ko, g.cx, g.cy + r + 4 + (1 - la) * 3 * (on ? 0 : 1)); ctx.globalAlpha = 1;
}

// rings as three faint grey layers round the globe, stronger inside; edges halfway between rings (v2.10.0: inner = one birthstone a month)
const EDGE = [1, ...RING.slice(1).map((r, i) => (RING[i].k + r.k) / 2), RING[2].k + (RING[2].k - RING[1].k) / 2];
export function drawRings(GA) {
  ctx.globalAlpha = GA;
  RING.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(L.gx, L.gy, L.gR * EDGE[i + 1], 0, Math.PI * 2); ctx.arc(L.gx, L.gy, L.gR * EDGE[i], 0, Math.PI * 2, true);
    ctx.fillStyle = `rgba(${BAND.RGB},${BAND.ALPHA[i]})`; ctx.fill();
  });
  ctx.globalAlpha = 1;
}
