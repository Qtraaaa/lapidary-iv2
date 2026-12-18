// View: zoom about the globe centre only (no panning), drag to rotate, click a gem; the HUD is HTML and stays put
import { ZMIN, ZMAX, ZOOM_SETTLE, ZOOM_BTN, ZOOM_KEY, ZOOM_DBL, WHEEL, WHEEL_PINCH, TR, TALE, LON0, LAT0 } from './config.js?v=2135';
import { GEMS } from './data.js?v=2135';
import { V, L, S, cv, reduce } from './state.js?v=2135';
import { makeSprites, hitGem } from './gems.js?v=2135';
import { show, toggle } from './hud.js?v=2135';
import { storyStep } from './story.js?v=2135';
import { ease } from './projection.js?v=2135';
import { kick, viewMoved } from './main.js?v=2135';

export function applyView() { L.gR = L.R0 * V.z; L.gr = L.gr0 * V.z; L.gx = L.cx0; L.gy = L.cy0 }

let zt = 0;
const zl = document.getElementById('zl');
// redraw at the top of the next frame; the gem sprites follow a moment after the last zoom step
function viewChanged() {
  viewMoved();
  clearTimeout(zt); zt = setTimeout(() => { makeSprites(); kick() }, ZOOM_SETTLE); zl.textContent = Math.round(V.z * 100) + '%';
}
// v2.6.2: buttons, keys and double click glide to the new zoom (even steps on a log scale); wheel and pinch stay direct
let zg = null;
function zoomTo(z, glide) {
  z = Math.max(ZMIN, Math.min(ZMAX, z)); fly = null;
  if (!glide || reduce) { zg = null; if (Math.abs(z / V.z - 1) < 1e-4) return; V.z = z; viewChanged(); return }
  const z0 = V.z, t0 = performance.now(), me = zg = { to: z };
  const step = now => { if (zg !== me) return; const u = Math.min(1, (now - t0) / TR.ZOOM); V.z = z0 * Math.pow(z / z0, 1 - Math.pow(1 - u, 3)); viewChanged(); if (u < 1) requestAnimationFrame(step); else zg = null };
  requestAnimationFrame(step);
}
function zoomAt(f, glide) { zoomTo((zg ? zg.to : V.z) * f, glide) }
function zoomFit() { zoomTo(1, true) }

// v2.7.0 story chapters: the globe glides to face (lon, lat) in degrees at zoom z (null = keep), the short way round.
// Any drag, wheel, pinch or zoom button takes over at once
let fly = null;
export function flyTo(lon, lat, z, ms = TALE.FLY) {
  const l0 = V.lon0, a0 = V.lat0, z0 = V.z, T = 2 * Math.PI;
  let l1 = lon == null ? l0 : lon * Math.PI / 180; l1 = l0 + ((((l1 - l0) % T) + T + Math.PI) % T - Math.PI);
  const a1 = lat == null ? a0 : Math.max(-1.3, Math.min(1.3, lat * Math.PI / 180)), z1 = z == null ? z0 : Math.max(ZMIN, Math.min(ZMAX, z));
  zg = null; if (Math.abs(l1 - l0) < 1e-4 && Math.abs(a1 - a0) < 1e-4 && Math.abs(z1 / z0 - 1) < 1e-4) { fly = null; return }
  if (reduce || !ms) { fly = null; V.lon0 = l1; V.lat0 = a1; V.z = z1; viewChanged(); return }
  const t0 = performance.now(), me = fly = {};
  const step = now => {
    if (fly !== me) return; const u = Math.min(1, (now - t0) / ms), k = ease(u);
    V.lon0 = l0 + (l1 - l0) * k; V.lat0 = a0 + (a1 - a0) * k; V.z = z0 * Math.pow(z1 / z0, k); viewChanged(); if (u < 1) requestAnimationFrame(step); else fly = null;
  };
  requestAnimationFrame(step);
}

// v2.10.2 (사용자 261218): back to the first screen = every gem off, "자세히" closed, globe back to its first turn at 100%.
// The title, a press on the empty space outside the globe, or Esc does it (the corner "끄기" button is gone)
export function home() {
  GEMS.forEach(g => toggle(g, false));
  const more = document.getElementById('more'); if (more.classList.contains('on')) { more.classList.remove('on'); document.getElementById('moreBtn').setAttribute('aria-expanded', false) }
  S.last = GEMS[0]; show(GEMS[0]); // the card the page opens with
  flyTo(LON0, LAT0, 1);
}

const inGlobe = (x, y) => Math.hypot(x - L.gx, y - L.gy) < L.gR;
const xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };

export function initView() {
  let moved = false, pinch = null, drag = null; const ptrs = new Map();
  let clickT = 0; // v2.7.0: an empty-globe click turns the story page, a moment later so a double click can zoom instead
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? WHEEL_PINCH : WHEEL))) }, { passive: false });
  cv.addEventListener('pointerdown', e => {
    const [x, y] = xy(e); ptrs.set(e.pointerId, [x, y]); cv.setPointerCapture(e.pointerId); fly = null;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; drag = null; moved = true; return }
    moved = false; if (hitGem(x, y)) return;
    if (inGlobe(x, y)) drag = { x, y, lon: V.lon0, lat: V.lat0 }; // globe: rotate
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = xy(e); if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [x, y]);
    if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomAt(d / (pinch.d || d)); pinch = { d }; return }
    if (drag) {
      if (Math.hypot(x - drag.x, y - drag.y) > 3) moved = true; V.lon0 = drag.lon - (x - drag.x) / L.gR; V.lat0 = Math.max(-1.3, Math.min(1.3, drag.lat + (y - drag.y) / L.gR));
      viewMoved(); return;
    }
    const g = hitGem(x, y); if (e.pointerType === 'mouse' && S.hover !== (g || null)) { S.hover = g || null; kick() }
    cv.style.cursor = g ? 'pointer' : (inGlobe(x, y) ? 'grab' : 'default'); if (g && g !== S.last && !S.taleOn) { S.last = g; show(g) } // v2.10.1: with a gem lit, hovering another does not swap the card and panel (사용자 261218)
  });
  cv.addEventListener('pointerleave', () => { S.hover = null; kick() });
  const endPtr = e => { ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; return true } return false };
  cv.addEventListener('pointercancel', e => { endPtr(e); drag = null });
  cv.addEventListener('pointerup', e => {
    const wasPinch = endPtr(e); if (wasPinch) return;
    if (drag) { drag = null; if (moved) return }
    if (moved) return; const [x, y] = xy(e), g = hitGem(x, y); if (e.pointerType !== 'mouse') S.hover = g || null; if (g) toggle(g);
    else if (inGlobe(x, y)) { clearTimeout(clickT); clickT = setTimeout(() => storyStep(1), TALE.CLICK) }
    else home();
  });
  cv.addEventListener('dblclick', e => { clearTimeout(clickT); const [x, y] = xy(e); if (!hitGem(x, y)) zoomAt(ZOOM_DBL, true) });
  // zoom buttons (HUD, bottom-right) and keys + - 0
  document.getElementById('zin').onclick = () => zoomAt(ZOOM_BTN, true);
  document.getElementById('zout').onclick = () => zoomAt(1 / ZOOM_BTN, true);
  document.getElementById('zfit').onclick = zoomFit;
  document.getElementById('home').onclick = home;
  addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !document.getElementById('more').classList.contains('on') && !(document.getElementById('korea') || {classList:{contains:()=>false}}).classList.contains('on') && !document.getElementById('guide').classList.contains('on')) { home(); return } });
  addEventListener('keydown', e => { if (e.target.closest && e.target.closest('input,textarea')) return; if (e.key === '+' || e.key === '=') zoomAt(ZOOM_KEY, true); else if (e.key === '-' || e.key === '_') zoomAt(1 / ZOOM_KEY, true); else if (e.key === '0') zoomFit() });
}
