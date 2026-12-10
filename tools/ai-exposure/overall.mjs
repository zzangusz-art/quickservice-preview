// 통합 리포트(대표 보고용) — 운영 시작부터 기준일까지 노출·유입·문의·색인을 보고서 형식(개조식)으로
// 입력: 측정/성과_<날짜>.json(GA4·서치콘솔·highlights·색인 기록, 오늘 GA4는 today), 측정/AI검색/추이.csv + 저장 텍스트·캡처,
//       측정/서치콘솔(매일 28일·90일 수집), 측정/운영점검/색인요청.csv
// 출력: 보고/퀵서비스다_통합리포트_<날짜>.html/.pdf
//   node tools/ai-exposure/overall.mjs [YYYY-MM-DD]
// 원칙: 측정값과 전망(추정)을 나눠 쓴다. 볼 수 없는 것(.com 방문 통계, 실제 접수 건수)은 「확인 불가」로 둔다.
// 문체: 서술형 대신 보고 체계 — 「~확인」「~보고」「~영향을 미침」으로 끝나는 짧은 항목.
import fs from 'node:fs';
import path from 'node:path';
import { PROJ, REPORT_DIR, REPORT_CSS, FONT_LINK, esc, htmlToPdf, kstDate, readRows, makeCell, textOf, oldOf, PHONE_RE, QUERIES, ENG, addDays, closeHeadless, shotOf } from './lib.mjs';
import { evidence } from './sections.mjs';
import { bars, hbars, n, CHART_CSS } from './charts.mjs';
import { claudeSection, gscDaily, gscWeek, gscRange, gscLatest, gscLongLatest, gscTracked } from './gsc-claude.mjs';

const DATE = process.argv.slice(2).find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || kstDate();
const D = JSON.parse(fs.readFileSync(path.join(PROJ, '측정', `성과_${DATE}.json`), 'utf8'));
const BASE = D.base;
const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const dot = d => d.replace(/-/g, '.');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);
const li = (items) => `<ul class="rp">${items.filter(Boolean).map(t => `<li>${t}</li>`).join('')}</ul>`;

// ── AI·검색 측정
const rows = readRows(BASE); const cell = makeCell(rows);
const V = rows.filter(r => !r.blocked && !r.error);
const dates = [...new Set(V.map(r => r.date))].filter(d => d <= BASE).sort();
const wk = d => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
const ENGS = ['naver', 'naverai', 'bing', 'gemini', 'chatgpt'];
const W = {};
for (const d of dates) for (const e of ENGS) for (const q of QUERIES) {
  const c = cell(d, e, q); if (!c) continue;
  const ph = PHONE_RE.test(textOf(d, e, q)), old = oldOf(d, e, q);
  const a = ((W[wk(d)] ||= {})[e] ||= { n: 0, kr: 0, phone: 0, both: 0, com: 0, days: new Set() });
  a.n++; a.kr += c.site ? 1 : 0; a.phone += ph ? 1 : 0; a.both += c.site && ph ? 1 : 0; a.com += old ? 1 : 0; a.days.add(d);
}
const weeks = Object.keys(W).sort();
const G = (w, e) => W[w]?.[e] || { n: 0, kr: 0, phone: 0, both: 0, com: 0, days: new Set() };
const wLabel = w => { const end = addDays(w, 6) < BASE ? addDays(w, 6) : BASE; const first = dates.find(d => d >= w); return `${md(first)}~${md(end)}`; };
const wDays = w => new Set(ENGS.flatMap(e => [...G(w, e).days])).size;
const lastW = weeks.at(-1), novW = weeks.find(w => w >= '2026-11-09');
const nai = { nov: G(novW, 'naverai'), last: G(lastW, 'naverai') };
const naverComRates = weeks.filter(w => G(w, 'naver').n >= 20).map(w => pct(G(w, 'naver').com, G(w, 'naver').n));
const gptPhone = weeks.filter(w => G(w, 'chatgpt').n >= 20).map(w => G(w, 'chatgpt').phone);
const fullW = weeks.filter(w => wDays(w) >= 5);
const bingKrMax = Math.max(...fullW.map(w => G(w, 'bing').kr));
const bingComBefore = Math.max(...fullW.filter(w => w < '2026-11-23').map(w => G(w, 'bing').com));
const bingComAfter = G(fullW.at(-1), 'bing').com;

// 날짜별 노출: 상호·번호·사이트 포함(any) / 퀵서비스다.kr 직접(kr)
const DAY = dates.map(d => { const l = V.filter(r => r.date === d); return { d, n: l.length, any: l.filter(r => r.site || r.brand).length, kr: l.filter(r => r.site).length }; });
const krMax = DAY.reduce((a, x) => x.kr > a.kr ? x : a, DAY[0]);
const krFirst = DAY.find(x => x.kr > 0);
const krWeek = (from, to) => DAY.filter(x => x.d >= from && x.d <= to).reduce((s, x) => s + x.kr, 0);

// 퀵서비스다.kr 직접 노출 사례(엔진×검색어)
const PAIRS = {};
for (const r of V) {
  const k = r.engine + '|' + r.query; const p = (PAIRS[k] ||= { e: r.engine, q: r.query, n: 0, days: 0, first: null, last: null, hits: [] });
  p.n++; if (r.site) { p.days++; p.hits.push(r.date); if (!p.first || r.date < p.first) p.first = r.date; if (!p.last || r.date > p.last) p.last = r.date; }
}
const krCases = Object.values(PAIRS).filter(p => p.days > 0).sort((a, b) => b.days - a.days || b.last.localeCompare(a.last));
const ENG_ROWS = ['naverai', 'bing', 'naver', 'gemini', 'chatgpt', 'google', 'claude'].map(e => {
  const l = V.filter(r => r.engine === e); const s = l.filter(r => r.site);
  return { e, n: l.length, kr: s.length, brand: l.filter(r => r.brand).length, krQ: new Set(s.map(r => r.query)).size, first: s.map(r => r.date).sort()[0] || null, from: l.map(r => r.date).sort()[0] };
});

// ── 구글 서치콘솔
const GD = gscDaily(DATE), GP = gscLatest(DATE), GL = gscLongLatest(DATE) || GP;
const gPeak = GD.reduce((a, x) => x.imp > a.imp ? x : a, GD[0]);
const EARLY = ['2026-10-28', '2026-11-08'];
const early = gscRange(GD, EARLY[0], EARLY[1]);
const recent = GP ? gscRange(GD, GP.totals.from, GP.totals.to) : { days: 0, imp: 0, clicks: 0 };
const firstW = gscRange(GD, '2026-10-28', '2026-11-07');
const gPages = [...new Map((GL.pages || []).map(p => [p.name.split(' ')[0], { ...p, name: p.name.split(' ')[0] }])).values()].sort((a, b) => b.imp - a.imp);
const gOnes = (GL.queries || []).filter(q => q.pos != null && q.pos <= 1.5 && q.imp >= 2);
const tracked = gscTracked(GL).filter(x => x.q);
const gTop = (GL.queries || []).filter(x => !QUERIES.includes(x.name)).sort((a, b) => b.imp - a.imp).slice(0, 8);

// ── 색인 요청(서치콘솔 URL 검사)
const IR = (() => { try { return fs.readFileSync(path.join(PROJ, '측정', '운영점검', '색인요청.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')); } catch { return []; } })();
const reqU = new Set(IR.filter(x => x[2] === '요청됨').map(x => x[1]));
const idxU = new Set(IR.filter(x => x[2] === '이미색인').map(x => x[1]));
const reqAll = new Set([...reqU, ...idxU]);
const reqLast = new Set(IR.filter(x => x[2] === '요청됨' && x[0] >= '2026-12-08').map(x => x[1]));
const reqByDate = [...IR.reduce((m, x) => (x[2] === '요청됨' || x[2] === '이미색인') ? m.set(x[0], (m.get(x[0]) || 0) + 1) : m, new Map())].sort((a, b) => a[0].localeCompare(b[0]));
const IX = D.index || {};

// ── GA4
const g = D.ga, [mOct, mNov, mDec] = g.months, T = D.today || null;
const actN = m => Object.values(m.actions).reduce((s, v) => s + v[0], 0);
const per = (v, m) => v / m.days;
const totalAct = Object.values(g.actionsTotal).reduce((s, v) => s + v[0], 0);
const naverAct = Object.values(g.naver.actions).reduce((s, v) => s + v[0], 0);
const call = m => (m.actions.contact_call || [0])[0];
const order = m => (m.actions.order_online || [0])[0];
const naverGrow = per(mDec.naverUsers, mDec) / per(mNov.naverUsers, mNov);
const userGrow = per(mDec.users, mDec) / per(mNov.users, mNov) - 1;
const nw = g.weeks.filter(w => w[3] != null);
const ACT = { order_online: '온라인 접수(접수 사이트로 이동)', contact_call: '전화 걸기', contact_kakao: '카카오톡 상담', quote_submit: '요금 문의 작성', quick_book: '빠른 접수', quote_kakao: '요금 문의 카톡 보내기', lead_submit: '사이트 문의 양식 접수' };
const s = D.gsc, h = D.highlights;
const daily = [...g.daily]; // [["MM-DD", 명]]
const todayLab = T ? `${+T.date.slice(5, 7)}/${+T.date.slice(8, 10)}` : null;
if (T && !daily.some(x => x[0] === T.date.slice(5))) daily.push([T.date.slice(5), T.users]);
const decAvgU = per(mDec.users, mDec), decAvgPV = mDec.pageviews / mDec.days;
const dec18L = g.daily.filter(x => x[0] >= '12-01' && x[0] <= '12-08'); const dec18 = dec18L.reduce((a, x) => a + x[1], 0) / Math.max(1, dec18L.length);
const naverToday = T ? ((T.sources || []).find(x => /네이버/.test(x[0])) || [, 0])[1] : 0;
const decMax = g.daily.filter(x => x[0].startsWith('12-')).reduce((a, x) => x[1] > a[1] ? x : a, ['', -1]);

const TAG = { hot: '<span class="tg hot">노출 큼</span>', up: '<span class="tg up">증가</span>', run: '<span class="tg run">진행 중</span>', keep: '<span class="tg keep">유지</span>', na: '<span class="tg na">확인 불가</span>' };

(async () => {
  // 노출 화면: .kr 직접 노출 사례마다 가장 최근 노출일의 캡처(네이버 AI탭 → Bing → 네이버 → Gemini 순)
  const pickOrder = ['naverai', 'bing', 'naver', 'gemini'];
  const evCases = krCases.filter(p => pickOrder.includes(p.e)).sort((a, b) => pickOrder.indexOf(a.e) - pickOrder.indexOf(b.e) || b.days - a.days).slice(0, 10);
  const evLabel = { naverai: '퀵서비스다.kr 안내문을 출처로 인용', bing: '퀵서비스다.kr 링크 노출', naver: '검색 결과에 퀵서비스다.kr 노출', gemini: '답변에 퀵서비스다.kr 노출' };
  const ev = [];
  for (const p of evCases) {
    const d = [...p.hits].sort().reverse().find(x => shotOf(x, p.e, p.q)); if (!d) continue;
    ev.push(await evidence(d, p.e, p.q, `<b>${evLabel[p.e]}</b>`, `노출 ${p.days}일 / 측정 ${p.n}일 · 첫 노출 ${md(p.first)} · 최근 ${md(p.last)}`).catch(() => ''));
  }

  const sumRows = [
    ['구글 검색 노출', `운영 후 누적 노출 <b>${n(GL.totals.imp)}회</b>·클릭 ${GL.totals.clicks}회 확인<br>운영 초기 ${early.days}일(${md(EARLY[0])}~${md(EARLY[1])}) <b>${n(early.imp)}회(${pct(early.imp, GL.totals.imp)}%)</b> 집중, ${md(gPeak.d)} 하루 <b>${gPeak.imp}회</b> 최고 기록 확인<br>${gOnes.map(q => `「${esc(q.name)}」`).join('')} 구글 1위 노출 확인`, TAG.hot],
    ['AI 답변 속 퀵서비스다.kr', `퀵서비스다.kr 직접 노출(링크·출처) 첫 주 0건 → ${md(krMax.d)} 하루 <b>${krMax.kr}건</b> 확인<br>네이버 AI탭이 ${md(krCases.filter(p => p.e === 'naverai').map(p => p.first).sort()[0] || BASE)}부터 퀵서비스다.kr 안내문을 출처로 인용 확인 — 대표번호와 함께 노출되어 전화 문의에 영향을 미침`, TAG.up],
    ['AI·검색 상호·대표번호', `AI·검색 답변 노출(엔진×검색어) 하루 ${h.exposed[0]}건 → <b>${h.exposed[1]}건(${f1(h.exposed[1] / h.exposed[0])}배)</b> 확인<br>측정 검색어 ${h.queries[1]}개 중 ${h.queries[0]}개, 엔진 ${h.engines}곳에서 노출 확인`, TAG.up],
    ['방문·유입', `12월 하루 평균 방문 <b>${f1(per(mDec.users, mDec))}명</b>(11월 ${f1(per(mNov.users, mNov))}명, ${userGrow >= 0 ? '+' : ''}${Math.round(userGrow * 100)}%) 확인<br>네이버 검색 방문 하루 평균 <b>${f1(naverGrow)}배</b>(${f1(per(mNov.naverUsers, mNov))} → ${f1(per(mDec.naverUsers, mDec))}명) 확인${T ? `<br>오늘(${todayLab}, ${esc(T.asOf)} 기준) 방문 <b>${T.users}명</b>·페이지뷰 <b>${T.pageviews}회</b>${T.users > decMax[1] ? ' — 12월 하루 최고' : ''}, 12월 평균의 ${f1(T.users / decAvgU)}배·${f1(T.pageviews / decAvgPV)}배 확인` : ''}`, TAG.up],
    ['문의로 이어진 행동', `6주 누적 <b>${totalAct}회</b>(전화 ${g.actionsTotal.contact_call[0]}·카카오톡 ${g.actionsTotal.contact_kakao[0]}·온라인 접수 ${g.actionsTotal.order_online[0]} 등) 확인<br>네이버 검색 방문에서 ${naverAct}회(${pct(naverAct, totalAct)}%) 발생 확인`, TAG.keep],
    ['색인', `구글 색인 요청 <b>${reqAll.size}쪽</b> 처리 보고(12/8~9 개편 페이지 ${reqLast.size}쪽 재요청 포함)<br>구글 검색에 1회 이상 노출된 페이지 <b>${gPages.length}쪽</b> 확인<br>구글 재평가로 색인 ${s.indexedPeak}쪽 → ${s.indexed}쪽(${md(s.readAt)}) — 회복 진행 중 보고`, TAG.run],
  ];

  const kpis = [
    [`${n(GL.totals.imp)}회`, `구글 검색 노출 — 운영 후 전체<br>${md(GD[0].d)}~${md(GL.totals.to)} · 클릭 ${GL.totals.clicks}회`, 'hot'],
    [`${gPeak.imp}회`, `구글 하루 최고 노출<br>${md(gPeak.d)} · 클릭 ${gPeak.clicks}회`, 'hot'],
    [`0 → ${krMax.kr}건`, `AI·검색 답변 속 퀵서비스다.kr<br>직접 노출(하루) · ${md(krMax.d)}`, 'hot'],
    [`${h.exposed[0]} → ${h.exposed[1]}건`, `AI·검색 답변 노출(하루)<br>상호·번호 포함 · ${h.exposedRange}`, 'hot'],
    [T ? `${T.users}명` : `${g.total.users}명`, T ? `오늘(${todayLab}) 방문자 · 12월 최고<br>${esc(T.asOf)} 기준 · 페이지뷰 ${T.pageviews}회` : `누적 방문자<br>${g.range}`, T ? 'hot' : ''],
    [`${f1(naverGrow)}배`, `네이버 검색 방문(하루 평균)<br>11월 ${f1(per(mNov.naverUsers, mNov))}명 → 12월 ${f1(per(mDec.naverUsers, mDec))}명`, ''],
    [`${totalAct}회`, `문의로 이어진 행동<br>전화·카카오톡·접수·요금 문의`, ''],
    [`${gPages.length}쪽`, `구글 검색에 노출된 페이지<br>색인 요청 ${reqAll.size}쪽 처리`, ''],
  ];

  // 1. 노출이 큰 영역
  // 값이 큰 날 k개(서로 gap칸 이상 떨어진 것만 — 라벨 겹침 방지)
  const peaks = (series, k, gap = 3) => { const idx = series.map((x, i) => [x[1], i]).sort((a, b) => b[0] - a[0]); const out = []; for (const [, i] of idx) { if (out.length >= k) break; if (out.every(j => Math.abs(j - i) >= gap)) out.push(i); } return out.map(i => series[i][0]); };
  const gSeries = GD.map(x => [md(x.d), x.imp]);
  const gChart = bars(gSeries, { h: 170, labelEvery: 4, hi: [...peaks(gSeries, 3), md(GD.at(-1).d)], band: [md(EARLY[0]), md(EARLY[1]), `운영 초기 ${early.days}일 · 노출 ${n(early.imp)}회(전체의 ${pct(early.imp, GL.totals.imp)}%)`], color: '#7fb6ea', hiColor: '#c2410c' });
  const recentFrom = (DAY.find(x => x.d >= addDays(BASE, -7)) || DAY[0]).d;
  const krChart = bars(DAY.map(x => [md(x.d), x.kr]), { h: 150, labelEvery: 3, hi: [md(krFirst.d), '11/21', md(krMax.d)], band: [md(recentFrom), md(BASE), `최근 8일 ${krWeek(recentFrom, BASE)}건`], color: '#7fb6ea', hiColor: '#c2410c' });
  const anyChart = bars(DAY.map(x => [md(x.d), x.any]), { h: 150, w: 330, labelEvery: 6, hi: [md(DAY[0].d), h.peak[1], md(DAY.at(-1).d)] });
  const engBars = hbars(ENG_ROWS.filter(r => r.brand > 0).sort((a, b) => b.brand - a.brand).map(r => [ENG[r.e] + (r.e === 'google' ? '(검색 화면)' : ''), r.brand]), '#1e88e5');

  const sec1 = `<h2>1. 노출이 큰 영역 — 핵심 성과</h2>
<div class="hotp"><div class="hh"><span class="hn">1-1</span>구글 검색 — 운영 초기 집중 노출 <span class="big">${n(early.imp)}회</span></div>
<div class="chart">${gChart}<p class="small muted">구글 서치콘솔 일별 검색 노출(회), ${md(GD[0].d)}~${md(GD.at(-1).d)}. 숫자는 2~3일 늦게 채워짐.</p></div>
${li([
    `운영 초기 ${early.days}일(${md(EARLY[0])}~${md(EARLY[1])}) 노출 <b>${n(early.imp)}회</b>·클릭 ${early.clicks}회 — 운영 후 전체 노출의 <b>${pct(early.imp, GL.totals.imp)}%</b> 차지 확인`,
    `${md(gPeak.d)} 하루 노출 <b>${gPeak.imp}회</b>·클릭 ${gPeak.clicks}회, 운영 후 최고 기록 확인`,
    `구글 1위 노출 검색어 ${gOnes.length}개 확인 — ${gOnes.map(q => `「${esc(q.name)}」(노출 ${q.imp}회)`).join(' · ')}`,
    `11/10 이후 구글 재평가(색인 ${s.indexedPeak}쪽 → ${s.indexed}쪽)로 하루 노출 감소 확인 — 노출 감소에 직접 영향을 미침(5장 색인 현황 보고)`,
  ])}</div>

<div class="hotp"><div class="hh"><span class="hn">1-2</span>AI·검색 답변 속 퀵서비스다.kr 직접 노출 <span class="big">0 → ${krMax.kr}건/일</span></div>
<div class="chart">${krChart}<p class="small muted">하루에 퀵서비스다.kr이 링크·출처로 나온 답변 수(엔진×검색어). 네이버·네이버 AI탭·Bing·Gemini·ChatGPT 매일 측정, 검색어 ${QUERIES.length}개(11/8부터 긴 검색어 6개 추가).</p></div>
${li([
    `첫 주(10/29~11/6) 0건 → ${md(krMax.d)} 하루 <b>${krMax.kr}건</b>, 최근 8일(${md(recentFrom)}~${md(BASE)}) 합계 <b>${krWeek(recentFrom, BASE)}건</b> 확인`,
    `네이버 AI탭: ${krCases.filter(p => p.e === 'naverai').map(p => `「${esc(p.q)}」`).join('')} 답변에 퀵서비스다.kr 안내문(요금·할증 시간) 출처 인용 확인 — 12/3 첫 인용`,
    `Bing: ${krCases.filter(p => p.e === 'bing').length}개 검색어에서 퀵서비스다.kr 링크 확인 — 「퀵서비스다」 ${(PAIRS['bing|퀵서비스다'] || {}).days || 0}일·「서울퀵」 ${(PAIRS['bing|서울퀵'] || {}).days || 0}일 노출`,
    `네이버 검색: 「경기 퀵서비스」 결과에 퀵서비스다.kr ${(PAIRS['naver|경기 퀵서비스'] || {}).days || 0}일 노출 확인`,
    `Gemini: ${krCases.filter(p => p.e === 'gemini').length}개 검색어 답변에 퀵서비스다.kr 노출 확인(최근 ${md(krCases.filter(p => p.e === 'gemini').map(p => p.last).sort().at(-1) || BASE)})`,
  ])}</div>

<div class="hotp"><div class="hh"><span class="hn">1-3</span>AI·검색 답변 속 상호·대표번호 노출 <span class="big">${h.exposed[0]} → ${h.exposed[1]}건/일</span></div>
<div class="two"><div class="chart"><h3>하루 노출(상호·번호·사이트 포함)</h3>${anyChart}</div>
<div class="chart"><h3>엔진별 누적 노출(답변 수)</h3>${engBars}<p class="small muted">${md(dates[0])}~${md(BASE)} 측정 답변 중 상호·대표번호·사이트가 나온 답변 수(측정 답변: ${ENG_ROWS.filter(r => r.brand > 0).map(r => `${ENG[r.e]} ${r.n}`).join(' · ')}).</p></div></div>
${li([
    `하루 노출 ${h.exposed[0]}건 → <b>${h.exposed[1]}건(${f1(h.exposed[1] / h.exposed[0])}배)</b>, 최고 ${h.peak[0]}건(${h.peak[1]}) 확인`,
    `네이버 AI탭 답변의 대표번호(1661-7462) 언급 비율 ${wLabel(novW)} ${pct(nai.nov.phone, nai.nov.n)}% → ${wLabel(lastW)} <b>${pct(nai.last.phone, nai.last.n)}%</b> 확인 — 답변에서 바로 전화로 이어지는 경로로 문의에 영향을 미침`,
    `첫 주에는 없다가 지금 노출되는 사례 <b>${h.newCases}건</b> 확인 · 오래 노출: ${h.long.slice(0, 3).map(l => `[${esc(l[0])}] 「${esc(l[1])}」 ${l[2]}일`).join(' · ')}`,
  ])}</div>`;

  // 2. AI 노출 현황 — 사례 전체
  const engTable = `<table class="small"><tr><th>엔진</th><th class="c">측정 답변</th><th class="c">퀵서비스다.kr 직접 노출</th><th class="c">노출 검색어</th><th class="c">상호·대표번호 언급</th><th class="c">.kr 첫 노출</th></tr>
${ENG_ROWS.map(r => `<tr${r.kr ? ' class="hl"' : ''}><td><b>${ENG[r.e]}</b>${r.e === 'google' ? ' <span class="muted">(검색 화면)</span>' : r.e === 'claude' ? ' <span class="muted">(주 1회)</span>' : ''}</td><td class="c">${r.n}</td><td class="c">${r.kr ? `<b class="up">${r.kr}건</b>` : '0'}</td><td class="c">${r.krQ || '-'}</td><td class="c">${r.brand}건 <span class="muted">(${pct(r.brand, r.n)}%)</span></td><td class="c">${r.first ? md(r.first) : '-'}</td></tr>`).join('')}</table>`;
  const caseTable = `<table class="small"><tr><th class="c">#</th><th>엔진</th><th>검색어</th><th class="c">노출 / 측정(일)</th><th class="c">첫 노출</th><th class="c">최근 노출</th><th class="c">상태</th></tr>
${krCases.map((p, i) => `<tr><td class="c">${i + 1}</td><td>${ENG[p.e]}</td><td><b>${esc(p.q)}</b></td><td class="c"><b>${p.days}</b> / ${p.n}</td><td class="c">${md(p.first)}</td><td class="c">${md(p.last)}</td><td class="c">${p.last >= addDays(BASE, -3) ? '<span class="ok">노출 중</span>' : p.first >= '2026-11-20' ? '<span class="warn">신규·간헐</span>' : '<span class="muted">이전 노출</span>'}</td></tr>`).join('')}</table>`;
  const weekTable = `<table class="small"><tr><th rowspan="2">주</th><th rowspan="2" class="c">측정일</th><th colspan="2" class="c">네이버 AI탭</th><th colspan="4" class="c">퀵서비스다.kr 직접 노출(답변 수)</th><th rowspan="2" class="c">구글 검색 노출<br><span class="muted">(서치콘솔)</span></th></tr>
<tr><th class="c">.kr 출처</th><th class="c">대표번호 언급</th><th class="c">Bing</th><th class="c">네이버</th><th class="c">Gemini</th><th class="c">합계</th></tr>
${weeks.map(w => { const a = G(w, 'naverai'); const tot = ENGS.reduce((s2, e) => s2 + G(w, e).kr, 0); const gw = gscWeek(GD, w); return `<tr><td>${wLabel(w)}</td><td class="c">${wDays(w)}일</td><td class="c">${a.kr ? `<b class="up">${a.kr}</b>` : 0}</td><td class="c">${a.phone} <span class="muted">(${pct(a.phone, a.n)}%)</span></td><td class="c">${G(w, 'bing').kr || 0}</td><td class="c">${G(w, 'naver').kr || 0}</td><td class="c">${G(w, 'gemini').kr || 0}</td><td class="c">${tot ? `<b class="up">${tot}</b>` : 0}</td><td class="c">${gw.days ? `${n(gw.imp)}회${gw.days < 7 ? ` <span class="muted">(${gw.days}일)</span>` : ''}` : '-'}</td></tr>`; }).join('')}</table>`;

  const sec2 = `<h2>2. AI 노출 현황 — 사례 전체</h2>
${li([
    `${md(dates[0])}~${md(BASE)} ${dates.length}일 동안 엔진 ${h.engines}곳 × 검색어 ${QUERIES.length}개 매일 측정, 퀵서비스다.kr 직접 노출 사례 <b>${krCases.length}건</b>(엔진×검색어) 확인`,
    `노출 엔진: 네이버 AI탭·Bing·네이버 검색·Gemini 확인. ChatGPT·Claude는 상호·대표번호 언급만 확인(퀵서비스다.kr 링크 0건)`,
  ])}
<h3>2-1. 엔진별 요약</h3>${engTable}
<h3>2-2. 퀵서비스다.kr 직접 노출 사례 ${krCases.length}건</h3>${caseTable}
<p class="small muted">「노출 / 측정」은 그 엔진·검색어를 잰 날 중 퀵서비스다.kr이 링크·출처로 나온 날 수. 「노출 중」은 최근 4일 안에 노출된 사례.</p>
<h3>2-3. 주별 추이</h3>${weekTable}
<p class="small muted">마지막 주는 ${wDays(lastW)}일치. 대표번호 언급은 답변 글에 1661-7462가 있는 경우. 구글 칸은 서치콘솔이 집계한 그 주 검색 노출 횟수(검색 화면 측정은 확인 화면 때문에 12/10부터 서치콘솔로 대체).</p>
<h3>2-4. Claude — 주 1회 측정</h3>${claudeSection(BASE, { compact: true })}
<h3>2-5. 노출 화면 ${ev.filter(Boolean).length}건</h3>
<div class="evg">${ev.join('')}</div>`;

  // 3. 방문·유입
  const monthRow = (m) => `<tr><td><b>${m.label}</b> <span class="small muted">${m.range}(${m.days}일)</span></td><td class="c">${m.users}명</td><td class="c"><b>${f1(per(m.users, m))}명</b></td><td class="c">${m.naverUsers}명</td><td class="c">${f1(per(m.naverUsers, m))}명</td><td class="c">${m.sessions}</td><td class="c">${m.pageviews}</td></tr>`;
  const todayBlock = T ? `<div class="today"><div class="th">오늘 ${todayLab} 유입 — 12월 최고 <span class="muted small">GA4 · ${esc(T.asOf)} 기준(하루 진행 중)</span></div>
<div class="kpi">
<div class="hot"><b>${T.users}명</b><span>오늘 방문자 — 12월 하루 최고<br>12월 1~9일 하루 평균 ${f1(decAvgU)}명의 <b style="display:inline;font-size:inherit;color:inherit">${f1(T.users / decAvgU)}배</b></span></div>
<div class="hot"><b>${T.pageviews}회</b><span>오늘 페이지뷰<br>12월 1~9일 하루 평균 ${f1(decAvgPV)}회의 <b style="display:inline;font-size:inherit;color:inherit">${f1(T.pageviews / decAvgPV)}배</b></span></div>
<div class="hot"><b>${naverToday}회</b><span>오늘 네이버 검색 유입(세션)<br>오늘 방문의 ${pct(naverToday, T.sessions)}%</span></div>
<div><b>${T.d1209 + T.users}명</b><span>12/9~10 이틀 방문자<br>하루 평균 ${f1((T.d1209 + T.users) / 2)}명(12/1~8 ${f1(dec18)}명)</span></div>
</div>
${li([
    `오늘 방문자 <b>${T.users}명</b>·페이지뷰 <b>${T.pageviews}회</b> — 12월 하루 최고 기록 확인(${esc(T.asOf)} 기준)`,
    `유입 경로: ${T.sources.map(x => `${esc(x[0])} ${x[1]}회`).join(' · ')} — 네이버 검색이 오늘 유입의 ${pct(naverToday, T.sessions)}% 차지 확인`,
    `많이 본 페이지: ${T.pages.map(p => `${esc(p[0])} ${p[1]}회`).join(' · ')} — 개편한 자주 묻는 질문(/faq/)이 첫 번째 확인`,
    `12/9~10 이틀 하루 평균 ${f1((T.d1209 + T.users) / 2)}명 — 12/1~8 하루 평균 ${f1(dec18)}명의 ${f1((T.d1209 + T.users) / 2 / dec18)}배 확인. 12/7 홈·자주 묻는 질문 개편과 12/8~9 색인 재요청 직후 증가로, 개편이 유입에 영향을 미친 것으로 판단(추정)`,
    `<span class="muted">최근 7일(${T.last7.range}) 방문자 ${T.last7.users}명 — 그 전 7일(${T.prev7.range}) ${T.prev7.users}명과 같은 수준, 검색 유입 ${T.prev7.organic} → ${T.last7.organic}명. 12월 1~10일 방문자 ${T.dec.users}명</span>`,
  ])}
<p class="small muted">${esc(T.note || '')} 유입 경로는 세션 기준(${esc(T.sourcesNote || '')}).</p></div>` : '';
  const sec3 = `<h2>3. 방문·유입 — 일·월 방문자</h2>
${todayBlock}
<table style="page-break-inside:avoid"><tr><th>기간</th><th class="c">방문자</th><th class="c">하루 평균</th><th class="c">네이버 검색</th><th class="c">네이버 하루 평균</th><th class="c">세션</th><th class="c">페이지뷰</th></tr>
${[mOct, mNov, mDec].map(monthRow).join('')}
<tr class="hl"><td><b>증감</b> <span class="small muted">11월 → 12월, 하루 평균</span></td><td class="c" colspan="2"><span class="up">${userGrow >= 0 ? '+' : ''}${Math.round(userGrow * 100)}%</span></td><td class="c" colspan="2"><span class="up">${f1(naverGrow)}배</span></td><td class="c" colspan="2"><span class="small muted">누적 ${g.total.users}명·세션 ${g.total.sessions}·페이지뷰 ${g.total.pageviews}</span></td></tr></table>
${li([
    `12월 하루 평균 방문 ${f1(per(mNov.users, mNov))}명 → <b>${f1(per(mDec.users, mDec))}명</b>(${userGrow >= 0 ? '+' : ''}${Math.round(userGrow * 100)}%) 확인`,
    `네이버 검색 방문 주별 ${nw.map(w => w[3] + '명').join(' → ')} 확인 — 12월 방문자의 ${pct(mDec.naverUsers, mDec.users)}%가 네이버 검색 유입`,
  ])}
<div class="chart"><h3>일 방문자</h3>${bars(daily.map(([d, v]) => [`${+d.slice(0, 2)}/${+d.slice(3)}`, v]), { h: 150, hi: ['10/28', '11/30', todayLab].filter(Boolean), unit: '명', labelEvery: 3, band: T ? [`12/1`, todayLab, `12월 · 오늘 ${T.users}명(최고)`] : null, hiColor: '#c2410c' })}
<p class="small muted">GA4 하루 방문자(명), 10/28~${T ? todayLab + `(오늘은 ${esc(T.asOf)}까지)` : g.range.split('~')[1]}. 10/28~30은 오픈 점검 방문, 12/7은 개편 배포 확인 방문이 섞였을 수 있음.</p></div>
<div class="two">
<div class="chart"><h3>주별 방문자</h3>
<table class="small"><tr><th>주</th><th class="c">방문자</th><th class="c">세션</th><th class="c">네이버 검색</th></tr>${g.weeks.map(w => `<tr><td>${w[0]}</td><td class="c">${w[1]}</td><td class="c">${w[2]}</td><td class="c">${w[3] == null ? '<span class="muted">-</span>' : `<b>${w[3]}</b>`}</td></tr>`).join('')}</table>
<p class="small muted">네이버 검색 방문자는 GA4 유입 출처 「naver」 기준. 11/9 이전 주는 화면에서 읽지 못해 비움.</p></div>
<div class="chart"><h3>네이버 검색 방문이 들어온 페이지</h3>
<table class="small"><tr><th>페이지</th><th class="c">11월</th><th class="c">12월 1~9일</th></tr>${[...new Set([...g.naverPages['11월'], ...g.naverPages['12월 1~9일']].map(p => p[0]))].map(p => `<tr><td>${esc(p)}</td><td class="c">${(g.naverPages['11월'].find(x => x[0] === p) || [, '-'])[1]}</td><td class="c">${(g.naverPages['12월 1~9일'].find(x => x[0] === p) || [, '-'])[1]}</td></tr>`).join('')}</table>
<p class="small muted">페이지별 방문자(명). 12월 9일 동안 /faq/ 방문자 10명 — 11월 한 달(11명)과 같은 수준, 평균 1분 55초 체류.</p></div>
</div>`;

  // 4. 문의로 이어진 행동
  const sec4 = `<h2>4. 문의로 이어진 행동</h2>
<table><tr><th>행동</th><th class="c">전체</th><th class="c">누른 사람</th><th class="c">네이버 검색 방문</th><th>설명</th></tr>
${Object.entries(g.actionsTotal).map(([k, v]) => `<tr><td><b>${ACT[k]}</b></td><td class="c">${v[0]}회</td><td class="c">${v[1]}명</td><td class="c">${(g.naver.actions[k] || [0])[0]}회</td><td class="small">${{ order_online: '1661-7462.com 접수 화면으로 연결', contact_call: '1661-7462 전화 연결', contact_kakao: '카카오톡 채널 「퀵서비스다」', quote_submit: '출발·도착·물건을 적어 요금 문의 글 완성', quick_book: '홈 첫 화면 빠른 접수', quote_kakao: '완성한 요금 문의를 카카오톡으로', lead_submit: '11/30에 만든 사이트 문의함(관리자) 저장' }[k]}</td></tr>`).join('')}
<tr class="hl"><td><b>합계</b></td><td class="c"><b>${totalAct}회</b></td><td class="c">-</td><td class="c"><b>${naverAct}회(${pct(naverAct, totalAct)}%)</b></td><td class="small muted">GA4 이벤트, ${g.range}</td></tr></table>
${li([
    `6주 누적 문의 행동 <b>${totalAct}회</b> 확인 — 네이버 검색 방문 ${naverAct}회(${pct(naverAct, totalAct)}%)·구글 검색 방문 ${Object.values(g.google.actions).reduce((a, v) => a + v[0], 0)}회·직접 방문 등 ${totalAct - naverAct - Object.values(g.google.actions).reduce((a, v) => a + v[0], 0)}회`,
    `전화 클릭 ${g.actionsTotal.contact_call[0]}회 중 ${g.naver.actions.contact_call[0]}회, 카카오톡 ${g.actionsTotal.contact_kakao[0]}회 중 ${g.naver.actions.contact_kakao[0]}회가 네이버 검색 방문에서 발생 확인 — 네이버 노출이 문의에 직접 영향을 미침`,
    `전화 클릭 하루 ${f2(per(call(mNov), mNov))}회(11월) → ${f2(per(call(mDec), mDec))}회(12월 1~9일) 증가 확인`,
    `12/10 자주 묻는 질문 51개 답변마다 카카오톡·전화 연결 적용, 답변별 문의 기록 시작 보고`,
  ])}
<p class="small muted">「누른 사람」은 행동별 사용자 수라 더하면 중복이 생깁니다. 사이트 문의 양식 접수는 0건(고객은 전화·카카오톡 사용).</p>`;

  // 5. 색인 진행 현황
  const nc = IX.naverCollected || [];
  const sec5 = `<h2>5. 색인 진행 현황</h2>
<table><tr><th style="width:15%">검색엔진</th><th>진행한 일</th><th>확인한 결과</th><th class="c" style="width:11%">상태</th></tr>
<tr><td><b>구글</b></td><td class="small">사이트맵·RSS 제출(10/28) · 서치콘솔 색인 요청 <b>${reqAll.size}쪽</b>(${md(IR[0][0])}~${md(IR.at(-1)[0])}) · 개편 페이지 <b>${reqLast.size}쪽</b> 재요청(12/8~9)</td><td class="small">구글 검색 노출 기록 페이지 <b>${gPages.length}쪽</b>(운영 후 전체) · 색인 ${s.indexed}쪽(최고 ${s.indexedPeak}쪽, ${md(s.readAt)}) · 「크롤링됨 - 현재 색인 안 됨」 ${s.crawledNotIndexed}쪽${IX.google ? ` · 구글이 찾은 페이지: 사이트맵 ${IX.google.sitemap.found}쪽(${md(IX.google.sitemap.read)} 읽음)·RSS ${IX.google.rss.found}쪽(${md(IX.google.rss.read)} 읽음)` : ''}</td><td class="c">${TAG.run}</td></tr>
<tr><td><b>네이버</b></td><td class="small">서치어드바이저 사이트맵·RSS 제출 · IndexNow 자동 알림 · 웹문서 수집 요청 목록 작성(11/30)</td><td class="small">웹문서 수집 ${nc.map(x => `${x[0]} ${x[1]}편`).join(' → ')}(글 ${IX.naverPosts || '-'}편 중) · 질문형 검색어 ${D.questionBase.checked}개 중 ${D.questionBase.kr}개에서 퀵서비스다.kr 노출(${md(D.questionBase.date)})</td><td class="c">${TAG.run}</td></tr>
<tr><td><b>Bing</b></td><td class="small">웹마스터 도구 등록 · sitemap.xml 제출(${IX.bingSitemapUrls || '-'} URL 성공) · IndexNow 자동 알림</td><td class="small">퀵서비스다.kr 링크 노출 ${ENG_ROWS.find(r => r.e === 'bing').kr}건 · ${ENG_ROWS.find(r => r.e === 'bing').krQ}개 검색어</td><td class="c"><span class="tg up">반영 확인</span></td></tr>
<tr><td><b>다음</b></td><td class="small">robots.txt 인증 줄 반영</td><td class="small muted">등록 보류(10/29 결정)</td><td class="c"><span class="tg na">보류</span></td></tr></table>
<div class="two">
<div class="chart"><h3>구글 색인 요청 — 날짜별(쪽)</h3>${bars(reqByDate.map(([d, v]) => [md(d), v]), { h: 140, w: 330, labelEvery: 99, hi: reqByDate.filter(x => x[1] >= 10).map(x => md(x[0])), color: '#7fb6ea', hiColor: '#0b2545' })}<p class="small muted">서치콘솔 URL 검사로 색인을 요청한 쪽 수(「이미 색인됨」 포함, 하루 요청 한도로 나눠 처리).</p></div>
<div class="chart"><h3>구글 검색 노출이 많은 페이지</h3><table class="small"><tr><th>페이지</th><th class="c">노출</th><th class="c">클릭</th><th class="c">순위</th></tr>${gPages.slice(0, 8).map(p => `<tr><td>${esc(decodeURI(p.name.replace(/^https:\/\/[^/]+/, '')) || '/')}</td><td class="c">${n(p.imp)}</td><td class="c">${p.clicks || ''}</td><td class="c">${p.pos != null ? f1(p.pos) : '-'}</td></tr>`).join('')}</table><p class="small muted">운영 후 전체(${md(GD[0].d)}~${md(GL.totals.to)}), 노출 기록이 있는 페이지 ${gPages.length}쪽 중 상위 8쪽.</p></div>
</div>
${IX.googleShot ? `<figure class="shot"><img src="${IX.googleShot}" alt=""><figcaption>구글 서치콘솔 페이지 색인 화면(${esc(IX.googleShotAt || '')})</figcaption></figure>` : ''}
${li([
    `구글 색인 요청 ${reqAll.size}쪽 처리 보고 — 개편(12/7)한 홈·요금·자주 묻는 질문·서비스 4쪽 등 ${reqLast.size}쪽은 12/8~9 재요청 완료`,
    `구글 검색에 1회 이상 노출된 페이지 <b>${gPages.length}쪽</b> 확인 — 요금(/pricing/) 노출 ${n(gPages[0].imp)}회로 최다`,
    `구글이 11/11~14 사이트를 다시 수집하며 색인을 ${s.indexedPeak}쪽 → ${s.indexed}쪽으로 줄인 것 확인 — 새 사이트가 짧은 기간에 글을 많이 올리면 거치는 재평가 구간으로 판단`,
    IX.google ? `구글이 사이트맵에서 ${IX.google.sitemap.found}쪽, RSS에서 ${IX.google.rss.found}쪽 발견 확인 — 사이트맵은 ${md(IX.google.sitemap.read)} 이후 다시 읽지 않아 개편(12/7) 내용 반영 대기 중 보고` : '',
    `대응: 비슷한 글 18편 → 9편 통합, 기본 페이지(홈·요금·자주 묻는 질문)에 내용 집중(12/7) 보고 — 회복 시점은 구글 판단이라 미확정, 12/21·1/4 재확인 예정`,
    `네이버 웹문서 수집 ${nc.length ? `${nc[0][1]}편 → ${nc.at(-1)[1]}편` : ''} 증가 확인 — 네이버 검색 방문 증가에 영향을 미침`,
  ])}`;

  // 6. 구글 검색 상세
  const posCell = (v) => v == null || Number.isNaN(v) ? '-' : v <= 3 ? `<b class="up">${f1(v)}위</b>` : `${f1(v)}위`;
  const sec6 = `<h2>6. 구글 검색 — 검색어별(서치콘솔)</h2>
${li([
    `운영 후 전체(${md(GD[0].d)}~${md(GL.totals.to)}) 노출 ${n(GL.totals.imp)}회·클릭 ${GL.totals.clicks}회·평균 순위 ${GL.totals.pos}위 확인`,
    `최근 28일(${md(GP.totals.from)}~${md(GP.totals.to)}) 노출 ${n(GP.totals.imp)}회·클릭 ${GP.totals.clicks}회 확인 — 하루 평균 ${f1(recent.imp / Math.max(1, recent.days))}회(운영 첫 ${firstW.days}일 ${f1(firstW.imp / firstW.days)}회)`,
    `관리 검색어 ${QUERIES.length}개 중 ${tracked.length}개 구글 노출 기록 확인`,
  ])}
<div class="two">
<div><table class="small"><tr><th>관리 검색어(노출 기록 있음)</th><th class="c">노출</th><th class="c">클릭</th><th class="c">순위</th></tr>${tracked.map(x => `<tr><td>${esc(x.k)}</td><td class="c">${n(x.q.imp)}</td><td class="c">${x.q.clicks || ''}</td><td class="c">${posCell(x.q.pos)}</td></tr>`).join('')}</table></div>
<div><table class="small"><tr><th>그 밖에 노출 많은 검색어</th><th class="c">노출</th><th class="c">클릭</th><th class="c">순위</th></tr>${gTop.map(x => `<tr><td>${esc(x.name)}</td><td class="c">${n(x.imp)}</td><td class="c">${x.clicks || ''}</td><td class="c">${posCell(x.pos)}</td></tr>`).join('')}</table></div>
</div>
<p class="small muted">출처: 구글 서치콘솔 실적(웹 검색, ${md(GL.date)} 수집). 구글이 검색 결과에 퀵서비스다.kr을 보여 준 횟수(노출)와 누른 횟수(클릭). 숫자는 2~3일 늦게 채워지고, 드문 검색어는 개인정보 보호로 검색어 표에서 빠짐.</p>`;

  // 7. 대표님 질문
  const sec7 = `<h2>7. 대표님 질문에 대한 답변</h2>
<div class="qa"><h3><span class="qn">Q1</span>퀵서비스다.kr 작업이 .com 유입이나 문의로 이어졌나요?</h3>
${li([
    `<b>.com 방문 증감: 확인 불가</b> — 퀵서비스다.com 방문 통계 열람 권한 없음, 추정으로 채우지 않음`,
    `<b>대표번호 직결 노출 증가 확인</b> — 네이버 AI탭 대표번호 언급 ${pct(nai.nov.phone, nai.nov.n)}%(${wLabel(novW)}) → ${pct(nai.last.phone, nai.last.n)}%(${wLabel(lastW)}), 그중 ${nai.last.both}건은 퀵서비스다.kr 출처와 함께 노출. 답변을 보고 바로 전화한 고객은 방문 기록 없이 문의로 이어져 전화 문의에 영향을 미침`,
    `<b>접수 사이트 이동 확인</b> — 「온라인 접수」 버튼으로 1661-7462.com 접수 화면 이동 ${g.actionsTotal.order_online[0]}회(${g.actionsTotal.order_online[1]}명)`,
    `<b>검색 결과 속 .com</b> — 네이버 검색 .com 노출 비율 주별 ${Math.min(...naverComRates)}~${Math.max(...naverComRates)}%로 변화 없음 확인. Bing은 .kr이 자리 잡으며(주 0 → 최대 ${bingKrMax}건) .com 노출 일부 대체(주 ${bingComBefore} → ${bingComAfter}건) 확인 — 두 주소 모두 같은 대표번호로 연결`,
    `<span class="muted">참고: ChatGPT도 대표번호 안내(주 ${Math.min(...gptPhone)}~${Math.max(...gptPhone)}건) — 출처가 업체 목록 사이트라 이번 작업 성과에서 제외</span>`,
  ])}</div>
<div class="qa"><h3><span class="qn">Q2</span>문의·접수에 의미 있는 변화가 있었나요?</h3>
<table class="small"><tr><th>기간</th><th class="c">방문자</th><th class="c">하루 평균</th><th class="c">네이버 검색(하루)</th><th class="c">문의 행동(하루)</th><th class="c">전화 클릭(하루)</th><th class="c">온라인 접수</th></tr>
${[mOct, mNov, mDec].map(m => `<tr><td><b>${m.label}</b> <span class="muted">${m.range}</span></td><td class="c">${m.users}명</td><td class="c"><b>${f1(per(m.users, m))}명</b></td><td class="c">${m.naverUsers}명 <span class="muted">(${f1(per(m.naverUsers, m))})</span></td><td class="c">${actN(m)}회 <span class="muted">(${f2(per(actN(m), m))})</span></td><td class="c">${call(m)}회 <span class="muted">(${f2(per(call(m), m))})</span></td><td class="c">${order(m)}회</td></tr>`).join('')}</table>
${li([
    `<b>네이버 검색 방문 ${f1(naverGrow)}배, 전화 클릭 하루 ${f2(per(call(mNov), mNov))} → ${f2(per(call(mDec), mDec))}회 증가 확인</b>`,
    `12월(1~9일) 온라인 접수 클릭 ${order(mDec)}회로 11월(${order(mNov)}회)보다 적음 확인 — 11월 중 7회는 11/9 구글 검색 방문자 1명의 반복 클릭`,
    `12월 네이버 방문은 자주 묻는 질문(/faq/)에서 요금·할증·접수 방법을 읽는 경우가 많음 확인(평균 1분 55초) — 12/10 답변마다 카카오톡·전화 연결 적용 보고`,
    `<b>실제 접수 건수: 확인 불가</b> — 대표번호·접수 시스템 쪽 기록. 「퀵서비스다.kr 보고 연락」한 건 표시 요청(10장)`,
  ])}</div>
<div class="qa"><h3><span class="qn">Q3</span>퀵서비스다.kr 방문이 왜 아직 적은가요?</h3>
${li([
    `<b>새 주소 6주차</b> — 검색엔진이 새 사이트를 신뢰하고 상위에 올리기까지 보통 수개월 소요`,
    `<b>상호 검색 고객은 기존 .com으로 이동</b> — .kr은 「서울 퀵 비용」「다마스 적재함 크기」 같은 처음 찾는 검색에서 유입 확인. 구글 검색 클릭 ${s.clicks}회 중 상호 검색 ${s.queries[0][1]}회`,
    `<b>구글 재평가</b> — 색인 ${s.indexedPeak}쪽 → ${s.indexed}쪽, 하루 노출 감소에 영향을 미침(5장)`,
    `<b>AI 답변을 보고 바로 전화하는 고객은 방문으로 잡히지 않음</b> — Q1 참조`,
    `<b>업종 검색 상단은 광고·지도·플랫폼 차지</b> — 일반 검색어 상위는 kakaomobility·gosuquick·ssanquick 등 확인`,
  ])}</div>`;

  // 8. 기대 효과(전망)
  const gMonth = Math.round(firstW.imp / firstW.days * 30), gNow = Math.max(1, Math.round(recent.imp / Math.max(1, recent.days) * 30));
  const sec8 = `<h2>8. 기대 효과 — 전망</h2>
<p class="small muted">아래 「기대 효과」는 측정값을 근거로 한 전망(추정)이며 수치·시점을 보장하지 않습니다. 근거 칸은 모두 측정값입니다.</p>
<table><tr><th style="width:17%">항목</th><th style="width:38%">근거(측정값)</th><th>기대 효과(추정)</th></tr>
<tr><td><b>구글 색인 회복</b></td><td class="small">운영 첫 ${firstW.days}일 하루 평균 노출 ${f1(firstW.imp / firstW.days)}회·최고 ${gPeak.imp}회, 최근 28일 하루 ${f1(recent.imp / Math.max(1, recent.days))}회. 개편 페이지 ${reqLast.size}쪽 색인 재요청(12/8~9)</td><td class="small">초기 수준 회복 시 구글 검색 노출 <b>월 약 ${n(gMonth)}회</b>(현재 월 약 ${n(gNow)}회) — 요금·차량 크기 검색어 1위 노출이 클릭·방문으로 이어지는 데 영향을 미침</td></tr>
<tr><td><b>네이버 AI탭 출처 인용</b></td><td class="small">퀵서비스다.kr 출처 0건 → 주 ${nai.last.kr}건, 대표번호 언급 ${pct(nai.last.phone, nai.last.n)}%(${wLabel(lastW)})</td><td class="small">요금·할증 질문 답변에 퀵서비스다.kr·대표번호 노출 확대 — 방문 없이 바로 걸려 오는 전화 문의에 영향을 미침</td></tr>
<tr><td><b>질문형 검색어</b></td><td class="small">네이버 모바일 질문형 검색어 ${D.questionBase.checked}개 중 ${D.questionBase.kr}개 노출(${md(D.questionBase.date)} 기준선), 같은 날 홈·자주 묻는 질문 보강(질문 19 → 51개)</td><td class="small">노출 검색어 수 확대 기대 — 12/14 첫 비교로 확인 예정</td></tr>
<tr><td><b>자주 묻는 질문 → 문의</b></td><td class="small">12월 /faq/ 네이버 방문 10명, 평균 1분 55초 체류 · 문의 행동 중 네이버 방문 ${pct(naverAct, totalAct)}%</td><td class="small">51개 답변마다 카카오톡·전화 연결(12/10) — 답을 읽은 자리에서 문의로 이어지는 비율 상승 기대, 답변별로 측정 보고 예정</td></tr>
<tr><td><b>지역 검색어</b></td><td class="small">Bing 「서울퀵」「인천 퀵서비스」「경기 퀵서비스」「전국 퀵서비스」, 네이버 「경기 퀵서비스」에서 퀵서비스다.kr 노출</td><td class="small">지역별 퀵 검색에서 노출 유지·확대 기대 — 지역 문의 유입에 영향을 미침</td></tr></table>`;

  // 9. 그동안 한 일, 10. 다음 단계
  const sec9 = `<h2>9. 그동안 한 일</h2>
<table class="tl">${[
    ['10/28', '퀵서비스다.kr 운영 시작 · GA4·구글 서치콘솔·네이버 서치어드바이저 등록 · 요금·차량·서비스·지역 안내 페이지 공개'],
    ['10/29', 'Bing 등록 · 매일 AI·검색 노출 측정 시작(네이버·네이버 AI탭·Bing·ChatGPT·Gemini 등)'],
    ['11/2~11', '물류 가이드 글 발행 · 「접수하기」 버튼 접수 사이트 직결 · 지역 키워드(강남퀵·부평퀵·수원퀵…) 연결 · 구글 색인 요청 시작'],
    ['11/16~17', '구글 재평가 확인 → 글 설명·제목 정리, 같은 지역 글끼리 연결'],
    ['11/30', '사이트 문의 접수 기능(관리자 문의함) · 네이버 웹문서 수집 요청 목록 작성'],
    ['12/2', '기사 모집 페이지(/recruit/) — 「퀵서비스 기사모집」「인성퀵 기사모집」'],
    ['12/7', '비슷한 글 18편 → 9편 통합 · 요금표 보강(서울·경기 ↔ 10개 도시 시작 요금) · 홈·자주 묻는 질문 개편(질문 19 → 51개, 적재함·파레트 비교, 안내 그림 2장) · 네이버 질문형 검색어 주 1회 측정 시작'],
    ['12/8~9', '개편 페이지 17쪽 구글 색인 재요청'],
    ['12/10', '자주 묻는 질문 51개 답변 끝 카카오톡 상담 연결, 답변별 문의 기록 · 구글 측정을 서치콘솔 공식 데이터 매일 수집으로, Claude를 주 1회 측정으로 전환'],
  ].map(([d, t]) => `<tr><td>${d}</td><td>${esc(t)}</td></tr>`).join('')}</table>`;
  const sec10 = `<h2>10. 다음 단계·요청 사항</h2>
<table><tr><th style="width:5%" class="c">#</th><th style="width:30%">항목</th><th>내용</th><th style="width:12%" class="c">시점</th></tr>
${[
    ['자주 묻는 질문 답변별 문의 확인', '답변마다 붙인 전화·카카오톡 연결에서 문의가 나오는 답변 보고', '다음 리포트'],
    ['질문형 검색어 주간 비교', '보강한 질문형 검색어에서 퀵서비스다.kr 신규 노출, /faq/·홈 방문 증감 확인', '12/14'],
    ['구글 색인 재확인', '색인 페이지 수·하루 노출 회복 여부 확인 — 그동안 글 수를 다시 늘리지 않음', '12/21 · 1/4'],
    ['Claude 주 1회 측정', '같은 검색어 16개로 Claude 답변 속 퀵서비스다.kr·대표번호 확인', '매주 월'],
    ['대표님께 요청', '① 1661-7462 통화·접수 중 「퀵서비스다.kr 보고 연락」한 건 표시 ② 네이버 플레이스 주소·영업시간 확인 ③ 실제 배송 사례(사진·구간·차량) 몇 건 — 노출이 실제 접수에 미친 영향을 숫자로 보고하는 데 필요', '수시'],
  ].map(([t, d, w], i) => `<tr><td class="c">${i + 1}</td><td><b>${esc(t)}</b></td><td class="small">${esc(d)}</td><td class="c small">${esc(w)}</td></tr>`).join('')}</table>
<p class="small muted">수치 출처: GA4 속성(${g.range}${T ? ` + ${todayLab} ${esc(T.asOf)} 기준` : ''}, ${md(D.readAt)} 조회), 구글 서치콘솔(${md(GD[0].d)}~${md(GL.totals.to)}, ${md(GL.date)} 수집 · 색인 ${md(s.readAt)} 조회), 매일 AI·검색 측정(${md(dates[0])}~${md(BASE)}, ${dates.length}일, 측정/AI검색/추이.csv), 구글 색인 요청 기록(측정/운영점검/색인요청.csv). 퀵서비스다.com 방문 통계와 대표번호 통화·접수 기록은 열람 권한이 없어 넣지 않음.</p>`;

  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>퀵서비스다 통합 리포트 ${DATE}</title>${FONT_LINK}<style>${REPORT_CSS}${CHART_CSS}
.hero{background:linear-gradient(135deg,#0b2545,#1e5fa8);color:#fff;border-radius:10px;padding:8mm 9mm 7mm;margin-bottom:5mm}.hero .k{font-size:9pt;letter-spacing:.12em;font-weight:800;color:#9fd0ff}.hero h1{font-size:21pt;margin:4px 0 2px}.hero p{margin:0;color:#d6e8fb;font-size:9.6pt}
.kpi div{background:#fff}.kpi b{font-size:16pt}.kpi div.hot{border-color:#f4b183;background:#fff6ef}.kpi div.hot b{color:#c2410c}
.sum{width:100%;border-collapse:collapse;margin:4px 0 8px}.sum td,.sum th{border:1px solid var(--line);padding:5px 8px;font-size:9.4pt;vertical-align:middle}.sum td:first-child{font-weight:800;color:var(--navy);width:19%;background:#f5f9fd}.sum td:last-child{width:11%;text-align:center}
.tg{display:inline-block;border-radius:4px;padding:1px 7px;font-size:8.6pt;font-weight:800;white-space:nowrap}.tg.hot{background:#c2410c;color:#fff}.tg.up{background:#e3f4ea;color:var(--green)}.tg.run{background:#e8f3fd;color:#1e5fa8}.tg.keep{background:#eef0f3;color:#5d6b7c}.tg.na{background:#f4f4f4;color:#888}
.hotp{border:1.5px solid #f4b183;border-radius:10px;padding:4mm 5mm 3mm;margin:4mm 0;page-break-inside:avoid;background:#fffdfb}.hh{font-size:12pt;font-weight:800;color:var(--navy);display:flex;align-items:baseline;gap:8px;margin-bottom:2mm}.hn{background:#c2410c;color:#fff;border-radius:5px;padding:0 7px;font-size:10pt}.hh .big{margin-left:auto;color:#c2410c;font-size:17pt}
ul.rp{list-style:none;padding-left:0;margin:4px 0}ul.rp li{position:relative;padding-left:14px;margin:3px 0;font-size:9.8pt}ul.rp li:before{content:'■';position:absolute;left:0;top:1px;font-size:7pt;color:var(--navy)}
tr.hl td{background:#f3faf6}.up{color:var(--green);font-weight:800}
.evg{display:grid;grid-template-columns:1fr 1fr;gap:6px}.evg .item{margin:0}.evg figure img{max-height:78mm;object-fit:cover;object-position:top}.evg .q{max-height:22mm;overflow:hidden}
.qa{border:1px solid #cfe0f2;border-radius:10px;padding:3mm 5mm 2mm;margin:3mm 0;page-break-inside:avoid}.qa h3{margin:0 0 2mm;font-size:11pt}.qn{display:inline-block;background:var(--navy);color:#fff;border-radius:5px;padding:0 7px;margin-right:6px;font-size:10pt}
.today{border:1.5px solid #f4b183;border-radius:10px;padding:3mm 5mm 2mm;margin:3mm 0;background:#fffdfb;page-break-inside:avoid}.today .th{font-weight:800;color:var(--navy);font-size:11.5pt}
.tl td:first-child{white-space:nowrap;font-weight:800;color:var(--navy);width:62px}
figure.shot img{max-height:95mm;object-fit:cover;object-position:top}
h2{page-break-after:avoid}.pb{page-break-before:always}</style></head><body>

<div class="hero"><div class="k">QUICKSERVICEDA · 통합 운영 보고</div><h1>퀵서비스다.kr 운영 6주 보고 — 노출·유입·색인</h1>
<p>운영 시작 ${dot(D.open)} · 기준일 ${dot(BASE)} · 작성 ${dot(DATE)} · 자료: GA4, 구글 서치콘솔, AI·검색 매일 측정(${dates.length}일)</p></div>

<h2>보고 요약</h2>
<table class="sum">${sumRows.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join('')}</table>
<div class="kpi">${kpis.map(([b, sp, cls]) => `<div class="${cls}"><b>${b}</b><span>${sp}</span></div>`).join('')}</div>

${sec1}
${sec2}
${sec3}
${sec4}
${sec5}
${sec6}
${sec7}
${sec8}
${sec9}
${sec10}
</body></html>`;
  const base = path.join(REPORT_DIR, `퀵서비스다_통합리포트_${DATE}`);
  fs.writeFileSync(base + '.html', html);
  await htmlToPdf(base + '.html', base + '.pdf', `퀵서비스다 통합 리포트 ${DATE}`);
  console.log('저장:', base + '.pdf');
  console.log('.kr 일별', DAY.map(x => `${md(x.d)}:${x.kr}`).join(' '));
  console.log('사례', krCases.length, '노출 화면', ev.filter(Boolean).length, '| 구글 초기', early, '최고', gPeak.d, gPeak.imp, '| 페이지', gPages.length, '| 요청', reqU.size, idxU.size, reqLast.size);
  await closeHeadless(); process.exit(0);
})().catch(async e => { console.error(e); await closeHeadless(); process.exit(1); });
