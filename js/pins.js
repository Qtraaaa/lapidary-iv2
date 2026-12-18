// Site pins (v2.4.0): once zoomed in past the gems, the main sites of each lit gem sit on the globe as pins (lit gems only since v2.4.1)
// dot = mine-level coordinate, wide faint disc = town / field / region (approximate; no km radius in the data, so none drawn)
// every pin has a leader line out to a label (site + gem) in a column just outside the globe, left or right by side
import { PIN } from './config.js';
import { GEMS, SITES } from './data.js';
import { V, L, S, ctx } from './state.js';
import { rot } from './projection.js';

// v2.8.0: in story ④ the pins show at any zoom (the stage keeps the globe near 100%)
export const pinVis = () => S.pinGrp ? 1 : Math.max(0, Math.min(1, (V.z - PIN.Z0) / (PIN.Z1 - PIN.Z0)));

let pinList = null; const pinTW = new Map();
function pinPrep() {
  const byKey = new Map(GEMS.map(g => [g.key, g]));
  pinList = SITES.filter(s => byKey.has(s.g)).map(s => {
    const la = s.lat * Math.PI / 180, lo = s.lng * Math.PI / 180, c = Math.cos(la);
    return { x: c * Math.sin(lo), y: Math.sin(la), z: c * Math.cos(lo), g: byKey.get(s.g), lab: s.lab, mine: s.p === 'mine', old: s.s === 'historic' };
  });
}
// second word of a label: the gem's name, or in ④ 기록 whether the site is an old one (sites.json s = historic)
const pinTag = p => S.pinGrp ? (p.old ? '옛 산지' : '') : p.g.ko;
const pinFont = w => `${w} ${PIN.FONT}px "Noto Sans KR",sans-serif`;
function pinWidth(t, w) { const k = w + t; if (!pinTW.has(k)) { ctx.font = pinFont(w); pinTW.set(k, ctx.measureText(t).width) } return pinTW.get(k) }

// free vertical band for each label column: below the top corner HUD and above the bottom one (they only matter while they overlap the canvas)
function pinBand(top, bottom) {
  const c = document.getElementById('stage').getBoundingClientRect(), t = document.querySelector(top).getBoundingClientRect(), b = document.querySelector(bottom).getBoundingClientRect();
  const lo = t.bottom > c.top && t.top < c.bottom ? t.bottom - c.top + 12 : 10, hi = b.top < c.bottom && b.bottom > c.top ? b.top - c.top - 12 : L.H - 10;
  return [lo, hi];
}

export function drawPins(PA) {
  if (!pinList) pinPrep(); if (!pinList.length) return;
  const r = rot(), R = L.gR, vis = [];
  for (const p of pinList) {
    if (p.g.st !== 'fly' && p.g.st !== 'landed') continue; // only gems the viewer has turned on
    const d = r.fx * p.x + r.fy * p.y + r.fz * p.z; if (d <= 0.03) continue;
    const sx = L.gx + R * (r.rx * p.x + r.rz * p.z), sy = L.gy - R * (r.ux * p.x + r.uy * p.y + r.uz * p.z);
    if (sx < -8 || sx > L.W + 8 || sy < -8 || sy > L.H + 8) continue;
    // v2.7.0 ④ 기록: old sites first, then today's — the other group steps back (S.pinGrp = 'old' | 'now', eased by S.pinK)
    const off = S.pinGrp ? ((S.pinGrp === 'old') !== p.old ? 1 : 0) : 0, gk = 1 - 0.72 * off * (S.pinK == null ? 1 : S.pinK);
    vis.push({ p, sx, sy, d, a: PA * gk * Math.min(1, d / 0.18) }); // pins ease out toward the rim
  }
  // v2.8.0 story ④: no label columns (they would run under the stage); the site names are listed on the stage, the leading group's pins pulse
  if (S.pinGrp || (S.taleOn && S.stageVis)) { pinDots(vis); return } // v2.8.2: nor while the stage text sits beside the globe
  // labels: split by side, keep as many as fit the column (those facing the viewer most first), then spread them apart vertically
  const labs = [];
  for (const side of [-1, 1]) {
    const [lo, hi] = side < 0 ? pinBand('.hud.tl', '.hud.bl') : pinBand('.hud.tr', '.hud.br'); if (hi - lo < PIN.LH) continue;
    const cap = Math.floor((hi - lo) / PIN.LH) + 1;
    const col = vis.filter(v => (v.sx < L.gx) === (side < 0)).sort((a, b) => b.d - a.d).slice(0, cap).sort((a, b) => a.sy - b.sy);
    let y = -Infinity; for (const v of col) { v.ly = Math.max(Math.min(Math.max(v.sy, lo), hi), y + PIN.LH); y = v.ly }
    y = Infinity; for (let i = col.length - 1; i >= 0; i--) { const v = col[i]; v.ly = Math.min(v.ly, y - PIN.LH, hi); y = v.ly }
    for (const v of col) {
      const w1 = pinWidth(v.p.lab, 500), w2 = pinWidth(pinTag(v.p), 400), w = w1 + 6 + w2;
      // column edge just outside the globe, pulled in to stay on screen
      let x0 = side > 0 ? Math.min(L.gx + R + PIN.GAP, L.W - 12 - w) : Math.max(L.gx - R - PIN.GAP - w, 12);
      if (side > 0 ? v.sx > x0 - 6 : v.sx < x0 + w + 6) continue; // pin sits beyond the column (globe wider than the screen): no label
      labs.push({ v, x0, w, w1, side });
    }
  }
  ctx.lineWidth = 0.8; ctx.strokeStyle = PIN.LINE;
  for (const l of labs) { // leader: pin -> label edge -> underline below the text
    const ex = l.side > 0 ? l.x0 - 4 : l.x0 + l.w + 4, fx = l.side > 0 ? l.x0 + l.w : l.x0;
    ctx.globalAlpha = l.v.a; ctx.beginPath(); ctx.moveTo(l.v.sx, l.v.sy); ctx.lineTo(ex, l.v.ly); ctx.lineTo(fx, l.v.ly); ctx.stroke();
  }
  pinDots(vis);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const l of labs) {
    ctx.globalAlpha = l.v.a; const ty = l.v.ly - 3;
    ctx.font = pinFont(500); ctx.fillStyle = PIN.INK; ctx.fillText(l.v.p.lab, l.x0, ty);
    ctx.font = pinFont(400); ctx.fillStyle = PIN.MUTE; ctx.fillText(pinTag(l.v.p), l.x0 + l.w1 + 6, ty);
  }
  ctx.globalAlpha = 1;
}
// dot = mine-level coordinate, wide faint disc = town / field / region; in story ④ the leading group pulses
function pinDots(vis) {
  const now = performance.now(), ph = (now % 1800) / 1800;
  for (const v of vis) {
    if (S.pinGrp && (S.pinGrp === 'old') === v.p.old) { ctx.globalAlpha = v.a * (1 - ph) * 0.7; ctx.strokeStyle = PIN.INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(v.sx, v.sy, 5 + 14 * ph, 0, Math.PI * 2); ctx.stroke() }
    ctx.globalAlpha = v.a; ctx.fillStyle = v.p.g.rep;
    if (v.p.mine) { ctx.beginPath(); ctx.arc(v.sx, v.sy, 4.4, 0, Math.PI * 2); ctx.fillStyle = '#0e0e0f'; ctx.fill(); ctx.beginPath(); ctx.arc(v.sx, v.sy, 3.2, 0, Math.PI * 2); ctx.fillStyle = v.p.g.rep; ctx.fill() }
    else { ctx.globalAlpha = v.a * 0.32; ctx.beginPath(); ctx.arc(v.sx, v.sy, 8, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = v.a; ctx.beginPath(); ctx.arc(v.sx, v.sy, 2, 0, Math.PI * 2); ctx.fill() }
  }
  ctx.globalAlpha = 1;
}
