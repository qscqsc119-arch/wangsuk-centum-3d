// 펫 여섯 마리. 머리가 몸만큼 크고 다리가 짧은 아기 동물을 둥근 도형으로 만든다. 앞은 +z, 발밑이 원점, 키는 0.5m쯤
import * as THREE from 'three';
import { love, part, wear } from './actor.js';

const { sin, cos, abs, max, PI } = Math, S = THREE.MathUtils.smoothstep, R = 0.15, sides = [-1, 1]; // R: 머리 반지름
const eyes = (x = 0.45, s = 1, y = -0.08, z = 0.86) => part((g) => { for (const k of sides) { const u = k * R * x; g.ball('a', u, 0, 0, R * 0.15 * s, R * 0.19 * s, R * 0.09, '#231a17'); g.ball('a', u + R * 0.05 * s, R * 0.075 * s, R * 0.068, R * 0.058 * s, R * 0.065 * s, R * 0.035, '#ffffff', { d: 1 }); g.ball('a', u - R * 0.05 * s, -R * 0.07 * s, R * 0.07, R * 0.03 * s, R * 0.03 * s, R * 0.025, '#ffffff', { d: 1 }); } }, 0, R * y, R * z), look2 = (x, s, y = -0.08, z = 0.86, col) => ({ eyes: eyes(x, s, y, z), glad: glad(x, y, z, col) });
const glad = (x, y, z, col = '#231a17') => { const o = part((g) => { for (const k of sides) g.add('a', new THREE.TorusGeometry(R * 0.15, R * 0.042, 7, 14, PI), k * R * x, 0, 0, col, { ry: k * 0.34 }); }, 0, R * (y - 0.06), R * (z + 0.06)); o.visible = false; return o; }; // 신날 때의 반달눈
const blush = (g, x = 0.68, y = -0.34, z = 0.66, col = '#f7a79f') => { for (const k of sides) g.ball('a', k * R * x, R * y, R * z, R * 0.17, R * 0.1, R * 0.05, col, { ry: k * 0.78 }); };
const caps = (g, x, y, z, r, len, col, o) => g.add('a', new THREE.CapsuleGeometry(r, len, 5, 12), x, y, z, col, o);
const tube = (g, pts, r, col) => g.add('a', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 18, r, 9), 0, 0, 0, col);
const smile = (g, y, z, col = '#4a342c') => { for (const k of sides) g.add('a', new THREE.TorusGeometry(R * 0.085, R * 0.02, 5, 10, PI), k * R * 0.085, R * y, R * z, col, { rz: PI }); };
const LEG = 0.085, legs4 = (col, paw, r = 0.036) => [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => part((g) => { caps(g, 0, -LEG / 2 + 0.012, 0, r, LEG - r, col); g.ball('a', 0, -LEG + 0.024, 0.012, r * 1.12, 0.026, r * 1.3, paw); }, x * 0.058, LEG, z > 0 ? 0.062 : -0.07));

const MAKE = {
  pom() { // 솜뭉치 포메라니안
    const F = '#fff4e2', D = '#f6dcb4', puff = (g, list, col) => { for (const [x, y, z, r] of list) g.ball('a', x, y, z, r, r * 0.96, r * 0.9, col); };
    const head = part((g) => {
      g.ball('a', 0, 0, 0, R * 0.98, R * 0.94, R * 0.92, F, { d: 3 }); for (const k of sides) puff(g, [[k * R * 0.74, -R * 0.36, R * 0.12, R * 0.48], [k * R * 0.42, -R * 0.68, R * 0.2, R * 0.46], [k * R * 0.86, R * 0.06, -R * 0.12, R * 0.4], [k * R * 0.34, R * 0.68, R * 0.1, R * 0.38]], F); puff(g, [[0, -R * 0.78, R * 0.1, R * 0.46], [0, R * 0.8, -R * 0.08, R * 0.36]], F);
      g.ball('a', 0, -R * 0.34, R * 0.84, R * 0.36, R * 0.27, R * 0.26, '#ffffff'); g.ball('a', 0, -R * 0.2, R * 1.08, R * 0.12, R * 0.09, R * 0.07, '#2c2220'); smile(g, -0.38, 1.08); g.ball('a', 0, -R * 0.5, R * 1.04, R * 0.085, R * 0.12, R * 0.04, '#f1818c', { rx: -0.25 }); blush(g, 0.66, -0.3, 0.72);
      for (const k of sides) { g.ball('a', k * R * 0.62, R * 0.86, -R * 0.04, R * 0.25, R * 0.36, R * 0.14, D, { rz: -k * 0.42 }); g.ball('a', k * R * 0.61, R * 0.85, R * 0.06, R * 0.14, R * 0.23, R * 0.08, '#f7b5a8', { rz: -k * 0.42 }); }
    });
    const body = part((g) => { g.ball('a', 0, 0, 0, 0.112, 0.105, 0.135, F, { d: 3 }); puff(g, [[-0.07, 0.01, 0.06, 0.066], [0.07, 0.01, 0.06, 0.066], [0, -0.02, 0.1, 0.068], [-0.075, -0.01, -0.05, 0.066], [0.075, -0.01, -0.05, 0.066], [0, 0.055, -0.03, 0.07]], F); g.add('a', new THREE.TorusGeometry(0.083, 0.013, 7, 24), 0, 0.07, 0.066, '#e4574c', { rx: 1.15 }); g.ball('a', 0, 0.036, 0.152, 0.019, 0.019, 0.019, '#f2be3f'); });
    return { head, body, legs: legs4(F, '#ffffff'), tail: part((g) => puff(g, [[0, 0.03, -0.015, 0.055], [0, 0.075, 0.005, 0.06], [0, 0.1, 0.04, 0.045]], D), 0, 0.045, -0.115), ...look2(0.43, 1.05), wag: 11 };
  },
  cheese() { // 치즈 고양이
    const F = '#f6b866', D = '#e08c3a', W = '#fff7ea';
    const head = part((g) => {
      g.ball('a', 0, 0, 0, R * 1.04, R * 0.92, R * 0.92, F, { d: 3 }); for (const k of sides) { g.ball('a', k * R * 0.2, -R * 0.38, R * 0.76, R * 0.28, R * 0.21, R * 0.2, W); g.add('a', new THREE.ConeGeometry(R * 0.36, R * 0.62, 18), k * R * 0.6, R * 0.86, -R * 0.02, F, { rz: -k * 0.32, sz: 0.5 }); g.add('a', new THREE.ConeGeometry(R * 0.22, R * 0.42, 14), k * R * 0.595, R * 0.83, R * 0.09, '#f9b9ae', { rz: -k * 0.32, sz: 0.42 }); for (const j of [0, 1]) caps(g, k * R * 0.96, -R * (0.12 + j * 0.2), R * 0.32, R * 0.045, R * 0.2, D, { rz: PI / 2 - k * 0.12, ry: k * 0.9 }); }
      for (const [x, l] of [[0, 0.3], [-0.24, 0.2], [0.24, 0.2]]) caps(g, R * x, R * 0.7, R * (0.58 - abs(x) * 0.12), R * 0.055, R * l, D, { rx: -0.95 }); g.ball('a', 0, -R * 0.52, R * 0.68, R * 0.24, R * 0.16, R * 0.16, W); g.ball('a', 0, -R * 0.25, R * 0.95, R * 0.075, R * 0.055, R * 0.05, '#f08a86'); smile(g, -0.34, 0.96); blush(g, 0.7, -0.32, 0.66);
    });
    const body = part((g) => { g.ball('a', 0, 0, 0, 0.098, 0.096, 0.135, F, { d: 3 }); g.ball('a', 0, -0.018, 0.092, 0.066, 0.07, 0.062, W, { d: 4 }); for (const z of [-0.09, -0.045, 0]) g.add('a', new THREE.TorusGeometry(0.087 - z * z * 3.4, 0.011, 6, 20, 1.9), 0, 0.006, z, D, { rz: PI / 2 - 0.95 }); g.add('a', new THREE.TorusGeometry(0.07, 0.012, 7, 24), 0, 0.066, 0.068, '#3f8f7c', { rx: 1.15 }); g.ball('a', 0, 0.036, 0.142, 0.018, 0.018, 0.018, '#f2be3f'); });
    return { head, body, legs: legs4(F, W, 0.031), tail: part((g) => { tube(g, [[0, 0, 0], [0, 0.03, -0.06], [0, 0.11, -0.085], [0, 0.18, -0.055], [0, 0.21, -0.07]], 0.021, F); g.ball('a', 0, 0.212, -0.072, 0.0225, 0.028, 0.0225, W); }, 0, 0.03, -0.12), ...look2(0.46, 1.08), wag: 3 };
  },
  bunny() { // 흰 토끼
    const F = '#fffaf5', P = '#f9bcb6';
    const head = part((g) => {
      g.ball('a', 0, 0, 0, R, R * 0.94, R * 0.92, F, { d: 3 }); for (const k of sides) { g.ball('a', k * R * 0.17, -R * 0.36, R * 0.8, R * 0.24, R * 0.19, R * 0.17, '#ffffff'); g.box('a', k * R * 0.05 - R * 0.045, -R * 0.6, R * 0.84, k * R * 0.05 + R * 0.045, -R * 0.44, R * 0.9, '#ffffff'); }
      g.ball('a', 0, -R * 0.23, R * 0.94, R * 0.085, R * 0.06, R * 0.05, '#ee7f86'); smile(g, -0.33, 0.965); blush(g, 0.68, -0.32, 0.68, '#fba9ab'); for (const k of sides) g.ball('a', R * 0.62 + k * R * 0.17, R * 0.8, R * 0.34, R * 0.17, R * 0.13, R * 0.08, '#ef8fa0', { rz: k * 0.35 - 0.5 }); g.ball('a', R * 0.62, R * 0.8, R * 0.38, R * 0.075, R * 0.08, R * 0.07, '#d9667b');
    });
    const ears = sides.map((k) => part((g) => { g.ball('a', 0, R * 0.66, 0, R * 0.23, R * 0.78, R * 0.13, F, { d: 3 }); g.ball('a', 0, R * 0.68, R * 0.07, R * 0.13, R * 0.58, R * 0.08, P); }, k * R * 0.36, R * 0.72, -R * 0.1)); head.add(...ears);
    const body = part((g) => { g.ball('a', 0, -0.004, -0.012, 0.106, 0.1, 0.13, F, { d: 3 }); g.ball('a', 0, -0.012, 0.062, 0.076, 0.076, 0.082, '#ffffff'); for (const k of sides) g.ball('a', k * 0.066, -0.026, -0.06, 0.056, 0.064, 0.074, F); });
    return { head, body, ears, legs: legs4(F, '#ffffff', 0.033), tail: part((g) => g.ball('a', 0, 0, 0, 0.044, 0.044, 0.044, '#ffffff'), 0, 0.02, -0.142), ...look2(0.47, 1.08), wag: 14, hop: 1 };
  },
  panda() {
    const F = '#fdfbf6', K = '#34312f';
    const head = part((g) => {
      g.ball('a', 0, 0, 0, R * 1.08, R * 0.95, R * 0.94, F, { d: 3 }); for (const k of sides) { g.ball('a', k * R * 0.76, R * 0.74, -R * 0.06, R * 0.33, R * 0.33, R * 0.2, K); g.ball('a', k * R * 0.49, -R * 0.1, R * 0.79, R * 0.27, R * 0.34, R * 0.12, K, { rz: k * 0.5, ry: k * 0.42 }); g.ball('a', k * R * 0.14, -R * 0.4, R * 0.86, R * 0.2, R * 0.16, R * 0.14, '#ffffff'); }
      g.ball('a', 0, -R * 0.27, R * 0.97, R * 0.11, R * 0.08, R * 0.06, '#2c2624'); smile(g, -0.37, 1); blush(g, 0.78, -0.42, 0.62); caps(g, 0, R * 1.06, 0, R * 0.035, R * 0.2, '#6b9b4a'); for (const k of sides) g.ball('a', k * R * 0.17, R * 1.24, 0, R * 0.2, R * 0.075, R * 0.11, '#7fb558', { rz: k * 0.42 });
    });
    const body = part((g) => { g.ball('a', 0, 0, -0.008, 0.118, 0.11, 0.138, F, { d: 3 }); g.add('a', new THREE.TorusGeometry(0.066, 0.05, 14, 30), 0, 0.006, 0.052, K, { sz: 0.85 }); });
    return { head, body, legs: legs4(K, K, 0.041), tail: part((g) => g.ball('a', 0, 0, 0, 0.032, 0.03, 0.03, F), 0, 0, -0.142), ...look2(0.44, 1, -0.07, 0.905, '#ffffff'), wag: 8 };
  },
  pengu() { // 회색 솜털 아기 펭귄
    const F = '#a9b6c3', K = '#39404a', W = '#fbfaf6';
    const head = part((g) => { g.ball('a', 0, 0, 0, R * 0.98, R * 0.93, R * 0.92, K, { d: 3 }); for (const k of sides) g.ball('a', k * R * 0.38, -R * 0.12, R * 0.4, R * 0.5, R * 0.58, R * 0.53, W, { d: 3 }); g.ball('a', 0, -R * 0.42, R * 0.42, R * 0.54, R * 0.38, R * 0.44, W, { d: 3 }); g.add('a', new THREE.ConeGeometry(R * 0.13, R * 0.27, 14), 0, -R * 0.2, R * 1.0, '#f3a13c', { rx: PI / 2 + 0.12, sx: 1.25, sz: 0.75 }); blush(g, 0.62, -0.38, 0.72); });
    const body = part((g) => { g.ball('a', 0, 0, 0, 0.122, 0.138, 0.112, F, { d: 3 }); g.ball('a', 0, -0.02, 0.06, 0.084, 0.106, 0.074, W, { d: 4 }); g.add('a', new THREE.TorusGeometry(0.1, 0.026, 10, 30), 0, 0.074, 0.004, '#e4675c', { rx: PI / 2, sy: 0.95 }); g.rbox('a', 0.03, -0.03, 0.1, 0.074, 0.07, 0.136, 0.012, '#e4675c'); g.rbox('a', 0.0295, -0.024, 0.0995, 0.0745, -0.006, 0.1365, 0.006, '#fbeee4'); });
    return { head, body, wings: sides.map((k) => part((g) => g.ball('a', k * 0.012, -0.062, 0, 0.022, 0.076, 0.042, F), k * 0.108, 0.05, 0)), feet: ['#f3a13c', 0.042, 0.052], tail: part((g) => g.ball('a', 0, 0, 0, 0.034, 0.018, 0.035, F, { rx: 0.5 }), 0, -0.09, -0.1), ...look2(0.4, 0.95, -0.02, 0.88), at: 0.166 };
  },
  duck() { // 노란 아기 오리
    const F = '#ffdc63', D = '#f8c63f', O = '#f59b41';
    const head = part((g) => { g.ball('a', 0, 0, 0, R * 0.97, R * 0.94, R * 0.92, F, { d: 3 }); g.ball('a', 0, -R * 0.26, R * 0.98, R * 0.3, R * 0.085, R * 0.24, O); g.ball('a', 0, -R * 0.37, R * 0.92, R * 0.23, R * 0.06, R * 0.18, '#e6842e'); blush(g, 0.68, -0.28, 0.68, '#fba77f'); for (const [x, z, a] of [[0, 0, 0], [-0.1, -0.05, 0.45], [0.1, -0.05, -0.45]]) caps(g, R * x, R * 1.02, R * z, R * 0.05, R * 0.24, D, { rz: a, rx: -0.3 }); });
    const body = part((g) => { g.ball('a', 0, 0, -0.012, 0.112, 0.1, 0.132, F, { d: 3 }); g.ball('a', 0, -0.012, 0.045, 0.086, 0.08, 0.086, '#ffe894'); });
    return { head, body, wings: sides.map((k) => part((g) => { g.ball('a', k * 0.012, -0.03, -0.022, 0.024, 0.05, 0.07, D, { rx: 0.35 }); }, k * 0.1, 0.034, 0.012)), feet: [O, 0.045, 0.056], tail: part((g) => g.ball('a', 0, 0.02, -0.02, 0.04, 0.03, 0.05, D, { rx: 0.75 }), 0, 0.035, -0.125), ...look2(0.46, 1.02, 0.02, 0.86), at: 0.136, lift: -0.012 };
  },
};

// 자세: ph 걸음, k 걷는 빠르기(0 섬, 1 달림), t 시간, sit 앉은 정도, joy 신난 정도, look·nod 고개, low 땅 냄새를 맡는 정도, up 사람을 태운 정도(몸이 길어지고 머리가 앞으로 나와 등에 앉을 자리가 생긴다. 펭귄은 배로 엎드린다)
// seat: 등에 앉는 자리 [위, 앞], hull 안에서 잰 값
const SEAT = { pom: [0.262, -0.068], cheese: [0.238, -0.064], bunny: [0.238, -0.068], panda: [0.254, -0.068], pengu: [0.12, -0.098], duck: [0.222, -0.066] };
export function makePet(id) {
  const m = MAKE[id](), root = new THREE.Group(), hull = new THREE.Group(), bird = !!m.feet, y0 = m.at ?? 0.15, hy = (bird ? y0 + 0.17 : 0.31) + (m.lift || 0), hz = bird ? (id === 'duck' ? 0.05 : 0.012) : 0.072;
  const legs = m.legs || sides.map((k) => part((g) => { const [c, w, l] = m.feet; caps(g, 0, 0.03, 0, 0.012, 0.03, c); g.ball('a', 0, 0.011, 0.018, w * 0.86, 0.013, l, c); for (const j of [-1, 0, 1]) g.ball('a', j * w * 0.55, 0.01, 0.018 + l * 0.72, w * 0.33, 0.011, l * 0.36, c); }, k * 0.05, 0, 0));
  m.head.add(m.eyes, m.glad); m.body.position.y = y0; m.head.position.set(0, hy, hz); m.tail.position.y += y0; const tz = m.tail.position.z, lz = legs.map((l) => l.position.z), sy = SEAT[id]; for (const w of m.wings || []) w.position.y += y0; hull.add(m.body, m.head, m.tail, ...(m.wings || []), ...(bird ? [] : legs)); root.add(hull); if (bird) root.add(...legs); root.rotation.order = 'YXZ'; const heart = love(0.075, 0, 0, 0); root.add(heart); const seed = Math.random() * 9;
  const o = { id, root, h: hy + R * (id === 'bunny' ? 2.1 : 1.15), out: (v) => wear(root, v), hull, seat: (v) => { hull.updateMatrix(); return v.set(0, ...sy).applyMatrix4(hull.matrix); }, head: (v) => m.head.getWorldPosition(v), pose(ph, k, t, sit, joy, look, nod, low = 0, up = 0) {
    const G = S(k, 0.35, 0.9), b = sin(t * 2.3 + seed), blink = (t + seed) % 3.4 < 0.13, hop = joy * abs(sin(t * 8.5)); const belly = id === 'pengu' ? up : 0; m.body.scale.set(1 + 0.012 * b, (1 - 0.008 * b) * (1 + 0.15 * belly), (1 + 0.012 * b) * (1 + 0.3 * (up - belly))); m.head.position.z = hz + 0.082 * up - 0.132 * belly; m.head.position.y = hy + 0.035 * belly; m.tail.position.z = tz - 0.04 * up; m.eyes.scale.y = blink ? 0.1 : 1; m.glad.visible = joy > 0.35; m.eyes.visible = !m.glad.visible; m.head.rotation.set(0, look, 0); hull.position.set(0, hop * 0.09, 0); hull.rotation.set(0, 0, 0); hull.scale.setScalar(1);
    if (bird) {
      const s = sin(ph); hull.rotation.z = s * 0.17 * Math.min(1, k * 1.6); hull.rotation.x = 0.2 * G + 0.3 * low; hull.position.y += abs(cos(ph)) * 0.022 * k - 0.03 * sit; legs.forEach((l, i) => { const a = ph + i * PI; l.position.set((i - 0.5) * 0.1, max(0, sin(a)) * 0.045 * k + hop * 0.09, cos(a) * 0.045 * k + 0.05 * sit); l.rotation.x = -max(0, sin(a)) * 0.5 * k; if (belly) { l.position.set((i - 0.5) * 0.12, 0.1 + 0.015 * sin(a) * k, -0.165); l.rotation.x = 1.45 + 0.3 * sin(a) * k; } }); if (belly) { hull.rotation.x += 1.27 * belly; hull.position.y += 0.088 * belly; hull.position.z -= 0.14 * belly; }
      m.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.16 + 0.03 * b + (0.85 + 0.4 * sin(t * 26)) * max(G, joy) + belly * (0.75 + 0.4 * sin(ph) * k)); }); m.tail.rotation.y = sin(t * 9) * 0.35 * max(0.3, joy);
    } else {
      const lead = m.hop ? 1 : G, trot = [0, PI, PI, 0], gal = m.hop ? [0, 0, PI, PI] : [0, 0.5, PI, PI + 0.5], up = max(0, sin(ph)); hull.position.y += (up * (m.hop ? 0.1 : 0.05) * lead + abs(sin(ph)) * 0.012 * (1 - lead)) * Math.min(1, k * 1.5); hull.rotation.x = cos(ph) * 0.17 * lead * Math.min(1, k * 1.4) - 0.42 * sit + 0.2 * low;
      legs.forEach((l, i) => { l.position.z = lz[i] + (i < 2 ? 0.05 : -0.05) * up; const a = sin(ph + 0.5 + trot[i]) * (1 - lead) + sin(ph + 0.5 + gal[i]) * lead, f = i < 2; l.rotation.x = a * 0.95 * Math.min(1, k * 1.3) + (f ? 0.42 : -0.95) * sit; l.scale.y = f ? 1 + 0.24 * sit : 1; });
      m.tail.rotation.set(m.wag > 9 ? -0.2 : 0, 0, sin(t * m.wag + seed) * (m.wag > 5 ? 0.5 : 0.24) * (0.55 + 0.45 * joy)); m.head.rotation.x = -hull.rotation.x * 0.8;
      if (m.ears) m.ears.forEach((e, i) => { const d = i ? 1 : -1; e.rotation.set((-0.12 - 0.75 * G) * (1 - 0.6 * up) - 0.22 * cos(ph - 0.9) * k + 0.05 * b, 0, -d * (0.14 + 0.24 * up + 0.03 * b) - (i ? 0.16 * (1 - G) * S(sin(t * 0.7 + seed), 0.6, 0.9) : 0)); });
    }
    m.head.rotation.x += nod + 0.55 * low + 0.035 * b - 1.27 * belly; m.head.rotation.z = joy * 0.16 * sin(t * 8.5); heart.visible = joy > 0.05; if (joy > 0.05) { heart.position.set(0, this.h - 0.1 * belly + 0.13 + 0.03 * sin(t * 5), m.head.position.z * (up > 0.5) + 0.12 * belly); heart.scale.setScalar(joy * (1 + 0.12 * sin(t * 9))); }
  } };
  o.pose(0, 0, 0, 0, 0, 0, 0, 0, 1); o.top = o.seat(new THREE.Vector3()).y; o.pose(0, 0, 0, 0, 0, 0, 0); return o; // top: 태웠을 때 앉는 자리의 높이
}
