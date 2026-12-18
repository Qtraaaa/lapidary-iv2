// 한반도 미니 탭 (v2.13.0, 사용자 261218 "한국에서 나는 보석이 뭐가 있는지에 대한 미니 탭")
// Top-right "한반도" button → a small panel: ① Mindat records on the Korean peninsula for the 26 gems (gems.json kr, counts only),
// ② places named in Korean geology papers (confidence medium and up, one line each in the worker's words, docs/DATA_SOURCES.md 1-9).
// A row with a gem in the demo lights that gem on the globe.
import { GEMS } from './data.js?v=2137';

const LIT = [
  { g: 'amethyst', ko: '자수정', at: '울산 울주 언양 일대', t: '언양 화강암 안에서 나옴. 결정 아래쪽부터 무색·유백색 → 옅은 연수정 → 자수정 순으로 색띠가 바뀜', s: '언양자수정의 내포물에 관한 연구 (1988)', u: 'https://koreascience.kr/article/JAKO198825552390043.page?lang=ko' },
  { g: 'amethyst', ko: '자수정', at: '경북 울진', t: '분천 화강편마암과 자수정 페그마타이트에서 나옴. 채굴 여부는 문헌에 없음', s: '울진 코리아 자수정 유체포유물 연구', u: 'https://koreascience.kr/article/JAKO200908856864173.page' },
  { g: 'jade', ko: '옥 (연옥)', at: '강원 춘천 동부', t: '세계 최대급 연옥 광상 중 하나로 소개됨', s: 'Crystals (2023) 춘천 연옥 연구', u: 'https://www.mdpi.com/2073-4352/13/10/1468' },
  { g: 'peridot', ko: '페리도트 (감람석)', at: '제주 서귀포 신산리 해안', t: '현무암 속 맨틀 포획암으로 드물게 나옴. 보석 품질 언급은 없음', s: '제주 현무암 페리도타이트 포획암 연구', u: 'https://koreascience.kr/article/JAKO200916263470669.page?lang=ko' },
  { g: 'tourmaline', ko: '투어말린 (전기석)', at: '전북 장수 · 충북 충주의 백운석 광산', t: '광산 암석에 부분적으로 모여 있음. 보석급 언급은 없음', s: '국내 백운석 광석의 산상과 광물학적 특성 (광물학회지 2013)', u: 'https://koreascience.kr/article/JAKO201321251182844.pdf' },
  { g: null, ko: '천하석 (26종 밖)', at: '충북 단양', t: '남한의 천하석 원산지는 단양이 유일하다고 서술됨', s: '아산 시전리 유적 출토 옥기(천하석) 산지해석 (헤리티지 2006)', u: 'https://koreascience.kr/article/JAKO200671663776724.page?lang=ko' },
  { g: null, ko: '사문석 옥 (26종 밖)', at: '충남 부여', t: '춘천 연옥과 함께 국내에서 난 옥으로 언급됨', s: '조선왕조 옥책 암석학 연구 (자원환경지질 2019)', u: 'https://scholar.kyobobook.co.kr/article/detail/4010028359653' },
];
const kEsc = t => String(t ?? '-').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function initKorea() {
  const has = GEMS.filter(g => g.kr > 0).sort((a, b) => b.kr - a.kr), none = GEMS.filter(g => !(g.kr > 0)), top = has.length ? has[0].kr : 1;
  const row = g => `<li><button type="button" data-k="${g.key}"><span class="kn">${kEsc(g.ko)}</span><span class="kb2"><i style="width:${Math.max(1.5, g.kr / top * 100).toFixed(1)}%;background:${g.rep || '#8d8b88'}"></i></span><span class="kv2">${g.kr.toLocaleString()}건</span></button></li>`;
  document.querySelector('.hud.tr').insertAdjacentHTML('afterend', `<button id="krBtn" class="krb" type="button" aria-expanded="false" aria-controls="korea">한반도</button>
<div id="korea" class="korea" role="dialog" aria-label="한반도에서 나는 보석"><button type="button" class="gx" aria-label="한반도 닫기">닫기</button>
<h2>한반도에 기록이 있는 보석</h2><p class="kd">Mindat에 한반도 산지로 보고된 기록 수 · 26종 중 ${has.length}종. 보고 수이며 산출량이나 보석 품질이 아님. 이름을 누르면 지구에 켜짐</p>
<ol class="kl">${has.map(row).join('')}</ol>
<p class="kd">기록 없음 ${none.length}종 · ${none.map(g => kEsc(g.ko)).join(' · ')}</p>
<h2>문헌에 이름이 나오는 국내 산지</h2><p class="kd">국내 지질 논문에서 신뢰도 중간 이상인 서술만 한 줄로 옮김</p>
<ol class="kp">${LIT.map(x => `<li>${x.g ? `<button type="button" data-k="${x.g}">${kEsc(x.ko)}</button>` : `<b>${kEsc(x.ko)}</b>`} <span class="ka">${kEsc(x.at)}</span><p>${kEsc(x.t)}</p><small><a href="${kEsc(x.u)}" target="_blank" rel="noopener">${kEsc(x.s)}</a> · ◐ 중간</small></li>`).join('')}</ol>
<p class="kd ks">출처: mindat.org 집계(기록 수) · 각 줄의 논문. 논문 이용 조건은 미확인이라 원문은 옮기지 않음</p></div>`);
  const btn = document.getElementById('krBtn'), pn = document.getElementById('korea');
  const set = on => {
    pn.classList.toggle('on', on); btn.setAttribute('aria-expanded', on);
    if (on) { pn.scrollTop = 0; ['guide', 'more'].forEach(id => document.getElementById(id).classList.remove('on')); document.getElementById('coachHelp').setAttribute('aria-expanded', false); document.getElementById('moreBtn').setAttribute('aria-expanded', false) }
  };
  btn.onclick = () => set(!pn.classList.contains('on'));
  pn.querySelector('.gx').onclick = () => { set(false); btn.focus() };
  pn.addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const t = document.getElementById('t-' + b.dataset.k); if (!t) return;
    if (t.getAttribute('aria-pressed') !== 'true') t.click(); set(false);
  });
  ['coachHelp', 'moreBtn'].forEach(id => document.getElementById(id).addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && pn.classList.contains('on')) { set(false); e.preventDefault() } });
}
