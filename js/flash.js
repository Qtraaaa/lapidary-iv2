// Idle flash: every face of the geologic units a gem's records touch blinks cell by cell, sweeping with the globe's spin
// The face list and colours are made once per gem; on each view change only visibility is redone,
// and a cell's outline is built when it actually lights up.
import { FLASH, TR } from './config.js';
import { MAP } from './data.js';
import { S, ctx, reduce } from './state.js';
import { GL, GS, rot, faceVisible, project, faceLen, ease } from './projection.js';

// once per gem: land faces of the touched units (in face order), its sea faces, response colours mixed toward white
function flashSet(g) {
  if (g.fl) return g.fl;
  const land = []; MAP.fu.forEach((u, i) => { if (g.U.has(u)) land.push(i) });
  const keep = +(1 - FLASH.WHITE).toFixed(6); // 0.45, written so it rounds exactly like the literal
  const rgb = g.cells.map(c => { const h = c.c; return [1, 3, 5].map(j => Math.round(parseInt(h.substr(j, 2), 16) * keep + 243 * FLASH.WHITE)).join(',') });
  return g.fl = { land: Int32Array.from(land), sea: Int32Array.from(g.S), rgb, cs: rgb.map(s => `rgb(${s})`) };
}
const visible = (G, list) => { const o = []; for (const i of list) if (faceVisible(G, i)) o.push(i); return o };

// cells = faces on the near side now (sea faces only if no land face is); the seeded delay/colour run follows that order
export function startFlash(g, t0, out) {
  const F = flashSet(g); rot();
  let kind = 0, ids = visible(GL, F.land); if (!ids.length) { kind = 1; ids = visible(GS, F.sea) }
  const n = ids.length, G = kind ? GS : GL, ph = new Float32Array(n), d = new Float32Array(n), ci = new Uint16Array(n), nc = F.rgb.length;
  let sd = 11;
  for (let j = 0; j < n; j++) {
    ph[j] = G.PH[ids[j]]; // face longitude as a 0..1 turn, for the eastward sweep
    sd = (sd * 16807) % 2147483647; d[j] = (sd / 2147483647) * FLASH.JITTER; sd = (sd * 16807) % 2147483647; ci[j] = sd % nc;
  }
  // v2.6.2: cells grouped by colour (faces do not overlap, so the order among them does not show): one fillStyle per colour, alpha per cell
  const at = new Int32Array(nc + 1); for (let j = 0; j < n; j++) at[ci[j] + 1]++; for (let c = 0; c < nc; c++) at[c + 1] += at[c];
  const ord = new Int32Array(n), fill = at.slice(0, nc); for (let j = 0; j < n; j++) ord[fill[ci[j]]++] = j;
  // each cell's screen outline is projected the first time it lights in this view, into one shared buffer
  const off = new Int32Array(n + 1); for (let j = 0; j < n; j++) off[j + 1] = off[j] + faceLen(kind, ids[j]);
  if (XY.length < off[n]) XY = new Float32Array(Math.ceil(off[n] * 1.25));
  S.flash = { g, t0: t0 || performance.now(), out, kind, ids, ph, d, cs: F.cs, at, ord, off, st: new Int8Array(n) };
}
let XY = new Float32Array(1 << 18);
// v2.6.2: lit cells of one colour are filled together, one path per step of the fade (LV steps; one step = 650/LV ms, alpha 0.38/LV)
// instead of one fill per cell: garnet lights about 14,000 cells at a time, which made every frame (and every drag step) slow
const LV = 20, B = Array.from({ length: LV + 1 }, () => []);

export function drawFlash(now) {
  const f = S.flash; if (!f || !f.ids.length || reduce) return;
  let fo = 1; if (f.out) { const u = (now - f.out) / TR.FLASH_OUT; if (u >= 1) { S.flash = null; return } fo = 1 - ease(u) } // v2.6.2: fades out when its gem is turned off
  const { PER, HOLD, FADE, ALPHA, RAMP } = FLASH, W = HOLD + FADE, t = ((now - f.t0) % PER) / PER, ramp = fo * ease(Math.min(1, (now - f.t0) / RAMP)); // eases in after landing
  const { off, st } = f;
  for (let c = 0; c + 1 < f.at.length; c++) {
    let any = false;
    for (let q = f.at[c]; q < f.at[c + 1]; q++) {
      const j = f.ord[q], a = (((t - f.ph[j] - f.d[j] / PER) % 1 + 1) % 1) * PER; if (a >= W) continue;
      if (!st[j]) st[j] = project(f.kind, f.ids[j], XY, off[j]) < 0 ? -1 : 1; // the view may have turned a moment before this list is redone
      if (st[j] < 0) continue;
      B[a < HOLD ? 0 : 1 + Math.min(LV - 1, ((a - HOLD) / FADE * LV) | 0)].push(j); any = true;
    }
    if (!any) continue;
    ctx.fillStyle = f.cs[c];
    for (let lv = 0; lv <= LV; lv++) {
      const b = B[lv]; if (!b.length) continue; ctx.beginPath();
      for (const j of b) { const o = off[j], e = off[j + 1]; ctx.moveTo(XY[o], XY[o + 1]); for (let k = o + 2; k < e; k += 2) ctx.lineTo(XY[k], XY[k + 1]); ctx.closePath() }
      ctx.globalAlpha = ramp * ALPHA * (lv ? 1 - (lv - 0.5) / LV : 1); ctx.fill(); b.length = 0;
    }
  }
  ctx.globalAlpha = 1;
}
