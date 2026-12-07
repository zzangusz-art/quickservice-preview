// 네이버 모바일 질문형 검색어 측정(주 1회, 월요일) — 매일 재는 16개로는 안 보이는 「퀵서비스 할증」「취소 수수료」 같은 검색에서
// 퀵서비스다.kr의 어느 페이지가 나오는지 기록한다. 기준선: 2026-12-07(82개 중 12개 노출, 측정/AI검색/네이버_질문형_기준선_2026-12-07.csv)
//   node tools/ai-exposure/questions.mjs [--date YYYY-MM-DD] [--queries "a,b"] [--dry]
// 24개만, 12초 간격으로 본다(12/07에 95번쯤 조회하자 네이버가 403으로 막음). 막히면 우회하지 않고 그날은 멈춘다.
// 결과는 측정/AI검색/네이버_질문형.csv에 따로 쌓는다 — 추이.csv에 섞으면 주간·월간 리포트의 키워드 수가 달라진다.
import fs from 'node:fs';
import path from 'node:path';
import { AI_DIR, HOST, SITE_RE, OLD_RE, BLOCK_RE, kstDate, arg, flag, findChrome, addDays, md, esc } from './lib.mjs';

// 12/07에 나오던 것(유지되는지)과 그날 내용을 보강한 것(새로 나오는지)
export const HOLD = ['퀵서비스 자주 묻는 질문', '퀵서비스 요금 어떻게 계산', '퀵서비스 할증', '퀵서비스 취소 비용', '퀵서비스 취소 수수료', '퀵서비스 두 곳', '오토바이 퀵 크기', '오토바이 퀵 무게 제한', '퀵서비스 왕복 요금', '지방 퀵서비스', '퀵서비스 비용 계산', '퀵서비스 무게'];
export const AIM = ['퀵서비스 착불', '퀵서비스 야간할증', '퀵서비스 카드 결제 방법', '퀵 부르는 법', '퀵서비스 요금 조회', '다마스 적재함 크기', '라보 적재함 크기', '1톤 트럭 적재함 사이즈', '다마스 퀵 가격', '서울 부산 퀵 비용', 'ktx 퀵 비용', '고속버스 택배 비용'];
export const QCSV = path.join(AI_DIR, '네이버_질문형.csv');
export const QHEAD = 'date,query,site,pages,old,status';

// 결과 화면 HTML에서 우리 주소(.kr)로 가는 경로와 기존 .com 유무
export function readHtml(h) {
  const urls = [...h.matchAll(/href="(https?:\/\/[^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&'));
  const pages = [...new Set(urls.filter(u => SITE_RE.test(u)).map(u => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') === HOST ? x.pathname : ''; } catch (_) { return ''; } }).filter(Boolean))];
  return { pages, old: urls.some(u => OLD_RE.test(u)) };
}

const readQ = () => fs.readFileSync(QCSV, 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(r => r[5] === '200'); // 정상 응답만

// 날짜별 합계(일일 요약에서 읽음)
export function questionSummary(date) {
  if (!fs.existsSync(QCSV)) return '';
  const rows = readQ();
  const last = new Map(); for (const r of rows) last.set(r[0] + '|' + r[1], r); // 같은 날 다시 재면 뒤 결과
  const on = (d, list) => list.filter(q => last.get(d + '|' + q)?.[2] === '1').length, n = (d, list) => list.filter(q => last.has(d + '|' + q)).length;
  const prev = [...new Set(rows.map(r => r[0]))].filter(d => d < date).sort().pop();
  const line = (d) => `나오던 검색어 ${on(d, HOLD)}/${n(d, HOLD)} · 보강한 검색어 ${on(d, AIM)}/${n(d, AIM)}`;
  return n(date, [...HOLD, ...AIM]) ? `${line(date)}${prev ? ` (직전 ${prev}: ${line(prev)})` : ''}` : '';
}

// 리포트용 표: 기준일 전 7일 안에 잰 결과에서 나온 검색어와 페이지, 직전 측정과 비교
export function questionTable(date) {
  if (!fs.existsSync(QCSV)) return '';
  const last = new Map(); for (const r of readQ()) if (r[0] <= date) last.set(r[0] + '|' + r[1], r);
  const days = [...new Set([...last.values()].map(r => r[0]))].sort(), d = days.pop(), prev = days.pop();
  if (!d || d <= addDays(date, -7)) return '';
  const all = [...HOLD, ...AIM].filter(q => last.has(d + '|' + q)), on = all.filter(q => last.get(d + '|' + q)[2] === '1'), was = q => prev && last.get(prev + '|' + q);
  const name = { '/': '홈', '/faq/': '자주 묻는 질문', '/pricing/': '요금 안내', '/vehicles/': '차량 제원', '/business/': '기업 고객', '/services/motorcycle/': '오토바이 퀵', '/services/damas-labo/': '다마스·라보', '/services/truck/': '화물 트럭', '/services/intercity/': '지방 연계배송', '/area/': '지역 안내' };
  const gone = all.filter(q => !on.includes(q) && was(q)?.[2] === '1');
  return `<h3>네이버 모바일 질문형 검색어 (${md(d)}, 주 1회)</h3>
<p>${all.length}개 중 <b>${on.length}개</b>에서 퀵서비스다.kr이 나왔습니다${prev ? `(직전 ${md(prev)} ${all.filter(q => was(q)?.[2] === '1').length}개)` : ''}. 위 키워드 표와는 따로 잽니다.</p>
${on.length ? `<table><tr><th style="width:38%">검색어</th><th>나온 페이지</th>${prev ? '<th style="width:14%">직전</th>' : ''}</tr>${on.map(q => `<tr><td>${esc(q)}</td><td>${esc(last.get(d + '|' + q)[3].split('|').slice(0, 3).map(p => name[p] || p).join(', '))}</td>${prev ? `<td>${!was(q) ? '-' : was(q)[2] === '1' ? '노출' : '<b>새로</b>'}</td>` : ''}</tr>`).join('')}</table>` : ''}
${gone.length ? `<p class="small muted">직전에는 나왔고 이번에는 빠진 검색어: ${gone.map(esc).join(', ')}</p>` : ''}`;
}

async function main() {
  const date = arg('date', kstDate()), qs = arg('queries', [...HOLD, ...AIM].join(',')).split(',').map(s => s.trim()).filter(Boolean);
  const chrome = findChrome(); if (!chrome) { console.error('크롬을 찾지 못했습니다.'); process.exit(1); }
  const { default: puppeteer } = await import('puppeteer-core');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const b = await puppeteer.launch({ executablePath: chrome, headless: false, defaultViewport: null, args: ['--window-size=480,900', '--lang=ko-KR', '--no-first-run', '--no-default-browser-check'] });
  const rows = []; let stop = '';
  try {
    const p = await b.newPage(); await p.setViewport({ width: 412, height: 860, isMobile: true, hasTouch: true });
    for (const q of qs) {
      if (rows.length) await sleep(12000);
      let st = 0, h = '', t = '';
      try { const r = await p.goto(`https://m.search.naver.com/search.naver?where=m&query=${encodeURIComponent(q)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }); st = r ? r.status() : 0; await sleep(2500); h = await p.content(); t = await p.evaluate(() => document.body.innerText || ''); } catch (e) { stop = e.message.slice(0, 120); }
      if (st !== 200 || (BLOCK_RE.test(t) && t.length < 3000)) { rows.push([date, q, 0, '', 0, st === 200 ? '차단' : st || '오류']); stop = stop || `네이버 응답 ${st}`; break; }
      const x = readHtml(h); rows.push([date, q, x.pages.length ? 1 : 0, x.pages.join('|'), x.old ? 1 : 0, st]);
      console.log(`${x.pages.length ? '★' : ' '} ${q} | ${x.pages.join(' ') || '-'}${x.old ? ' | .com' : ''}`);
    }
  } finally { await b.close().catch(() => {}); }
  if (!flag('dry')) {
    if (!fs.existsSync(QCSV)) fs.writeFileSync(QCSV, '﻿' + QHEAD + '\n', 'utf8');
    fs.appendFileSync(QCSV, rows.map(r => r.join(',')).join('\n') + '\n', 'utf8');
  }
  const ok = rows.filter(r => r[5] === 200);
  console.log(`질문형 ${ok.length}/${qs.length}개 측정, 노출 ${ok.filter(r => r[2]).length}${stop ? ` · 중단: ${stop}` : ''}`);
  process.exit(stop ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main().catch(e => { console.error(e); process.exit(1); });
