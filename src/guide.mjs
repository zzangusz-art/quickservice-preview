// 홈 「퀵서비스 이용 안내」: 검색으로 들어온 사람이 찾는 답(요금표·부르는 법·차량·지역·할증·결제·포장)을 펼쳐 둔 글로 모은 구역.
// 2026-12-07: 네이버가 블로그 글이 아니라 홈·FAQ를 보여 준다는 실측에 따라 추가. 숫자는 전부 data.mjs에서 만들고, 숨긴 글자는 쓰지 않는다.
import { SITE, START_FARES, FARE_RULES, SMALL_VEHICLES, TRUCKS, INTERCITY, MOTO_TIME, AREAS, AREA_CITIES, CITIES, ASOF_LABEL } from './data.mjs';
import { won, stackTable } from './lib.mjs';
import { ico } from './art.mjs';

const fare = id => won(START_FARES.find(f => f.id === id).from);
const t1 = TRUCKS.find(t => t.id === 't1');
const L1 = t1.len.join('~');

export const GUIDE_TOC = [
  ['g-fare', '요금표'], ['g-how', '부르는 법'], ['g-item', '물건별 차량'], ['g-metro', '서울·인천·경기'],
  ['g-city', '지방퀵'], ['g-add', '할증·추가 요금'], ['g-night', '야간·주말'], ['g-pay', '착불·카드'], ['g-pack', '포장·제한 물품'],
];

// 홈 첫 화면 아래 바로가기
export function guideJump() {
  return `<nav class="gjump" aria-label="퀵서비스 안내 바로가기"><div class="wrap"><span class="gjump-k">바로 찾기</span><ul>${GUIDE_TOC.map(([id, n]) => `<li><a href="#${id}">${n}</a></li>`).join('')}</ul></div></nav>`;
}

// 서울·경기 ↔ 지방 도시: 가장 낮은 시작 요금과 가장 빠른 방법(구간·금액·시간은 INTERCITY에서 만든다)
export function cityTable(u, posts, list) {
  const pub = new Set(posts.map(p => p.slug));
  const row = c => {
    const name = CITIES[c].name, hit = AREA_CITIES.list.find(([n, s, l]) => n === name && s && pub.has(s) && !/용달/.test(l || ''));
    const ways = INTERCITY.filter(m => m.cities.includes(c));
    const fast = ways.reduce((a, b) => (b.hours < a.hours ? b : a)), low = Math.min(...ways.map(w => w.from));
    return `<tr><th scope="row">${hit ? `<a href="${u('blog/' + hit[1] + '/')}">${name}</a>` : name}</th><td>${won(low)}~<br><small>${ways.filter(w => w.from === low).map(w => w.short).join('·')}</small></td><td>최대 ${fast.hours}시간<br><small>${fast.short}</small></td></tr>`;
  };
  return `<table class="tbl tbl-city"><thead><tr><th scope="col">서울·경기 ↔</th><th scope="col">가장 낮은 시작 요금</th><th scope="col">가장 빠른 방법</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>`;
}

export function homeGuide(u, posts) {
  const pub = new Set(posts.map(p => p.slug));
  // 공개된 글만 링크하고, 아직 없으면 글자만 둔다
  const post = (slug, text) => (pub.has(slug) ? `<a href="${u('blog/' + slug + '/')}">${text}</a>` : text);
  const page = (href, text) => `<a href="${u(href)}">${text}</a>`;
  const [moto, damas, labo] = SMALL_VEHICLES;
  const [ktx, bus, air] = INTERCITY;
  const area = id => AREAS.find(a => a.id === id);

  return `<section class="sec guide" id="guide-all" aria-labelledby="gTitle">
  <div class="wrap">
    <div class="sec-hd sec-hd-left">
      <p class="eyebrow">퀵서비스 이용 안내</p>
      <h2 id="gTitle">퀵서비스 요금부터 부르는 법까지</h2>
      <p class="sec-lead">처음 부르시는 분이 많이 찾는 내용을 순서대로 적었습니다. 금액은 ${ASOF_LABEL} 기준 시작 요금이고 ${SITE.vat}입니다. 확정 요금은 접수할 때 먼저 말씀드립니다.</p>
    </div>
    <div class="prose-grid">
    <div class="prose">
      <h3 id="g-fare">퀵서비스 요금표</h3>
      <p>퀵서비스 요금은 <strong>출발 동과 도착 동 사이의 거리, 그리고 차량</strong>으로 정해집니다. 아래는 차량별 시작 요금과 실을 수 있는 한도입니다.</p>
      ${stackTable(['서비스', '시작 요금', '실을 수 있는 한도', '걸리는 시간'], [
        [page('services/motorcycle/', '오토바이 퀵'), `${fare('moto')}~`, `${moto.size}, ${moto.max}`, `픽업 ${MOTO_TIME[0].v}, 근거리 ${MOTO_TIME[1].v}`],
        [page('services/damas-labo/', '다마스 퀵'), `${fare('damas')}~`, `${damas.max}, ${damas.size}`, '거리에 따라 접수 때 안내'],
        [page('services/damas-labo/', '라보 퀵'), '오토바이 기본요금 + 15,000원', `${labo.max}, 길거나 키가 큰 짐`, '거리에 따라 접수 때 안내'],
        [page('services/truck/', '1톤 용달'), `${fare('truck')}~`, `적재함 폭 ${t1.w}cm, 길이 ${L1}cm`, '거리에 따라 접수 때 안내'],
        ...[ktx, bus, air].map(m => [page('services/intercity/', m.short + ' 연계'), `${won(m.from)}~`, '무게·치수를 듣고 확인', `문 앞까지 최대 ${m.hours}시간`]),
      ])}
      <p>같은 구간이라도 급하게 바로 출발하는 급송은 거리 요금 정가가 적용되고, 오늘 중에만 도착하면 되는 물건은 최소 요금으로 배차합니다. 왕복은 두 배가 아니라 적용 요금의 90%를 기준으로 계산합니다(오토바이·다마스·라보). 도시별 금액과 다른 업체 공개 요금 비교는 ${page('pricing/', '퀵서비스 요금표 전체')}에 있습니다.</p>

      <h3 id="g-how">퀵서비스 부르는 법</h3>
      <p>전화나 카카오톡으로 세 가지만 알려 주시면 됩니다.</p>
      <ol class="steps-num">
        <li><strong>어디서 어디로</strong> — 동 이름까지 알려 주세요. ‘강남구’보다 ‘역삼동’이라고 하시면 금액이 바로 나옵니다. 건물 이름과 층, 건네줄 분과 받을 분의 연락처가 있으면 더 빠릅니다.</li>
        <li><strong>무엇을</strong> — 종류와 개수, 대략적인 크기와 무게입니다. 10kg이 넘으면 무게를, 큰 짐은 가로·세로·높이를 함께 말씀해 주세요. 이 정보로 차를 정합니다.</li>
        <li><strong>언제까지</strong> — 지금 바로인지, 오늘 중이면 되는지, 날짜를 정해 예약할지 알려 주세요.</li>
      </ol>
      <p>확정 요금을 듣고 동의하시면 가까운 기사를 배차합니다. 접수는 대표전화 <a href="tel:${SITE.tel}">${SITE.phone}</a>, <a href="${SITE.kakaoChat}" target="_blank" rel="noopener">카카오톡 채널</a>, <a href="${SITE.order}" target="_blank" rel="noopener">온라인 접수</a>로 24시간 받고, 지방으로 가는 KTX·고속버스·항공 연계만 전화로 받습니다. 처음이라면 ${post('how-to-order-quick', '퀵 접수 방법을 자세히 적은 글')}을 먼저 보셔도 좋습니다.</p>

      <h3 id="g-item">보내는 물건에 맞는 차 고르기</h3>
      <p>오토바이에 실리는지부터 봅니다. <strong>세 변을 더해 150cm, 25kg 이하</strong>면 오토바이가 가장 빠르고 저렴합니다. 넘으면 다마스, 라보, 1톤 순서로 커집니다.</p>
      ${stackTable(['보내는 물건', '맞는 차', '알려 줄 것'], [
        [post('document-quick', '서류·계약서'), '오토바이', '받는 분 이름, 꼭 도착해야 하는 시각'],
        [post('flower-cake-quick', '꽃다발·케이크'), '오토바이', '상자 크기, 받아야 하는 시각'],
        ['샘플·부품·노트북', '오토바이', '크기와 무게, 50만 원이 넘으면 물건 가액'],
        ['화분·가전·상자 여러 개', page('services/damas-labo/', '다마스'), '상자 개수와 무게(350kg 미만, 라면 상자 약 20개)'],
        ['화환·긴 자재·장롱', post('labo-quick-when', '라보'), '가장 긴 변의 길이, 비 예보'],
        ['가구와 짐이 많을 때', page('services/truck/', '1톤 용달'), '가장 긴 가구의 길이, 계단 작업이 있는지'],
        ['파레트·공장 화물', '2.5톤 이상, 윙바디·리프트', '파레트 장수, 지게차가 있는지'],
        ['냉동·냉장 식품', '냉동탑차', '지켜야 하는 온도'],
      ])}
      <p>차종마다 적재함 폭·길이·높이는 ${page('vehicles/', '화물차 적재함 크기표')}에 정리했습니다. 크기와 무게를 넣으면 맞는 차를 골라 주는 ${page('vehicles/#recommend', '차량 추천 도구')}도 있습니다.</p>

      <h3 id="g-metro">서울퀵·인천퀵·경기퀵 요금과 시간</h3>
      <p>서울·인천·경기는 전 지역에서 부를 수 있습니다. 오토바이는 배차 뒤 보통 ${MOTO_TIME[0].v} 안에 물건을 받으러 가고, 받은 뒤에는 근거리 ${MOTO_TIME[1].v}, 단거리 ${MOTO_TIME[2].v}, 장거리 ${MOTO_TIME[3].v}이 걸립니다.</p>
      <h4>${post(area('seoul').hub, '서울퀵')}</h4>
      <p>서울 ${area('seoul').unitLabel} 어디서든 받습니다. 서류나 작은 상자는 오토바이로 ${fare('moto')}부터, 상자가 많거나 큰 짐은 다마스로 ${fare('damas')}부터 보냅니다. 요금은 구 이름이 아니라 동과 동 사이의 거리로 정해집니다. ${[['gangnam-seocho-quick', '강남·서초'], ['yeouido-yeongdeungpo-quick', '여의도'], ['seongsu-quick', '성수'], ['jongno-junggu-quick', '종로·중구']].filter(([s]) => pub.has(s)).map(([s, n]) => post(s, n + ' 퀵')).join(', ')}처럼 자주 찾는 지역은 글로 따로 정리해 두었습니다.</p>
      <h4>${post(area('incheon').hub, '인천퀵')}</h4>
      <p>인천 ${area('incheon').unitLabel}에서 서울·경기로, 반대로 서울·경기에서 인천으로 가는 물건을 받습니다. 인천과 서울 사이는 장거리로 계산되는 경우가 많으니 마감이 있는 물건은 여유를 두고 접수해 주세요. 섬 지역은 갈 수 있는지 접수할 때 확인합니다.</p>
      <h4>${post(area('gyeonggi').hub, '경기퀵')}</h4>
      <p>경기 ${area('gyeonggi').unitLabel} 전 지역을 오토바이와 다마스·라보, 1톤부터 25톤 화물차로 연결합니다. 같은 경기도 안에서도 거리 차이가 커서 출발 동과 도착 동을 함께 알려 주셔야 금액이 정확합니다. 시·군별 안내는 ${page('area/', '지역별 퀵서비스')}에서 볼 수 있습니다.</p>

      <h3 id="g-city">지방퀵, 서울에서 부산·대구·제주까지</h3>
      <p>작은 짐을 지방으로 보낼 때는 차를 통째로 부르지 않습니다. 기사가 문 앞에서 받아 <strong>KTX·고속버스·항공편</strong>에 싣고, 도착한 곳의 협약 업체가 받는 분 주소까지 전합니다. 보내는 분도 받는 분도 역이나 터미널에 나가지 않습니다.</p>
      ${cityTable(u, posts, ['busan', 'daegu', 'daejeon', 'gwangju', 'ulsan', 'iksan', 'jeju'])}
      <p>${FARE_RULES.intercitySurcharge} 열차나 버스에 싣기 어려운 큰 화물은 1톤부터 25톤 화물차로 보내고, 먼 지역은 현지 차량이나 혼적으로 운송비를 줄입니다. 방법별 차이는 ${page('services/intercity/', '지방퀵·전국퀵 안내')}에 있습니다.</p>

      <h3 id="g-add">할증과 추가 요금이 붙는 경우</h3>
      <div class="tbl-scroll"><table class="tbl"><thead><tr><th scope="col">항목</th><th scope="col">기준</th></tr></thead><tbody>
        ${FARE_RULES.surchargeWhen.map(s => `<tr><th scope="row">${s.v}</th><td>${s.k}</td></tr>`).join('')}
        <tr><th scope="row">과적 요금</th><td>오토바이로 보내는 물건이 라면 상자(세 변 합 약 1m)보다 크면 5,000원</td></tr>
        <tr><th scope="row">취소 수수료</th><td>기사 도착 전 무료, 도착 후 ${FARE_RULES.cancel.filter(c => c.v).map(c => `${c.k} ${won(c.v)}`).join(', ')}</td></tr>
        <tr><th scope="row">두 곳 이상</th><td>경유는 구간 요금을 이어서, 각각 편도는 구간마다 따로 계산</td></tr>
      </tbody></table></div>
      <p>할증 금액은 거리와 차량에 따라 달라서 표에 숫자로 적지 않았습니다. 접수할 때 확정 요금 안에 할증이 들어갔는지까지 말씀드립니다. 할증을 피하는 요령은 ${post('quick-surcharge-guide', '퀵 할증 줄이는 방법')}을 참고하세요.</p>

      <h3 id="g-night">24시간 퀵 — 야간과 주말에 부를 때</h3>
      <p>새벽이든 일요일이든 접수 방법은 낮과 같습니다. 달라지는 것은 두 가지입니다. 평일 18시, 주말 16시 이후에는 할증이 붙을 수 있고, 밤에는 받는 분이 전화를 받지 못하거나 건물 문이 잠겨 있을 수 있습니다. 받는 분께 도착 예정 시각을 미리 알리고, 직접 받기 어려우면 맡겨 둘 곳을 정해 접수할 때 함께 알려 주세요. 아주 급한 물건은 긴급·급송 전문 기사를 배차하며 추가 요금이 있습니다. ${[['quick-24-hour-night', '야간 퀵 안내'], ['urgent-express-quick', '급송 퀵 접수 요령']].filter(([s]) => pub.has(s)).map(([s, n]) => post(s, n)).join(', ')}도 함께 보세요.</p>

      <h3 id="g-pay">착불·카드 결제·세금계산서</h3>
      <ul>
        <li><strong>착불</strong>: 접수할 때 말씀해 주시고, 받는 분께 금액을 미리 알려 동의를 받아 두세요. 받는 분은 기사에게 현금이나 바로 계좌이체로 냅니다.</li>
        <li><strong>카드</strong>: 콜센터에 전화한 뒤 온라인으로 접수해 신용카드로 결제합니다. 현장에서 기사에게 카드로 낼 수는 없습니다.</li>
        <li><strong>계좌이체·현금</strong>: 보내는 분이 먼저 내거나 현장에서 바로 낼 수 있습니다.</li>
        <li><strong>세금계산서</strong>: 발행합니다. 월 50만 원 이상 쓰는 사업자는 ${page('business/', '기업 월 정산')}으로 한 달 이용액을 모아 낼 수 있습니다.</li>
      </ul>

      <h3 id="g-pack">퀵 보낼 때 포장과 받지 않는 물건</h3>
      <p>포장은 보내는 분이 해 주셔야 합니다. 서류는 봉투 입구를 붙이고, 깨지기 쉬운 물건은 상자 안에서 흔들리지 않게 빈틈을 채워 주세요. 오토바이는 지붕이 없으니 비 오는 날에는 비닐로 한 번 더 싸는 편이 안전합니다. 물건 가액을 배송장에 적으면 그 금액이 손해배상 기준이 되고, 적지 않으면 이용약관에 따라 50만 원 한도가 적용됩니다.</p>
      <p>화약·인화물질 같은 위험물, 현금과 유가증권, 살아 있는 동물은 이용약관에 따라 받지 않을 수 있습니다. 그 밖에 궁금한 점은 ${page('faq/', '퀵서비스 자주 묻는 질문')}에서 찾아보시거나 <a href="tel:${SITE.tel}">${SITE.phone}</a>로 물어봐 주세요.</p>
    </div>
    <nav class="toc-side" aria-label="이용 안내 목차"><p>이용 안내</p>${GUIDE_TOC.map(([id, n]) => `<a href="#${id}">${n}</a>`).join('')}<a class="btn btn-signal btn-sm" href="tel:${SITE.tel}">${ico('phone')}${SITE.phone}</a></nav>
    </div>
  </div>
</section>`;
}
