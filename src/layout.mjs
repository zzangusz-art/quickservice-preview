// 공통 레이아웃: <head>, 헤더, 푸터, 모달·드로어·토스트 레이어
import { SITE, NAV, SERVICES, BUSINESS, PAYMENT, START_FARES } from './data.mjs';
import { esc, won, jsonld } from './lib.mjs';
import { sprite, ico } from './art.mjs';
import { analyticsHead, analyticsBodyTop } from './analytics.mjs';

export const logoImg = (u, cls = 'logo-img') => `<img class="${cls}" src="${u('assets/img/brand/logo.webp')}" alt="퀵서비스다 QUICKEY SERVICE" width="698" height="296">`;
export const logoWhite = u => `<img class="ft-logo" src="${u('assets/img/brand/logo-white.webp')}" alt="퀵서비스다 QUICKEY SERVICE" width="335" height="142" loading="lazy">`;

export function head(p, u) {
  const robots = p.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1';
  const og = SITE.url + (p.ogImage || 'assets/img/og-default.png');
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
${p.noCanonical ? '' : `<link rel="canonical" href="${p.url}">`}
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#1FA3E0">
<meta name="format-detection" content="telephone=no">
<meta property="og:type" content="${p.ogType || 'website'}">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(p.ogTitle || p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${p.url}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.ogTitle || p.title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${og}">
${p.published ? `<meta property="article:published_time" content="${p.published}">` : ''}
${SITE.naverVerification ? `<meta name="naver-site-verification" content="${SITE.naverVerification}">` : ''}
${SITE.googleVerification ? `<meta name="google-site-verification" content="${SITE.googleVerification}">` : ''}
${SITE.bingVerification ? `<meta name="msvalidate.01" content="${SITE.bingVerification}">` : ''}
<link rel="icon" href="${u('favicon.ico')}" sizes="any">
<link rel="apple-touch-icon" href="${u('assets/img/brand/apple-touch-icon.png')}">
<link rel="alternate" type="application/rss+xml" title="${SITE.name} 물류 가이드" href="${SITE.url}blog/feed.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400..900&display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400..900&display=swap" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400..900&display=swap"></noscript>
<link rel="stylesheet" href="${u('assets/css/style.css')}?v=${p.v}">
${jsonld(p.schema)}
${analyticsHead()}</head>`;
}

export function header(p, u) {
  const navItems = NAV.map(n => {
    const cur = p.section && n.href.startsWith(p.section) ? ' aria-current="page"' : '';
    if (!n.children) return `<li><a href="${u(n.href)}"${cur}>${n.label}</a></li>`;
    return `<li class="has-sub"><button class="nav-sub-btn" type="button" aria-expanded="false" aria-haspopup="true"${p.section === 'services' ? ' data-current' : ''}>${n.label}${ico('down', 'ico-s')}</button>
<div class="nav-sub" role="menu">${n.children.map(c => `<a role="menuitem" href="${u(c.href)}"><strong>${c.label}</strong><span>${c.sub}</span></a>`).join('')}</div></li>`;
  }).join('');
  return `<body class="${p.bodyClass || ''}">
${analyticsBodyTop()}
${sprite()}
<a class="skip" href="#main">본문 바로가기</a>
<header class="hd" id="hd">
  <div class="hd-in wrap">
    <a class="logo" href="${u('')}" aria-label="${SITE.name} 홈">${logoImg(u)}</a>
    <nav class="gnb" aria-label="주 메뉴"><ul>${navItems}</ul></nav>
    <div class="hd-cta">
      <a class="btn btn-ghost btn-sm hd-order" href="${SITE.order}" target="_blank" rel="noopener">${ico('online')}온라인 접수</a>
      <a class="btn btn-signal btn-sm hd-tel" href="tel:${SITE.tel}" data-track="tel" aria-label="전화 ${SITE.phone}">${ico('phone')}<span>${SITE.phone}</span></a>
      <button class="hd-menu" type="button" aria-label="메뉴 열기" aria-controls="drawerMenu" data-open="drawerMenu">${ico('menu')}</button>
    </div>
  </div>
</header>`;
}

export function footer(p, u) {
  return `<footer class="ft">
  <div class="wrap">
    <div class="ft-top">
      <div class="ft-brand">
        <a class="logo" href="${u('')}" aria-label="${SITE.name} 홈">${logoWhite(u)}</a>
        <p>${SITE.slogan}. 서울·인천·경기 퀵서비스와 전국 화물운송을 24시간 접수합니다.</p>
        <a class="ft-tel" href="tel:${SITE.tel}">${SITE.phone}</a>
      </div>
      <nav class="ft-nav" aria-label="하단 메뉴">
        <div><h2>서비스</h2>${SERVICES.map(s => `<a href="${u(s.slug)}">${s.name}</a>`).join('')}</div>
        <div><h2>안내</h2><a href="${u('area/')}">서비스 지역</a><a href="${u('pricing/')}">요금 안내</a><a href="${u('vehicles/')}">차량 제원</a><a href="${u('business/')}">기업 월 정산</a><a href="${u('faq/')}">자주 묻는 질문</a></div>
        <div><h2>지역별 퀵</h2><a href="${u('area/#seoul')}">서울퀵</a><a href="${u('area/#incheon')}">인천퀵</a><a href="${u('area/#gyeonggi')}">경기퀵</a><a href="${u('area/#nationwide')}">지방퀵·전국퀵</a><a href="${u('services/damas-labo/')}">다마스퀵</a></div>
        <div><h2>퀵서비스다</h2><a href="${u('about/')}">회사 소개</a><a href="${u('recruit/')}">퀵서비스 기사모집</a><a href="${u('blog/')}">물류 가이드</a><a href="${SITE.order}" target="_blank" rel="noopener">온라인 접수</a><a href="${SITE.kakaoChat}" target="_blank" rel="noopener">카카오톡 상담</a><a href="${SITE.naverBlog}" target="_blank" rel="noopener">네이버 블로그</a></div>
      </nav>
    </div>
    <div class="ft-info">
      <p><span>상호 ${SITE.name}</span><span>사업자등록번호 ${SITE.bizNo}</span><span>${SITE.freightLicense}</span><span>${SITE.mailOrder}</span></p>
      <p><span>주소 ${SITE.address.full}</span><span>전화 ${SITE.phone}</span><span>팩스 ${SITE.fax}</span><span>이메일 ${SITE.email}</span></p>
      <p class="ft-legal"><a href="${u('privacy/')}"><strong>개인정보처리방침</strong></a><a href="${u('terms/')}">이용약관(이륜차 퀵서비스)</a><span>© 2021 ${SITE.name}. All rights reserved.</span></p>
    </div>
  </div>
</footer>`;
}

// 모든 페이지 공통 레이어
export function layers(p, u) {
  const nav = NAV.map(n => n.children
    ? `<div class="dm-group"><button class="acc-btn dm-acc" type="button" aria-expanded="false" aria-controls="dm-sub">${n.label}${ico('down', 'acc-ico')}</button><div class="acc-panel" id="dm-sub" hidden><div>${n.children.map(c => `<a href="${u(c.href)}">${c.label}<small>${c.sub}</small></a>`).join('')}</div></div></div>`
    : `<a class="dm-link" href="${u(n.href)}">${n.label}${ico('arrow', 'ico-s')}</a>`).join('');
  // 메뉴·요금 문의·월 정산·안내 레이어는 <template>에 넣는다: 원본 HTML 본문에 같은 문구가 모든 쪽마다 반복되지 않게.
  // 처음 열 때 app.js(ensureLayers)가 붙인다. 알림(toasts)·하단 바·맨 위로 버튼은 그대로 둔다.
  return `
<template id="tplLayers">
<div class="drawer drawer-right" id="drawerMenu" role="dialog" aria-modal="true" aria-label="전체 메뉴" hidden>
  <div class="drawer-scrim" data-close></div>
  <div class="drawer-panel">
    <div class="drawer-hd"><a class="logo" href="${u('')}" aria-label="${SITE.name} 홈">${logoImg(u)}</a><button class="icon-btn" type="button" data-close aria-label="메뉴 닫기">${ico('x')}</button></div>
    <nav class="dm-nav" aria-label="모바일 메뉴">${nav}</nav>
    <div class="dm-cta">
      <a class="btn btn-signal btn-block" href="tel:${SITE.tel}">${ico('phone')}${SITE.phone} 전화 접수</a>
      <a class="btn btn-line btn-block" href="${SITE.kakaoChat}" target="_blank" rel="noopener">${ico('chat')}카카오톡 상담</a>
      <a class="btn btn-line btn-block" href="${SITE.order}" target="_blank" rel="noopener">${ico('online')}온라인 접수</a>
    </div>
    <p class="dm-meta">${SITE.hours} · ${SITE.vat}</p>
  </div>
</div>

<div class="modal" id="modalQuote" role="dialog" aria-modal="true" aria-labelledby="mqTitle" hidden>
  <div class="modal-scrim" data-close></div>
  <div class="modal-box">
    <div class="modal-hd"><h2 id="mqTitle">요금 문의</h2><button class="icon-btn" type="button" data-close aria-label="닫기">${ico('x')}</button></div>
    <form class="mq-form" id="quoteForm" novalidate>
      <p class="mq-lead">출발·도착 동과 물건을 남기시면 상담원이 거리와 차량을 확인해 <b>전화로 확정 요금</b>을 안내합니다. 24시간 접수, ${SITE.vat}.</p>
      <div class="f-row f-2">
        <label class="f"><span>출발지 <em>동 이름</em></span><input name="from" required placeholder="예: 장안동" autocomplete="off"></label>
        <label class="f"><span>도착지 <em>동 이름</em></span><input name="to" required placeholder="예: 가산동" autocomplete="off"></label>
      </div>
      <fieldset class="f seg-f"><legend>보낼 물건</legend>
        <div class="seg" role="radiogroup">
          <label><input type="radio" name="item" value="서류·소형 물품" checked><span>서류·소형</span></label>
          <label><input type="radio" name="item" value="상자·소형 가전"><span>상자·가전</span></label>
          <label><input type="radio" name="item" value="큰 짐·가구"><span>큰 짐·가구</span></label>
          <label><input type="radio" name="item" value="화물(파레트·자재)"><span>화물</span></label>
        </div>
      </fieldset>
      <div class="f-row f-2">
        <label class="f"><span>대략 무게</span><select name="weight"><option>25kg 이하</option><option>25~350kg</option><option>350~450kg</option><option>450kg~1톤</option><option>1톤 이상</option><option>모름</option></select></label>
        <label class="f"><span>언제 보내나요</span><select name="when"><option>지금 바로(급송)</option><option>오늘 중 여유 있게</option><option>예약(날짜 지정)</option></select></label>
      </div>
      <label class="f"><span>크기·메모 <em>선택</em></span><textarea name="memo" rows="2" placeholder="예: 60×40×40cm 상자 2개, 엘리베이터 있음"></textarea></label>
      <label class="chk"><input type="checkbox" name="round"><span>왕복으로 다녀와야 해요</span></label>
      <div class="f-row f-2">
        <label class="f"><span>연락처 <em>필수</em></span><input name="phone" type="tel" inputmode="tel" required placeholder="010-1234-5678" autocomplete="tel"></label>
        <label class="f"><span>이름 <em>선택</em></span><input name="name" placeholder="예: 김민수" autocomplete="name"></label>
      </div>
      <label class="hp" aria-hidden="true">홈페이지<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="chk agree"><input type="checkbox" name="agree" required><span><b>[필수]</b> 개인정보 수집·이용 동의 — 연락처·이름·출발/도착 동·물건 정보을 요금 안내와 배차 상담에만 쓰고 접수일로부터 1년 뒤 지웁니다. 동의하지 않으면 전화(${SITE.phone})로 문의해 주세요. <a href="${u('privacy/')}#p10" target="_blank" rel="noopener">자세히</a></span></label>
      <p class="lead-msg" role="alert" hidden></p>
      <button class="btn btn-signal btn-block" type="submit">문의 접수하기${ico('arrow')}</button>
      <p class="mq-alt">바로 통화하려면 <a href="tel:${SITE.tel}">${SITE.phone}</a> · 연락처 없이 <button class="btn-link" type="button" data-kakao-quote>카카오톡으로 보내기</button></p>
    </form>
    <div class="mq-done" id="quoteDone" hidden>
      <p class="mq-ok" id="quoteOk" aria-live="polite"></p>
      <div class="mq-preview" id="quotePreview"></div>
      <p class="mq-hint">${ico('info', 'ico-s')}상담원이 거리와 차량을 확인해 확정 요금을 안내합니다. 급한 배송은 전화가 가장 빠릅니다. ${SITE.vat}.</p>
      <div class="mq-actions">
        <a class="btn btn-signal" href="tel:${SITE.tel}">${ico('phone')}전화로 문의</a>
        <button class="btn btn-dark" type="button" data-copy-quote>${ico('chat')}카카오톡으로도 보내기</button>
        <button class="btn btn-text" type="button" data-quote-back>다시 쓰기</button>
      </div>
    </div>
  </div>
</div>

<div class="drawer drawer-right drawer-wide" id="drawerBiz" role="dialog" aria-modal="true" aria-labelledby="dbTitle" hidden>
  <div class="drawer-scrim" data-close></div>
  <div class="drawer-panel">
    <div class="drawer-hd"><h2 id="dbTitle">기업 월 정산 안내</h2><button class="icon-btn" type="button" data-close aria-label="닫기">${ico('x')}</button></div>
    <div class="drawer-body prose">
      <h3>대상</h3><ul>${BUSINESS.who.map(x => `<li>${x}</li>`).join('')}</ul>
      <h3>제공 서비스</h3><ul>${BUSINESS.services.map(x => `<li>${x}</li>`).join('')}</ul>
      <h3>신용 거래 혜택</h3><ul>${BUSINESS.benefits.map(x => `<li>${x}</li>`).join('')}</ul>
      <h3>계약 방법</h3><p>${BUSINESS.contract}</p>
      <h3>결제 계좌</h3>
      <div class="acct"><span>${SITE.bank.name}</span><strong>${SITE.bank.no}</strong><span>예금주 ${SITE.bank.holder}</span><button class="btn btn-line btn-sm" type="button" data-copy="${SITE.bank.no}" data-copy-msg="계좌번호를 복사했습니다">${ico('copy')}복사</button></div>
      <p class="muted">${PAYMENT.invoice}</p>
      <h3 id="bizApply">월 정산 상담 신청</h3>
      <form class="lead-form" id="bizForm" data-lead="biz" novalidate>
        <label class="f"><span>회사명 <em>필수</em></span><input name="company" required autocomplete="organization" placeholder="예: ○○상사"></label>
        <div class="f-row f-2">
          <label class="f"><span>연락처 <em>필수</em></span><input name="phone" type="tel" inputmode="tel" required placeholder="010-1234-5678" autocomplete="tel"></label>
          <label class="f"><span>담당자 <em>선택</em></span><input name="name" autocomplete="name"></label>
        </div>
        <label class="f"><span>한 달 예상 이용 금액</span><select name="volume"><option>50만 원 미만</option><option>50만~100만 원</option><option>100만~300만 원</option><option>300만 원 이상</option><option>아직 모름</option></select></label>
        <label class="f"><span>문의 내용 <em>선택</em></span><textarea name="memo" rows="2" placeholder="예: 주 3회 서울↔판교 서류, 세금계산서 월 1회"></textarea></label>
        <label class="hp" aria-hidden="true">홈페이지<input name="website" tabindex="-1" autocomplete="off"></label>
        <label class="chk agree"><input type="checkbox" name="agree" required><span><b>[필수]</b> 개인정보 수집·이용 동의 — 연락처·이름·회사명·문의 내용을 요금 안내와 배차 상담에만 쓰고 접수일로부터 1년 뒤 지웁니다. 동의하지 않으면 전화(${SITE.phone})로 문의해 주세요. <a href="${u('privacy/')}#p10" target="_blank" rel="noopener">자세히</a></span></label>
        <p class="lead-msg" role="alert" hidden></p>
        <button class="btn btn-signal btn-block" type="submit">상담 신청하기${ico('arrow')}</button>
      </form>
    </div>
    <div class="drawer-ft"><a class="btn btn-line btn-block" href="tel:${SITE.tel}">${ico('phone')}바로 전화 ${SITE.phone}</a></div>
  </div>
</div>

<div class="modal" id="modalInfo" role="dialog" aria-modal="true" aria-labelledby="miTitle" hidden>
  <div class="modal-scrim" data-close></div>
  <div class="modal-box">
    <div class="modal-hd"><h2 id="miTitle"></h2><button class="icon-btn" type="button" data-close aria-label="닫기">${ico('x')}</button></div>
    <div class="modal-body" id="miBody"></div>
  </div>
</div>
</template>

<div class="toasts" id="toasts" role="status" aria-live="polite"></div>

<nav class="mbar" aria-label="빠른 접수">
  <a href="tel:${SITE.tel}" class="mbar-tel">${ico('phone')}<span>전화 접수</span></a>
  <a href="${SITE.kakaoChat}" target="_blank" rel="noopener">${ico('chat')}<span>카카오톡</span></a>
  <button type="button" data-open="modalQuote">${ico('receipt')}<span>요금 문의</span></button>
  <a href="${SITE.order}" target="_blank" rel="noopener">${ico('online')}<span>온라인 접수</span></a>
</nav>
<button class="totop" type="button" aria-label="맨 위로">${ico('top')}</button>`;
}

export function page(p, u, body) {
  return `${head(p, u)}
${header(p, u)}
<main id="main">
${body}
</main>
${footer(p, u)}
${layers(p, u)}
<script src="${u('assets/js/app.js')}?v=${p.v}" defer></script>
${p.extraScripts || ''}
</body>
</html>
`;
}

// 하위 페이지 머리
// cta: 기본(전화·요금 문의) 대신 넣을 버튼 HTML — 기사모집처럼 고객 문의가 아닌 페이지용
export function subHero(p, u, { eyebrow, h1, lead, crumbs, aside = '', cta = '' }) {
  return `<section class="sub-hero">
  <div class="wrap sub-hero-in">
    <nav class="crumbs" aria-label="현재 위치"><ol>${crumbs.map((c, i) => i < crumbs.length - 1 ? `<li><a href="${u(c.href)}">${c.name}</a></li>` : `<li aria-current="page">${c.name}</li>`).join('')}</ol></nav>
    <div class="sub-hero-grid">
      <div>
        ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
        <h1>${h1}</h1>
        <p class="lead">${lead}</p>
        <div class="sub-hero-cta">${cta || `
          <a class="btn btn-signal" href="tel:${SITE.tel}">${ico('phone')}${SITE.phone}</a>
          <button class="btn btn-line" type="button" data-open="modalQuote">${ico('receipt')}요금 문의</button>`}
        </div>
      </div>
      ${aside}
    </div>
  </div>
</section>`;
}

// 문의 띠
export function ctaBand(u, title = '출발지, 도착지, 물건 크기. 세 가지면 요금이 나옵니다.') {
  return `<section class="cta-band">
  <div class="wrap cta-band-in">
    <div><p class="eyebrow eyebrow-light">24시간 · 365일 접수</p><h2>${title}</h2><p>${SITE.vat}. 확정 요금은 접수할 때 먼저 안내해 드립니다.</p></div>
    <div class="cta-band-act">
      <a class="btn btn-signal btn-lg" href="tel:${SITE.tel}">${ico('phone')}${SITE.phone}</a>
      <div class="cta-band-sub"><a class="btn btn-ghost-light" href="${SITE.kakaoChat}" target="_blank" rel="noopener">${ico('chat')}카카오톡</a><a class="btn btn-ghost-light" href="${SITE.order}" target="_blank" rel="noopener">${ico('online')}온라인 접수</a></div>
    </div>
  </div>
</section>`;
}

// 블로그 FAQ 답변은 마크다운으로 씀 — 전화 링크만 살리고 나머지 링크는 글자만 남긴다
const faqAnswer = a => esc(a).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, h) => h.startsWith('tel:') ? `<a href="${h}">${t}</a>` : t);

// cta: 답 아래에 「전화로 물어보기 · 요금 문의 남기기」 한 줄(FAQ 전체 페이지 — 답을 읽은 그 자리에서 바로 문의)
const accCta = `<p class="acc-cta"><a href="tel:${SITE.tel}">${ico('phone', 'ico-s')}전화로 바로 물어보기 ${SITE.phone}</a><a href="${SITE.kakaoChat}" target="_blank" rel="noopener">${ico('chat', 'ico-s')}카카오톡으로 물어보기</a><button class="btn-link" type="button" data-open="modalQuote">${ico('receipt', 'ico-s')}요금 문의 남기기</button></p>`;
// anchor: 질문마다 #q-<id> 주소를 준다(FAQ 전체 페이지). 그 주소로 들어오면 app.js가 답을 펼친다
export function faqList(faqs, { id = 'faq', withCats = false, cats = [], cta = false, anchor = false } = {}) {
  const chips = withCats ? `<div class="chips" role="toolbar" aria-label="질문 분류">${cats.map((c, i) => `<button type="button" class="chip${i ? '' : ' on'}" data-faq-cat="${c.id}" aria-pressed="${i ? 'false' : 'true'}">${c.name}</button>`).join('')}</div>` : '';
  return `${chips}<div class="acc faq-list" id="${id}">${faqs.map((f, i) => `
  <div class="acc-item" data-cat="${f.cat}"${anchor ? ` id="q-${f.id}"` : ''}>
    <h3 class="acc-h"><button class="acc-btn" type="button" aria-expanded="false" aria-controls="${id}-${i}" id="${id}-b${i}"><span class="acc-q">Q</span><span class="acc-t">${esc(f.q)}</span>${ico('plus', 'acc-ico')}</button></h3>
    <div class="acc-panel" id="${id}-${i}" role="region" aria-labelledby="${id}-b${i}" hidden><div class="acc-body"><p>${faqAnswer(f.a)}</p>${cta ? accCta : ''}</div></div>
  </div>`).join('')}
</div>`;
}

export const fareChip = id => { const f = START_FARES.find(x => x.id === id); return f ? `${won(f.from)}~` : ''; };
