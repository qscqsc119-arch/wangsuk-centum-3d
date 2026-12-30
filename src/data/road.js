// 단지 둘레 도로의 신호와 달리는 차. 길의 자리는 data/around.js, 신호등과 횡단보도 자리, 차선 수, 신호 시간, 차의 종류와 수, 빠르기는 모두 [연출]
import { ROADS } from './around.js';
import { southZ } from './site.js';
import { bend, cut, side, flare, M30, CROSS, LANE } from './station.js';

const { hypot, min, max, sqrt } = Math, dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
export const HALF = 5.95; // 남쪽 16m 도로의 차도 반폭
const cross = bend(ROADS[1][1]), ease = (t) => t * t * (3 - 2 * t), far = (x) => { const i = cross.findIndex((q) => q[0] > x), [a, b] = [cross[i - 1], cross[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
export const W = cut(bend(ROADS[0][1]), 1, -330, 470), M = cut(bend(ROADS[2][1]), 0, -640, 420); // 25m 큰길(북→남), 30m 큰길(서→동)의 가운데
export const S = [...cross.filter((q) => q[0] < -160), ...Array.from({ length: 81 }, (_, i) => -160 + i * 4).map((x) => [x, x < -118 ? southZ(-118) + (far(x) - southZ(-118)) * ease((-118 - x) / 42) : x > 118 ? southZ(118) + (far(x) - southZ(118)) * ease(min(1, (x - 118) / 42)) : southZ(x)]), ...cross.filter((q) => q[0] > 160)]; // 16m 도로(서→동). 단지 앞은 배치도의 경계선과 나란히 간다
export const K = (() => { let z = 73, x = 0; for (let i = 0; i < 6; i++) { x = cut(W, 1, z, 200)[0][0]; z = southZ(x); } return [x, z]; })(), J = M30.reduce((b, q) => (Math.abs(q[0] + 80.6) < Math.abs(b[0] + 80.6) ? q : b)), C = M30[CROSS]; // 단지 앞 네거리, 두 큰길이 만나는 네거리, 역 앞 횡단보도

// ── 신호: 시계에 맞춰 돌아서 누가 봐도 같은 불이다. a 25m 큰길, b 가로지르는 길 (0 초록, 1 노랑, 2 빨강). wa·wb 그 길과 나란히 건너는 사람 (0 빨강, 1 초록, 2 깜빡임) ──
export const CYCLE = 48;
export const phase = (sec) => { const t = ((sec % CYCLE) + CYCLE) % CYCLE, walk = (a, b) => (t < a || t >= b ? 0 : t < b - 7 ? 1 : 2); return { a: t < 20 ? 0 : t < 23 ? 1 : 2, b: t >= 24.5 && t < 43 ? 0 : t >= 43 && t < 46 ? 1 : 2, wa: walk(0.5, 19.5), wb: walk(25, 42.5) }; };

// ── 차로: 가운데 선에서 오른쪽으로 비켜 달린다. stops [정지선까지 온 거리, 볼 신호] ──
export const track = (p) => { const n = [0]; for (let i = 1; i < p.length; i++) n.push(n[i - 1] + dist(p[i - 1], p[i])); return { p, n, len: n[n.length - 1] }; };
export const where = ({ p, n }, s) => { let a = 0, b = n.length - 1; while (b - a > 1) { const m = (a + b) >> 1; n[m] > s ? (b = m) : (a = m); } const l = n[b] - n[a] || 1, t = (s - n[a]) / l, u = [(p[b][0] - p[a][0]) / l, (p[b][1] - p[a][1]) / l]; return [p[a][0] + (p[b][0] - p[a][0]) * t, p[a][1] + (p[b][1] - p[a][1]) * t, u]; };
export const near = ({ p, n }, [x, z]) => { let b = [1e9, 0]; for (let i = 1; i < p.length; i++) { const l = n[i] - n[i - 1] || 1, ux = (p[i][0] - p[i - 1][0]) / l, uz = (p[i][1] - p[i - 1][1]) / l, t = max(0, min(l, (x - p[i - 1][0]) * ux + (z - p[i - 1][1]) * uz)), d = hypot(x - p[i - 1][0] - ux * t, z - p[i - 1][1] - uz * t); if (d < b[0]) b = [d, n[i - 1] + t]; } return b; }; // [떨어진 거리, 길을 따라 온 거리]
export const STOP = { ka: 13.4, kb: [18.6, 22.6], ja: 17.2, jb: 17, c: 4 }; // 네거리 한가운데에서 정지선까지. kb는 [서쪽에서 올 때, 동쪽에서 올 때]
const lane = (road, o, back, v, stops) => { const t = track(side(back ? [...road].reverse() : road, o)); return { ...t, v, back, stops: stops.map(([at, d, k]) => [near(t, at)[1] - d, k]).sort((a, b) => a[0] - b[0]) }; };
export const LANES = [false, true].flatMap((b) => [
  ...[2.4, 7.1].map((o, i) => ({ ...lane(W, (q) => o * flare(q), b, 12.5 - i * 1.5, [[K, STOP.ka, 'a'], [J, STOP.ja, 'a']]), big: i === 1, cars: 3 })),
  ...[1.95, 5.7].map((o, i) => ({ ...lane(M, o, b, 13.5 - i * 1.5, [[J, STOP.jb, 'b'], [C, STOP.c, 'b']]), big: i === 1, cars: 3 })),
  { ...lane(S, 1.95, b, 9, [[K, STOP.kb[+b], 'b']]), big: false, cars: 3 },
]);
export const KINDS = [{ id: 'sedan', len: 4.3, w: 1.8 }, { id: 'suv', len: 4.6, w: 1.9 }, { id: 'truck', len: 5.3, w: 1.9 }, { id: 'bus', len: 10.6, w: 2.5 }, { id: 'bike', len: 2, w: 0.75 }];
export function traffic(r, few) { // 차로마다 고르게 흩어 놓는다. 버스와 짐차는 큰길 바깥 차로로만 다니고, 배달 오토바이는 차로마다 두 대씩(휴대폰은 한 대) 섞인다(큰길 안쪽 차로는 빼고)
  return LANES.flatMap((l, i) => { const n = few ? l.cars - 1 : l.cars, bike = l.big || l.v === 9 ? (few ? [n] : [n, 1]).map((k) => ({ lane: i, s: ((k - 0.12) / n) * l.len, v: l.v * 0.8, kind: 4, hue: i * 3 + k })) : []; return [...bike, ...Array.from({ length: n }, (_, k) => { const e = r(), kind = l.big && k === 0 ? 3 : l.big && e < 0.4 ? 2 : e < 0.7 ? 0 : 1; return { lane: i, s: ((k + 0.2 + r() * 0.5) / n) * l.len, v: l.v * 0.8, kind, hue: (r() * 97) | 0 }; })]; });
}
// 사람이 치였을 때: 0 비켜섬, 1 다침, 2 사망. v 부딪힌 빠르기(m/s), hurt 이미 다쳤는지
export const HURT = 15, harm = (v, hurt) => (v < 1.2 ? 0 : v >= 6.2 || hurt ? 2 : 1);
export const ZEBRA = [-2.7, 31.3]; // 단지 앞길에서 신호등 없이 차가 서 주는 횡단보도(x)
// 앞차와 정지선, 길에 선 사람(walk: 차로마다 [떨어진 거리, 온 거리, 횡단보도인지])까지의 거리에 맞춰 빠르기를 바꾼다(지능형 운전자 모형). 길 끝에 닿으면 처음으로 돌아간다
export function drive(cars, dt, ph, walk) {
  for (const c of cars) {
    const l = LANES[c.lane], half = KINDS[c.kind].len / 2; let gap = 200, dv = c.v;
    for (const o of cars) if (o !== c && o.lane === c.lane) { const g = ((o.s - c.s + l.len) % l.len) - half - KINDS[o.kind].len / 2; if (g < gap) { gap = g; dv = c.v - o.v; } }
    for (const [s, k] of l.stops) { const g = s - c.s - half; if (g > -0.6 && g < gap && (ph[k] === 2 || (ph[k] === 1 && g > (c.v * c.v) / 7))) { gap = g + 1.4; dv = c.v; } }
    const w = walk?.[c.lane]; if (w && w[0] < (w[2] ? 9 : 1.9)) { const g = w[1] - c.s - half - (w[2] ? 2.6 : 1); if (g > -1.4 && g < gap && (w[2] || g < 11)) { gap = g; dv = c.v; if (!w[2] && c.v > 3) c.beep = true; } } if (c.halt > 0) { c.halt -= dt; gap = 0.4; dv = c.v; } // 횡단보도에서는 멀리서부터 서고, 아무 데서나 뛰어들면 11m 앞에서야 알아챈다. 가까우면 다 서지 못한다
    const want = 2 + max(0, c.v * 1.1 + (c.v * dv) / (2 * sqrt(2 * 3.4))); c.a = max(-8, 2 * (1 - (c.v / l.v) ** 4 - (want / max(0.4, gap)) ** 2)); // 서 있을 때 앞과 2m 남짓 남긴다
  }
  for (const c of cars) { c.v = max(0, c.v + c.a * dt); c.s += c.v * dt; const L = LANES[c.lane].len; if (c.s >= L) c.s -= L; }
}
// 사능천 다리 위에서 차가 올라서는 높이
export const lift = (z) => 0.5 * ease(max(0, min(1, (z + 188) / 14))) * ease(max(0, min(1, (-100 - z) / 14)));
