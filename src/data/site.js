// 단지 배치 데이터. 모두 공식 단지배치도·동 배치 그림 비례로 환산한 미터값 [추정]
// 세계 좌표: x = 동쪽, z = 남쪽, y = 위. 배치도 1px = 0.22236m (대지면적 17,880㎡ 기준)
import facts from './facts.json' with { type: 'json' };
import { UNITS, K } from './units.js';

const S = 0.22236;
const D = (x, y) => [(x - 560) * S, (y - 470) * S]; // 단지배치도 px
export const V = (x, y) => [x * 0.138975 - 102.29, y * 0.138975 - 71.16]; // 배치도를 1.6배로 키워 읽은 px
export const Q = (x, y) => [(x - 47) * 0.13376 - 94.28, (y - 62) * 0.13376 - 60.7]; // 세대안내의 동 배치 그림 px

export const BOUNDARY = [
  D(136, 197), D(192, 196.6), D(242, 197.7), D(292, 201.2), D(342, 207.5), D(392, 215.5), D(442, 226.8), D(492, 239.7), D(986, 359.5),
  D(942.5, 731), D(872, 726), D(782, 722), D(692, 720.3), D(602, 720.7), D(512, 723.5), D(422, 728), D(332, 735), D(237, 745),
];

// ── 층 높이 ──
export const STOREY = 2.95; // [추정] 필로티 3.25m − 1층 세대 바닥 0.3m
export const B1 = -4.9, B2 = -8.2; // [추정]
export const floorY = (dong, f, unit) => (f >= 2 ? facts.dongs[dong].base2 + (f - 2) * STOREY : f === 1 ? (unit ?? hasFirst(dong) ? 0.3 : 0) : f === -1 ? B1 : B2);
const hasFirst = (dong) => dong === '1703' || dong === '1704';
export const floorName = (f) => (f < 0 ? `지하 ${-f}층` : `${f}층`);

// ── 동 배치 ──
// wing: 막대 한 줄의 왼쪽 앞 모서리와 각도. 막대 안 좌표는 lx = 오른쪽, lz = 앞(남쪽)
// unit.m: n 도면 그대로 / m 좌우 반전 / r 90도 회전 / rm 회전 + 반전
const W = (1074 - 38) * K, P = 0.15; // 59A 폭, 벽을 겹치는 폭
const wing = (kx, ky, deg, shift = 0) => { const [x, z] = Q(kx, ky), r = (deg * Math.PI) / 180; return { x: x + shift * Math.cos(r), z: z + shift * Math.sin(r), r }; };
const n = (a) => ({ m: 'n', a, b: 0 }), m = (a) => ({ m: 'm', a: a + W, b: 0 });
const c1 = (u0, first, dx = 0) => ({ 2: { m: 'r', a: u0 + 2.75, b: 0 }, 1: first === 'A' ? { m: 'rm', a: u0 + 9.0, b: -25.61 } : { m: 'r', a: u0 + 0.3 + dx, b: -12.28 } });
// 코어 모양은 core.js에 있다. flip: 승강기와 계단실의 좌우가 다른 동과 반대 / near: 승강기가 3호 바로 옆에 있어 홀과 1호가 오른쪽으로 2.6m 물러난 모양

export const DONGS = {
  1701: {
    wings: [wing(1005, 714, 35)],
    units: { 4: [0, n(0)], 3: [0, m(W - P)], ...on(0, c1(2 * W - P, 'B', 2.6)) },
    cores: [{ id: 1, w: 0, u: 2 * W - P, lines: [1, 2], top: 9, near: true }, { id: 2, w: 0, u: W - P / 2, lines: [3, 4], top: 14 }],
    first: { 1: '그로잉센터', 3: '관리사무소' },
  },
  1702: {
    wings: [wing(829, 288, 35)],
    units: { 5: [0, n(0)], 4: [0, m(W - P)], 3: [0, n(2 * W - 2 * P)], ...on(0, c1(3 * W - 2 * P)) },
    cores: [{ id: 1, w: 0, u: 3 * W - 2 * P, lines: [1, 2, 3], top: 29 }, { id: 2, w: 0, u: W - P / 2, lines: [4, 5], top: 26, flip: true }],
    first: { 1: '키즈클럽(어린이집)', 2: '키즈클럽(어린이집)', 5: '시니어클럽(경로당)' },
  },
  1703: {
    wings: [wing(424, 259, 35), wing(231, 261, 0, -0.6)],
    units: { 3: [0, n(0)], ...on(0, c1(W)), 5: [1, n(0)], 4: [1, m(W - P)] },
    cores: [{ id: 1, w: 0, u: W, lines: [1, 2, 3], top: 29 }, { id: 2, w: 1, u: W - P / 2, lines: [4, 5], top: 26 }],
    first: { 2: '게스트하우스/커뮤니티 카페', 4: 'unit', 5: 'unit' },
  },
  1704: {
    wings: [wing(520, 741, 35), wing(328, 772, -9, -0.6)],
    units: { 3: [0, n(0)], ...on(0, c1(W, 'A')), 5: [1, n(0)], 4: [1, m(W - P)] },
    cores: [{ id: 1, w: 0, u: W, lines: [1, 2, 3], top: 13, alt: true }, { id: 2, w: 1, u: W - P / 2, lines: [4, 5], top: 17 }],
    first: { 4: 'unit', 5: 'unit' },
  },
};
function on(w, o) { return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [w, v]])); }
export const DONG_IDS = Object.keys(DONGS);

// 코어마다 승강로와 계단실이 선 네모 [x0, z0, x1, z1, 홀과 맞닿은 쪽]. x는 코어 가운데(u)에서 잰 값
export const shaftRects = (c) => (c.id === 1 ? [c.near ? [-0.2, -13.95, 2.35, -8.75, 'e'] : [-2.55, -14.1, 0.05, -8.75, 'e'], [0.26, -6.55, 2.72, -0.8, 'n']] : [[-4.1, -14.45, -0.6, -12.3, ''], [-4.1, -12.3, -0.8, -8.8, ''], [1.4, -12.45, 4.1, -8.8, 'w']].map(([a, b, d, e, s]) => (c.flip ? [-d, b, -a, e, s && 'e'] : [a, b, d, e, s])));

// 막대 안 좌표 ↔ 세계 좌표
export const toWorld = (w, lx, lz) => { const c = Math.cos(w.r), s = Math.sin(w.r); return [w.x + lx * c - lz * s, w.z + lx * s + lz * c]; };
export const toWing = (w, x, z) => { const c = Math.cos(w.r), s = Math.sin(w.r), dx = x - w.x, dz = z - w.z; return [dx * c + dz * s, -dx * s + dz * c]; };
// 세대 안 좌표(ux, uz) → 막대 안 좌표
export const unitToWing = (p, ux, uz) => (p.m === 'n' ? [p.a + ux, p.b + uz] : p.m === 'm' ? [p.a - ux, p.b + uz] : p.m === 'r' ? [p.a + uz, p.b - ux] : [p.a + uz, p.b + ux]);
export const wingToUnit = (p, lx, lz) => (p.m === 'n' ? [lx - p.a, lz - p.b] : p.m === 'm' ? [p.a - lx, lz - p.b] : p.m === 'r' ? [p.b - lz, lx - p.a] : [lz - p.b, lx - p.a]);

export function unitInfo(dong, line) {
  const [w, p] = DONGS[dong].units[line], [type, lo, hi] = facts.dongs[dong].lines[line];
  return { dong: String(dong), line: +line, type, lo, hi, wing: DONGS[dong].wings[w], w, place: p, core: DONGS[dong].cores.find((c) => c.lines.includes(+line)) };
}
// 이 동·층에 있는 호 라인 (타입을 주면 그 타입만)
export const linesAt = (dong, f, type) => Object.entries(facts.dongs[dong].lines).filter(([, [t, lo, hi]]) => f >= lo && f <= hi && (!type || t === type)).map(([l]) => +l);
export const hoName = (f, line) => `${f}${String(line).padStart(2, '0')}호`;

// 세대 외곽선(막대 안 좌표)
export const unitOutline = (type, p) => UNITS[type].outline.map(([x, y]) => unitToWing(p, (x - UNITS[type].o[0]) * K, (y - UNITS[type].o[1]) * K));

// ── 부대시설·조경 (배치도에 나온 것만) ──
export const LAWN = { c: V(728, 490), rx: 15.3, rz: 16.4 }; // 센트럴가든
export const PLAY = { c: V(362, 445), rx: 11.6, rz: 13 }; // 플레이가든
export const TODDLER = { c: V(1306, 448), r: 5.6 }; // 유아놀이터
export const CAFE = { c: V(809, 392), w: 11.4, d: 5.2, r: 0.62 }; // 그린카페
export const RAMP = { x: 15.1, z: 31.6, r: Math.atan2(-24.3, 8.4), len: 31, w: 7, hole: 25 }; // 지하주차장 진입 램프 [경사·길이 추정]
export const SUNKEN = { c: [61.7, 16.2], w: 15.3, d: 10.6, r: 0.56 }; // 선큰 [추정]
export const GATE = { x0: 0.2, x1: 29.7, z0: 48.8, z1: 51.9 };
export const SHOPS = [Q(940, 840), Q(1067, 840), Q(1067, 862), Q(1112, 862), Q(1112, 898), Q(940, 898)];
export const KIDS_STATION = [Q(983, 700), Q(1020, 650), Q(1040, 665), Q(1003, 714)];
export const KIDS_CLUB = [Q(1180, 300), Q(1275, 367), Q(1230, 432), Q(1220, 422), Q(1155, 520), Q(1135, 500)];
// 동에 붙은 1층 부속 건물: [동, 막대 좌표 x0, z0, x1, z1, 높이, 이름, 이름을 앞쪽에 붙이는지]
export const SIDE = [['1701', 17.6, -14.4, 26.3, -8.75, 3.9, '관리사무소', false], ['1702', 3.5, -0.05, 10.2, 3.2, 3.6, '시니어클럽(경로당)', true], ['1702', 3.1, -11.2, 9.1, -8.65, 3.6, '', false]];
export const sidePoly = ([d, x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => toWorld(DONGS[d].wings[0], x, z));
export const GROWING = sidePoly(['1701', 38.73, -25.4, 41.2, -7.45]);
export const RECYCLE = [[...V(212, 325), 0.6], [...V(255, 580), 0.05], [...V(980, 798), 0.05], [...V(1086, 578), 0.6]]; // 재활용품 보관소 [위치 추정]
export const PAVILION = [[...V(719, 248), 0.6], [...V(590, 465), 0.6], [...V(1213, 550), 0.6]];
export const PARASOL = [V(768, 245), V(1268, 562), V(1288, 626)];
export const FIRE = [[370, 320, 0], [664, 310, -62], [930, 435, 35], [1225, 448, -62], [475, 800, -5], [735, 800, -58], [1050, 795, 35], [1300, 815, -62]].map(([x, y, a]) => [...V(x, y), (a * Math.PI) / 180]);

// 보행로: [폭(m), 점들]  — 배치도를 눈으로 따라 그린 값 [추정]
const path = (w, ...p) => [w, p.map(([x, y]) => V(x, y))];
export const PATHS = [
  path(3.2, [192, 128], [198, 215], [202, 290], [240, 335], [240, 420], [243, 500], [285, 548], [303, 600], [286, 660], [283, 718], [305, 775], [370, 806], [470, 812], [560, 812], [620, 832], [680, 862], [735, 830], [775, 760], [790, 700]),
  path(2.6, [192, 130], [330, 132], [334, 165]),
  path(5.6, [268, 326], [420, 322], [500, 366], [576, 402]),
  path(6.4, [716, 214], [676, 290], [610, 392], [548, 488], [492, 566], [432, 610], [310, 632]),
  path(6.2, [690, 250], [800, 335], [880, 398], [968, 462], [1062, 524], [1140, 556]),
  path(4.0, [1140, 556], [1062, 596], [1000, 662], [952, 712], [936, 770]),
  path(6.2, [1132, 552], [1196, 478], [1236, 404]),
  path(4.0, [1236, 404], [1290, 486], [1356, 566], [1384, 642], [1368, 720], [1330, 788], [1290, 846], [1210, 876], [1110, 838], [1010, 768], [936, 780]),
  path(2.8, [716, 214], [770, 200], [840, 214]),
  path(3.0, [545, 160], [512, 210], [548, 236]),
  path(3.0, [842, 212], [905, 268], [930, 262]),
  path(3.0, [1046, 402], [1080, 350], [1108, 376]),
  path(2.4, [492, 566], [560, 600], [640, 648], [700, 636]),
  path(2.4, [612, 500], [560, 506]),
  path(2.4, [612, 392], [652, 402]),
  path(2.4, [640, 604], [636, 646]),
  path(2.0, [1062, 596], [1118, 640], [1150, 690]),
  path(2.4, [1330, 340], [1300, 390], [1236, 404]), // 북동쪽 보행 연결부 쪽
  path(2.4, [1410, 560], [1356, 566]), // 동쪽 보행 연결부
];
export const LINKS = [[...V(905, 190), '북쪽 보행 연결부'], [...V(1392, 562), '동쪽 보행 연결부']]; // 배치도에서 길이 경계와 만나는 곳. 부출입구 여부는 미확인
// 남쪽 16m 도로의 차도 중심선: 배치도의 남쪽 경계선과 나란히 간다. 양 끝은 마지막 기울기로 잇는다
const SOUTH = BOUNDARY.slice(9).reverse();
export const southZ = (x) => { let i = 1; while (i < SOUTH.length - 1 && x > SOUTH[i][0]) i++; const [a, p] = SOUTH[i - 1], [b, q] = SOUTH[i]; return p + ((q - p) * (x - a)) / (b - a) + 8.85; };
export const GYM = [V(505, 556), V(640, 632), V(604, 690), V(470, 612)]; // 주민운동시설(1704동 뒤)

// 빠른 이동 지점: [이름, x, z, 바라보는 각도(도, 0=북 90=동)]
export const SPOTS = {
  gate: ['정문(주출입구)', 9.5, 57.3, 10],
  plaza: ['중앙 광장', ...V(700, 590), 12],
  play: ['어린이 놀이터', ...V(420, 372), 215],
  walk: ['왕숙역까지 걷기', 4, 58.2, 268],
  station: ['왕숙역(예정)', -418, 368, 157, 0.06],
};
