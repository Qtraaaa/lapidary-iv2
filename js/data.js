// Data: facets.json (map faces) + gems.json + sites.json (site pins) + story.json (v2.7.0 four chapters), or window.LAPIDARY_DATA when the page carries its data inline (standalone file)
import { ORDER, NL } from './config.js?v=2129';

export let MAP, GEMS, SITES = [], STORY = {}, SHEET = {};
// face grey levels (seeded, fixed): land by rock family, sea darker; RANK = face family -> shell index, LAYER = shell -> land faces
export let greyV, seaV, RANK, LAYER;

export async function load() {
  try {
    const D = window.LAPIDARY_DATA;
    [MAP, GEMS] = D ? [D.map, D.gems] : await Promise.all([fetch('facets.json').then(r => r.json()), fetch('gems.json').then(r => r.json())]);
  } catch (e) { return false }
  // pins are optional: the demo still runs without them
  try { SITES = window.LAPIDARY_DATA ? (window.LAPIDARY_DATA.sites || []) : await fetch('sites.json').then(r => r.ok ? r.json() : []) } catch (e) { SITES = [] }
  // story chapters are optional too: without them the card shows the chapter frame empty ('-')
  try { STORY = window.LAPIDARY_DATA ? (window.LAPIDARY_DATA.story || {}) : await fetch('story.json').then(r => r.ok ? r.json() : {}) } catch (e) { STORY = {} }
  // v2.12.0 ⑤ 기록 데이터 (sheet.json, pipeline/build_sheet.py): optional, the sheet shows '-' without it
  try { SHEET = window.LAPIDARY_DATA ? (window.LAPIDARY_DATA.sheet || {}) : await fetch('sheet.json').then(r => r.ok ? r.json() : {}) } catch (e) { SHEET = {} }
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  greyV = MAP.ff.map(fi => Math.round(255 * (0.115 + fi * 0.007 + rnd() * 0.03)));
  seaV = MAP.sea.map(() => Math.round(255 * (0.062 + rnd() * 0.022)));
  RANK = MAP.fam.map(f => ORDER.indexOf(f));
  LAYER = []; for (let k = 0; k < NL; k++) LAYER.push([]); MAP.ff.forEach((fi, i) => LAYER[RANK[fi]].push(i));
  return true;
}
