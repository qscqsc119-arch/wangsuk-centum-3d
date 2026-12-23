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
export const actorLight = planSet(); // 지금 있는 구역의 빛 지도를 그때그때 물려받는다
const skinMat = indoor(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), true, actorLight);
const M = { a: skinMat };
// 카메라가 등에 바짝 붙었을 때 쓰는 비치는 재질. 팔다리가 겹쳐 비치지 않게 깊이만 먼저 그린다
const ghost = indoor(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, transparent: true }), true, actorLight), first = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
const part = (fn, x = 0, y = 0, z = 0) => { const g = new Geo(); fn(g); const o = g.build(M, { receive: true }), t = new THREE.Mesh(o.children[0].geometry, first); t.renderOrder = 4; t.visible = false; o.add(t); o.position.set(x, y, z); return o; };
const caps = (g, x, y0, z, r, len, col, o) => g.add('a', new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 5, 12), x, y0 + len / 2, z, col, o);

function human(c) {
  const root = new THREE.Group(), H = c.h, leg = H * 0.37, R = H * (c.id === 'kid' ? 0.158 : 0.122), sh = H * 0.115, chest = H * 0.3;
  const L = [-1, 1].map((s) => part((g) => { caps(g, 0, -leg + 0.02, 0, H * 0.05, leg, c.legs); g.ball('a', 0, -leg + H * 0.026, H * 0.022, H * 0.052, H * 0.032, H * 0.08, c.shoe); }, s * H * 0.055, leg, 0));
  const body = part((g) => {
    caps(g, 0, -0.03, 0, sh, chest + 0.06, c.top, { sz: 0.78 });
    if (c.skirt) g.cyl('a', 0, -H * 0.13, 0, H * 0.135, sh * 0.86, H * 0.19, c.legs, 18, { sz: 0.85 });
    g.cyl('a', 0, chest * 0.93, 0, R * 0.36, R * 0.36, H * 0.06, c.skin, 10);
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
  const A = [-1, 1].map((s) => part((g) => { caps(g, 0, -H * 0.29, 0, H * 0.036, H * 0.3, c.top); g.ball('a', 0, -H * 0.295, 0, H * 0.036, H * 0.04, H * 0.036, c.skin); }, s * sh * 0.94, leg + chest * 0.92, 0));
  root.add(...L, body, head, ...A);
  return { root, move(ph, k, air) { const s = Math.sin(ph) * k; L[0].rotation.x = s * 0.75; L[1].rotation.x = -s * 0.75; A[0].rotation.set(-s * 0.7, 0, -0.17); A[1].rotation.set(s * 0.7, 0, 0.17); if (air) { L[0].rotation.x = 0.5; L[1].rotation.x = -0.35; A[0].rotation.z = -0.7; A[1].rotation.z = 0.7; } root.children.forEach((o) => { o.userData.y ??= o.position.y; }); const b = Math.abs(Math.cos(ph)) * k * 0.028 * H; for (const o of [body, head, ...A]) o.position.y = o.userData.y + b; head.rotation.z = Math.sin(ph) * k * 0.035; } };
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
  const tail = part((g) => (dog ? g.ball('a', 0, 0.07, -0.03, 0.03, 0.09, 0.035, c.fur, { rx: -0.5 }) : caps(g, 0, 0, 0, 0.018, 0.27, c.fur, { rx: -0.35 })), 0, lh + br * 1.2, -L * 0.5);
  root.add(...legs, body, head, tail);
  return { root, move(ph, k, air, t) { legs.forEach((l, i) => { l.rotation.x = air ? (i < 2 ? -0.7 : 0.7) : Math.sin(ph * 1.5 + (i === 0 || i === 3 ? 0 : Math.PI)) * k * 0.75; }); body.position.y = lh - 0.02 + Math.abs(Math.sin(ph * 1.5)) * k * 0.018; tail.rotation.z = Math.sin(t * (dog ? 9 : 2)) * (dog ? 0.45 : 0.25); head.rotation.x = Math.sin(ph * 1.5) * k * 0.06; } };
}
export function makeActor(id) {
  const c = CAST.find((x) => x.id === id) || CAST[0], a = c.pet ? pet(c) : human(c); let thin = false; a.c = c;
  a.fade = (v) => { ghost.opacity = v; if (thin !== v < 0.99) { thin = !thin; for (const { children: [m, t] } of a.root.children) { m.material = thin ? ghost : skinMat; m.renderOrder = thin ? 5 : 0; t.visible = thin; } } }; // v: 1이면 평소 모습, 0에 가까울수록 투명
  return a;
}
