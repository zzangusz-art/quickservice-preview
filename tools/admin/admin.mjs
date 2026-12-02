// 관리자(유입·트래픽 / 콘텐츠만) — tools/serve.mjs 가 /api/t(방문 기록)와 /admin/* 요청을 여기로 넘긴다. 외부 패키지 없음.
//  - 방문 기록: 사이트 스크립트가 보내는 탭 단위 방문 번호(쿠키 없음)·첫 페이지 리퍼러·페이지뷰·문의 행동. IP는 저장하지 않는다.
//  - 저장: DATA_DIR/hits-YYYY-MM.jsonl (Railway 볼륨이 붙어 있으면 RAILWAY_VOLUME_MOUNT_PATH, 없으면 저장소의 .data — 배포 때 초기화)
//  - 로그인: Railway Variables 의 ADMIN_PASSWORD. 없으면 관리자 화면은 잠긴 채 안내만 보여 준다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { detect, device, isBot, CHANNELS, CHANNEL_ORDER } from './inflow.mjs';
import { loadPosts } from '../blog/lib.mjs';
import { checkTargets, keywordDupes, suspectPairs } from '../blog/overlap.mjs';
import { crawlLog } from './crawlers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const VOLUME = process.env.RAILWAY_VOLUME_MOUNT_PATH || '';
// 저장 폴더에 실제로 써 보고 시작한다. 볼륨 권한 문제는 오류 없이 기록만 사라지므로(2026-11-23 관리자 0건 원인 조사),
// 쓸 수 없으면 저장소의 .data(배포 때 초기화)로 바꾸고 관리자 화면에 이유를 띄운다.
const canWrite = (dir) => { try { fs.mkdirSync(dir, { recursive: true }); const t = path.join(dir, `.w-${process.pid}`); fs.writeFileSync(t, 'ok'); fs.unlinkSync(t); return ''; } catch (e) { return e.code || e.message; } };
const WANTED = process.env.QS_DATA_DIR || VOLUME || path.join(ROOT, '.data');
const STORE = (() => {
  const err = canWrite(WANTED); if (!err) return { dir: WANTED, err: '' };
  const fb = path.join(ROOT, '.data'); console.error(`[admin] 방문 기록 폴더에 쓸 수 없음(${WANTED}: ${err}) — ${fb} 로 저장`);
  return { dir: fb, err: err + (canWrite(fb) ? ' · 임시 폴더도 쓸 수 없음' : '') };
})();
const DATA_DIR = STORE.dir;
console.log(`[admin] 방문 기록 저장 위치: ${DATA_DIR}${VOLUME && DATA_DIR === VOLUME ? ' (Railway 볼륨)' : ''}`);
// 검색·AI 로봇 방문 기록(serve.mjs 가 응답할 때 부른다) — tools/admin/crawlers.mjs
const CRAWL = crawlLog(DATA_DIR);
export const logCrawl = (ua, pathname, status) => CRAWL.log(ua, pathname, status);
const PW = () => process.env.ADMIN_PASSWORD || '';
const KEY = () => crypto.createHash('sha256').update('qs-admin|' + PW()).digest();
const kst = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString();
const kstDate = (ms) => kst(ms).slice(0, 10);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v) => Number(v || 0).toLocaleString('ko-KR');
const pct = (a, b) => b ? `${Math.round(a / b * 1000) / 10}%` : '-';
const clip = (s, len) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, len);
const ipOf = (req) => String(req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || '').trim();

const LEADS = new Set(['contact_call', 'contact_kakao', 'order_online', 'quote_submit', 'lead_submit']);
const EVENTS = { lead_submit: '문의 접수(DB)', contact_call: '전화', contact_kakao: '카카오톡', order_online: '온라인 접수', quote_submit: '요금 문의 완성', quote_start: '요금 문의 열기', quick_book: '빠른 접수', map_open: '지도 열기', vehicle_recommend: '차량 추천' };

function readBody(req, max) {
  return new Promise((resolve) => { let size = 0; const parts = []; req.on('data', (c) => { size += c.length; if (size > max) { req.destroy(); resolve(null); } else parts.push(c); }); req.on('end', () => resolve(Buffer.concat(parts).toString('utf8'))); req.on('error', () => resolve(null)); });
}
const fileOf = (d) => path.join(DATA_DIR, `hits-${d.slice(0, 7)}.jsonl`);
// 저장 결과는 관리자 화면 아래 「기록 저장」 줄에 보인다(서버 시작 뒤 저장 건수·마지막 저장·마지막 오류)
const SAVED = { n: 0, ok: '', fail: '' };
const stamp = () => kst().slice(0, 16).replace('T', ' ');
const append = (rec) => fs.appendFile(fileOf(rec.d), JSON.stringify(rec) + '\n', (e) => {
  if (e) { SAVED.fail = `${stamp()} ${e.code || e.message}`; console.error('[admin] 방문 기록 저장 실패:', e.message); } else { SAVED.n++; SAVED.ok = stamp(); }
});
function storeLine() {
  let size = 0; try { size = fs.statSync(fileOf(kstDate())).size; } catch (_) { /* 이번 달 파일 없음 */ }
  const kind = VOLUME && DATA_DIR === VOLUME ? 'Railway 볼륨' : '임시 폴더 — 배포 때 초기화';
  return `<p class="muted" style="font-size:12px">기록 저장: ${esc(DATA_DIR)} (${kind}) · 이번 달 파일 ${n(Math.round(size / 1024))}KB · 서버 시작 뒤 저장 ${n(SAVED.n)}건 · 마지막 저장 ${esc(SAVED.ok || '-')}${SAVED.fail ? ` · <span class="warn">마지막 오류 ${esc(SAVED.fail)}</span>` : ''} · <a href="/admin/import">이전 기록 가져오기</a></p>`;
}

// ── /api/t : 방문 기록 ──
const rate = new Map();
async function collect(req, res, ctx) {
  const done = () => res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
  const ua = String(req.headers['user-agent'] || '');
  const origin = req.headers.origin;
  if (isBot(ua) || (origin && ctx.CANON && origin !== ctx.CANON.origin)) { req.resume(); return done(); }
  const ip = ipOf(req); const now = Date.now(); const r = rate.get(ip) || { n: 0, t: now };
  if (now - r.t > 60e3) { r.n = 0; r.t = now; } r.n++; rate.set(ip, r); if (r.n > 120) { req.resume(); return done(); }
  if (rate.size > 5000) rate.clear();
  const raw = await readBody(req, 2048); if (!raw) return done();
  let b; try { b = JSON.parse(raw); } catch (_) { return done(); }
  const s = clip(b.s, 40); const p = clip(b.p, 200);
  if (!/^[a-z0-9]{8,40}$/i.test(s) || !p.startsWith('/') || p.startsWith('/admin')) return done();
  const ts = kst(now).slice(0, 19); const d = kstDate(now);
  if (b.t === 'p') {
    if (typeof b.r === 'string' || typeof b.q === 'string') { // 탭의 첫 페이지 = 방문 시작
      const own = [ctx.CANON ? ctx.CANON.hostname : '', ctx.host, 'localhost', '127.0.0.1'].filter(Boolean).map(h => h.replace(/^www\./, ''));
      const v = detect({ referer: clip(b.r, 500), search: clip(b.q, 300), ua, ownHosts: own });
      append({ k: 'v', s, ts, d, ch: v.channel, src: v.source, kw: v.keyword, med: v.medium, camp: v.campaign, ref: v.refHost, land: p, dev: device(ua) });
    }
    append({ k: 'p', s, ts, d, p });
  } else if (b.t === 'e' && EVENTS[b.e]) append({ k: 'e', s, ts, d, e: b.e, p, l: clip(b.l, 60) });
  return done();
}

// ── 이전 기록: 관리자 자체 기록이 볼륨에 쌓이기 전 기간을 GA4에서 읽어 와 함께 보여 준다 ──
//  DATA_DIR/ga4-history.json (로그인 뒤 /admin/import 로 올림, 공개 저장소에는 넣지 않음)
//  { source:'GA4', from, to, readAt, daily:[[날짜, 사용자, 세션, 페이지뷰, 온라인접수, 전화, 요금문의, 카카오톡]], channels:[[채널키, 세션, 참여율, 평균, 주요전환]],
//    sources:[[출처, 채널키, 세션, 문의, 설명]], pages:[[경로, 조회]] } — 이 기간(to까지)의 자체 기록은 겹치지 않게 뺀다
const HIST_FILE = () => path.join(DATA_DIR, 'ga4-history.json');
const HIST_EV = ['order_online', 'contact_call', 'quote_submit', 'contact_kakao']; // daily 4~7번째 칸
let HIST = { mtime: -1, val: null };
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));
const validHistory = (h) => !!h && h.source === 'GA4' && isDay(h.from) && isDay(h.to) && h.from <= h.to && Array.isArray(h.daily) && h.daily.length <= 400
  && h.daily.every(r => Array.isArray(r) && isDay(r[0]) && r.length >= 4 && r.slice(1).every(v => Number.isFinite(Number(v))));
function history() {
  try {
    const st = fs.statSync(HIST_FILE());
    if (st.mtimeMs !== HIST.mtime) { const h = JSON.parse(fs.readFileSync(HIST_FILE(), 'utf8')); HIST = { mtime: st.mtimeMs, val: validHistory(h) ? h : null }; }
  } catch (_) { HIST = { mtime: -1, val: null }; }
  return HIST.val;
}

// ── 집계 ──
let CACHE = { key: '', at: 0, val: null };
function aggregate(days) {
  const key = String(days); if (CACHE.key === key && Date.now() - CACHE.at < 60e3) return CACHE.val;
  const today = kstDate(); const from = kstDate(Date.now() - (days - 1) * 864e5);
  const months = new Set(); for (let i = 0; i < days + 31; i += 28) months.add(kstDate(Date.now() - i * 864e5).slice(0, 7)); months.add(today.slice(0, 7));
  const S = new Map();
  for (const m of months) {
    const f = path.join(DATA_DIR, `hits-${m}.jsonl`); if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!line) continue; let r; try { r = JSON.parse(line); } catch (_) { continue; }
      if (r.d < from || r.d > today) continue;
      const x = S.get(r.s) || { s: r.s, v: null, pv: [], ev: [], first: r.ts, d: r.d }; if (r.ts < x.first) { x.first = r.ts; x.d = r.d; }
      if (r.k === 'v' && !x.v) x.v = r; else if (r.k === 'p') x.pv.push(r); else if (r.k === 'e') x.ev.push(r);
      S.set(r.s, x);
    }
  }
  // 점검용 방문(utm_campaign=admin_check…, 저장 확인할 때 보냄)은 집계에서 빼고, 이전 기록(GA4)이 덮는 날짜의 자체 기록도 뺀다(이중 집계 방지)
  const HH = history();
  const sessions = [...S.values()].filter(x => !(HH && x.d <= HH.to)).map(x => ({ ...x, ch: x.v ? x.v.ch : 'unknown', src: x.v ? x.v.src : '(첫 페이지 기록 없음)', kw: x.v ? x.v.kw : '', land: x.v ? x.v.land : (x.pv[0] || {}).p || '', dev: x.v ? x.v.dev : '', camp: x.v ? x.v.camp : '', conv: x.ev.some(e => LEADS.has(e.e)) })).filter(x => !String(x.camp || '').startsWith('admin_check'));
  const inc = (m, k, f) => { const o = m.get(k) || f(); m.set(k, o); return o; };
  const daily = new Map(); for (let i = days - 1; i >= 0; i--) daily.set(kstDate(Date.now() - i * 864e5), { v: 0, pv: 0, c: 0 });
  const ch = new Map(), src = new Map(), kw = new Map(), land = new Map(), pages = new Map(), dev = new Map(), camp = new Map(), ev = new Map();
  for (const x of sessions) {
    const dd = daily.get(x.d); if (dd) { dd.v++; if (x.conv) dd.c++; }
    const c = inc(ch, x.ch, () => ({ v: 0, c: 0 })); c.v++; if (x.conv) c.c++;
    const so = inc(src, x.src, () => ({ ch: x.ch, v: 0, c: 0 })); so.v++; if (x.conv) so.c++;
    if (x.kw) { const k = inc(kw, x.kw, () => ({ src: x.src, v: 0, c: 0 })); k.v++; if (x.conv) k.c++; }
    if (x.land) { const l = inc(land, x.land, () => ({ v: 0, c: 0 })); l.v++; if (x.conv) l.c++; }
    if (x.dev) inc(dev, x.dev, () => ({ v: 0 })).v++;
    if (x.camp) { const k = inc(camp, x.camp, () => ({ v: 0, c: 0 })); k.v++; if (x.conv) k.c++; }
    for (const p of x.pv) { inc(pages, p.p, () => ({ pv: 0 })).pv++; const d2 = daily.get(p.d); if (d2) d2.pv++; }
    for (const e of x.ev) inc(ev, e.e, () => ({ n: 0 })).n++;
  }
  // 이전 기록(GA4): 기간 안의 날짜는 일별 그래프·합계에 더하고, 기간 전체를 덮는 보기(30·90일)에서는 페이지 조회도 더한다
  const H = HH; let hist = null;
  if (H) {
    const rows = H.daily.filter(r => r[0] >= from && r[0] <= today && r[0] <= H.to);
    const hev = Object.fromEntries(HIST_EV.map(e => [e, 0])); let hv = 0, hpv = 0;
    for (const r of rows) {
      const s = Number(r[2]) || 0, p = Number(r[3]) || 0, leads = HIST_EV.reduce((a, e, i) => a + (Number(r[4 + i]) || 0), 0);
      hv += s; hpv += p; HIST_EV.forEach((e, i) => { hev[e] += Number(r[4 + i]) || 0; });
      const dd = daily.get(r[0]); if (dd) { dd.v += s; dd.pv += p; dd.c += leads; dd.g = true; }
    }
    const full = from <= H.from;
    if (full) for (const [p, n2] of (H.pages || [])) inc(pages, p, () => ({ pv: 0 })).pv += Number(n2) || 0;
    for (const e of HIST_EV) if (hev[e]) inc(ev, e, () => ({ n: 0 })).n += hev[e];
    hist = { ...H, days: rows.length, v: hv, pv: hpv, ev: hev, leads: Object.values(hev).reduce((a, b) => a + b, 0), full };
  }
  const sort = (m, k) => [...m.entries()].sort((a, b) => b[1][k] - a[1][k]);
  const ownLeads = sessions.reduce((a, x) => a + x.ev.filter(e => LEADS.has(e.e)).length, 0);
  const val = { from, today, days, sessions, total: sessions.length, pv: sessions.reduce((s, x) => s + x.pv.length, 0), conv: sessions.filter(x => x.conv).length, ownLeads, hist,
    daily: [...daily.entries()], ch: sort(ch, 'v'), src: sort(src, 'v'), kw: sort(kw, 'v'), land: sort(land, 'v'), pages: sort(pages, 'pv'), dev: sort(dev, 'v'), camp: sort(camp, 'v'), ev: sort(ev, 'n'),
    recent: sessions.sort((a, b) => b.first.localeCompare(a.first)).slice(0, 60) };
  CACHE = { key, at: Date.now(), val }; return val;
}

// ── 로그인 ──
const sign = (exp) => crypto.createHmac('sha256', KEY()).update(String(exp)).digest('hex');
function authed(req) {
  if (!PW()) return false;
  const m = String(req.headers.cookie || '').match(/(?:^|;\s*)qs_adm=(\d+)\.([a-f0-9]{64})/); if (!m) return false;
  if (Number(m[1]) < Date.now()) return false;
  const a = Buffer.from(m[2], 'hex'), b = Buffer.from(sign(m[1]), 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const tries = new Map();
async function login(req, res, ctx) {
  const ip = ipOf(req); const t = tries.get(ip) || { n: 0, at: Date.now() }; if (Date.now() - t.at > 15 * 60e3) { t.n = 0; t.at = Date.now(); }
  const raw = await readBody(req, 4096); const pw = new URLSearchParams(raw || '').get('password') || '';
  if (t.n >= 10) return page(res, loginHtml('시도가 너무 많습니다. 15분 뒤 다시 해 주세요.'), 429);
  const ok = PW() && crypto.timingSafeEqual(crypto.createHash('sha256').update(pw).digest(), crypto.createHash('sha256').update(PW()).digest());
  if (!ok) { t.n++; tries.set(ip, t); return page(res, loginHtml(PW() ? '비밀번호가 맞지 않습니다.' : ''), 401); }
  tries.delete(ip); const exp = Date.now() + 7 * 864e5;
  res.writeHead(303, { Location: '/admin/', 'Set-Cookie': `qs_adm=${exp}.${sign(exp)}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${7 * 86400}${ctx.PROD ? '; Secure' : ''}`, 'Cache-Control': 'no-store' }).end();
}

// ── 화면 ──
const CSS = `:root{--navy:#0b2545;--sky:#1e88e5;--sky2:#e8f3fd;--line:#dde6f0;--muted:#5d6b7c;--green:#14804a;--amber:#b26a00}*{box-sizing:border-box}
body{margin:0;font-family:Pretendard,'Malgun Gothic',system-ui,sans-serif;background:#f5f8fc;color:#18202c;font-size:14px;line-height:1.55;word-break:keep-all}
header{background:var(--navy);color:#fff;padding:12px 16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}header b{font-size:16px}header nav{display:flex;gap:6px;flex-wrap:wrap}header a{color:#cfe3fb;text-decoration:none;padding:5px 10px;border-radius:6px}header a.on{background:var(--sky);color:#fff}header .sp{flex:1}
main{max-width:1180px;margin:0 auto;padding:16px}h2{font-size:17px;color:var(--navy);margin:22px 0 8px}h2 small{color:var(--muted);font-weight:400;font-size:12px}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.kpi div{background:#fff;border:1px solid var(--line);border-radius:10px;padding:12px}.kpi b{display:block;font-size:24px;color:var(--navy)}.kpi span{color:var(--muted);font-size:12px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px}.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:12px;overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid var(--line);padding:6px 6px;text-align:left;vertical-align:top}th{color:var(--navy);background:var(--sky2);font-weight:700;white-space:nowrap}td.r,th.r{text-align:right;white-space:nowrap}
.muted{color:var(--muted)}.ok{color:var(--green);font-weight:700}.warn{color:var(--amber);font-weight:700}.tag{display:inline-block;font-size:11px;padding:1px 6px;border-radius:4px;background:var(--sky2);color:var(--sky);font-weight:700}
.note{background:#fff7e6;border:1px solid #f3d9a4;border-radius:8px;padding:10px 12px;margin:10px 0}.bar{height:8px;background:var(--sky);border-radius:4px}
form.login{max-width:340px;margin:12vh auto;background:#fff;border:1px solid var(--line);border-radius:12px;padding:22px}form.login input{width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;font-size:15px;margin:10px 0}form.login button{width:100%;padding:10px;border:0;border-radius:8px;background:var(--sky);color:#fff;font-size:15px;font-weight:700}
a{color:var(--sky)}@media(max-width:600px){.grid{grid-template-columns:1fr}}`;
const shell = (title, body) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}<script>try{localStorage.setItem('qs_admin','1')}catch(e){}</script></body></html>`;
function page(res, html, status = 200) { res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' }).end(html); }
const loginHtml = (msg) => shell('퀵서비스다 관리자', PW()
  ? `<form class="login" method="post" action="/admin/login"><b style="font-size:18px;color:#0b2545">퀵서비스다 관리자</b><p class="muted">유입·트래픽과 콘텐츠 현황</p>${msg ? `<p class="warn">${esc(msg)}</p>` : ''}<input type="password" name="password" placeholder="비밀번호" autocomplete="current-password" required autofocus><button>들어가기</button></form>`
  : `<form class="login"><b style="font-size:18px;color:#0b2545">퀵서비스다 관리자</b><p>관리자 비밀번호가 아직 설정되지 않았습니다.</p><p class="muted">Railway → 서비스 quickservice-preview → Variables 에 <b>ADMIN_PASSWORD</b> 를 추가하면(자동 재배포) 이 화면에서 로그인할 수 있습니다.</p></form>`);

const tbl = (head, rows, empty = '아직 기록 없음') => rows.length ? `<table><tr>${head.map(h => `<th${/^(방문|전환|조회|횟수|비율|페이지뷰|전환율)/.test(h) ? ' class="r"' : ''}>${h}</th>`).join('')}</tr>${rows.join('')}</table>` : `<p class="muted">${empty}</p>`;
function chart(daily) {
  const W = 1100, H = 170, L = 30, B = 22, max = Math.max(4, ...daily.map(([, x]) => x.pv)); const bw = (W - L) / daily.length;
  const y = (v) => 8 + (1 - v / max) * (H - B - 8);
  const bars = daily.map(([d, x], i) => `<rect x="${L + i * bw + bw * 0.15}" y="${y(x.pv)}" width="${bw * 0.7}" height="${H - B - y(x.pv)}" fill="${x.g ? '#dbe7f3' : '#b9d8f6'}"><title>${d}${x.g ? ' (GA4 이전 기록)' : ''} 페이지뷰 ${x.pv}</title></rect><rect x="${L + i * bw + bw * 0.3}" y="${y(x.v)}" width="${bw * 0.4}" height="${H - B - y(x.v)}" fill="${x.g ? '#7fa9d6' : '#1e88e5'}"><title>${d}${x.g ? ' (GA4 이전 기록)' : ''} 방문 ${x.v}${x.c ? ` · 문의 ${x.c}` : ''}</title></rect>`).join('');
  const step = Math.ceil(daily.length / 12);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="일별 방문·페이지뷰">${[0, .5, 1].map(f => `<line x1="${L}" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="#e3e8f0"/><text x="${L - 4}" y="${y(max * f) + 4}" font-size="10" text-anchor="end" fill="#6b7485">${Math.round(max * f)}</text>`).join('')}${bars}${daily.map(([d], i) => i % step ? '' : `<text x="${L + i * bw + bw / 2}" y="${H - 6}" font-size="10" text-anchor="middle" fill="#6b7485">${+d.slice(5, 7)}/${+d.slice(8)}</text>`).join('')}</svg>
<p class="muted" style="margin:4px 0 0"><span style="color:#1e88e5">■</span> 방문 <span style="color:#b9d8f6">■</span> 페이지뷰${daily.some(([, x]) => x.g) ? ' · <span style="color:#7fa9d6">■</span> 옅은 막대 = 이전 기록(GA4 세션·페이지뷰)' : ''}</p>`;
}
const chLabel = (c) => CHANNELS[c] || '알 수 없음';

function trafficHtml(A) {
  const evRow = A.ev.map(([e, x]) => `<tr><td>${esc(EVENTS[e] || e)}${LEADS.has(e) ? ' <span class="tag">문의</span>' : ''}</td><td class="r">${n(x.n)}</td></tr>`);
  const chs = [...A.ch].sort((a, b) => (CHANNEL_ORDER.indexOf(a[0]) + 1 || 99) - (CHANNEL_ORDER.indexOf(b[0]) + 1 || 99));
  const H = A.hist && A.hist.days ? A.hist : null;
  const ownFrom = H && H.to < A.today ? kstDate(Date.parse(H.to + 'T00:00:00+09:00') + 864e5) : '';
  const emp = H ? `자체 기록은 ${ownFrom || A.today}부터 쌓입니다 — 그 전 기간은 아래 「이전 기록(GA4)」` : undefined;
  return `${H ? `<h2>전체 <small>이전 기록(GA4 ${H.from} ~ ${H.to}) + 사이트 자체 기록(${H.to < A.today ? kstDate(Date.parse(H.to + 'T00:00:00+09:00') + 864e5) + ' ~' : '-'}) · 보기 기간 ${A.from} ~ ${A.today}</small></h2>
<div class="kpi"><div><b>${n(H.v + A.total)}</b><span>방문(GA4 세션 ${n(H.v)} + 자체 ${n(A.total)})</span></div><div><b>${n(H.pv + A.pv)}</b><span>페이지뷰(GA4 ${n(H.pv)} + 자체 ${n(A.pv)})</span></div><div><b>${n(H.leads + A.ownLeads)}</b><span>문의 행동 횟수(전화·카톡·온라인 접수·요금 문의)</span></div></div>
<h2>사이트 자체 기록 <small>${H.to < A.today ? kstDate(Date.parse(H.to + 'T00:00:00+09:00') + 864e5) : A.today} ~ ${A.today}</small></h2>` : ''}<div class="kpi"><div><b>${n(A.total)}</b><span>방문(탭 단위 세션)</span></div><div><b>${n(A.pv)}</b><span>페이지뷰</span></div><div><b>${n(A.conv)}</b><span>문의 행동이 있었던 방문(전화·카톡·온라인 접수·요금 문의)</span></div><div><b>${pct(A.conv, A.total)}</b><span>문의 전환율</span></div><div><b>${n(A.ch.find(c => c[0] === 'ai')?.[1].v || 0)}</b><span>AI 검색·챗봇 유입</span></div></div>
<h2>일별 방문 <small>${A.from} ~ ${A.today}</small></h2><div class="card">${chart(A.daily)}</div>
<div class="grid">
<div><h2>유입 채널</h2><div class="card">${tbl(['채널', '방문', '비율', '전환'], chs.map(([c, x]) => `<tr><td>${esc(chLabel(c))}<div class="bar" style="width:${Math.max(2, x.v / Math.max(1, A.total) * 100)}%"></div></td><td class="r">${n(x.v)}</td><td class="r">${pct(x.v, A.total)}</td><td class="r">${n(x.c)}</td></tr>`), emp)}</div></div>
<div><h2>문의 행동 ${H ? '<small>이전 기록 포함</small>' : ''}</h2><div class="card">${tbl(['행동', '횟수'], evRow)}</div></div>
<div><h2>유입 출처 상위</h2><div class="card">${tbl(['출처', '채널', '방문', '전환'], A.src.slice(0, 25).map(([s, x]) => `<tr><td>${esc(s)}</td><td class="muted">${esc(chLabel(x.ch))}</td><td class="r">${n(x.v)}</td><td class="r">${n(x.c)}</td></tr>`), emp)}</div></div>
<div><h2>검색어 <small>네이버 등 리퍼러에 검색어가 남는 경우만</small></h2><div class="card">${tbl(['검색어', '출처', '방문', '전환'], A.kw.slice(0, 30).map(([k, x]) => `<tr><td>${esc(k)}</td><td class="muted">${esc(x.src)}</td><td class="r">${n(x.v)}</td><td class="r">${n(x.c)}</td></tr>`), '아직 검색어가 남은 방문 없음(구글은 검색어를 넘기지 않음)')}</div></div>
<div><h2>첫 페이지(랜딩) 상위</h2><div class="card">${tbl(['페이지', '방문', '전환'], A.land.slice(0, 25).map(([p, x]) => `<tr><td><a href="${esc(p)}" target="_blank" rel="noopener">${esc(p)}</a></td><td class="r">${n(x.v)}</td><td class="r">${n(x.c)}</td></tr>`), emp)}</div></div>
<div><h2>많이 본 페이지 ${H && H.full ? '<small>이전 기록 포함</small>' : ''}</h2><div class="card">${tbl(['페이지', '페이지뷰'], A.pages.slice(0, 25).map(([p, x]) => `<tr><td><a href="${esc(p)}" target="_blank" rel="noopener">${esc(p)}</a></td><td class="r">${n(x.pv)}</td></tr>`))}</div></div>
<div><h2>기기</h2><div class="card">${tbl(['기기', '방문', '비율'], A.dev.map(([d, x]) => `<tr><td>${{ mobile: '모바일', desktop: 'PC', tablet: '태블릿' }[d] || esc(d)}</td><td class="r">${n(x.v)}</td><td class="r">${pct(x.v, A.total)}</td></tr>`), emp)}</div></div>
<div><h2>캠페인 링크(UTM)</h2><div class="card">${tbl(['캠페인', '방문', '전환'], A.camp.map(([c, x]) => `<tr><td>${esc(c)}</td><td class="r">${n(x.v)}</td><td class="r">${n(x.c)}</td></tr>`), '없음 — 블로그·카톡에 링크를 걸 때 ?utm_source=naver_blog&utm_campaign=이름 을 붙이면 따로 집계됩니다')}</div></div>
</div>
${histHtml(A)}
<h2>최근 방문 60건</h2><div class="card">${tbl(['시각', '채널', '출처', '검색어', '첫 페이지', '페이지뷰', '행동'], A.recent.map(x => `<tr><td class="muted" style="white-space:nowrap">${esc(x.first.slice(5, 16).replace('T', ' '))}</td><td>${esc(chLabel(x.ch))}</td><td>${esc(x.src)}</td><td>${esc(x.kw)}</td><td>${esc(x.land)}</td><td class="r">${x.pv.length}</td><td>${x.ev.map(e => `<span class="${LEADS.has(e.e) ? 'ok' : 'muted'}">${esc(EVENTS[e.e] || e.e)}</span>`).join(' ')}</td></tr>`), emp)}</div>
<p class="muted">기록 방식: 사이트 스크립트가 탭마다 임시 방문 번호(쿠키·IP 저장 없음)로 첫 페이지의 유입 경로, 페이지뷰, 문의 버튼 클릭만 보냅니다. 관리자 화면을 연 브라우저와 봇은 제외합니다. 자세한 사용자 분석은 GA4(G-5GKY3M0EL3)에서 봅니다. <a href="/admin/export.csv?days=${A.days}">방문 기록 CSV 내려받기</a></p>`;
}

// 이전 기록(GA4) 기간 전체 요약 — 보기 기간과 상관없이 가져온 기간 그대로
function histHtml(A) {
  const H = A.hist; if (!H) return '';
  const all = H.daily.reduce((a, r) => ({ v: a.v + (Number(r[2]) || 0), pv: a.pv + (Number(r[3]) || 0), l: a.l + HIST_EV.reduce((s, e, i) => s + (Number(r[4 + i]) || 0), 0) }), { v: 0, pv: 0, l: 0 });
  const evTot = HIST_EV.map((e, i) => [e, H.daily.reduce((a, r) => a + (Number(r[4 + i]) || 0), 0)]).filter(([, v]) => v);
  return `<h2>이전 기록(GA4) <small>${esc(H.from)} ~ ${esc(H.to)} · 방문 ${n(all.v)} · 페이지뷰 ${n(all.pv)} · 문의 행동 ${n(all.l)}회 · ${esc(H.readAt || '')} GA4에서 가져옴</small></h2>
<div class="grid">
<div class="card"><b>유입 채널</b>${tbl(['채널', '방문', '참여율', '평균', '주요 전환'], (H.channels || []).map(([c, v, e, avg, k]) => `<tr><td>${esc(chLabel(c))}</td><td class="r">${n(v)}</td><td class="r">${esc(String(e))}%</td><td class="r">${esc(avg)}</td><td class="r">${n(k)}</td></tr>`))}</div>
<div class="card"><b>유입 출처와 문의</b>${tbl(['출처', '방문', '문의'], (H.sources || []).map(([s, c, v, l, d]) => `<tr><td>${esc(s)}${d ? `<br><span class="muted" style="font-size:12px">${esc(d)}</span>` : ''}</td><td class="r">${n(v)}</td><td class="r">${l ? `<span class="ok">${n(l)}</span>` : 0}</td></tr>`))}</div>
<div class="card"><b>문의 행동</b>${tbl(['행동', '횟수'], evTot.map(([e, v]) => `<tr><td>${esc(EVENTS[e] || e)}</td><td class="r">${n(v)}</td></tr>`))}<b style="display:block;margin-top:10px">많이 본 페이지</b>${tbl(['페이지', '조회'], (H.pages || []).slice(0, 15).map(([p, v]) => `<tr><td><a href="${esc(p)}" target="_blank" rel="noopener">${esc(p)}</a></td><td class="r">${n(v)}</td></tr>`))}</div>
</div>
<p class="muted" style="font-size:12px">이전 기록은 관리자 자체 기록이 쌓이기 전 기간을 GA4에서 날짜별로 읽어 온 값입니다(방문 = GA4 세션). 검색어·기기·최근 방문 목록은 자체 기록에만 있습니다.</p>`;
}

let POSTS = { at: 0, val: null };
function contentHtml(A) {
  if (!POSTS.val || Date.now() - POSTS.at > 5 * 60e3) { POSTS = { at: Date.now(), val: loadPosts(path.join(ROOT, 'content', 'blog')) }; }
  const posts = POSTS.val; const now = kst().slice(0, 16).replace('T', ' ');
  const at = (p) => `${p.date} ${p.time || '00:00'}`; const pub = posts.filter(p => at(p) <= now); const sch = posts.filter(p => at(p) > now);
  const pv = new Map(A.pages.map(([p, x]) => [p, x.pv])); const lc = new Map(A.land.map(([p, x]) => [p, x]));
  const chk = new Map(checkTargets(posts, posts).map(r => [r.p.slug, r])); const dupes = keywordDupes(posts), pairs = suspectPairs(posts);
  const cats = {}; for (const p of pub) cats[p.category] = (cats[p.category] || 0) + 1;
  const weekAgo = kstDate(Date.now() - 6 * 864e5); const thisWeek = pub.filter(p => p.date >= weekAgo).length;
  const ICON = ['<span class="ok">✔</span>', '<span class="warn">△</span>', '<span class="warn">⚠</span>'];
  const row = (p, isPub) => { const u = `/blog/${p.slug}/`; const r = chk.get(p.slug); const l = lc.get(u);
    return `<tr><td style="white-space:nowrap">${isPub ? '<span class="ok">발행</span>' : '<span class="muted">예약</span>'}</td><td class="muted" style="white-space:nowrap">${esc(p.date.slice(5))} ${esc(p.time || '')}</td><td>${isPub ? `<a href="${u}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</td><td class="muted">${esc(p.category)}</td><td>${esc((p.tags || [])[0] || '')}</td><td class="r">${isPub ? n(pv.get(u) || 0) : '-'}</td><td class="r">${isPub ? n(l ? l.c : 0) : '-'}</td><td style="text-align:center">${r ? ICON[r.level] : ''}</td></tr>`; };
  const svc = A.pages.filter(([p]) => /^\/(services|area|pricing|vehicles|faq|business|about)\//.test(p)).slice(0, 15);
  return `<div class="kpi"><div><b>${n(pub.length)}</b><span>발행된 글</span></div><div><b>${n(sch.length)}</b><span>예약 글(예약 시각에 자동 공개)</span></div><div><b>${sch.length ? esc(sch.map(p => p.date).sort().pop()) : '-'}</b><span>마지막 예약일</span></div><div><b>${n(thisWeek)}</b><span>최근 7일 발행</span></div><div><b>${dupes.length + pairs.filter(x => !x.sameKw).length}</b><span>키워드 겹침 의심(0이 정상)</span></div></div>
${dupes.length ? `<div class="note">주 키워드가 같은 글: ${dupes.map(d => `「${esc(d.kw)}」 ${d.posts.map(p => esc(p.slug)).join(', ')}`).join(' / ')}</div>` : ''}
<div class="grid"><div><h2>카테고리별 발행</h2><div class="card">${tbl(['카테고리', '글 수'], Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, k]) => `<tr><td>${esc(c)}</td><td class="r">${k}</td></tr>`))}</div></div>
<div><h2>서비스·안내 페이지 조회 <small>${A.days}일</small></h2><div class="card">${tbl(['페이지', '페이지뷰'], svc.map(([p, x]) => `<tr><td><a href="${esc(p)}" target="_blank" rel="noopener">${esc(p)}</a></td><td class="r">${n(x.pv)}</td></tr>`))}</div></div></div>
<h2>블로그 글 <small>조회·전환은 최근 ${A.days}일${A.hist && A.hist.full ? '(조회는 GA4 이전 기록 포함)' : ''}, 전환 = 그 글로 들어와 문의 행동까지 한 방문 · 겹침 ✔ 없음 △ 문형만 비슷 ⚠ 같은 검색어</small></h2>
<div class="card">${tbl(['상태', '날짜', '제목', '카테고리', '주 키워드', '조회', '전환', '겹침'], [...pub.map(p => row(p, true)), ...[...sch].reverse().map(p => row(p, false))])}</div>`;
}

// 이전 기록 올리기(로그인 필요): GA4 일별 집계 JSON → DATA_DIR/ga4-history.json
async function importHistory(req, res) {
  const json = (code, o) => res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(o));
  const raw = await readBody(req, 400 * 1024); let h = null; try { h = JSON.parse(raw || ''); } catch (_) { /* 형식 오류는 아래에서 */ }
  if (!validHistory(h)) return json(400, { ok: false, error: 'GA4 이전 기록 형식이 아닙니다(source·from·to·daily 확인)' });
  const list = (a, max) => Array.isArray(a) ? a.slice(0, max) : [];
  const keep = { source: 'GA4', property: clip(h.property, 40), from: h.from, to: h.to, readAt: clip(h.readAt, 20) || kstDate(), note: clip(h.note, 500), daily: h.daily, channels: list(h.channels, 20), sources: list(h.sources, 30), pages: list(h.pages, 200) };
  try { fs.writeFileSync(HIST_FILE(), JSON.stringify(keep)); } catch (e) { return json(500, { ok: false, error: '저장 실패: ' + (e.code || e.message) }); }
  CACHE = { key: '', at: 0, val: null }; HIST = { mtime: -1, val: null };
  json(200, { ok: true, days: keep.daily.length, from: keep.from, to: keep.to });
}
function importHtml() {
  const H = history();
  return `<h2>이전 기록 가져오기 <small>GA4에서 읽은 일별 집계(JSON)</small></h2>
<div class="card"><p>${H ? `지금 들어 있는 이전 기록: <b>${esc(H.from)} ~ ${esc(H.to)}</b> (${H.daily.length}일, ${esc(H.readAt || '')} 가져옴). 새로 올리면 바뀝니다.` : '아직 이전 기록이 없습니다.'}</p>
<textarea id="hj" rows="10" style="width:100%;font-family:monospace;font-size:12px" placeholder='{"source":"GA4","from":"2026-10-28","to":"2026-11-22","daily":[["2026-10-28",14,16,40,1,0,0,0], ...]}'></textarea>
<p><button id="hb" style="padding:8px 14px;border:0;border-radius:8px;background:#1e88e5;color:#fff;font-weight:700">올리기</button> <span id="hm" class="muted"></span></p></div>
<script>document.getElementById('hb').onclick=async()=>{const m=document.getElementById('hm');m.textContent='올리는 중…';try{const r=await fetch('/admin/import',{method:'POST',headers:{'Content-Type':'application/json'},body:document.getElementById('hj').value});const j=await r.json();m.textContent=j.ok?'저장했습니다: '+j.from+' ~ '+j.to+' ('+j.days+'일)':'실패: '+j.error;}catch(e){m.textContent='실패: '+e.message;}};</script>`;
}

function exportCsv(res, A) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = ['시각,채널,출처,검색어,캠페인,첫 페이지,기기,페이지뷰,행동'].concat(A.sessions.sort((a, b) => a.first.localeCompare(b.first)).map(x => [x.first.replace('T', ' '), chLabel(x.ch), x.src, x.kw, x.camp, x.land, x.dev, x.pv.length, x.ev.map(e => EVENTS[e.e] || e.e).join(' ')].map(q).join(',')));
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="visits-${A.from}_${A.today}.csv"`, 'Cache-Control': 'no-store' }).end('﻿' + lines.join('\r\n'));
}


// ── 문의 접수(DB): 홈페이지 요금 문의·기업 월 정산 상담 폼 → DATA_DIR/leads.jsonl (상태·메모 변경은 leads-status.jsonl 에 덧붙임)
//  알림(선택, Railway Variables): LEAD_WEBHOOK_URL(슬랙·디스코드·구글챗 등 {text|content}), TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID
const LEAD_FILE = () => path.join(DATA_DIR, 'leads.jsonl');
const LEAD_STATUS_FILE = () => path.join(DATA_DIR, 'leads-status.jsonl');
const LEAD_TYPES = { quote: '요금 문의', biz: '기업 월 정산 상담', callback: '전화 요청', driver: '기사 가입 상담' };
const LEAD_STATUS = { new: '새 문의', called: '연락함', done: '완료', cancel: '취소' };
const phoneFmt = (d) => d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length === 10 ? (d.startsWith('02') ? `02-${d.slice(2, 6)}-${d.slice(6)}` : `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`) : d.length === 9 ? `02-${d.slice(2, 5)}-${d.slice(5)}` : d;
const leadRate = new Map();
// 운영 점검용 접수(메모가 admin_check 로 시작)는 목록·알림에서 뺀다 — 방문 기록의 utm_campaign=admin_check 와 같은 약속
const isCheck = (r) => String(r.memo || '').startsWith('admin_check');
async function collectLead(req, res, ctx) {
  const json = (code, o) => res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(o));
  const origin = req.headers.origin;
  if (isBot(String(req.headers['user-agent'] || '')) || (origin && ctx.CANON && origin !== ctx.CANON.origin)) { req.resume(); return json(403, { ok: false, error: '허용되지 않은 요청입니다' }); }
  const ip = ipOf(req), now = Date.now(); const recent = (leadRate.get(ip) || []).filter(t => now - t < 10 * 60e3);
  if (recent.length >= 5) { req.resume(); return json(429, { ok: false, error: '접수가 너무 많습니다. 잠시 뒤 다시 보내거나 1661-7462로 전화 주세요.' }); }
  const raw = await readBody(req, 8 * 1024); let b = null; try { b = JSON.parse(raw || ''); } catch (_) { /* 아래에서 거절 */ }
  if (!b || typeof b !== 'object') return json(400, { ok: false, error: '접수 형식이 맞지 않습니다' });
  if (b.website) return json(200, { ok: true }); // 숨은 칸을 채운 자동 등록 — 저장하지 않고 성공처럼
  const type = LEAD_TYPES[b.type] ? b.type : 'quote';
  const digits = String(b.phone || '').replace(/\D/g, '');
  if (!/^0\d{8,10}$/.test(digits)) return json(400, { ok: false, error: '연락처를 확인해 주세요(예: 010-1234-5678)' });
  if (!(b.agree === true || b.agree === 'on' || b.agree === 'true')) return json(400, { ok: false, error: '개인정보 수집·이용에 동의해 주세요' });
  if (type === 'quote' && (!clip(b.from, 40) || !clip(b.to, 40))) return json(400, { ok: false, error: '출발지와 도착지 동 이름을 적어 주세요' });
  if (type === 'biz' && !clip(b.company, 40)) return json(400, { ok: false, error: '회사명을 적어 주세요' });
  if (type === 'driver' && !clip(b.vehicle, 20)) return json(400, { ok: false, error: '운행할 차량을 골라 주세요' });
  recent.push(now); leadRate.set(ip, recent); if (leadRate.size > 5000) leadRate.clear();
  const rec = { id: now.toString(36) + crypto.randomBytes(3).toString('hex'), ts: kst(now).slice(0, 19), d: kstDate(now), type, name: clip(b.name, 20), phone: phoneFmt(digits),
    from: clip(b.from, 40), to: clip(b.to, 40), item: clip(b.item, 30), weight: clip(b.weight, 20), when: clip(b.when, 20), round: !!b.round, memo: clip(b.memo, 300),
    company: clip(b.company, 40), volume: clip(b.volume, 30), vehicle: clip(b.vehicle, 20), insung: clip(b.insung, 20), area: clip(b.area, 40), page: clip(b.page, 200), s: /^[a-z0-9]{8,40}$/i.test(String(b.s || '')) ? String(b.s) : '',
    ip: crypto.createHash('sha256').update('qs-lead|' + ip).digest('hex').slice(0, 12) };
  try { fs.appendFileSync(LEAD_FILE(), JSON.stringify(rec) + '\n'); } catch (e) { console.error('[lead] 저장 실패:', e.message); return json(500, { ok: false, error: '접수 중 오류가 났습니다. 1661-7462로 전화 주세요.' }); }
  if (!isCheck(rec)) notifyLead(rec, ctx);
  json(200, { ok: true, id: rec.id, phone: rec.phone });
}
function leadText(r, ctx) {
  const site = ctx && ctx.CANON ? ctx.CANON.origin : '';
  return [`[퀵서비스다 홈페이지 ${LEAD_TYPES[r.type]}] ${r.ts.slice(5, 16).replace('T', ' ')}`,
    `${r.name || '(이름 없음)'} ${r.phone}${r.company ? ` · ${r.company}` : ''}`,
    r.from || r.to ? `${r.from} → ${r.to}${r.item ? ` · ${r.item}` : ''}${r.weight ? `(${r.weight})` : ''}${r.when ? ` · ${r.when}` : ''}${r.round ? ' · 왕복' : ''}` : '',
    r.volume ? `월 이용: ${r.volume}` : '', r.vehicle ? `차량: ${r.vehicle}${r.insung ? ` · 인성 ${r.insung}` : ''}${r.area ? ` · 지역 ${r.area}` : ''}` : '', r.memo ? `메모: ${r.memo}` : '', site ? `관리자: ${site}/admin/?tab=leads` : ''].filter(Boolean).join('\n');
}
const LEAD_NOTIFY = { last: '', fail: '' };
const HOOK_OK = /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/; // 로컬 시험용 http 만 허용
function notifyLead(r, ctx) {
  const text = leadText(r, ctx); const jobs = [];
  const hook = process.env.LEAD_WEBHOOK_URL || '';
  if (HOOK_OK.test(hook)) jobs.push(['웹훅', fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, content: text }) })]);
  const tg = process.env.TELEGRAM_BOT_TOKEN || '', chat = process.env.TELEGRAM_CHAT_ID || '';
  if (tg && chat) jobs.push(['텔레그램', fetch(`https://api.telegram.org/bot${tg}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) })]);
  for (const [name, p] of jobs) p.then(res => { if (res.ok) LEAD_NOTIFY.last = `${stamp()} ${name}`; else { LEAD_NOTIFY.fail = `${stamp()} ${name} ${res.status}`; console.error('[lead] 알림 실패', name, res.status); } })
    .catch(e => { LEAD_NOTIFY.fail = `${stamp()} ${name} ${e.message}`; console.error('[lead] 알림 실패', name, e.message); });
}
const notifyOn = () => [HOOK_OK.test(process.env.LEAD_WEBHOOK_URL || '') ? '웹훅' : '', process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID ? '텔레그램' : ''].filter(Boolean);
function readLeads() {
  const map = new Map();
  const lines = (file) => { try { return fs.readFileSync(file, 'utf8').split('\n'); } catch (_) { return []; } };
  for (const l of lines(LEAD_FILE())) { if (!l) continue; try { const r = JSON.parse(l); map.set(r.id, { ...r, status: 'new', note: '' }); } catch (_) { /* 깨진 줄 건너뜀 */ } }
  for (const l of lines(LEAD_STATUS_FILE())) { if (!l) continue; try { const u = JSON.parse(l); const r = map.get(u.id); if (r) { if (u.status) r.status = u.status; if (typeof u.note === 'string') r.note = u.note; r.upd = u.ts; } } catch (_) { /* 깨진 줄 건너뜀 */ } }
  return [...map.values()].filter(r => r.status !== 'deleted' && !isCheck(r)).sort((a, b) => b.ts.localeCompare(a.ts));
}
// 문의한 방문의 유입 출처(같은 탭의 방문 번호로 방문 기록과 잇는다)
function leadSources(leads) {
  const want = new Set(leads.map(r => r.s).filter(Boolean)); const out = new Map(); if (!want.size) return out;
  for (const m of new Set(leads.map(r => r.d.slice(0, 7)))) {
    const file = path.join(DATA_DIR, `hits-${m}.jsonl`); if (!fs.existsSync(file)) continue;
    for (const l of fs.readFileSync(file, 'utf8').split('\n')) { if (!l || !l.includes('"k":"v"')) continue; try { const r = JSON.parse(l); if (want.has(r.s) && !out.has(r.s)) out.set(r.s, r); } catch (_) { /* 건너뜀 */ } }
  }
  return out;
}
async function setLeadStatus(req, res) {
  const raw = await readBody(req, 4096); const q = new URLSearchParams(raw || '');
  const id = clip(q.get('id'), 30), status = q.get('status'), note = q.get('note'), f = q.get('f') || '';
  if (id && (LEAD_STATUS[status] || status === 'deleted')) fs.appendFileSync(LEAD_STATUS_FILE(), JSON.stringify({ id, status, ...(note == null ? {} : { note: clip(note, 300) }), ts: kst().slice(0, 19) }) + '\n');
  res.writeHead(303, { Location: '/admin/?tab=leads' + (LEAD_STATUS[f] ? '&f=' + f : ''), 'Cache-Control': 'no-store' }).end();
}
function leadsCsv(res) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`; const L = readLeads(); const src = leadSources(L);
  const lines = ['접수 시각,종류,상태,이름,연락처,회사,출발,도착,물건,무게,시간,왕복,월 이용,메모,처리 메모,유입,검색어,접수 페이지,차량,인성 경험,활동 지역'].concat(L.map(r => { const v = src.get(r.s);
    return [r.ts.replace('T', ' '), LEAD_TYPES[r.type], LEAD_STATUS[r.status] || r.status, r.name, r.phone, r.company, r.from, r.to, r.item, r.weight, r.when, r.round ? '예' : '', r.volume, r.memo, r.note, v ? v.src : '', v ? v.kw : '', r.page, r.vehicle, r.insung, r.area].map(q).join(','); }));
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="leads-${kstDate()}.csv"`, 'Cache-Control': 'no-store' }).end('﻿' + lines.join('\r\n'));
}
const newLeads = () => readLeads().filter(r => r.status === 'new').length;
function leadsHtml(url) {
  const all = readLeads(); const src = leadSources(all); const f = LEAD_STATUS[url.searchParams.get('f')] ? url.searchParams.get('f') : '';
  const L = f ? all.filter(r => r.status === f) : all;
  const today = kstDate(), weekAgo = kstDate(Date.now() - 6 * 864e5), month = today.slice(0, 7);
  const cnt = (fn) => all.filter(fn).length; const on = notifyOn();
  const act = (r) => `<form method="post" action="/admin/leads/status" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center"><input type="hidden" name="id" value="${esc(r.id)}"><input type="hidden" name="f" value="${esc(f)}">
<select name="status">${Object.entries(LEAD_STATUS).map(([k, v]) => `<option value="${k}"${k === r.status ? ' selected' : ''}>${v}</option>`).join('')}</select><input name="note" value="${esc(r.note || '')}" placeholder="처리 메모" style="width:130px"><button>저장</button></form>
<form method="post" action="/admin/leads/status" onsubmit="return confirm('이 접수를 목록에서 지울까요? (잘못 들어온 접수·시험용)')" style="margin-top:4px"><input type="hidden" name="id" value="${esc(r.id)}"><input type="hidden" name="f" value="${esc(f)}"><input type="hidden" name="status" value="deleted"><button style="font-size:12px;color:#5d6b7c;background:none;border:0;text-decoration:underline;cursor:pointer;padding:0">지우기</button></form>`;
  const row = (r) => { const v = src.get(r.s);
    return `<tr><td class="muted" style="white-space:nowrap">${esc(r.ts.slice(5, 16).replace('T', ' '))}</td><td>${r.status === 'new' ? '<span class="warn">●</span> ' : ''}${esc(LEAD_TYPES[r.type] || r.type)}</td>
<td style="white-space:nowrap"><b>${esc(r.name || '-')}</b><br><a href="tel:${esc(r.phone.replace(/-/g, ''))}">${esc(r.phone)}</a>${r.company ? `<br>${esc(r.company)}` : ''}</td>
<td>${r.from || r.to ? `${esc(r.from)} → ${esc(r.to)}<br>` : ''}<span class="muted">${[r.item, r.weight, r.when, r.round ? '왕복' : '', r.volume ? '월 ' + r.volume : '', r.vehicle ? '차량 ' + r.vehicle : '', r.insung ? '인성 ' + r.insung : '', r.area ? '지역 ' + r.area : ''].filter(Boolean).map(esc).join(' · ')}</span>${r.memo ? `<br>${esc(r.memo)}` : ''}</td>
<td class="muted">${v ? `${esc(chLabel(v.ch))}<br>${esc(v.src)}${v.kw ? ` 「${esc(v.kw)}」` : ''}` : '-'}<br><span style="font-size:12px">${esc(r.page || '')}</span></td><td>${act(r)}</td></tr>`; };
  return `<div class="kpi"><div><b>${n(cnt(r => r.status === 'new'))}</b><span>새 문의(아직 연락 전)</span></div><div><b>${n(cnt(r => r.d === today))}</b><span>오늘 접수</span></div><div><b>${n(cnt(r => r.d >= weekAgo))}</b><span>최근 7일</span></div><div><b>${n(cnt(r => r.d.startsWith(month)))}</b><span>이번 달</span></div><div><b>${n(all.length)}</b><span>전체</span></div></div>
${on.length ? `<p class="muted">새 문의 알림: ${on.join('·')} 켜짐${LEAD_NOTIFY.last ? ` · 마지막 알림 ${esc(LEAD_NOTIFY.last)}` : ''}${LEAD_NOTIFY.fail ? ` · <span class="warn">마지막 실패 ${esc(LEAD_NOTIFY.fail)}</span>` : ''}</p>` : '<div class="note">새 문의 알림이 꺼져 있어 문의가 이 화면에만 쌓입니다. Railway → Variables 에 <b>TELEGRAM_BOT_TOKEN</b>·<b>TELEGRAM_CHAT_ID</b>(텔레그램) 또는 <b>LEAD_WEBHOOK_URL</b>(슬랙·디스코드 등)을 넣으면 접수될 때마다 바로 알림이 갑니다.</div>'}
<h2>문의 접수 <small>홈페이지 요금 문의·기업 월 정산 상담·기사 가입 상담 폼으로 남긴 연락처 · <a href="/admin/leads.csv">CSV 내려받기</a></small></h2>
<p>${[['', '전체'], ...Object.entries(LEAD_STATUS)].map(([k, v]) => `<a class="tag" style="margin-right:4px;${k === f ? 'background:#1e88e5;color:#fff' : ''}" href="/admin/?tab=leads${k ? '&f=' + k : ''}">${v} ${n(k ? cnt(r => r.status === k) : all.length)}</a>`).join('')}</p>
<div class="card">${tbl(['접수 시각', '종류', '이름·연락처', '내용', '유입', '처리'], L.slice(0, 300).map(row), '아직 접수된 문의가 없습니다')}</div>
<p class="muted" style="font-size:12px">연락처는 요금 안내·배차 상담에만 쓰고 접수일로부터 1년이 지나면 지웁니다(개인정보처리방침 10항).</p>`;
}

// ── 검색 로봇 탭: 네이버·구글·빙·AI 로봇이 언제 어떤 글을 가져갔는지 ──
function botsHtml(days) {
  if (!POSTS.val || Date.now() - POSTS.at > 5 * 60e3) { POSTS = { at: Date.now(), val: loadPosts(path.join(ROOT, 'content', 'blog')) }; }
  const now = kst().slice(0, 16).replace('T', ' ');
  const pub = POSTS.val.filter(p => `${p.date} ${p.time || '00:00'}` <= now).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  const S = CRAWL.summary(days, pub);
  const d = (t) => t ? esc(t.slice(5)) : '<span class="warn">아직</span>';
  const notNaver = S.postRows.filter(p => !p.naver);
  const origin = 'https://xn--2j1bs9sn9b30bc55a.kr';
  const dates = Object.keys(S.daily).sort().reverse().slice(0, 14);
  const top = ['naver', 'google', 'bing', 'chatgpt'];
  return `<div class="kpi">${S.per.filter(b => top.includes(b.id)).map(b => `<div><b>${n(b.hits)}</b><span>${esc(b.name)} 방문 ${days}일 · 마지막 ${b.last ? esc(b.last.slice(5)) : '없음'}</span></div>`).join('')}<div><b>${n(S.postRows.length - notNaver.length)}/${n(S.postRows.length)}</b><span>네이버 로봇이 가져간 글(기록 시작 뒤)</span></div></div>
${S.first ? '' : '<div class="note">아직 기록이 없습니다. 이 화면은 기록을 시작한 뒤부터 쌓입니다(처음 하루 정도 지나면 보입니다).</div>'}
<p class="muted" style="font-size:12px">검색엔진·AI 로봇이 서버에서 가져간 페이지를 User-Agent로 알아본 기록입니다(${S.first ? `기록 시작 ${esc(S.first)}` : '기록 시작 전'}, 사칭 요청이 섞일 수 있음). 로봇이 가져가야 검색에 반영될 수 있으므로, 네이버 로봇이 아직 안 가져간 글은 서치어드바이저 「웹 페이지 수집」으로 요청하면 빨라집니다.</p>
<div class="grid">
<div><h2>로봇별 방문 <small>${days}일</small></h2><div class="card">${tbl(['로봇', '방문', '페이지 수', '404', '마지막 방문'], S.per.map(b => `<tr><td>${esc(b.name)}</td><td class="r">${n(b.hits)}</td><td class="r">${n(b.pages)}</td><td class="r">${b.nf ? `<span class="warn">${n(b.nf)}</span>` : 0}</td><td class="muted">${b.last ? esc(b.last) : '-'}</td></tr>`))}</div></div>
<div><h2>사이트맵·RSS·robots 마지막 수집</h2><div class="card">${tbl(['파일', '네이버', '구글', '빙'], S.sitemaps.map(s => `<tr><td>${esc(s.p)}</td><td>${d(s.naver)}</td><td>${d(s.google)}</td><td>${d(s.bing)}</td></tr>`))}</div>
<h2>날짜별 <small>최근 14일</small></h2><div class="card">${tbl(['날짜', ...top.map(id => S.per.find(b => b.id === id).name)], dates.map(dt => `<tr><td>${esc(dt)}</td>${top.map(id => `<td class="r">${n(S.daily[dt][id] || 0)}</td>`).join('')}</tr>`))}</div></div>
</div>
<h2>글별 마지막 수집 <small>공개된 글 ${n(pub.length)}편 · 최신순</small></h2>
<div class="card">${tbl(['공개일', '제목', '네이버', '구글', '빙'], S.postRows.map(p => `<tr><td class="muted" style="white-space:nowrap">${esc(p.date.slice(5))}</td><td><a href="${esc(p.path)}" target="_blank" rel="noopener">${esc(p.title)}</a></td><td style="white-space:nowrap">${d(p.naver)}</td><td style="white-space:nowrap">${d(p.google)}</td><td style="white-space:nowrap">${d(p.bing)}</td></tr>`), '공개된 글이 없습니다')}</div>
${notNaver.length && S.first ? `<h2>네이버 로봇이 아직 안 가져간 글 ${n(notNaver.length)}편 <small>서치어드바이저 → 요청 → 웹 페이지 수집에 한 줄씩 넣으세요</small></h2><textarea readonly rows="${Math.min(12, notNaver.length)}" style="width:100%;font-size:12px" onclick="this.select()">${notNaver.map(p => origin + p.path).join('\n')}</textarea>` : ''}`;
}

// /healthz 용 문의 알림·로봇 기록 상태. 비밀값(토큰·주소)은 내보내지 않고 켜짐 여부만
export function leadNotifyStatus() {
  return { on: notifyOn(), lastSent: LEAD_NOTIFY.last || null, lastFail: LEAD_NOTIFY.fail || null };
}
export const crawlStatus = () => CRAWL.status();

// /healthz 용 저장 상태(serve.mjs). 비밀값 없음
export function storageStatus() {
  const h = history();
  return { dir: DATA_DIR, volume: VOLUME, onVolume: !!VOLUME && DATA_DIR === VOLUME, writable: !STORE.err, error: STORE.err, saved: SAVED.n, lastSaved: SAVED.ok, lastError: SAVED.fail, history: h ? `${h.from}~${h.to}` : '' };
}

// serve.mjs 에서 부른다. 처리했으면 true
export async function handleAdmin(req, res, ctx) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/lead') { if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }).end(); return true; } await collectLead(req, res, ctx); return true; }
  if (url.pathname === '/api/t') { if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }).end(); return true; } await collect(req, res, ctx); return true; }
  if (url.pathname === '/admin') { res.writeHead(301, { Location: '/admin/' }).end(); return true; }
  if (!url.pathname.startsWith('/admin/')) return false;
  if (url.pathname === '/admin/login' && req.method === 'POST') { await login(req, res, ctx); return true; }
  if (url.pathname === '/admin/logout') { res.writeHead(303, { Location: '/admin/', 'Set-Cookie': 'qs_adm=; Path=/admin; Max-Age=0' }).end(); return true; }
  if (url.pathname === '/admin/leads/status' && req.method === 'POST') { if (!authed(req)) { res.writeHead(303, { Location: '/admin/' }).end(); return true; } await setLeadStatus(req, res); return true; }
  if (url.pathname === '/admin/import' && req.method === 'POST') { if (!authed(req)) { res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' }).end('{"ok":false,"error":"로그인이 필요합니다"}'); return true; } await importHistory(req, res); return true; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET' }).end(); return true; }
  if (!authed(req)) { page(res, loginHtml('')); return true; }
  const days = [7, 30, 90].includes(Number(url.searchParams.get('days'))) ? Number(url.searchParams.get('days')) : 30;
  const A = aggregate(days);
  if (url.pathname === '/admin/export.csv') { exportCsv(res, A); return true; }
  if (url.pathname === '/admin/leads.csv') { leadsCsv(res); return true; }
  const tab = ['content', 'leads', 'bots'].includes(url.searchParams.get('tab')) ? url.searchParams.get('tab') : 'traffic';
  const nNew = newLeads();
  const link = (t, d) => `/admin/?tab=${t}&days=${d}`;
  const warn = STORE.err
    ? `<div class="note"><b>방문 기록을 볼륨에 저장하지 못하고 있습니다</b>(${esc(WANTED)}: ${esc(STORE.err)}). 지금은 임시 폴더에 쌓이며 배포 때마다 초기화됩니다. Railway → 서비스 → Variables 에 <b>RAILWAY_RUN_UID</b> = <b>0</b> 을 추가하면(자동 재배포) 볼륨에 저장됩니다.</div>`
    : ctx.PROD && !VOLUME && !process.env.QS_DATA_DIR ? '<div class="note">Railway 볼륨이 연결되지 않아 방문 기록이 배포 때마다 초기화됩니다. Railway → 서비스 → Settings → Volumes 에서 볼륨(마운트 경로 /data)을 연결하면 계속 쌓입니다.</div>' : '';
  page(res, shell('퀵서비스다 관리자', `<header><b>퀵서비스다 관리자</b><nav><a class="${tab === 'traffic' ? 'on' : ''}" href="${link('traffic', days)}">유입·트래픽</a><a class="${tab === 'content' ? 'on' : ''}" href="${link('content', days)}">콘텐츠</a><a class="${tab === 'bots' ? 'on' : ''}" href="${link('bots', days)}">검색 로봇</a><a class="${tab === 'leads' ? 'on' : ''}" href="/admin/?tab=leads">문의 접수${nNew ? ` <b style="background:#e53935;color:#fff;border-radius:9px;padding:0 6px;font-size:12px">${nNew}</b>` : ''}</a></nav><span class="sp"></span><nav>${[7, 30, 90].map(d => `<a class="${d === days ? 'on' : ''}" href="${link(tab, d)}">${d}일</a>`).join('')}</nav><a href="/admin/logout">로그아웃</a></header>
<main>${warn}${url.pathname === '/admin/import' ? importHtml() : tab === 'leads' ? leadsHtml(url) : tab === 'bots' ? botsHtml(days) : tab === 'content' ? contentHtml(A) : trafficHtml(A)}${storeLine()}</main>`));
  return true;
}
