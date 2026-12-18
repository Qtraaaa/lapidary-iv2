// ⑤ 기록 데이터 (v2.12.0, 사용자 261218 "선택한 보석에 대한 기록 데이터를 볼 수 있는 탭 · 지구본 다음 화면으로 트랜지션 · 쓰이지 않던 데이터를 여기에 담기")
// After ④ the globe steps aside and the lit gem's sheet slides in: every number and line on the globe screens plus the ones the globe
// never showed (all countries, rock families of the record faces, survey colour families, the whole timeline, site pins, second checks).
// Only values already cleared for the page (docs/DATA_SOURCES.md): Mindat as counts, story.json lines with their sources, Wikipedia coordinates.
// A second shView lays all 26 gems side by side; a row there switches the lit gem.
import { GEMS, STORY, SITES, SHEET } from './data.js?v=2127';
import { reduce } from './state.js?v=2127';

const shEsc = t => String(t ?? '-').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const shNf = v => v == null || v === '' ? '-' : Number(v).toLocaleString();
const shPct = (v, t) => t ? `${(v / t * 100).toFixed(v / t < .1 ? 1 : 0)}%` : '-';
const shCF = { h: '● 높음', m: '◐ 중간', l: '○ 낮음' };
const shYTxt = y => y < 0 ? `기원전 ${(-y).toLocaleString()}년` : y < 1000 ? `서기 ${y}년` : `${y}년`;
const shST = { historic: '옛 산지', active: '지금', unknown: '미상' };
const shMainEnv = d => d && d.l && d.l.st ? (d.l.st.find(([, p]) => p) || d.l.st[0] || ['-'])[0] : '-';
let shEl = null, shG = null, shView = 'g', shSortK = 'recs', shSortD = -1, shSwitching = false, shOnBack = null;

export const sheetOn = () => document.body.classList.contains('sheet');
export const sheetSwitching = () => shSwitching;

function shBuild() {
  document.body.insertAdjacentHTML('beforeend', `<section id="sheet" class="sheet" role="region" aria-label="⑤ 기록 데이터" aria-hidden="true">
<header class="shH"><div class="shT"><p class="shK">⑤ 기록 데이터</p><h2></h2><p class="shD">지구 화면에 나온 숫자와 문장, 그리고 지구 화면에 다 싣지 못한 기록을 표로 모음. 모든 값 옆에 출처를 붙임</p></div>
<nav class="shN" aria-label="보기"><button type="button" data-v="g" aria-pressed="true">이 보석</button><button type="button" data-v="all" aria-pressed="false">26종 비교</button><button type="button" class="shX">← 지구로</button></nav></header>
<div class="shB" tabindex="0"></div></section>`);
  shEl = document.getElementById('sheet');
  shEl.querySelector('.shX').onclick = () => shBack();
  shEl.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { shView = b.dataset.v; shRender() });
  shEl.addEventListener('click', e => {
    const h = e.target.closest('th[data-k]'); if (h) { const k = h.dataset.k; shSortD = shSortK === k ? -sortD : (k === 'ko' ? 1 : -1); shSortK = k; shRender(); return }
    const r = e.target.closest('tr[data-key]'); if (r) shPick(r.dataset.key);
  });
  shEl.addEventListener('keydown', e => { const r = e.target.closest('tr[data-key]'); if (r && (e.key === 'Enter' || e.key === ' ')) { shPick(r.dataset.key); e.preventDefault() } });
  addEventListener('keydown', e => {
    if (!sheetOn() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' || e.key === 'ArrowLeft') { shBack(); e.preventDefault(); e.stopImmediatePropagation() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation() }
  }, true);
}

// a row in the 26-gem table lights that gem (through its hidden toggle) and keeps the sheet open on it
function shPick(key) {
  if (shG && key === shG.key) { shView = 'g'; shRender(); return }
  const b = document.getElementById('t-' + key); if (!b) return;
  shSwitching = true; b.click(); shSwitching = false;
  const g = GEMS.find(x => x.key === key); if (g) { shG = g; shView = 'g'; shRender(); shEl.querySelector('.shB').scrollTop = 0 }
}
function shBack() { const f = shOnBack; sheetClose(); if (f) f() }

export function sheetOpen(g, backFn) {
  if (!shEl) shBuild(); shG = g; shOnBack = backFn || null; shView = 'g'; shRender();
  shEl.setAttribute('aria-hidden', 'false'); document.body.classList.add('sheet');
  shEl.querySelector('.shB').scrollTop = 0;
  setTimeout(() => shEl.querySelector('.shX').focus({ preventScroll: true }), reduce ? 0 : 450);
}
export function sheetClose() {
  if (!shEl || !sheetOn()) return;
  document.body.classList.remove('sheet'); shEl.setAttribute('aria-hidden', 'true');
  if (shEl.contains(document.activeElement)) document.activeElement.blur();
}

function shRender() {
  if (!shEl || !shG) return;
  shEl.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === shView));
  shEl.querySelector('h2').innerHTML = shView === 'g'
    ? `${shEsc(shG.ko)} <small>${shEsc(shG.key)}${shG.bm ? ` · ${shG.bm}월 탄생석` : ''}</small>`
    : `26종 비교 <small>머리글을 누르면 정렬 · 줄을 누르면 그 보석으로</small>`;
  shEl.querySelector('.shB').innerHTML = shView === 'g' ? shGemHTML(shG) : shAllHTML();
}

// ---- one gem
const shSec = (n, t, body, src) => `<section class="sc"><h3><em>${n}</em>${t}</h3>${body}${src ? `<p class="src">${src}</p>` : ''}</section>`;
const shKv = rows => `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
const shBars = (rows, tot, cls = '') => `<ol class="bars ${cls}">${rows.map(([k, v, c]) => `<li><span class="bk">${shEsc(k)}</span><span class="bb"><i style="width:${tot ? Math.max(.6, v / tot * 100).toFixed(1) : 0}%${c ? `;background:${c}` : ''}"></i></span><span class="bv">${shNf(v)} <s>${shPct(v, tot)}</s></span></li>`).join('')}</ol>`;
const shTwo = (a, b) => a == null ? '-' : `${Object.entries(a).map(([k, v]) => `${k} ${v}`).join(' · ')}`;
const shHUEC = { '빨강': '#d0473f', '분홍': '#e07aa5', '주황·갈색': '#c9824a', '노랑': '#d9c34a', '초록': '#4f9d63', '청록': '#3fb6a8', '파랑': '#4a7fd0', '보라': '#8a5cc9', '회색·흰색': '#b8b6b2', '어두운 색': '#4a4a50' };

function shGemHTML(g) {
  const d = STORY[g.key] || {}, s = SHEET[g.key] || {}, n = d.n || {}, c = d.c || {}, l = d.l || {}, r = d.r || {};
  const pl = n.pl, ch = n.ch || [];
  const nameS = shSec('①', '이름이 온 곳', shKv([
    ['이름의 뜻', shEsc(g.name && g.name !== '-' ? g.name : '-')],
    ['설명', shEsc(n.t)],
    ['이름이 거쳐 온 말', ch.length ? `<ol class="chain">${ch.map(([w, m]) => `<li><b>${shEsc(w)}</b> <i>${shEsc(m || '-')}</i></li>`).join('')}</ol>` : '-'],
    ['이름 속 땅', pl ? `${shEsc(pl.ko)} · 그 ${shEsc(pl.unit || '땅')}의 ${shEsc(g.ko)} 기록 <b>${shNf(pl.rec)}</b>건 / 전체 ${shNf(pl.tot)}건${pl.rank ? ` · 나라별 ${pl.rank}위` : ''}` : '이름에 땅 이름이 없음'],
    ['어원 2차 대조', s.ety2 ? shEsc(shTwo(s.ety2)) : '-'],
  ]), `근거 ${shEsc(n.s)} · 신뢰도 ${shCF[n.c] || '-'}${pl && pl.url ? ` · 땅 좌표 <a href="${shEsc(pl.url)}" target="_blank" rel="noopener">위키백과</a>` : ''}`);
  const hue = s.hue, er = c.er || [];
  const colS = shSec('②', '이름이 가리킨 색', shKv([
    ['2010 색 설문', g.n ? `‘${shEsc(g.ko)}’ 이름에 사람들이 고른 색 <b>${shNf(g.n)}</b>개` : '설문에 이 이름이 없음 · 원판은 작업자가 고른 임의 색'],
    ['설문 색의 계열', hue ? shBars(hue.map(([k, v]) => [k, v, shHUEC[k]]), 100, 'pc') : '-'],
    ['옛 색 사전', er.length ? `<table class="tb dict"><tbody>${er.map(([y, nm, cs]) => `<tr><td>${y}</td><td>${shEsc(nm)}</td><td>${cs.map(([t, hx]) => `<span class="sw"><i style="background:${shEsc(hx)}"></i>${shEsc(t)}</span>`).join('')}</td></tr>`).join('')}</tbody></table>` : (c.hs ? '5권 어디에도 이 이름의 색이 없음' : '-')],
    ['색의 원인', shEsc(c.t)],
  ]), `설문 xkcd Color Survey (Randall Munroe, 2010) · 계열은 응답 색을 색상각으로 나눈 작업자 집계 · 옛 색 사전 ISCC-NBS 정리본 · 색의 원인 ${shEsc(c.s)} ${shCF[c.c] || ''}`);
  const envS = shSec('③', '생기는 환경', shKv([
    ['생성 환경', (l.st || []).length ? l.st.map(([t, p]) => p ? `<b>${shEsc(t)}</b>` : shEsc(t)).join(' · ') : '-'],
    ['설명', shEsc(l.t)],
    ['필요한 원소', (l.el || []).length ? l.el.map(shEsc).join(' · ') : '-'],
  ]), `근거 ${shEsc(l.s)} · 신뢰도 ${shCF[l.c] || '-'} · 굵은 글씨가 주 환경`);
  const tot = g.ctot || 0, famT = (s.fam || []).reduce((a, [, v]) => a + v, 0);
  const landS = shSec('땅', '산지 기록 (Mindat 집계)', `<div class="kpi">${[
    ['전체 기록', tot], ['좌표 있는 기록', g.recs], ['기록 있는 나라', s.ncty], ['나라를 알 수 없음', s.unk], ['한반도', g.kr],
  ].map(([k, v]) => `<p><b>${shNf(v)}</b><span>${k}</span></p>`).join('')}</div>
<h4>기록이 많은 나라 · 상위 ${(s.cty || []).length}곳 (전체 기록 대비)</h4>${(s.cty || []).length ? shBars(s.cty, tot) : '<p class="none">나라별 기록 없음</p>'}
<h4>좌표 있는 기록이 든 지질 면의 계열</h4>${famT ? shBars(s.fam, famT) : `<p class="none">${s.sea ? '바다 면에만 기록됨(진주·산호)' : '지질 면에 든 기록 없음'}</p>`}`,
    'mindat.org (Ralph et al.) 산지 기록을 나라별·면별로 센 숫자만 씀 · 기록은 보고 수이며 산출량이 아님 · 지질 면 Macrostrat (CC BY 4.0), 계열은 작업자 분류');
  const tl = r.tl || [];
  const recS = shSec('④', '기록의 역사', tl.length ? `<table class="tb tl"><thead><tr><th>해</th><th>사건</th><th>출처</th><th>신뢰도</th></tr></thead><tbody>${tl.map(([y, cf, ev, src]) => `<tr><td>${shYTxt(y)}</td><td>${shEsc(ev)}</td><td>${shEsc(src)}</td><td>${shCF[cf] || '-'}</td></tr>`).join('')}</tbody></table>` : '<p class="none">연표에 남은 기록 없음</p>',
    `연표 2차 대조 ${s.tl2 ? shEsc(shTwo(s.tl2)) : '-'} · 신뢰도 높음·중간만 실음`);
  const pins = s.pins || [];
  const pinS = shSec('핀', '산지 핀', pins.length ? `<table class="tb pins"><thead><tr><th>산지</th><th>구분</th><th>좌표</th><th>출처</th></tr></thead><tbody>${pins.map(p => `<tr><td>${shEsc(p.n)}</td><td>${shST[p.s] || '-'}</td><td>${p.lat}, ${p.lng}</td><td><a href="${shEsc(p.src)}" target="_blank" rel="noopener">위키백과</a></td></tr>`).join('')}</tbody></table>` : '<p class="none">좌표가 확인된 산지 핀 없음</p>',
    '좌표는 위키백과(CC BY-SA 4.0) 문서 좌표 · 지구 화면에서 크게 확대하면 보임');
  return `<div class="grid">${nameS}${colS}${envS}${recS}</div><div class="grid">${landS}${pinS}</div>`;
}

// ---- all 26
const shCOLS = [['ko', '보석'], ['bm', '탄생월'], ['n', '설문 응답'], ['ctot', '전체 기록'], ['recs', '좌표 있는 기록'], ['ncty', '나라 수'], ['top', '기록 1위 나라'], ['kr', '한반도'], ['tl', '연표'], ['pins', '산지 핀'], ['env', '주 생성 환경']];
function shRowOf(g) {
  const s = SHEET[g.key] || {}, d = STORY[g.key] || {}, t = (g.cty || [])[0];
  return { key: g.key, ko: g.ko, bm: g.bm || 0, n: g.n || 0, ctot: g.ctot || 0, recs: g.recs || 0, ncty: s.ncty || 0, top: t ? t[1] / (g.ctot || 1) : 0, topT: t ? `${t[0]} ${shPct(t[1], g.ctot)}` : '-',
    kr: g.kr || 0, tl: ((d.r || {}).tl || []).length, pins: (s.pins || []).length, env: shMainEnv(d) };
}
function shAllHTML() {
  const rows = GEMS.map(shRowOf).sort((a, b) => { const x = a[shSortK], y = b[shSortK]; return (typeof x === 'string' ? x.localeCompare(y, 'ko') : x - y) * shSortD });
  const cell = (r, k) => k === 'ko' ? `<b>${shEsc(r.ko)}</b>` : k === 'bm' ? (r.bm ? `${r.bm}월` : '-') : k === 'top' ? shEsc(r.topT) : k === 'env' ? shEsc(r.env) : k === 'n' && !r.n ? '<s>없음</s>' : shNf(r[k]);
  return `<div class="tw"><table class="tb all"><thead><tr>${shCOLS.map(([k, t]) => `<th data-k="${k}" aria-sort="${shSortK === k ? (shSortD > 0 ? 'ascending' : 'descending') : 'none'}" tabindex="0">${t}${shSortK === k ? (shSortD > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
<tbody>${rows.map(r => `<tr data-key="${r.key}" tabindex="0"${shG && r.key === shG.key ? ' class="me" aria-current="true"' : ''}>${shCOLS.map(([k]) => `<td>${cell(r, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p class="src">설문 xkcd Color Survey (2010) · 기록 mindat.org 집계(보고 수, 산출량 아님) · 연표·생성 환경 출처는 각 보석 시트 · 산지 핀 위키백과 좌표 · 탄생월 Jewelers of America</p>`;
}
