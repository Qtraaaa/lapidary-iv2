// Every tunable number of the demo in one place (values as of v2.3.1)

// morph: points per shard outline, flight time (ms)
export const N = 16, DUR = 1500;
// smallest landed shard on screen (px): wide / narrow screens
export const MINF_WIDE = 7, MINF_NARROW = 4, NARROW = 760;
// seam line between faces, same colour as the face (px)
export const SEAM = 0.6;

// rock families, inner to outer by default; the last shell (sea) is added after these
export const ORDER = ['alluvium', 'sedimentary', 'carbonate', 'volcanic', 'basalt', 'metamorphic', 'plutonic', 'ultramafic', 'other'];
export const LKO = ['충적층', '퇴적암', '탄산염암', '화산암', '현무암', '변성암', '심성암', '초고철질암', '기타', '바다'];
export const NL = ORDER.length + 1;
// shell list swatches (top-right list), one per shell incl. sea
export const SW = ['#3a3a3d', '#45454a', '#505055', '#3d3d44', '#2f2f33', '#4a4a4f', '#38383d', '#2b2b2f', '#424246', '#18181c'];
// rock shells: radius step between shells, open/close and focus animation times (ms)
export const SHELL_D = 0.13, SHELL_MS = 700, FOCUS_MS = 600;

// starting view (degrees)
export const LON0 = 20, LAT0 = 15;

// orbit: three rings, k = radius in globe radii, per = ms per turn
// (v2.3.4: rings spread from 1.3 / 1.58 / 1.86 so the gems get more room; zoom covers the smaller globe)
// v2.10.0 (사용자 261218 "태어난 달 탭 삭제, 탄생석 달마다 하나만 가장 안쪽 궤도"): inner ring = PRIMARY, one birthstone a month in month order;
// the other 14 by record coordinates as before (min): 100 or more = middle, fewer = outer
export const RING = [
  { min: Infinity, k: 1.32, per: 90000 },
  { min: 100, k: 1.76, per: 140000 },
  { min: 0, k: 2.2, per: 200000 }];
export const PH0 = [0.15, 0.4, 0.7]; // ring phases at start (turns)
export const RING_PAD = 0.25;        // room kept outside the outer ring (globe radii) when fitting the view at 100%
// the inner ring's twelve: the first stone of each month in the Jewelers of America list (docs/DATA_SOURCES.md 2-6), except November = topaz
// (the list has citrine first; topaz chosen by the user 261218). key → month
export const PRIMARY = { garnet: 1, amethyst: 2, aquamarine: 3, diamond: 4, emerald: 5, pearl: 6, ruby: 7, peridot: 8, sapphire: 9, opal: 10, topaz: 11, turquoise: 12 };
// rings drawn as three faint grey layers (no lines, no labels): band edges halfway between rings, inner = stronger
export const BAND = { RGB: '200,198,194', ALPHA: [0.075, 0.05, 0.028] };

// v2.6.0 (가안): birthstones (Jewelers of America, 19) full size; the other 7 smaller and dimmer (MINOR_R radius, MINOR_A alpha)
// (v2.6.0–v2.9.1: picking a month faded every gem outside it to PICK_DIM; the month picker is gone in v2.10.0, S.month stays 0)
export const MINOR_R = 0.62, MINOR_A = 0.5, PICK_DIM = 0.18;

// gems: hover scale and its ease time constant (ms), glow sprite span (in gem radii)
export const HS = 1.12, HOVER_TAU = 110, GLOW = 2.4;

// zoom about the globe centre: limits, gems fade from GZ0 and are gone (not clickable) by GZ1
export const ZMIN = 0.6, ZMAX = 8, GZ0 = 1.2, GZ1 = 2.0;
export const ZOOM_SETTLE = 220; // ms after the last zoom step before the gem sprites follow the new size
// zoom steps: + / − buttons, keys, double click; wheel: zoom = exp(−deltaY × rate), pinch-wheel (ctrl) faster
export const ZOOM_BTN = 1.4, ZOOM_KEY = 1.25, ZOOM_DBL = 1.8, WHEEL = 0.0016, WHEEL_PINCH = 0.012;

// idle flash over every geologic unit a gem's records touch
export const FLASH = {
  PER: 4200,   // one sweep (ms)
  HOLD: 200,   // a cell stays on (ms)
  FADE: 650,   // then fades (ms)
  ALPHA: 0.38,
  WHITE: 0.55, // response colour mixed this far toward white
  RAMP: 1400,  // fade-in after landing (ms)
  JITTER: 160  // per-cell random delay (ms)
};

// v2.6.2 transitions (ms) — every change on screen eases instead of jumping; all skipped under prefers-reduced-motion
export const TR = {
  CARD: 520,     // card disc: one gem's cells reshape into the next gem's cells
  NUM: 560,      // card numbers count to the new value (on the bars' log scale), bars slide with them (CSS)
  SWAP: 300,     // words, tags, chips: fade up in
  STAGGER: 40,   // delay between neighbouring chips / tags
  ZOOM: 380,     // + / − / 맞춤 buttons, keys, double click: zoom glides
  DIM_TAU: 160,  // gems dimming / brightening when a month is picked (time constant)
  FLASH_OUT: 520 // the blinking fades out when its gem is turned off
};

// gem card: shared log scale up to this value
export const CARD_MAX = 30000;

// site pins (v2.4.0): shown once zoomed in past where the gems fade out; fade in between Z0 and Z1
// label column GAP px outside the globe, FONT px text, LH px between labels, INK leader/label colour
export const PIN = { Z0: 1.7, Z1: 2.2, GAP: 18, FONT: 11, LH: 15, LINE: 'rgba(243,242,238,0.42)', INK: '#f3f2ee', MUTE: '#8d8b88' };

// v2.7.0 (가안) story: four chapters per lit gem — ① 이름 ② 색 ③ 땅 ④ 기록 (사용자 261217 "A + B 일부", 누를 때마다 넘김)
// FLY globe glide (ms), DELAY wait before the name-place turn when a gem is picked (shards are on their way),
// ERA one old colour dictionary on the shards (ms) with MIX of it spent blending from the one before,
// PIN_Z zoom for site pins (past PIN.Z1), PIN_HOLD old sites shown before today's, CAP cluster radius (deg) for "where most faces / pins are",
// CLICK wait before an empty-globe click turns the page (a double click zooms instead)
// v2.10.5: ERA 2.2 → 4 s (사용자 261218 "간격도 4초로"; the opening summary headline holds the same 4 s)
// v2.8.1: ERA 1.5 → 2.2 s, PIN_HOLD 2.8 → 4 s, gems on the arcs 0.45× size and 0.35× brightness (사용자 261217 "조금 느리게" · "더 작고 흐리게")
export const TALE = { FLY: 1400, DELAY: 500, ERA: 4000, MIX: 420, PIN_Z: 1.15, PIN_HOLD: 4000, CAP: 30, CLICK: 260,
  // v2.8.0 (가안) the story stage: while a story is open the gems leave the orbit for two still arcs (ARC degrees either side of straight up / down,
  // on the outer ring) at SHRINK smaller and DIM dimmer, eased with time constant TAU (ms); the rings fade by RING_FADE.
  // The two stage panels sit GAP globe radii outside the globe (at 100%), left = words, right = pictures
  ARC: 40, SHRINK: 0.55, DIM: 0.65, TAU: 260, RING_FADE: 0.75, GAP: 0.16,
  // v2.8.2: a stage side whose contents would have to shrink below FIT_MIN (globe zoomed in, little room) fades out instead;
  // place-name gems hold the land in the name NAME_HOLD ms before turning to a site
  FIT_MIN: 0.5, NAME_HOLD: 2600,
  // v2.10.0: the core strip under the globe, CORE_W globe radii wide
  CORE_W: 2.2 };
