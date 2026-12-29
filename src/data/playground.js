// 어린이 놀이터(플레이가든)의 놀이기구 자리와 타는 규칙. three를 부르지 않는다
// 놀이터가 있는 자리만 배치도에서 읽은 것이고, 놀이기구의 종류·크기·색과 타는 규칙은 모두 연출이다
import { PLAY } from './site.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ── 자리: 놀이터 가운데에서 잰 m. +x 동쪽, +z 남쪽 ──
export const at = (x, z) => [PLAY.c[0] + x, PLAY.c[1] + z]; // 단지 좌표로
export const DECK = { a: { x: -1.3, z: 0.3, s: 0.85, h: 1.7 }, b: { x: 1.5, z: 0.3, s: 0.8, h: 1.2 } }; // s 반너비, h 바닥 높이. 둘 사이는 비탈 다리
export const STAIRS = { x: 2.3, z: 0.3, w: 0.84, n: 6, go: 0.26 }; // b 데크에서 동쪽으로 내려오는 계단. go 한 칸의 깊이
export const LIP = 0.27; // 미끄럼틀 끝의 높이
export const SLIDES = { // d 내려가는 쪽, run 비탈의 길이, out 끝의 평평한 자리
  long: { name: '긴 것', deck: 'a', x: -2.15, z: 0.3, d: [-1, 0], h: 1.7, run: 3.1, out: 0.65 },
  short: { name: '짧은 것', deck: 'b', x: 1.5, z: 1.1, d: [0, 1], h: 1.2, run: 2.2, out: 0.6 },
};
export const SWING = { x: [-1.1, 1.1], z: -6.2, post: 2.2, top: 2.57, L: 2.06, rope: 0.25, max: 1.08 }; // top 줄을 매단 높이, L 줄 길이, rope 가운데에서 줄까지, max 가장 크게 흔들리는 각도(62도)
export const SAW = { x: 6.4, z: -0.6, y: 0.66, seat: 1.35, half: 1.72, tilt: 0.25, grab: [0.14, 0.28, 0.32], near: { kid: 0.05, cat: 0.17 } }; // 남북으로 놓는다. y 앉는 면이 수평일 때의 높이, seat 가운데에서 앉는 자리까지, grab 앉은 곳에서 손잡이까지(옆, 위, 앞), near 팔이 짧은 캐릭터가 당겨 앉는 거리
export const SPRING = [[-4.6, 5, '#e07f5f', 0.5], [-3.0, 6.6, '#7fae8c', 1.6], [3.6, 5.6, '#e6b84d', 2.6]]; // 흔들 놀이
// 땅에서 차지하는 자리 [이름, x0, z0, x1, z1]. 그네는 가장 크게 흔들릴 때 뻗은 발끝까지, 미끄럼틀은 내려서는 자리까지
const swept = SWING.L * Math.sin(SWING.max), FOOT = 0.75;
export const AREAS = [
  ['데크와 계단', DECK.a.x - DECK.a.s, DECK.a.z - DECK.a.s, STAIRS.x + STAIRS.n * STAIRS.go + 0.5, DECK.a.z + DECK.a.s],
  ...Object.values(SLIDES).map((s) => { const L = s.run + s.out + 0.9, [a, b] = s.d; return [`미끄럼틀 ${s.name}`, Math.min(s.x, s.x + a * L) - 0.36 * Math.abs(b), Math.min(s.z, s.z + b * L) - 0.36 * Math.abs(a), Math.max(s.x, s.x + a * L) + 0.36 * Math.abs(b), Math.max(s.z, s.z + b * L) + 0.36 * Math.abs(a)]; }),
  ['그네', -SWING.post - 0.2, SWING.z - swept - 0.4, SWING.post + 0.2, SWING.z + swept + FOOT],
  ['시소', SAW.x - 0.35, SAW.z - SAW.half - 0.1, SAW.x + 0.35, SAW.z + SAW.half + 0.1],
  ...SPRING.map(([x, z], i) => [`흔들 놀이 ${i + 1}`, x - 0.55, z - 0.55, x + 0.55, z + 0.55]),
];

// ── 그네: 진자. a 각도(+ 앞), w 각속도, goal 발을 굴러서 채우는 중인 힘, wait 다음 발 구르기까지 ──
const K = 9.8 / SWING.L, W = Math.sqrt(K), up = (a) => K * (1 - Math.cos(a)), power = (s) => (s.w * s.w) / 2 + up(s.a);
export const still = () => ({ a: 0, w: 0, goal: 0, wait: 0 });
export const peak = (s) => Math.acos(clamp(1 - power(s) / K, -1, 1)); // 이대로 두면 올라갈 각도
export const rise = (a) => SWING.L * (1 - Math.cos(a)); // 그 각도에서 올라간 높이(m)
export const phase = (s) => Math.atan2(s.w / W, -s.a); // 0 뒤에서 가장 높을 때, π/2 앞으로 나가며 맨 아래, ±π 앞에서 가장 높을 때
export const left = (s) => { const p = -phase(s); return (p < 0 ? p + 2 * Math.PI : p) / W; }; // 뒤에서 가장 높을 때까지 남은 시간(초)
// dt초만큼 흔들린다. 앞·뒤 끝에 닿으면 'front'·'back', 맨 아래를 지나면 'low'
export function swing(s, dt, drag = 0.055) {
  const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n; let ev = ''; s.wait = Math.max(0, s.wait - dt);
  for (let i = 0; i < n; i++) {
    const { a, w } = s; s.w = (w - K * Math.sin(a) * h) * Math.exp(-drag * h);
    if (s.goal) { if (s.w >= 0) s.w += 1.6 * h; if (power(s) >= s.goal) { if (s.w > 0) s.w = Math.sqrt(Math.max(0, 2 * (s.goal - up(a)))); s.goal = 0; } else if (w > 0 && s.w <= 0) s.goal = 0; } // 앞으로 나가는 동안 조금씩 밀어 준다
    s.a += s.w * h; if (w > 0 && s.w <= 0) ev = 'front'; else if (w < 0 && s.w >= 0) ev = 'back'; else if (a * s.a < 0) ev = 'low';
  }
  return ev;
}
// 발 구르기: 2 딱 맞음, 1 좋음, 0 이번에는 이미 굴렀음, -1 이름(뒤로 가는 중), -2 늦음(앞으로 다 나감)
export function kick(s) {
  if (s.wait) return 0; const A = peak(s), p = phase(s), calm = A < 0.1, q = calm ? 1 : p > -0.45 && p < 0.55 ? 2 : p > -0.9 && p < 1.3 ? 1 : p < 0 ? -1 : -2; s.wait = q > 0 ? 1 : 0.3;
  if (q > 0) s.goal = up(Math.min(SWING.max, calm ? 0.26 : A + (q > 1 ? 0.13 : 0.085))); else s.w *= 0.95; return q;
}

// 연속으로 이어지려면 딱 맞는 때에서 이만큼(초) 안에 굴러야 한다. 이을수록 좁아져서 언젠가는 끊긴다. w: 처음의 폭(그네, 시소), LAG: 손가락이 화면을 거쳐 오느라 늦는 만큼은 봐준다
export const SNUG = { swing: 0.24, saw: 0.15 }, snug = (run, w) => Math.max(0.05, w * 0.95 ** run), LAG = 0.02, slip = (s) => phase(s) / W; // slip: 그네가 뒤에서 가장 높을 때부터 지난 시간. 그 전이면 -

// ── 시소: ph 0 내가 땅, 1 올라감, 2 친구가 땅, 3 내려옴. pow 0~1 세기, got 이번에 구른 발 ──
export const level = () => ({ ph: 3, t: 0, pow: 0, got: 0, wait: 0 });
export const span = (s) => (s.ph % 2 ? 1.05 - 0.42 * s.pow : 0.5 - 0.26 * s.pow); // 지금 하는 일에 걸리는 시간
export const tilt = (s) => { const k = clamp(s.t / span(s)), e = 0.5 * k + 0.5 * k * k * (3 - 2 * k); return SAW.tilt * [-1, 2 * e - 1, 1, 1 - 2 * e][s.ph]; }; // 내 쪽이 올라가면 +
export const hop = (pow) => 0.03 + 0.4 * pow * pow; // 꼭대기에서 엉덩이가 떠오르는 높이
export const crest = (pow) => SAW.y + SAW.seat * Math.sin(SAW.tilt) + hop(pow); // 가장 높이 올라간 자리
// dt초만큼 움직인다. 새로 시작한 일을 돌려준다: 'down' 내가 땅에 닿음, 'go' 올라가기 시작, 'up' 꼭대기(친구가 땅에 닿음), 'back' 내려오기 시작
export function saw(s, dt) {
  s.t += dt; s.wait = Math.max(0, s.wait - dt); const n = span(s); if (s.t < n) return ''; s.t = Math.min(s.t - n, 0.05);
  if (s.ph === 0) { s.pow = clamp(s.pow + (s.got ? [0, 0.11, 0.18][s.got] : -0.12)); s.got = 0; } s.ph = (s.ph + 1) % 4; return ['down', 'go', 'up', 'back'][s.ph];
}
export const land = (s) => (s.ph === 0 ? -s.t : s.ph === 3 ? span(s) - s.t : s.ph === 2 ? span(s) - s.t + 1.05 - 0.42 * s.pow : 9); // 내가 땅에 닿을 때까지 남은 시간. 닿은 뒤에는 -
export function stomp(s) { // 돌려주는 값은 kick과 같다
  if (s.wait || s.got) return 0; const t = land(s), q = Math.abs(t) < 0.15 ? 2 : t < 0.34 ? 1 : s.ph === 1 ? -2 : -1; s.wait = 0.3; if (q > 0) s.got = q; else s.pow = clamp(s.pow - 0.01); return q;
}

// ── 미끄럼틀: 데크 끝에서 u만큼 나간 곳의 [높이, 기울기] ──
export const chute = (S, u) => { const t = clamp(u / S.run), d = S.h + 0.03 - LIP; return [S.h + 0.03 - d * t * t * (3 - 2 * t), Math.atan((d * 6 * t * (1 - t)) / S.run)]; };
export function glide(S, s, dt) { // s: { u 나간 길이, v 빠르기 }. 끝까지 내려오면 true
  const [, a] = chute(S, s.u); s.v = Math.max(0.55, s.v + (9.8 * (Math.sin(a) - 0.13 * Math.cos(a)) - 0.1 * s.v * s.v) * dt); s.u += s.v * Math.cos(a) * dt; return s.u >= S.run + S.out;
}
