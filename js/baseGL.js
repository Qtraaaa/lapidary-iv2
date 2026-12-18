// Globe faces on the GPU (v2.6.3): the same faces, greys, seams, far-side rule and shells as the Canvas 2D base (base.js), drawn with WebGL2.
// - faces are cut into triangles once (ear clipping on the plane touching the globe at each face; a quarter of the faces are not convex)
// - every vertex carries its two neighbours on the outline, so the vertex shader pushes the outline out by half the seam width
//   exactly as seamPath() does on the CPU (the faces do not all share vertices, so without the seam hairline cracks would show)
// - which faces are drawn (every vertex facing the viewer) is still decided per face on the CPU, as before, and handed over in a small texture
// - draw order = the 2D order: globe disc, sea by grey, land by grey; with spread shells, shell by shell (ring or disc, then its faces)
// The 2D base stays as the fallback: no WebGL2, WebGL only in software (no graphics card: failIfMajorPerformanceCaveat), lost context, or ?base=2d in the address
import { NL, SEAM } from './config.js';
import { MAP, greyV, seaV, LAYER } from './data.js';
import { V, L } from './state.js';
import { GL, GS, rot, faceVisible, lay, shade, POS } from './projection.js';

let wg = null, wgCv = null, wgLost = false, wgFace, wgDisc, wgVao, wgQuad, wgVisTex, wgVis, wgVisLon = NaN, wgVisLat = NaN, wgFlat, wgShell, wgNL = 0;
const WG_VW = 1024; // face visibility texture width

const WG_FACE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aA; layout(location=2) in vec3 aB; layout(location=3) in vec3 aG; layout(location=4) in vec2 aS;
uniform vec2 uRxz, uCen, uSize; uniform vec3 uUp; uniform float uRad, uDpr, uHalf, uF, uA; uniform bool uFlat; uniform highp sampler2D uVis;
out vec4 vC;
vec2 dv(vec3 p) { return uRad * vec2(uRxz.x * p.x + uRxz.y * p.z, -dot(uUp, p)); } // the projection is linear: screen offset of a sphere offset
void main() {
  int f = int(aS.y + 0.5);
  if (texelFetch(uVis, ivec2(f & 1023, f >> 10), 0).r < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = vec4(0.0); return; }
  vec2 p = uCen + dv(aP), e1 = dv(aP - aA), e2 = dv(aB - aP); float l1 = length(e1), l2 = length(e2);
  vec2 n1 = vec2(e1.y, -e1.x) / max(l1, 1e-9), n2 = vec2(e2.y, -e2.x) / max(l2, 1e-9);
  if (l1 < 1e-7) n1 = n2; if (l2 < 1e-7) n2 = n1;
  p += (n1 + n2) * (aS.x * uHalf / max(1.0 + dot(n1, n2), 0.5)); // seam: out along both edge normals, corner capped (as seamPath)
  vec2 q = p * uDpr / uSize; gl_Position = vec4(q.x * 2.0 - 1.0, 1.0 - q.y * 2.0, 0.0, 1.0);
  float g = uFlat ? aG.x : floor(aG.x * uF + 0.5);
  vC = vec4(vec3(g, g, uFlat ? aG.y : floor(aG.x * uF * aG.z + 0.5)) / 255.0 * uA, uA);
}`;
const WG_FACE_FS = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o; void main() { o = vC; }`;
// disc (uW = 0) or ring of width uW, centre uC and radius uR in device pixels; edge coverage = overlap of the pixel with the shape across the radius
const WG_DISC_VS = `#version 300 es
layout(location=0) in vec2 aQ; uniform vec4 uBox; void main() { gl_Position = vec4(mix(uBox.xy, uBox.zw, aQ), 0.0, 1.0); }`;
const WG_DISC_FS = `#version 300 es
precision highp float; uniform vec2 uC; uniform float uR, uW; uniform vec4 uCol; out vec4 o;
void main() { float d = distance(gl_FragCoord.xy, uC);
  float c = uW > 0.0 ? max(0.0, min(d + 0.5, uR + uW * 0.5) - max(d - 0.5, uR - uW * 0.5)) : clamp(uR - d + 0.5, 0.0, 1.0); o = uCol * c; }`;

function wgProgram(vs, fs) {
  const sh = (t, s) => { const x = wg.createShader(t); wg.shaderSource(x, s); wg.compileShader(x); if (!wg.getShaderParameter(x, wg.COMPILE_STATUS)) throw new Error(wg.getShaderInfoLog(x)); return x };
  const p = wg.createProgram(); wg.attachShader(p, sh(wg.VERTEX_SHADER, vs)); wg.attachShader(p, sh(wg.FRAGMENT_SHADER, fs)); wg.linkProgram(p);
  if (!wg.getProgramParameter(p, wg.LINK_STATUS)) throw new Error(wg.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = wg.getProgramParameter(p, wg.ACTIVE_UNIFORMS); i < n; i++) { const a = wg.getActiveUniform(p, i); u[a.name] = wg.getUniformLocation(p, a.name) }
  return { p, u };
}

// ear clipping of one face outline (plane coordinates f = [x0, y0, x1, y1, ...]) into triangles of global vertex indices
function wgEars(f, out, at) {
  const m = f.length >> 1; if (m < 3) return; if (m === 3) { out.push(at, at + 1, at + 2); return }
  let A = 0; for (let k = 0, j = m - 1; k < m; j = k++) A += f[2 * j] * f[2 * k + 1] - f[2 * k] * f[2 * j + 1];
  const s = A >= 0 ? 1 : -1, P = []; for (let k = 0; k < m; k++) P.push(k);
  const cr = (a, b, c) => s * ((f[2 * b] - f[2 * a]) * (f[2 * c + 1] - f[2 * b + 1]) - (f[2 * b + 1] - f[2 * a + 1]) * (f[2 * c] - f[2 * b]));
  for (let guard = m * m + 8; P.length > 3 && guard > 0; guard--) {
    const n = P.length; let cut = -1;
    for (let i = 0; i < n && cut < 0; i++) {
      const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n]; if (cr(a, b, c) <= 0) continue;
      let ok = true; for (let j = 0; j < n && ok; j++) { const q = P[j]; if (q !== a && q !== b && q !== c && cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0) ok = false }
      if (ok) { cut = i; out.push(at + a, at + b, at + c) }
    }
    if (cut < 0) { // no ear left: drop a vertex lying on a straight edge, else close the rest as a fan
      for (let i = 0; i < n && cut < 0; i++) if (cr(P[(i + n - 1) % n], P[i], P[(i + 1) % n]) === 0) cut = i;
      if (cut < 0) { for (let i = 1; i < n - 1; i++) out.push(at + P[0], at + P[i], at + P[i + 1]); return }
    }
    P.splice(cut, 1);
  }
  if (P.length === 3) out.push(at + P[0], at + P[1], at + P[2]);
}
// faces grouped by grey value, ascending, face order kept inside a group (as base.js)
function wgGroups(idx, val) {
  const m = new Map(); for (const i of idx) { const v = val[i]; if (!m.has(v)) m.set(v, []); m.get(v).push(i) }
  return [...m].sort((a, b) => a[0] - b[0]).flatMap(([, a]) => a);
}

function wgBuild() {
  const nl = GL.n, ns = GS.n, nv = GL.OFF[nl] + GS.OFF[ns], F = new Float32Array(nv * 14), tri = [], toff = new Uint32Array(nl + ns + 1);
  const TP = new Float64Array(1024);
  let o = 0, vbase = 0;
  const put = (G, val, bf, fid0) => {
    for (let i = 0; i < G.n; i++) {
      const s = G.OFF[i], e = G.OFF[i + 1], m = e - s, v = val[i], sg = G.FLIP[i] ? -1 : 1, fid = fid0 + i;
      for (let k = 0; k < m; k++) {
        const c = s + k, a = s + (k + m - 1) % m, b = s + (k + 1) % m;
        F[o++] = G.X[c]; F[o++] = G.Y[c]; F[o++] = G.Z[c]; F[o++] = G.X[a]; F[o++] = G.Y[a]; F[o++] = G.Z[a]; F[o++] = G.X[b]; F[o++] = G.Y[b]; F[o++] = G.Z[b];
        F[o++] = v; F[o++] = Math.round(v * bf); F[o++] = bf; F[o++] = sg; F[o++] = fid;
      }
      // cut on the plane touching the globe at the face (gnomonic): the screen is a near-affine view of that plane wherever the face is seen,
      // so the triangles keep their orientation; cut on the flat Equal Earth map, some concave faces got triangles that flip on the globe (pinholes)
      const cx = G.CX[i], cy = G.CY[i], cz = G.CZ[i], h = Math.hypot(cz, cx), ux = h > 1e-6 ? cz / h : 1, uz = h > 1e-6 ? -cx / h : 0, vx = -cy * uz, vy = cz * ux - cx * uz, vz = cy * ux;
      for (let k = 0; k < m; k++) { const c = s + k, d = G.X[c] * cx + G.Y[c] * cy + G.Z[c] * cz; TP[2 * k] = (G.X[c] * ux + G.Z[c] * uz) / d; TP[2 * k + 1] = (G.X[c] * vx + G.Y[c] * vy + G.Z[c] * vz) / d }
      toff[fid] = tri.length; wgEars(TP.subarray(0, 2 * m), tri, vbase + s);
    }
    vbase += G.OFF[G.n];
  };
  put(GL, greyV, 1.03, 0); put(GS, seaV, 1.08, nl); toff[nl + ns] = tri.length;
  // index lists: flat order (sea by grey, land by grey), then per shell (its land faces by grey; the sea is the last shell)
  const order = [], ranges = [], add = fids => { const at = order.length; for (const f of fids) for (let t = toff[f]; t < toff[f + 1]; t++) order.push(tri[t]); return [at * 4, order.length - at] };
  const seaF = wgGroups(MAP.sea.keys(), seaV).map(i => nl + i);
  wgFlat = [add([...seaF, ...wgGroups(MAP.f.keys(), greyV)])];
  wgShell = LAYER.map((ids, ly) => add(ly === NL - 1 ? seaF : wgGroups(ids, greyV)));
  wgNL = nl;
  wgVao = wg.createVertexArray(); wg.bindVertexArray(wgVao);
  const vb = wg.createBuffer(); wg.bindBuffer(wg.ARRAY_BUFFER, vb); wg.bufferData(wg.ARRAY_BUFFER, F, wg.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 3, 36], [4, 2, 48]].forEach(([l, n, off]) => { wg.enableVertexAttribArray(l); wg.vertexAttribPointer(l, n, wg.FLOAT, false, 56, off) });
  const ib = wg.createBuffer(); wg.bindBuffer(wg.ELEMENT_ARRAY_BUFFER, ib); wg.bufferData(wg.ELEMENT_ARRAY_BUFFER, Uint32Array.from(order), wg.STATIC_DRAW);
  wg.bindVertexArray(null);
  wgQuad = wg.createVertexArray(); wg.bindVertexArray(wgQuad);
  const qb = wg.createBuffer(); wg.bindBuffer(wg.ARRAY_BUFFER, qb); wg.bufferData(wg.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), wg.STATIC_DRAW);
  wg.enableVertexAttribArray(0); wg.vertexAttribPointer(0, 2, wg.FLOAT, false, 0, 0); wg.bindVertexArray(null);
  wgVis = new Uint8Array(WG_VW * Math.ceil((nl + ns) / WG_VW));
  wgVisTex = wg.createTexture(); wg.bindTexture(wg.TEXTURE_2D, wgVisTex); wg.pixelStorei(wg.UNPACK_ALIGNMENT, 1);
  wg.texImage2D(wg.TEXTURE_2D, 0, wg.R8, WG_VW, wgVis.length / WG_VW, 0, wg.RED, wg.UNSIGNED_BYTE, wgVis);
  [wg.TEXTURE_MIN_FILTER, wg.TEXTURE_MAG_FILTER].forEach(k => wg.texParameteri(wg.TEXTURE_2D, k, wg.NEAREST));
}

// set up once (null when WebGL2 is not there or ?base=2d), then follow the canvas size; returns the canvas to draw from
export function glBase(w, h) {
  if (wgLost || /[?&]base=2d\b/.test(location.search)) return null;
  if (!wg) {
    try {
      wgCv = document.createElement('canvas'); wgCv.width = w; wgCv.height = h;
      wg = wgCv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, stencil: true, depth: false, failIfMajorPerformanceCaveat: true });
      if (!wg) return null;
      wgFace = wgProgram(WG_FACE_VS, WG_FACE_FS); wgDisc = wgProgram(WG_DISC_VS, WG_DISC_FS); wgBuild();
      wgCv.addEventListener('webglcontextlost', e => { e.preventDefault(); wgLost = true });
    } catch (e) { console.warn('WebGL 바탕 실패, 2D로 그림:', e); wg = null; wgLost = true; return null }
  }
  wgCv.width = w; wgCv.height = h; return wgCv;
}
export const glLost = () => wgLost || (wg && wg.isContextLost());

// faces with every vertex toward the viewer, redone only when the globe has turned
function wgUpdateVis() {
  const r = rot(); if (r.lon === wgVisLon && r.lat === wgVisLat) return; wgVisLon = r.lon; wgVisLat = r.lat;
  for (let i = 0; i < GL.n; i++) wgVis[i] = faceVisible(GL, i) ? 255 : 0;
  for (let i = 0; i < GS.n; i++) wgVis[wgNL + i] = faceVisible(GS, i) ? 255 : 0;
  wg.bindTexture(wg.TEXTURE_2D, wgVisTex); wg.texSubImage2D(wg.TEXTURE_2D, 0, 0, 0, WG_VW, wgVis.length / WG_VW, wg.RED, wg.UNSIGNED_BYTE, wgVis);
}
// circle in CSS px: w = 0 disc, else ring of that width; col = premultiplied rgba 0..1
function wgCircle(cx, cy, R, w, col) {
  const d = L.dpr, W = wgCv.width, H = wgCv.height, m = R + w + 2, X = x => x * d / W * 2 - 1, Y = y => 1 - y * d / H * 2;
  wg.useProgram(wgDisc.p); wg.bindVertexArray(wgQuad);
  wg.uniform4f(wgDisc.u.uBox, X(cx - m), Y(cy - m), X(cx + m), Y(cy + m)); wg.uniform2f(wgDisc.u.uC, cx * d, H - cy * d);
  wg.uniform1f(wgDisc.u.uR, R * d); wg.uniform1f(wgDisc.u.uW, w * d); wg.uniform4fv(wgDisc.u.uCol, col);
  wg.drawArrays(wg.TRIANGLE_STRIP, 0, 4);
}
// one run of faces at radius R; brightness f and alpha a as base.js shade(); flat = the unspread globe's own colours
function wgFaces([at, n], R, f, a, flat) {
  if (!n) return; const r = rot();
  wg.useProgram(wgFace.p); wg.bindVertexArray(wgVao); const u = wgFace.u;
  wg.uniform2f(u.uRxz, r.rx, r.rz); wg.uniform3f(u.uUp, r.ux, r.uy, r.uz); wg.uniform2f(u.uCen, L.gx, L.gy); wg.uniform2f(u.uSize, wgCv.width, wgCv.height);
  wg.uniform1f(u.uRad, R); wg.uniform1f(u.uDpr, L.dpr); wg.uniform1f(u.uHalf, SEAM / 2); wg.uniform1f(u.uF, f); wg.uniform1f(u.uA, a); wg.uniform1i(u.uFlat, flat ? 1 : 0);
  wg.activeTexture(wg.TEXTURE0); wg.bindTexture(wg.TEXTURE_2D, wgVisTex); wg.uniform1i(u.uVis, 0);
  // a see-through shell: each pixel takes the shell once, so faces overlapping by the seam do not darken their edges
  if (a < 1) { wg.enable(wg.STENCIL_TEST); wg.clear(wg.STENCIL_BUFFER_BIT); wg.stencilFunc(wg.EQUAL, 0, 0xff); wg.stencilOp(wg.KEEP, wg.KEEP, wg.INCR) }
  wg.drawElements(wg.TRIANGLES, n, wg.UNSIGNED_INT, at);
  if (a < 1) wg.disable(wg.STENCIL_TEST);
}
const WG_SEA = [18 / 255, 18 / 255, 20 / 255, 1], WG_RING = [141 / 255 * 0.12, 139 / 255 * 0.12, 136 / 255 * 0.12, 0.12];
export function glRender() {
  if (glLost()) return false;
  wgUpdateVis();
  wg.viewport(0, 0, wgCv.width, wgCv.height); wg.clearColor(0, 0, 0, 0); wg.clear(wg.COLOR_BUFFER_BIT);
  wg.enable(wg.BLEND); wg.blendFunc(wg.ONE, wg.ONE_MINUS_SRC_ALPHA);
  if (V.e === 0) { wgCircle(L.gx, L.gy, L.gR, 0, WG_SEA); wgFaces(wgFlat[0], L.gR, 1, 1, true); return true }
  const ord = [...Array(NL).keys()].sort((a, c) => POS[c] - POS[a]);
  for (const ly of ord) {
    const R = lay(ly), S_ = shade(ly);
    if (ly === NL - 1) wgCircle(L.gx, L.gy, R, 0, WG_SEA); else wgCircle(L.gx, L.gy, R, 0.8, WG_RING);
    wgFaces(wgShell[ly], R, S_.f, S_.a, false);
  }
  return true;
}
