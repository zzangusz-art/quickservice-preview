// 통합 리포트(대표 보고용) — 운영 시작부터 기준일까지 방문·문의·AI 노출, 그리고 「.kr 작업이 .com 유입·문의로 이어졌나」에 대한 답
// 입력: 측정/성과_<날짜>.json(GA4·서치콘솔·highlights 고객용 재료), 측정/AI검색/추이.csv + 저장 텍스트(주별 .kr 출처·대표번호·.com 집계)
// 출력: 보고/퀵서비스다_통합리포트_<날짜>.html/.pdf
//   node tools/ai-exposure/overall.mjs [YYYY-MM-DD]
// 원칙: 측정한 값과 추정을 나눠 쓴다. 볼 수 없는 것(.com 방문 통계, 실제 접수 건수)은 「확인 불가」로 둔다.
import fs from 'node:fs';
import path from 'node:path';
import { PROJ, REPORT_DIR, REPORT_CSS, FONT_LINK, esc, htmlToPdf, kstDate, readRows, makeCell, textOf, oldOf, PHONE_RE, QUERIES, addDays, closeHeadless } from './lib.mjs';
import { evidence } from './sections.mjs';
import { bars, n } from './charts.mjs';
import { gscSection, claudeSection, gscDaily, gscWeek, gscRange, gscLatest } from './gsc-claude.mjs';

const DATE = process.argv.slice(2).find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || kstDate();
const D = JSON.parse(fs.readFileSync(path.join(PROJ, '측정', `성과_${DATE}.json`), 'utf8'));
const BASE = D.base;
const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const dot = d => d.replace(/-/g, '.');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);

// ── AI·검색 측정: 주(월요일 시작)별 엔진마다 유효 답변, .kr 노출(출처·링크), 대표번호 언급, .com 노출
const rows = readRows(BASE); const cell = makeCell(rows);
const dates = [...new Set(rows.map(r => r.date))].filter(d => d <= BASE).sort();
const wk = d => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
const ENGS = ['naver', 'naverai', 'bing', 'chatgpt']; // 구글은 12/10부터 서치콘솔 공식 데이터(gsc-claude.mjs), Claude는 주 1회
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
const firstKrW = weeks.find(w => G(w, 'naverai').kr > 0);
const naverComRates = weeks.filter(w => G(w, 'naver').n >= 20).map(w => pct(G(w, 'naver').com, G(w, 'naver').n));
const bingKr = weeks.map(w => G(w, 'bing').kr), bingCom = weeks.map(w => G(w, 'bing').com);
const gptPhone = weeks.filter(w => G(w, 'chatgpt').n >= 20).map(w => G(w, 'chatgpt').phone);
const gptKr = weeks.reduce((s, w) => s + G(w, 'chatgpt').kr, 0);
// Bing: .kr이 처음 자리 잡은 주와 가장 많은 주, .com은 그 전 최고 → 최근 전체 주
const fullW = weeks.filter(w => wDays(w) >= 5);
const bingKrMax = Math.max(...fullW.map(w => G(w, 'bing').kr));
const bingComBefore = Math.max(...fullW.filter(w => w < '2026-11-23').map(w => G(w, 'bing').com));
const bingComAfter = G(fullW.at(-1), 'bing').com;

// ── GA4
const g = D.ga, [mOct, mNov, mDec] = g.months;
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
const ones = s.queries.filter(q => q[3] === 1);

(async () => {
  const ev = [
    await evidence('2026-12-09', 'naverai', '다마스 퀵 요금', '<b>퀵서비스다.kr 안내문을 출처로 인용</b>', '할증 시간(평일 18시·주말 16시 이후)과 요금 안내를 「퀵서비스다의 안내」로 소개하고 출처에 퀵서비스다.kr을 답니다.').catch(() => ''),
    await evidence('2026-12-09', 'naverai', '서울 퀵 비용', '<b>퀵서비스다.kr 출처 노출</b>', '서울 퀵 비용을 묻는 질문에 퀵서비스다.kr 홈 제목·요금 설명이 출처로 붙었습니다(12/8부터).').catch(() => ''),
  ];

  const kpis = [
    [`${g.total.users}명`, `누적 방문자(${g.range})<br>하루 평균 11월 ${f1(per(mNov.users, mNov))}명 → 12월 ${f1(per(mDec.users, mDec))}명`],
    [`${f1(naverGrow)}배`, `네이버 검색 방문(하루 평균)<br>11월 ${f1(per(mNov.naverUsers, mNov))}명 → 12월 ${f1(per(mDec.naverUsers, mDec))}명`],
    [`${totalAct}회`, `문의로 이어진 행동<br>접수·전화·카카오톡·요금 문의`],
    [`${g.naver.actions.contact_call[0]}/${g.actionsTotal.contact_call[0]}회`, `전화 클릭 중 네이버 검색 방문<br>문의 행동 전체로는 ${pct(naverAct, totalAct)}%`],
    [`${g.actionsTotal.order_online[0]}회`, `접수 사이트(1661-7462.com)로 넘어간 클릭<br>${g.actionsTotal.order_online[1]}명`],
    [`${h.exposed[0]} → ${h.exposed[1]}건`, `AI·검색 답변 하루 노출(엔진×검색어)<br>${h.exposedRange} · ${f1(h.exposed[1] / h.exposed[0])}배`],
    [`${nai.last.kr}건`, `네이버 AI탭이 .kr을 출처로 단 답변<br>${wLabel(lastW)} (${md(addDays(firstKrW, -1))}까지 0건)`],
    [`${h.queries[0]}/${h.queries[1]}개`, `노출된 검색어(측정 ${h.queries[1]}개 중)<br>엔진 ${h.engines}곳`],
  ];

  const monthRow = (m) => `<tr><td><b>${m.label}</b> <span class="small muted">${m.range}(${m.days}일)</span></td><td class="c">${m.users}명</td><td class="c"><b>${f1(per(m.users, m))}명</b></td><td class="c">${m.naverUsers}명 <span class="small muted">(${f1(per(m.naverUsers, m))})</span></td><td class="c">${m.sessions}</td><td class="c">${m.pageviews}</td><td class="c">${actN(m)}회 <span class="small muted">(${f2(per(actN(m), m))})</span></td><td class="c">${call(m)}회 <span class="small muted">(${f2(per(call(m), m))})</span></td><td class="c">${order(m)}회</td></tr>`;

  const GD = gscDaily(DATE), GP = gscLatest(DATE);
  const weekTable = `<table class="small"><tr><th rowspan="2">주</th><th rowspan="2" class="c">측정일</th><th colspan="3" class="c">네이버 AI탭</th><th class="c">Bing</th><th class="c">구글(서치콘솔)</th><th class="c">ChatGPT</th></tr>
<tr><th class="c">답변</th><th class="c">.kr 출처</th><th class="c">대표번호 언급</th><th class="c">.kr 링크</th><th class="c">검색 노출</th><th class="c">대표번호 언급</th></tr>
${weeks.map(w => { const a = G(w, 'naverai'); return `<tr><td>${wLabel(w)}</td><td class="c">${wDays(w)}일</td><td class="c">${a.n}</td><td class="c">${a.kr ? `<b class="up">${a.kr}</b>` : 0}</td><td class="c">${a.phone} <span class="muted">(${pct(a.phone, a.n)}%)</span></td><td class="c">${G(w, 'bing').kr ? `<b class="up">${G(w, 'bing').kr}</b>` : 0}</td><td class="c">${(x => x.days ? `${n(x.imp)}회${x.days < 7 ? ` <span class="muted">(${x.days}일)</span>` : ''}` : '-')(gscWeek(GD, w))}</td><td class="c">${G(w, 'chatgpt').phone}</td></tr>`; }).join('')}</table>
<p class="small muted">매일 핵심·지역 검색어 ${QUERIES.length}개(11/8부터 긴 검색어 6개 포함)를 엔진마다 물어 본 결과. 「답변」은 차단·오류를 뺀 유효 답변 수, 마지막 주는 ${wDays(lastW)}일치입니다. 구글 칸은 구글 서치콘솔이 집계한 그 주 검색 노출 횟수입니다(검색 화면 측정은 확인 화면 때문에 12/10부터 서치콘솔로 바꿈, 숫자는 2~3일 늦게 채워짐). 대표번호 언급은 답변 글에 1661-7462가 있는 경우입니다.</p>`;

  const comTable = `<table class="small"><tr><th>주</th><th class="c">네이버 검색: .com 노출 비율</th><th class="c">Bing: .kr</th><th class="c">Bing: .com</th></tr>
${weeks.filter(w => G(w, 'naver').n >= 20).map(w => `<tr><td>${wLabel(w)}</td><td class="c">${pct(G(w, 'naver').com, G(w, 'naver').n)}% <span class="muted">(${G(w, 'naver').com}/${G(w, 'naver').n})</span></td><td class="c">${G(w, 'bing').kr}</td><td class="c">${G(w, 'bing').com}</td></tr>`).join('')}</table>`;

  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>퀵서비스다 통합 리포트 ${DATE}</title>${FONT_LINK}<style>${REPORT_CSS}
.kpi div{background:#fff}.kpi b{font-size:16pt}.kpi div:nth-child(-n+4){border-color:#b9d7f5;background:#f5faff}
.hero{background:linear-gradient(135deg,#0b2545,#1e5fa8);color:#fff;border-radius:10px;padding:8mm 9mm 7mm;margin-bottom:5mm}.hero .k{font-size:9pt;letter-spacing:.12em;font-weight:800;color:#9fd0ff}.hero h1{font-size:21pt;margin:4px 0 2px}.hero p{margin:0;color:#d6e8fb;font-size:9.6pt}
.hl{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;margin:6px 0}.hl div{border-left:4px solid var(--green);background:#f3faf6;padding:5px 9px;border-radius:0 6px 6px 0;font-size:9.5pt}.hl b{color:var(--green)}.hl div.gray{border-color:#9aa9b9;background:#f4f6f8}.hl div.gray b{color:var(--navy)}
.qa{border:1px solid #cfe0f2;border-radius:10px;padding:4mm 6mm 3mm;margin:4mm 0}.qa li,.qa table,.qa p,.qa h3{page-break-inside:avoid}.ev .item{margin:0}.ev figure img{max-height:120mm;object-fit:cover;object-position:top}.qa h3{margin:0 0 2mm;font-size:11.5pt}.qn{display:inline-block;background:var(--navy);color:#fff;border-radius:5px;padding:0 7px;margin-right:6px;font-size:10pt}
.qa ol{padding-left:18px;margin:4px 0}.qa li{margin:4px 0}.ans{font-size:10.6pt;margin:0 0 2mm}
.chart{border:1px solid var(--line);border-radius:8px;padding:8px 10px 4px;margin:6px 0;page-break-inside:avoid}.chart h3{margin:0 0 2px}.chart p{margin:0 0 4px}
.up{color:var(--green);font-weight:800}.tl td:first-child{white-space:nowrap;font-weight:800;color:var(--navy);width:60px}
.nx{border:1px solid var(--line);border-radius:8px;padding:6px 10px;margin:6px 0;page-break-inside:avoid}.nx b{color:var(--navy)}
.pb{page-break-before:always}</style></head><body>

<div class="hero"><div class="k">QUICKSERVICEDA · 통합 리포트</div><h1>퀵서비스다.kr 운영 6주 — 방문·문의·AI 노출</h1>
<p>운영 시작 ${dot(D.open)} · 기준일 ${dot(BASE)} · 작성 ${dot(DATE)} · 자료: 구글 애널리틱스(GA4), 구글 서치콘솔, 매일 AI·검색 측정(${dates.length}일)</p></div>

<h2>한눈에 보기</h2>
<div class="kpi">${kpis.map(([b, sp]) => `<div><b>${b}</b><span>${sp}</span></div>`).join('')}</div>
<div class="hl">
<div><b>네이버 검색 방문</b> — 주 ${nw.map(w => w[3] + '명').join(' → ')}(${nw[0][0]} → ${nw.at(-1)[0]}). 12월 하루 평균 ${f1(per(mDec.naverUsers, mDec))}명으로 11월(${f1(per(mNov.naverUsers, mNov))}명)의 ${f1(naverGrow)}배입니다.</div>
<div><b>문의로 이어진 행동</b> — 6주 동안 ${totalAct}회(온라인 접수 ${g.actionsTotal.order_online[0]}·전화 ${g.actionsTotal.contact_call[0]}·카카오톡 ${g.actionsTotal.contact_kakao[0]}·요금 문의 ${g.actionsTotal.quote_submit[0] + g.actionsTotal.quote_kakao[0]}·빠른 접수 ${g.actionsTotal.quick_book[0]}). ${naverAct}회(${pct(naverAct, totalAct)}%)가 네이버 검색 방문에서 나왔습니다.</div>
<div><b>AI 답변 속 퀵서비스다</b> — AI·검색 답변 노출이 하루 ${h.exposed[0]}건 → ${h.exposed[1]}건. 네이버 AI탭은 11월 말부터 퀵서비스다.kr 안내문(할증 시간·요금)을 출처로 인용하며 대표번호와 함께 보여 줍니다.</div>
<div class="gray"><b>.com 유입</b> — 퀵서비스다.com 방문 통계는 저희가 볼 수 없어 숫자로 확인하지 못했습니다. 확인한 것은 접수 사이트로 넘어간 클릭 ${g.actionsTotal.order_online[0]}회와 AI 답변 속 대표번호 노출입니다(1장).</div>
</div>

<h2>1. 대표님 질문에 대한 답</h2>
<div class="qa"><h3><span class="qn">Q1</span>퀵서비스다.kr 작업이 .com 유입이나 문의로 이어졌나요?</h3>
<p class="ans"><b>.com 방문이 늘었는지는 숫자로 확인할 수 없습니다.</b> 퀵서비스다.com의 방문 통계는 저희에게 열람 권한이 없어, 추정으로 채우지 않고 「확인 불가」로 둡니다. 대신 아래 세 가지는 측정으로 확인했습니다.</p>
<ol>
<li><b>대표번호로 바로 이어지는 노출</b> — 네이버 AI탭 답변에 1661-7462가 나온 비율이 ${wLabel(novW)} ${pct(nai.nov.phone, nai.nov.n)}%(${nai.nov.n}건 중 ${nai.nov.phone}) → ${wLabel(lastW)} <b class="up">${pct(nai.last.phone, nai.last.n)}%</b>(${nai.last.n}건 중 ${nai.last.phone})로 올랐습니다. 같은 기간 네이버 AI탭이 퀵서비스다.kr을 출처로 단 답변은 0건 → ${nai.last.kr}건이고, 그중 ${nai.last.both}건은 대표번호도 함께 보여 줍니다. 답변에서 번호를 보고 바로 전화한 고객은 .kr에도 .com에도 방문 기록이 남지 않습니다.</li>
<li><b>접수 사이트로 넘어간 클릭</b> — .kr의 「온라인 접수」 버튼은 1661-7462.com 접수 화면으로 연결됩니다. 6주 동안 ${g.actionsTotal.order_online[0]}회(${g.actionsTotal.order_online[1]}명)가 넘어갔습니다.</li>
<li><b>검색 결과에서 .com과의 관계</b> — 네이버 검색 결과에 .com이 나오는 비율은 주별 ${Math.min(...naverComRates)}~${Math.max(...naverComRates)}%로 큰 변화가 없었습니다. Bing에서는 .kr이 새로 자리를 잡으면서(주 0건 → 최대 ${bingKrMax}건) 같은 검색어의 .com 노출 일부를 대신했습니다(주 ${bingComBefore}건 → ${bingComAfter}건). 두 주소 모두 같은 대표번호로 연결됩니다.</li>
</ol>
<p class="small muted">ChatGPT도 대표번호를 안내하지만(주 ${Math.min(...gptPhone)}~${Math.max(...gptPhone)}건) 출처가 업체 목록 사이트이고 퀵서비스다.kr 인용은 ${gptKr}건이라 이번 작업의 성과로 세지 않았습니다.</p></div>

<div class="qa"><h3><span class="qn">Q2</span>문의·접수에 의미 있는 변화가 있었나요?</h3>
<table><tr><th>기간</th><th class="c">방문자</th><th class="c">하루 평균</th><th class="c">네이버 검색<br><span class="small">(하루)</span></th><th class="c">세션</th><th class="c">페이지뷰</th><th class="c">문의 행동<br><span class="small">(하루)</span></th><th class="c">전화 클릭<br><span class="small">(하루)</span></th><th class="c">온라인 접수</th></tr>
${[mOct, mNov, mDec].map(monthRow).join('')}</table>
<ol>
<li><b>네이버 검색 방문은 ${f1(naverGrow)}배, 전화 클릭은 하루 ${f2(per(call(mNov), mNov))}회 → ${f2(per(call(mDec), mDec))}회로 늘었습니다.</b> 전화 클릭 ${g.actionsTotal.contact_call[0]}회 중 ${g.naver.actions.contact_call[0]}회, 카카오톡 ${g.actionsTotal.contact_kakao[0]}회 중 ${g.naver.actions.contact_kakao[0]}회가 네이버 검색으로 들어온 방문에서 나왔습니다.</li>
<li><b>12월(1~9일) 온라인 접수 클릭은 ${order(mDec)}회로 11월(${order(mNov)}회)보다 적습니다.</b> 11월 ${order(mNov)}회 중 7회는 11/9 구글 검색 방문자 한 명이 반복해서 누른 것입니다. 12월에 늘어난 네이버 방문은 자주 묻는 질문(/faq/)에서 요금·할증·접수 방법을 읽는 경우가 많고(평균 1분 55초), 대부분 접수 버튼까지 가지 않았습니다. 답을 읽은 자리에서 바로 접수로 이어지게 하는 것이 다음 할 일입니다(7장).</li>
<li><b>실제 접수 건수는 저희가 볼 수 없습니다.</b> 대표번호와 접수 시스템 쪽 기록이기 때문입니다. 1661-7462 통화나 접수 사이트 주문 중 「퀵서비스다.kr에서 보고 연락」한 건을 대표님 쪽에서 표시해 주시면 실제 접수 기여를 숫자로 맞춰 볼 수 있습니다. 사이트 문의 양식으로 남긴 접수는 0건입니다(고객은 전화·카카오톡을 씁니다).</li>
</ol></div>

<div class="qa"><h3><span class="qn">Q3</span>퀵서비스다.kr 방문이 왜 아직 적은가요?</h3>
<ol>
<li><b>새 주소입니다.</b> 10/28에 운영을 시작해 6주가 지났습니다. 검색엔진이 새 사이트를 믿고 위로 올리기까지는 보통 몇 달이 걸립니다.</li>
<li><b>「퀵서비스다」를 아는 고객은 .com으로 갑니다.</b> 상호로 검색하면 오래 운영한 .com이 나오고, .kr은 「서울 퀵 비용」「다마스 적재함 크기」처럼 업체를 처음 찾는 검색에서 방문을 받습니다. 구글 검색 클릭 ${s.clicks}회 중 상호 검색은 ${s.queries[0][1]}회입니다.</li>
<li><b>구글이 사이트를 다시 평가하는 중입니다.</b> 11월 중순 구글이 색인 페이지를 ${s.indexedPeak}쪽 → ${s.indexed}쪽으로 줄였고 ${md(s.readAt)} 현재도 ${s.indexed}쪽입니다. 6주 동안 구글 검색 클릭 ${s.clicks}회·노출 ${n(s.impressions)}회. 그래도 ${ones.map(q => `「${esc(q[0])}」`).join('')}는 1위입니다.</li>
<li><b>AI 답변을 보고 바로 전화하는 고객은 방문으로 잡히지 않습니다.</b> Q1의 1번과 같습니다.</li>
<li><b>퀵 업종 검색 상단은 광고·지도(플레이스)와 기존 업체·플랫폼 사이트가 차지합니다.</b> 11/24~30 측정에서 일반 검색어 상위는 kakaomobility·gosuquick·ssanquick 같은 사이트였습니다.</li>
</ol></div>

<h2>2. 방문 — 일·월 방문자</h2>
<table style="page-break-inside:avoid"><tr><th>기간</th><th class="c">방문자</th><th class="c">하루 평균</th><th class="c">네이버 검색 방문자</th><th class="c">네이버 하루 평균</th><th class="c">세션</th><th class="c">페이지뷰</th></tr>
${[mOct, mNov, mDec].map(m => `<tr><td><b>${m.label}</b> <span class="small muted">${m.range}</span></td><td class="c">${m.users}명</td><td class="c">${f1(per(m.users, m))}명</td><td class="c">${m.naverUsers}명</td><td class="c">${f1(per(m.naverUsers, m))}명</td><td class="c">${m.sessions}</td><td class="c">${m.pageviews}</td></tr>`).join('')}
<tr><td><b>증감</b> <span class="small muted">11월 → 12월, 하루 평균</span></td><td class="c" colspan="2"><span class="up">${userGrow >= 0 ? '+' : ''}${Math.round(userGrow * 100)}%</span></td><td class="c" colspan="2"><span class="up">${f1(naverGrow)}배</span></td><td class="c" colspan="2"><span class="small muted">누적 ${g.total.users}명·세션 ${g.total.sessions}·페이지뷰 ${g.total.pageviews}</span></td></tr></table>
<div class="chart"><h3>일 방문자</h3><p class="small muted">GA4 하루 방문자(명), ${g.range}. 10/28~30은 오픈 점검 방문, 12/7은 개편 배포 확인 방문이 섞여 있을 수 있습니다.</p>
${bars(g.daily.map(([d, v]) => [`${+d.slice(0, 2)}/${+d.slice(3)}`, v]), { h: 150, hi: ['10/28', '11/30', '12/9'], unit: '명', labelEvery: 3 })}</div>
<div class="two">
<div class="chart"><h3>주별 방문자</h3>
<table class="small"><tr><th>주</th><th class="c">방문자</th><th class="c">세션</th><th class="c">네이버 검색</th></tr>${g.weeks.map(w => `<tr><td>${w[0]}</td><td class="c">${w[1]}</td><td class="c">${w[2]}</td><td class="c">${w[3] == null ? '<span class="muted">-</span>' : `<b>${w[3]}</b>`}</td></tr>`).join('')}</table>
<p class="small muted">네이버 검색 방문자는 GA4 유입 출처 「naver」 기준. 11/9 이전 주는 화면에서 읽지 못해 비웠습니다.</p></div>
<div class="chart"><h3>네이버 검색 방문이 들어온 페이지</h3>
<table class="small"><tr><th>페이지</th><th class="c">11월</th><th class="c">12월 1~9일</th></tr>${[...new Set([...g.naverPages['11월'], ...g.naverPages['12월 1~9일']].map(p => p[0]))].map(p => `<tr><td>${esc(p)}</td><td class="c">${(g.naverPages['11월'].find(x => x[0] === p) || [, '-'])[1]}</td><td class="c">${(g.naverPages['12월 1~9일'].find(x => x[0] === p) || [, '-'])[1]}</td></tr>`).join('')}</table>
<p class="small muted">페이지별 방문자(명). 12월 9일 동안 /faq/ 방문자 10명은 11월 한 달(11명)과 비슷하고, 평균 1분 55초 머물렀습니다.</p></div>
</div>

<h2>3. 문의로 이어진 행동</h2>
<table><tr><th>행동</th><th class="c">전체</th><th class="c">누른 사람</th><th class="c">네이버 검색 방문</th><th>설명</th></tr>
${Object.entries(g.actionsTotal).map(([k, v]) => `<tr><td><b>${ACT[k]}</b></td><td class="c">${v[0]}회</td><td class="c">${v[1]}명</td><td class="c">${(g.naver.actions[k] || [0])[0]}회</td><td class="small">${{ order_online: '1661-7462.com 접수 화면으로 연결', contact_call: '1661-7462 전화 연결', contact_kakao: '카카오톡 채널 「퀵서비스다」', quote_submit: '출발·도착·물건을 적어 요금 문의 글 완성', quick_book: '홈 첫 화면 빠른 접수', quote_kakao: '완성한 요금 문의를 카카오톡으로', lead_submit: '11/30에 만든 사이트 문의함(관리자) 저장' }[k]}</td></tr>`).join('')}
<tr><td><b>합계</b></td><td class="c"><b>${totalAct}회</b></td><td class="c">-</td><td class="c"><b>${naverAct}회(${pct(naverAct, totalAct)}%)</b></td><td class="small muted">GA4 이벤트, ${g.range}</td></tr></table>
<p class="small muted">「누른 사람」은 행동별 사용자 수라 더하면 중복이 생깁니다. 구글 검색 방문 ${g.google.users}명에서 ${Object.values(g.google.actions).reduce((a, v) => a + v[0], 0)}회(그중 온라인 접수 8회는 2명), 직접 방문(주소 입력·북마크 등) ${g.direct.users}명과 기타에서 나머지 ${totalAct - naverAct - Object.values(g.google.actions).reduce((a, v) => a + v[0], 0)}회가 나왔습니다.</p>

<h2>4. AI·검색 노출</h2>
<div class="kpi"><div><b>${h.exposed[0]} → ${h.exposed[1]}건</b><span>하루 노출(엔진×검색어)<br>${h.exposedRange}</span></div><div><b>${h.peak[0]}건</b><span>하루 최고 기록(${h.peak[1]})</span></div><div><b>${h.queries[0]}/${h.queries[1]}개</b><span>노출된 검색어<br>엔진 ${h.engines}곳</span></div><div><b>${h.newCases}건</b><span>첫 주에는 없다가<br>지금 노출되는 사례</span></div></div>
<p class="small">엔진별 노출률(첫 주 → 최근 주): ${h.rates.filter(r => !/^구글/.test(r[0])).map(r => `${esc(r[0])} ${r[1] == null ? '-' : r[1] + '%'} → <b class="up">${r[2]}%</b>`).join(' · ')}. 오래 노출: ${h.long.map(l => `[${l[0]}] 「${esc(l[1])}」 ${l[2]}일`).join(' · ')}.</p>
<h3>퀵서비스다.kr 출처와 대표번호 — 주별</h3>
${weekTable}
<h3>Claude — 주 1회 측정</h3>
${claudeSection(DATE)}
<div class="two">
<div><h3>.com과의 관계</h3>${comTable}<p class="small muted">네이버 검색 결과의 .com 비율은 그대로이고, Bing에서는 .kr이 .com 자리 일부를 대신했습니다. 두 주소 모두 같은 번호로 연결됩니다.</p></div>
<div><h3>네이버 모바일 질문형 검색어</h3><p class="small">${md(D.questionBase.date)}에 네이버 모바일에서 「퀵 야간할증」「다마스 적재함 크기」처럼 묻는 검색어 ${D.questionBase.checked}개를 확인한 결과 <b>${D.questionBase.kr}개에서 퀵서비스다.kr이 나왔습니다</b>(대부분 자주 묻는 질문 페이지). 같은 날 홈·자주 묻는 질문을 이 질문들에 맞춰 보강했고, 매주 월요일 24개를 다시 재서 늘었는지 확인합니다(첫 비교 12/14).</p></div>
</div>
<h3>노출 화면</h3>
<div class="two ev">${ev.join('')}</div>
<p class="small muted">Bing에서는 「퀵서비스다」「서울퀵」「인천 퀵서비스」「전국 퀵서비스」「경기 퀵서비스」 등에서 퀵서비스다.kr 링크가 나옵니다(위 주별 표).</p>

<h2>5. 구글 검색 — 서치콘솔</h2>
${gscSection(DATE, { whole: true, keep: false })}
<div class="note" style="page-break-inside:avoid"><b>색인</b> — 구글은 11/11~14 사이트를 다시 수집하면서 색인 페이지를 ${s.indexedPeak}쪽에서 ${s.indexed}쪽으로 줄였습니다(「크롤링됨 - 현재 색인 안 됨」 ${s.crawledNotIndexed}쪽, ${md(s.readAt)} 확인). 새 사이트가 짧은 기간에 글을 많이 올리면 흔히 거치는 재평가 구간으로 보고, 비슷한 글을 합치고(18편 → 9편) 기본 페이지에 내용을 모았습니다. 회복에는 몇 주~몇 달이 걸릴 수 있고 시점을 장담할 수는 없습니다.${GP ? ((x, y) => ` 하루 평균 검색 노출은 운영 첫 ${x.days}일(10/28~11/7) ${(x.imp / x.days).toFixed(1)}회, 최근 28일(${md(GP.totals.from)}~${md(GP.totals.to)}) ${(y.imp / y.days).toFixed(1)}회입니다.`)(gscRange(GD, '2026-10-28', '2026-11-07'), gscRange(GD, GP.totals.from, GP.totals.to)) : ''}</div>

<h2>6. 그동안 한 일</h2>
<table class="tl">${[
    ['10/28', '퀵서비스다.kr 운영 시작. GA4·구글 서치콘솔·네이버 서치어드바이저 등록, 요금·차량·서비스·지역 안내 페이지 공개'],
    ['10/29', 'Bing·다음 등록, 매일 AI·검색 노출 측정 시작(네이버·네이버 AI탭·구글·Bing·ChatGPT·Gemini 등)'],
    ['11/2~11', '물류 가이드 글 발행, 「접수하기」 버튼을 접수 사이트에 바로 연결, 지역 키워드(강남퀵·부평퀵·수원퀵…) 연결'],
    ['11/16~17', '구글 재평가 확인 → 글 설명·제목 정리, 같은 지역 글끼리 연결'],
    ['11/30', '사이트 문의 접수 기능(관리자 문의함), 네이버 웹문서 수집 요청 목록 작성'],
    ['12/2', '기사 모집 페이지(/recruit/) — 「퀵서비스 기사모집」「인성퀵 기사모집」'],
    ['12/7', '비슷한 글 18편을 9편으로 합치고 요금표 보강(서울·경기 ↔ 10개 도시 시작 요금)'],
    ['12/7', '홈·자주 묻는 질문 개편: 홈 이용 안내 9절, 질문 19 → 51개, 적재함·파레트 비교, 안내 그림 2장. 네이버 질문형 검색어 주 1회 측정 시작'],
    ['12/10', '자주 묻는 질문 51개 답변 끝에 카카오톡 상담 연결(전화·요금 문의와 함께), 어느 답변에서 문의가 나오는지 따로 기록. 구글 측정을 서치콘솔 공식 데이터 매일 수집으로, Claude를 주 1회 측정으로 바꿈'],
  ].map(([d, t]) => `<tr><td>${d}</td><td>${esc(t)}</td></tr>`).join('')}</table>

<h2>7. 다음 단계</h2>
${[
    ['자주 묻는 질문 답변별 문의 확인', '12월 네이버 방문이 가장 오래 머무는 곳입니다. 12/10부터 답변마다 전화·카카오톡 연결을 두고 어느 답변에서 문의가 나오는지 따로 기록하고 있어, 다음 리포트에서 답변별로 보여 드립니다.'],
    ['질문형 검색어 주간 비교(12/14 첫 결과)', '보강한 12개 검색어에서 퀵서비스다.kr이 새로 나오는지, /faq/·홈으로 들어오는 방문이 느는지 봅니다.'],
    ['구글 색인 재확인(12/21·1/4)', '색인 페이지 수와 하루 노출이 돌아오는지 확인합니다. 그동안 글 수를 다시 늘리지 않습니다.'],
    ['대표님께 부탁드릴 것', '① 1661-7462 통화·접수 중 「홈페이지(퀵서비스다.kr)를 보고 연락」한 건 표시 ② 네이버 플레이스 주소·영업시간 확인 ③ 실제 배송 사례(사진·구간·차량) 몇 건. 셋 다 검색 노출과 실제 접수 기여를 숫자로 보여 드리는 데 필요합니다.'],
  ].map(([t, d], i) => `<div class="nx"><b>${i + 1}. ${esc(t)}</b><br><span class="small">${esc(d)}</span></div>`).join('')}
<p class="small muted">수치 출처: GA4 속성(${g.range}, ${md(D.readAt)} 조회), 구글 서치콘솔(${s.range}, ${md(s.readAt)} 조회), 매일 AI·검색 측정(${md(dates[0])}~${md(BASE)}, ${dates.length}일, 측정/AI검색/추이.csv). 퀵서비스다.com 방문 통계와 대표번호 통화·접수 기록은 저희가 볼 수 없는 자료라 넣지 않았습니다.</p>
</body></html>`;
  const base = path.join(REPORT_DIR, `퀵서비스다_통합리포트_${DATE}`);
  fs.writeFileSync(base + '.html', html);
  await htmlToPdf(base + '.html', base + '.pdf', `퀵서비스다 통합 리포트 ${DATE}`);
  console.log('저장:', base + '.pdf');
  console.log('주별 네이버 AI탭', weeks.map(w => `${wLabel(w)} n${G(w, 'naverai').n} kr${G(w, 'naverai').kr} ph${G(w, 'naverai').phone} both${G(w, 'naverai').both}`).join(' | '));
  console.log('네이버 .com 비율', naverComRates.join(','), '| Bing kr', bingKr.join(','), 'com', bingCom.join(','), '| GPT phone', gptPhone.join(','), 'kr', gptKr);
  await closeHeadless(); process.exit(0);
})().catch(async e => { console.error(e); await closeHeadless(); process.exit(1); });
