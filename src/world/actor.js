// 플레이 캐릭터 6종. 둥근 기본 도형만으로 만든다.
import * as THREE from 'three';
import { Geo, indoor, planSet } from './kit.js';

export const CAST = [
  { id: 'man', name: '성인 남자', note: '눈높이 1.62m', eye: 1.62, h: 1.76, r: 0.24, walk: 1.75, run: 4.6, skin: '#f0c9a8', hair: '#3b2f28', top: '#46627c', legs: '#b9a98e', shoe: '#f3efe8', cut: 'short' },
  { id: 'woman', name: '성인 여자', note: '눈높이 1.52m', eye: 1.52, h: 1.65, r: 0.22, walk: 1.7, run: 4.5, skin: '#f5d3b7', hair: '#5b4031', top: '#efe3d0', legs: '#7f8f72', shoe: '#c98f73', cut: 'bob', skirt: true },
  { id: 'kid', name: '아이', note: '눈높이 0.98m', eye: 0.98, h: 1.12, r: 0.19, walk: 1.6, run: 4.4, skin: '#f7d5b9', hair: '#46352b', top: '#e0ab43', legs: '#5f7f9e', shoe: '#d8604d', cut: 'cap' },
  { id: 'senior', name: '어르신', note: '눈높이 1.48m', eye: 1.48, h: 1.62, r: 0.23, walk: 1.45, run: 3.4, skin: '#eec5a3', hair: '#e4e2de', top: '#8f5f58', legs: '#8a8f95', shoe: '#5c4c42', cut: 'short', glasses: true },
  { id: 'dog', name: '강아지', note: '눈높이 0.42m', eye: 0.42, h: 0.55, r: 0.18, walk: 1.7, run: 5.2, pet: 'dog', fur: '#d9a066', belly: '#fbf1e2', dark: '#3a2c25' },
  { id: 'cat', name: '고양이', note: '눈높이 0.30m', eye: 0.3, h: 0.4, r: 0.15, walk: 1.5, run: 5.0, pet: 'cat', fur: '#9aa0a6', belly: '#f7f5f1', dark: '#4b5157' },
];
const PI2 = Math.PI / 2;
export const actorLight = planSet(); // 지금 있는 구역의 빛 지도를 그때그때 물려받는다
const skinMat = indoor(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), true, actorLight);
const M = { a: skinMat };
// 카메라가 등에 바짝 붙었을 때 쓰는 비치는 재질. 팔다리가 겹쳐 비치지 않게 깊이만 먼저 그린다
const ghost = indoor(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, transparent: true }), true, actorLight), first = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
const part = (fn, x = 0, y = 0, z = 0) => { const g = new Geo(); fn(g); const o = g.build(M, { receive: true }), t = new THREE.Mesh(o.children[0].geometry, first); t.renderOrder = 4; t.visible = false; o.add(t); o.position.set(x, y, z); return o; };
// 모든 동작은 처음 만든 자세에서 시작한다. 자리·회전·크기를 다 되돌려야 골프에서 숙인 머리와 팔이 걸을 때 남지 않는다
const rest = (root) => { for (const o of root.children) { o.userData.p ??= o.position.clone(); o.position.copy(o.userData.p); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); } };
const caps = (g, x, y0, z, r, len, col, o) => g.add('a', new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 5, 12), x, y0 + len / 2, z, col, o);

// 골프 스윙. 발 자리가 원점이고 왼쪽(+x)이 홀, 앞(+z)이 공. C 두 어깨의 가운데, k 키, b 뒤로 든 정도 0~1, f 치고 난 뒤 0~1
// G 손, D 채가 뻗는 쪽, X 채가 움직이는 쪽, len 손에서 공까지
const V3 = THREE.Vector3, DOWN = new V3(0, -1, 0), Z = new V3(0, 0, 1), S = THREE.MathUtils.smoothstep;
export const reach = (k, putt) => k * (putt ? 0.38 : 0.55); // 발에서 공까지
function golf(C, k, b, f, putt) {
  const x = new V3(1, 0, 0), ball = new V3(0, 0.02, reach(k, putt)), at = new V3(0, C.y - k * 0.235, C.z + k * (putt ? 0.02 : 0.06)), arm = at.clone().sub(C), R = arm.length(), D = ball.clone().sub(at), len = D.length(); arm.divideScalar(R); D.divideScalar(len);
  const a = putt ? 0.5 * f - 0.5 * b : 2.35 * f - 2.15 * b, w = a + (putt ? 0 : 1.75 * S(f, 0.12, 0.85) - 1.6 * S(b, 0.02, 0.62)), mix = (o, t) => o.clone().multiplyScalar(Math.cos(t)).addScaledVector(x, Math.sin(t)); // 손목은 일찍 꺾이고 늦게 풀린다
  return { G: mix(arm, a).multiplyScalar(R).add(C), D: mix(D, w), X: D.clone().multiplyScalar(-Math.sin(w)).addScaledVector(x, Math.cos(w)), len };
}
const aim = (o, to, len) => { const d = to.clone().sub(o.position), l = d.length(); o.quaternion.setFromUnitVectors(DOWN, d.divideScalar(l)); o.scale.y = l / len; }; // 팔은 통짜라 손까지 길이를 맞춘다

function human(c) {
  const root = new THREE.Group(), side = (i) => i - 0.5, // 0 왼쪽(-), 1 오른쪽(+)
    H = c.h, leg = H * 0.37, R = H * (c.id === 'kid' ? 0.158 : 0.122), sh = H * 0.115, chest = H * 0.3;
  const L = [-1, 1].map((s) => part((g) => { caps(g, 0, -leg + 0.02, 0, H * 0.05, leg, c.legs); g.ball('a', 0, -leg + H * 0.026, H * 0.022, H * 0.052, H * 0.032, H * 0.08, c.shoe); }, s * H * 0.055, leg, 0));
  const body = part((g) => {
    caps(g, 0, -0.03, 0, sh, chest + 0.06, c.top, { sz: 0.78 });
    if (c.skirt) g.cyl('a', 0, -H * 0.13, 0, H * 0.135, sh * 0.86, H * 0.19, c.legs, 18, { sz: 0.85 });
    g.cyl('a', 0, chest * 0.93, 0, R * 0.36, R * 0.36, H * 0.06 + R * 0.4, c.skin, 10); // 목은 머리 속까지 들어가서 고개를 돌리거나 숙여도 틈이 없다
    if (c.id === 'man') g.rbox('a', -sh * 0.34, chest * 0.28, sh * 0.6, sh * 0.34, chest * 0.9, sh * 0.82, 0.02, '#f4f1ea');
    if (c.id === 'kid') { g.rbox('a', -sh * 0.72, chest * 0.12, -sh * 1.35, sh * 0.72, chest * 0.88, -sh * 0.6, 0.04, '#6f9a86'); g.cyl('a', 0, chest * 0.8, 0, sh * 0.82, sh * 0.6, H * 0.05, '#c9922f', 14); }
    if (c.id === 'senior') g.rbox('a', -sh * 0.2, chest * 0.2, sh * 0.62, sh * 0.2, chest * 0.92, sh * 0.84, 0.02, '#efe9dd');
  }, 0, leg, 0);
  const head = part((g) => {
    g.ball('a', 0, R, 0, R, R * 1.02, R * 0.96, c.skin, { d: 3 });
    for (const s of [-1, 1]) { g.ball('a', s * R * 0.36, R * 0.98, R * 0.88, R * 0.085, R * 0.13, R * 0.06, '#2b2422'); g.ball('a', s * R * 0.56, R * 0.68, R * 0.76, R * 0.13, R * 0.075, R * 0.05, '#efab93'); g.ball('a', s * R * 0.98, R * 0.92, 0, R * 0.12, R * 0.18, R * 0.12, c.skin); }
    g.ball('a', 0, R * 0.8, R * 0.95, R * 0.07, R * 0.06, R * 0.06, '#e2ab8a');
    if (c.glasses) for (const s of [-1, 1]) g.add('a', new THREE.TorusGeometry(R * 0.23, R * 0.03, 6, 18), s * R * 0.36, R * 0.98, R * 0.93, '#5b5048');
    if (c.cut === 'cap') { g.add('a', new THREE.SphereGeometry(R * 1.08, 20, 10, 0, 6.3, 0, 1.5), 0, R * 1.12, -R * 0.02, '#d8604d'); g.add('a', new THREE.CylinderGeometry(R * 0.62, R * 0.62, R * 0.07, 18), 0, R * 1.2, R * 0.86, '#c4513f', { sz: 0.75 }); g.ball('a', 0, R * 0.95, -R * 0.35, R * 0.92, R * 0.75, R * 0.72, c.hair); }
    else { g.add('a', new THREE.SphereGeometry(R * 1.07, 22, 12, 0, 6.3, 0, 1.42), 0, R * 1.02, -R * 0.06, c.hair, { rx: -0.24 }); g.ball('a', 0, R * 1.02, -R * 0.3, R * 0.96, R * (c.cut === 'bob' ? 1.02 : 0.86), R * 0.8, c.hair); g.ball('a', R * 0.18, R * 1.78, R * 0.5, R * 0.56, R * 0.24, R * 0.4, c.hair, { rz: -0.2 }); }
    if (c.cut === 'bob') for (const s of [-1, 1]) g.ball('a', s * R * 0.86, R * 0.7, -R * 0.02, R * 0.3, R * 0.7, R * 0.5, c.hair);
  }, 0, leg + chest + H * 0.035, 0);
  const A = [-1, 1].map((s) => part((g) => { caps(g, 0, -H * 0.264, 0, H * 0.036, H * 0.3, c.top); g.ball('a', 0, -H * 0.269, 0, H * 0.036, H * 0.04, H * 0.036, c.skin); }, s * sh * 0.94, leg + H * 0.25, 0)); // 어깨 속 둥근 끝의 가운데가 축이라 팔을 어디로 들어도 어깨에서 떨어지지 않는다
  const band = part((g) => g.add('a', new THREE.TorusGeometry(R * 1.05, R * 0.1, 8, 26), 0, R * 1.3, -R * 0.03, c.band || '#ff7a59', { rx: PI2 - 0.16 })); band.visible = !!c.band; head.add(band); // 에어로빅 머리띠
  root.add(...L, body, head, ...A);
  const base = (d = 0, y = 0) => { rest(root); for (const o of root.children) o.position.y += y - leg * d; L.forEach((l, i) => { l.scale.y = 1 - d; l.rotation.z = side(i) * d; }); }; // 처음 자세로. d: 무릎을 굽힌 정도, y: 몸을 띄운 높이
  return { root, band, k: H, hand: (i, v) => A[i].localToWorld(v.set(0, -H * 0.269, 0)),
    swing(b, f, putt) {
      const d = 0.1 - 0.06 * f, a = putt ? 0.52 : 0.44 - 0.36 * f, hy = leg * (1 - d), at = (l) => new V3(0, hy + l * Math.cos(a), l * Math.sin(a)), C = at(chest * 0.92), P = at(H * 0.25), s = golf(C, H, b, f, putt), turn = putt ? 0.16 * (f - b) : 1.25 * f - 0.85 * b; base(d);
      body.rotation.set(a, turn * 0.8, 0); head.position.copy(at(chest + H * 0.035)); head.rotation.set(0.62 * (1 - f) + 0.02, putt ? 0.5 * S(f, 0.5, 1) : 1.35 * S(f, 0.25, 1), 0); L.forEach((l, i) => { l.rotation.z = side(i) * (putt ? 0.24 : 0.4) + 0.08 * f; });
      A.forEach((o, i) => { const e = side(i) * 2; o.position.set(e * sh * 0.94 * Math.cos(turn), P.y - e * sh * 0.3 * Math.sin(turn) * Math.sin(a), P.z - e * sh * 0.94 * Math.sin(turn)); aim(o, s.G.clone().addScaledVector(s.D, i ? -0.02 * H : 0.025 * H), H * 0.264); }); return s;
    },
    // 운동 자세. v: 0 준비 ~ 1 박자에 딱 맞는 순간, f: 좌우를 번갈아 하는 동작에서 이번에 쓰는 쪽(±1), b: 음악에 맞춰 무릎을 굽힌 정도
    act(k, v, f = 1, t = 0, b = 0) {
      if (k === 'lift') { base((1 - v) * 0.3); A.forEach((a, i) => { a.rotation.set(-2.72 - 0.34 * v, 0, side(i) * 0.3); a.scale.y = 0.46 + 0.54 * v; }); } // 팔은 통짜라 길이를 줄여서 굽힌 것처럼 보이게 한다
      else if (k === 'jack') { base(b * 0.09, Math.sin(Math.PI * v) * H * 0.07 - leg * (1 - Math.cos(0.42 * v))); L.forEach((l, i) => { l.rotation.z = side(i) * 0.84 * v; }); A.forEach((a, i) => { a.rotation.z = side(i) * (0.34 + 5.1 * v); }); }
      else if (k === 'squat') { base(v * 0.44); A.forEach((a, i) => a.rotation.set(-1.5 * v, 0, side(i) * 0.34 * (1 - v))); }
      else if (k === 'curl') { base(0); A.forEach((a, i) => { const q = i === +(f > 0) ? v : 0; a.rotation.set(-0.2 - 2.1 * q, 0, side(i) * 0.34); a.scale.y = 1 - 0.42 * q; }); }
      else if (k === 'step') { base(b * 0.09, -leg * (1 - Math.cos(0.38 * v))); L.forEach((l, i) => { l.rotation.z = side(i) * (0.76 * v + b * 0.09); }); A.forEach((a, i) => { a.rotation.z = side(i) * (0.34 + (i === +(f > 0) ? 4 : 1.7) * v); }); const q = (body.rotation.z = head.rotation.z = -f * 0.11 * v); for (const o of [head, ...A]) o.position.sub(body.position).applyAxisAngle(Z, q).add(body.position); }
      else { base(b * 0.09); const n = +(f > 0); L[n].rotation.x = -1.3 * v; A.forEach((a, i) => a.rotation.set(i === n ? 0.5 * v : -1.5 * v, 0, side(i) * 0.34)); }
    },
    move(ph, k, air) { base(); const s = Math.sin(ph) * k; L[0].rotation.x = s * 0.75; L[1].rotation.x = -s * 0.75; A[0].rotation.set(-s * 0.7, 0, -0.17); A[1].rotation.set(s * 0.7, 0, 0.17); if (air) { L[0].rotation.x = 0.5; L[1].rotation.x = -0.35; A[0].rotation.z = -0.7; A[1].rotation.z = 0.7; } const b = (Math.abs(Math.cos(ph)) - 1) * k * 0.028 * H; for (const o of [body, head, ...A]) o.position.y += b; head.rotation.z = Math.sin(ph) * k * 0.035; } };
}
function pet(c) {
  const root = new THREE.Group(), dog = c.pet === 'dog', H = c.h, L = dog ? 0.4 : 0.34, lh = H * (dog ? 0.4 : 0.42), br = dog ? 0.115 : 0.078;
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => part((g) => { caps(g, 0, -lh, 0, dog ? 0.034 : 0.024, lh + 0.03, c.fur); g.ball('a', 0, -lh + 0.02, 0.012, dog ? 0.042 : 0.03, 0.024, dog ? 0.052 : 0.038, c.belly); }, s * br * 0.62, lh, f * L * 0.32));
  const body = part((g) => { g.ball('a', 0, br * 0.8, 0, br, br * 0.96, L * 0.56, c.fur, { d: 3 }); g.ball('a', 0, br * 0.55, L * 0.12, br * 0.86, br * 0.78, L * 0.42, c.belly, { d: 3 }); if (dog) g.add('a', new THREE.TorusGeometry(br * 0.8, 0.014, 6, 20), 0, br * 1.25, L * 0.42, '#d8604d', { rx: -0.5 }); }, 0, lh - 0.02, 0);
  const R = dog ? 0.125 : 0.098, head = part((g) => {
    g.ball('a', 0, 0, 0, R, R * 0.94, R * 0.92, c.fur, { d: 3 }); g.ball('a', 0, -R * 0.3, R * 0.72, R * (dog ? 0.5 : 0.36), R * 0.34, R * (dog ? 0.55 : 0.3), c.belly); g.ball('a', 0, -R * 0.12, R * (dog ? 1.22 : 0.99), R * 0.13, R * 0.1, R * 0.08, c.dark);
    for (const s of [-1, 1]) { g.ball('a', s * R * 0.4, R * 0.14, R * 0.84, R * 0.11, R * 0.14, R * 0.07, '#221c1a'); dog ? g.ball('a', s * R * 0.84, R * 0.25, -R * 0.05, R * 0.24, R * 0.58, R * 0.36, '#a8713f', { rz: s * 0.35 }) : g.add('a', new THREE.ConeGeometry(R * 0.36, R * 0.62, 4), s * R * 0.56, R * 0.95, -R * 0.05, c.fur, { rz: -s * 0.24, ry: 0.78 }); }
    if (!dog) for (const s of [-1, 0, 1]) g.box('a', s * R * 0.24 - 0.006, R * 0.62, R * 0.28, s * R * 0.24 + 0.006, R * 0.9, R * 0.62, c.dark);
  }, 0, lh + br * (dog ? 1.9 : 1.8), L * 0.56);
  const tail = part((g) => (dog ? g.ball('a', 0, 0.07, -0.03, 0.03, 0.09, 0.035, c.fur, { rx: -0.5 }) : caps(g, 0, 0, 0, 0.018, 0.27, c.fur, { rx: -0.35 })), 0, lh + br * (dog ? 1.2 : 0.95), -L * 0.5);
  const band = part((g) => g.add('a', new THREE.TorusGeometry(R * 0.93, R * 0.1, 8, 26), 0, R * 0.42, 0, '#ff7a59', { rx: PI2 - 0.1 })); band.visible = false; head.add(band);
  root.add(...legs, body, head, tail);
  const q0 = 1.15, foot = new V3(0, lh * (1 - 0.06 - Math.cos(q0)) + 0.32 * L * Math.sin(q0), 0.68 * L), AX = new V3(1, 0, 0), from = new V3(0, lh, L * 0.32).applyAxisAngle(AX, -q0).add(foot), K = from.y / 0.59;
  return { root, band, k: K, hand: (i, v) => legs[i].localToWorld(v.set(0, -lh + 0.02, 0.012)),
    swing(b, f, putt) { // 네발 친구는 뒷발로 서서 앞발로 채를 잡는다
      rest(root); const s = golf(from, K, b, f, putt), ry = root.rotation.y; root.rotation.x = -q0; root.position.add(foot.clone().applyAxisAngle(new V3(0, 1, 0), ry)); legs.forEach((l, i) => { if (i > 1) { l.rotation.set(q0, 0, (i % 2 ? 1 : -1) * 0.2); l.scale.y = 0.94; } else aim(l, s.G.clone().addScaledVector(s.D, i ? -0.03 * K : 0.03 * K).sub(foot).applyAxisAngle(AX, q0), lh); });
      head.rotation.set(q0 * 0.92 + 0.45 * (1 - f), 0, putt ? 0 : -0.9 * S(f, 0.25, 1)); tail.rotation.z = Math.sin(b * 9 + f * 14) * 0.4; return s;
    },
    // 네발 친구는 뒷발로 서서 앞발을 팔처럼 쓴다
    act(k, v, f = 1, t = 0, b = 0) {
      rest(root); const q = 1.15, d = k === 'lift' ? (1 - v) * 0.25 : k === 'squat' ? v * 0.42 : b * 0.12, s = root.rotation.y, up = { lift: -2.5 - 0.4 * v, squat: -0.5 - v, jack: -0.2, step: -0.2 }[k] ?? 0, back = 0.68 * L;
      root.rotation.x = -q; root.position.x += Math.sin(s) * back; root.position.z += Math.cos(s) * back; root.position.y += lh * (1 - d - Math.cos(q)) + 0.32 * L * Math.sin(q) + (k === 'jack' ? Math.sin(Math.PI * v) * H * 0.12 : 0);
      legs.forEach((l, i) => { const o = i % 2 ? 1 : -1, n = (f > 0) === (i % 2 > 0); if (i < 2) { l.rotation.set(q + (k === 'kick' ? (n ? 0.4 : -1.6) * v - 0.3 : up), 0, k === 'jack' ? o * (0.3 + 2.1 * v) : k === 'step' ? o * (0.3 + (n ? 2 : 0.8) * v) : k === 'lift' ? o * 0.42 : 0); l.scale.y = k === 'lift' ? 0.75 + 0.9 * v : 1; } else { l.rotation.set(q - (k === 'kick' && n ? 1.2 * v : 0), 0, k === 'jack' || k === 'step' ? o * 0.4 * v : 0); l.scale.y = 1 - d; } });
      head.rotation.x = q * 0.92; tail.rotation.z = Math.sin(t * 9) * 0.4;
    },
    move(ph, k, air, t) { rest(root); legs.forEach((l, i) => { l.rotation.x = air ? (i < 2 ? -0.7 : 0.7) : Math.sin(ph * 1.5 + (i === 0 || i === 3 ? 0 : Math.PI)) * k * 0.75; }); body.position.y += Math.abs(Math.sin(ph * 1.5)) * k * 0.018; tail.rotation.z = Math.sin(t * (dog ? 9 : 2)) * (dog ? 0.45 : 0.25); head.rotation.x = Math.sin(ph * 1.5) * k * 0.06; } };
}
export function makeActor(id, look) { // look: 옷 색을 바꿀 때
  const c = { ...(CAST.find((x) => x.id === id) || CAST[0]), ...look }, a = c.pet ? pet(c) : human(c); let thin = false; a.c = c; a.root.rotation.order = 'YXZ';
  a.fade = (v) => { ghost.opacity = v; if (thin !== v < 0.99) { thin = !thin; for (const { children: [m, t] } of a.root.children) { m.material = thin ? ghost : skinMat; m.renderOrder = thin ? 5 : 0; t.visible = thin; } } }; // v: 1이면 평소 모습, 0에 가까울수록 투명
  return a;
}
