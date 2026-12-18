// Map faces -> globe: Equal Earth canvas coords back to lon/lat once, then orthographic projection per view
import { NL, SHELL_D, SEAM } from './config.js';
import { MAP, RANK } from './data.js';
import { V, L } from './state.js';

// canvas (Equal Earth, EPSG:8857 scaled to a 1000-wide canvas) -> [lon, lat] in radians
const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, Mc = Math.sqrt(3) / 2, RE = 6371007.181;
function inv(X, Y) {
  const x = (X / MAP.S + MAP.x0) / RE, y = (MAP.y1 - Y / MAP.S) / RE; let t = y;
  for (let i = 0; i < 8; i++) { const t2 = t * t, t6 = t2 * t2 * t2; t -= (t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2)) - y) / (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)) }
  const t2 = t * t, t6 = t2 * t2 * t2;
  return [Mc * x * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)) / Math.cos(t), Math.asin(Math.max(-1, Math.min(1, Math.sin(t) / Mc)))];
}
// per face, flattened: vertices as unit-sphere xyz (X Y Z, OFF = first vertex of each face),
// face centre direction (CX CY CZ) with CA = cos of the widest vertex angle from it (SA = its sine) for quick far-side culling,
// PH = face longitude as a 0..1 turn (flash sweep), FLIP = face drawn clockwise on the canvas (reversed when batched)
export let GL, GS;
function geo(list) {
  let nv = 0; for (const f of list) nv += f.length / 2;
  const n = list.length, X = new Float32Array(nv), Y = new Float32Array(nv), Z = new Float32Array(nv), OFF = new Uint32Array(n + 1),
    CX = new Float32Array(n), CY = new Float32Array(n), CZ = new Float32Array(n), CA = new Float32Array(n), SA = new Float32Array(n), PH = new Float32Array(n), FLIP = new Uint8Array(n);
  let o = 0;
  for (let i = 0; i < n; i++) {
    const f = list[i], m = f.length / 2; OFF[i] = o; let sx = 0, sy = 0, mx = 0, my = 0, mz = 0, ar = 0;
    for (let k = 0; k < m; k++, o++) {
      const [l, p] = inv(f[2 * k], f[2 * k + 1]), lf = Math.fround(l), cp = Math.fround(Math.cos(p));
      X[o] = cp * Math.sin(lf); Y[o] = Math.sin(p); Z[o] = cp * Math.cos(lf);
      mx += X[o]; my += Y[o]; mz += Z[o]; sx += Math.cos(lf); sy += Math.sin(lf);
      const k2 = (k + 1) % m; ar += f[2 * k] * f[2 * k2 + 1] - f[2 * k2] * f[2 * k + 1];
    }
    const h = Math.hypot(mx, my, mz) || 1; CX[i] = mx / h; CY[i] = my / h; CZ[i] = mz / h;
    let ca = 1; for (let k = OFF[i]; k < o; k++) ca = Math.min(ca, X[k] * CX[i] + Y[k] * CY[i] + Z[k] * CZ[i]);
    CA[i] = ca; SA[i] = Math.sqrt(Math.max(0, 1 - ca * ca)); PH[i] = (Math.atan2(sy, sx) + Math.PI) / (2 * Math.PI); FLIP[i] = ar < 0 ? 1 : 0;
  }
  OFF[n] = o;
  return { n, X, Y, Z, OFF, CX, CY, CZ, CA, SA, PH, FLIP };
}
export function buildGeo() { GL = geo(MAP.f); GS = geo(MAP.sea) }

// view rotation, refreshed when the globe turns: right (rx,rz), up (ux,uy,uz), toward the viewer (fx,fy,fz)
const RV = { lon: NaN, lat: NaN, rx: 0, rz: 0, ux: 0, uy: 0, uz: 0, fx: 0, fy: 0, fz: 0 };
export function rot() {
  if (RV.lon === V.lon0 && RV.lat === V.lat0) return RV;
  const s0 = Math.sin(V.lat0), c0 = Math.cos(V.lat0), sl = Math.sin(V.lon0), cl = Math.cos(V.lon0);
  Object.assign(RV, { lon: V.lon0, lat: V.lat0, rx: cl, rz: -sl, ux: -s0 * sl, uy: c0, uz: -s0 * cl, fx: c0 * sl, fy: s0, fz: c0 * cl });
  return RV;
}
// 1 = every vertex faces the viewer, -1 = none does, 0 = check each vertex
export function faceSide(G, i) {
  const dc = RV.fx * G.CX[i] + RV.fy * G.CY[i] + RV.fz * G.CZ[i], sd = Math.sqrt(Math.max(0, 1 - dc * dc));
  if (dc * G.CA[i] - sd * G.SA[i] > 1e-5) return 1;
  if (dc * G.CA[i] + sd * G.SA[i] < -1e-5) return -1;
  return 0;
}

// shell order (POS = current position of each shell, animated toward POST), sea always outermost index NL-1
export const POS = [...Array(NL).keys()], POST = [...Array(NL).keys()];
// shell radius: outer shell = globe radius, inner ones step in while the shells are spread
export function lay(ly) { const e = V.e, k = NL - 2 - POS[ly]; return L.gR * (1 + k * SHELL_D * e) / (1 + (NL - 2) * SHELL_D * e) }
// outermost shell bright, every inner shell sharply darker: f = brightness factor, a = alpha
export const shade = ly => {
  const e = V.e, pos = POS[ly], o = Math.min(1, pos);
  const f = 1 + e * (0.3 * (1 - o) - (0.68 + 0.18 * pos / (NL - 1)) * o), a = 1 - e * (0.1 * (1 - o) + 0.5 * o);
  return { f, a };
};

// true when every vertex of the face faces the viewer (rot() must be current)
export function faceVisible(G, i) {
  const side = faceSide(G, i); if (side) return side > 0;
  for (let k = G.OFF[i], e = G.OFF[i + 1]; k < e; k++) if (RV.fx * G.X[k] + RV.fy * G.Y[k] + RV.fz * G.Z[k] <= 0) return false;
  return true;
}
// screen points of a face on the globe, or null when any vertex sits on the far side
export function pts(kind, i) {
  const G = kind ? GS : GL, r = rot(), side = faceSide(G, i); if (side < 0) return null;
  const R = lay(kind ? NL - 1 : RANK[MAP.ff[i]]), o = [];
  for (let k = G.OFF[i], e = G.OFF[i + 1]; k < e; k++) {
    const x = G.X[k], y = G.Y[k], z = G.Z[k];
    if (!side && r.fx * x + r.fy * y + r.fz * z <= 0) return null;
    o.push([L.gx + R * (r.rx * x + r.rz * z), L.gy - R * (r.ux * x + r.uy * y + r.uz * z)]);
  }
  return o;
}
// v2.6.2: an outline (P[0..n) as x,y) added to the path pushed out by half the seam width along its edges, written counter-clockwise.
// Filling it covers the pixels the old fill + same-colour 0.6px stroke covered (corners capped like a round join, at most one seam width out),
// at the cost of a fill only; stroking every face was the slowest part of turning the globe. Same winding everywhere,
// so neighbouring faces that now overlap by the seam stay filled under the nonzero rule
const OB = new Float64Array(1024), NX = new Float64Array(512), NY = new Float64Array(512), HALF = SEAM / 2;
export function seamPath(c, P, n, half = HALF) {
  const m = n >> 1; let A = 0, px = P[n - 2], py = P[n - 1];
  for (let k = 0; k < n; k += 2) { const x = P[k], y = P[k + 1]; A += px * y - x * py; px = x; py = y }
  if (m < 3 || (A < 1e-9 && A > -1e-9)) { c.moveTo(P[0], P[1]); for (let k = 2; k < n; k += 2) c.lineTo(P[k], P[k + 1]); c.closePath(); return }
  let lx = 0, ly = 0; // unit normal of each edge (k -> k+1); a zero-length edge keeps the one before it
  for (let v = 0, k = 0; v < m; v++, k += 2) {
    const q = k + 2 === n ? 0 : k + 2, ex = P[q] - P[k], ey = P[q + 1] - P[k + 1], l2 = ex * ex + ey * ey;
    if (l2 > 1e-18) { const il = 1 / Math.sqrt(l2); lx = ey * il; ly = -ex * il } NX[v] = lx; NY[v] = ly;
  }
  if (NX[0] === 0 && NY[0] === 0) { NX[0] = lx; NY[0] = ly }
  const sg = A > 0 ? half : -half; let ax = NX[m - 1], ay = NY[m - 1];
  for (let v = 0, k = 0; v < m; v++, k += 2) {
    const bx = NX[v], by = NY[v], d = 1 + ax * bx + ay * by, f = sg / (d > 0.5 ? d : 0.5);
    OB[k] = P[k] + (ax + bx) * f; OB[k + 1] = P[k + 1] + (ay + by) * f; ax = bx; ay = by;
  }
  if (A > 0) { c.moveTo(OB[0], OB[1]); for (let k = 2; k < n; k += 2) c.lineTo(OB[k], OB[k + 1]) }
  else { c.moveTo(OB[n - 2], OB[n - 1]); for (let k = n - 4; k >= 0; k -= 2) c.lineTo(OB[k], OB[k + 1]) }
  c.closePath();
}
// v2.6.2: the same face traced straight into a path (a 2D context or a Path2D) with no point arrays; false (and nothing added) when hidden
// big = scale small faces up as grow() does. Same arithmetic in the same order as pts() + grow(), so the outline is identical
// project(): the screen outline written into out[o..] as x,y pairs; returns how many numbers, or -1 when hidden
export function project(kind, i, out, o) {
  const G = kind ? GS : GL, r = rot(), side = faceSide(G, i); if (side < 0) return -1;
  const R = lay(kind ? NL - 1 : RANK[MAP.ff[i]]), e = G.OFF[i + 1]; let n = o;
  for (let k = G.OFF[i]; k < e; k++) {
    const x = G.X[k], y = G.Y[k], z = G.Z[k];
    if (!side && r.fx * x + r.fy * y + r.fz * z <= 0) return -1;
    out[n++] = L.gx + R * (r.rx * x + r.rz * z); out[n++] = L.gy - R * (r.ux * x + r.uy * y + r.uz * z);
  }
  return n - o;
}
export const faceLen = (kind, i) => { const G = kind ? GS : GL; return 2 * (G.OFF[i + 1] - G.OFF[i]) };
const TB = new Float64Array(1024);
export function trace(c, kind, i, big, seam) {
  const n = project(kind, i, TB, 0); if (n < 0) return false;
  if (big) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, sx = 0, sy = 0;
    for (let k = 0; k < n; k += 2) { const x = TB[k], y = TB[k + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    const sz = Math.max(x1 - x0, y1 - y0);
    if (sz < L.minf) {
      const m = n / 2, s = L.minf / Math.max(sz, .3); for (let k = 0; k < n; k += 2) sx += TB[k]; for (let k = 1; k < n; k += 2) sy += TB[k];
      const cx = sx / m, cy = sy / m; for (let k = 0; k < n; k += 2) { TB[k] = cx + (TB[k] - cx) * s; TB[k + 1] = cy + (TB[k + 1] - cy) * s }
    }
  }
  if (seam) { seamPath(c, TB, n); return true }
  c.moveTo(TB[0], TB[1]); for (let k = 2; k < n; k += 2) c.lineTo(TB[k], TB[k + 1]); c.closePath(); return true;
}
// the same face on the flat map (only used to aim far-side shards at the globe's rim)
export function flatPts(kind, i) {
  const f = kind ? MAP.sea[i] : MAP.f[i], o = [];
  for (let k = 0; k < f.length; k += 2) o.push([L.mx + f[k] * L.ms, L.my + f[k + 1] * L.ms]);
  return o;
}

// small geometry helpers
export function resample(P, n) {
  const seg = []; let tot = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(d); tot += d }
  const out = []; let i = 0, acc = 0;
  for (let k = 0; k < n; k++) {
    const t = tot * k / n; while (acc + seg[i] < t && i < seg.length - 1) { acc += seg[i]; i++ }
    const a = P[i], b = P[(i + 1) % P.length], u = seg[i] ? (t - acc) / seg[i] : 0; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return out;
}
// small faces are scaled up about their vertex mean to at least L.minf px
export function grow(p) {
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]); const sz = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (sz >= L.minf) return p; const k = L.minf / Math.max(sz, .3);
  const cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length;
  return p.map(q => [cx + (q[0] - cx) * k, cy + (q[1] - cy) * k]);
}
export const cen = p => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
export const path = p => { const P = new Path2D(); P.moveTo(p[0][0], p[0][1]); for (let j = 1; j < p.length; j++)P.lineTo(p[j][0], p[j][1]); P.closePath(); return P };
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
