// Lapidary demo — entry: load data, lay out, run the frame loop
// draw order per frame: base (globe faces) -> ring layers -> landed shards -> flash -> gems -> flying shards -> site pins (zoomed in) -> story mark (① 이름)
import { RING, RING_PAD, MINF_WIDE, MINF_NARROW, NARROW, SEAM, TALE } from './config.js?v=2138';
import { load, GEMS, MAP } from './data.js?v=2138';
import { L, S, cv, ctx, reduce } from './state.js?v=2138';
import { buildGeo } from './projection.js?v=2138';
import { base, makeBase, renderBase } from './base.js?v=2138';
import { initGems, place, gemVis, makeSprites, prebuildGlows, drawGem, drawRings } from './gems.js?v=2138';
import { reproj, makeLayer, drawLanded, drawFlying } from './shards.js?v=2138';
import { drawFlash } from './flash.js?v=2138';
import { pinVis, drawPins } from './pins.js?v=2138';
import { show, initHud } from './hud.js?v=2138';
import { applyView, initView } from './view.js?v=2138';
import { initKorea } from './korea.js?v=2138';
import { initStory, storyTick, drawStoryMark, drawEnvOverlay, drawEnvGuide, storyLayout, storyFit } from './story.js?v=2138';

let raf = 0, viewDirty = false;
export function kick() { if (!raf) raf = requestAnimationFrame(frame) }
// the view moved (drag, zoom): globe faces, landed shards, flash and pins are redrawn together at the top of the next frame
// (v2.3.2–v2.4.0 redrew the globe in its own callback after the frame, so while dragging it trailed the shards by one frame)
export function viewMoved() { viewDirty = true; kick() }

function frame(now) {
  raf = 0; const told = storyTick(now); // v2.7.0: story colour steps / pin groups (may mark the landed layer for redraw)
  if (viewDirty) { viewDirty = false; applyView(); renderBase(); reproj(); storyFit() } // v2.8.2: the stage keeps outside the globe as it zooms
  place(now); ctx.clearRect(0, 0, L.W, L.H); let busy = !reduce || told; ctx.lineWidth = SEAM; ctx.lineJoin = 'round';
  ctx.drawImage(base, 0, 0, L.W, L.H);
  const GA = gemVis();
  if (GA > 0.002) drawRings(GA * (1 - TALE.RING_FADE * S.tale)); // v2.8.0: the rings fade while the story stage is open
  ctx.lineWidth = SEAM;
  if (drawEnvOverlay(now)) busy = true; // v2.10.3 ③ same-setting gems, under the lit gem
  drawLanded();
  drawFlash(now);
  if (GA > 0.002) { ctx.globalAlpha = GA; GEMS.forEach(g => drawGem(g, GA)); ctx.globalAlpha = 1 }
  if (drawFlying(now)) busy = true;
  const PA = pinVis(); if (PA > 0.002) drawPins(PA);
  if (drawStoryMark(now)) busy = true; // v2.7.0 ① the land in the name
  if (drawEnvGuide(now)) busy = true; // v2.10.6 ③ guide lines to the same-setting gems
  if (busy) kick();
}

// redo everything that depends on the view
export function refresh() { renderBase(); reproj(); kick() }

function layout() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); L.dpr = dpr; cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = r.width, H = r.height, wide = W > NARROW; L.minf = wide ? MINF_WIDE : MINF_NARROW; L.W = W; L.H = H;
  // v2.11.9 (사용자 261218 "뒷 보석들이 저 안내 줄에 가려짐"): on wide screens the orbits fit below the top-centre guide line, not under it
  const co = document.getElementById('coach'), top = co && !matchMedia('(max-width:760px)').matches && co.getClientRects().length ? Math.max(0, co.getBoundingClientRect().bottom - r.top + 4) : 0, Hv = H - top;
  L.R0 = Math.min(Hv, W) * 0.5 / (RING[2].k + RING_PAD); L.cx0 = W / 2; L.cy0 = top + Hv / 2; L.gr0 = L.R0 * (wide ? 0.105 : 0.1); applyView();
  L.lab = Math.max(11, Math.min(15, L.gr0 * 0.5));
  const s = Math.min(W / MAP.w, H / MAP.h); L.ms = s; L.mx = (W - MAP.w * s) / 2; L.my = (H - MAP.h * s) / 2; // flat-map frame, only to aim far-side shards
  makeSprites(); kick();
  makeBase(cv.width, cv.height); makeLayer(cv.width, cv.height);
  place(performance.now()); refresh(); storyLayout();
}

async function start() {
  if (!await load()) { const er = document.getElementById('err'); er.style.display = 'flex'; er.textContent = '데이터를 읽지 못함 — 파일을 직접 열었다면 로컬 서버(python3 -m http.server)로 열기'; return }
  buildGeo(); initGems(); initHud(); initView();
  // lay out again whenever the canvas box itself changes size: the window, or on phones the bands above and below it
  // (card, fonts arriving late, shell list). The observer runs after layout and before paint, so the canvas is never shown stretched or squashed
  new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (r.width !== L.W || r.height !== L.H) layout() }).observe(cv);
  layout(); show(GEMS[0]); initStory(); initKorea(); prebuildGlows();
}
start();
