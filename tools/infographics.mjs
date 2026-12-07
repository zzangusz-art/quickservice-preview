// 안내 그림 만들기(이미지 검색·저장용): 적재함 크기 비교 그림, 요금표 그림.
// 숫자는 src/data.mjs에서 읽는다. 요금이나 제원을 고치면 이 파일을 다시 돌리고, 그림 파일 이름의 날짜를 올린다(Cloudflare가 같은 이름을 24시간 저장).
//   node tools/infographics.mjs
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { SITE, START_FARES, FARE_RULES, TRUCKS, SMALL_BED, SMALL_BED_SRC, ASOF_LABEL, INFO_IMG } from '../src/data.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const won = n => n.toLocaleString('ko-KR') + '원';
const base = `*{box-sizing:border-box;margin:0}body{width:800px;font-family:'Pretendard','Noto Sans KR','Malgun Gothic',sans-serif;color:#0F2233;background:#fff;letter-spacing:-.02em;word-break:keep-all}
.p{padding:44px 40px 36px}h1{font-size:46px;font-weight:900;line-height:1.25;letter-spacing:-.04em}.s{margin-top:10px;font-size:25px;color:#44556A}
.f{margin-top:30px;padding-top:20px;border-top:2px solid #E1E9F1;font-size:21px;line-height:1.55;color:#5E6E82}.f b{color:#0A6EAA;font-size:25px}`;

// 1) 적재함을 위에서 본 크기(실제 비율)
const beds = [
  ...SMALL_BED.map(b => ({ n: b.name.replace('(2인승 밴)', ''), w: b.w, l: b.len, t: `${b.len} × ${b.w}`, c: '#2FB5C4' })),
  ...TRUCKS.map(t => ({ n: t.ton.replace(/\(.+\)/, ''), w: t.w, l: t.len[1], t: `${t.len[0] === t.len[1] ? t.len[0].toLocaleString() : t.len.map(x => x.toLocaleString()).join('~')} × ${t.w}`, c: '#0A6EAA' })),
];
const K = 560 / Math.max(...beds.map(b => b.l)); // 1cm → px
const bedHtml = `<style>${base}.r{display:grid;grid-template-columns:150px 1fr;align-items:center;gap:10px;padding:9px 0}.n{font-size:27px;font-weight:800}
.b{display:flex;align-items:center;gap:12px}.b i{display:block;border-radius:5px;flex:none}.b span{font-size:25px;font-weight:700;white-space:nowrap}.in{color:#fff;padding-left:16px}</style>
<div class="p"><h1>화물차 적재함 크기 비교</h1><p class="s">길이 × 폭(cm), 위에서 본 실제 비율</p><div style="margin-top:22px">
${beds.map(b => { const W = b.l * K, H = b.w * K, inside = W > 300; return `<div class="r"><div class="n">${b.n}</div><div class="b"><i style="width:${W}px;height:${H}px;background:${b.c};display:flex;align-items:center">${inside ? `<span class="in" style="font-style:normal">${b.t}</span>` : ''}</i>${inside ? '' : `<span>${b.t}</span>`}</div></div>`; }).join('')}
</div><p class="f"><b>${SITE.displayDomain} · ${SITE.phone}</b><br>화물차는 일반 카고 기준. 다마스·라보는 ${SMALL_BED_SRC.name}(2021년형).<br>연식과 제조사에 따라 조금씩 다릅니다.</p></div>`;

// 2) 요금표
const rows = [...START_FARES.slice(0, 2), { label: '라보 퀵', txt: '오토바이 기본 + 15,000원', note: '450kg 미만, 길거나 키가 큰 짐' }, ...START_FARES.slice(2)];
const fareHtml = `<style>${base}table{width:100%;margin-top:26px;border-collapse:collapse}td{padding:19px 6px;border-bottom:2px solid #E1E9F1;vertical-align:middle}.k{font-size:29px;font-weight:800;white-space:nowrap}.k small{display:block;margin-top:4px;font-size:21px;font-weight:500;color:#5E6E82;white-space:normal}.v{text-align:right;font-size:36px;font-weight:900;color:#0A6EAA;white-space:nowrap}.v.t{font-size:25px}
.g{margin-top:26px;padding:22px 24px;border-radius:16px;background:#F2FAFE;font-size:23px;line-height:1.65;color:#2D3E52}</style>
<div class="p"><h1>퀵서비스 요금표</h1><p class="s">${ASOF_LABEL} 기준 시작 요금, ${SITE.vat}</p><table>
${rows.map(f => `<tr><td class="k">${f.label}<small>${f.note}</small></td><td class="v${f.txt ? ' t' : ''}">${f.txt || won(f.from) + '~'}</td></tr>`).join('')}</table>
<div class="g"><b>할증</b> ${FARE_RULES.surchargeWhen.map(s => s.k).join(', ')}<br><b>왕복</b> 적용 요금의 90% 기준(오토바이·다마스·라보)<br><b>취소</b> 기사 도착 전 무료, 도착 후 ${FARE_RULES.cancel.filter(c => c.v).map(c => `${c.k} ${won(c.v)}`).join(', ')}</div>
<p class="f"><b>${SITE.displayDomain} · ${SITE.phone}</b><br>거리와 물건에 따라 달라지며 확정 요금은 접수할 때 먼저 안내합니다.</p></div>`;

const b = await puppeteer.launch({ executablePath: CHROME, headless: true });
try {
  const p = await b.newPage(); await p.setViewport({ width: 800, height: 1000, deviceScaleFactor: 1.5 });
  for (const [k, html] of [['beds', bedHtml], ['fares', fareHtml]]) {
    await p.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><body>${html}</body></html>`, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    const file = path.join(ROOT, 'assets/img', INFO_IMG[k].file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await (await p.$('body')).screenshot({ path: file, type: 'webp', quality: 88 });
    console.log(INFO_IMG[k].file, Math.round(fs.statSync(file).size / 1024) + 'KB');
  }
  fs.writeFileSync(path.join(ROOT, 'assets/img/info/source.json'), JSON.stringify(Object.fromEntries(Object.entries(INFO_IMG).map(([k, v]) => [k, v.src()])), null, 1));
} finally { await b.close(); }
