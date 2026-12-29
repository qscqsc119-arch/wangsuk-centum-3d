// 인테리어 옵션 목록. 이름·구성·금액은 입주자모집공고문 9~10쪽 표를 그대로 옮겼다.
// 금액: [59A, 59B, 59C] 만원, 부가가치세 포함·취득세 별도. 글자면 기본이거나 무상, null은 그 타입에서 고를 수 없는 것
export const TYPES = ['A', 'B', 'C'];
export const CATS = [['floor', '바닥·조명'], ['store', '수납·마감'], ['appl', '가전·설비'], ['show', '연출']];
const all = (n) => [n, n, n];

// list가 있으면 하나만 고르는 옵션 [값, 이름, 설명, 금액], 없으면 켜고 끄는 옵션. 첫 번째 값(또는 base)이 기본. pre는 고른 목록에 옵션 이름을 앞에 붙일 것
export const OPTIONS = [
  { id: 'floor', cat: 'floor', name: '바닥', list: [
    ['basic', '강마루', '', '기본'],
    ['vinyl', '륨카펫 6T', '', '무상'],
    ['wide', '바닥마감특화1', '전실 광폭강마루', [55, 55, 50]],
    ['stone', '바닥마감특화2', '거실·주방·복도 에디톤 스톤', [165, 165, 150]],
    ['mix', '바닥마감특화3', '에디톤 스톤 + 침실 광폭강마루', [190, 190, 175]],
  ] },
  { id: 'light', cat: 'floor', name: '거실 조명', list: [
    ['none', '기본 거실등', '사각 LED등 2장', '기본'],
    ['l1', '조명특화1', '우물천장 상하향등 + 아트월 픽쳐레일 조명', [135, 140, 160]],
    ['l2', '조명특화2', '조명특화1 + 실링팬', [170, 175, 195]],
  ] },
  { id: 'wall', cat: 'store', name: '가변형 벽체', list: [
    [true, '분리형', '침실1과 침실2를 나눔', '무상'],
    [false, '통합형', '벽 없이 넓은 방 하나', '무상'],
  ] },
  { id: 'entry', cat: 'store', name: '현관', list: [
    ['none', '기본', '중문 없음'],
    ['e1', '현관특화1', '3연동 슬라이딩 중문', all(140)],
    ['e2', '현관특화2', '중문 + 신발장 브론즈경·하부조명 + 현관창고 도어 패턴·가구판넬 + 에어샤워기·에어브러쉬', [260, 290, 270]],
  ] },
  { id: 'art', cat: 'store', name: '거실 마감', list: [
    ['none', '기본', '포세린타일 아트월 + 벽지'],
    ['a1', '마감특화1', '세라믹타일 아트월', [260, 300, 330]],
    ['a2', '마감특화2', '아트월·복도 벽 세라믹타일 + 현관·거실·주방·복도 시트판넬', [620, 680, 820]],
  ] },
  { id: 'kit', cat: 'store', name: '주방 마감', list: [
    ['none', '기본', '도기질타일 벽 + 인조대리석 상판'],
    ['k1', '주방특화1', '엔지니어드스톤 벽·상판 + 사각 싱크볼·고급 수전·상판 콘센트', [310, 310, 255]],
    ['k2', '주방특화2', '세라믹타일 벽·상판 + 유리 플랩장·하부조명·독립형 후드 + 사각 싱크볼·고급 수전·상판 콘센트', [800, 930, 690]],
  ] },
  { id: 'bar', cat: 'store', name: '주방수납특화', note: '팬트리 자리에 홈바형 수납장', cost: [200, null, null] },
  { id: 'bic', cat: 'store', name: '침실2 붙박이장', note: '슬라이딩 붙박이장', cost: all(200) },
  { id: 'dress', cat: 'store', name: '드레스룸특화', note: '유리 슬라이딩 도어 + 조명형 벽판넬 가구 + 천장형 제습기', cost: [330, 220, 250] },
  { id: 'bath', cat: 'store', name: '욕실특화', note: '욕실1·2 고급 수전·액세서리·복합환풍기 + 욕실2 컬러 샤워부스 프레임', cost: all(210) },
  { id: 'ac', cat: 'appl', name: '시스템에어컨', pre: true, list: [
    ['none', '선택 안 함', '냉매배관만 매립'],
    ['lg2', 'LG 2대', '거실·안방', [400, 430, 370]],
    ['lg4', 'LG 4대', '거실·안방·침실1·침실2', [650, 670, 630]],
    ['ss2', '삼성 2대', '거실·안방', [450, 480, 420]],
    ['ss4', '삼성 4대', '거실·안방·침실1·침실2', [710, 730, 690]],
  ] },
  { id: 'cook', cat: 'appl', name: '쿡탑', list: [
    ['gas', '3구 가스쿡탑', '', '기본'],
    ['ck', '쿠쿠 인덕션', 'CIR-M302FB', all(30)],
    ['ss', '삼성 인덕션', 'NZ63B5056AK', all(100)],
    ['lg', 'LG 인덕션', 'BEI3ANHLBIE', all(100)],
  ] },
  { id: 'oven', cat: 'appl', name: '전기오븐', note: '쿠쿠, 하부 프라이팬 서랍 포함', cost: all(50) },
  { id: 'dish', cat: 'appl', name: '식기세척기', note: '삼성 빌트인', cost: all(110) },
  { id: 'fridge', cat: 'appl', name: '빌트인 냉장고', pre: true, list: [
    ['none', '선택 안 함', '냉장고장만 시공'],
    ['f1', '냉장 + 냉동 + 김치', '키큰장(인출장) 포함', [640, 640, null]],
    ['f2', '냉장 + 냉동 + 김치', '삼성 빌트인', [null, null, 580]],
    ['f3', '냉장 + 냉동', '홈바형 수납장 포함', [550, 550, 500]],
  ] },
  { id: 'furn', cat: 'show', name: '가구와 소품', note: '크기를 가늠하는 예시, 분양 옵션 아님', base: true },
  { id: 'mat', cat: 'show', name: '거실 매트', note: '연출용, 분양 옵션 아님', base: true },
  { id: 'around', cat: 'show', name: '주변 예시 건물', note: '계획 용도와 층수 상한으로 그린 참고용', base: true },
];
const base = (o) => (o.list ? o.list[0][0] : !!o.base);
export const BASE = Object.fromEntries(OPTIONS.map((o) => [o.id, base(o)]));

// 고른 값의 금액(만원). 0 기본·무상, null 그 타입에서 고를 수 없음
export const price = (o, v, type) => { const c = o.list ? o.list.find((q) => q[0] === v)?.[3] : v && o.cost; return Array.isArray(c) ? c[TYPES.indexOf(type)] : 0; };
export const won = (n) => `${n.toLocaleString('ko-KR')}만원`;
export const tagOf = (o, v, type) => { const n = price(o, v, type), c = o.list?.find((q) => q[0] === v)[3]; return n ? won(n) : typeof c === 'string' ? c : ''; }; // 135만원, 기본, 무상
// 그 타입에 없는 것은 기본으로 되돌린 옵션
export const fitOpt = (opt, type) => Object.fromEntries(OPTIONS.map((o) => [o.id, price(o, opt[o.id], type) === null ? base(o) : opt[o.id]]));
// 고른 유상옵션 [이름, 금액]
export const bill = (opt, type) => OPTIONS.map((o) => { const v = opt[o.id], n = o.list?.find((q) => q[0] === v)[1]; return [n ? (o.pre ? `${o.name} ${n}` : n) : o.name, price(o, v, type)]; }).filter((q) => q[1]);
export const total = (rows) => rows.reduce((a, q) => a + q[1], 0);

// 저장해 둔 것이나 링크에서 읽은 것 가운데 목록에 있는 값만 쓴다. 나머지는 기본
export const tidy = (q) => Object.fromEntries(OPTIONS.map((o) => { const v = q?.[o.id]; return [o.id, o.list ? (o.list.find((l) => `${l[0]}` === `${v}`) || o.list[0])[0] : v === undefined ? base(o) : `${v}` === 'true']; }));
// 링크로 보내는 글: 타입과 기본에서 바꾼 옵션만 담는다. 동·호수는 넣지 않고, 연출 묶음은 받는 사람 것을 그대로 둔다
const SENT = OPTIONS.filter((o) => o.cat !== 'show');
// 전후 비교(play/compare.js)에 쓴다. PLAIN 분양 옵션을 모두 기본으로, changed 기본에서 바뀐 옵션, most 그 타입에서 고를 수 있는 가장 비싼 것으로 모두(값이 같으면 앞의 것)
export const PLAIN = Object.fromEntries(SENT.map((o) => [o.id, BASE[o.id]]));
export const changed = (opt, type) => { const q = fitOpt(opt, type); return SENT.filter((o) => q[o.id] !== BASE[o.id]); };
export const most = (type) => Object.fromEntries(SENT.map((o) => [o.id, (o.list ? o.list.map((q) => q[0]) : [false, true]).reduce((m, v) => ((price(o, v, type) || 0) > (price(o, m, type) || 0) ? v : m))]));
export const pack = (opt, type) => { const q = fitOpt(opt, type); return `${new URLSearchParams([['t', type], ...SENT.filter((o) => q[o.id] !== BASE[o.id]).map((o) => [o.id, q[o.id]])])}`; };
export const unpack = (text) => { const q = Object.fromEntries(new URLSearchParams(text)); if (!TYPES.includes(q.t)) return null; const opt = fitOpt(tidy(q), q.t); return { type: q.t, opt: Object.fromEntries(SENT.map((o) => [o.id, opt[o.id]])) }; };
