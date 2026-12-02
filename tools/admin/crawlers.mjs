// 검색·AI 로봇 방문 기록 — 네이버(Yeti)·구글·빙·다음·AI 검색 로봇이 언제 어떤 주소를 가져갔는지.
//  - 서버(tools/serve.mjs)가 응답할 때 User-Agent 로 로봇을 알아보고 페이지·사이트맵·RSS·robots·llms 요청만 남긴다(이미지·CSS·JS 제외).
//  - 저장: DATA_DIR/bots-YYYY-MM.jsonl {t: 한국 시각, b: 로봇, p: 경로, s: 상태 코드}. IP는 저장하지 않는다.
//  - User-Agent 기준이라 로봇을 사칭한 요청도 섞일 수 있다(수치는 추이를 보는 용도).
import fs from 'node:fs';
import path from 'node:path';

export const BOTS = [
  { id: 'naver', name: '네이버(Yeti)', re: /Yeti\//i },
  { id: 'google', name: '구글', re: /Googlebot|Google-InspectionTool|GoogleOther|Storebot-Google/i },
  { id: 'bing', name: '빙', re: /bingbot|msnbot|BingPreview/i },
  { id: 'daum', name: '다음', re: /Daumoa|Daum-/i },
  { id: 'chatgpt', name: 'ChatGPT', re: /GPTBot|OAI-SearchBot|ChatGPT-User/i },
  { id: 'claude', name: 'Claude', re: /ClaudeBot|Claude-SearchBot|Claude-User/i },
  { id: 'perplexity', name: 'Perplexity', re: /PerplexityBot|Perplexity-User/i },
];
export const botOf = (ua = '') => BOTS.find(b => b.re.test(ua))?.id || '';
const SKIP = /\.(css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|mp4|webm|json)$/i;
const kst = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString();

export function crawlLog(dir) {
  const fileOf = (d) => path.join(dir, `bots-${d.slice(0, 7)}.jsonl`);
  const STATE = { n: 0, last: {} };
  let cache = { at: 0, rows: [] };

  function log(ua, pathname, status) {
    const b = botOf(ua);
    if (!b || SKIP.test(pathname) || pathname.startsWith('/admin') || pathname.startsWith('/api/')) return;
    const t = kst().slice(0, 16).replace('T', ' ');
    STATE.n++; STATE.last[b] = t;
    fs.appendFile(fileOf(t), JSON.stringify({ t, b, p: pathname.slice(0, 200), s: status }) + '\n', (e) => { if (e) console.error('[crawl] 기록 실패:', e.message); });
  }

  // 최근 90일치(이번 달 + 앞의 세 달 파일)를 읽는다. 1분 캐시.
  function rows() {
    if (Date.now() - cache.at < 60e3) return cache.rows;
    const out = [];
    const now = new Date(Date.now() + 9 * 3600e3);
    for (let i = 3; i >= 0; i--) {
      const m = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7);
      let txt = ''; try { txt = fs.readFileSync(fileOf(m + '-01'), 'utf8'); } catch (_) { continue; }
      for (const line of txt.split('\n')) { if (!line) continue; try { out.push(JSON.parse(line)); } catch (_) { /* 깨진 줄 무시 */ } }
    }
    cache = { at: Date.now(), rows: out };
    return out;
  }

  // 로봇별 요약 + 글별 마지막 방문
  function summary(days, posts = []) {
    const from = kst(Date.now() - (days - 1) * 864e5).slice(0, 10);
    const all = rows();
    const R = all.filter(r => r.t.slice(0, 10) >= from);
    const per = BOTS.map(b => {
      const mine = R.filter(r => r.b === b.id);
      const lastAll = all.filter(r => r.b === b.id).at(-1)?.t || '';
      return { ...b, hits: mine.length, pages: new Set(mine.map(r => r.p)).size, nf: mine.filter(r => r.s === 404).length, last: lastAll };
    });
    const lastBy = {}; // `${bot}|${path}` → 마지막 시각(기간 무관)
    for (const r of all) lastBy[r.b + '|' + r.p] = r.t;
    const postRows = posts.map(p => {
      const pth = `/blog/${p.slug}/`;
      return { ...p, path: pth, naver: lastBy['naver|' + pth] || '', google: lastBy['google|' + pth] || '', bing: lastBy['bing|' + pth] || '' };
    });
    const daily = {}; // 날짜 → {봇: 건수}
    for (const r of R) { const d = r.t.slice(0, 10); (daily[d] ||= {})[r.b] = (daily[d][r.b] || 0) + 1; }
    const first = all[0]?.t || '';
    const sitemaps = ['/sitemap.xml', '/blog/feed.xml', '/robots.txt'].map(p => ({ p, naver: lastBy['naver|' + p] || '', google: lastBy['google|' + p] || '', bing: lastBy['bing|' + p] || '' }));
    return { days, from, first, per, postRows, daily, sitemaps, total: R.length };
  }

  const status = () => ({ savedSinceStart: STATE.n, last: STATE.last });
  return { log, summary, status };
}
