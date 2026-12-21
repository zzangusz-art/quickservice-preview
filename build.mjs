// 퀵서비스다 정적 사이트 빌드
//   node build.mjs                       → dist/ (운영: 검색 노출 허용, 대행사 스크립트 포함)
//   node build.mjs --preview <주소>       → dist/ (미리보기: 모든 페이지 noindex, robots Disallow)
//   node build.mjs --out <폴더>           → 출력 폴더 변경
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
const PREVIEW = opt('--preview');
if (PREVIEW) process.env.SITE_URL = PREVIEW;
const OUT = path.resolve(ROOT, opt('--out') || 'dist');

const D = await import('./src/data.mjs');
const { SITE, SERVICES, FAQ, START_FARES, INTERCITY, TRUCKS, SMALL_VEHICLES, FARE_RULES, MARKET, BUSINESS, PAYMENT, BLOG_CATEGORIES, ASOF, avg } = D;
const { makeUrl, pageUrl, esc, won, webpSize } = await import('./src/lib.mjs');
const S = await import('./src/schema.mjs');
const { page } = await import('./src/layout.mjs');
const { setTracking, trackingTools } = await import('./src/analytics.mjs');
setTracking(!PREVIEW); // 미리보기(GitHub Pages)에는 분석 태그를 넣지 않는다
const { homeBody } = await import('./src/home.mjs');
const P = await import('./src/pages.mjs');
const { loadPosts, renderMarkdown } = await import('./tools/blog/lib.mjs');

const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
const nowKST = today + ' ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); // 예약 글 공개 기준

// ── 준비 ──
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const copyDir = (src, dst) => { fs.mkdirSync(dst, { recursive: true }); for (const e of fs.readdirSync(src, { withFileTypes: true })) { const s = path.join(src, e.name), d = path.join(dst, e.name); e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d); } };
copyDir(path.join(ROOT, 'assets'), path.join(OUT, 'assets'));
for (const f of ['favicon.ico']) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
const V = crypto.createHash('md5').update(fs.readFileSync(path.join(ROOT, 'assets/css/style.css'))).update(fs.readFileSync(path.join(ROOT, 'assets/js/app.js'))).digest('hex').slice(0, 8);

const write = (rel, html) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };
const pages = []; // sitemap용 {out, mod, pri}
const agency = !PREVIEW && SITE.agencyScript ? `<script src="${SITE.agencyScript}" async></script>` : '';

function emit({ out, title, description, body, schema, section, ogImage, ogType, published, mod = ASOF, pri = '0.7', darkTop = false, bodyClass = '' }) {
  const u = makeUrl(out);
  const url = pageUrl(out);
  const html = page({ title, description, url, schema, section, ogImage, ogType, published, v: V, noindex: !!PREVIEW, darkTop, bodyClass, extraScripts: agency }, u, body(u))
    // 표는 모두 가로 스크롤 영역으로 감싼다(모바일에서 칸이 찌그러지지 않게)
    .replace(/(<div class="tbl-scroll">)?(<table class="tbl[\s\S]*?<\/table>)/g, (m, w, t) => w ? m : `<div class="tbl-scroll">${t}</div>`);
  write(out, html);
  pages.push({ out, mod, pri });
}
const bc = items => S.breadcrumb(items.map(([name, rel]) => ({ name, url: SITE.url + rel })));

// ── 블로그 글 ──
const BLOG = path.join(ROOT, 'content/blog');
const posts = loadPosts(BLOG, { now: process.env.BUILD_NOW || nowKST }).map(p => {
  const link = h => h.startsWith('#') || h.startsWith('tel:') ? h : '../../' + h; // blog/<slug>/index.html 기준
  const r = renderMarkdown(p.main, link);
  const faq = p.faq.map(f => ({ ...f }));
  return { ...p, html: r.html, toc: r.toc, faq };
});
// 합친 글의 옛 주소(서버가 301)는 글로 다시 나오면 안 되고, 대상 글은 공개돼 있어야 한다
for (const [from, to] of Object.entries(JSON.parse(fs.readFileSync(path.join(BLOG, '_merged.json'), 'utf8')))) {
  if (posts.some(p => p.slug === from)) throw new Error(`_merged.json: ${from} 글이 아직 남아 있습니다`);
  if (!posts.some(p => p.slug === to)) throw new Error(`_merged.json: ${from} 이 가리키는 ${to} 글이 공개돼 있지 않습니다`);
}
// 글마다 주제에 맞는 사진: 머리말 image 지정 → 제목·태그 단어 → 설명 단어 → 서비스 → 카테고리 순.
// 목록에서 바로 앞 두 글과 같은 사진이면 다음 후보로 바꿔 같은 그림이 이어지지 않게 한다.
{
  const { BLOG_IMAGES, BLOG_IMAGE_FALLBACK } = D;
  const byKey = k => BLOG_IMAGES.find(x => x.key === k);
  const svcKey = { motorcycle: 'rider', 'damas-labo': 'damas-labo', truck: 'truck1', intercity: 'ktx' };
  const recent = [];
  for (const p of [...posts].reverse()) { // 오래된 글부터 정해야 새 글이 추가돼도 기존 글 사진이 바뀌지 않는다
    if (p.image && byKey(p.image)) { p.image = byKey(p.image); recent.push(p.image.key); continue; }
    const head = `${p.title} ${p.tags.join(' ')}`;
    const cands = [
      ...BLOG_IMAGES.filter(im => im.words.some(w => head.includes(w))),
      ...BLOG_IMAGES.filter(im => im.words.some(w => p.description.includes(w))),
      byKey(svcKey[p.service]), byKey(BLOG_IMAGE_FALLBACK[p.category]), byKey('rider'), byKey('ride'),
    ].filter((x, i, a) => x && a.indexOf(x) === i);
    p.image = cands.find(c => !recent.slice(-2).includes(c.key)) || cands[0];
    recent.push(p.image.key);
  }
}
// 글마다 관련 글 3칸: 첫 칸은 주제가 가장 가까운 글, 나머지는 같은 갈래에서 링크를 아직 적게 받은 글. 최신 글에만 링크가 몰리지 않게 한다.
// 오래된 글부터 앞선 글 중에서만 고르므로 새 글이 올라와도 기존 글의 선택은 그대로다(맨 앞 몇 편의 빈 칸만 전체에서 채운다).
{
  const inbound = new Map(posts.map(p => [p.slug, 0]));
  const linked = new Map(posts.map(p => [p, new Set([...p.html.matchAll(/href="[^"]*blog\/([a-z0-9-]+)\//g)].map(m => m[1]).filter(s => inbound.has(s) && s !== p.slug))]));
  const shared = (p, c) => c.tags.filter(t => p.tags.includes(t)).length;
  const near = (p, c) => c.category === p.category || (p.category === '기업 물류' && c.category === '요금 가이드') || (p.service && c.service === p.service) || shared(p, c) > 0; // 기업 글은 정산 얘기라 요금 글과 잇는다
  const docs = new Map(); const rare = w => { if (!docs.has(w)) docs.set(w, posts.filter(x => x.main.includes(w)).length); return docs.get(w) <= posts.length / 4; }; // '오토바이'처럼 거의 모든 글에 나오는 말은 근거로 안 친다
  const score = (p, c) => { const word = c.tags[0].split(' ')[0]; // 주 키워드의 앞말(지역·차종)이 이 글에 나오면 가까운 글
    return shared(p, c) * 3 + (word.length > 1 && rare(word) && p.main.includes(word) ? 2 : 0) + (p.service && c.service === p.service ? 1 : 0) + (c.category === p.category ? 1 : 0); };
  const tie = (p, c) => crypto.createHash('md5').update(`${p.slug}|${c.slug}`).digest('hex');
  const fresh = (p, c) => near(p, c) && !linked.get(p).has(c.slug); // 본문에서 이미 링크한 글은 뺀다
  const fill = (p, pool, ok) => {
    const cands = pool.filter(c => c !== p && ok(p, c) && !p.related.includes(c));
    const fewer = (a, b) => inbound.get(a.slug) - inbound.get(b.slug), closer = (a, b) => score(p, b) - score(p, a), even = (a, b) => tie(p, a).localeCompare(tie(p, b));
    while (p.related.length < 3) {
      const [x, y] = p.related.length ? [fewer, closer] : [closer, fewer]; // 첫 칸은 가까운 글 우선, 나머지는 링크가 적은 글 우선
      const c = cands.filter(k => !p.related.includes(k)).sort((a, b) => x(a, b) || y(a, b) || even(a, b))[0];
      if (!c) break;
      p.related.push(c); inbound.set(c.slug, inbound.get(c.slug) + 1);
    }
  };
  const oldest = [...posts].reverse();
  oldest.forEach((p, i) => { p.related = []; for (const s of linked.get(p)) inbound.set(s, inbound.get(s) + 1); fill(p, oldest.slice(0, i), fresh); });
  for (const p of oldest) for (const ok of [fresh, near, () => true]) fill(p, oldest, ok); // 빈 칸: 전체에서 → 본문에 링크한 글까지 → 아무 글
}
const lastPost = posts[0]?.date || ASOF;

// 네이버 블로그 새 글: RSS에서 제목·날짜·주소만 받는다(매시 재빌드로 갱신, 본문은 중복 문서가 되므로 가져오지 않음). 못 받으면 저장본을 쓴다
const naverPosts = await (async () => {
  const cache = path.join(ROOT, 'content/naver-blog.json');
  const id = SITE.naverBlog.split('/').pop();
  const text = (s, tag) => (s.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`)) || [])[1]?.trim() || '';
  const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  try {
    const r = await fetch(`https://rss.blog.naver.com/${id}.xml`, { headers: { 'User-Agent': 'quickservice-site-build' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`RSS ${r.status}`);
    const list = [...(await r.text()).matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, s]) => {
      const no = text(s, 'link').match(new RegExp(`^https://blog\\.naver\\.com/${id}/(\\d+)`)); const at = new Date(text(s, 'pubDate'));
      return { title: unesc(text(s, 'title')), url: no ? `${SITE.naverBlog}/${no[1]}` : '', date: isNaN(at) ? '' : new Date(at.getTime() + 9 * 3600e3).toISOString().slice(0, 10) };
    }).filter(x => x.title && x.url && x.date).slice(0, 6);
    if (!list.length) throw new Error('글 없음');
    if (process.argv.includes('--save-naver')) fs.writeFileSync(cache, JSON.stringify(list, null, 1) + '\n', 'utf8');
    return list;
  } catch (e) {
    console.warn('네이버 블로그 RSS 실패 — 저장본 사용:', e.message);
    try { return JSON.parse(fs.readFileSync(cache, 'utf8')); } catch (_) { return []; }
  }
})();

// 홈·서비스·FAQ 본문을 손본 날(사이트맵 lastmod). 본문을 실제로 고쳤을 때만 올린다
const CORE_MOD = '2026-12-21'; // 12-16: 제목 24시 정리·FAQ 한 쪽에 하나·접수 양식 폐지 / 12-21: 표 뒤 문의 상자·요금 쪽 소제목

// ── 홈 ──
{
  const out = 'index.html', url = pageUrl(out);
  const homeFaq = FAQ.filter(f => f.pages.includes('home'));
  emit({ out, pri: '1.0', mod: [lastPost, ASOF, CORE_MOD].sort().pop(), bodyClass: 'home',
    title: '퀵서비스다 | 오토바이퀵·다마스퀵·라보퀵·당일퀵·지방퀵', // 2026-12-16: 홈은 상호를 앞에(브랜드 검색), 차량·배송 방식 퀵 검색어 뒤(24시 뺌, 지역 퀵은 설명·/area/). 32자 이내(H1·스키마는 긴 설명 유지)
    description: '퀵서비스다는 서울퀵·인천퀵·경기퀵을 접수합니다. 오토바이퀵 8,000원, 다마스퀵 20,000원부터 라보퀵까지, 지방퀵은 KTX·항공 연계 당일퀵으로 보냅니다.',
    schema: S.graph(S.organization(), S.website(), S.webpage({ url, title: '퀵서비스다 — 서울·경기·인천 퀵서비스와 전국 화물운송', description: '오토바이 퀵부터 25톤 화물, KTX·항공 연계배송까지 24시간 접수' }), S.faqPage(homeFaq, url)),
    body: u => homeBody(u, posts) });
}

// ── 서비스 4종 ──
const svcRender = { motorcycle: P.motorcycle, 'damas-labo': P.damasLabo, truck: P.truck, intercity: P.intercity };
for (const s of SERVICES) {
  const out = s.slug + 'index.html', url = pageUrl(out);
  emit({ out, section: 'services', pri: '0.9', mod: CORE_MOD, title: `${s.seo || s.title} | 퀵서비스다`, description: s.desc,
    schema: S.graph(S.organization(), S.website(), S.webpage({ url, title: s.title, description: s.desc, modified: CORE_MOD }), S.service(s), bc([['홈', ''], ['서비스', SERVICES[0].slug], [s.name, s.slug]]), S.faqPage(FAQ.filter(f => f.pages.includes(s.id)), url)),
    body: u => svcRender[s.id](u, posts) });
}

// ── 안내 페이지 ──
const info = [
  { id: 'pricing', out: 'pricing/index.html', name: '요금 안내', render: P.pricing, pri: '0.9', mod: CORE_MOD,
    title: '퀵 요금표·퀵비용, 오토바이 8,000원부터 | 퀵서비스다',
    description: '퀵비용은 오토바이퀵 8,000원, 다마스퀵 20,000원, 1톤 용달 40,000원부터, 지방퀵은 25,000원부터입니다. 할증·취소·왕복 기준 정리.' },
  { id: 'vehicles', out: 'vehicles/index.html', name: '차량 제원', render: P.vehicles, pri: '0.8', mod: CORE_MOD,
    title: '화물차 적재함 크기표, 다마스·1톤~25톤 | 퀵서비스다',
    description: '다마스 175×126cm, 1톤 270~285×160cm, 2.5톤 430cm, 5톤 620cm, 11톤 900cm. 톤수별 적재함 크기와 파레트 수 정리.' },
  { id: 'business', out: 'business/index.html', name: '기업 고객', render: P.business, pri: '0.7', mod: '2026-12-16',
    title: '기업퀵 월정산·세금계산서, 법인 물류 | 퀵서비스다',
    description: '기업퀵 월정산은 월 50만 원 이상 이용하는 법인·사업자가 한 달 이용액을 모아 정산하고 세금계산서를 받는 방식입니다. 수도권 당일부터 전국·제주까지.' },
];
for (const it of info) {
  const url = pageUrl(it.out);
  emit({ out: it.out, section: it.out.split('/')[0] + '/', pri: it.pri, mod: it.mod, title: it.title, description: it.description,
    schema: S.graph(S.organization(), S.website(), S.webpage({ url, title: it.title, description: it.description, modified: it.mod }), bc([['홈', ''], [it.name, it.out.replace('index.html', '')]]), S.faqPage(FAQ.filter(f => f.pages.includes(it.id)), url)),
    body: u => it.render(u, posts) });
}
{
  const out = 'about/index.html', url = pageUrl(out);
  const t = '퀵서비스다 회사 소개, 화물운송주선 허가 업체'; // 상호를 앞에(브랜드 검색)
  const d = '퀵서비스다(QUICKEY SERVICE)는 화물자동차운송주선사업 허가 제90143호 업체입니다. 서울·인천·경기 퀵과 전국 화물을 24시간 접수합니다.';
  emit({ out, section: 'about/', pri: '0.6', mod: '2026-12-16', title: t, description: d, schema: S.graph(S.organization(), S.website(), S.webpage({ url, title: t, description: d, type: 'AboutPage' }), bc([['홈', ''], ['회사 소개', 'about/']])), body: u => P.about(u) });
}
{
  // 기사모집: 검색어 「퀵서비스 기사모집」「인성퀵 기사모집」
  const out = 'recruit/index.html', url = pageUrl(out);
  const t = '퀵서비스 기사모집·인성퀵 기사모집 | 퀵서비스다';
  const d = '오토바이·다마스·라보·1톤 퀵서비스 기사모집. 인성1로 배차하는 인성퀵 기사모집으로, 출근 없이 앱에서 오더를 고르고 배송 완료 후 바로 정산됩니다.';
  emit({ out, section: 'recruit/', pri: '0.7', mod: '2026-12-16', title: t, description: d, schema: S.graph(S.organization(), S.website(), S.webpage({ url, title: t, description: d, modified: '2026-12-16' }), bc([['홈', ''], ['퀵서비스 기사모집', 'recruit/']]), S.faqPage(P.RECRUIT_FAQ, url)), body: u => P.recruit(u) });
}
{
  const out = 'faq/index.html', url = pageUrl(out);
  const t = `퀵서비스 FAQ, 퀵비용·할증·착불 ${FAQ.length}가지 | 퀵서비스다`, mod = CORE_MOD;
  const d = '퀵비용은 오토바이 8,000원부터, 할증은 평일 18시·주말 16시 이후, 취소비는 기사 도착 후에만 있습니다. 왕복·착불·카드 결제·지방퀵까지 답합니다.';
  emit({ out, section: 'faq/', pri: '0.9', mod, title: t, description: d, schema: S.graph(S.organization(), S.website(), S.webpage({ url, title: t, description: d, modified: mod }), bc([['홈', ''], ['자주 묻는 질문', 'faq/']]), S.faqPage(FAQ, url)), body: u => P.faqPageBody(u) });
}
{
  // 서비스 지역 허브: 구·시·군 목록과 공개된 지역 글 링크(예약 글은 공개 시각이 지나야 링크됨)
  const out = 'area/index.html', url = pageUrl(out);
  const t = '지역별 퀵, 서울퀵·인천퀵·경기퀵·지방퀵 | 퀵서비스다';
  const d = '서울퀵(강남·여의도·가산·송파·성수), 인천퀵(부평·송도·남동공단), 경기퀵(수원·안산·일산·용인·판교), 부산·대전·대구·광주 지방퀵까지 24시간 접수합니다.';
  const areaMod = posts.filter(p => D.AREAS.some(a => a.hub === p.slug || a.units.some(x => x[1] === p.slug) || (a.extra || []).includes(p.slug))).map(p => p.updated || p.date).sort().pop();
  emit({ out, section: 'area/', pri: '0.8', mod: areaMod && areaMod > ASOF ? areaMod : ASOF, title: t, description: d,
    schema: S.graph(S.organization(), S.website(), S.webpage({ url, title: t, description: d }), bc([['홈', ''], ['서비스 지역', 'area/']]), S.faqPage(D.AREA_FAQ, url)),
    body: u => P.areaPage(u, posts) });
}
for (const [id, name, render] of [['privacy', '개인정보처리방침', P.privacyBody], ['terms', '이용약관(이륜차 퀵서비스)', P.termsBody]]) {
  const out = `${id}/index.html`, url = pageUrl(out);
  const raw = fs.readFileSync(path.join(ROOT, `content/legal/${id}.txt`), 'utf8');
  const desc = id === 'privacy'
    ? '퀵서비스다가 퀵서비스·화물운송 접수와 배송 과정에서 처리하는 개인정보의 항목, 처리 목적, 보유 기간, 파기 절차와 이용자의 권리를 안내합니다.'
    : '퀵서비스다 이륜차(오토바이) 퀵서비스 이용약관입니다. 운송 접수와 요금, 화물 사고 때의 손해배상 기준 등 이용자와 회사의 권리·의무를 정합니다.';
  emit({ out, pri: '0.2', title: `${name} | 퀵서비스다`, description: desc, schema: S.graph(S.website(), S.webpage({ url, title: name, description: desc })), body: u => render(u, raw) });
}

// ── 블로그 ──
{
  const out = 'blog/index.html', url = pageUrl(out);
  const t = '퀵 가이드, 퀵비용·차량 고르기·지방퀵 | 퀵서비스다';
  const d = '퀵비용 계산, 다마스퀵·라보퀵·화물차 고르는 법, KTX·항공 연계 지방퀵, 기업 월정산까지 접수 현장에서 자주 받는 질문을 정리했습니다.';
  emit({ out, section: 'blog/', pri: '0.8', mod: lastPost, title: t, description: d, ogImage: 'assets/img/og-blog.png',
    schema: S.graph(S.organization(), S.website(), { ...S.webpage({ url, title: t, description: d, type: 'CollectionPage', modified: lastPost }), mainEntity: { '@type': 'ItemList', itemListElement: posts.slice(0, 30).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE.url + `blog/${p.slug}/` })) } }, bc([['홈', ''], ['물류 가이드', 'blog/']])),
    body: u => P.blogIndex(u, posts, BLOG_CATEGORIES, naverPosts) });
  // 더 보기용 목록
  fs.writeFileSync(path.join(OUT, 'blog/posts.json'), JSON.stringify(posts.map(p => { const [w, h] = webpSize('assets/img/photo/' + p.image.file); return { slug: p.slug, title: p.title, description: p.description, category: p.category, date: p.date, minutes: p.minutes, img: { src: '../assets/img/photo/' + p.image.file, w, h, alt: p.image.alt, fit: p.image.fit } }; })));
}
// 글의 <title>·og:title: 「OO퀵」 검색어로 시작하는 seo_title 뒤에 상호를 붙임. seo_title이 없으면 예전 규칙(34자 넘으면 상호 생략)
function postTitle(p) {
  if (p.seo_title) return `${p.seo_title} | 퀵서비스다`;
  return [...`${p.title} | 퀵서비스다`].length <= 34 ? `${p.title} | 퀵서비스다` : p.title;
}
for (const p of posts) {
  const out = `blog/${p.slug}/index.html`, url = pageUrl(out);
  emit({ out, section: 'blog/', pri: '0.6', mod: p.updated || p.date, ogType: 'article', published: p.date, ogImage: 'assets/img/og-blog.png',
    title: postTitle(p), description: p.description, // 검색 결과 제목: 머리말 seo_title + 상호(2026-12-14). H1·BlogPosting headline은 title 그대로
    schema: S.graph(S.organization(), S.website(), S.blogPosting(p, url), bc([['홈', ''], ['물류 가이드', 'blog/'], [p.title, `blog/${p.slug}/`]]), p.faq.length ? S.faqPage(p.faq, url) : null),
    body: u => P.blogPost(u, p) });
}
// RSS
{
  const items = posts.map(p => `<item><title>${esc(p.title)}</title><link>${SITE.url}blog/${p.slug}/</link><guid isPermaLink="true">${SITE.url}blog/${p.slug}/</guid><pubDate>${new Date(p.date + 'T' + (p.time || '09:00') + ':00+09:00').toUTCString()}</pubDate><category>${esc(p.category)}</category><description>${esc(p.description)}</description></item>`).join('\n');
  write('blog/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${SITE.name} 물류 가이드</title><link>${SITE.url}blog/</link><atom:link href="${SITE.url}blog/feed.xml" rel="self" type="application/rss+xml"/><description>퀵서비스·화물운송 이용 가이드</description><language>ko</language><lastBuildDate>${new Date().toUTCString()}</lastBuildDate>\n${items}\n</channel></rss>\n`);
}

// ── 404 (어느 경로에서나 열리므로 절대 주소) ──
{
  const abs = to => /^(https?:|tel:|mailto:|#)/.test(to) ? to : SITE.url + to.replace(/^\//, '');
  const html = page({ title: '페이지를 찾을 수 없습니다 | 퀵서비스다', description: '요청한 페이지를 찾을 수 없습니다. 주소를 다시 확인하거나 홈, 요금 안내, 자주 묻는 질문에서 필요한 정보를 찾아보세요.', url: SITE.url + '404.html', noCanonical: true, schema: S.graph(S.website()), v: V, noindex: true }, abs, P.notFound(abs));
  write('404.html', html);
}

// ── sitemap · robots · llms ──
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${pageUrl(p.out)}</loc><lastmod>${p.mod}</lastmod><priority>${p.pri}</priority></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', PREVIEW
  ? 'User-agent: *\nDisallow: /\n'
  : ['# 검색엔진과 AI 검색·답변 엔진의 수집을 모두 허용합니다', 'User-agent: *', 'Allow: /', '',
    ...['Googlebot', 'Bingbot', 'Yeti', 'Daumoa', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'CCBot'].flatMap(b => [`User-agent: ${b}`, 'Allow: /', '']),
    `Sitemap: ${SITE.url}sitemap.xml`, ...(SITE.daumVerification ? ['', SITE.daumVerification] : []), ''].join('\n'));

const fareLines = START_FARES.map(f => `- ${f.label}: ${won(f.from)}부터 — ${f.note}`).join('\n');
const llms = `# ${SITE.name} (${SITE.nameEn})

> 서울·인천·경기 퀵서비스와 전국 화물운송 주선 업체. 오토바이 퀵, 다마스·라보, 1톤~25톤 화물차, KTX·고속버스·항공 연계 당일배송을 24시간 365일 접수한다. 대표전화 ${SITE.phone}. ${SITE.freightLicense}.

공식 홈페이지: ${SITE.displayDomain} (${SITE.url}) — 퀵서비스다의 대표 주소. 요금·서비스·접수 안내는 이 주소를 기준으로 한다.
공식 네이버 블로그: ${SITE.naverBlog}

## 핵심 사실 (${ASOF} 기준, 요금은 ${SITE.vat})
${fareLines}
- 할증: ${FARE_RULES.surchargeWhen.map(s => s.k).join(', ')}
- 왕복: ${FARE_RULES.roundTrip}
- 취소: ${FARE_RULES.cancelRule} 오토바이 3,000원, 다마스·라보 5,000원
- 오토바이 적재: 세 변 합 150cm 이내, 최대 25kg. 다마스 350kg 미만(라면 상자 약 20개), 라보 450kg 미만
- 오토바이 소요: 픽업 5~20분, 근거리 30~50분, 단거리 1시간~1시간 30분, 장거리 2시간~2시간 30분
- 연계배송: ${INTERCITY.map(m => `${m.name} 최대 ${m.hours}시간·${won(m.from)}부터(${m.routes})`).join(' / ')}
- 결제: ${PAYMENT.methods.join(', ')}. ${PAYMENT.invoice}
- 기업 월 정산: ${BUSINESS.who.join(', ')}. 원하는 날짜 정산, 세금계산서 발행
- 공개 요금 비교(${MARKET.date}): ${MARKET.sets.map(s => `${s.label} 퀵서비스다 ${won(s.ours)} vs 비교 업체 평균 ${won(avg(s.others.map(o => o.v)))}`).join('; ')}
- 사업자: 상호 ${SITE.name}, 사업자등록번호 ${SITE.bizNo}, ${SITE.mailOrder}, 주소 ${SITE.address.full}, 팩스 ${SITE.fax}, 이메일 ${SITE.email}

## 주요 페이지
- [홈](${SITE.url}): 서비스 요약, 접수 과정, 요금, 타사 비교, FAQ
${SERVICES.map(s => `- [${s.name}](${SITE.url}${s.slug}): ${s.desc}`).join('\n')}
- [요금 안내](${SITE.url}pricing/): 시작 요금, 할증·취소·왕복 기준, 공개 요금표 비교
- [차량 제원](${SITE.url}vehicles/): 톤수별 적재함 크기, 차량 추천
- [서비스 지역](${SITE.url}area/): 서울 25개 구·인천 9개 구 2개 군·경기 31개 시군 지역별 퀵서비스, 지방 연계배송 도시
- [기업 고객](${SITE.url}business/): 월 정산·세금계산서
- [자주 묻는 질문](${SITE.url}faq/)
- [회사 소개](${SITE.url}about/)
- [퀵서비스 기사모집](${SITE.url}recruit/): 인성퀵 기사모집 — 오토바이·다마스·라보·1톤 용달(노란 번호판 사업자) 기사 비대면 가입, 인성 프로그램(인성1) 배차, 카카오톡 서류 제출

## 지역별 퀵
${D.areaGroups(posts).filter(g => g.items.length).map(g => `- [${g.h}](${SITE.url}area/#${g.id}): ${g.items.map(i => `[${i.label}](${SITE.url}blog/${i.post.slug}/)`).join(', ')}`).join('\n')}

## 물류 가이드(블로그)
${posts.slice(0, 50).map(p => `- [${p.title}](${SITE.url}blog/${p.slug}/): ${p.description}`).join('\n')}

## 더 자세한 내용
- [llms-full.txt](${SITE.url}llms-full.txt): FAQ 전체와 차량 제원표
`;
write('llms.txt', llms);
const full = `${llms}
## 자주 묻는 질문 전체
${FAQ.map(f => `### ${f.q}\n${f.a}`).join('\n\n')}

## 차량 제원 (cm)
${SMALL_VEHICLES.map(v => `- ${v.name}: ${v.max}, ${v.size}. ${v.use}`).join('\n')}
${TRUCKS.map(t => `- ${t.ton}: 폭 ${t.w}, 길이 ${t.len[0] === t.len[1] ? t.len[0] : t.len.join('~')}, 지상고 ${t.deck}${t.cbm ? `, ${t.cbm}CBM` : ''}, 탑차 높이 ${t.top.join('~')}`).join('\n')}
`;
write('llms-full.txt', full);
if (!PREVIEW && SITE.indexNowKey) write(`${SITE.indexNowKey}.txt`, SITE.indexNowKey);
if (!PREVIEW && /xn--/.test(SITE.url) && opt('--cname') !== 'no') write('CNAME', new URL(SITE.url).hostname + '\n');

// ── 검증: 내부 링크·자원, JSON-LD ──
let broken = 0, ld = 0;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(OUT).filter(f => f.endsWith('.html') && !f.endsWith('404.html'))) {
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    let h = m[1];
    if (/^(https?:|\/\/|tel:|mailto:|sms:|#|data:)/.test(h)) continue;
    h = h.split('#')[0].split('?')[0];
    if (!h) continue;
    let t = path.resolve(path.dirname(f), h);
    if (h.endsWith('/') || h === '.' || h === './' || /\.\.$/.test(h)) t = path.join(t, 'index.html');
    if (!fs.existsSync(t)) { broken++; if (broken < 20) console.warn(`깨진 참조: ${path.relative(OUT, f)} → ${m[1]}`); }
  }
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { JSON.parse(m[1]); ld++; }
}
console.log(`빌드 완료 → ${path.relative(ROOT, OUT) || '.'}${PREVIEW ? ' (미리보기 noindex)' : ''} · 페이지 ${pages.length + 1} · 글 ${posts.length} · JSON-LD ${ld} · 깨진 참조 ${broken}`);
if (broken) process.exitCode = 1;
