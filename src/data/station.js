// 왕숙역(예정)과 단지에서 걸어가는 길. 좌표는 site.js와 같은 미터값
// 역이 생기는 것과 지나는 노선 [확인]: 입주자모집공고문 42쪽, 공식 홈페이지 입지 그림, 국토교통부고시 제2024-678호
// 역 자리, 철길, 남북 공원길 [추정]: 공식 입지 그림을 단지 경계에 맞춰 잰 값 (1px = 2.77m)
// 역의 모양 [추정]: 국가철도공단 설계 공모 당선작 정면도(작은 그림 한 장)에서 지붕 곡선, 유리 정면, 2층 높이의 비율을 재서 단순하게 그렸다. 설계 과정에서 바뀔 수 있다
// 옆·뒤·안쪽 모습, 광장, 보도 폭, 가로수, 열차 [연출]. 승강장은 실제(7m×378m)보다 짧게 그렸다
import { ROADS } from './around.js';
import { southZ } from './site.js';

const { hypot, min, max, cos, sin } = Math, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// 지도(ground.js의 curve)와 같은 곡선을 점으로 편다
export const bend = (p, n = 10) => { const o = [p[0]]; let a = p[0]; for (let i = 1; i < p.length - 1; i++) { const c = p[i], b = mix(c, p[i + 1], 0.5); for (let k = 1; k <= n; k++) { const t = k / n; o.push(mix(mix(a, c, t), mix(c, b, t), t)); } a = b; } o.push(p[p.length - 1]); return o; };
const on = (p, k, v) => { const i = p.findIndex((q, j) => j && (p[j - 1][k] - v) * (q[k] - v) <= 0); return mix(p[i - 1], p[i], (v - p[i - 1][k]) / (p[i][k] - p[i - 1][k])); }; // 좌표 k(0 x, 1 z)가 v인 점
export const cut = (p, k, a, b) => [on(p, k, a), ...p.filter((q) => q[k] > a && q[k] < b), on(p, k, b)];
export const off = (p, i, o) => { const a = p[max(0, i - 1)], b = p[min(p.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[i][0] - ((b[1] - a[1]) / l) * o, p[i][1] + ((b[0] - a[0]) / l) * o]; }; // 가는 쪽의 오른쪽으로 o만큼
export const side = (p, o) => p.map((q, i) => off(p, i, typeof o === 'function' ? o(q) : o));
export const steps = (p, gap, fn, at = gap / 2) => { let left = at; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], n = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]; for (; left < n; left += gap) fn(a[0] + u[0] * left, a[1] + u[1] * left, u); left -= n; } }; // 길을 따라 gap마다

export const W25 = cut(bend(ROADS[0][1]), 1, 83.6, 336).reverse(), M30 = cut(bend(ROADS[2][1]), 0, -474, 24); // 서쪽 25m 큰길(남→북, 오른쪽이 동쪽)과 30m 큰길(서→동, 오른쪽이 남쪽)의 가운데
export const flare = ([, z]) => 1 + 0.16 * max(0, 1 - max(0, z - 84) / 24); // 단지 앞은 보도까지 29m로 그려 두어, 거기서부터 25m로 서서히 좁힌다
export const LANE = { w: 9.5, m: 11.5 }; // 차도의 반폭
export const CROSS = M30.findIndex((q) => q[0] > -427.5); // 공원길 앞에서 30m 큰길을 건너는 곳
const GATE = [9.5, southZ(9.5) - 6.6];

// ── 역: u는 철길을 따라 동쪽, v는 남쪽 ──
export const AT = [-400.5, 435.5], TURN = -0.494; // 역 한가운데와 철길의 방향
export const toW = (u, v) => [AT[0] + u * cos(TURN) - v * sin(TURN), AT[1] + u * sin(TURN) + v * cos(TURN)];
export const toL = (x, z) => { const a = x - AT[0], b = z - AT[1]; return [a * cos(TURN) + b * sin(TURN), -a * sin(TURN) + b * cos(TURN)]; };
export const HALL = { u0: -22, u1: 40, v0: -36, v1: 14, back: -13.4, door: [0, 18], stair: 2.6, y: 7.3 }, DECK = { u0: -88, u1: 100, v0: -12, v1: -4, y: 1.1 }, GATES = { u: 2.8, w: 1.55, n: 8, v: -14.6 }, BOARD = [9, -13.6]; // y: 2층 대합실과 승강장의 높이, back: 1층 맞이방의 안쪽 벽
export const LIFT = { u: [-7.2, 4, 14, 25.2], v: [-28, -22], p: [8, 11.4] }; // 계단과 에스컬레이터가 놓인 자리. u는 바깥쪽 위 끝과 가운데 아래 끝(승강장 쪽은 반대), v는 1층에서 2층, p는 2층에서 승강장으로 가는 것(선로에서 떨어진 거리)
// 지붕: MID에서 가장 높고 HALF만큼 떨어지면 승강장 지붕 높이(LID)가 된다. brim은 그 자리에서 지붕의 앞뒤 끝
export const MID = 9, HALF = 63, LID = 5.6, roof = (u) => LID + 6.1 * (1 + cos(Math.PI * min(1, Math.abs(u - MID) / HALF))), brim = (u) => { const t = max(0, min(1, (Math.abs(u - MID) - 31) / 25)), k = t * t * (3 - 2 * t); return [-41 + 28.4 * k, 18 - 5.4 * k]; };
const FRONT = toW(9, HALL.v0 - HALL.stair - 0.6);
export const AXIS = bend([off(M30, CROSS, 13.6), [-422.6, 330], [-421, 352], [-416.5, 376], FRONT], 6); // 30m 도로에서 역 앞까지의 공원길

export const VIEW = { x: toW(MID, -8)[0], y: 7, z: toW(MID, -8)[1], d: 128, az: Math.PI - 0.32 - TURN, el: 0.17 }; // 당선작 그림처럼 정면을 보는 드론 자리

// 단지 정문에서 역까지 안내선: 남쪽 보도 → 횡단보도 → 25m 길 동쪽 보도 → 30m 길 북쪽 보도 → 공원길
const walk = side(W25, (q) => 11.6 * flare(q)).filter((q) => q[1] > 90 && q[1] < 229).reverse(), main = side(M30, -13.6);
export const ROUTE = [GATE, ...Array.from({ length: 11 }, (_, i) => 2 - i * 8).map((x) => [x, southZ(x) - 6.6]), [-82.3, southZ(-82.3) - 6.6], [-82.3, southZ(-82.3) + 7.6], ...walk, on(main, 0, -70.4), ...main.filter((q) => q[0] < -72 && q[0] > main[CROSS][0]).reverse(), main[CROSS], ...AXIS];
const SUM = ROUTE.map(((s) => (q, i) => (s += i ? hypot(q[0] - ROUTE[i - 1][0], q[1] - ROUTE[i - 1][1]) : 0))(0));
export const LEN = SUM[SUM.length - 1], MIN = Math.round(LEN / 67); // 걸어가는 길이(m)와 어른 걸음(1분에 67m)으로 걸리는 시간
// 안내선에서 가장 가까운 곳 → [떨어진 거리, 역까지 남은 거리]
export const left = (x, z) => { let b = 1e9, d = 0; for (let i = 1; i < ROUTE.length; i++) { const [a, c] = [ROUTE[i - 1], ROUTE[i]], n = SUM[i] - SUM[i - 1], t = max(0, min(1, ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / n ** 2)), q = hypot(x - a[0] - (c[0] - a[0]) * t, z - a[1] - (c[1] - a[1]) * t); if (q < b) { b = q; d = LEN - SUM[i - 1] - n * t; } } return [b, d]; };

// 걸을 수 있는 곳의 끝. h 울타리, p 말뚝, 없으면 보이지 않는 벽
export const SHOP = 20.9; // 상가의 앞면이 큰길 가운데에서 떨어진 거리(data/shops.js). 그 앞은 트여 있고, 울타리는 상가 뒤로 물러난다
const we = side(W25, (q) => (q[1] < 192 ? SHOP + 1.4 : 16.3) * flare(q)).filter((q) => q[1] < 229).reverse(), ww = side(W25, (q) => -14.6 * flare(q)).filter((q) => q[1] > 90 && q[1] < 231).reverse(), mn = side(M30, -16.3), ms = side(M30, 16.3), west = (p, a, b) => p.filter((q) => q[0] < a && q[0] > b).reverse();
const ES = [-60.8, 266], EN = [-61.5, 232.6], SE = west(ms, -61.5, -396), arm = SE.filter((q) => q[0] > -96), rest = SE.filter((q) => q[0] <= -96), WN = [-455, 273], WS = [-450.5, 308];
export const EDGE = [
  ['', [[-79, 82], ...we.filter((q) => q[1] < 192)]], ['h', [...we.filter((q) => q[1] > 186), [-65, 231.6], EN]], ['p', [EN, ES, ...arm, rest[0]]], ['h', [...rest, [-393, 291]]], ['h', [[-393, 291], [-391, 352], [-379.5, 372], toW(HALL.u1, HALL.v0)]],
  ['', [[-117, 88], ww[0]]], ['h', [...ww, ...west(mn, -97.5, -452), WN]], ['p', [WN, WS]], ['h', [WS, [-446, 316], [-445, 346], [-437, 385], [-447, 404], toW(HALL.u0, HALL.v0)]],
];
