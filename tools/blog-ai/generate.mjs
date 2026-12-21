// 퀵서비스다 물류 가이드 — AI 글 자동 작성기 (GitHub Actions가 매일 09:23·15:23 KST 실행, 하루 1편. 실제 배송 사례가 있으면 사례 글이 먼저)
// 사용:
//   node tools/blog-ai/generate.mjs              다음 주제 1편 작성 → 검증 통과 시 content/blog/<slug>.md 로 발행
//   node tools/blog-ai/generate.mjs --count 3    3편 연속 작성
//   node tools/blog-ai/generate.mjs --topic id   특정 주제
//   node tools/blog-ai/generate.mjs --check      API 호출 없이 기존 글 전체를 같은 검증기로 검사
//   node tools/blog-ai/generate.mjs --facts      글에 쓸 수 있는 사실 목록 출력(사람이 직접 쓸 때)
//   node tools/blog-ai/generate.mjs --weekly     예약 실행용: 사례가 없으면 금요일 회차만 써서 주 1편(사례가 있으면 월·수·금 주 3편까지). 2026-12-07 비슷한 글이 쌓여 색인이 빠진 뒤 주 2편에서 줄임
//   node tools/blog-ai/generate.mjs --daily      예약 실행용(2026-12-21~): 오늘 날짜 글이 없을 때만 1편. 미리 써 둔 예약 글이 있는 날은 쉼. 두 번째 회차는 첫 회차가 실패했을 때만 씀
//   node tools/blog-ai/generate.mjs --dry-run    API 호출 없이 다음에 쓸 글(사례·주제)만 출력
//   node tools/blog-ai/generate.mjs --check-key  글을 쓰지 않고 API 키가 작동하는지만 확인(모델 목록 조회 + 같은 옵션으로 16토큰 호출 1번)
// 실제 배송 사례: content/cases/*.json(작성법은 content/cases/README.md). 사례에 적힌 사실만 쓰고 지어내지 않는다.
// 제목 키워드: _topics.json의 titleKeyword(네이버 블로그 2026년 1월 이후 글 제목의 키워드, 오래된 순). 글 제목은 이 키워드로 시작한다(사례 글 포함).
// 2026-11-17부터 붙여 늘인 단어(「안산퀵 안산퀵서비스」)는 긴 쪽만 쓴다(kwTokens) — 제목은 첫 단어로 시작하고 나머지 단어를 모두 포함.
// 남은 주제(todo)가 6개 아래로 떨어지면 기존 글과 겹치지 않는 새 주제를 AI에게 받아 대기열에 보충한다.
// 검증에 실패한 글은 발행하지 않고 content/drafts/ 에 남긴다(사람이 고쳐서 content/blog/ 로 옮기면 발행).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter, loadPosts, isInternal } from '../blog/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BLOG = path.join(ROOT, 'content/blog');
const DRAFTS = path.join(ROOT, 'content/drafts');
const TOPICS = path.join(BLOG, '_topics.json');
const CASES = path.join(ROOT, 'content/cases');
const MODEL = process.env.BLOG_MODEL || 'claude-opus-5-5';
const args = process.argv.slice(2);
const flag = n => args.includes(n);
const opt = n => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };

const D = await import('../../src/data.mjs');
const { SITE, START_FARES, FARE_RULES, PAYMENT, MOTO_TIME, MOTO_SIZE, SMALL_VEHICLES, TRUCKS, TRUCK_LIMITS, BODY_TYPES, CARGO_TYPES, INTERCITY, INTERCITY_NOTE, BUSINESS, FAQ, MARKET, SAVE_TIPS, BLOG_CATEGORIES, SERVICES, ASOF_LABEL, avg } = D;
const won = n => n.toLocaleString('ko-KR') + '원';

// ── 사실 목록: 사이트 데이터(src/data.mjs)에서만 만든다. 순서를 고정해 프롬프트 캐시가 유지되게 한다
function factSheet() {
  const L = [];
  L.push(`[업체] ${SITE.name}(${SITE.nameEn}). 서울·인천·경기 퀵서비스와 전국 화물운송 주선. ${SITE.freightLicense}. 대표전화 ${SITE.phone}(24시간·365일 접수). 카카오톡 채널 '퀵서비스다'. 사무실 ${SITE.address.full}. 사업자등록번호 ${SITE.bizNo}.`);
  L.push(`[운행 지역] ${SITE.area}.`);
  for (const f of START_FARES) L.push(`[시작 요금] ${f.label}: ${won(f.from)}부터(${ASOF_LABEL} 기준, ${SITE.vat}) — ${f.note}.`);
  L.push(`[요금 원리] ${FARE_RULES.basis}`);
  L.push(`[할증] ${FARE_RULES.surchargeWhen.map(s => `${s.k}(${s.v})`).join(', ')}.`);
  L.push(`[왕복] ${FARE_RULES.roundTrip}`);
  L.push(`[과적] ${FARE_RULES.overload}`);
  L.push(`[취소] ${FARE_RULES.cancelRule} ${FARE_RULES.cancel.map(c => `${c.k} ${c.v ? won(c.v) : '전화 문의'}`).join(', ')}.`);
  L.push(`[다마스·라보 요금] ${FARE_RULES.damasBase}`);
  L.push(`[다음 날 하차] ${FARE_RULES.nextDay}`);
  L.push(`[여유 배차] ${FARE_RULES.relaxed}`);
  L.push(`[급송] ${FARE_RULES.express}`);
  L.push(`[연계배송 할증] ${FARE_RULES.intercitySurcharge}`);
  L.push(`[결제] ${PAYMENT.methods.join(', ')}. ${PAYMENT.note} ${PAYMENT.invoice}`);
  L.push(`[오토바이 소요 시간] ${MOTO_TIME.map(t => `${t.k} ${t.v}`).join(', ')}.`);
  L.push(`[오토바이 적재] ${MOTO_SIZE.map(m => `${m.k}: ${m.v}`).join(' / ')}. 최대 25kg. 기본요금 기준은 중간 상자 1개·20kg.`);
  for (const v of SMALL_VEHICLES) L.push(`[차량] ${v.name}: ${v.max}, ${v.size}. 맞는 물건: ${v.use}. ${v.note}`);
  for (const t of TRUCKS) L.push(`[화물차 제원] ${t.ton}: 적재함 폭 ${t.w}cm, 길이 ${t.len[0] === t.len[1] ? t.len[0] : t.len.join('~')}cm, 지상고 ${t.deck}cm${t.cbm ? `, 부피 약 ${t.cbm}CBM` : ''}, 탑차·윙바디 높이 ${t.top[0] === t.top[1] ? t.top[0] : t.top.join('~')}cm.`);
  for (const t of TRUCK_LIMITS) L.push(`[적재 한도] ${t}`);
  for (const b of BODY_TYPES) L.push(`[적재함 형태] ${b.name}: ${b.desc}`);
  for (const c of CARGO_TYPES) L.push(`[화물 운송] ${c.k}: ${c.v}`);
  for (const m of INTERCITY) L.push(`[연계배송] ${m.name}: 최대 ${m.hours}시간 이내 문전 배송, ${won(m.from)}부터(차등 있음). 구간 ${m.routes}. 접수 때 확인: ${m.check}. ${m.desc}`);
  L.push(`[연계배송 접수] ${INTERCITY_NOTE}`);
  L.push(`[기업 월 정산] 대상: ${BUSINESS.who.join(', ')}. 서비스: ${BUSINESS.services.join(', ')}. ${BUSINESS.benefits.join(' ')} ${BUSINESS.contract}`);
  for (const t of SAVE_TIPS) L.push(`[요금 줄이기] ${t.t}: ${t.d}`);
  L.push(`[타사 비교] ${MARKET.note} ${MARKET.sets.map(s => `${s.label}: 퀵서비스다 ${won(s.ours)}, 비교 업체 ${s.others.map(o => won(o.v)).join('·')}(평균 ${won(avg(s.others.map(o => o.v)))})`).join(' / ')}. 업체명은 쓰지 않는다.`);
  L.push('[손해배상] 배송장에 물건 가액을 적으면 그 가액이 배상 기준, 적지 않으면 이용약관상 손해배상 한도 50만 원. 50만 원이 넘거나 특별히 조심할 물건은 접수 때 알린다. 가액 300만 원 초과 물건은 이륜차 배송을 거절할 수 있다(이용약관).');
  for (const f of FAQ) L.push(`[FAQ] ${f.q} → ${f.a}`);
  return L.join('\n');
}
function allowedNumbers(sheet) {
  const set = new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '2026', '2027', '24', '365', '50', '300']);
  for (const m of sheet.matchAll(/\d[\d,]*(?:\.\d+)?/g)) set.add(m[0].replace(/,/g, ''));
  return set;
}

const COMPETITORS = ['하나로퀵', '고수퀵', '전진퀵', '다배달', '빠름퀵', '트래블퀵', '퀵스콜', '8585퀵', '카카오T', '카카오 T', '카카오퀵', '배민', '바로고', '부릉', '생각대로', '고고밴', '짐캐리', '인성퀵', '원더스', '오늘의픽업', '로지올', '용달넷', '화물맨', '전국24시콜'];
const BANNED = [
  [/최고의|최상의|업계 ?1위|국내 ?1위|유일한|유일하게|단연|압도적|완벽한|완벽하게|혁신적인|놀라운|무조건|100% ?보장|100% ?만족/, '최상급·과장 표현'],
  [/파손 ?걱정(?:이)? 없|절대 (?:늦지|파손)|반드시 도착|늦으면 (?:전액|무료)|보장합니다/, '보장성 단정'],
  [/알아보겠습니다|살펴보겠습니다|결론적으로|요약하자면|꿀팁|정리해 ?드리겠습니다|에 대해 알아|🙂|😊|👍|✨|💡|🚚|📦/, '상투 표현·이모지'],
];
const UNITS = /(\d[\d,]*(?:\.\d+)?)\s*(원|kg|cm|CBM|m|톤|분|시간|시|%|개|일|km|명|건)/g;

// 네이버 제목 키워드를 제목용 단어로 정리(2026-11-17 사용자 결정): 「안산퀵 안산퀵서비스 비용」처럼 앞말을 그대로 늘인 단어는
// 긴 쪽만 남긴다 → [안산퀵서비스, 비용]. 같은 단어가 두 번이면 한 번만.
const kwTokens = kw => { const w = String(kw || '').trim().split(/\s+/).filter(Boolean); return w.filter((t, i) => !(w[i + 1] && w[i + 1].startsWith(t)) && w.indexOf(t) === i); };

// ── 작성 기준 v2(2026-12-10, AEO&GEO/블로그_작성기준_v2.md): 분량 2,000~5,500자, 한눈에 보기, 질문형 소제목, 구간 900자, 표, FAQ 3개, 내부 링크 2개, 반복 금지
// 적용 대상: 발행기가 새로 쓰는 글(검증 시 v2: true, 발행 파일 머리말 rules: v2) + date >= V2_FROM 인 글.
// 예약 글 12-18·12-25·2027-01-01 3편은 2026-12-14 v2로 다시 써서 머리말에 rules: v2를 붙였다. 이미 공개된 12-11 글(v1)과 그 이전 글은 v1 기준으로 계속 검사한다
// (날짜만으로 가르면 01-01 09:23 AI 글이 v1로 빠지므로 표시를 함께 쓴다).
const V2_FROM = '2027-01-02';
const isV2 = (meta, force) => !!force || meta.rules === 'v2' || String(meta.date || '') >= V2_FROM;
const QUESTION_H = /\?\s*$|나요|까|무엇|어떻게|왜|얼마|차이/;
const plainText = s => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '');
// 기준일 문구(「2026년 10월 기준」「2026년 10월 23일 네이버 예약 기준」「2026-10-20 기준」)는 v2가 숫자마다 붙이라고 하므로 6어절 반복 검사에서 뺀다
const ASOF_RE = /\d{4}(?:년\s*\d{1,2}월(?:\s*\d{1,2}일)?|-\d{2}-\d{2})(?:\s*네이버 예약)?\s*기준/g;
function checkV2(body, keyword) {
  const errs = [];
  const len = body.replace(/\s+/g, '').length;
  if (len < 2000 || len > 5500) errs.push(`본문 길이 ${len}자(공백 제외): 2,000~5,500자(목표 2,500~4,000자)`);
  const lines = body.replace(/\r/g, '').split('\n');
  const firstH = lines.findIndex(l => /^#{2,3}\s/.test(l));
  const intro = (firstH < 0 ? lines : lines.slice(0, firstH)).join('\n').trim();
  const introBlocks = intro.split(/\n\s*\n/).filter(b => b.trim());
  if (!intro || /^(#|\||[-*]\s|\d+[.)]\s|>)/.test(intro)) errs.push('첫 문단은 질문에 바로 답하는 일반 문단이어야 함');
  else if (introBlocks.length > 1) errs.push(`첫 소제목 앞에는 직답 문단 1개만(현재 ${introBlocks.length}개)`);
  const h2 = lines.filter(l => /^##\s/.test(l)).map(l => l.replace(/^##\s+/, '').trim());
  if (h2.length < 6 || h2.length > 9) errs.push(`## 소제목 ${h2.length}개: 6~9개(한눈에 보기·자주 묻는 질문 포함)`);
  if (h2[0] !== '한눈에 보기') errs.push('첫 문단 바로 다음 소제목은 "## 한눈에 보기"');
  else {
    const at = lines.findIndex(l => /^##\s+한눈에 보기\s*$/.test(l)), end = lines.findIndex((l, i) => i > at && /^#{2,3}\s/.test(l));
    const items = lines.slice(at + 1, end < 0 ? undefined : end).filter(l => /^\s*(?:[-*]|\d+[.)])\s+\S/.test(l)).length;
    if (items < 3 || items > 5) errs.push(`"한눈에 보기" 목록 ${items}줄: 3~5줄`);
  }
  const main = h2.filter(t => t !== '한눈에 보기' && !/^자주 묻는 질문/.test(t));
  const q = main.filter(t => QUESTION_H.test(t)).length;
  if (main.length && q * 2 < main.length) errs.push(`질문형 본문 소제목 ${q}/${main.length}개: 절반 이상을 질문형으로(…인가요? …얼마인가요? …어떻게 하나요? …차이는?)`);
  let head = '(첫 문단)', size = 0;
  const flush = () => { if (size > 900) errs.push(`"${head}" 구간 ${size}자: 소제목 사이 900자 이하(넘으면 소제목을 나눔)`); };
  for (const l of lines) { if (/^#{2,3}\s/.test(l)) { flush(); head = l.replace(/^#+\s+/, '').trim(); size = 0; } else size += l.replace(/\s+/g, '').length; }
  flush();
  if (!/^\|.*\|\s*\n\|\s*:?-{2,}/m.test(body)) errs.push('마크다운 표 1개 이상 필요');
  if ((body.match(/^###\s+Q\./mg) || []).length < 3) errs.push('FAQ 질문(### Q.) 3개 이상 필요');
  const links = new Set([...body.matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]).filter(h => !/^(https?:|tel:|#)/.test(h) && h && isInternal(h)));
  if (links.size < 2) errs.push(`내부 링크 ${links.size}개: 서로 다른 사이트 안 페이지 2개 이상`);
  // 반복: 같은 문장(공백 제외 15자 이상) 2번, 같은 6어절 묶음 3번 이상이면 실패(소제목·표 제외)
  const prose = lines.filter(l => l.trim() && !/^#/.test(l) && !/^\|/.test(l)).map(l => plainText(l.replace(/^\s*(?:[-*]|\d+[.)]|>)\s+/, '')));
  const sent = new Map();
  for (const l of prose) for (const s of l.split(/(?<=[.!?])\s+/)) { const k = s.replace(/\s+/g, ''); if (k.length >= 15) sent.set(k, (sent.get(k) || 0) + 1); }
  for (const [k, n] of sent) if (n >= 2) errs.push(`같은 문장 ${n}번: "${k.slice(0, 30)}…"`);
  const kw = String(keyword || '').split(/\s+/).filter(Boolean);
  const sh = new Map();
  for (const l of prose) {
    const w = l.replace(ASOF_RE, ' ').split(/\s+/).map(x => x.replace(/^[("'「『]+|[.,!?·:;)"'」』]+$/g, '')).filter(Boolean);
    for (let i = 0; i + 6 <= w.length; i++) { const g = w.slice(i, i + 6); if (kw.length && g.every(x => kw.some(k => x.startsWith(k)))) continue; const k = g.join(' '); sh.set(k, (sh.get(k) || 0) + 1); }
  }
  const rep = [...sh].filter(([, n]) => n >= 3);
  if (rep.length) errs.push(`같은 6어절 묶음 3번 이상: ${rep.slice(0, 3).map(([k, n]) => `"${k}"(${n}번)`).join(', ')}`);
  return errs;
}

function validate(md, { allowed, slugs, keyword, v2 }) {
  const errs = [];
  let meta, body;
  try { ({ meta, body } = parseFrontmatter(md)); } catch (e) { return { ok: false, errs: ['머리말 형식 오류: ' + e.message] }; }
  for (const k of ['title', 'description', 'slug', 'category', 'tags']) if (!meta[k] || (Array.isArray(meta[k]) && !meta[k].length)) errs.push(`머리말 ${k} 누락`);
  if (meta.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug)) errs.push('slug는 영문 소문자·숫자·하이픈만');
  if (meta.slug && slugs.has(meta.slug)) errs.push(`이미 있는 slug: ${meta.slug}`);
  if (meta.category && !BLOG_CATEGORIES.includes(meta.category)) errs.push(`category는 ${BLOG_CATEGORIES.join('/')} 중 하나`);
  if (meta.title && (meta.title.length < 12 || meta.title.length > 60)) errs.push(`제목은 12~60자(현재 ${meta.title.length}자)`);
  if (keyword && meta.title) {
    const toks = kwTokens(keyword), w = String(keyword).trim().split(/\s+/);
    if (!meta.title.startsWith(toks[0])) errs.push(`제목은 「${toks[0]}」로 시작해야 함(현재: ${meta.title})`);
    const miss = toks.filter(x => !meta.title.includes(x));
    if (miss.length) errs.push(`제목에 키워드 「${miss.join('」「')}」가 빠짐(현재: ${meta.title})`);
    for (let i = 0; i < w.length - 1; i++) if (w[i + 1].startsWith(w[i]) && meta.title.includes(`${w[i]} ${w[i + 1]}`)) errs.push(`제목에 「${w[i]} ${w[i + 1]}」처럼 같은 말을 붙여 반복하지 않음`);
  }
  // 검색 결과 제목·설명(2026-12-14, 네이버 노출용): seo_title은 「OO퀵」처럼 붙여 쓴 퀵 검색어로 시작하고, 상호 「 | 퀵서비스다」는 빌드가 붙인다(build.mjs postTitle)
  if (!meta.seo_title) errs.push('머리말 seo_title 누락(검색 결과 제목, 상호는 빌드가 붙임)');
  else {
    const full = [...`${meta.seo_title} | 퀵서비스다`].length;
    if (full < 20 || full > 32) errs.push(`검색 제목은 상호 포함 20~32자(현재 ${full}자: ${meta.seo_title} | 퀵서비스다)`);
    if (meta.seo_title.includes('퀵서비스다')) errs.push('seo_title에는 상호를 넣지 않음(빌드가 붙임)');
    if (!/퀵|용달|화물|택배/.test(meta.seo_title)) errs.push('seo_title에 퀵 관련 검색어(OO퀵·용달·화물·택배)가 없음');
    if (keyword && !meta.seo_title.startsWith(kwTokens(keyword)[0])) errs.push(`seo_title은 「${kwTokens(keyword)[0]}」로 시작해야 함(현재: ${meta.seo_title})`);
  }
  if (meta.description && (meta.description.length < 60 || meta.description.length > 95)) errs.push(`설명은 60~95자(현재 ${meta.description.length}자, 네이버 검색 결과에 잘리지 않게)`);
  const len = (body || '').replace(/\s+/g, '').length;
  if (!/\n##\s+자주 묻는 질문/.test('\n' + body)) errs.push('"## 자주 묻는 질문" 섹션 없음');
  if (isV2(meta, v2)) errs.push(...checkV2(body || '', keyword));
  else { // v1(2026-12-10까지 쓴 글·예약 글)
    if (len < 900 || len > 4500) errs.push(`본문 길이 ${len}자(공백 제외) — 900~4,500자`);
    if ((body.match(/\n###\s+Q\./g) || []).length < 2) errs.push('FAQ 질문(### Q.) 2개 이상 필요');
    if ((body.match(/^##\s/mg) || []).length < 4) errs.push('## 소제목 4개 이상 필요(FAQ 포함)');
  }
  for (const [re, why] of BANNED) { const m = md.match(re); if (m) errs.push(`금지 표현(${why}): "${m[0]}"`); }
  for (const c of COMPETITORS) if (body.includes(c)) errs.push(`타사 상호 사용: ${c}`);
  for (const m of body.matchAll(/(?<![\d-])(1[5-9]\d\d)-\d{4}/g)) if (m[0] !== SITE.phone) errs.push(`다른 업체 전화번호로 보이는 번호: ${m[0]}`);
  for (const m of md.matchAll(/https?:\/\/[^\s)]+/g)) errs.push(`외부 링크 금지: ${m[0]}`);
  for (const m of body.matchAll(/\]\(([^)\s]+)\)/g)) if (!/^https?:/.test(m[1]) && !isInternal(m[1])) errs.push(`허용되지 않은 내부 링크: ${m[1]}`);
  const unknown = new Set();
  for (const m of body.matchAll(UNITS)) { const n = m[1].replace(/,/g, ''); if (!allowed.has(n)) unknown.add(m[0]); }
  if (unknown.size) errs.push(`사실 목록에 없는 수치: ${[...unknown].join(', ')}`);
  return { ok: errs.length === 0, errs, meta, len, v2: isV2(meta, v2) };
}

const LINKS = ['area/', 'pricing/', 'pricing/#compare', 'vehicles/', 'vehicles/#recommend', 'business/', 'faq/', 'about/', ...SERVICES.map(s => s.slug)];
const SYSTEM = sheet => `당신은 퀵서비스·화물운송 주선 업체 "퀵서비스다" 홈페이지의 "물류 가이드" 담당 에디터입니다. 물건을 보내려는 사람이 검색창이나 AI 비서에게 묻는 질문에, 업체가 직접 확인한 사실로 답하는 글을 씁니다. 독자는 사무실 총무·구매 담당자, 소상공인, 이사·중고거래를 하는 개인입니다.

# 반드시 지킬 것
- 아래 [사실 목록]에 있는 내용만 사실로 씁니다. 목록에 없는 요금·구간별 금액·시간·통계·후기·사례를 만들지 않습니다. 특정 구간(예: 강남→판교)의 금액은 쓰지 말고 "출발·도착 동을 알려 주면 확정 요금을 먼저 안내한다"고 씁니다.
- 지역을 다루는 글이라도 그 지역에 대해 사실 목록에 없는 정보(교통 상황, 거리, 건물명 등)를 단정하지 않습니다.
- 다른 퀵·화물 업체의 상호나 전화번호를 쓰지 않습니다. 시장 비교는 [사실 목록]의 공개 요금 비교만 조회 시점과 함께 씁니다. 다른 업체를 깎아내리지 않습니다.
- 최상급·과장 표현(최고, 1위, 유일, 완벽, 무조건, 보장)과 상투 표현(알아보겠습니다, 결론적으로, 꿀팁), 이모지를 쓰지 않습니다.
- 요금은 바뀔 수 있으니 "${ASOF_LABEL} 기준", "부가세 별도"를 함께 씁니다.

# 문체
- 존댓말 "-습니다/-입니다"체. 한 문장은 짧게, 한 문단은 2~4문장.
- 첫 문단에서 질문에 바로 답합니다(결론 먼저). 그다음 이유와 숫자.
- 현장에서 상담하는 사람이 설명하듯 구체적으로. 같은 문장 구조를 반복하지 않고, 문단을 "~하는 것이 중요합니다" 같은 말로 끝내지 않습니다.
- 내부 링크는 다음 경로만 씁니다(사이트 루트 기준, 앞에 / 없이): ${LINKS.join(', ')}, 그리고 이미 발행된 글 blog/<slug>/. 전화 링크는 [1661-7462](tel:16617462). 외부 링크는 쓰지 않습니다.

# 글 구성 (작성 기준 v2, 검사기가 그대로 확인합니다)
- 한 질문을 깊게 다룹니다. 본문은 공백 제외 2,500~4,000자로 씁니다. 2,000자보다 짧거나 5,500자보다 길면 발행되지 않습니다.
- 분량이 모자라면 같은 말을 늘리지 말고, 같은 질문 안의 하위 질문(요금이 정해지는 방식, 차량 고르기, 접수 때 알려 줄 것, 예외 상황)을 더 다룹니다.
- 첫 문단은 2~3문장으로 질문에 바로 답하고 검색어를 넣습니다. 첫 문단은 하나만 씁니다.
- 첫 문단 바로 다음에 "## 한눈에 보기"를 두고 목록 3~5줄을 씁니다. 각 줄은 숫자나 조건이 들어간 한 문장이고, 본문 문장을 그대로 옮기지 않습니다. "요약하자면" 같은 말은 쓰지 않습니다.
- "##" 소제목은 한눈에 보기와 자주 묻는 질문을 합쳐 6~9개입니다. 나머지 본문 소제목의 절반 이상은 사람이 AI에게 묻는 문장 그대로 씁니다(예: "오토바이 퀵 요금은 얼마인가요?", "다마스와 라보의 차이는?", "접수는 어떻게 하나요?").
- 소제목 사이 글은 250~600자로 씁니다. 한 구간이 900자를 넘으면 소제목을 하나 더 나눕니다.
- 마크다운 표를 1개 이상 넣습니다(요금, 차량 규격, 비교, 접수 체크리스트 중 글에 맞는 것). 표를 이미지로 넣지 않습니다.
- "## 자주 묻는 질문" 아래 "### Q."를 3개 이상 둡니다. 답은 2~3문장이고 앞 본문 문장을 그대로 옮기지 않습니다.
- 서로 다른 내부 링크를 2개 이상 넣습니다(서비스·요금·차량·기업 페이지나 관련 글).
- 숫자는 사실 목록 그대로 쓰고, 같은 문장 안에 기준일을 붙입니다(예: "${ASOF_LABEL} 기준").
- 같은 문장(공백 제외 15자 이상)을 두 번 쓰지 않고, 같은 6어절 묶음을 세 번 이상 쓰지 않습니다. 전화 접수 안내도 글 전체에서 한두 번, 매번 다른 문장으로 씁니다.
- 검색어는 본문에 2~10번만 씁니다. 글이 길어졌다고 더 넣지 않습니다.

# 출력 형식 (이 형식 외의 말은 출력하지 않습니다)
---
title: (12~60자, 검색 질문이 드러나게. 글 맨 위에 보이는 제목)
seo_title: (검색 결과 제목. 「안산퀵」「다마스퀵」「지방퀵」처럼 붙여 쓴 퀵 검색어로 시작해 핵심 내용을 쉼표로 잇습니다. 상호 「| 퀵서비스다」는 빌드가 붙이므로 빼고 12~24자. 예: 안산퀵 비용과 차량, 공단 부품 급송까지)
description: (60~95자, 퀵 검색어로 시작해 글의 답을 한두 문장으로)
slug: (영문 소문자-하이픈, 주제 뜻이 드러나게)
category: (${BLOG_CATEGORIES.join(' | ')} 중 하나)
tags: (쉼표로 구분 3~5개)
---
(첫 문단: 질문에 대한 직답 2~3문장, 검색어 포함)

## 한눈에 보기
- (숫자나 조건이 들어간 한 문장)
- (3~5줄)

## (본문 소제목 4~7개, 절반 이상 질문형, 소제목마다 250~600자, 표 1개 이상, 내부 링크 2개 이상)
...

## 자주 묻는 질문

### Q. (질문)
(답 2~3문장)

### Q. (질문)
(답 2~3문장)

### Q. (질문)
(답 2~3문장)

본문은 공백 제외 2,500~4,000자로 씁니다.

[사실 목록]
${sheet}`;

// 실제 배송 사례: content/cases/*.json 중 공개 동의가 있고 아직 안 쓴 것(파일 이름순). 연락처·번지가 섞인 파일은 쓰지 않는다
const CASE_FIELDS = ['date', 'from', 'to', 'item', 'vehicle', 'situation', 'handling', 'result'];
function loadCases() {
  if (!fs.existsSync(CASES)) return [];
  const list = [];
  for (const f of fs.readdirSync(CASES).filter(n => n.endsWith('.json') && !n.startsWith('_')).sort()) {
    let c; try { c = JSON.parse(fs.readFileSync(path.join(CASES, f), 'utf8')); } catch (e) { console.log(`[사례] ${f} 읽기 실패: ${e.message}`); continue; }
    if (c.status !== 'todo') continue;
    const miss = CASE_FIELDS.filter(k => !c[k]), text = CASE_FIELDS.map(k => c[k]).join(' ');
    if (miss.length) console.log(`[사례] ${f} 건너뜀 — 빠진 항목: ${miss.join(', ')}`);
    else if (c.consent !== true) console.log(`[사례] ${f} 건너뜀 — 공개 동의(consent: true) 없음`);
    else if (/\d{2,4}-\d{3,4}-\d{4}|@|\d+번지|\d+호(?![가-힣])/.test(text)) console.log(`[사례] ${f} 건너뜀 — 연락처·번지로 보이는 내용 있음`);
    else list.push({ ...c, file: f });
  }
  return list;
}
const serviceOf = v => /오토바이/.test(v) ? 'motorcycle' : /다마스|라보/.test(v) ? 'damas-labo' : /KTX|고속버스|항공/.test(v) ? 'intercity' : /톤|화물|용달|트럭/.test(v) ? 'truck' : '';
const caseTopic = (c, topics) => { const kw = topics.find(t => t.status === 'todo' && t.titleKeyword && t.titleKeyword.includes(c.vehicle)) || topics.find(t => t.status === 'todo' && t.titleKeyword); return { id: 'case-' + c.file.replace(/\.json$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'), titleKeyword: kw && kw.titleKeyword, linked: kw, title: `${c.from}에서 ${c.to}까지 ${c.item}을 ${c.vehicle}(으)로 보낸 실제 사례`, angle: '실제 배송 기록을 상황, 차량을 고른 이유, 결과, 비슷한 경우의 요령 순서로 씁니다.', category: c.category || '보내는 방법', keywords: [...(kw ? [kw.titleKeyword] : []), `${c.from} 퀵`, `${c.to} 퀵`, `${c.vehicle} 퀵`], service: c.service || serviceOf(c.vehicle), case: c }; };
const caseBlock = c => `

[실제 배송 사례] (업체가 제공한 실제 기록)
배송일: ${c.date}
출발: ${c.from} / 도착: ${c.to}
물건: ${c.item}
차량: ${c.vehicle}
상황: ${c.situation}
처리: ${c.handling}
결과: ${c.result}${c.fare ? `\n요금: ${Number(c.fare).toLocaleString('ko-KR')}원(이 건의 실제 요금, 같은 구간의 표준 요금처럼 쓰지 않음)` : ''}

이 글은 실제 사례 글입니다. 제목에 사례임이 드러나게 쓰고, 상황 → 차량을 고른 이유 → 결과 → 비슷한 경우의 요령 순서로 씁니다.
위 기록에 없는 시간·금액·고객 반응·현장 묘사를 보태지 않습니다. 요령과 요금 설명은 [사실 목록]에 있는 내용만 씁니다. 고객 상호·이름·연락처·번지는 쓰지 않습니다.`;

function userMsg(topic, posts, today) {
  return `오늘 날짜: ${today}
주제 ID: ${topic.id}
주제: ${topic.title}
다룰 방향: ${topic.angle}
포함할 검색어: ${(topic.keywords || []).join(', ')}
권장 카테고리: ${topic.category}${topic.titleKeyword ? `
제목 키워드: 제목은 반드시 「${kwTokens(topic.titleKeyword)[0]}」로 시작하고 「${kwTokens(topic.titleKeyword).join('」「')}」를 모두 넣습니다(각 단어는 글자 그대로). seo_title도 「${kwTokens(topic.titleKeyword)[0]}」로 시작합니다. 같은 말을 붙여 늘어놓지 말고 쉼표나 「·」로 자연스럽게 잇습니다(예: 「하남퀵 하남화물 비용」 → 「하남퀵·하남화물 비용, 짐 크기로 고르는 차」). 뒤에 이어지는 말은 새로 씁니다. 설명(description)과 첫 문단에는 키워드를 자연스러운 문장으로 한 번 씁니다. 「안산퀵 안산퀵서비스 비용」처럼 같은 말을 붙여 늘어놓은 키워드는 「안산퀵서비스 비용은」처럼 풀어 쓰고, 본문에서 키워드를 반복해 채우지 않습니다.` : ''}${topic.case ? caseBlock(topic.case) : ''}

이미 발행된 글(내용이 겹치지 않게 하고, 관련 있으면 내부 링크로 연결):
${posts.slice(0, 60).map(p => `- ${p.title} → blog/${p.slug}/`).join('\n') || '- 없음'}

위 형식대로 글 한 편을 써 주세요.`;
}

async function callClaude(client, system, messages, maxTokens = 20000) { // v2 글(공백 제외 2,500~4,000자)에 맞춰 16000에서 올림. SDK 비스트리밍 한도(약 21,333) 아래
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // 안전 분류기가 거절하면 서버가 권장 모델로 다시 시도
    output_config: { effort: 'high' },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages,
  });
  if (res.stop_reason === 'refusal') return { refused: true, res };
  if (res.stop_reason === 'max_tokens') throw new Error('max_tokens 도달 — 글이 잘렸습니다');
  const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('').trim().replace(/^```(?:markdown|json)?\s*|\s*```$/g, '');
  return { text, res };
}

// 주제 보충: 기존 주제·글과 겹치지 않는 새 주제 12개
async function refillTopics(client, system, topics, posts) {
  const known = [...topics.map(t => t.title), ...posts.map(p => p.title)];
  const msg = `물류 가이드에 이어서 쓸 새 주제 12개를 제안해 주세요. 조건:
- 아래 기존 주제·글과 겹치지 않을 것
- [사실 목록]만으로 정확하게 쓸 수 있을 것(목록에 없는 숫자가 필요한 주제는 제외)
- 카테고리(${BLOG_CATEGORIES.join(', ')})를 고르게 섞고, 지역 이름만 바꾼 비슷한 주제는 내지 않을 것
- 제목에 지역(시·구·동) 이름을 넣지 말 것. 기존 글과 같은 질문을 말만 바꾼 주제도 내지 말 것(하루 1편씩 나가므로 겹치면 검색 평가가 떨어짐)
- 사람들이 실제로 검색하는 질문 형태

기존 주제·글:
${known.map(t => `- ${t}`).join('\n')}

JSON 배열만 출력하세요. 각 항목: {"id": "영문-소문자-하이픈", "title": "주제(질문형 가능)", "angle": "다룰 내용과 주의점 1~2문장", "category": "카테고리", "keywords": ["검색어", "..."], "service": "${SERVICES.map(s => s.id).join('|')}|"}`;
  const out = await callClaude(client, system, [{ role: 'user', content: msg }], 8000);
  if (out.refused) return 0;
  let list;
  try { list = JSON.parse(out.text.slice(out.text.indexOf('['), out.text.lastIndexOf(']') + 1)); } catch (e) { console.log('주제 보충 응답을 읽지 못했습니다:', e.message); return 0; }
  const ids = new Set(topics.map(t => t.id));
  let n = 0;
  for (const t of list) {
    if (!t || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.id || '') || ids.has(t.id) || !BLOG_CATEGORIES.includes(t.category) || !t.title) continue;
    topics.push({ id: t.id, title: String(t.title), angle: String(t.angle || ''), category: t.category, keywords: (t.keywords || []).map(String).slice(0, 6), service: SERVICES.some(s => s.id === t.service) ? t.service : '', status: 'todo', source: 'ai' });
    ids.add(t.id); n++;
  }
  return n;
}

async function main() {
  const sheet = factSheet();
  const allowed = allowedNumbers(sheet);
  const posts = loadPosts(BLOG);

  if (flag('--facts')) { console.log(sheet); return; } // 사람이 글을 쓸 때 참고할 사실 목록

  if (flag('--check-key')) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic();
    const page = await client.models.list({ limit: 1 });
    console.log(`API 키 정상: 모델 조회 성공(${page.data[0]?.id ?? '목록 없음'})`);
    // 글 쓸 때와 같은 모델·옵션으로 아주 짧게 한 번 불러 크레딧·모델 권한·요청 형식까지 확인(출력 최대 16토큰)
    const r = await client.beta.messages.create({
      model: MODEL, max_tokens: 16, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'high' },
      messages: [{ role: 'user', content: '연결 확인입니다. OK 라고만 답하세요.' }],
    });
    console.log(`글 작성 호출 정상: 모델 ${r.model} · 멈춤 ${r.stop_reason} · 입력 ${r.usage.input_tokens} / 출력 ${r.usage.output_tokens} 토큰`);
    return;
  }

  if (flag('--check')) {
    let bad = 0;
    for (const f of fs.readdirSync(BLOG).filter(f => f.endsWith('.md') && !f.startsWith('_'))) {
      const v = validate(fs.readFileSync(path.join(BLOG, f), 'utf8'), { allowed, slugs: new Set() });
      console.log(`${v.ok ? 'OK ' : 'NG '} ${f} (${v.len ?? '?'}자)${v.ok ? '' : '\n    - ' + v.errs.join('\n    - ')}`);
      if (!v.ok) bad++;
    }
    process.exit(bad ? 1 : 0);
  }

  // 사람이 미리 써 둔 예약 글(공개 시각이 아직 안 된 글)이 있으면 그 일정대로 하루 3편이 나가므로 AI 글은 쓰지 않는다
  {
    const nowKST = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()) + ' ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    const queued = posts.filter(p => `${p.date} ${p.time || '00:00'}` > nowKST);
    // 미리 써 둔 글은 월·금에 나가므로, 11/14 이후 수요일 회차에 실제 사례가 있으면 사례 글은 쓴다
    const caseDay = flag('--weekly') && nowKST >= '2026-11-14' && new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(new Date()) === 'Wed' && loadCases().length > 0;
    if (flag('--daily')) { // 하루 1편: 날짜가 오늘인 글(예약 글 포함)이 있으면 쉰다. 다른 날 예약 글은 막지 않는다
      const day = nowKST.slice(0, 10), has = posts.find(p => p.date === day);
      if (has && !flag('--force')) { console.log(`오늘(${day}) 글이 이미 있어 AI 글 작성을 건너뜁니다: ${has.slug}`); return; }
    } else if (queued.length && !flag('--force') && !caseDay) {
      console.log(`예약 글 ${queued.length}편이 남아 있어 AI 글 작성을 건너뜁니다(마지막 예약: ${queued.map(p => p.date + ' ' + (p.time || '')).sort().pop()}). 강제로 쓰려면 --force`);
      return;
    }
  }
  const topics = JSON.parse(fs.readFileSync(TOPICS, 'utf8'));
  const cases = loadCases();
  if (flag('--weekly') && !cases.length && new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(new Date()) !== 'Fri') { console.log('쓸 실제 사례가 없어 이번 회차는 쉽니다(사례가 없는 주는 금요일 1편).'); return; }
  if (flag('--dry-run')) { const n = cases.length ? caseTopic(cases[0], topics) : topics.find(t => t.status === 'todo') || {}; console.log(`다음 글: ${cases.length ? `실제 사례 ${cases[0].file} (대기 ${cases.length}건)` : `일반 주제 ${n.id}`}\n제목 키워드: ${n.titleKeyword || '없음'}\n분류: ${n.category}${cases.length ? caseBlock(cases[0]) : ''}`); return; }
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic(); // ANTHROPIC_API_KEY 등 환경 자격 증명 사용
  const now = new Date();
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
  const system = SYSTEM(sheet);
  const count = Math.max(1, Math.min(5, Number(opt('--count')) || 1));

  if (topics.filter(t => t.status === 'todo').length < 6) {
    const n = await refillTopics(client, system, topics, posts);
    console.log(`주제 보충: ${n}개 추가`);
    fs.writeFileSync(TOPICS, JSON.stringify(topics, null, 2) + '\n');
  }

  // 한 편이 검증에 두 번 떨어지면 초안으로 돌리고 다음 주제로 넘어가, 정해진 편수를 채운다(최대 count+2 주제 시도)
  const id = opt('--topic');
  let published = 0, tried = 0;
  while (published < count && tried < (id ? 1 : count + 2)) {
    tried++;
    const topic = id ? topics.find(t => t.id === id) : cases.length ? caseTopic(cases.shift(), topics) : topics.find(t => t.status === 'todo');
    if (!topic) { console.log('작성할 주제가 없습니다(_topics.json 의 status:"todo" 없음).'); break; }
    if (await writeOne(topic)) published++;
    if (topic.case) { const { file, ...c } = topic.case; fs.writeFileSync(path.join(CASES, file), JSON.stringify({ ...c, status: topic.status, slug: topic.slug, published: topic.date, draft: topic.draft }, null, 2) + '\n'); if (topic.linked && topic.status === 'done') Object.assign(topic.linked, { status: 'done', slug: topic.slug, date: topic.date }); }
    fs.writeFileSync(TOPICS, JSON.stringify(topics, null, 2) + '\n');
  }
  console.log(`이번 실행: 발행 ${published}편 / 시도 ${tried}개 주제`);
  if (!published && !flag('--allow-empty')) process.exitCode = 2;

  async function writeOne(topic) {
    const cur = loadPosts(BLOG);
    const slugs = new Set([...cur.map(p => p.slug), ...Object.keys(JSON.parse(fs.readFileSync(path.join(BLOG, '_merged.json'), 'utf8')))]); // 합친 글의 옛 주소(301)도 다시 쓰지 않는다
    const numbers = topic.case ? new Set([...allowed, ...allowedNumbers(JSON.stringify(topic.case))]) : allowed; // 사례 글은 그 사례의 숫자까지 허용
    const messages = [{ role: 'user', content: userMsg(topic, cur, today) }];
    let out, v;
    for (let attempt = 1; attempt <= 2; attempt++) {
      out = await callClaude(client, system, messages);
      if (out.refused) { console.log(`[${topic.id}] 거절됨(${out.res.stop_details?.category ?? '분류 없음'}) — 이 주제는 건너뜁니다.`); topic.status = 'skipped'; return false; }
      const u = out.res.usage;
      console.log(`[${topic.id}] 응답 ${attempt}차: 입력 ${u.input_tokens} / 캐시 읽기 ${u.cache_read_input_tokens ?? 0} / 출력 ${u.output_tokens} 토큰, 모델 ${out.res.model}`);
      v = validate(out.text, { allowed: numbers, slugs, keyword: topic.titleKeyword, v2: true }); // 새 글은 항상 작성 기준 v2
      if (v.ok) break;
      console.log('검증 실패:\n  - ' + v.errs.join('\n  - '));
      if (attempt === 1) {
        messages.push({ role: 'assistant', content: out.res.content }); // 응답은 고치지 않고 그대로 되돌려 보낸다
        messages.push({ role: 'user', content: `아래 문제를 고쳐서 같은 형식으로 글 전체를 다시 써 주세요.\n- ${v.errs.join('\n- ')}` });
      }
    }
    let md;
    try {
      const { meta, body } = parseFrontmatter(out.text);
      let slug = meta.slug || topic.id; while (slugs.has(slug)) slug += '-2';
      const front = ['---', `title: ${meta.title}`, `seo_title: ${meta.seo_title}`, `description: ${meta.description}`, `slug: ${slug}`, `date: ${today}`, `time: ${time}`,
        `category: ${meta.category}`, `tags: ${meta.tags.join(', ')}`, `service: ${topic.service || ''}`, 'author: 퀵서비스다 운영팀', `generated: ${MODEL} ${today}`, 'rules: v2', `topic: ${topic.id}`, '---'].join('\n');
      md = `${front}\n${body}\n`;
      if (v.ok) {
        fs.writeFileSync(path.join(BLOG, `${slug}.md`), md);
        console.log(`발행: content/blog/${slug}.md (${v.len}자)`);
        topic.status = 'done'; topic.slug = slug; topic.date = today;
        return true;
      }
    } catch (e) { md = out.text; }
    fs.mkdirSync(DRAFTS, { recursive: true });
    const f = path.join(DRAFTS, `${today}-${topic.id}.md`);
    fs.writeFileSync(f, `<!-- 검증 실패로 발행하지 않음:\n- ${v.errs.join('\n- ')}\n-->\n` + md);
    console.log(`초안으로 저장: ${path.relative(ROOT, f)}`);
    topic.status = 'draft'; topic.draft = path.relative(ROOT, f).replace(/\\/g, '/');
    return false;
  }
}

main().catch(async err => {
  const { default: Anthropic } = await import('@anthropic-ai/sdk').catch(() => ({ default: null }));
  if (Anthropic && err instanceof Anthropic.AuthenticationError) console.error('인증 실패: ANTHROPIC_API_KEY를 확인하세요.');
  else if (Anthropic && err instanceof Anthropic.RateLimitError) console.error('요청 한도 초과: 잠시 뒤 다시 실행하세요.');
  else if (Anthropic && err instanceof Anthropic.BadRequestError) console.error('요청 오류(400):', err.message);
  else if (Anthropic && err instanceof Anthropic.APIConnectionError) console.error('연결 오류:', err.message);
  else if (Anthropic && err instanceof Anthropic.APIError) console.error(`API 오류 ${err.status}:`, err.message);
  else console.error(err);
  process.exit(1);
});
