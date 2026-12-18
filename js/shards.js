// Shards: each gem cell flies to a map face holding a record and becomes that face's shape
// Landed shards live on their own offscreen layer, redrawn only when the view changes or a gem leaves;
// a gem that lands on top of the others is simply drawn over the layer. Each frame draws only the flying ones.
import { N, NL, DUR, SEAM } from './config.js';
import { MAP, GEMS, RANK } from './data.js';
import { V, L, S, ctx } from './state.js';
import { pts, flatPts, shade, resample, grow, cen, ease, trace, seamPath } from './projection.js';
import { startFlash } from './flash.js';

export const hasShards = g => g.F.length > 0 || g.S.length > 0;

// far side: aim at the globe's rim in the face's direction (the shard fades on the way)
export function target(kind, fi) {
  let raw = pts(kind, fi), vis = !!raw;
  if (!raw) {
    raw = flatPts(kind, fi);
    const cc = cen(raw), a = Math.atan2(cc[1] - (L.my + MAP.h * L.ms / 2), cc[0] - (L.mx + MAP.w * L.ms / 2));
    raw = raw.map(q => [L.gx + Math.cos(a) * L.gR + (q[0] - cc[0]) * .3, L.gy + Math.sin(a) * L.gR + (q[1] - cc[1]) * .3]);
  }
  return { raw, vis };
}
// flight targets for the current view (out or back)
export function aim(g) {
  for (const s of g.sh) { const { raw, vis } = target(s.kind, s.fi); s.vis = vis; s.tgt = grow(resample(raw, N)); s.tc = cen(s.tgt) }
}
// live update while dragging / zooming / spreading shells
export function reproj() {
  for (const g of GEMS) if (g.st === 'fly' || g.st === 'back') aim(g);
  layerDirty = true;
  if (S.flash) startFlash(S.flash.g, S.flash.t0, S.flash.out);
}

// source = a gem cell (unit space, follows the gem on its orbit), target = a face holding a record (sea faces for coral and pearl)
// built when the gem is turned on
export function prep(g) {
  const isSea = !g.F.length && g.S.length, kind = isSea ? 1 : 0, F = (isSea ? g.S : g.F).slice().sort((a, b) => a - b); g.sh = [];
  if (!F.length) return; const C = g.cu, n = Math.max(C.length, F.length);
  for (let k = 0; k < n; k++) {
    const c = C[k % C.length], fi = F[(k * 7919) % F.length], rad = Math.hypot(c.sc[0], c.sc[1]);
    g.sh.push({ ly: kind ? NL - 1 : RANK[MAP.ff[fi]], kind, fi, c: c.c, ci: k % C.length, u: c.s, uc: c.sc, delay: (1 - rad) * 450 + ((k * 37) % 97) / 97 * 500 + (k / n) * 300, rot: (((k * 53) % 100) / 100 - .5) * 3 });
  }
  aim(g);
}

// v2.7.0 ② 색: for a moment the shards wear an old colour dictionary's colours for the gem's name (S.pal = { g, a, b, k }:
// a → b blended by k, each a list of [r, g, b] or null = the gem's own survey colours). Shard of cell i takes colour i mod list length
const hexRGB = h => [1, 3, 5].map(j => parseInt(h.substr(j, 2), 16));
function palOf(g) {
  const p = S.pal; if (!p || p.g !== g) return null;
  if (p.memo && p.memo.k === p.k && p.memo.a === p.a && p.memo.b === p.b) return p.memo.cs;
  const own = g.crgb || (g.crgb = g.cu.map(q => hexRGB(q.c))), cs = new Array(own.length);
  for (let i = 0; i < own.length; i++) {
    const A = p.a ? p.a[i % p.a.length] : own[i], B = p.b ? p.b[i % p.b.length] : own[i];
    cs[i] = `rgb(${A.map((v, m) => Math.round(v + (B[m] - v) * p.k)).join(',')})`;
  }
  p.memo = { k: p.k, a: p.a, b: p.b, cs }; return cs;
}

// ---- landed layer
export let layer = null;
let layerDirty = true, layerUsed = false;
export function makeLayer(w, h) { layer = document.createElement('canvas'); layer.width = w; layer.height = h; layerDirty = true }
export const markLayer = () => { layerDirty = true };
// one gem's landed shards in their order; inner shells get a dark cover
function paintGem(c, g) {
  const deep = V.e > 0, P = palOf(g);
  let col = ''; // v2.6.2: outline traced straight into the path (no arrays) with the seam as part of the fill (no stroke); colour set only when it changes
  for (const s of g.sh) {
    c.beginPath(); if (!trace(c, s.kind, s.fi, true, true)) continue;
    const sc = P ? P[s.ci] : s.c; if (sc !== col) c.fillStyle = col = sc; c.fill();
    if (deep) { const k = Math.max(0, Math.min(0.85, 1 - shade(s.ly).f)); if (k > 0.01) { c.fillStyle = `rgba(14,14,15,${k.toFixed(3)})`; col = ''; c.fill() } }
  }
  layerUsed = true;
}
function layerCtx(clear) {
  const c = layer.getContext('2d'); c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); if (clear) c.clearRect(0, 0, L.W, L.H); c.lineWidth = SEAM; c.lineJoin = 'round'; return c;
}
// a gem just landed: on top of every landed gem -> paint it over the layer, otherwise redraw the layer in order
export function landed(g) {
  const i = S.order.indexOf(g);
  if (!layerDirty && S.order.slice(i + 1).every(x => x.st !== 'landed')) paintGem(layerCtx(false), g); else layerDirty = true;
}
// the landed shards, in the order the gems were lit (later on top)
export function drawLanded() {
  if (layerDirty) {
    layerDirty = false; layerUsed = false; const c = layerCtx(true);
    for (const g of S.order) if (g.st === 'landed') paintGem(c, g);
  }
  if (layerUsed) ctx.drawImage(layer, 0, 0, L.W, L.H);
}

// flying shards (out to the map or back to the gem); returns true while any is still moving
// v2.6.2: the seam that grows in with the flight is part of the fill (pushed out by SEAM/2 × t) instead of a stroke, colour and alpha set only when they change
const FB = new Float64Array(2 * N);
export function drawFlying(now) {
  let busy = false, col = '', ga = 1;
  for (const g of GEMS) {
    if (g.st !== 'fly' && g.st !== 'back') continue; const el = now - g.t0, P = palOf(g); let any = false;
    for (const s of g.sh) {
      let u = Math.min(1, Math.max(0, (el - s.delay) / DUR)); if (g.st === 'back') u = 1 - u;
      if (g.st === 'fly' ? u < 1 : u > 0) any = true; const t = ease(u), sx = g.cx + s.uc[0] * g.r, sy = g.cy + s.uc[1] * g.r;
      const cx = sx + (s.tc[0] - sx) * t, cy = sy + (s.tc[1] - sy) * t - Math.sin(Math.PI * t) * Math.min(120, L.H * .12);
      const a = s.rot * Math.sin(Math.PI * t), ca = Math.cos(a), sa = Math.sin(a);
      for (let i = 0; i < N; i++) {
        const q = s.u[i], r = s.tgt[i]; const rx = (q[0] - s.uc[0]) * g.r * (1 - t) + (r[0] - s.tc[0]) * t, ry = (q[1] - s.uc[1]) * g.r * (1 - t) + (r[1] - s.tc[1]) * t;
        FB[2 * i] = cx + rx * ca - ry * sa; FB[2 * i + 1] = cy + rx * sa + ry * ca;
      }
      const al = s.vis ? 1 : Math.max(0, 1 - t * 1.1); if (al <= 0) continue;
      ctx.beginPath(); if (t > 0.01) seamPath(ctx, FB, 2 * N, SEAM / 2 * t); else { ctx.moveTo(FB[0], FB[1]); for (let k = 2; k < 2 * N; k += 2) ctx.lineTo(FB[k], FB[k + 1]); ctx.closePath() } // seam grows in with the flight, so landing does not jump
      const sc = P ? P[s.ci] : s.c; if (al !== ga) ctx.globalAlpha = ga = al; if (sc !== col) ctx.fillStyle = col = sc; ctx.fill();
    }
    if (ga !== 1) { ctx.globalAlpha = ga = 1 }
    if (!any && el > 0) {
      if (g.st === 'fly') { g.st = 'landed'; landed(g); startFlash(g) }
      else { g.st = 'gem'; S.order = S.order.filter(x => x !== g) }
    } else busy = true;
  }
  return busy;
}
