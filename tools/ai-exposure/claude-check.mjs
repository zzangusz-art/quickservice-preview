// Claude 노출 측정(주 1회) — 측정용 크롬의 claude.ai 캡처가 11/20부터 매일 확인 화면에 막혀(우회하지 않음) 2026-12-10 재현 지시로 바꿈.
//   ① API 웹 검색: ANTHROPIC_API_KEY 가 있으면 Claude API(web_search 도구)로 검색어마다 한 번 묻고, 답변 본문·인용 출처로 판정
//   ② 직접 캡처: 키가 없으면 주 1회 예약 작업(사용자 크롬의 claude.ai 시크릿 대화, Claude in Chrome)이 답변을 JSON으로 모아 --ingest 로 넣는다
//   node tools/ai-exposure/claude-check.mjs [--date YYYY-MM-DD] [--queries "서울퀵,다마스 퀵"] [--if-missing]   → API 측정(키 없으면 종료 코드 3)
//   node tools/ai-exposure/claude-check.mjs --ingest <답변.json> [--date YYYY-MM-DD] [--method 직접 캡처]      → 직접 캡처 결과 넣기
//     답변.json: [{ "query": "서울퀵", "text": "답변 본문(화면에 보인 그대로)", "links": ["답변에 달린 출처 주소", …], "error": "" }]
//   --if-missing: 이번 주(월~일)에 Claude 유효 측정이 이미 있으면 아무것도 안 함
// 결과는 다른 엔진과 같은 자리에 둔다: 측정/AI검색/<날짜>/claude_<검색어>.txt, result.json(합침), 추이.csv(engine=claude — 그날 claude 줄은 새 결과로 바꿈)
// 판정은 lib.mjs judge() 그대로: 퀵서비스다.kr 링크·주소 = 노출, 상호·대표번호 = 언급.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AI_DIR, CSV, CSV_HEAD, QUERIES, HOST, kstDate, addDays, weekday, safe, arg, flag, judge, csvRow, readRows, summaryMd } from './lib.mjs';

const DATE = arg('date', kstDate());
const OWN = /(^|\.)(claude\.ai|anthropic\.com)$/i;
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch (_) { return ''; } };

// 이번 주(월요일 시작)에 이미 유효한 Claude 측정이 있는지
export function claudeWeekDone(date = DATE) {
  const back = (weekday(date) === '일' ? 6 : '월화수목금토'.indexOf(weekday(date)));
  const mon = addDays(date, -back);
  return readRows(addDays(mon, 6)).some(r => r.engine === 'claude' && r.date >= mon && !r.blocked && !r.error);
}

// 한 검색어의 답변(text·links)을 판정해 결과 행으로
function toResult(q, text, links, error, method) {
  const T = String(text || '');
  const hosts = []; for (const u of links || []) { const h = hostOf(u); if (h && !OWN.test(h) && !hosts.includes(h)) hosts.push(h); }
  const siteLink = (links || []).some(u => hostOf(u) === HOST);
  const j = error ? { blocked: false, error, site: false, brand: false } : judge('claude', q, T, siteLink);
  return { date: DATE, engine: 'claude', query: q, url: method, file: '', site: j.site, brand: j.brand, siteLink, domains: hosts.filter(h => h !== HOST).slice(0, 12), blocked: j.blocked, error: j.error, hit: null };
}

function save(results, texts) {
  const outDir = path.join(AI_DIR, DATE); fs.mkdirSync(outDir, { recursive: true });
  for (const [q, T] of texts) fs.writeFileSync(path.join(outDir, `claude_${safe(q)}.txt`), T.slice(0, 20000), 'utf8');
  // result.json: 그날 claude 결과를 새것으로 바꿔 합친다
  const resFile = path.join(outDir, 'result.json');
  const prev = (() => { try { return JSON.parse(fs.readFileSync(resFile, 'utf8')); } catch (_) { return []; } })();
  const done = new Set(results.map(r => r.query));
  const all = [...prev.filter(x => !(x.engine === 'claude' && done.has(x.query))), ...results];
  fs.writeFileSync(resFile, JSON.stringify(all, null, 1), 'utf8');
  fs.writeFileSync(path.join(outDir, `요약_${DATE}.md`), summaryMd(DATE, all), 'utf8');
  // 추이.csv: 그날 같은 검색어의 claude 줄(차단 기록 포함)을 지우고 새 줄을 붙인다
  const lines = fs.existsSync(CSV) ? fs.readFileSync(CSV, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter(Boolean) : [CSV_HEAD];
  const keep = lines.filter((l, i) => { if (!i) return true; const c = l.split(','); return !(c[0] === DATE && c[1] === 'claude' && done.has(c[2])); });
  fs.writeFileSync(CSV, '﻿' + [...keep, ...results.map(csvRow)].join('\n') + '\n', 'utf8');
}

async function viaApi(queries) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic();
  const model = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
  const out = [];
  for (const q of queries) {
    // 사람이 claude.ai 에 검색어만 입력한 상황과 같게: 시스템 프롬프트 없이 검색어 한 줄, 한국(서울) 기준 웹 검색
    const messages = [{ role: 'user', content: q }];
    let text = '', links = [], searched = [], error = '';
    try {
      for (let turn = 0; turn < 4; turn++) {
        const res = await client.messages.create({ model, max_tokens: 4000, messages,
          tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5, user_location: { type: 'approximate', country: 'KR', city: 'Seoul', region: 'Seoul', timezone: 'Asia/Seoul' } }] });
        for (const b of res.content) {
          if (b.type === 'text') { text += b.text; for (const c of b.citations || []) if (c.url && !links.includes(c.url)) links.push(c.url); }
          if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) if (r.url) searched.push(r.url);
        }
        if (res.stop_reason !== 'pause_turn') { if (res.stop_reason === 'refusal') error = '답변 거절'; break; }
        messages.push({ role: 'assistant', content: res.content }); // 서버 도구가 길어져 멈춘 경우 이어서
      }
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) { console.error('인증 실패: ANTHROPIC_API_KEY를 확인하세요.'); process.exit(3); }
      error = `오류: ${String(e.message || e).slice(0, 120)}`;
    }
    // 판정은 답변에 달린 출처(citations)와 본문으로. 검색만 하고 답변에 안 쓴 결과는 txt 에만 남긴다
    const body = `${text}\n\n[답변 출처]\n${links.join('\n')}\n\n[검색 결과(답변에 안 쓴 것 포함)]\n${[...new Set(searched)].join('\n')}`;
    const r = toResult(q, text, links, error, `API 웹 검색(${model})`);
    out.push({ r, body });
    console.log(`claude | ${q} | 우리사이트 ${r.site ? 'O' : '-'} | 상호 ${r.brand ? 'O' : '-'} | 출처 ${r.domains.slice(0, 3).join(',') || '-'}${r.error ? ' | ' + r.error : ''}`);
  }
  return out;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (isMain) {
  const queries = arg('queries', QUERIES.join(',')).split(',').map(s => s.trim()).filter(Boolean);
  if (flag('if-missing') && claudeWeekDone()) { console.log('이번 주 Claude 측정이 이미 있음 — 종료'); process.exit(0); }
  let items;
  if (arg('ingest')) {
    const method = arg('method', '직접 캡처(claude.ai 시크릿 대화)');
    const raw = JSON.parse(fs.readFileSync(arg('ingest'), 'utf8').replace(/^﻿/, ''));
    items = raw.filter(x => x && x.query).map(x => {
      const r = toResult(x.query, x.text, x.links, x.error || '', method);
      console.log(`claude | ${x.query} | 우리사이트 ${r.site ? 'O' : '-'} | 상호 ${r.brand ? 'O' : '-'} | 출처 ${r.domains.slice(0, 3).join(',') || '-'}${r.error ? ' | ' + r.error : ''}`);
      return { r, body: `${x.text || ''}\n\n[답변 출처]\n${(x.links || []).join('\n')}` };
    });
  } else {
    if (!process.env.ANTHROPIC_API_KEY) { console.error('ANTHROPIC_API_KEY 없음 — API 측정 불가(주 1회 직접 캡처 작업이 대신 측정)'); process.exit(3); }
    items = await viaApi(queries);
  }
  save(items.map(x => x.r), items.map(x => [x.r.query, x.body]));
  const ok = items.filter(x => !x.r.error && !x.r.blocked).map(x => x.r);
  console.log(`완료 ${DATE}: 유효 ${ok.length}/${items.length} · 퀵서비스다.kr 노출 ${ok.filter(r => r.site).length} · 상호·번호 언급 ${ok.filter(r => r.brand).length}`);
  process.exit(0);
}
