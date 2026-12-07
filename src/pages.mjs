// 하위 페이지 본문
import { AREAS, AREA_CITIES, AREA_FAQ, areaKw, CITIES, SMALL_BED, SMALL_BED_SRC, PALLET, palletCount } from './data.mjs';
import { SITE, SERVICES, START_FARES, FARE_RULES, SAVE_TIPS, MARKET, CHECKLIST, FAQ, FAQ_CATS, SMALL_VEHICLES, TRUCKS, TRUCK_LIMITS, BODY_TYPES, CARGO_TYPES, INTERCITY, INTERCITY_NOTE, MOTO_TIME, MOTO_SIZE, BUSINESS, PAYMENT, COMPANY_INTRO, ASOF, ASOF_LABEL, avg } from './data.mjs';
import { esc, won, kdate, photo, stackTable, infoFigure } from './lib.mjs';
import { ico, koreaMap } from './art.mjs';
import { logoImg } from './layout.mjs';
import { subHero, ctaBand, faqList } from './layout.mjs';
import { postCard, catIcon } from './home.mjs';
import { cityTable } from './guide.mjs';

const faqFor = id => FAQ.filter(f => f.pages.includes(id));
const crumbsSvc = s => [{ name: '홈', href: '' }, { name: '서비스', href: SERVICES[0].slug }, { name: s.name, href: s.slug }];

function related(u, posts, tags) {
  const list = posts.filter(p => p.tags.some(t => tags.some(k => t.includes(k) || k.includes(t)))).slice(0, 3);
  const use = list.length ? list : posts.slice(0, 3);
  if (!use.length) return '';
  return `<section class="sec sec-soft"><div class="wrap"><div class="sec-hd sec-hd-row"><div><p class="eyebrow">물류 가이드</p><h2>함께 읽으면 좋은 글</h2></div><a class="link-arrow" href="${u('blog/')}">전체 글${ico('arrow', 'ico-s')}</a></div><div class="post-grid">${use.map(p => postCard(p, u)).join('')}</div></div></section>`;
}
function otherServices(u, cur) {
  return `<section class="sec"><div class="wrap"><div class="sec-hd"><p class="eyebrow">다른 서비스</p><h2>물건에 따라 이런 방법도 있습니다</h2></div>
  <div class="svc-grid svc-grid-3">${SERVICES.filter(s => s.id !== cur).map(s => `<a class="svc svc-link" href="${u(s.slug)}"><div class="svc-ico">${ico({ motorcycle: 'moto', 'damas-labo': 'van', truck: 'truck', intercity: 'rail' }[s.id])}</div><h3>${s.name}</h3><p>${s.card}</p><p class="svc-price"><span>시작 요금</span><strong>${won(s.from)}~</strong></p></a>`).join('')}</div></div></section>`;
}
const faqBlock = (id, title = '자주 묻는 질문') => `<section class="sec" id="faq"><div class="wrap faq-grid"><div class="sec-hd sec-hd-left"><p class="eyebrow">FAQ</p><h2>${title}</h2><p class="sec-lead">24시간 ${SITE.phone}로 물어보셔도 됩니다.</p></div><div>${faqList(faqFor(id), { id: 'faq-' + id })}</div></div></section>`;
const plate = (u, file, alt, cls = 'spec-photo', priority = false) => `<div class="${cls} photo-plate">${photo(u, file, alt, { priority })}</div>`;
const specCard = (art, rows) => `<aside class="spec-card">${art}<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></aside>`;
// 다마스·라보 적재함 치수표(차량 제원·다마스 페이지 공용)
const bedTable = () => `<div class="tbl-scroll"><table class="tbl tbl-city"><thead><tr><th scope="col">차종</th><th scope="col">적재함 길이</th><th scope="col">적재함 폭</th><th scope="col">적재함 높이</th></tr></thead><tbody>${SMALL_BED.map(b => `<tr><th scope="row">${b.name}</th><td>${b.len}cm</td><td>${b.w}cm</td><td>${b.h ? b.h + 'cm' : '지붕 없음'}</td></tr>`).join('')}</tbody></table></div>
        <p class="note">출처: <a href="${SMALL_BED[0].url}" target="_blank" rel="noopener">${SMALL_BED_SRC.name}(뉴 다마스)</a>, <a href="${SMALL_BED[1].url}" target="_blank" rel="noopener">뉴 라보</a>, 2021년형 기준, ${kdate(SMALL_BED_SRC.checked)} 확인. 바퀴 자리와 문 크기 때문에 실제로 싣기 좋은 크기는 이보다 작습니다.</p>`;
const fareRuleList = () => `<ul class="ticks">${FARE_RULES.surchargeWhen.map(s => `<li><strong>${s.k}</strong><span>${s.v}</span></li>`).join('')}</ul>`;

// ── 오토바이 퀵 ─────────────────────────────────────
export function motorcycle(u, posts) {
  const s = SERVICES.find(x => x.id === 'motorcycle');
  return [
    subHero({}, u, { eyebrow: '오토바이 퀵서비스', h1: '오토바이 퀵서비스, 서류부터 25kg 소형 물품까지', lead: s.lead, crumbs: crumbsSvc(s),
      aside: specCard(plate(u, 'rider.webp', '배송 상자를 싣고 달리는 오토바이', 'spec-photo', true), [['시작 요금', '8,000원~'], ['최대 무게', '25kg'], ['크기', '세 변 합 150cm 이내'], ['픽업', '보통 5~20분']]) }),
    `<section class="sec"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="size">오토바이로 보낼 수 있는 물건은 어디까지인가요?</h2>
        <p><strong>가로·세로·높이를 더해 150cm 이내, 무게 25kg 이하</strong>라면 오토바이로 보낼 수 있습니다. 원통형 물건은 지름 30cm, 길이 150cm까지 됩니다. 오토바이에 실을 수 있는 물건이면 종류는 가리지 않습니다.</p>
        <table class="tbl"><thead><tr><th scope="col">구분</th><th scope="col">크기 기준</th><th scope="col">최대 무게</th></tr></thead><tbody>${MOTO_SIZE.map(m => `<tr><th scope="row">${m.k}</th><td>${m.v}</td><td>${m.w}kg</td></tr>`).join('')}</tbody></table>
        <p class="note">${FARE_RULES.overload}</p>
        <h2 id="time">오토바이 퀵 시간은 얼마나 걸리나요?</h2>
        <p>배차가 되면 기사가 <strong>보통 5~20분 안에</strong> 물건을 받으러 갑니다. 받은 뒤 도착까지는 거리에 따라 다릅니다.</p>
        <ol class="timeline">${MOTO_TIME.map(t => `<li><span>${t.k}</span><strong>${t.v}</strong></li>`).join('')}</ol>
        <h2 id="fare">오토바이 퀵 요금표</h2>
        <p>오토바이 퀵은 <strong>8,000원부터</strong>입니다(${SITE.vat}). 기본요금은 거리별로 정해지고, 중간 상자 1개·20kg을 기준으로 합니다. 출발 동과 도착 동을 알려 주시면 접수할 때 확정 요금을 먼저 안내합니다.</p>
        <table class="tbl"><tbody>
          <tr><th scope="row">기본요금</th><td>거리별 적용 요금(중간 상자 1개 / 20kg 기준)</td></tr>
          <tr><th scope="row">과적 요금</th><td>라면 상자(세 변 합 1m)보다 크면 5,000원 추가</td></tr>
          <tr><th scope="row">왕복 요금</th><td>적용 요금의 90%(백 원 단위 반올림)</td></tr>
          <tr><th scope="row">할증 요금</th><td>영업 외 시간(평일 18시·주말 16시 이후), 기상 악화, 대기 20분 이상</td></tr>
          <tr><th scope="row">취소 요금</th><td>기사가 건물에 도착한 뒤 취소하면 3,000원</td></tr>
        </tbody></table>
        <h2 id="use">이럴 때 많이 보냅니다</h2>
        <ul class="ticks ticks-2">
          <li><strong>계약서·서류</strong><span>당일 날인이 필요한 계약서, 입찰 서류</span></li>
          <li><strong>도장·카드·열쇠</strong><span>사람이 직접 가기 어려울 때</span></li>
          <li><strong>샘플·시제품</strong><span>거래처 미팅 전에 먼저 보낼 때</span></li>
          <li><strong>소형 부품</strong><span>생산 라인이 멈추기 전에 급히</span></li>
          <li><strong>꽃다발·케이크</strong><span>시간을 맞춰야 하는 선물</span></li>
          <li><strong>노트북·태블릿</strong><span>두고 온 업무용 기기</span></li>
        </ul>
        <h2 id="item">서류 퀵·꽃배달 퀵·케이크 퀵 보낼 때</h2>
        <h3>서류·계약서</h3>
        <p>봉투 입구를 붙이고 겉면에 받는 분 이름과 연락처를 적어 주세요. 본인에게 직접 전해야 하는 서류라면 접수할 때 말씀해 주시고, 도장을 받아 다시 가져와야 하면 처음부터 왕복으로 접수하시는 편이 낫습니다. 입찰처럼 마감이 있는 서류는 위 시간에 딱 맞추지 말고 여유를 두고 보내세요.</p>
        <h3>꽃다발·케이크</h3>
        <p>출발지를 꽃집이나 가게로 접수하시면 기사가 거기서 받아 전합니다. 케이크는 뚜껑과 옆면이 벌어지지 않게 테이프로 고정해 주시고, 받아야 하는 시각을 함께 알려 주세요. 상자가 라면 상자(세 변 합 약 1m)보다 크면 과적 요금 5,000원이 더해지고, 여러 단으로 쌓은 높은 케이크는 <a href="${u('services/damas-labo/')}">다마스</a>가 맞습니다.</p>
        <h3>샘플·부품·노트북</h3>
        <p>상자 안에서 움직이지 않게 빈틈을 채워 주세요. 가액이 50만 원을 넘는 물건은 접수할 때 금액을 알려 주시는 것이 좋습니다. 배송장에 적은 가액이 손해배상 기준이 되고, 적지 않으면 50만 원 한도가 적용됩니다.</p>
        <h2 id="how">오토바이 퀵 부르는 법</h2>
        <p>24시간 대표전화 <a href="tel:${SITE.tel}">${SITE.phone}</a>로 전화하시거나, 카카오톡 채널에서 ‘퀵서비스다’를 검색해 상담하시면 됩니다. 온라인 접수 페이지에서 직접 주문을 넣을 수도 있습니다. 두 곳 이상 보낼 때는 경유와 각각 편도 중에서 고르시면 됩니다.</p>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#size">보낼 수 있는 크기</a><a href="#time">걸리는 시간</a><a href="#fare">요금표</a><a href="#use">이용 사례</a><a href="#item">서류·꽃·케이크</a><a href="#how">부르는 법</a><a href="#faq">자주 묻는 질문</a></nav>
    </div></section>`,
    faqBlock('motorcycle'), otherServices(u, s.id), related(u, posts, s.keywords.concat(['오토바이', '서류'])), ctaBand(u),
  ].join('\n');
}

// ── 다마스·라보 ─────────────────────────────────────
export function damasLabo(u, posts) {
  const s = SERVICES.find(x => x.id === 'damas-labo');
  const [, d, l] = SMALL_VEHICLES;
  return [
    subHero({}, u, { eyebrow: '다마스·라보 퀵', h1: '다마스 퀵·라보 퀵, 오토바이에 안 실리는 짐부터', lead: s.lead, crumbs: crumbsSvc(s),
      aside: specCard(`<div class="spec-photo-pair"><div class="photo-plate">${photo(u, 'opt-damas.webp', '다마스', { priority: true })}</div><div class="photo-plate">${photo(u, 'opt-labo-v2.webp', '라보', { priority: true })}</div></div>`, [['다마스', '350kg 미만 · 20,000원~'], ['라보', '450kg 미만'], ['접수', '24시간'], ['취소(도착 후)', '5,000원']]) }),
    `<section class="sec"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="diff">다마스와 라보, 무엇이 다른가요?</h2>
        <div class="prose-photos"><figure><div class="photo-plate">${photo(u, 'opt-damas.webp', '다마스 소형 밴')}</div><figcaption>다마스 — 지붕 있는 밴</figcaption></figure><figure><div class="photo-plate">${photo(u, 'opt-labo-v2.webp', '라보 소형 트럭')}</div><figcaption>라보 — 적재함이 열린 소형 트럭</figcaption></figure></div>
        <p><strong>다마스는 지붕이 있는 밴, 라보는 적재함이 열린 소형 트럭입니다.</strong> 젖으면 안 되는 물건이나 가전은 다마스, 길거나 무거운 자재는 라보가 맞습니다.</p>
        <table class="tbl tbl-compare"><thead><tr><th scope="col"></th><th scope="col">다마스</th><th scope="col">라보</th></tr></thead><tbody>
          <tr><th scope="row">형태</th><td>지붕 있는 소형 밴</td><td>적재함이 열린 소형 트럭</td></tr>
          <tr><th scope="row">최대 적재</th><td>${d.max} · ${d.size}</td><td>${l.max} · ${l.size}</td></tr>
          <tr><th scope="row">맞는 물건</th><td>${d.use}</td><td>${l.use}</td></tr>
          <tr><th scope="row">기본요금</th><td>오토바이 기본요금 + 10,000원<br><strong>20,000원부터</strong></td><td>오토바이 기본요금 + 15,000원</td></tr>
          <tr><th scope="row">취소(기사 도착 후)</th><td>5,000원</td><td>5,000원</td></tr>
        </tbody></table>
        <h2 id="choose">어떤 차를 부를지 고르는 순서</h2>
        <ol class="steps-num">
          <li><strong>오토바이로 되는지 먼저 봅니다.</strong> 세 변 합 150cm, 25kg 이하면 오토바이가 가장 저렴합니다.</li>
          <li><strong>350kg 미만, 상자 20개 안팎이면 다마스.</strong> 비·눈을 피해야 하거나 고가 장비라면 지붕 있는 다마스가 안전합니다.</li>
          <li><strong>450kg 미만이거나 길이가 긴 물건은 라보.</strong> 건축 자재, 장롱, 진열장, 화환처럼 높이나 길이가 있는 물건입니다.</li>
          <li><strong>그 이상은 1톤 화물차.</strong> 적재함 길이 270~285cm, 폭 160cm입니다. <a href="${u('services/truck/')}">화물운송 안내</a>를 보세요.</li>
        </ol>
        <h2 id="size">다마스·라보 적재함 크기와 적재량</h2>
        <p>다마스 적재함은 <strong>길이 ${SMALL_BED[0].len}cm, 폭 ${SMALL_BED[0].w}cm, 높이 ${SMALL_BED[0].h}cm</strong>이고, 라보 적재함은 폭 ${SMALL_BED[1].w}cm에 길이가 일반형 ${SMALL_BED[1].len}cm, 롱카고 ${SMALL_BED[2].len}cm입니다.</p>
        ${bedTable()}
        <p>퀵서비스다는 <strong>다마스 ${d.max}(${d.size}), 라보 ${l.max}</strong>까지 접수합니다. 제원표에 적힌 최대적재량은 다마스 ${SMALL_BED[0].spec}kg, 라보 ${SMALL_BED[1].spec}kg이지만, 접수 기준은 그보다 낮게 잡고 있습니다. 짐이 이 기준에 가깝다면 상자 개수와 가장 긴 물건의 길이를 알려 주세요. 1톤이 나은지 함께 봐 드립니다.</p>
        <h2 id="fare">다마스 퀵 가격과 라보 퀵 가격</h2>
        <p>다마스는 <strong>20,000원부터</strong>입니다(${SITE.vat}). 다마스·라보 기본요금은 오토바이 기본요금에 각각 10,000원, 15,000원이 더해지는 구조이고, 거리가 늘면 함께 오릅니다.</p>
        ${fareRuleList()}
        <p>왕복은 적용 요금의 90%를 기준으로 계산합니다. 기사가 건물에 도착한 뒤 취소하면 5,000원이 추가됩니다. 엘리베이터가 없는 건물에서 계단으로 옮기거나 기사가 짐을 함께 나르면 작업량에 따라 추가 운임이 붙을 수 있으니 접수할 때 알려 주세요.</p>
        <h2 id="vs-1ton">다마스 용달이면 될까, 1톤이 나을까</h2>
        ${stackTable(['기준', '다마스', '라보', '1톤 용달'], [
          ['시작 요금', '20,000원~', '오토바이 기본 + 15,000원', '40,000원~'],
          ['적재함 길이', `${SMALL_BED[0].len}cm`, `${SMALL_BED[1].len}·${SMALL_BED[2].len}cm`, `${TRUCKS[0].len.join('~')}cm`],
          ['적재함 폭', `${SMALL_BED[0].w}cm`, `${SMALL_BED[1].w}cm`, `${TRUCKS[0].w}cm`],
          ['무게 기준', d.max, l.max, '1톤 이하'],
          ['비 오는 날', '지붕이 있어 젖지 않음', '지붕이 없어 젖을 수 있음', '탑차로 접수하면 젖지 않음'],
        ])}
        <h2 id="area">어디까지 가나요?</h2>
        <p>서울·인천·경기 전 지역은 물론, 일부 도서 지역을 빼면 전국으로 갑니다. 장거리로 고가 장비를 옮길 때도 다마스를 많이 씁니다.</p>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#diff">다마스와 라보 차이</a><a href="#choose">차량 고르는 순서</a><a href="#size">적재함 크기</a><a href="#fare">가격</a><a href="#vs-1ton">1톤과 비교</a><a href="#area">운행 지역</a><a href="#faq">자주 묻는 질문</a></nav>
    </div></section>`,
    faqBlock('damas-labo'), otherServices(u, s.id), related(u, posts, s.keywords.concat(['다마스', '라보'])), ctaBand(u),
  ].join('\n');
}

// ── 화물운송 ────────────────────────────────────────
export function truck(u, posts) {
  const s = SERVICES.find(x => x.id === 'truck');
  return [
    subHero({}, u, { eyebrow: '화물운송 1톤~25톤', h1: '1톤 용달부터 25톤, 특수 화물까지 한 번에 배차', lead: s.lead, crumbs: crumbsSvc(s),
      aside: specCard(plate(u, 'small-truck.webp', '퀵서비스다 로고가 들어간 화물 탑차', 'spec-photo', true), [['1톤 용달', '40,000원~'], ['차종', '1톤~25톤, 츄레라'], ['적재함', '카고·윙바디·탑차·냉동'], ['지역', '전국·제주']]) }),
    `<section class="sec"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="kinds">어떤 화물을 운송하나요?</h2>
        <p><strong>1톤부터 25톤까지 전 차종을 배차합니다.</strong> 츄레라나 노브이처럼 특수 차량이 필요한 화물, 허가를 받은 차량만 실을 수 있는 특수 화물도 운송합니다.</p>
        <div class="acc acc-line" id="cargoAcc">${CARGO_TYPES.map((c, i) => `<div class="acc-item"><h3 class="acc-h"><button class="acc-btn" type="button" aria-expanded="${i ? 'false' : 'true'}" aria-controls="cg${i}">${c.k}${ico('plus', 'acc-ico')}</button></h3><div class="acc-panel" id="cg${i}" role="region"${i ? ' hidden' : ''}><div class="acc-body"><p>${c.v}</p></div></div></div>`).join('')}</div>
        <h2 id="body">적재함은 화물에 맞춰 고릅니다</h2>
        <div class="body-grid">${BODY_TYPES.map(b => `<div class="body-item"><div class="photo-plate">${photo(u, b.photo, b.name + ' 차량')}</div><strong>${b.name}</strong><p>${b.desc}</p></div>`).join('')}</div>
        <h2 id="size">1톤·2.5톤·5톤·11톤 화물차 적재함 크기</h2>
        <p>가장 긴 화물의 길이와 전체 무게로 톤수를 고릅니다. 아래는 일반 카고 기준입니다.</p>
        <div class="tbl-scroll"><table class="tbl"><thead><tr><th scope="col">차종</th><th scope="col">폭</th><th scope="col">길이</th><th scope="col">지상고</th><th scope="col">부피</th><th scope="col">파레트</th></tr></thead><tbody>${TRUCKS.map(t => `<tr><th scope="row">${t.ton}</th><td>${t.w}cm</td><td>${t.len[0] === t.len[1] ? t.len[0].toLocaleString() : t.len.map(x => x.toLocaleString()).join('~')}cm</td><td>${t.deck}cm</td><td>${t.cbm ? t.cbm + 'CBM' : '—'}</td><td>${palletCount(t)}장</td></tr>`).join('')}</tbody></table></div>
        <p class="note">파레트는 가로·세로 ${PALLET}cm짜리를 한 단으로 바닥에 놓았을 때의 계산값입니다. 전체 무게가 톤수를 넘지 않는지도 함께 보셔야 합니다.</p>
        <p><a class="link-arrow" href="${u('vehicles/')}">탑차·윙바디 높이까지 전체 제원 보기${ico('arrow', 'ico-s')}</a></p>
        <ul class="note-list">${TRUCK_LIMITS.map(t => `<li>${t}</li>`).join('')}</ul>
        <h2 id="save">지방 화물 운송비를 줄이는 방법</h2>
        <p>경상권·전라권처럼 먼 곳으로 갈 때는 <strong>도착 지역의 현지 차량을 수배</strong>하거나, 같은 방향 화물과 함께 싣는 <strong>혼적</strong>으로 보내면 빈 차로 돌아오는 비용이 줄어듭니다. 화물이 작다면 KTX·고속버스 연계가 더 저렴할 수 있습니다.</p>
        <h2 id="fare">1톤 용달 요금은 어떻게 계산하나요?</h2>
        <p>1톤 용달은 <strong>40,000원부터</strong>이며(${SITE.vat}), 용달 협정 요금에 따라 거리로 정해집니다. 여기에 아래 조건이 더해집니다.</p>
        <table class="tbl"><thead><tr><th scope="col">조건</th><th scope="col">요금에 미치는 영향</th></tr></thead><tbody>
          <tr><th scope="row">거리</th><td>출발 동과 도착 동 사이가 멀수록 오릅니다</td></tr>
          <tr><th scope="row">짐 나르기</th><td>기사가 함께 나르거나 계단으로 옮기면 작업량에 따라 추가 운임</td></tr>
          <tr><th scope="row">대기</th><td>상하차지에서 20분 이상 기다리면 대기 할증</td></tr>
          <tr><th scope="row">시간대·날씨</th><td>평일 18시, 주말 16시 이후와 눈·비가 올 때 할증</td></tr>
          <tr><th scope="row">하차일</th><td>오늘 싣고 다음 날 이후 내리면 추가 운임이 생길 수 있음</td></tr>
        </tbody></table>
        <p>2.5톤 이상은 거리와 화물, 상하차 조건을 듣고 견적을 드립니다. 가장 긴 물건의 길이, 전체 무게, 지게차가 있는지를 알려 주시면 빠릅니다. 짐이 450kg 안쪽이라면 <a href="${u('services/damas-labo/')}">다마스나 라보</a>로 충분한지 먼저 확인해 보세요.</p>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#kinds">운송 종류</a><a href="#body">적재함 형태</a><a href="#size">적재함 크기</a><a href="#save">운송비 줄이기</a><a href="#fare">1톤 용달 요금</a><a href="#faq">자주 묻는 질문</a></nav>
    </div></section>`,
    faqBlock('truck'), otherServices(u, s.id), related(u, posts, s.keywords.concat(['화물', '톤', '용달'])), ctaBand(u),
  ].join('\n');
}

// ── 연계배송 ────────────────────────────────────────
export function intercity(u, posts) {
  const s = SERVICES.find(x => x.id === 'intercity');
  return [
    subHero({}, u, { eyebrow: '전국 당일 연계배송', h1: '지방퀵·전국퀵, KTX·고속버스·항공 연계로 오늘 받습니다', lead: s.lead, crumbs: crumbsSvc(s),
      aside: specCard(plate(u, 'ktx.webp', 'KTX 고속열차', 'spec-photo', true), INTERCITY.map(m => [m.short, `최대 ${m.hours}시간 · ${won(m.from)}~`])) }),
    `<section class="sec"><div class="wrap ic-grid">
      <div class="ic-copy">
        <h2>세 가지 방법 중 고르세요</h2>
        <p class="sec-lead"><strong>가장 급하면 항공(최대 4시간), 가장 경제적이면 KTX·고속버스(25,000원부터)</strong>입니다. KTX가 서지 않는 도시는 고속버스로 갑니다.</p>
        <div class="ic-tabs" role="tablist" aria-label="연계 수단">${INTERCITY.map((m, i) => `<button role="tab" type="button" id="ict-${m.id}" aria-controls="icp-${m.id}" data-mode="${m.id}" aria-selected="${i ? 'false' : 'true'}"${i ? ' tabindex="-1"' : ''}>${ico(m.id === 'ktx' ? 'rail' : m.id === 'bus' ? 'bus' : 'plane')}${m.short}</button>`).join('')}</div>
        ${INTERCITY.map((m, i) => `<div class="ic-panel" role="tabpanel" id="icp-${m.id}" aria-labelledby="ict-${m.id}" data-panel="${m.id}"${i ? ' hidden' : ''}><div class="ic-photo photo-plate">${photo(u, m.photo, m.short)}</div><p>${m.desc}</p>
          <dl class="ic-dl"><div><dt>도착</dt><dd>최대 ${m.hours}시간 이내 문전 배송</dd></div><div><dt>시작 요금</dt><dd>${won(m.from)}~ (차등 있음)</dd></div><div><dt>구간</dt><dd>${m.routes}</dd></div><div><dt>접수 때 확인</dt><dd>${m.check}</dd></div></dl></div>`).join('')}
      </div>
      <div class="ic-map" data-mode="ktx">${koreaMap(INTERCITY)}</div>
    </div></section>
    <section class="sec sec-soft"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="flow">어떻게 진행되나요?</h2>
        <ol class="steps-num">
          <li><strong>전화 접수</strong> — 연계배송은 전화로만 받습니다(${SITE.phone}). 출발·도착 행정동, 무게, 가로·세로·높이를 알려 주세요.</li>
          <li><strong>문 앞 픽업</strong> — 기사가 출발지에서 물건을 받아 역·터미널·공항으로 갑니다.</li>
          <li><strong>탁송</strong> — KTX, 고속버스, 항공편에 실어 도착 지역으로 보냅니다.</li>
          <li><strong>문 앞 배달</strong> — 도착지의 협약 업체가 물건을 받아 받는 분 주소까지 전합니다.</li>
        </ol>
        <h2 id="fare">요금과 할증</h2>
        <table class="tbl"><thead><tr><th scope="col">방법</th><th scope="col">최대 소요</th><th scope="col">시작 요금</th><th scope="col">주요 구간</th></tr></thead><tbody>${INTERCITY.map(m => `<tr><th scope="row">${m.name}</th><td>${m.hours}시간</td><td>${won(m.from)}~</td><td>${m.routes}</td></tr>`).join('')}</tbody></table>
        <p>${FARE_RULES.intercitySurcharge}</p>
        <p>${INTERCITY_NOTE}</p>
        <h2 id="city">서울에서 부산·대구·대전·광주까지 퀵 비용과 시간</h2>
        <p>서울·경기에서 지방 도시로 보낼 때의 시작 요금과 가장 빠른 방법입니다. 반대로 지방에서 서울·경기로 올려 보내는 물건도 같은 방법으로 받습니다.</p>
        ${cityTable(u, posts, ['busan', 'daegu', 'daejeon', 'gwangju', 'ulsan', 'iksan', 'mokpo', 'pohang', 'yeosu', 'jeju'])}
        <h2 id="ktx">KTX 퀵 비용과 접수 방법</h2>
        <p>KTX 퀵은 <strong>${won(INTERCITY[0].from)}부터, 문 앞까지 최대 ${INTERCITY[0].hours}시간</strong>입니다. 역에 직접 가서 맡기고 찾는 방식이 아니라, 기사가 출발지에서 받아 열차에 싣고 도착역에서는 협약 업체가 받아 주소지까지 전합니다. 대전, 대구, 부산, 익산(전주), 광주, 목포처럼 KTX가 서는 도시로 시간을 맞춰야 할 때 고르시면 됩니다.</p>
        <h2 id="bus">고속버스 택배, 터미널에 가지 않고 보내기</h2>
        <p>고속버스 연계는 <strong>${won(INTERCITY[1].from)}부터, 문 앞까지 최대 ${INTERCITY[1].hours}시간</strong>입니다. 터미널에 맡기고 받는 분이 찾으러 가는 터미널 택배와 달리 양쪽 모두 문 앞에서 주고받습니다. 5대 광역시와 주요 도시로 가며, KTX가 서지 않는 곳으로 보낼 때 맞습니다. 터미널별 안내는 ${posts.some(p => p.slug === 'express-bus-parcel') ? `<a href="${u('blog/express-bus-parcel/')}">고속버스 터미널택배 글</a>` : '전화'}에서 볼 수 있습니다.</p>
        <h2 id="air">제주와 가장 급한 물건은 항공 연계</h2>
        <p>항공 연계는 <strong>${won(INTERCITY[2].from)}부터, 문 앞까지 최대 ${INTERCITY[2].hours}시간</strong>입니다. 육로가 없는 제주, 그리고 부산·울산·여수(순천)·포항으로 몇 시간이라도 당겨야 할 때 씁니다. 20kg이 넘으면 무게를 꼭 알려 주세요.</p>
        <h2 id="deadline">몇 시까지 접수해야 오늘 받나요?</h2>
        <p>받아야 하는 시각에서 최대 소요 시간을 거꾸로 세면 됩니다.</p>
        <table class="tbl tbl-city"><thead><tr><th scope="col">받을 시각</th>${INTERCITY.map(m => `<th scope="col">${m.short}<small>최대 ${m.hours}시간</small></th>`).join('')}</tr></thead><tbody>${[15, 18, 20].map(h => `<tr><th scope="row">${h}시</th>${INTERCITY.map(m => `<td>${h - m.hours}시 전</td>`).join('')}</tr>`).join('')}</tbody></table>
        <p class="note">최대 소요 시간으로 계산한 접수 마감입니다. 열차·버스·비행기 시간표에 따라 달라질 수 있어 접수할 때 도착 예정 시각을 다시 안내합니다.</p>
        <h2 id="why">화물차 대신 연계배송을 쓰는 이유</h2>
        <p>상자 몇 개를 부산으로 보내려고 1톤 차량을 왕복으로 쓰면 빈 차로 돌아오는 비용까지 내야 합니다. 연계배송은 정기 운행하는 열차·버스·비행기에 짐만 실어 보내기 때문에, 작은 짐일수록 비용 차이가 커집니다. 반대로 부피가 크거나 무거운 화물은 현지 차량 수배나 혼적이 맞습니다.</p>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#flow">진행 과정</a><a href="#fare">요금과 할증</a><a href="#city">도시별 비용·시간</a><a href="#ktx">KTX 퀵</a><a href="#bus">고속버스 택배</a><a href="#air">항공·제주</a><a href="#deadline">접수 마감 시각</a><a href="#why">연계배송을 쓰는 이유</a><a href="#faq">자주 묻는 질문</a></nav>
    </div></section>`,
    faqBlock('intercity'), otherServices(u, s.id), related(u, posts, s.keywords.concat(['KTX', '지방', '제주'])), ctaBand(u),
  ].join('\n');
}

// ── 요금 안내 ───────────────────────────────────────
// 서울·경기 → 지방 도시별 시작 요금표. 구간·금액·시간은 모두 INTERCITY(연계배송 안내 구간)에서 만든다
function cityFares(u, posts) {
  const pub = new Map(posts.map(p => [p.slug, p]));
  const order = ['busan', 'daegu', 'daejeon', 'gwangju', 'ulsan', 'iksan', 'mokpo', 'pohang', 'yeosu', 'jeju'];
  const row = c => {
    const name = CITIES[c].name, hit = AREA_CITIES.list.find(([n, s, l]) => n === name && s && pub.has(s) && !/용달/.test(l || ''));
    return `<tr><th scope="row">${hit ? `<a href="${u('blog/' + hit[1] + '/')}">${name}</a>` : name}</th>${INTERCITY.map(m => `<td>${m.cities.includes(c) ? `${won(m.from)}~` : '<span class="muted" aria-label="안내 구간 아님">—</span>'}</td>`).join('')}</tr>`;
  };
  return `<section class="sec" id="city"><div class="wrap wrap-narrow">
      <div class="sec-hd sec-hd-left"><h2>서울에서 부산·대구·대전까지 퀵 비용</h2><p class="sec-lead">작은 짐은 차를 통째로 보내지 않고 ${INTERCITY.map(m => m.short).join('·')}에 실어 그날 문 앞까지 보냅니다. 서울에서 부산까지는 KTX·고속버스 연계가 ${won(INTERCITY[0].from)}부터, 항공 연계가 ${won(INTERCITY[2].from)}부터입니다.</p></div>
      <div class="tbl-scroll"><table class="tbl tbl-city"><thead><tr><th scope="col">서울·경기 ↔</th>${INTERCITY.map(m => `<th scope="col">${m.short} 연계<br>최대 ${m.hours}시간</th>`).join('')}</tr></thead><tbody>${order.map(row).join('')}</tbody></table></div>
      <p class="muted" style="margin-top:12px">${ASOF_LABEL} 기준 시작 요금이며 ${SITE.vat}입니다. 화물 규격과 거리에 따라 차등이 있고, 왕복은 100%, 영업 외 시간 운행 구간은 30~50% 할증이 붙습니다. 고속버스 연계는 표의 5대 광역시 외에 주요 도시로도 갑니다. 도시가 표에 없거나 큰 화물이면 전화로 확인해 주세요.</p>
      <p class="area-more"><a class="link-arrow" href="${u('services/intercity/')}">연계배송 자세히${ico('arrow', 'ico-s')}</a></p>
    </div></section>`;
}
export function pricing(u, posts) {
  const crumbs = [{ name: '홈', href: '' }, { name: '요금 안내', href: 'pricing/' }];
  return [
    subHero({}, u, { eyebrow: `요금 안내 · ${ASOF_LABEL} 기준`, h1: '퀵서비스 요금표, 차량·구간별 시작 요금과 할증 기준', lead: `${FARE_RULES.basis} 아래 금액은 모두 시작 요금이며 ${SITE.vat}입니다.`, crumbs,
      aside: specCard(`<div class="spec-big"><span>오토바이 퀵</span><strong>8,000원~</strong></div>`, [['다마스', '20,000원~'], ['1톤 용달', '40,000원~'], ['KTX·고속버스 연계', '25,000원~'], ['항공 연계', '40,000원~']]) }),
    `<section class="sec"><div class="wrap">
      <div class="sec-hd"><h2>오토바이·다마스·1톤·지방 연계, 얼마부터인가요?</h2><p class="sec-lead">시작 요금은 가장 가까운 구간의 기본요금입니다. 실제 요금은 접수할 때 거리와 물건을 확인하고 먼저 안내합니다.</p></div>
      <div class="fare-grid">${START_FARES.map(f => `<a class="fare" href="${u(f.href)}"><span class="fare-k">${f.label}</span><strong class="fare-v">${f.from.toLocaleString('ko-KR')}원<small>~</small></strong><span class="fare-n">${f.note}</span></a>`).join('')}</div>
    </div></section>
    <section class="sec sec-tight" id="table"><div class="wrap wrap-narrow prose">
      <h2>퀵서비스 요금표와 계산 순서</h2>
      ${stackTable(['서비스', '시작 요금', '부가세 더한 금액', '기준'], [
        ...START_FARES.map(f => [`<a href="${u(f.href)}">${f.label}</a>`, `${won(f.from)}~`, `${won(Math.round(f.from * 1.1))}~`, f.note]),
        [`<a href="${u('services/damas-labo/')}">라보 퀵</a>`, '오토바이 기본 + 15,000원', '구간 확인 후 안내', '450kg 미만, 길거나 키가 큰 짐'],
      ])}
      <p>퀵서비스 비용은 이 순서로 계산합니다.</p>
      <ol class="steps-num">
        <li><strong>차를 정합니다.</strong> 세 변 합 150cm, 25kg 이하면 오토바이입니다. 넘으면 다마스, 라보, 1톤 순서로 커집니다.</li>
        <li><strong>거리로 기본요금을 정합니다.</strong> 구나 시 이름이 아니라 출발 동과 도착 동 사이의 거리입니다. 다마스는 오토바이 기본요금에 10,000원, 라보는 15,000원이 더해지는 구조입니다.</li>
        <li><strong>더해지는 것을 확인합니다.</strong> 시간대, 날씨, 대기, 과적, 짐 나르는 작업이 있는지 봅니다. 아래 표에 모두 적어 두었습니다.</li>
        <li><strong>확정 금액을 먼저 말씀드립니다.</strong> 여기에 부가세 10%가 더해집니다.</li>
      </ol>
      ${infoFigure(u, 'fares')}
      <p>동 이름 두 개와 물건 크기만 있으면 바로 계산됩니다. <a href="tel:${SITE.tel}">${SITE.phone}</a>로 전화하시거나 <a href="${SITE.kakaoChat}" target="_blank" rel="noopener">카카오톡</a>으로 보내 주세요.</p>
    </div></section>
    ${cityFares(u, posts)}
    <section class="sec sec-soft"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="add">추가 요금은 언제 붙나요?</h2>
        <p>추가 요금이 붙는 경우는 정해져 있습니다. 아래에 없는 이유로 요금이 오르지 않습니다.</p>
        <table class="tbl"><thead><tr><th scope="col">항목</th><th scope="col">기준</th></tr></thead><tbody>
          ${FARE_RULES.surchargeWhen.map(s => `<tr><th scope="row">${s.v}</th><td>${s.k}</td></tr>`).join('')}
          <tr><th scope="row">과적(오토바이)</th><td>라면 상자(세 변 합 1m)보다 크면 5,000원</td></tr>
          <tr><th scope="row">작업·대기</th><td>물건 부피·무게, 기사의 수작업, 작업 시간에 따라 추가 운임</td></tr>
          <tr><th scope="row">다음 날 하차</th><td>당일 상차 후 다음 날 이후 하차 시 추가 운임</td></tr>
          <tr><th scope="row">급송</th><td>긴급·급송 전문 기사 배차 시 추가 요금</td></tr>
          <tr><th scope="row">연계배송</th><td>영업 외 시간 운행 구간 30~50%, 왕복 100%</td></tr>
        </tbody></table>
        <h2 id="round">왕복·취소 요금</h2>
        <p>${FARE_RULES.roundTrip}</p>
        <p>${FARE_RULES.cancelRule}</p>
        <table class="tbl"><thead><tr><th scope="col">차량</th><th scope="col">기사 도착 후 취소 시</th></tr></thead><tbody>${FARE_RULES.cancel.map(c => `<tr><th scope="row">${c.k}</th><td>${c.v ? won(c.v) : '전화 문의'}</td></tr>`).join('')}</tbody></table>
        <h2 id="pay">결제 방법</h2>
        <p>${PAYMENT.methods.join(', ')} 중에서 고르시면 됩니다. ${PAYMENT.note} ${PAYMENT.invoice}</p>
        <h2 id="save">요금을 줄이는 방법</h2>
        <ol class="steps-num">${SAVE_TIPS.map(t => `<li><strong>${t.t}</strong> — ${t.d}</li>`).join('')}</ol>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#table">요금표와 계산 순서</a><a href="#city">지방 도시별 비용</a><a href="#add">추가 요금 기준</a><a href="#round">왕복·취소</a><a href="#pay">결제</a><a href="#save">요금 줄이기</a><a href="#compare">타사 요금 비교</a><a href="#faq">자주 묻는 질문</a></nav>
    </div></section>
    ${compareSection()}`,
    faqBlock('pricing', '요금에 관해 자주 묻는 질문'), related(u, posts, ['요금', '할증', '비용']), ctaBand(u),
  ].join('\n');
}

export function compareSection() {
  return `<section class="sec sec-dark" id="compare"><div class="wrap">
    <div class="sec-hd"><p class="eyebrow eyebrow-light">비교 자료</p><h2>공개 요금표로 본 시작 요금 비교</h2><p class="sec-lead">${MARKET.note}</p></div>
    <div class="tbl-scroll"><table class="tbl tbl-dark"><thead><tr><th scope="col">항목</th><th scope="col">퀵서비스다</th><th scope="col">비교 업체(시작 요금)</th><th scope="col">비교 업체 평균</th><th scope="col">차이</th></tr></thead><tbody>
      ${MARKET.sets.map(s => { const a = avg(s.others.map(o => o.v)); return `<tr><th scope="row">${s.label}</th><td><strong>${won(s.ours)}~</strong></td><td>${s.others.map(o => `${o.k} ${won(o.v)}${o.f ? `(${o.f})` : ''}`).join(', ')}</td><td>${won(a)}</td><td>${Math.round((1 - s.ours / a) * 100)}% 낮음</td></tr>`; }).join('')}
    </tbody></table></div>
    <h3 class="h-sub h-sub-light">왕복 요금 계산 방식</h3>
    <ul class="ticks ticks-light">${MARKET.roundTrip.map(r => `<li><strong>${r.k}</strong><span>${r.v}</span></li>`).join('')}</ul>
    <div class="cl"><h3 class="h-sub h-sub-light">비교할 때 확인할 일곱 가지</h3><div class="cl-grid">${CHECKLIST.map(c => `<div class="cl-item">${ico('check', 'cl-ico')}<div><strong>${c.k}</strong><p>${c.v}</p></div></div>`).join('')}</div></div>
  </div></section>`;
}

// ── 차량 제원 + 추천 ─────────────────────────────────
export function vehicles(u, posts) {
  const crumbs = [{ name: '홈', href: '' }, { name: '차량 제원', href: 'vehicles/' }];
  const names = { moto: '오토바이', damas: '다마스', labo: '라보' };
  return [
    subHero({}, u, { eyebrow: '차량 제원', h1: '화물차 적재함 크기표, 다마스·라보부터 25톤까지', lead: `다마스 적재함은 길이 ${SMALL_BED[0].len}cm, 라보는 ${SMALL_BED[1].len}~${SMALL_BED[2].len}cm, 1톤 트럭은 ${TRUCKS[0].len.join('~')}cm입니다. 차종별 길이·폭·높이와 파레트가 몇 장 들어가는지 정리했고, 물건 크기와 무게를 넣으면 맞는 차를 추천해 드립니다.`, crumbs,
      aside: specCard(plate(u, 'opt-wing.webp', '옆면이 열린 윙바디 트럭', 'spec-photo', true), [['소형', '오토바이·다마스·라보'], ['화물차', '1톤~25톤'], ['특수', '츄레라 16m·27톤'], ['적재 한도', '높이 4.3m · 폭 2.4m']]) }),
    `<section class="sec" id="recommend"><div class="wrap rec">
      <div class="rec-copy"><p class="eyebrow">차량 추천</p><h2>내 물건엔 어떤 차가 맞을까요?</h2><p class="sec-lead">가장 긴 변, 세 변의 합, 전체 무게를 넣어 보세요. 기존 홈페이지에 공개된 적재 기준으로 계산합니다. 최종 차량은 상담할 때 확정합니다.</p></div>
      <form class="rec-form" id="recForm" novalidate>
        <div class="f-row f-3">
          <label class="f"><span>가장 긴 변 <em>cm</em></span><input type="number" name="long" min="1" inputmode="numeric" placeholder="예: 120" required></label>
          <label class="f"><span>세 변의 합 <em>cm</em></span><input type="number" name="sum" min="1" inputmode="numeric" placeholder="예: 200"></label>
          <label class="f"><span>전체 무게 <em>kg</em></span><input type="number" name="kg" min="1" inputmode="numeric" placeholder="예: 80" required></label>
        </div>
        <fieldset class="f"><legend>필요한 조건 <em>선택</em></legend>
          <div class="checks">
            <label class="chk"><input type="checkbox" name="rain"><span>비·눈을 막아야 해요</span></label>
            <label class="chk"><input type="checkbox" name="pallet"><span>지게차로 파레트를 실어요</span></label>
            <label class="chk"><input type="checkbox" name="lift"><span>상하차 인력이 없어요</span></label>
            <label class="chk"><input type="checkbox" name="cold"><span>냉장·냉동이 필요해요</span></label>
          </div>
        </fieldset>
        <button class="btn btn-signal" type="submit">추천 받기${ico('arrow')}</button>
      </form>
      <div class="rec-out" id="recOut" aria-live="polite">
        <div class="rec-empty">${ico('truck')}<p>크기와 무게를 넣으면 여기에 추천 차량이 나옵니다.</p></div>
      </div>
      <script type="application/json" id="recData">${JSON.stringify({ trucks: TRUCKS.map(t => ({ id: t.id, art: t.id, top: !!t.photos[1], ton: t.ton, cap: t.cap, w: t.w, lenMax: Math.max(t.len[1], Number(t.topLen) || 0), lenLabel: t.len[0] === t.len[1] ? t.len[0].toLocaleString() : t.len.map(x => x.toLocaleString()).join('~') })) }).replace(/</g, '\\u003c')}</script>
      ${[['moto', 'rider.webp', '오토바이'], ['damas', 'opt-damas.webp', '다마스'], ['labo', 'opt-labo-v2.webp', '라보'], ['cold', 'opt-cold.webp', '냉동탑차'], ['lift', 'opt-lift.webp', '리프트 화물차'], ['wing', 'opt-wing.webp', '윙바디'],
        ...TRUCKS.flatMap(t => [[t.id, t.photos[0], t.ton + ' 카고'], ...(t.photos[1] ? [[t.id + '-top', t.photos[1], t.ton + ' 탑차·윙바디']] : [])])]
        .map(([id, f, alt]) => `<template id="veh-${id}">${photo(u, f, alt, { lazy: false })}</template>`).join('')}
    </div></section>
    <section class="sec sec-soft" id="fleet-cards"><div class="wrap">
      <div class="sec-hd"><p class="eyebrow">차종별 실제 차량</p><h2>사진으로 보는 차량과 적재함 제원</h2><p class="sec-lead">톤수별로 <strong>일반 카고</strong>와 <strong>탑차·윙바디</strong>를 눌러 사진과 제원을 바꿔 볼 수 있습니다. 단위는 cm입니다.</p></div>
      <div class="vgrid">
        ${SMALL_VEHICLES.map(v => `<article class="vcard"><div class="photo-plate">${photo(u, v.photo, v.name)}</div><h3>${v.name}</h3>
          <dl><div><dt>최대 적재</dt><dd>${v.max}</dd></div><div><dt>크기 기준</dt><dd>${v.size}</dd></div></dl><p class="muted" style="margin:8px 6px 0;font-size:.86rem">${v.note}</p></article>`).join('')}
        ${TRUCKS.map(t => {
          const L = t.len[0] === t.len[1] ? t.len[0].toLocaleString() : t.len.map(x => x.toLocaleString()).join('~');
          const TL = t.topLen ? (Number.isFinite(t.topLen) ? t.topLen.toLocaleString() : t.topLen) : L;
          const imgs = t.photos[1]
            ? `${photo(u, t.photos[0], t.ton + ' 일반 카고').replace('<img ', '<img data-variant="cargo" ')}${photo(u, t.photos[1], t.ton + ' 탑차·윙바디').replace('<img ', '<img data-variant="top" hidden ')}`
            : photo(u, t.photos[0], t.ton + ' 카고');
          return `<article class="vcard" data-vcard>
          <div class="photo-plate">${imgs}</div>
          <h3>${t.ton}</h3>
          <div class="vtabs" role="group" aria-label="${t.ton} 적재함 형태"><button type="button" data-v="cargo" aria-pressed="true">일반 카고</button><button type="button" data-v="top" aria-pressed="false">탑차·윙바디</button></div>
          <dl data-variant="cargo"><div><dt>적재함 넓이</dt><dd>${t.w}</dd></div><div><dt>적재함 길이</dt><dd>${L}</dd></div><div><dt>적재함 지상고</dt><dd>${t.deck}</dd></div><div><dt>적재 부피</dt><dd>${t.cbm ? t.cbm + 'CBM' : '—'}</dd></div></dl>
          <dl data-variant="top" hidden><div><dt>적재함 넓이</dt><dd>${t.topW || t.w}</dd></div><div><dt>적재함 길이</dt><dd>${TL}</dd></div><div><dt>적재함 지상고</dt><dd>${t.topDeck || t.deck}</dd></div><div><dt>적재함 탑높이</dt><dd>${t.top[0] === t.top[1] ? t.top[0] : t.top.join('~')}</dd></div>${t.topCbm ? `<div><dt>적재 부피</dt><dd>${t.topCbm}CBM</dd></div>` : ''}</dl>
        </article>`; }).join('')}
      </div>
      <p class="muted" style="text-align:center;margin-top:18px">사진은 차종 예시입니다. 실제 배차 차량은 연식·제조사에 따라 모양이 다를 수 있습니다.</p>
    </div></section>
    <section class="sec"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="small">오토바이·다마스·라보</h2>
        <div class="tbl-scroll"><table class="tbl"><thead><tr><th scope="col">차량</th><th scope="col">최대 적재</th><th scope="col">크기 기준</th><th scope="col">맞는 물건</th></tr></thead><tbody>${SMALL_VEHICLES.map(v => `<tr><th scope="row">${v.name}</th><td>${v.max}</td><td>${v.size}</td><td>${v.use}</td></tr>`).join('')}</tbody></table></div>
        <h2 id="size">화물차 적재함 크기 한눈에 비교</h2>
        ${infoFigure(u, 'beds')}
        <h2 id="damas">다마스 적재함 크기, 라보 적재함 사이즈</h2>
        ${bedTable()}
        <p>퀵서비스다는 다마스를 <strong>${SMALL_VEHICLES[1].max}, ${SMALL_VEHICLES[1].size}</strong>까지, 라보를 <strong>${SMALL_VEHICLES[2].max}</strong>까지 접수합니다. 제원표에 적힌 최대적재량(다마스 ${SMALL_BED[0].spec}kg, 라보 ${SMALL_BED[1].spec}kg)과는 다르니 무게가 애매하면 먼저 물어봐 주세요. 차 전체 크기(길이×폭×높이)는 다마스 ${SMALL_BED[0].body}cm, 라보 일반형 ${SMALL_BED[1].body}cm, 롱카고 ${SMALL_BED[2].body}cm입니다. 요금은 <a href="${u('services/damas-labo/')}">다마스 퀵·라보 퀵 안내</a>에 있습니다.</p>
        <h2 id="t1">1톤 트럭 적재함 사이즈(길이·폭·높이)</h2>
        <p>1톤 트럭 적재함은 <strong>길이 ${TRUCKS[0].len.join('~')}cm, 폭 ${TRUCKS[0].w}cm</strong>입니다. 바닥 높이(지상고)는 ${TRUCKS[0].deck}cm, 부피는 약 ${TRUCKS[0].cbm}CBM이고, 지붕이 있는 탑차는 안쪽 높이가 ${TRUCKS[0].top.join('~')}cm입니다. 키가 큰 장롱이나 냉장고는 탑차 높이에 걸릴 수 있으니 높이를 먼저 재 보세요. <a href="${u('services/truck/#fare')}">1톤 용달 요금 계산 방법</a>도 함께 보시면 됩니다.</p>
        <h2 id="pallet">파레트 몇 장이면 몇 톤 차?</h2>
        <p>가로·세로 ${PALLET}cm 파레트를 한 단으로 바닥에 놓을 때 들어가는 장수입니다. 적재함 폭과 길이를 파레트 크기로 나눠 계산했습니다.</p>
        <div class="tbl-scroll"><table class="tbl"><thead><tr><th scope="col">차종</th><th scope="col">적재함 폭 × 길이</th><th scope="col">파레트</th></tr></thead><tbody>${TRUCKS.map(t => `<tr><th scope="row">${t.ton}</th><td>${t.w} × ${t.len[0] === t.len[1] ? t.len[0].toLocaleString() : t.len.map(x => x.toLocaleString()).join('~')}cm</td><td>${palletCount(t)}장</td></tr>`).join('')}</tbody></table></div>
        <p class="note">파레트 크기는 국가표준 <a href="https://standard.go.kr/KSCI/standardIntro/getStandardSearchView.do?ksNo=KST0006" target="_blank" rel="noopener">KS T 0006(유닛로드 시스템 통칙)</a>의 1,100×1,100mm 기준입니다. 파레트 한 장이 무거우면 장수보다 톤수 한도가 먼저 찹니다. 지게차로 옆에서 싣는다면 윙바디로 접수해 주세요.</p>
        <h2 id="truck">화물차 적재함 제원</h2>
        <p>카고는 적재함이 열린 형태, 탑차·윙바디는 지붕이 있어 높이 제한이 있습니다. 단위는 cm입니다.</p>
        <div class="tbl-scroll"><table class="tbl tbl-spec"><thead><tr><th scope="col">차종</th><th scope="col">형태</th><th scope="col">폭</th><th scope="col">길이</th><th scope="col">지상고</th><th scope="col">탑 높이</th><th scope="col">부피</th></tr></thead><tbody>
          ${TRUCKS.map(t => {
            const L = t.len[0] === t.len[1] ? t.len[0].toLocaleString() : t.len.map(x => x.toLocaleString()).join('~');
            return `<tr><th scope="row" rowspan="2">${t.ton}</th><td>일반 카고</td><td>${t.w}</td><td>${L}</td><td>${t.deck}</td><td>—</td><td>${t.cbm ? t.cbm + 'CBM' : '—'}</td></tr>
            <tr><td>탑차·윙바디</td><td>${t.topW || t.w}</td><td>${t.topLen ? Number.isFinite(t.topLen) ? t.topLen.toLocaleString() : t.topLen : L}</td><td>${t.topDeck || t.deck}</td><td>${t.top[0] === t.top[1] ? t.top[0] : t.top.join('~')}</td><td>${t.topCbm ? t.topCbm + 'CBM' : '—'}</td></tr>`; }).join('')}
        </tbody></table></div>
        <ul class="note-list">${TRUCK_LIMITS.map(t => `<li>${t}</li>`).join('')}</ul>
        <h2 id="body">적재함 형태</h2>
        <div class="body-grid">${BODY_TYPES.map(b => `<div class="body-item"><div class="photo-plate">${photo(u, b.photo, b.name + ' 차량')}</div><strong>${b.name}</strong><p>${b.desc}</p></div>`).join('')}</div>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#recommend">차량 추천</a><a href="#fleet-cards">차종별 사진</a><a href="#small">오토바이·다마스·라보</a><a href="#size">크기 비교 그림</a><a href="#damas">다마스·라보 적재함</a><a href="#t1">1톤 적재함</a><a href="#pallet">파레트 장수</a><a href="#truck">화물차 제원</a><a href="#body">적재함 형태</a><a href="#faq">자주 묻는 질문</a></nav>
    </div></section>`,
    faqBlock('vehicles'), related(u, posts, ['차량', '톤', '다마스', '용달']), ctaBand(u),
  ].join('\n');
}

// ── 기업 고객 ───────────────────────────────────────
export function business(u, posts) {
  const crumbs = [{ name: '홈', href: '' }, { name: '기업 고객', href: 'business/' }];
  return [
    subHero({}, u, { eyebrow: '기업 고객 월 정산', h1: '자주 보내는 회사라면 월 정산으로', lead: '건마다 결제하지 않고, 원하는 날짜에 한 달 이용액을 모아 정산합니다. 세금계산서를 발행해 물류비 지출을 투명하게 관리하고 부가세 환급을 받을 수 있습니다.', crumbs,
      aside: specCard(`<div class="spec-icons">${ico('building')}${ico('receipt')}${ico('calendar')}</div>`, [['대상', '월 50만 원 이상'], ['정산', '원하는 날짜'], ['증빙', '세금계산서'], ['계약', '방문 체결']]) }),
    `<section class="sec"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="who">누가 이용할 수 있나요?</h2>
        <ul class="ticks">${BUSINESS.who.map(x => `<li><strong>${x}</strong></li>`).join('')}</ul>
        <h2 id="what">어떤 서비스가 포함되나요?</h2>
        <ul class="ticks">${BUSINESS.services.map(x => `<li><strong>${x}</strong></li>`).join('')}</ul>
        <p>건별 이용과 같은 차량, 같은 접수 창구를 씁니다. 오토바이 퀵부터 화물차, 연계배송까지 한 거래처로 묶어 정산합니다.</p>
        <h2 id="benefit">월 정산의 장점</h2>
        <ol class="steps-num">${BUSINESS.benefits.map(x => `<li>${x}</li>`).join('')}<li>담당자가 매번 카드 결제나 송금을 할 필요가 없습니다.</li></ol>
        <h2 id="contract">계약은 어떻게 하나요?</h2>
        <p>${BUSINESS.contract}</p>
        <div class="acct acct-inline"><span>${SITE.bank.name}</span><strong>${SITE.bank.no}</strong><span>예금주 ${SITE.bank.holder}</span><button class="btn btn-line btn-sm" type="button" data-copy="${SITE.bank.no}" data-copy-msg="계좌번호를 복사했습니다">${ico('copy')}계좌 복사</button></div>
        <p><button class="btn btn-dark" type="button" data-open="drawerBiz">월 정산 조건 보기·상담 신청${ico('arrow')}</button></p>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#who">이용 대상</a><a href="#what">포함 서비스</a><a href="#benefit">장점</a><a href="#contract">계약 방법</a><a href="#faq">자주 묻는 질문</a></nav>
    </div></section>`,
    faqBlock('business'), related(u, posts, ['기업', '정산', '세금계산서']), ctaBand(u, '월 정산 계약은 전화 한 통으로 시작합니다.'),
  ].join('\n');
}

// ── 회사 소개 ───────────────────────────────────────
export function about(u) {
  const crumbs = [{ name: '홈', href: '' }, { name: '회사 소개', href: 'about/' }];
  const mapQ = encodeURIComponent('서울 동대문구 천호대로 391');
  return [
    subHero({}, u, { eyebrow: SITE.slogan, h1: '퀵서비스다를 소개합니다', lead: COMPANY_INTRO[0], crumbs,
      aside: specCard(`<div class="spec-logo">${logoImg(u, '')}</div>`, [['접수', '24시간 · 365일'], ['지역', '서울·인천·경기, 전국'], ['허가', '화물운송주선 제90143호'], ['대표전화', SITE.phone]]) }),
    `<section class="sec"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="greet">인사말</h2>
        ${COMPANY_INTRO.slice(1).map(p => `<p>${p}</p>`).join('')}
        <p class="sign">— 퀵서비스다 임직원 일동</p>
        <h2 id="what">하는 일</h2>
        <ul class="ticks">${SERVICES.map(s => `<li><strong><a href="${u(s.slug)}">${s.name}</a></strong><span>${s.card}</span></li>`).join('')}</ul>
        <p>함께 달릴 오토바이·다마스·라보·1톤 용달 기사님도 모집합니다. 인성 프로그램으로 배차하며, 가입은 비대면입니다 — <a href="${u('recruit/')}">퀵서비스 기사모집 안내</a>.</p>
        <h2 id="info">사업자 정보</h2>
        <table class="tbl"><tbody>
          <tr><th scope="row">상호</th><td>${SITE.name} (${SITE.nameEn})</td></tr>
          <tr><th scope="row">사업자등록번호</th><td>${SITE.bizNo}</td></tr>
          <tr><th scope="row">화물자동차운송주선사업</th><td>허가 제90143호</td></tr>
          <tr><th scope="row">통신판매업 신고</th><td>제A17-211007-0264호</td></tr>
          <tr><th scope="row">주소</th><td>${SITE.address.full}</td></tr>
          <tr><th scope="row">대표전화</th><td><a href="tel:${SITE.tel}">${SITE.phone}</a> (24시간)</td></tr>
          <tr><th scope="row">팩스</th><td>${SITE.fax}</td></tr>
          <tr><th scope="row">이메일</th><td><a href="mailto:${SITE.email}">${SITE.email}</a></td></tr>
          <tr><th scope="row">카카오톡</th><td><a href="${SITE.kakaoChat}" target="_blank" rel="noopener">채널 ‘퀵서비스다’</a></td></tr>
        </tbody></table>
        <h2 id="map">오시는 길</h2>
        <p>${SITE.address.full}</p>
        <p class="map-links"><a class="btn btn-line btn-sm" href="https://map.naver.com/p/search/${mapQ}" target="_blank" rel="noopener">${ico('pin')}네이버 지도</a><a class="btn btn-line btn-sm" href="https://map.kakao.com/?q=${mapQ}" target="_blank" rel="noopener">${ico('pin')}카카오맵</a><button class="btn btn-line btn-sm" type="button" data-copy="${SITE.address.full}" data-copy-msg="주소를 복사했습니다">${ico('copy')}주소 복사</button></p>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#greet">인사말</a><a href="#what">하는 일</a><a href="#info">사업자 정보</a><a href="#map">오시는 길</a></nav>
    </div></section>`,
    ctaBand(u),
  ].join('\n');
}

// ── 기사모집(퀵서비스 기사모집 · 인성퀵 기사모집) ──────────
// 사실 근거: 고객사 네이버 블로그 기사모집 글(인성1 메인, 노란 번호판 용달, 양재동 신규 인성 교육 4시간, 완료 후 정산·자유 출금, 카카오톡 서류 제출).
// 수입·수수료 숫자는 싣지 않는다(보장처럼 읽히지 않게, 상담 때 안내).
export const RECRUIT_FAQ = [
  { cat: 'recruit', q: '퀵 일이 처음인데 가입할 수 있나요?', a: '네. 오토바이, 다마스, 라보, 1톤 용달 가운데 운행할 차량이 있으면 운송 경험이 없어도 가입할 수 있습니다. 인성 프로그램을 처음 쓰는 분은 양재동에서 신규 인성 교육(4시간)을 받은 뒤 시작합니다.' },
  { cat: 'recruit', q: '다른 회사에서 인성으로 일하고 있는데 바로 가입되나요?', a: '네. 이미 다른 회사에서 인성 기사로 일하고 있다면 교육 없이 서류만 보내고 바로 가입할 수 있습니다.' },
  { cat: 'recruit', q: '사무실로 출근해야 하나요?', a: '아니요. 가입부터 배차까지 비대면입니다. 서류는 카카오톡으로 보내고, 일은 인성 기사 앱에서 원하는 시간에 오더를 골라서 합니다.' },
  { cat: 'recruit', q: '1톤 용달로도 가입할 수 있나요?', a: '네. 다만 1톤 용달은 노란 번호판(영업용) 화물차를 가진 사업자만 가입할 수 있습니다. 차량 조건은 가입 상담 때 차량등록증을 보고 안내합니다.' },
  { cat: 'recruit', q: '인성퀵은 회사 이름인가요?', a: '인성퀵은 퀵 업계에서 많이 쓰는 인성데이타 배차 프로그램(인성1·인성2)으로 오더를 주고받는 퀵을 흔히 부르는 말입니다. 퀵서비스다는 인성 프로그램(메인 인성1)으로 배차하는 화물운송주선 허가 업체(제90143호)입니다.' },
  { cat: 'recruit', q: '정산은 언제 되나요?', a: '배송을 마치면 운행 요금이 바로 적립금으로 정산되고, 적립금은 원할 때 출금할 수 있습니다. 수수료와 정산 방식은 가입 상담 때 자세히 안내합니다.' },
  { cat: 'recruit', q: '기사 가입 문의는 어디로 하나요?', a: '카카오톡 채널 ‘퀵서비스다’에서 1:1로 상담하거나, 이 페이지의 기사 가입 상담 양식에 연락처를 남기시면 됩니다. 전화는 [1661-7462](tel:16617462)입니다.' },
];
export function recruit(u) {
  const crumbs = [{ name: '홈', href: '' }, { name: '퀵서비스 기사모집', href: 'recruit/' }];
  const kakao = `<a class="btn btn-signal" href="${SITE.kakaoChat}" target="_blank" rel="noopener">${ico('chat')}카카오톡 가입 상담</a>`;
  return [
    subHero({}, u, { eyebrow: '인성퀵 기사모집 · 비대면 가입', h1: '퀵서비스 기사모집', crumbs,
      lead: '퀵서비스다와 함께 달릴 오토바이·다마스·라보·1톤 용달 기사님을 모집합니다. 인성 프로그램(인성1)으로 배차하고, 출근 없이 앱에서 원하는 오더를 골라 운행합니다. 배송을 마치면 바로 정산되고, 가입 서류는 카카오톡으로 보내면 됩니다.',
      cta: `${kakao}<a class="btn btn-line" href="#apply">${ico('receipt')}가입 상담 신청</a>`,
      aside: specCard(`<div class="spec-icons">${ico('moto')}${ico('van')}${ico('truck')}</div>`, [['모집 차량', '오토바이·다마스·라보·1톤'], ['배차', '인성 프로그램(인성1)'], ['가입', '카카오톡 비대면'], ['정산', '배송 완료 후 바로']]) }),
    `<section class="sec"><div class="wrap prose-grid">
      <div class="prose">
        <h2 id="vehicle">어떤 차량으로 가입할 수 있나요?</h2>
        <p>오토바이, 다마스, 라보, 1톤 용달 기사님을 모집합니다. <strong>운송 경험이 없어도 됩니다.</strong> 처음 하시는 분은 인성 교육을 받고 시작합니다.</p>
        <ul class="ticks ticks-2">
          <li><strong>오토바이 퀵</strong><span>서류·소형 물품(25kg 이하) 위주, 서울·인천·경기 수도권</span></li>
          <li><strong>다마스</strong><span>350kg 미만, 라면 상자 20개 안팎의 소형 화물</span></li>
          <li><strong>라보</strong><span>450kg 미만, 짐칸이 열린 소형 트럭 화물</span></li>
          <li><strong>1톤 용달</strong><span>노란 번호판(영업용) 화물차 사업자만 가입</span></li>
        </ul>
        <p>고객이 어떤 물건을 어떤 차로 보내는지는 <a href="${u('services/motorcycle/')}">오토바이 퀵</a>, <a href="${u('services/damas-labo/')}">다마스·라보 퀵</a>, <a href="${u('services/truck/')}">화물·용달</a> 안내에서 볼 수 있습니다.</p>
        <h2 id="insung">인성퀵 기사모집 — 인성 프로그램으로 어떻게 일하나요?</h2>
        <p>퀵서비스다는 퀵 업계에서 많이 쓰는 <strong>인성데이타 배차 프로그램(메인 인성1)</strong>으로 오더를 올립니다. 기사님은 스마트폰에 인성 기사 앱을 설치하고, 올라온 오더 가운데 동선과 차량에 맞는 것을 골라 운행합니다.</p>
        <ul class="ticks">
          <li><strong>출근 없음</strong><span>사무실에 나오지 않고 앱으로 출근합니다. 가입부터 배차까지 비대면입니다.</span></li>
          <li><strong>시간 자유</strong><span>24시간 365일 오더가 올라옵니다. 주문이 가장 많은 때는 평일 오전 9시~오후 6시입니다.</span></li>
          <li><strong>오더 선택</strong><span>원하는 콜만 골라 하루 일정을 직접 짭니다.</span></li>
          <li><strong>꾸준한 물량</strong><span>서울과 수도권 전역에서 주문이 꾸준히 들어옵니다.</span></li>
        </ul>
        <p class="note">‘인성퀵’은 인성 프로그램으로 오더를 주고받는 퀵을 흔히 부르는 말입니다. 퀵서비스다는 인성 프로그램으로 배차하는 화물운송주선 허가 업체(제90143호)입니다.</p>
        <h2 id="steps">퀵 기사 가입은 어떻게 하나요?</h2>
        <ol class="steps-num">
          <li><strong>상담 신청</strong> — 카카오톡에서 채널 ‘퀵서비스다’를 추가하고 기사 가입 상담을 남깁니다. <a href="#apply">아래 양식</a>이나 전화(<a href="tel:${SITE.tel}">${SITE.phone}</a>)도 됩니다.</li>
          <li><strong>서류 제출</strong> — 신분증, 운전면허증, 차량등록증, 통장 사본을 카카오톡으로 보냅니다.</li>
          <li><strong>인성 교육</strong> — 인성 프로그램을 처음 쓰는 분은 양재동에서 신규 인성 교육(4시간)을 받습니다. 다른 회사에서 인성 기사로 일하던 분은 교육 없이 바로 가입합니다.</li>
          <li><strong>운행 시작</strong> — 인성 기사 앱을 설치하고 원하는 시간에 앱으로 출근해 오더를 받습니다.</li>
        </ol>
        <h2 id="pay">정산은 어떻게 되나요?</h2>
        <p>배송을 마치면 운행 요금이 <strong>바로 적립금으로 정산</strong>되고, 적립금은 원할 때 출금할 수 있습니다. 수수료와 정산 방식은 가입 상담 때 자세히 안내합니다.</p>
        <h2 id="area">어느 지역에서 일하나요?</h2>
        <p>오토바이 퀵은 <a href="${u('area/')}">서울·인천·경기 수도권 전역</a>에서 일합니다. 서울, 인천, 수원, 분당, 고양처럼 사는 곳 가까이에서 시작할 수 있습니다. 다마스·라보와 용달·화물은 수도권과 전국 운행을 연결하고, KTX·고속버스·항공 <a href="${u('services/intercity/')}">연계배송</a> 오더도 있습니다.</p>
      </div>
      <nav class="toc-side" aria-label="이 페이지 목차"><p>이 페이지에서</p><a href="#vehicle">모집 차량</a><a href="#insung">인성 프로그램</a><a href="#steps">가입 절차</a><a href="#pay">정산</a><a href="#area">활동 지역</a><a href="#apply">가입 상담 신청</a><a href="#faq">자주 묻는 질문</a></nav>
    </div></section>`,
    `<section class="sec sec-soft" id="apply" aria-labelledby="applyH"><div class="wrap recruit-apply">
      <div class="sec-hd sec-hd-left">
        <p class="eyebrow">기사 가입 상담</p>
        <h2 id="applyH">연락처를 남기시면 가입 절차를 안내해 드립니다</h2>
        <p class="sec-lead">운행할 차량과 연락처만 있으면 됩니다. 바로 이야기하고 싶으면 카카오톡이 가장 빠릅니다.</p>
        <p class="apply-alt">${kakao}<a class="btn btn-line" href="tel:${SITE.tel}">${ico('phone')}${SITE.phone}</a></p>
      </div>
      <form class="lead-form apply-card" id="driverForm" data-lead="driver" novalidate>
        <fieldset class="f seg-f"><legend>운행할 차량 <em>필수</em></legend>
          <div class="seg" role="radiogroup">${['오토바이', '다마스', '라보', '1톤 용달'].map(v => `<label><input type="radio" name="vehicle" value="${v}" required><span>${v}</span></label>`).join('')}</div>
        </fieldset>
        <div class="f-row f-2">
          <label class="f"><span>연락처 <em>필수</em></span><input name="phone" type="tel" inputmode="tel" required placeholder="010-1234-5678" autocomplete="tel"></label>
          <label class="f"><span>이름 <em>선택</em></span><input name="name" placeholder="예: 김민수" autocomplete="name"></label>
        </div>
        <div class="f-row f-2 f-stack-m">
          <label class="f"><span>인성 프로그램</span><select name="insung"><option>처음이에요</option><option>다른 회사에서 쓰는 중</option><option>예전에 써 봤어요</option></select></label>
          <label class="f"><span>활동 지역 <em>선택</em></span><input name="area" maxlength="40" placeholder="예: 성동구, 경기 남부" autocomplete="off"></label>
        </div>
        <label class="f"><span>문의 내용 <em>선택</em></span><textarea name="memo" rows="2" placeholder="예: 평일 낮에만 하고 싶어요, 노란 번호판 있어요"></textarea></label>
        <label class="hp" aria-hidden="true">홈페이지<input name="website" tabindex="-1" autocomplete="off"></label>
        <label class="chk agree"><input type="checkbox" name="agree" required><span><b>[필수]</b> 개인정보 수집·이용 동의 — 연락처·이름·차량·인성 사용 경험·활동 지역·문의 내용을 기사 가입 절차와 교육 안내 연락에만 쓰고 접수일로부터 1년 뒤 지웁니다. 동의하지 않으면 카카오톡이나 전화(${SITE.phone})로 문의해 주세요. <a href="${u('privacy/')}#p10" target="_blank" rel="noopener">자세히</a></span></label>
        <p class="lead-msg" role="alert" hidden></p>
        <button class="btn btn-signal btn-block" type="submit">가입 상담 신청하기${ico('arrow')}</button>
      </form>
    </div></section>`,
    `<section class="sec" id="faq"><div class="wrap faq-grid"><div class="sec-hd sec-hd-left"><p class="eyebrow">FAQ</p><h2>기사 가입 자주 묻는 질문</h2><p class="sec-lead">더 궁금한 점은 카카오톡 채널 ‘퀵서비스다’로 물어보세요.</p></div><div>${faqList(RECRUIT_FAQ, { id: 'faq-recruit' })}</div></div></section>`,
  ].join('\n');
}

// ── FAQ 전체 ────────────────────────────────────────
// 분류별 제목(h2)으로 묶고, 맨 위에 가장 많이 찾는 답을 표로 먼저 보여 준다(검색으로 바로 들어오는 화면)
const FAQ_GROUPS = [
  { cat: 'fare', h: '퀵서비스 요금·할증·취소 비용' },
  { cat: 'order', h: '퀵 부르는 법과 걸리는 시간' },
  { cat: 'vehicle', h: '보낼 수 있는 크기·무게와 차량' },
  { cat: 'intercity', h: '지방퀵·KTX·고속버스·제주' },
  { cat: 'pay', h: '착불·카드 결제·세금계산서' },
];
export function faqPageBody(u) {
  const crumbs = [{ name: '홈', href: '' }, { name: '자주 묻는 질문', href: 'faq/' }];
  const fare = id => won(START_FARES.find(f => f.id === id).from);
  const quick = [
    ['요금', `오토바이 ${fare('moto')}, 다마스 ${fare('damas')}, 1톤 용달 ${fare('truck')}, 지방 연계 ${fare('ktx')}부터(${SITE.vat})`, '#q-fare-from'],
    ['할증', '평일 18시 이후, 주말 16시 이후, 눈·비 등 기상 악화, 대기 20분 이상', '#q-surcharge'],
    ['취소', `기사 도착 전 무료, 도착 후 ${FARE_RULES.cancel.filter(c => c.v).map(c => `${c.k} ${won(c.v)}`).join(', ')}`, '#q-cancel'],
    ['왕복', '두 배가 아니라 적용 요금의 90% 기준(오토바이·다마스·라보)', '#q-round'],
    ['시간', `픽업 ${MOTO_TIME[0].v}, 근거리 ${MOTO_TIME[1].v}, 단거리 ${MOTO_TIME[2].v}, 장거리 ${MOTO_TIME[3].v}`, '#q-order-time'],
    ['크기·무게', '오토바이 세 변 합 150cm·25kg, 다마스 350kg 미만, 라보 450kg 미만', '#q-size-limit'],
    ['결제', '카드(전화 후 온라인 접수), 계좌이체, 현금, 착불, 세금계산서', '#q-pay'],
  ];
  return [
    subHero({}, u, { eyebrow: 'FAQ', h1: '퀵서비스 자주 묻는 질문', lead: `퀵서비스 요금 계산, 할증이 붙는 시간, 취소 수수료, 왕복 요금, 착불과 카드 결제까지 ${FAQ.length}가지 질문에 답했습니다. 찾는 말이 있으면 아래 검색 칸에 넣어 보세요.`, crumbs }),
    `<section class="sec sec-tight" aria-labelledby="faqQuick"><div class="wrap wrap-narrow">
      <h2 class="h-sub" id="faqQuick">가장 많이 찾는 답부터</h2>
      <table class="tbl tbl-qa"><tbody>${quick.map(([k, v, h]) => `<tr><th scope="row"><a href="${h}">${k}</a></th><td>${v}</td></tr>`).join('')}</tbody></table>
      <p class="muted" style="margin-top:10px">${ASOF_LABEL} 기준입니다. 구간별 시작 요금과 타사 비교는 <a class="link-arrow" href="${u('pricing/')}">퀵서비스 요금표${ico('arrow', 'ico-s')}</a></p>
    </div></section>`,
    `<section class="sec sec-faq-all" aria-label="질문 목록"><div class="wrap wrap-narrow">
      <label class="faq-find">${ico('search', 'ico-s')}<input type="search" id="faqFind" placeholder="질문 찾기 (예: 착불, 야간, 다마스, 부산)" autocomplete="off" aria-label="질문 찾기"></label>
      <div class="chips" role="toolbar" aria-label="질문 분류">${FAQ_CATS.map((c, i) => `<button type="button" class="chip${i ? '' : ' on'}" data-faq-cat="${c.id}" aria-pressed="${i ? 'false' : 'true'}">${c.name}</button>`).join('')}</div>
      <div class="faq-groups" id="faqAll">${FAQ_GROUPS.map(g => `<section class="faq-group" aria-labelledby="fg-${g.cat}"><h2 class="h-sub" id="fg-${g.cat}">${g.h}</h2>${faqList(FAQ.filter(f => f.cat === g.cat), { id: 'fq-' + g.cat, cta: true, anchor: true })}</section>`).join('')}</div>
      <p class="faq-none" id="faqNone" hidden>맞는 질문이 없습니다. <a href="tel:${SITE.tel}">${SITE.phone}</a>로 물어보시면 바로 답해 드립니다.</p>
    </div></section>`,
    ctaBand(u, '여기 없는 질문은 전화로 바로 답해 드립니다.'),
  ].join('\n');
}

// ── 약관·방침 ───────────────────────────────────────
const CIRCLED = /(?=[①②③④⑤⑥⑦⑧⑨⑩⑪⑫])/;
const paras = t => t.split(CIRCLED).map(s => s.trim()).filter(Boolean).map(s => `<p>${esc(s)}</p>`).join('');
export function privacyBody(u, raw) {
  const H = ['1. 개인정보의 처리 목적', '2. 개인정보처리 위탁', '3. 정보주체의 권리,의무 및 그 행사방법', '4. 처리하는 개인정보의 항목', '5. 개인정보 자동 수집 장치의 설치∙운영 및 거부에 관한 사항', '6. 개인정보의 파기', '7. 개인정보의 안전성 확보 조치', '8. 개인정보 보호책임자', '9. 개인정보 처리방침 변경'];
  const text = raw.replace(/http:\/\/퀵서비스다\.com\//g, SITE.url.replace('xn--2j1bs9sn9b30bc55a', '퀵서비스다'));
  const tocStart = text.indexOf(H[0]);
  const intro = text.slice(0, tocStart).trim();
  let pos = text.indexOf(H[0], tocStart + H[0].length);
  const secs = H.map((h, i) => {
    const start = text.indexOf(h, pos); const next = i < H.length - 1 ? text.indexOf(H[i + 1], start + h.length) : text.length;
    pos = next; return { h, body: text.slice(start + h.length, next).trim() };
  });
  return legalWrap(u, '개인정보처리방침', 'privacy/', `<p>${esc(intro)}</p><nav class="legal-toc"><ol>${secs.map((s, i) => `<li><a href="#p${i + 1}">${esc(s.h.replace(/^\d+\.\s*/, ''))}</a></li>`).join('')}<li><a href="#p10">홈페이지 문의 접수와 방문 통계</a></li></ol></nav>
    ${secs.map((s, i) => `<h2 id="p${i + 1}">${esc(s.h)}</h2>${paras(s.body.replace(/\s-(?=[가-힣])/g, '\n- ').replace(/ ([가-다])\. /g, '\n$1. ')).replace(/\n/g, '<br>')}`).join('')}

    <h2 id="p10">10. 홈페이지 문의 접수와 방문 통계(퀵서비스다.kr)</h2>
    <p>홈페이지의 요금 문의·기업 월 정산 상담·기사 가입 상담 신청 양식으로 남긴 정보는 아래와 같이 처리합니다.</p>
    <ul>
      <li><b>수집 항목</b> — 요금 문의: [필수] 연락처, 출발지·도착지(동 이름) / [선택] 이름, 보낼 물건·대략 무게·보낼 시간·왕복 여부, 메모. 기업 월 정산 상담: [필수] 회사명, 연락처 / [선택] 담당자 이름, 한 달 예상 이용 금액, 문의 내용. 기사 가입 상담: [필수] 연락처, 운행할 차량 / [선택] 이름, 인성 프로그램 사용 경험, 활동 지역, 문의 내용.</li>
      <li><b>함께 기록되는 정보</b> — 접수한 페이지 주소, 같은 방문의 유입 경로(검색·직접 방문 등), 반복 접수를 막기 위한 접속 정보의 요약값(IP 주소 원문은 저장하지 않습니다).</li>
      <li><b>이용 목적</b> — 요금 안내, 배차 상담, 기업 신용 거래(월 정산) 상담 연락, 기사 가입 절차·교육 안내 연락. 이 밖의 목적으로 쓰지 않습니다.</li>
      <li><b>보유 기간</b> — 접수일로부터 1년이 지나면 지웁니다. 이용자가 삭제를 요청하면 지체 없이 지웁니다.</li>
      <li><b>보관 위치(국외 이전)</b> — 홈페이지 서버를 운영하는 Railway Corp.(미국)의 클라우드 서버에 접수할 때 전송되어 보관됩니다. 새 문의 알림을 켠 경우 접수 내용이 알림 메신저로 함께 전달됩니다.</li>
      <li><b>동의를 거부할 권리</b> — 동의하지 않을 수 있으며, 이 경우 전화(${SITE.phone})나 카카오톡 채널로 문의하실 수 있습니다.</li>
      <li><b>방문 통계</b> — 홈페이지는 쿠키 없이 브라우저 탭마다 임시 번호를 만들어 유입 경로, 본 페이지, 문의 버튼 클릭만 기록합니다(IP 주소 저장 없음). 이와 별도로 Google 애널리틱스와 네이버 애널리틱스가 각 회사의 쿠키로 방문 통계를 수집하며, 브라우저 설정에서 쿠키를 거부할 수 있습니다.</li>
    </ul>
    <p class="muted">10항 추가: 2026년 11월 30일 · 기사 가입 상담 추가: 2026년 12월 2일</p>
    <p class="muted">시행일자: 2021년 10월 14일(Ver 1.0)</p>`);
}
export function termsBody(u, raw) {
  const parts = raw.split(/(?=제\s?\d+\s?장\s)|(?=제\s?\d+\s?조\s?\()/).map(s => s.trim()).filter(Boolean);
  const html = parts.map(p => {
    const ch = p.match(/^(제\s?\d+\s?장\s[^제]+?)\s*$/) || p.match(/^(제\s?\d+\s?장\s[가-힣\s]+?)(?=\s제|$)/);
    if (/^제\s?\d+\s?장/.test(p)) return `<h2>${esc(p)}</h2>`;
    const m = p.match(/^(제\s?\d+\s?조\s?\([^)]+\))\s*([\s\S]*)$/);
    return m ? `<h3>${esc(m[1])}</h3>${paras(m[2])}` : paras(p);
  }).join('');
  return legalWrap(u, '이용약관(이륜차 퀵서비스)', 'terms/', html);
}
function legalWrap(u, title, href, inner) {
  const crumbs = [{ name: '홈', href: '' }, { name: title, href }];
  return `<section class="sub-hero sub-hero-plain"><div class="wrap"><nav class="crumbs" aria-label="현재 위치"><ol>${crumbs.map((c, i) => i < crumbs.length - 1 ? `<li><a href="${u(c.href)}">${c.name}</a></li>` : `<li aria-current="page">${c.name}</li>`).join('')}</ol></nav><h1>${title}</h1></div></section>
  <section class="sec"><div class="wrap wrap-narrow legal prose">${inner}</div></section>`;
}

// ── 블로그 ──────────────────────────────────────────
export function blogIndex(u, posts, cats, naver = []) {
  const crumbs = [{ name: '홈', href: '' }, { name: '물류 가이드', href: 'blog/' }];
  const first = posts.slice(0, 9);
  return [
    `<section class="sub-hero sub-hero-plain"><div class="wrap"><nav class="crumbs" aria-label="현재 위치"><ol>${crumbs.map((c, i) => i < crumbs.length - 1 ? `<li><a href="${u(c.href)}">${c.name}</a></li>` : `<li aria-current="page">${c.name}</li>`).join('')}</ol></nav>
    <p class="eyebrow">물류 가이드</p><h1>보내기 전에 알아 두면 좋은 것</h1><p class="lead">퀵 요금, 차량 고르는 법, 지방 당일 배송, 기업 물류까지. 접수 현장에서 자주 받는 질문과 실제 배송 사례를 글로 정리합니다.</p></div></section>`,
    `<section class="sec" aria-labelledby="postListH"><div class="wrap">
      <h2 class="sr-only" id="postListH">글 목록</h2>
      <div class="chips" role="toolbar" aria-label="글 분류"><button type="button" class="chip on" data-blog-cat="all" aria-pressed="true">전체 <span>${posts.length}</span></button>${cats.map(c => { const n = posts.filter(p => p.category === c).length; return n ? `<button type="button" class="chip" data-blog-cat="${esc(c)}" aria-pressed="false">${esc(c)} <span>${n}</span></button>` : ''; }).join('')}</div>
      <div class="post-grid" id="postGrid" data-total="${posts.length}">${first.map(p => postCard(p, u).replace('<article class="post-card reveal">', `<article class="post-card reveal" data-cat="${esc(p.category)}">`)).join('')}</div>
      ${posts.length > first.length ? `<div class="more-wrap"><button class="btn btn-line" type="button" id="moreBtn" data-src="${u('blog/posts.json')}">글 더 보기${ico('down')}</button></div>` : ''}
    </div></section>`,
    `<section class="sec" aria-labelledby="allPostsH"><div class="wrap"><div class="sec-hd sec-hd-row"><div><p class="eyebrow">전체 글</p><h2 id="allPostsH">분류별 전체 글 목록</h2></div><span class="all-count">총 ${posts.length}편</span></div>
      ${cats.map(c => { const list = posts.filter(p => p.category === c); return list.length ? `<h3 class="all-cat">${esc(c)} <span>${list.length}</span></h3><ul class="nb-list all-list">${list.map(p => `<li><a href="${u('blog/' + p.slug + '/')}"><span>${esc(p.title)}</span><time datetime="${p.date}">${kdate(p.date)}</time></a></li>`).join('')}</ul>` : ''; }).join('')}
    </div></section>`,
    naver.length ? `<section class="sec sec-soft" aria-labelledby="naverH"><div class="wrap"><div class="sec-hd sec-hd-row"><div><p class="eyebrow">네이버 블로그</p><h2 id="naverH">네이버 블로그 새 글</h2></div><a class="link-arrow" href="${SITE.naverBlog}" target="_blank" rel="noopener">블로그 바로가기${ico('arrow', 'ico-s')}</a></div>
      <ul class="nb-list">${naver.map(n => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener"><span>${esc(n.title)}</span><time datetime="${n.date}">${kdate(n.date)}</time></a></li>`).join('')}</ul></div></section>` : '',
    ctaBand(u),
  ].join('\n');
}

export function blogPost(u, p) {
  const crumbs = [{ name: '홈', href: '' }, { name: '물류 가이드', href: 'blog/' }, { name: p.title, href: `blog/${p.slug}/` }];
  const rel = p.related;
  const svc = SERVICES.find(s => s.id === p.service) || null;
  return `<div class="read-bar" aria-hidden="true"><span id="readBar"></span></div>
<article class="post">
  <header class="post-hd"><div class="wrap wrap-narrow">
    <nav class="crumbs" aria-label="현재 위치"><ol>${crumbs.slice(0, 2).map(c => `<li><a href="${u(c.href)}">${c.name}</a></li>`).join('')}<li aria-current="page">${esc(p.category)}</li></ol></nav>
    <p class="post-cat">${ico(catIcon(p.category), 'ico-s')}${esc(p.category)}</p>
    <h1>${esc(p.title)}</h1>
    <p class="post-desc">${esc(p.description)}</p>
    <figure class="post-figure photo-plate${p.image.fit === 'cover' ? ' fit-cover' : ''}">${photo(u, p.image.file, p.image.alt, { priority: true })}</figure>
    <div class="post-meta"><span>${esc(p.author || '퀵서비스다 운영팀')}</span><time datetime="${p.date}">${kdate(p.date)}</time><span>${p.minutes}분 읽기</span><button class="btn btn-text btn-sm" type="button" data-share>${ico('share', 'ico-s')}공유</button></div>
  </div></header>
  <div class="wrap post-grid-wrap">
    ${p.toc.length >= 3 ? `<nav class="post-toc" aria-label="글 목차"><p>목차</p><ol>${p.toc.map(t => `<li><a href="#${t.id}">${esc(t.t)}</a></li>`).join('')}</ol></nav>` : '<div></div>'}
    <div class="post-body prose">
      ${p.html}
      ${p.faq.length ? `<section class="post-faq" aria-labelledby="pfq"><h2 id="pfq">자주 묻는 질문</h2>${faqList(p.faq.map(f => ({ q: f.q, a: f.a, cat: 'x' })), { id: 'pf' })}</section>` : ''}
      <aside class="post-cta">
        <div><strong>${svc ? svc.name + ', 바로 접수하세요' : '보낼 물건이 있으신가요?'}</strong><p>출발·도착 동과 연락처를 남기시면 상담원이 거리와 차량을 확인해 전화로 확정 요금을 안내합니다. 24시간 접수.</p></div>
        <div class="post-cta-act"><a class="btn btn-signal" href="tel:${SITE.tel}">${ico('phone')}${SITE.phone}</a><button class="btn btn-line" type="button" data-open="modalQuote">${ico('receipt')}요금 문의 남기기</button>${svc ? `<a class="btn btn-text" href="${u(svc.slug)}">${svc.name} 안내</a>` : ''}</div>
      </aside>
      <p class="post-tags">${p.tags.map(t => `<span>#${esc(t)}</span>`).join('')}</p>
    </div>
  </div>
</article>
${rel.length ? `<section class="sec sec-soft"><div class="wrap"><div class="sec-hd sec-hd-row"><div><p class="eyebrow">이어서 읽기</p><h2>관련 글</h2></div><a class="link-arrow" href="${u('blog/')}">전체 글${ico('arrow', 'ico-s')}</a></div><div class="post-grid">${rel.map(x => postCard(x, u)).join('')}</div></div></section>` : ''}
${ctaBand(u)}`;
}

export function notFound(u) {
  return `<section class="sub-hero sub-hero-plain nf"><div class="wrap"><p class="eyebrow">404</p><h1>찾는 페이지가 없습니다</h1><p class="lead">주소가 바뀌었거나 삭제된 페이지입니다. 급한 배송이라면 바로 전화 주세요.</p>
  <p class="sub-hero-cta"><a class="btn btn-signal" href="tel:${SITE.tel}">${ico('phone')}${SITE.phone}</a><a class="btn btn-line" href="${u('')}">홈으로</a></p></div></section>`;
}

// ── 서비스 지역(지역별 퀵서비스) ──────────────────────
export function areaPage(u, posts) {
  const pub = new Map(posts.map(p => [p.slug, p]));
  const crumbs = [{ name: '홈', href: '' }, { name: '서비스 지역', href: 'area/' }];
  const chip = (label, slug, hub) => {
    const p = pub.get(slug) || pub.get(hub);
    return p ? `<li><a class="area-chip" href="${u('blog/' + p.slug + '/')}" title="${esc(p.title)}">${esc(label)}</a></li>` : `<li><span class="area-chip">${esc(label)}</span></li>`;
  };
  const guides = (slugs, hub) => {
    const list = [...new Set([hub, ...slugs])].map(s => pub.get(s)).filter(Boolean);
    return list.length ? `<ul class="area-guides">${list.map(p => `<li><a href="${u('blog/' + p.slug + '/')}">${esc(p.title)}</a></li>`).join('')}</ul>` : '';
  };
  const sections = AREAS.map(a => `
  <section class="sec${a.id === 'incheon' ? ' sec-soft' : ''}" id="${a.id}" aria-labelledby="ar-${a.id}">
    <div class="wrap">
      <div class="sec-hd sec-hd-left"><p class="eyebrow">${a.name} · ${a.unitLabel}</p><h2 id="ar-${a.id}">${a.short}퀵, ${a.unitLabel} 어디서든</h2><p class="sec-lead">${a.lead}</p></div>
      <ul class="area-units" aria-label="${a.short} ${a.unitLabel}">${a.units.map(([n, s]) => chip(areaKw(n) + '퀵', s, a.hub)).join('')}</ul>
      ${guides(a.units.map(x => x[1]).filter(Boolean), a.hub)}
    </div>
  </section>`).join('');
  const cities = `
  <section class="sec" id="nationwide" aria-labelledby="ar-nation">
    <div class="wrap">
      <div class="sec-hd sec-hd-left"><p class="eyebrow">전국 당일 배송</p><h2 id="ar-nation">지방퀵·전국 지역 퀵, 연계배송으로 오늘 받습니다</h2><p class="sec-lead">${INTERCITY.map(m => `${m.short} 연계는 최대 ${m.hours}시간 이내 문전 배송, ${won(m.from)}부터`).join(', ')}입니다(${ASOF_LABEL} 기준, ${SITE.vat}). 큰 짐은 1톤부터 25톤 화물차와 혼적으로 보냅니다.</p></div>
      <ul class="area-units" aria-label="지방 도시">${AREA_CITIES.list.map(([n, s, l]) => chip(l || n + '퀵', s, AREA_CITIES.hub)).join('')}</ul>
      <h3 class="area-sub">고속버스 터미널택배</h3>
      <ul class="area-units" aria-label="터미널택배">${AREA_CITIES.terminals.map(([, s, l]) => chip(l, s)).join('')}</ul>
      ${guides([...AREA_CITIES.list, ...AREA_CITIES.terminals].map(x => x[1]).filter(Boolean), AREA_CITIES.hub)}
      <p class="area-more"><a class="link-arrow" href="${u('services/intercity/')}">연계배송 자세히${ico('arrow', 'ico-s')}</a></p>
    </div>
  </section>`;
  const times = `
  <section class="sec sec-soft" id="time" aria-labelledby="ar-time">
    <div class="wrap wrap-narrow">
      <div class="sec-hd sec-hd-left"><p class="eyebrow">지역 사이 시간과 요금</p><h2 id="ar-time">거리에 따라 걸리는 시간</h2><p class="sec-lead">${FARE_RULES.basis}</p></div>
      <div class="tbl-scroll"><table class="tbl"><thead><tr><th scope="col">구분</th><th scope="col">오토바이 기준</th></tr></thead><tbody>${MOTO_TIME.map(t => `<tr><th scope="row">${t.k}</th><td>${t.v}</td></tr>`).join('')}</tbody></table></div>
      <p class="muted" style="margin-top:12px">${FARE_RULES.surchargeWhen.map(s => s.k).join(', ')}에는 할증이 붙을 수 있습니다. 출발·도착 동을 알려 주시면 확정 요금을 먼저 안내합니다.</p>
    </div>
  </section>`;
  return [
    subHero({}, u, { eyebrow: '서비스 지역', h1: '지역별 퀵서비스 — 서울퀵·인천퀵·경기퀵·지방퀵', lead: `서울 25개 구, 인천 9개 구·2개 군, 경기 31개 시·군 어디서든 오토바이·다마스·라보·화물차를 24시간 접수합니다. 지방은 KTX·고속버스·항공 연계로 오늘 받습니다.`, crumbs,
      aside: `<aside class="spec-card"><div class="spec-big"><span>대표전화 · 24시간</span><strong>${SITE.phone}</strong></div><dl>${[['서울', '25개 구'], ['인천', '9개 구·2개 군'], ['경기', '31개 시·군'], ['지방', 'KTX·고속버스·항공 연계']].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></aside>` }),
    sections, cities, times,
    `<section class="sec" id="faq" aria-labelledby="ar-faq"><div class="wrap faq-grid"><div class="sec-hd sec-hd-left"><p class="eyebrow">FAQ</p><h2 id="ar-faq">지역 퀵, 자주 묻는 질문</h2></div><div>${faqList(AREA_FAQ.map(f => ({ ...f, cat: 'x' })), { id: 'faq-area' })}</div></div></section>`,
    ctaBand(u, '어느 동에서 어느 동으로 보내시나요? 동 이름만 알려 주시면 요금이 나옵니다.'),
  ].join('\n');
}
