// 리포트 공용 구역(2026-12-10~): 구글 = 서치콘솔 매일 수집(_공용/gsc-pull.mjs → 측정/서치콘솔/<날짜>.json), Claude = 주 1회 측정(claude-check.mjs)
// 주간·월간·통합 리포트가 같이 쓴다. 읽기만 한다.
import fs from 'node:fs';
import path from 'node:path';
import { PROJ, QUERIES, readRows, makeCell, readResult, esc, md, addDays } from './lib.mjs';
import { bars, n } from './charts.mjs';

export const GSC_DIR = path.join(PROJ, '측정', '서치콘솔');
export const GSC_LONG_DIR = path.join(GSC_DIR, '90일'); // 기간을 90일로 길게 받은 것(통합 리포트 — 운영 첫날부터 보기)
const norm = s => String(s).replace(/\s+/g, '').toLowerCase();

// 서치콘솔 수집 파일(날짜순, 수집 실패 제외)
const readPulls = (dir, upTo) => !fs.existsSync(dir) ? [] : fs.readdirSync(dir).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && (!upTo || f.slice(0, 10) <= upTo)).sort()
  .map(f => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (_) { return null; } })
  .filter(p => p && !p.error && Array.isArray(p.days) && p.days.length && p.totals);
export const gscPulls = (upTo) => readPulls(GSC_DIR, upTo);
export const gscLatest = (upTo) => gscPulls(upTo).pop() || null;
export const gscLongLatest = (upTo) => readPulls(GSC_LONG_DIR, upTo).pop() || null;
const spanDays = t => Math.round((Date.parse(t.to) - Date.parse(t.from)) / 864e5) + 1;

// 일별 노출·클릭: 운영 초기 수동 기록(측정/서치콘솔.json, 10/28~11/7) < 90일 수집 < 매일 28일 수집(같은 날은 뒤 수집이 이긴다 — 서치콘솔은 2~3일 뒤 숫자를 고친다)
export function gscDaily(upTo) {
  const m = new Map();
  try {
    const old = JSON.parse(fs.readFileSync(path.join(PROJ, '측정', '서치콘솔.json'), 'utf8')); const y = (old.from || '2026').slice(0, 4);
    for (const [d, clicks, imp] of old.daily || []) { const iso = `${y}-${d.slice(0, 2)}-${d.slice(3, 5)}`; m.set(iso, { d: iso, clicks, imp, pos: null, manual: true }); }
  } catch (_) { /* 없음 */ }
  for (const p of [...readPulls(GSC_LONG_DIR, upTo), ...gscPulls(upTo)].sort((x, y) => (x.pulledAt || x.date).localeCompare(y.pulledAt || y.date))) for (const x of p.days) m.set(x.d, x);
  const l = [...m.values()].filter(x => !upTo || x.d <= upTo).sort((a, b) => a.d.localeCompare(b.d));
  const first = l.findIndex(x => x.imp > 0); return first > 0 ? l.slice(first) : l; // 속성 등록 전 0인 날은 뺀다
}
const sum = (l, k) => l.reduce((a, x) => a + (x[k] || 0), 0);
export const gscRange = (daily, from, to) => { const l = daily.filter(x => x.d >= from && x.d <= to); return { days: l.length, imp: sum(l, 'imp'), clicks: sum(l, 'clicks') }; };

// 관리 검색어(QUERIES)별 노출·클릭·평균 순위(수집 기간 기준)
export function gscTracked(p) {
  return QUERIES.map(k => ({ k, q: (p.queries || []).find(x => norm(x.name) === norm(k)) || null }));
}

// 리포트 구역(제목 h2는 부르는 쪽에서). upTo = 리포트 날짜. whole = 운영 첫날부터(90일 수집이 있으면 그걸로 표·합계)
export function gscSection(upTo, { chartFrom = null, whole = false, keep = true } = {}) {
  const p = gscLatest(upTo), L = whole ? gscLongLatest(upTo) : null, P = p || L, Q = L || p;
  if (!P) return '<p class="muted">서치콘솔 수집 기록이 아직 없습니다(매일 측정에서 수집, 숫자는 2~3일 늦게 채워짐).</p>';
  const daily = gscDaily(upTo); const last = P.totals.to; const wd = spanDays(P.totals);
  const w1 = gscRange(daily, addDays(last, -6), last), w0 = gscRange(daily, addDays(last, -13), addDays(last, -7));
  const tr = gscTracked(Q), on = tr.filter(x => x.q);
  const pct = (a, b) => b ? `${a >= b ? '+' : ''}${Math.round((a - b) / b * 100)}%` : '-';
  const series = daily.filter(x => (!chartFrom || x.d >= chartFrom) && x.d <= last);
  const maxDay = series.reduce((a, x) => (x.imp > (a ? a.imp : -1) ? x : a), null);
  const chart = bars(series.map(x => [md(x.d), x.imp]), { h: 140, labelEvery: Math.max(1, Math.ceil(series.length / 12)), hi: [maxDay && md(maxDay.d), md(last)].filter(Boolean) });
  const top = (Q.queries || []).filter(x => !QUERIES.some(k => norm(k) === norm(x.name))).sort((a, b) => b.imp - a.imp || b.clicks - a.clicks).slice(0, 8);
  const posCell = (v) => v == null || Number.isNaN(v) ? '-' : v <= 3 ? `<b class="up">${Math.round(v * 10) / 10}위</b>` : `${Math.round(v * 10) / 10}위`;
  const qWin = Q === L ? `운영 후 전체 ${md(daily[0].d)}~${md(last)}` : `최근 ${wd}일`;
  const kpi = L && p ? `<div><b>${n(L.totals.imp)}회</b><span>구글 검색 노출 — 운영 후 전체<br>(${md(daily[0].d)}~${md(last)})</span></div>
<div><b>${n(L.totals.clicks)}회</b><span>검색 클릭 — 운영 후 전체<br>평균 순위 ${L.totals.pos ?? '-'}위</span></div>
<div><b>${n(p.totals.imp)}회 · ${n(p.totals.clicks)}회</b><span>최근 ${wd}일(${md(p.totals.from)}~${md(last)})<br>노출 · 클릭</span></div>
<div><b>${p.totals.pos ?? '-'}위</b><span>최근 ${wd}일 평균 게재 순위</span></div>`
    : `<div><b>${n(P.totals.imp)}회</b><span>구글 검색 노출(최근 ${wd}일, ${md(P.totals.from)}~${md(last)})</span></div>
<div><b>${n(P.totals.clicks)}회</b><span>검색 클릭 · CTR ${P.totals.ctr}%</span></div>
<div><b>${P.totals.pos ?? '-'}위</b><span>평균 게재 순위</span></div>
<div><b>${on.length}/${QUERIES.length}개</b><span>관리 검색어 중 구글 노출 기록이 있는 것</span></div>`;
  const manual = daily.some(x => x.manual && (!chartFrom || x.d >= chartFrom));
  return `<div${keep ? ' style="page-break-inside:avoid"' : ''}><div class="kpi">${kpi}</div>
<p class="small">최근 7일(${md(addDays(last, -6))}~${md(last)}) 노출 <b>${n(w1.imp)}회</b>·클릭 ${w1.clicks}회 — 그 전 7일(노출 ${n(w0.imp)}회·클릭 ${w0.clicks}회) 대비 노출 ${pct(w1.imp, w0.imp)}.${Q === L ? ` 관리 검색어 ${QUERIES.length}개 중 ${on.length}개가 운영 후 구글에 한 번 이상 노출됐습니다.` : ''}</p>
<div class="chart"><h3>구글 검색 일별 노출(회)</h3>${chart}</div></div>
<div class="two">
<div><table class="small"><tr><th>관리 검색어 <span class="muted">(${qWin})</span></th><th class="c">노출</th><th class="c">클릭</th><th class="c">평균 순위</th></tr>${tr.map(x => `<tr><td>${esc(x.k)}</td>${x.q ? `<td class="c">${n(x.q.imp)}</td><td class="c">${x.q.clicks || ''}</td><td class="c">${posCell(x.q.pos)}</td>` : '<td class="c muted" colspan="3">노출 기록 없음</td>'}</tr>`).join('')}</table></div>
<div><table class="small"><tr><th>그 밖에 노출 많은 검색어</th><th class="c">노출</th><th class="c">클릭</th><th class="c">순위</th></tr>${top.map(x => `<tr><td>${esc(x.name)}</td><td class="c">${n(x.imp)}</td><td class="c">${x.clicks || ''}</td><td class="c">${posCell(x.pos)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">없음</td></tr>'}</table></div>
</div>
<p class="small muted">출처: 구글 서치콘솔 실적(웹 검색, ${md(P.date)} 수집). 구글이 검색 결과에서 퀵서비스다.kr을 보여 준 횟수(노출)와 누른 횟수(클릭)를 구글이 직접 집계한 값입니다. 숫자는 2~3일 늦게 채워지고(최신 집계일 ${md(last)}), 개인정보 보호로 드문 검색어는 검색어 표에서 빠집니다.${manual ? ' 일별 그래프의 운영 초기 일부는 서치콘솔에서 옮겨 적은 기록입니다.' : ''}</p>`;
}

// 주(월요일 시작)별 구글 노출 합계 — 통합 리포트 주별 표용
export const gscWeek = (daily, mon) => gscRange(daily, mon, addDays(mon, 6));

// Claude 주 1회 측정 — 가장 최근 측정일과 그 결과
export function claudeLatest(upTo) {
  const rows = readRows(upTo).filter(r => r.engine === 'claude' && !r.blocked && !r.error);
  const dates = [...new Set(rows.map(r => r.date))].sort();
  return { last: dates.pop() || null, prev: dates.pop() || null, cell: makeCell(readRows(upTo)) };
}
// compact: 표에는 노출·언급이 있는 검색어만, 나머지는 한 줄로(통합 리포트용)
export function claudeSection(upTo, { compact = false } = {}) {
  const { last, prev, cell } = claudeLatest(upTo);
  const SWITCH = '2026-12-10'; // 이날부터 주 1회(API 웹 검색 또는 사용자 브라우저 직접 질문)
  if (!last || last < SWITCH) {
    const old = last ? QUERIES.map(q => cell(last, 'claude', q)).filter(Boolean) : [];
    return `<p class="small">Claude는 12/10부터 주 1회 측정합니다(claude.ai 화면이 11/20부터 측정용 브라우저에 확인 화면을 띄워 매일 측정이 막힘, 우회하지 않음). 새 방식 첫 측정 결과가 아직 없습니다.${last ? ` 예전 매일 측정의 마지막 유효 결과는 ${md(last)}: 답변 ${old.length}개 중 퀵서비스다.kr 노출 ${old.filter(r => r.site).length} · 상호·번호 ${old.filter(r => r.brand && !r.site).length}.` : ''}</p>`;
  }
  const res = readResult(last).filter(x => x.engine === 'claude');
  const method = (res.find(x => x.url) || {}).url || '';
  const list = QUERIES.map(q => ({ q, c: cell(last, 'claude', q), p: prev ? cell(prev, 'claude', q) : null, r: res.find(x => x.query === q) }));
  const v = list.filter(x => x.c);
  const mark = (c) => !c ? '<span class="muted">미측정</span>' : c.site ? '<span class="ok">● .kr 노출</span>' : c.brand ? '<span class="warn">△ 상호·번호</span>' : '<span class="muted">— 없음</span>';
  return `<p class="small">${md(last)} 측정${method ? `(${esc(method)})` : ''}: 유효 답변 <b>${v.length}개</b> · 퀵서비스다.kr 노출 <b>${v.filter(x => x.c.site).length}</b> · 상호·대표번호만 <b>${v.filter(x => x.c.brand && !x.c.site).length}</b>${prev ? ` — 직전 측정 ${md(prev)}에는 노출 ${list.filter(x => x.p && x.p.site).length} · 상호·번호 ${list.filter(x => x.p && x.p.brand && !x.p.site).length}` : ''}.</p>
<table class="small"><tr><th>검색어</th><th class="c">결과</th><th>답변에 달린 출처</th></tr>${(compact ? list.filter(x => x.c && (x.c.site || x.c.brand)) : list).map(x => `<tr><td>${esc(x.q)}</td><td class="c">${mark(x.c)}</td><td class="small">${esc(((x.c && x.c.domains) || []).slice(0, 4).join(', ')) || '<span class="muted">-</span>'}</td></tr>`).join('')}</table>
${compact ? (rest => rest.length ? `<p class="small">나머지 ${rest.length}개 검색어(${rest.map(x => esc(x.q)).join('·')}): 퀵서비스다.kr·상호·대표번호 없음. 자주 달린 출처 — ${esc([...rest.flatMap(x => (x.c && x.c.domains) || []).reduce((m, d) => m.set(d, (m.get(d) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([d, k]) => `${d} ${k}회`).join(', ') || '없음')}</p>` : '')(list.filter(x => !(x.c && (x.c.site || x.c.brand)))) : ''}
<p class="small muted">claude.ai 화면은 11/20부터 측정용 브라우저에 확인 화면이 떠 매일 측정이 막혔고(우회하지 않음), 12/10부터 주 1회 ${method.startsWith('API') ? 'Claude API 웹 검색' : '사용자 브라우저에서 직접 질문'}으로 잽니다. 「● .kr 노출」은 답변 본문이나 출처에 퀵서비스다.kr이 나온 경우입니다.</p>`;
}
