// 스크린골프의 홀, 클럽, 공이 날고 구르는 규칙, 점수. 맨 아래는 골프연습장과 퍼팅존. 코스 그림은 world/course.js, 진행은 round.js와 play/range.js
// 자리는 [x, d]: 티에서 홀 쪽으로 d(m), 오른쪽으로 x(m). 홀 모양, 클럽 거리, 바람은 모두 연출
import { GREEN } from './data/club.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math, G = 9.8, DT = 1 / 120, CELL = 1.5;
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - (h * h * k) / 4; };
const blob = (l, x, d, k = 3) => l.reduce((a, [p, q, r]) => smin(a, hypot(x - p, d - q) - r, k), 1e9); // 원 여러 개를 녹여 붙인 모양까지의 거리(안쪽은 음수)

// way 페어웨이 가운데 줄 [x, d, 반폭], green·sand·water 원 [x, d, 반지름]의 묶음, tilt 그린 기울기 [오른쪽, 뒤쪽]
export const HOLES = [
  { par: 4, len: 300, way: [[0, 58, 12], [2, 150, 17], [6, 225, 17], [3, 280, 13]], green: [[0, 300, 11], [7, 304, 8]], pin: [3, 303], tilt: [0.012, 0.018], sand: [[[-17, 289, 4], [-20, 295, 4.5]], [[25, 190, 5], [29, 197, 4.5]], [[-20, 206, 4.5], [-24, 212, 4]], [[19, 313, 4]]], water: [], seed: 1 },
  { par: 3, len: 132, way: [[0, 116, 9], [1, 132, 14]], green: [[-2, 131, 10], [6, 136, 9]], pin: [3, 134], tilt: [-0.014, 0.016], sand: [[[17, 125, 4.5], [21, 130, 4]], [[-16, 140, 4.5]]], water: [[[-8, 72, 22], [18, 80, 18], [-30, 84, 14]]], seed: 2 },
  { par: 5, len: 436, way: [[0, 58, 12], [6, 175, 19], [-10, 285, 17], [-32, 365, 14], [-37, 412, 12]], green: [[-37, 434, 11], [-30, 439, 8]], pin: [-34, 437], tilt: [0.016, 0.012], sand: [[[29, 186, 5], [33, 193, 5]], [[-27, 226, 5], [-31, 232, 4]], [[-54, 426, 4.5], [-56, 432, 4]], [[-20, 427, 4]]], water: [[[28, 292, 15], [36, 318, 15], [25, 270, 9]]], seed: 3 },
];
// 놓인 곳 [이름, 거리가 주는 정도, 굴러가며 느려지는 정도(m/s²), 튀는 정도, 닿을 때 남는 앞 속도]
export const LIE = { tee: ['티', 1, 2.4, 0.34, 0.62], fairway: ['페어웨이', 1, 2.4, 0.34, 0.62], fringe: ['그린 옆', 0.97, 1.7, 0.3, 0.55], green: ['그린', 1, 0.75, 0.28, 0.5], rough: ['러프', 0.84, 6, 0.2, 0.4], sand: ['벙커', 0.66, 16, 0.04, 0.14] };
// 클럽 [이름, 끝까지 쳤을 때 굴러간 데까지의 거리(m), 뜨는 각도, 백스핀(rpm)]
export const BAG = [['드라이버', 220, 12.5, 2600], ['3번 우드', 195, 13.5, 3400], ['5번 우드', 175, 15, 4200], ['5번 아이언', 150, 16.5, 5200], ['7번 아이언', 130, 20, 6400], ['9번 아이언', 110, 25, 7800], ['피칭 웨지', 90, 30, 8600], ['샌드 웨지', 65, 37, 9200], ['퍼터', 0, 0, 0]];
export const PUTT = BAG.length - 1, CUP = 0.09; // 홀컵은 실제(5.4cm)보다 조금 크게
const FLAT = { at: () => [0, 0, 0], kind: () => 'fairway', trees: [] };

// 높이 격자의 [높이, x 기울기, d 기울기]. 그림의 삼각형과 똑같이 나눠서 공이 뜨거나 묻히지 않는다
const sheet = (hs, x0, d0, nx, nd, q) => (x, d) => { const u = clamp((x - x0) / q, 0, nx - 1.001), v = clamp((d - d0) / q, 0, nd - 1.001), k = u | 0, j = v | 0, a = u - k, b = v - j, o = j * nx + k, h = hs[o], r = hs[o + 1], f = hs[o + nx], e = hs[o + nx + 1]; return a + b < 1 ? [h + (r - h) * a + (f - h) * b, (r - h) / q, (f - h) / q] : [e + (f - e) * (1 - a) + (r - e) * (1 - b), (e - f) / q, (e - r) / q]; };
// 홀 하나의 땅: 높이 격자, 어디에 놓였는지, 나무
export function field(i) {
  const H = HOLES[i] || i, s = H.seed * 2.3, [gx, gd] = H.green[0], line = [[0, 0], ...H.way, [gx, gd]];
  const mid = (d) => { let k = 0; while (k < line.length - 2 && d > line[k + 1][1]) k++; const [a, b] = [line[k], line[k + 1]]; return mix(a[0], b[0], clamp((d - a[1]) / (b[1] - a[1]), 0, 1)); };
  const fair = (x, d) => { let m = 1e9; for (let k = 1; k < H.way.length; k++) { const [ax, ad, ar] = H.way[k - 1], [bx, bd, br] = H.way[k], u = bx - ax, v = bd - ad, t = clamp(((x - ax) * u + (d - ad) * v) / (u * u + v * v), 0, 1); m = min(m, hypot(x - ax - u * t, d - ad - v * t) - mix(ar, br, t)); } return m; };
  const green = (x, d) => blob(H.green, x, d), sand = (x, d) => min(1e9, ...H.sand.map((l) => blob(l, x, d))), water = (x, d) => min(1e9, ...H.water.map((l) => blob(l, x, d)));
  const roll = (x, d) => 1.5 * sin(d * 0.021 + s) * cos(x * 0.028 + s) + 0.6 * sin(d * 0.05 + x * 0.03 + s * 2), pond = H.water.map(([[x, d]]) => roll(x, d) - 1.2), tee = roll(0, 0) + 2.6, base = roll(gx, gd) + 0.9;
  const height = H.flat ? () => 0 : (x, d) => {
    let h = roll(x, d) + 8 * step(0, 46, max(abs(x - mid(d)) - 28, d - H.len - 16, -14 - d)) * (0.75 + 0.25 * sin(d * 0.03 + x * 0.02 + s)); h = mix(h, tee, 1 - step(6, 26, hypot(x, d)));
    H.water.forEach((l, k) => { const q = blob(l, x, d); h = mix(mix(h, pond[k] + 0.35, 1 - step(1, 11, q)), pond[k] - 1.4, 1 - step(-3.5, 0.4, q)); });
    h = mix(h, base + H.tilt[0] * (x - gx) + H.tilt[1] * (d - gd) + 0.05 * sin(x * 0.4 + s) * cos(d * 0.36), 1 - step(2, 13, green(x, d))); return h - 0.75 * (1 - step(-2.4, 0.5, sand(x, d)));
  };
  const xs = line.map((p) => p[0]), x0 = min(...xs) - 78, d0 = -48, nx = Math.ceil((max(...xs) + 78 - x0) / CELL) + 1, nd = Math.ceil((H.len + 72 - d0) / CELL) + 1, hs = new Float32Array(nx * nd); for (let j = 0; j < nd; j++) for (let k = 0; k < nx; k++) hs[j * nx + k] = height(x0 + k * CELL, d0 + j * CELL);
  const F = {
    ...H, i, mid, fair, green, sand, water, ponds: H.water.map((l, k) => [pond[k], l]), x0, d0, nx, nd, hs, cell: CELL,
    at: sheet(hs, x0, d0, nx, nd, CELL),
    kind(x, d) { if (H.flat) return abs(x) < 3.4 && d < 4.5 ? 'tee' : 'fairway'; if (green(x, d) < 0) return 'green'; if (sand(x, d) < 0) return 'sand'; if (water(x, d) < 0 && F.at(x, d)[0] < F.level(x, d)) return 'water'; if (abs(x) < 3.4 && d > -4 && d < 4.5) return 'tee'; if (green(x, d) < 1.6) return 'fringe'; if (fair(x, d) < 0) return 'fairway'; return abs(x - mid(d)) > 60 || d < -30 || d > H.len + 52 ? 'ob' : 'rough'; }, // 물가라도 땅이 수면 위로 나와 있으면 물이 아니다
    level(x, d) { const k = H.water.findIndex((l) => blob(l, x, d) < 0.5); return k < 0 ? -1e9 : pond[k]; },
  };
  // 나무 [x, d, 크기, 종류]: 길과 그린, 물에서 떨어진 양옆
  let a = H.seed * 977; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  F.trees = []; for (let d = -34; d < H.len + 58; d += 4.4) for (const e of [-1, 1]) for (let k = 0; k < 2; k++) { const y = d + rnd() * 4, x = mid(y) + e * (18 + rnd() ** 1.2 * 48), z = 0.8 + rnd() * 0.55, t = rnd(); if (fair(x, y) > 7 && green(x, y) > 11 && sand(x, y) > 4 && water(x, y) > 3 && !(y > -16 && y < 62 && abs(x) < 15) && !F.trees.some(([p, q]) => hypot(p - x, q - y) < 3.6)) F.trees.push([x, y, z, t < 0.5 ? 'broad' : t < 0.74 ? 'pine' : t < 0.88 ? 'cone' : 'white']); }
  return F;
}

export const ball = (F, x = 0, d = 0) => ({ x, d, y: F.at(x, d)[0], vx: 0, vy: 0, vd: 0, spin: 0, tilt: 0, roll: false, end: '' });
// 1/120초 뒤. 다 끝나면 b.end에 까닭(stop, in, water, ob)을 적는다. wind: [오른쪽, 앞쪽] m/s
export function tick(b, F, wind = [0, 0]) {
  if (!b.roll) {
    const rx = b.vx - wind[0], rd = b.vd - wind[1], sh = hypot(rx, rd) || 1e-6, v = hypot(sh, b.vy) || 1e-6, S = min(0.4, (b.spin * 0.00224) / max(v, 5)), cl = max(0, 1.9 * S - 2.4 * S * S) * v, cd = 0.21 + 0.34 * S, q = 0.0187 * v, up = cl * cos(b.tilt), sd = cl * sin(b.tilt); // 공기저항과 백스핀이 띄우는 힘. tilt만큼 옆으로 휜다
    b.vx += q * (-cd * rx - (up * b.vy * rx) / (v * sh) + (sd * rd) / sh) * DT; b.vy += (q * (-cd * b.vy + (up * sh) / v) - G) * DT; b.vd += q * (-cd * rd - (up * b.vy * rd) / (v * sh) - (sd * rx) / sh) * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.d += b.vd * DT; b.spin *= 1 - DT / 22;
    const t = !b.wood && F.trees.find(([x, d, s]) => abs(x - b.x) < 1.6 * s && hypot(x - b.x, d - b.d) < 1.6 * s); if (t) { const h = b.y - F.at(t[0], t[1])[0]; if (h > 1.7 * t[2] && h < 5.6 * t[2]) { b.wood = true; b.vx *= 0.2; b.vd *= 0.2; b.vy *= 0.3; b.spin = 0; } }
    if (F.pin && !b.pole && b.y - F.at(b.x, b.d)[0] < 2.2 && hypot(b.x - F.pin[0], b.d - F.pin[1]) < 0.1) { b.pole = true; b.vx *= -0.12; b.vd *= -0.12; b.spin = 0; }
    const k = F.kind(b.x, b.d), [y, sx, sy] = F.at(b.x, b.d); if (k === 'water' && b.y <= F.level(b.x, b.d)) { b.end = 'water'; return b; } if (b.y > y) return b; if (k === 'ob') { b.end = 'ob'; return b; }
    const [, , , e, f] = LIE[k] || LIE.rough, l = hypot(sx, 1, sy), nx = -sx / l, ny = 1 / l, nd = -sy / l, vn = b.vx * nx + b.vy * ny + b.vd * nd, tx = b.vx - vn * nx, ty = b.vy - vn * ny, td = b.vd - vn * nd, ts = hypot(tx, ty, td) || 1e-6, m = max(-1.4, ts * f - b.spin * 0.00042) / ts, out = max(0, -vn * e); // 땅에 닿으면 튀고, 백스핀이 앞으로 가는 힘을 줄인다
    b.y = y; b.vx = tx * m + nx * out; b.vy = ty * m + ny * out; b.vd = td * m + nd * out; b.spin *= 0.35; b.tilt = 0; b.hit = (b.hit || 0) + 1; if (out < 0.7) b.roll = true; b.on = k; return b;
  }
  const k = F.kind(b.x, b.d), [y, sx, sy] = F.at(b.x, b.d), mu = (LIE[k] || LIE.rough)[2], ax = -7 * sx, ad = -7 * sy; b.y = y; b.on = k; b.vx += ax * DT; b.vd += ad * DT; const v = hypot(b.vx, b.vd); // 5/7·g
  if (k === 'water' || k === 'ob') { b.end = k; return b; }
  if (F.pin && hypot(b.x - F.pin[0], b.d - F.pin[1]) < CUP) { if (v < 2.3) { b.end = 'in'; return b; } if (!b.lip) { b.lip = true; const c = cos(0.5), s = sin(0.5) * (b.x * b.vd - b.d * b.vx > 0 ? 1 : -1); [b.vx, b.vd] = [(b.vx * c - b.vd * s) * 0.55, (b.vx * s + b.vd * c) * 0.55]; } }
  if (v <= mu * DT && hypot(ax, ad) < mu) { b.vx = b.vd = 0; b.end = 'stop'; return b; } const m = max(0, v - mu * DT) / (v || 1); b.vx *= m; b.vd *= m; b.x += b.vx * DT; b.d += b.vd * DT; if (F.box) { const [x0, d0, x1, d1] = F.box; if (b.x < x0 || b.x > x1) { b.vx *= -0.45; b.x = clamp(b.x, x0, x1); } if (b.d < d0 || b.d > d1) { b.vd *= -0.45; b.d = clamp(b.d, d0, d1); } } b.y = F.at(b.x, b.d)[0]; return b; // box: 방 안의 그린이면 벽에 맞고 되돌아온다
}
export const run = (b, F, wind) => { for (let i = 0; !b.end && i < 7200; i++) tick(b, F, wind); return b; };

// 평평한 페어웨이에서 dist(m)를 가려면 얼마나 세게 쳐야 하는지. 그래서 게이지의 세기가 곧 거리다
const memo = new Map();
const speed = (k, dist) => {
  const id = `${k}/${dist.toFixed(1)}`; if (memo.has(id)) return memo.get(id); let a = 1, b = 90; for (let i = 0; i < 16; i++) { const v = (a + b) / 2, [vy, vd] = [sin((BAG[k][2] * PI) / 180) * v, cos((BAG[k][2] * PI) / 180) * v]; run({ ...ball(FLAT), vy, vd, spin: BAG[k][3] * min(1, v / (18 + BAG[k][1] * 0.2)) }, FLAT).d < dist ? (a = v) : (b = v); } memo.set(id, (a + b) / 2); return (a + b) / 2;
};
export const reach = (k, lie) => BAG[k][1] * (LIE[lie] || LIE.rough)[1];
// 치기. dist: 게이지로 정한 거리, dir: 방향(0이 홀 쪽 d축, +가 오른쪽), e: 임팩트가 어긋난 정도(-왼쪽으로 감김 ~ +오른쪽으로 밀림)
export function hit(b, k, dist, dir, e = 0, lie = 'fairway') {
  if (k === PUTT) { const v = sqrt(2 * LIE.green[2] * dist); return Object.assign(b, { vx: sin(dir) * v, vd: cos(dir) * v, vy: 0, roll: true, end: '', lip: false }); }
  const f = (LIE[lie] || LIE.rough)[1], v = speed(k, max(1, (dist / f) * (1 - 0.13 * e * e))) * sqrt(f), up = ((BAG[k][2] + (lie === 'sand' ? 9 : lie === 'rough' ? 2 : 0)) * PI) / 180, a = dir + e * 0.055; // 놓인 곳이 나쁘면 같은 스윙이라도 덜 나간다
  return Object.assign(b, { vx: sin(a) * cos(up) * v, vd: cos(a) * cos(up) * v, vy: sin(up) * v, y: b.y + 0.02, spin: BAG[k][3] * min(1, v / (18 + BAG[k][1] * 0.2)) * (lie === 'rough' || lie === 'sand' ? 0.6 : 1), tilt: e * 0.36, roll: false, end: '', wood: false, pole: false, lip: false, hit: 0 });
}
export const left = (F, b) => hypot(F.pin[0] - b.x, F.pin[1] - b.d);
export const face = (b, [x, d]) => atan2(x - b.x, d - b.d);
// 이 자리에서 칠 클럽과 겨눌 곳. 홀까지 안 닿으면 길을 따라 겨눈다
export function plan(F, b) {
  const lie = F.kind(b.x, b.d), D = left(F, b); if (lie === 'green' || (lie === 'fringe' && D < 16)) return { k: PUTT, to: F.pin, lie }; let k = PUTT - 1; while (k > 0 && reach(k, lie) < D) k--; if (!k && lie !== 'tee') k = lie === 'fairway' || lie === 'fringe' ? 1 : lie === 'sand' ? 4 : 3;
  const R = reach(k, lie); if (R >= D) return { k, to: F.pin, lie }; let to = F.pin; for (let d = b.d; d < F.pin[1]; d += 4) { const p = [F.mid(d), d]; if (hypot(p[0] - b.x, d - b.d) > R) break; to = p; } return { k, to, lie };
}
// 퍼팅 게이지의 끝 거리
export const scale = (D) => [3, 6, 12, 24, 48].find((v) => v >= D * 1.3) || 60;
export const named = (n, par) => (n === 1 ? '홀인원' : n >= par * 2 ? '더블파' : { '-3': '알바트로스', '-2': '이글', '-1': '버디', 0: '파', 1: '보기', 2: '더블보기', 3: '트리플보기', 4: '쿼드러플보기' }[n - par]);
export const signed = (v) => (v > 0 ? `+${v}` : v ? `${v}` : '이븐');

// ── 골프연습장 ── 평평한 들판이라 게이지에 적힌 거리가 곧 간 거리다. 표적 거리는 어느 클럽을 끝까지 친 거리와도 다르게 잡아, 게이지를 놓아두기만 해서는 맞지 않는다
export const FAR = [50, 100, 160], TURNS = [0, 1, 2, 1, 0, 2, 1, 0, 2, 1], RINGS = [[0.03, 10], [0.06, 7], [0.1, 5], [0.16, 3]]; // 표적 거리, 열 번 칠 차례, 점수가 나는 원 [표적 거리에 대한 반지름, 점수]
export const MARKS = [-0.17, 0.12, -0.05].map((a, i) => [sin(a) * FAR[i], cos(a) * FAR[i]]); // 표적 자리 [x, d]
export const YARD = { flat: true, len: 170, way: [[0, -30, 30], [0, 90, 34], [0, 236, 40]], green: MARKS.map(([x, d], i) => [x, d, FAR[i] * RINGS.at(-1)[0]]), pin: MARKS[0], tilt: [0, 0], sand: [], water: [], seed: 4 };
export const points = (far, miss) => RINGS.find(([k]) => miss <= far * k)?.[1] || 0;

// ── 퍼팅존 ── 방 안에 있는 진짜 그린. x는 방의 u, d는 -v다. 컵마다 공 놓는 자리와 컵 자리 [x, d], 그린 테두리는 원을 녹여 붙인 모양 [x, d, 반지름]
export const CUPS = [{ from: [11.5, 26.1], pin: [6.9, 28.7] }, { from: [7.6, 27.8], pin: [12.6, 28.7] }, { from: [11.8, 27.7], pin: [8, 25.9] }], TRIES = 6; // TRIES: 한 컵에서 칠 수 있는 횟수
const EDGE = [[7, 28.3, 1.05], [8.3, 28.4, 0.95], [9.4, 27.2, 1.05], [8.1, 26.1, 0.75], [10.7, 26.6, 1.05], [11.9, 26.4, 0.95], [12.4, 28.3, 0.95], [11.6, 27.7, 0.8]], hill = (x, d, [p, q, r, h]) => h * exp(-((x - p) ** 2 + (d - q) ** 2) / (2 * r * r));
export const edge = (x, d) => blob(EDGE, x, d, 0.7); // 그린 테두리까지의 거리. 안쪽이 음수
export function lawn() {
  const [x0, , x1, v1] = GREEN, d0 = -v1, d1 = -GREEN[1], q = 0.1, nx = Math.round((x1 - x0) / q) + 1, nd = Math.round((d1 - d0) / q) + 1, hs = new Float32Array(nx * nd);
  const base = (x, d) => (0.05 + [[9.5, 28.9, 1.05, 0.13], [9.9, 25.6, 1, 0.09], [6.3, 26.9, 1, 0.06], [12.9, 27.3, 0.9, 0.07]].reduce((a, h) => a + hill(x, d, h), 0) + 0.05 * step(0, 0.5, edge(x, d))) * step(d0, d0 + 0.8, d); // 로비 바닥과 만나는 쪽은 높이가 0이고, 테두리 밖은 조금 높아 공이 안쪽으로 돌아온다
  for (let j = 0; j < nd; j++) for (let k = 0; k < nx; k++) { const x = x0 + k * q, d = d0 + j * q; hs[j * nx + k] = CUPS.reduce((h, { pin: [p, r] }) => mix(base(p, r), h, step(0.12, 0.5, hypot(x - p, d - r))), base(x, d)); } // 컵 둘레는 평평하게
  return { x0, d0, nx, nd, hs, cell: q, at: sheet(hs, x0, d0, nx, nd, q), kind: () => 'green', trees: [], box: [x0 + 0.05, d0 + 0.05, x1 - 0.05, d1 - 0.05], pin: CUPS[0].pin };
}
// 경사를 읽어 컵에 넣을 방향과 세기(평평한 곳에서 갈 거리)를 찾는다. 컵이 없다고 치고 굴려 본 뒤, 옆으로 비껴간 만큼 방향을, 컵을 0.45m 지나갈 만큼 세기를 고친다
export function read(F, b) {
  const G0 = { ...F, pin: null }, D = left(F, b); let dir = face(b, F.pin), dist = D + 0.45, best = { dir, dist, miss: 1e9 };
  for (let n = 0; n < 40 && best.miss > 0.02; n++) {
    const q = hit({ ...b }, PUTT, dist, dir); let near = 1e9, side = 0, run = 0; for (let i = 0; !q.end && i < 4000; i++) { tick(q, G0); const m = hypot(F.pin[0] - q.x, F.pin[1] - q.d), v = hypot(q.vx, q.vd); if (m < near) { near = m; run = 0; side = v > 0.02 ? ((q.x - F.pin[0]) * q.vd - (q.d - F.pin[1]) * q.vx) / v : side; } else run += v * DT; }
    const short = run < 0.06 && near > 0.05, miss = abs(side) + (short ? near : abs(run - 0.45) * 0.1); if (miss < best.miss) best = { dir, dist, miss }; dir -= clamp(side / max(D, 0.6), -0.3, 0.3) * 0.8; dist = clamp(dist + (short ? near + 0.3 : (0.45 - run) * 0.7), 0.2, D * 2 + 2);
  }
  return best;
}
