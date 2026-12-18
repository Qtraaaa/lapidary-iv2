// Base layer (offscreen): globe disc, sea and land faces; with spread shells, each shell shaded
// Faces sharing one grey are drawn as one path (one fill + one seam stroke per grey), far-side faces are skipped by their centre first
import { NL, SEAM } from './config.js';
import { MAP, greyV, seaV, LAYER } from './data.js';
import { V, L } from './state.js';
import { GL, GS, rot, faceSide, lay, shade, POS, seamPath } from './projection.js';
import { glBase, glRender } from './baseGL.js';

export let base = null;
// v2.6.3: the faces are drawn by WebGL2 when the browser has it (baseGL.js); this Canvas 2D drawing stays as the fallback
let onGL = false;
const make2D = (w, h) => { onGL = false; base = document.createElement('canvas'); base.width = w; base.height = h };
export function makeBase(w, h) { const g = glBase(w, h); if (g) { onGL = true; base = g } else make2D(w, h) }
const dim = (v, f, b) => `rgb(${Math.round(v * f)},${Math.round(v * f)},${Math.round(v * f * b)})`;

// faces grouped by grey value (fixed per face): all land, land per shell, sea
let GRP = null;
function groups(idx, val) {
  const m = new Map(); for (const i of idx) { const v = val[i]; if (!m.has(v)) m.set(v, []); m.get(v).push(i) }
  return [...m].sort((a, b) => a[0] - b[0]).map(([v, a]) => ({ v, idx: Int32Array.from(a) }));
}
function makeGroups() {
  GRP = { land: groups(MAP.f.keys(), greyV), sea: groups(MAP.sea.keys(), seaV), shell: LAYER.map(ids => groups(ids, greyV)) };
}

// add one face to the current path if all of it faces the viewer (and, when zoomed in, part of it is on screen)
// v2.6.2: the seam is no longer a stroke. Each face is filled pushed out by half the seam width (SEAM / 2) along its edges,
// which covers the same pixels as the old same-colour 0.6px stroke but costs only a fill: stroking ~37,000 faces per frame
// was the slowest part of turning the globe. Corners are capped like a round join (never more than one seam width out).
// Every face is written counter-clockwise, so faces that now overlap by the seam stay filled (same winding, nonzero rule)
const buf = new Float64Array(512);
function addFace(b, G, i, R, clip) {
  const side = faceSide(G, i); if (side < 0) return false;
  const r = RV_, s = G.OFF[i], e = G.OFF[i + 1]; let n = 0, inside = !clip;
  for (let k = s; k < e; k++) {
    const x = G.X[k], y = G.Y[k], z = G.Z[k];
    if (!side && r.fx * x + r.fy * y + r.fz * z <= 0) return false;
    const px = L.gx + R * (r.rx * x + r.rz * z), py = L.gy - R * (r.ux * x + r.uy * y + r.uz * z);
    if (!inside && px > -4 && px < L.W + 4 && py > -4 && py < L.H + 4) inside = true;
    buf[n++] = px; buf[n++] = py;
  }
  if (!inside) return false;
  seamPath(b, buf, n); return true;
}
let RV_ = null;
// faces per path: one face per path costs a call each, very long paths get slow to rasterise (measured best around 8-16)
const BATCH = 12;
function drawGroups(b, G, grp, R, col) {
  const clip = V.z > 1.2;
  for (const { v, idx } of grp) {
    b.fillStyle = col(v); b.beginPath(); let m = 0;
    for (let j = 0; j < idx.length; j++) if (addFace(b, G, idx[j], R, clip) && ++m === BATCH) { b.fill(); b.beginPath(); m = 0 }
    if (m) b.fill();
  }
}

export function renderBase() {
  if (onGL) { if (glRender()) return; make2D(base.width, base.height) } // context lost: carry on in 2D
  if (!GRP) makeGroups(); RV_ = rot();
  const b = base.getContext('2d'); b.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); b.clearRect(0, 0, L.W, L.H); b.lineWidth = SEAM; b.lineJoin = 'round';
  if (V.e === 0) {
    b.beginPath(); b.arc(L.gx, L.gy, L.gR, 0, Math.PI * 2); b.fillStyle = '#121214'; b.fill();
    drawGroups(b, GS, GRP.sea, L.gR, v => `rgb(${v},${v},${Math.round(v * 1.08)})`);
    drawGroups(b, GL, GRP.land, L.gR, v => `rgb(${v},${v},${Math.round(v * 1.03)})`);
    return;
  }
  const ord = [...Array(NL).keys()].sort((a, c) => POS[c] - POS[a]);
  for (const ly of ord) {
    const R = lay(ly); b.beginPath(); b.arc(L.gx, L.gy, R, 0, Math.PI * 2);
    if (ly === NL - 1) { b.fillStyle = '#121214'; b.fill() } else { b.strokeStyle = 'rgba(141,139,136,0.12)'; b.lineWidth = 0.8; b.stroke(); b.lineWidth = SEAM }
    const S_ = shade(ly); b.globalAlpha = S_.a; // outer shells lighter, inner shells darker, focused shell lifted
    if (ly === NL - 1) drawGroups(b, GS, GRP.sea, R, v => dim(v, S_.f, 1.08)); else drawGroups(b, GL, GRP.shell[ly], R, v => dim(v, S_.f, 1.03));
    b.globalAlpha = 1;
  }
}
