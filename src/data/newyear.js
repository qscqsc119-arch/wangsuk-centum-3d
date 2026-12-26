// 새해 카운트다운과 불꽃놀이의 여는 때, 자리, 순서 [모두 연출]. 다음 해에는 YEAR를 바꾸고, 새 숫자의 모양을 LINES와 year()에 더한다(지금은 2, 0, 7만 있다)
// 진행은 시계로만 정해서 접속한 사람 모두 같은 때 같은 불꽃을 본다(서버가 따로 하는 일은 없다)
import { DONGS, DONG_IDS, LAWN, floorY, toWorld } from './site.js';

export const YEAR = 2027, ZERO = Date.parse(`${YEAR}-01-01T00:00:00+09:00`), WHEN = '12월 31일 밤 12시';
export const LEAD = 3600, LAST = 10, HI = 7, SHOW = 186; // 초: 알리기 시작하는 때, 큰 숫자로 세는 때, 새해 인사를 크게 띄우는 동안, 불꽃이 다 꺼질 때까지
export function when(now, at = ZERO) { const t = (now - at) / 1000; return t < -LEAD || t >= SHOW ? null : { ph: t < -LAST ? 'wait' : t < 0 ? 'last' : 'show', t, left: t < 0 ? -t : SHOW - t }; }
export const near = (x, z) => Math.hypot(x - LAWN.c[0], z - LAWN.c[1]) < 34; // 광장에 모인 것으로 치는 자리

// ── 불꽃 순서 ──
// k 모양: 0 국화(가운데 색이 다르다) 1 버드나무 2 고리 3 숫자 2 4 숫자 0 5 숫자 7 6 하트 7 옥상 분수 8 색이 바뀌는 국화
// t 터지는 때(초), p 자리, r 퍼지는 반지름(m), c·d 색, life 사라질 때까지
export const RISE = 1.5; // 땅에서 솟아 터질 때까지(초)
export const SKY = [-1, -46]; // 광장에서 올려다보면 건물 지붕 위로 하늘이 트이는 쪽
const GOLD = '#ffab2e', WHITE = '#ffe6b8', CORAL = '#ff5a36', RED = '#ff3328', GREEN = '#4fdc57', BLUE = '#4a8dff', PINK = '#ff62a5', VIOLET = '#a070ff', PAIRS = [[GOLD, CORAL], [CORAL, WHITE], [WHITE, GOLD], [GREEN, GOLD], [PINK, WHITE], [BLUE, WHITE], [RED, GOLD], [VIOLET, PINK]];
export const SHELLS = (() => {
  let s = YEAR; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, R = (a, b) => a + (b - a) * r(), L = [], LIFE = [2.9, 5.6, 2.7, 4.8, 4.8, 4.8, 3.8, 4.4, 3.1];
  const add = (t, k, p, q, [c, d] = PAIRS[Math.floor(r() * PAIRS.length)]) => L.push({ t, k, p, r: q, c, d, life: LIFE[k] });
  const main = (w = 1) => [SKY[0] + R(-34, 34) * w, R(126, 170), SKY[1] + R(-16, 14)], any = () => (r() < 0.12 ? 2 : r() < 0.4 ? 8 : 0);
  let a = 0; const ring = (t, k, q, c) => [[215, 125], [210, 175], [215, 35], [215, 125], [220, 170]][a++ % 5].forEach((g, i) => { const b = ((g + R(-8, 8)) * Math.PI) / 180, m = R(205, 230); add(t + i * 0.5, k, [Math.sin(b) * m, R(84, 122), -Math.cos(b) * m], q, c); }); // 단지 둘레의 두 곳. 큰 창이 향하는 쪽(남서, 남동, 남, 북동)에 번갈아 올려서 어느 집에서도 자주 보인다
  const roofs = DONG_IDS.map((d) => { const w = DONGS[d].wings[0], c = DONGS[d].cores[0], [x, z] = toWorld(w, c.u, -8); return [x, floorY(d, c.top) + 6.5, z]; }), roof = (t) => roofs.forEach((p, i) => add(t + i * 0.12, 7, p, 44, [GOLD, WHITE]));
  const year = (t) => [...String(YEAR)].forEach((c, i) => add(t + i * 0.28, { 2: 3, 0: 4, 7: 5 }[c], [SKY[0] + (i - 1.5) * 21, 166, SKY[1] + 6], 13.5, [GOLD, WHITE]));
  roof(0.1); for (let t = 0.4, i = 0; t < 6; t += 0.75, i++) add(t, i % 3 === 2 ? 1 : 0, main(), R(36, 46), PAIRS[i % 3]); ring(1.4, 0, 38); ring(3.4, 0, 38); year(7.8);
  for (let t = 12.4; t < 55; t += R(0.62, 0.92)) add(t, any(), main(), R(30, 44)); for (let t = 8; t < 55; t += R(2.3, 2.9)) ring(t, any(), R(32, 42));
  for (let t = 57; t < 73; t += 1.9) { add(t, 1, main(), R(42, 52), [GOLD, WHITE]); ring(t + 0.8, 1, 46, [GOLD, WHITE]); } // 금빛 버드나무만 천천히
  for (let t = 76; t < 122; t += R(1.5, 1.8)) { const y = R(130, 164), z = SKY[1] + R(-10, 8), k = any(), c = PAIRS[Math.floor(r() * PAIRS.length)], q = R(28, 38), x = R(20, 27); for (const e of [-1, 1]) add(t, k, [SKY[0] + e * x, y, z], q, c); ring(t + 0.9, any(), R(32, 40)); }
  for (const [t, x] of [[88, -17], [88.5, 17], [104, 0]]) add(t, 6, [SKY[0] + x, 150, SKY[1]], 16, [PINK, RED]);
  roof(124); roof(131); roof(138); for (let t = 125; t < 147; t += R(0.6, 0.9)) add(t, any(), main(), R(30, 42)); for (let t = 126; t < 147; t += R(2.3, 2.9)) ring(t, any(), R(32, 42));
  for (let t = 149; t < 173; t += R(0.32, 0.46)) add(t, r() < 0.16 ? 1 : any(), main(1.2), R(32, 46)); for (let t = 149.5; t < 173; t += R(1.7, 2.1)) ring(t, any(), R(34, 44)); // 마지막 몰아치기
  roof(170); year(175.5); for (const i of [-1, 0, 1]) add(178.6 + i * 0.1, 1, [SKY[0] + i * 36, 158, SKY[1] - 6], 58, [GOLD, WHITE]); ring(178.6, 1, 54, [GOLD, WHITE]); ring(178.8, 1, 54, [GOLD, WHITE]);
  return L.sort((a, b) => a.t - b.t);
})();
// 한꺼번에 띄울 수 있는 수(m)에 맞춰 불꽃마다 비어 있는 칸(i)을 준다. 칸이 모자란 휴대폰에서는 몇 개가 빠지는데, 숫자·하트·옥상 분수가 먼저다
export function seats(m) {
  const busy = Array.from({ length: m }, () => []), must = (s) => s.k > 2 && s.k < 8;
  return [...SHELLS.filter(must), ...SHELLS.filter((s) => !must(s))].map((s) => { const a = s.t - RISE, b = s.t + s.life, i = busy.findIndex((q) => q.every(([c, d]) => b <= c || a >= d)); busy[i]?.push([a, b]); return { ...s, i }; }).filter((s) => s.i >= 0);
}

// 숫자와 하트의 모양: 불씨 n개를 선 위에 고르게 놓는다. 가운데가 0, 높이의 절반이 1
const arc = (x, y, rx, ry, a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + rx * Math.cos(t), y + ry * Math.sin(t)]; }), P = Math.PI;
const LINES = [[...arc(0, 0.42, 0.56, 0.56, P * 0.96, -P * 0.22), [-0.6, -0.98], [0.62, -0.98]], arc(0, 0, 0.6, 1, 0, P * 2, 40), [[-0.6, 0.98], [0.62, 0.98], [-0.14, -0.98]], Array.from({ length: 61 }, (_, i) => { const t = (i / 60) * P * 2; return [Math.sin(t) ** 3 * 1.06, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15 + 0.12]; })];
export const shapes = (n) => LINES.map((q) => { const d = [0]; q.slice(1).forEach(([x, y], i) => d.push(d[i] + Math.hypot(x - q[i][0], y - q[i][1]))); return Array.from({ length: n }, (_, k) => { const s = (d.at(-1) * (k + 0.5)) / n, i = d.findIndex((v) => v >= s), u = (s - d[i - 1]) / (d[i] - d[i - 1]); return [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * u, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * u]; }); });
