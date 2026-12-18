// Shared mutable state: the view (V), the layout (L) and what is going on (S)
import { LON0, LAT0 } from './config.js';

export const cv = document.getElementById('stage'), ctx = cv.getContext('2d');
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// focus = shell lifted outermost (-1 none), e = shells spread 0..1 (ex = its target), lon0/lat0 = globe rotation, z = zoom
export const V = { focus: -1, e: 0, ex: 0, lon0: LON0 * Math.PI / 180, lat0: LAT0 * Math.PI / 180, z: 1 };
// layout, filled by layout(): W H dpr, globe R0 gR gx gy, gem gr0 gr, label size lab, smallest shard minf, flat-map frame ms mx my
export const L = {};
// order = lit gems in the order they were turned on (later on top), last = gem shown in the card, flash = flashing gem
// month = picked birth month (0 none, 1..12, 13 = non-birthstones)
// v2.7.0: pal = old-dictionary colours on the shards (② 색), pinGrp / pinK = which site pins lead in ④ 기록 ('old' | 'now') and how far eased in
// v2.8.0: taleOn = a story is open, tale = how far the gems have stepped back to their arcs (0..1, eased in gems.js place)
export const S = { order: [], last: null, flash: null, hover: null, month: 0, pal: null, pinGrp: null, pinK: null, taleOn: false, tale: 0, stageVis: false };
