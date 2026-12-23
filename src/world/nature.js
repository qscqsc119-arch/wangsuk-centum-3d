// 나무, 가로등, 벤치, 차, 자전거처럼 여러 번 쓰는 소품과 단지 밖 배경
import * as THREE from 'three';
import { Geo, tex, rng, LOW, canvas } from './kit.js';
import { AREA } from './ground.js';
import { southZ } from '../data/site.js';

function blob(g, x, y, z, r, c, dark, seed, sy = 0.86, q = LOW ? 1 : 2) { // 살짝 울퉁불퉁한 잎 덩어리
  const b = new THREE.IcosahedronGeometry(1, q), p = b.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), e = p.getY(i), q = p.getZ(i), n = 1 + 0.1 * Math.sin(a * 5.1 + seed) + 0.09 * Math.sin(e * 6.3 + seed * 2.1) + 0.09 * Math.sin(q * 5.7 + seed * 1.3); p.setXYZ(i, a * n, e * n, q * n); }
  g.add('leaf', b, x, y, z, c, { sx: r, sy: r * sy, sz: r, grad: dark });
}
const blobs = (g, list, c, d, seed, sy, q) => list.forEach(([x, y, z, r], i) => blob(g, x, y, z, r, c, d, i * 2.7 + seed, sy, q));
const TREES = {
  broad: (g) => { g.cyl('leaf', 0, 0, 0, 0.17, 0.1, 2.9, '#7c6650', 7); blobs(g, [[0, 4.5, 0, 1.75], [1.15, 3.9, 0.35, 1.25], [-1.05, 3.8, 0.5, 1.3], [0.1, 3.7, -1.15, 1.25], [0.35, 5.6, 0.1, 1.15]], '#98b765', '#6d9050', 0); },
  pine: (g) => { g.cyl('leaf', 0, 0, 0, 0.2, 0.13, 2.8, '#8a5f45', 7, { rz: 0.09 }); g.cyl('leaf', -0.2, 2.6, 0, 0.13, 0.08, 2.4, '#96684a', 7, { rz: -0.12 }); blobs(g, [[0.7, 3.9, 0.2, 1.15], [-0.9, 4.4, -0.2, 1.25], [0.2, 5.3, 0.3, 1.2], [-0.1, 5.0, -0.8, 0.95]], '#6b9660', '#4f7753', 1, 0.5); },
  pink: (g) => { g.cyl('leaf', 0, 0, 0, 0.11, 0.06, 1.8, '#6f5a4e', 6); blobs(g, [[0, 2.9, 0, 1.15], [0.8, 2.5, 0.3, 0.85], [-0.75, 2.45, 0.2, 0.85], [0.1, 2.4, -0.8, 0.85]], '#f8e1e5', '#dcb1bb', 2); },
  white: (g) => { g.cyl('leaf', 0, 0, 0, 0.1, 0.06, 1.9, '#7d6a58', 6); blobs(g, [[0, 3.1, 0, 1.1], [0.7, 2.6, 0.2, 0.8], [-0.65, 2.6, -0.3, 0.85]], '#f6f6ee', '#b9c89c', 4); },
  cone: (g) => { g.cyl('leaf', 0, 0, 0, 0.09, 0.07, 0.5, '#6f5a4e', 6); blobs(g, [[0, 0.95, 0, 0.74], [0.04, 1.75, 0.02, 0.6], [-0.02, 2.5, 0, 0.4]], '#7fa365', '#587d4c', 3, 1.12); },
  bush: (g) => blobs(g, [[0, 0.38, 0, 0.55], [0.5, 0.3, 0.15, 0.42], [-0.45, 0.3, -0.1, 0.44]], '#9bb968', '#738f50', 5, 0.75, 1),
  flower: (g) => blobs(g, [[0, 0.32, 0, 0.45], [0.4, 0.26, 0.1, 0.34]], '#efc2c8', '#93a96a', 8, 0.72, 1),
};
export function plant(root, kind, list, mats) { // 구역마다 따로 묶어서 화면 밖에 있는 나무는 그리지 않는다
  const g = new Geo(); TREES[kind](g); const leaf = g.geo('leaf'), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), r = rng(kind.length * 13), cells = {};
  for (const [x, z, s] of list) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(s, s * (0.92 + r() * 0.2), s)); (cells[`${Math.round(x / 45)},${Math.round(z / 45)}`] ||= []).push([m, c.setHSL(0.13 + r() * 0.05, 0.12, 0.86 + r() * 0.14).clone()]); }
  for (const a of Object.values(cells)) { const o = new THREE.InstancedMesh(leaf, mats.leaf, a.length); a.forEach(([m, k], i) => { o.setMatrixAt(i, m); o.setColorAt(i, k); }); o.castShadow = o.receiveShadow = true; o.name = 'tree-' + kind; root.add(o); }
}
export function repeat(root, g, mats, list, cast = true) { // [x, z, 각도, y]
  for (const k of g.parts.keys()) { const o = new THREE.InstancedMesh(g.geo(k), mats[k], list.length), m = new THREE.Matrix4(); list.forEach(([x, z, r = 0, y = 0], i) => o.setMatrixAt(i, m.makeRotationY(-r).setPosition(x, y, z))); o.castShadow = cast && !mats[k].noCast; o.receiveShadow = true; o.frustumCulled = false; root.add(o); }
}
export function lampGeo() { const g = new Geo(); g.cyl('metal', 0, 0, 0, 0.07, 0.05, 3.7, '#5b6063', 8); g.cyl('metal', 0, 0, 0, 0.14, 0.12, 0.25, '#4d5254', 10); g.cyl('metal', 0, 3.86, 0, 0.26, 0.2, 0.09, '#5b6063', 14); g.cyl('lampGlow', 0, 3.66, 0, 0.17, 0.21, 0.2, '#ffe9c4', 14); return g; }
export function benchGeo() { const g = new Geo(); for (let i = 0; i < 4; i++) g.box('wood', -0.8, 0.42, -0.2 + i * 0.11, 0.8, 0.46, -0.11 + i * 0.11, '#c79f72'); for (let i = 0; i < 3; i++) g.box('wood', -0.8, 0.56 + i * 0.12, -0.27, 0.8, 0.65 + i * 0.12, -0.23, '#c79f72'); for (const x of [-0.62, 0.62]) { g.box('metal', x - 0.03, 0, -0.26, x + 0.03, 0.42, 0.22, '#5b6063'); g.box('metal', x - 0.03, 0.42, -0.3, x + 0.03, 0.92, -0.25, '#5b6063'); } return g; }
export function carGeo(q = 3) { // 앞이 +x. 색은 인스턴스마다 곱한다. q: 모서리 둥글기 단계
  const g = new Geo(), w = '#ffffff', k = '#2c3135'; g.rbox('car', -2.15, 0.28, -0.88, 2.15, 0.86, 0.88, 0.22, w, q); g.rbox('car', -1.35, 0.78, -0.76, 0.95, 1.42, 0.76, 0.26, k, q); g.rbox('car', -1.15, 1.3, -0.68, 0.62, 1.46, 0.68, 0.08, w, 1);
  for (const x of [-1.32, 1.35]) for (const z of [-0.84, 0.84]) g.add('car', new THREE.CylinderGeometry(0.33, 0.33, 0.2, 14), x, 0.33, z, '#24272a', { rx: Math.PI / 2 });
  for (const z of [-0.6, 0.6]) { g.box('car', 2.08, 0.58, z - 0.2, 2.17, 0.7, z + 0.2, '#f6f4ea'); g.box('car', -2.17, 0.6, z - 0.2, -2.08, 0.72, z + 0.2, '#b04a3f'); }
  return g.geo('car');
}
export const CAR_COLORS = ['#f2f1ee', '#5c6468', '#c7ccd0', '#33393d', '#e8e6e0', '#7d8d99', '#b9483d', '#f2f1ee', '#a9afb3', '#46566a'];
export function cars(root, mat, list) { // [x, z, 각도, y]
  const o = new THREE.InstancedMesh(carGeo(), mat, list.length), c = new THREE.Color(); list.forEach(([x, z, a, y = 0], i) => { o.setMatrixAt(i, new THREE.Matrix4().makeRotationY(-a).setPosition(x, y, z)); o.setColorAt(i, c.set(CAR_COLORS[(i * 7 + (i >> 2)) % CAR_COLORS.length])); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o;
}
export function bike(g, x, z, col) {
  for (const s of [-0.5, 0.5]) g.add('rubber', new THREE.TorusGeometry(0.3, 0.022, 6, 18), x, 0.32, z + s, '#2f3335', { ry: Math.PI / 2 });
  const rod = (r, l, y, zz, rx) => g.add('metal', new THREE.CylinderGeometry(r, r, l, 6), x, y, z + zz, col, { rx }); rod(0.02, 0.72, 0.52, 0, Math.PI / 2 - 0.25); rod(0.02, 0.5, 0.56, -0.2, 0.35); rod(0.018, 0.66, 0.62, 0.42, -0.2);
  g.box('rubber', x - 0.07, 0.8, z - 0.42, x + 0.07, 0.86, z - 0.18, '#33383a'); g.box('metal', x - 0.25, 0.92, z + 0.36, x + 0.25, 0.95, z + 0.39, '#6c7174');
}
// 단지 밖: 도로·하천·빈 용지와 먼 산. 분위기용 배경이며 시설을 새로 만들지 않는다
export function farLand(root) {
  const S = 1500, c = canvas(1024, 1024, (g) => {
    const k = 1024 / S; g.setTransform(k, 0, 0, k, 512, 512); g.fillStyle = '#a9b189'; g.fillRect(-S, -S, S * 2, S * 2); const r = rng(9);
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${['142,158,104', '186,186,146', '130,150,100', '196,186,152'][(r() * 4) | 0]},${0.16 + r() * 0.24})`; g.save(); g.translate((r() - 0.5) * S, (r() - 0.5) * S); g.rotate(0.3); g.fillRect(-20, -14, 20 + r() * 60, 14 + r() * 50); g.restore(); }
    const line = (w, col, p) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); }, west = [[-250, -750], [-172, -300], [-128.5, -84], [-100, 84], [-60, 300], [30, 750]], south = [[-900, 124], [-300, 92], [AREA.x0, southZ(AREA.x0)], [AREA.x1, southZ(AREA.x1)], [420, 96], [900, 158]];
    line(30, '#c9c5bd', west); line(23, '#62656a', west); line(16, '#c9c5bd', south); line(12, '#77655d', south); line(6, '#cfcabf', [[104, -110], [103, -20], [97, 60], [94, 84]]); line(6, '#cfcabf', [[-150, -66], [-118, -70], [118, -43], [240, -14]]);
  });
  const s = new THREE.Shape([[-S / 2, -S / 2], [S / 2, -S / 2], [S / 2, S / 2], [-S / 2, S / 2]].map(([x, y]) => new THREE.Vector2(x, y))); s.holes.push(new THREE.Path([[AREA.x0, -AREA.z1], [AREA.x1, -AREA.z1], [AREA.x1, -AREA.z0], [AREA.x0, -AREA.z0]].map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ShapeGeometry(s), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / S + 0.5, p.getY(i) / S + 0.5); g.rotateX(-Math.PI / 2);
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex(c, 1, 1, false), roughness: 1, envMapIntensity: 0.3 })); o.receiveShadow = true; root.add(o);
  const strip = (v, n, col, o) => { const ix = [], b = new THREE.BufferGeometry(); for (let i = 1; i < v.length / 6; i++) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); b.setIndex(ix); const m = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; root.add(m); };
  { const pts = [[-600, -210], [-320, -178], [-120, -150], [60, -132], [240, -96], [420, -30], [600, 60]], w = 17, v = [], n = []; pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; v.push(x - nx * w, 0.05, z - nz * w, x + nx * w, 0.05, z + nz * w); n.push(0, 1, 0, 0, 1, 0); }); strip(v, n, '#7fa5b5', { roughness: 0.12, metalness: 0.15 }); }
  for (const [R, h, col, sd] of [[700, 120, '#8fa39a', 3], [610, 62, '#93a78d', 8]]) { const v = [], n = []; for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 2, y = h * (0.35 + 0.3 * Math.sin(a * 3 + sd) + 0.22 * Math.sin(a * 7 + sd * 2) + 0.13 * Math.sin(a * 17 + sd * 3)); v.push(Math.cos(a) * R, -2, Math.sin(a) * R, Math.cos(a) * (R + 30), Math.max(4, y), Math.sin(a) * (R + 30)); for (let k = 0; k < 2; k++) n.push(-Math.cos(a) * 0.5, 0.8, -Math.sin(a) * 0.5); } strip(v, n, col, { roughness: 1, envMapIntensity: 0.2 }); }
}
