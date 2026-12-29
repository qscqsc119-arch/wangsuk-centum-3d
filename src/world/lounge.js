// 1702동 29층 스카이라운지. 둘레와 가구 자리는 data/lounge.js, 안쪽 모양은 모두 [연출]
// 좌표는 막대(wing) 안 그대로 쓴다: x 남동쪽, z 남서쪽, y는 바닥에서 높이(미터). 엔진은 세대(UnitView)와 같은 이름으로 부른다
import * as THREE from 'three';
import * as D from '../data/site.js';
import * as L from '../data/lounge.js';
import { Geo, materials, indoor, std, label, dispose, FLOORS, rng, LOW } from './kit.js';
import { face, slabOn } from './towers.js';
import { heading } from './core.js'; import { roomBox } from './room.js';
import { makeActor } from './actor.js';
import { buildCafe } from './cafe.js';

const { H, T, G, DH, EDGES, INNER, POLY, BANDS, TRAYS, DOORS, GEAR, CAFE } = L, PI = Math.PI, H90 = PI / 2, rad = PI / 180, S = THREE.MathUtils.smoothstep, V3 = THREE.Vector3;
const WALL = '#f5f2eb', WHITE = '#fbfaf6', FRAME = '#e6e0d4', OAK = '#dfc39c', TEAK = '#c39c6e', LINEN = '#eadfcd', SAND = '#dccab0', CREAM = '#f5eee2', SAGE = '#b6c0ac', BRASS = '#cfb98d', CLAY = '#c98f6d', POT = '#f1ece2', GREEN = ['#6b8a57', '#7e9d68', '#587849', '#8fab78'];
const SEG = LOW ? 20 : 32, once = (f) => { let v; return () => (v ||= f()); };
let floor; const mats = () => { const { I } = materials(); return Object.assign(Object.create(I), { oak: (floor ||= indoor(std({ map: FLOORS.wide(), roughness: 0.3, envMapIntensity: 0.4 }))) }); }; // 세대 바닥 무늬는 옵션을 따라 바뀌니 따로 둔다

// ── 모양 만들기 ──
const turned = (pts, seg = SEG) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); // 아래 가운데에서 위 가운데로 이은 옆모습을 돌린다
const puck = (r, y0, y1, e = 0.02) => turned([[0, y0], [r - e, y0], [r - e * 0.3, y0 + e * 0.3], [r, y0 + e], [r, y1 - e], [r - e * 0.3, y1 - e * 0.3], [r - e, y1], [0, y1]]);
// 둥글게 감싸는 등받이: 모서리가 둥근 단면을 활처럼 이어 붙인다. 뒤가 -z이고 양 끝이 팔걸이
function wrap({ r, t, y0, back, arm, span, n = LOW ? 18 : 30, m = LOW ? 8 : 14 }) {
  const v = [], uv = [], ix = [], q = (a, p) => Math.sign(a) * Math.abs(a) ** p;
  for (let i = 0; i <= n; i++) {
    const u = -Math.cos((PI * i) / n), a = u * span, e = Math.max(0, (Math.abs(u) - 0.88) / 0.12), s = Math.sqrt(Math.max(0, 1 - e * e)), h = (back + (arm - back) * S(Math.abs(u), 0.2, 0.92) - y0) / 2;
    for (let j = 0; j < m; j++) { const w = (2 * PI * (j + 0.5)) / m, R = r + q(Math.cos(w), 0.6) * (t / 2) * s; v.push(-Math.sin(a) * R, y0 + h + q(Math.sin(w), 0.42) * h * (0.93 + 0.07 * s), -Math.cos(a) * R); uv.push(a * r, y0 + (j / m) * 2 * h); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m); ix.push(a, a + m, b, b, a + m, b + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// 가운데가 접히고 끝이 처지는 잎(길이 1, 폭 1, 앞뒤 두 겹). 줄기 쪽이 원점이고 +x로 뻗는다
const leaf = once(() => {
  const n = LOW ? 4 : 7, v = [], ix = []; for (const up of [1, -1]) { const b = v.length / 3; for (let i = 0; i <= n; i++) { const u = i / n, w = 0.5 * Math.max(0, Math.sin(PI * u ** 0.75)) ** 0.8; for (const s of [-1, 0, 1]) v.push(u, 0.12 * u - 0.42 * u * u + Math.abs(s) * w * 0.24 + up * 0.003, s * w); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = b + i * 3 + j; up > 0 ? ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) : ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
});
const tube = (g, k, pts, r, col, seg = 8) => g.add(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), seg, r, 6), 0, 0, 0, col);
const rod = (g, k, a, b, r, col, r1 = r, seg = 10) => { const d = new V3(...b).sub(new V3(...a)), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.add(k, new THREE.CylinderGeometry(r1, r, l, seg), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, col, { rx: e.x, ry: e.y, rz: e.z }); };
const leaves = (g, x, y, z, az, len, wid, rise, col) => g.at(x, y, z, -az, () => g.add('soft', leaf(), 0, 0, 0, col, { rz: rise, sx: len, sy: len, sz: wid }));

// 의자 하나에 드는 도형은 한 번만 만든다
const TUB = once(() => wrap({ r: 0.325, t: 0.115, y0: 0.13, back: 0.72, arm: 0.6, span: 2.12 })), PAD = once(() => puck(0.285, 0.18, 0.44, 0.055)), BASE = once(() => puck(0.3, 0.1, 0.22, 0.03)), RAIL = once(() => wrap({ r: 0.215, t: 0.024, y0: 0.63, back: 0.8, arm: 0.775, span: 1.25, n: 16, m: 8 })), SEAT = once(() => puck(0.215, 0.425, 0.47, 0.018)), CUSH = once(() => puck(0.2, 0.465, 0.495, 0.014));
const POTS = once(() => turned([[0, 0], [0.125, 0], [0.145, 0.015], [0.2, 0.33], [0.2, 0.36], [0.182, 0.36], [0.176, 0.33], [0, 0.325]])), CUP = once(() => turned([[0, 0], [0.026, 0], [0.036, 0.075], [0.033, 0.075], [0.025, 0.012], [0, 0.012]], 18)), VASE = once(() => turned([[0, 0], [0.04, 0], [0.062, 0.05], [0.055, 0.12], [0.026, 0.17], [0.032, 0.2], [0.024, 0.2], [0, 0.19]], 22)), SHADE = once(() => turned([[0.2, 0], [0.185, 0.07], [0.12, 0.15], [0.03, 0.19], [0, 0.192]]));

const book = (g, x, y, z, w, d, h, col, ry = 0) => g.at(x, y, z, ry, () => { g.box('soft', -w / 2, 0, -d / 2, w / 2, h, d / 2, col); g.box('soft', -w / 2 + 0.004, 0.003, -d / 2 + 0.004, w / 2 + 0.003, h - 0.003, d / 2 + 0.003, '#f7f3ea'); });
const twig = (g, x, y, z, n, len, seed) => { const R = rng(seed); for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), l = len * (0.7 + R() * 0.5), s = 0.1 + R() * 0.22; tube(g, 'soft', [[x, y, z], [x + Math.cos(a) * s * l * 0.4, y + l * 0.55, z + Math.sin(a) * s * l * 0.4], [x + Math.cos(a) * s * l * 1.4, y + l, z + Math.sin(a) * s * l * 1.4]], 0.0035, '#8b8f68', 4); for (let k = 0; k < 5; k++) { const t = 0.45 + k * 0.13; leaves(g, x + Math.cos(a) * s * l * t * 1.1, y + l * t, z + Math.sin(a) * s * l * t * 1.1, a + (k % 2 ? 1.1 : -1.1), 0.075, 0.035, 0.6, GREEN[(i + k) % 4]); } } };
const vase = (g, x, y, z, col, seed, k = 1) => { g.add('gloss', VASE(), x, y, z, col, { s: k }); twig(g, x, y + 0.17 * k, z, 4, 0.3 * k, seed); };
// 큰 화분 둘: 넓은 잎이 위로 뻗는 것(결 0)과 잔가지에 잎이 달린 나무(결 1)
function plant(g, kind, seed, h, pot = POT, base = 0.33, ok = () => true) { // ok: 잎이 벽이나 유리를 뚫지 않는 자리인지
  const fit = (a, d) => { for (const t of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, PI]) if (ok(Math.cos(a + t) * d, Math.sin(a + t) * d)) return a + t; return a; };
  const R = rng(seed); if (pot) { g.add('gloss', POTS(), 0, 0, 0, pot); g.cyl('soft', 0, base - 0.01, 0, 0.17, 0.17, 0.008, '#6d5a47', 18); }
  if (!kind) { const n = LOW ? 8 : 11; for (let i = 0; i < n; i++) { const q = i / n, y = base + (h - base) * (0.52 + 0.48 * q), r = 0.36 - 0.24 * q + R() * 0.05, a = fit(i * 2.4 + R() * 0.5, r + 0.42), x = Math.cos(a), z = Math.sin(a); tube(g, 'soft', [[x * 0.04, base, z * 0.04], [x * r * 0.35, base + (y - base) * 0.6, z * r * 0.35], [x * r, y - 0.16, z * r]], 0.009, '#8aa06f'); leaves(g, x * r, y - 0.17, z * r, a + (R() - 0.5) * 0.3, 0.42 + R() * 0.1, 0.19 + R() * 0.04, 0.85 - q * 0.1 + R() * 0.25, GREEN[i % 4]); } return; }
  const top = h * 0.62; tube(g, 'wood', [[0, base, 0], [0.03, base + (top - base) * 0.5, 0.02], [-0.02, top, 0]], 0.017, '#a2876a'); const B = LOW ? 7 : 9;
  for (let b = 0; b < B; b++) { const y0 = base + (top - base) * (0.55 + 0.45 * (b / B)), l = (h - y0) * (0.62 + R() * 0.3), s = 0.24 + R() * 0.16, a = fit(b * 2.4 + R(), s + 0.16), x = Math.cos(a) * s, z = Math.sin(a) * s, P = (t) => [x * t, y0 + l * t * (1.15 - 0.15 * t), z * t]; tube(g, 'wood', [P(0), P(0.5), P(1)], 0.007, '#a2876a', 5); for (let k = 0; k < (LOW ? 6 : 8); k++) { const t = 0.35 + k * 0.085, p = P(t), w = (k % 2 ? 1 : -1) * (0.9 + R() * 0.6), out = (w) => ok(p[0] + Math.cos(a + w) * 0.21, p[2] + Math.sin(a + w) * 0.21); if (!out(w) && !out(-w)) continue; leaves(g, ...p, a + (out(w) ? w : -w), 0.16 + R() * 0.06, 0.085, 0.25 + R() * 0.5, GREEN[(b + k) % 4]); } }
}

// ── 가구: 앞이 +z인 자기 좌표로 그린다. i는 같은 종류 안의 순서 ──
const FURN = {
  tub(g, i) { const c = [LINEN, SAND, LINEN, CREAM][i % 4], d = [CREAM, LINEN, CREAM, SAND][i % 4]; g.add('fabric', TUB(), 0, 0, 0, c); g.add('fabric', BASE(), 0, 0, 0.03, c, { sz: 1.06 }); g.add('fabric', PAD(), 0, 0, 0.05, d, { sz: 1.08 }); g.add('wood', puck(0.2, 0, 0.022, 0.008), 0, 0, 0, TEAK); g.cyl('wood', 0, 0.02, 0, 0.045, 0.045, 0.09, TEAK, 14); if (i % 3 === 0) g.at(0.02, 0.555, -0.17, 0.12, () => g.rbox('soft', -0.17, -0.12, -0.05, 0.17, 0.12, 0.05, 0.05, i % 2 ? CLAY : SAGE, 3)); },
  sofa(g) {
    const w = 1.32, d = 0.46, c = LINEN; g.rbox('fabric', -w, 0.1, -d, w, 0.3, d - 0.03, 0.05, c, 3); g.rbox('fabric', -w, 0.1, -d, w, 0.74, -d + 0.2, 0.08, c, 4); for (const s of [-1, 1]) g.rbox('fabric', s > 0 ? w - 0.17 : -w, 0.1, -d, s > 0 ? w : -w + 0.17, 0.57, d - 0.02, 0.075, c, 4);
    for (let i = 0; i < 3; i++) { const x = -w + 0.17 + i * 0.767; g.rbox('fabric', x + 0.004, 0.27, -d + 0.16, x + 0.763, 0.46, d, 0.055, CREAM, 4); g.at(0, 0, 0, 0, () => g.rbox('fabric', x + 0.012, 0.44, -d + 0.14, x + 0.755, 0.8, -d + 0.33, 0.08, CREAM, 4)); }
    for (const [x, col, r] of [[-0.98, CLAY, 0.3], [0.98, SAGE, -0.3], [0.62, SAND, -0.12]]) g.at(x, 0.6, -0.06, r, () => g.add('soft', new THREE.SphereGeometry(1, 20, 14), 0, 0, 0, col, { rx: -0.32, sx: 0.23, sy: 0.2, sz: 0.085 })); for (const s of [-1, 1]) for (const q of [-1, 1]) g.cyl('wood', s * (w - 0.12), 0, q * (d - 0.12), 0.016, 0.022, 0.11, TEAK, 10);
  },
  side(g, i) { g.add('wood', puck(0.24, 0.455, 0.48, 0.011), 0, 0, 0, OAK); g.cyl('wood', 0, 0.02, 0, 0.032, 0.026, 0.44, OAK, 18); g.add('wood', puck(0.16, 0, 0.024, 0.01), 0, 0, 0, OAK); [() => { g.add('gloss', CUP(), 0.07, 0.48, 0.04, WHITE); book(g, -0.07, 0.48, -0.02, 0.15, 0.2, 0.016, '#b9c3bb', 0.35); }, () => vase(g, 0, 0.48, 0, '#e6d8c1', 7 + i, 0.9), () => { book(g, -0.03, 0.48, 0.01, 0.17, 0.22, 0.02, '#d9b79a', -0.3); book(g, -0.02, 0.5, 0.01, 0.15, 0.2, 0.014, '#8f9f95', 0.1); }][i % 3](); },
  low(g) { g.add('wood', puck(0.55, 0.32, 0.36, 0.018), 0, 0, 0, OAK); g.add('wood', wrap({ r: 0.3, t: 0.03, y0: 0, back: 0.325, arm: 0.325, span: 1.2, n: 20, m: 8 }), 0, 0, 0.05, OAK); g.add('wood', wrap({ r: 0.3, t: 0.03, y0: 0, back: 0.325, arm: 0.325, span: 1.2, n: 20, m: 8 }), 0, 0, -0.05, OAK, { ry: PI }); vase(g, 0.16, 0.36, -0.14, '#ffffff', 21, 1.15); book(g, -0.17, 0.36, 0.05, 0.22, 0.29, 0.022, '#cbb79c', 0.4); book(g, -0.16, 0.382, 0.05, 0.19, 0.25, 0.018, '#e9e2d5', 0.25); g.add('gloss', CUP(), 0.12, 0.36, 0.22, WHITE); },
  bistro(g, i) { g.add('gloss', puck(0.35, 0.705, 0.73, 0.01), 0, 0, 0, '#f4f0e8'); g.add('wood', puck(0.352, 0.69, 0.706, 0.006), 0, 0, 0, OAK); g.cyl('metal', 0, 0.02, 0, 0.022, 0.022, 0.68, BRASS, 14); g.add('metal', puck(0.21, 0, 0.018, 0.007), 0, 0, 0, BRASS); vase(g, 0, 0.73, i ? 0.05 : -0.04, i ? '#dccab0' : '#c7d0c2', 31 + i, 0.62); },
  chair(g, i) { g.add('wood', SEAT(), 0, 0, 0, OAK); g.add('fabric', CUSH(), 0, 0, 0.005, [CREAM, SAND, SAGE][i % 3]); g.add('wood', RAIL(), 0, 0, 0, OAK); for (const s of [-1, 1]) { rod(g, 'wood', [s * 0.205, 0, 0.19], [s * 0.15, 0.44, 0.13], 0.011, OAK, 0.016); rod(g, 'wood', [s * 0.21, 0, -0.2], [s * 0.15, 0.44, -0.13], 0.011, OAK, 0.016); rod(g, 'wood', [s * 0.135, 0.44, -0.14], [s * 0.15, 0.72, -0.155], 0.013, OAK, 0.011); } },
  long(g) {
    g.rbox('wood', -1.4, 0.695, -0.44, 1.4, 0.74, 0.44, 0.018, OAK, 3); for (const s of [-1, 1]) { g.rbox('wood', s * 1.12 - 0.03, 0.03, -0.3, s * 1.12 + 0.03, 0.695, 0.3, 0.02, OAK, 3); g.rbox('wood', s * 1.12 - 0.05, 0, -0.36, s * 1.12 + 0.05, 0.04, 0.36, 0.015, OAK, 3); } g.box('wood', -1.1, 0.3, -0.025, 1.1, 0.38, 0.025, OAK);
    vase(g, 0, 0.74, 0, '#ffffff', 41, 1.2); vase(g, 0.17, 0.74, 0.05, '#dccab0', 43, 0.8); for (const [x, z] of [[-0.62, 0.2], [0.55, -0.24]]) g.add('gloss', CUP(), x, 0.74, z, WHITE); book(g, -0.95, 0.74, -0.16, 0.19, 0.26, 0.02, '#a9b6ae', 0.1); g.box('gloss', 0.78, 0.74, -0.32, 1.1, 0.752, -0.1, '#cfd2d2'); g.at(0.94, 0.752, -0.095, 0, () => g.add('gloss', new THREE.BoxGeometry(0.32, 0.21, 0.008), 0, 0.1, 0.03, '#c6caca', { rx: 0.28 })); // 노트북은 북동쪽에 앉은 사람 것
  },
  bar(g) { g.rbox('wood', -1.5, 0.995, -0.21, 1.5, 1.04, 0.21, 0.016, OAK, 3); for (const x of [-1.35, 0, 1.35]) { for (const z of [-0.16, 0.16]) g.box('metal', x - 0.014, 0, z - 0.014, x + 0.014, 1, z + 0.014, '#b8ae9c'); g.box('metal', x - 0.014, 0.97, -0.16, x + 0.014, 0.998, 0.16, '#b8ae9c'); } g.box('metal', -1.35, 0.2, -0.174, 1.35, 0.226, -0.148, '#b8ae9c'); g.add('gloss', CUP(), -0.7, 1.04, 0, WHITE); vase(g, 0.5, 1.04, 0.06, '#c7d0c2', 51, 0.75); book(g, 0.85, 1.04, -0.02, 0.15, 0.21, 0.018, '#d6b08f', -0.2); },
  stool(g) { g.add('wood', puck(0.17, 0.69, 0.725, 0.014), 0, 0, 0, OAK); g.add('fabric', puck(0.16, 0.72, 0.755, 0.016), 0, 0, 0, CREAM); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * H90; rod(g, 'wood', [Math.cos(a) * 0.21, 0, Math.sin(a) * 0.21], [Math.cos(a) * 0.12, 0.7, Math.sin(a) * 0.12], 0.012, OAK, 0.016); } g.add('metal', new THREE.TorusGeometry(0.18, 0.008, 8, 28), 0, 0.24, 0, BRASS, { rx: H90 }); },
  isle(g) { g.add('soft', turned([[0.3, 0], [0.62, 0], [0.62, 0.36], [0.3, 0.36]], 40), 0, 0, 0, '#ebe4d7'); g.add('wood', turned([[0.4, 0.36], [0.74, 0.36], [0.76, 0.375], [0.76, 0.41], [0.74, 0.43], [0.4, 0.43]], 44), 0, 0, 0, OAK); g.add('gloss', turned([[0.41, 0.36], [0.43, 0.7], [0.42, 0.72], [0.385, 0.72], [0.38, 0.66], [0, 0.655]], 40), 0, 0, 0, POT); for (const [x, z, s, h] of [[0, 0, 61, 2.36], [0.17, 0.1, 62, 2.02], [-0.15, 0.13, 63, 1.8]]) g.at(x, 0, z, s, () => plant(g, 1, s, h, null, 0.65)); const R = rng(9); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.12 + R() * 0.2; leaves(g, Math.cos(a) * r, 0.66, Math.sin(a) * r, a, 0.2 + R() * 0.1, 0.07, 0.75 + R() * 0.3, GREEN[i % 4]); } },
  tree(g, i, q) { plant(g, i % 2, 70 + i * 3, i % 2 ? 1.95 : 1.75, [POT, SAND, POT, '#c9cfc4'][i % 4], 0.33, (x, z) => L.inside(q.x + x, q.z + z, INNER)); },
  planter(g) { g.rbox('wood', -1, 0.03, -0.17, 1, 0.52, 0.17, 0.012, OAK); for (let x = -0.94; x < 0.97; x += 0.09) g.box('wood', x, 0.05, 0.168, x + 0.06, 0.5, 0.182, TEAK); for (let x = -0.94; x < 0.97; x += 0.09) g.box('wood', x, 0.05, -0.182, x + 0.06, 0.5, -0.168, TEAK); g.box('soft', -0.97, 0.5, -0.14, 0.97, 0.525, 0.14, '#6d5a47'); const R = rng(5); for (let i = 0; i < 7; i++) { const x = -0.84 + i * 0.28; for (let k = 0; k < 8; k++) { const a = k * 2.4 + R(); leaves(g, x + Math.cos(a) * 0.03, 0.5, Math.sin(a) * 0.03, a, 0.34 + R() * 0.16, 0.075, 1.05 + R() * 0.35, GREEN[(i + k) % 4]); } } },
  shelf(g, i) { // 낮은 책장
    const w = 1.1, d = 0.17, y1 = 0.98, R = rng(80 + i); for (const y of [0.06, 0.5, y1 - 0.03]) g.box('wood', -w, y, -d, w, y + 0.03, d, OAK); g.box('wood', -w, 0.06, -d, w, y1, -d + 0.012, '#d2b48b'); for (let k = 0; k <= 4; k++) { const x = -w + (k * (2 * w - 0.03)) / 4; g.box('wood', x, 0, -d, x + 0.03, y1, d, OAK); }
    for (let k = 0; k < 4; k++) for (const y of [0.09, 0.53]) { const x0 = -w + 0.05 + k * 0.5425, a = Math.floor(R() * 4); if (a === 3) { g.add('gloss', VASE(), x0 + 0.24, y, 0, [CLAY, '#ffffff', SAGE][k % 3], { s: 1.2 }); continue; } let x = x0; const end = x0 + 0.24 + R() * 0.2; while (x < end) { const bw = 0.02 + R() * 0.022, bh = 0.22 + R() * 0.12; g.box('soft', x, y, -0.13, x + bw, y + bh, 0.05 + R() * 0.03, ['#d8c4a8', '#9fae9f', '#ece5d8', '#8d979c', '#c9a084', '#f4efe5', '#b9c0b4'][Math.floor(R() * 7)]); x += bw + 0.002; } }
    vase(g, -0.78, y1, 0, '#ffffff', 90 + i, 1.05); book(g, 0.1, y1, 0, 0.26, 0.2, 0.024, '#c7b59c', 0.06); book(g, 0.1, y1 + 0.024, 0, 0.22, 0.17, 0.02, '#a9b6ae', -0.1); g.cyl('gloss', 0.76, y1, 0, 0.06, 0.055, 0.016, BRASS, 18); g.cyl('metal', 0.76, y1, 0, 0.007, 0.007, 0.26, BRASS, 8); g.cyl('lampOn', 0.76, y1 + 0.2, 0, 0.095, 0.065, 0.15, '#fff0d4', 22);
  },
  lamp(g) { g.add('metal', puck(0.15, 0, 0.02, 0.008), 0, 0, 0, BRASS); g.cyl('metal', 0, 0.02, 0, 0.011, 0.009, 1.3, BRASS, 10); g.cyl('lampOn', 0, 1.26, 0, 0.19, 0.13, 0.26, '#fff0d4', 28); },
  scope(g) { // 전망 망원경: 삼각대, 흰 몸통, 놋쇠 테
    for (let i = 0; i < 3; i++) { const a = 0.5 + (i * 2 * PI) / 3; rod(g, 'wood', [Math.sin(a) * 0.23, 0, Math.cos(a) * 0.23], [Math.sin(a) * 0.035, 1.02, Math.cos(a) * 0.035], 0.014, TEAK, 0.018); } g.cyl('metal', 0, 0.98, 0, 0.05, 0.045, 0.1, BRASS, 18); g.cyl('metal', 0, 1.08, 0, 0.022, 0.022, 0.09, BRASS, 14);
    g.at(0, 1.24, 0, 0, () => { const q = { rx: H90 + 0.2 }, put = (k, r0, r1, len, z, col) => g.add(k, new THREE.CylinderGeometry(r0, r1, len, 24), 0, -Math.sin(0.2) * z, Math.cos(0.2) * z, col, q); put('gloss', 0.058, 0.05, 0.42, 0.04, '#f6f3ec'); put('metal', 0.066, 0.066, 0.07, 0.26, BRASS); put('glassy', 0.056, 0.056, 0.004, 0.296, '#4a6470'); put('metal', 0.034, 0.05, 0.05, -0.19, BRASS); put('gloss', 0.026, 0.03, 0.11, -0.26, '#3b4246'); });
  },
};

export class LoungeView {
  constructor(scene, space) {
    const info = (this.info = D.unitInfo(L.DONG, 2)), w = (this.w = info.wing); Object.assign(this, { S: space, floor: L.FLOOR, y: D.floorY(L.DONG, L.FLOOR), sky: true, keys: [`${L.DONG}-1`, `${L.DONG}-2`], items: [], t: 0 });
    this.root = new THREE.Group(); this.root.position.set(w.x, this.y, w.z); this.root.rotation.y = -w.r; scene.add(this.root); space.h.clear(); space.boxes.length = space.surf.length = 0; this.build();
  }
  world(x, z) { return D.toWorld(this.w, x, z); }
  hit(x0, z0, x1, z1, y0, y1, o) { return this.S.local(this.w, x0, z0, x1, z1, this.y + y0, this.y + y1, o); }
  // 변 e에서 방 안쪽으로 d0~d1만큼 들어온 띠
  band(e, d0, d1, a = Math.min(e.a, e.ia), b = Math.max(e.b, e.ib)) { const k = e.hz ? 1 : 0, p = e.at + e.n[k] * d0, q = e.at + e.n[k] * d1, lo = Math.min(p, q), hi = Math.max(p, q); return e.hz ? [a, lo, b, hi] : [lo, a, hi, b]; }
  build() {
    const I = mats(), g = new Geo(), up = new Geo(), sh = new Geo(), th = new Geo(), trim = '#efe8dc';
    // 바닥: 참나무 마루, 카페 앞은 돌 타일
    g.prism('oak', POLY, -0.06, 0, '#f6ead6', '#f6ead6', false); const [cx, cz] = [INNER[0][0], INNER[2][1]]; g.box('lobby', cx, -0.01, cz, cx + 2.35, 0.004, INNER[0][1], '#ffffff', 'nsewd'); g.box('metal', cx + 2.35, 0, cz, cx + 2.362, 0.005, INNER[0][1], BRASS, 'd');
    sh.prism('shade', POLY, -0.2, -0.02, '#fff', '#fff', true, true); sh.prism('shade', POLY, H + 0.2, H + 0.36, '#fff', '#fff', true, true);
    // 막힌 벽과 문
    EDGES.forEach((e, i) => {
      if (!e.wall) return; const at = e.at + e.n[e.hz ? 1 : 0] * T, d = DOORS.find((q) => q.e === i), seg = (a, b, y0 = 0) => { face(g, 'paint', e.side, at, a, b, y0, H, WALL); if (y0) return; slabOn(g, 'gloss', e.side, at, a, b, 0, 0.07, 0, 0.012, trim); this.hit(...this.band(e, 0, T, a, b), -0.1, 2.9); sh.box('shade', ...((r) => [r[0], 0, r[1], r[2], 2.7, r[3]])(this.band(e, 0, T - 0.02, a, b))); };
      if (!d) return seg(e.ia, e.ib); seg(e.ia, d.a); seg(d.b, e.ib); seg(d.a, d.b, DH); this.hit(...this.band(e, 0, T, d.a, d.b), DH, 2.9); for (const [a, b, y0, y1] of [[d.a - 0.06, d.a + 0.02, 0, DH + 0.06], [d.b - 0.02, d.b + 0.06, 0, DH + 0.06], [d.a - 0.06, d.b + 0.06, DH - 0.02, DH + 0.06]]) slabOn(g, 'gloss', e.side, at, a, b, y0, y1, -T + 0.05, 0.014, trim);
    });
    // 통유리: 바깥 기둥과 같은 간격의 세로 창틀, 아래위 틀, 커튼
    const pane = new Geo(); EDGES.forEach((e) => {
      if (e.wall) return; this.hit(...this.band(e, -0.3, G), -0.1, 2.9); const l = e.b - e.a, n = Math.max(1, Math.round(l / 1.7)), f = (a, b, y0, y1, d0 = -0.03, d1 = G) => slabOn(g, 'gloss', e.side, e.at, a, b, y0, y1, d0, d1, FRAME);
      f(e.a, e.b, 0, 0.09); f(e.a, e.b, H - 0.07, H); for (let k = 0; k <= n; k++) { const u = e.a + (l * k) / n; k && k < n ? f(u - 0.028, u + 0.028, 0, H) : f(Math.max(e.a, u - 0.07), Math.min(e.b, u + 0.07), 0, H, -0.05, G); }
      face(pane, 'clear', e.side, e.at + e.n[e.hz ? 1 : 0] * 0.03, e.a, e.b, 0.09, H - 0.07, '#ffffff'); if (l > 3) { slabOn(up, 'gloss', e.side, e.at, e.ia, e.ib, H - 0.03, H, 0.15, 0.25, WHITE); this.curtain(th, e, e.ia + 0.03, e.ia + 0.46); this.curtain(th, e, e.ib - 0.46, e.ib - 0.03); }
    });
    POLY.forEach(([x, z], i) => { if (!EDGES[i].wall || !EDGES.at(i - 1).wall) g.box('gloss', x - 0.05, 0, z - 0.05, x + 0.05, H, z + 0.05, FRAME); }); // 모서리 기둥. 벽끼리 만나는 곳은 홀 쪽으로 비어져 나와서 뺀다
    this.ceiling(up); this.walls(g, th);
    // 가구
    const n = {}; for (const q of GEAR) { const i = (n[q.k] = (n[q.k] ?? -1) + 1), [X, Z] = this.world(q.x, q.z); th.at(q.x, 0, q.z, q.a * rad, () => FURN[q.k](th, i, q)); const box = (h, o) => this.S.box(X, Z, q.hx, q.hz, this.w.r - q.a * rad, this.y, this.y + h, o); box(q.h); box(1.2, { see: true }); if (q.k === 'isle') this.S.box(X, Z, 0.42, 0.42, this.w.r, this.y, this.y + 1.1, { see: true }); }
    th.add('fabric', puck(1.75, 0, 0.012, 0.005), 44.9, 0, -21.05, '#efe6d6', { sx: 1.12 }); th.add('fabric', puck(1.62, 0.002, 0.0135, 0.005), 44.9, 0, -21.05, '#e4d8c4', { sx: 1.13 }); // 둥근 깔개
    for (const r of L.BANDS) this.S.local(this.w, ...r, this.y + H, this.y + H + 0.3, { ghost: true, see: true }); // 뛰어도 머리가 천장을 넘지 않는다. 가구 위로는 올라서지 못한다(위의 1.2m 상자)
    // 무인카페: 뒷벽이 서쪽 벽, 앞이 방 쪽(+x). 도형과 부딪히는 상자는 cafe.js가 준다
    this.cafe = buildCafe(); this.cafe.root.position.set(CAFE.x, 0, CAFE.z); this.cafe.root.rotation.y = H90; this.root.add(this.cafe.root); for (const [a, b, c, d, h] of this.cafe.solids) for (const [y, o] of [[h], [1.2, { see: true }]]) this.hit(CAFE.x + b, CAFE.z - c, CAFE.x + d, CAFE.z - a, 0, y, o);
    const add = (q, o) => this.root.add(q.build(I, o)); add(g, { cast: true }); add(up, { cast: false }); add(th); add(sh, { receive: false }); add(pane, { cast: false });
    { const s = label('SKY LOUNGE', 1.5, 0.2, { bg: null, fg: '#fff6e6', size: 0.86, weight: 700, px: 768 }), e = EDGES[2]; s.position.set(e.at + T + 0.05, 1.86, -10.9); s.rotation.y = H90; this.root.add(s); }
    // 디딜 바닥, 천장, 먼저 와 있는 이웃
    { const xs = POLY.map((p) => p[0]), zs = POLY.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), [x, z] = this.world((a + b) / 2, (c + d) / 2); Object.assign(this, { mid: [x, z], size: [b - a, d - c] }); this.S.floor(x, z, (b - a) / 2, (d - c) / 2, this.w.r, this.y); this.hit(a, c, b, d, H, H + 0.4, { ghost: true }); }
    this.guests = L.GUESTS.map(([id, look, x, z, a, y]) => { const o = makeActor(id, look), q = [x, z, a * rad, y]; this.root.add(o.root); return { o, q }; }); this.pose();
  }
  pose() { this.guests.forEach(({ o, q: [x, z, a, y] }, i) => { o.root.position.set(x, y, z); o.root.rotation.set(0, a, 0); o.sit(0.1); o.root.children[3].rotation.set(i ? 0.24 : 0, 0.34 * Math.sin(this.t * 0.23 + i * 2) * (i ? 0.3 : 1), 0); }); }
  // 흰 커튼: 물결 주름, 앞뒤 두 겹
  curtain(g, e, a, b) { const n = Math.round((b - a) / 0.024), P = (i) => { const u = a + ((b - a) * i) / n, d = 0.2 + Math.sin(i * 1.45) * 0.03; return e.hz ? [u, e.at + e.n[1] * d] : [e.at + e.n[0] * d, u]; }; for (let i = 0; i < n; i++) { let p = P(i), q = P(i + 1), nx = -(q[1] - p[1]), nz = q[0] - p[0]; const l = Math.hypot(nx, nz); nx /= l; nz /= l; const y0 = 0.015, y1 = H - 0.03, u = i * 0.024; g.quad('fabric', [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [nx, 0, nz], '#fbf8f1', [u, 0, u + 0.024, 0, u + 0.024, 2.4, u, 2.4]); g.quad('fabric', [q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [-nx, 0, -nz], '#fbf8f1', [u, 0, u + 0.024, 0, u + 0.024, 2.4, u, 2.4]); } }
  ceiling(g) {
    const lid = (a, b, c, d, y = H) => g.box('paint', a, y, b, c, y + 0.01, d, '#fcfbf8', 'nsewu'), Y = H + 0.17; for (const [a, b, c, d] of BANDS) { const t = TRAYS.find((q) => q[1] > b && q[3] < d); if (!t) { lid(a, b, c, d); continue; } lid(a, b, c, t[1]); lid(a, t[3], c, d); lid(a, t[1], t[0], t[3]); lid(t[2], t[1], c, t[3]); }
    for (const [a, b, c, d] of TRAYS) { lid(a, b, c, d, Y); for (const [s, at, p, q] of [['s', b, a, c], ['n', d, a, c], ['e', a, b, d], ['w', c, b, d]]) { face(g, 'paint', s, at, p, q, H, Y, WHITE); slabOn(g, 'coveOn', s, at, p + 0.03, q - 0.03, H + 0.012, H + 0.034, 0, 0.012, '#ffffff'); } }
    for (const [x, z] of L.DOTS) { g.cyl('gloss', x, H - 0.006, z, 0.062, 0.062, 0.006, WHITE, 20); g.cyl('lampOn', x, H - 0.007, z, 0.046, 0.046, 0.004, '#fff8ea', 20); }
    for (const x of L.PENDANT) { const y = 1.66, z = -14.15; g.cyl('metal', x, y + 0.19, z, 0.004, 0.004, H - y - 0.19, '#8c8577', 6); g.cyl('metal', x, H - 0.02, z, 0.045, 0.045, 0.02, BRASS, 18); g.add('soft', SHADE(), x, y, z, CREAM); g.cyl('soft', x, y + 0.012, z, 0.192, 0.192, 0.004, '#fff3da', 28); g.ball('lampOn', x, y + 0.03, z, 0.062, 0.062, 0.062, '#fff2d6'); }
    { const x = CAFE.x + 1.35, z0 = CAFE.z - CAFE.w + 0.2, z1 = CAFE.z - 0.2; g.box('metal', x - 0.017, H - 0.03, z0, x + 0.017, H, z1, '#cfc8ba'); for (let i = 0; i < 6; i++) g.at(x, H - 0.1, z0 + ((i + 0.5) * (z1 - z0)) / 6, 0, () => { g.cyl('metal', 0, 0.02, 0, 0.008, 0.008, 0.06, '#cfc8ba', 8); g.add('gloss', new THREE.CylinderGeometry(0.035, 0.035, 0.12, 18), 0, 0, 0, WHITE, { rz: -0.5 }); g.add('lampOn', new THREE.CylinderGeometry(0.029, 0.029, 0.004, 18), -0.0295, -0.0535, 0, '#fff4de', { rz: -0.5 }); }); } // 카페를 비추는 레일 등
  }
  // 나무살 벽과 그림
  walls(g, th) {
    const e = EDGES[2], x = e.at + T, z0 = e.ia + 0.02, z1 = DOORS[0].a - 0.16; g.box('wood', x, 0.07, z0, x + 0.008, H, z1, '#a98b69', 'w'); for (let z = z0; z < z1 - 0.03; z += 0.072) g.box('wood', x + 0.008, 0.07, z, x + 0.034, H, Math.min(z1, z + 0.044), OAK, 'wd'); g.box('coveOn', x + 0.04, H - 0.012, z0 + 0.1, x + 0.06, H - 0.002, z1 - 0.1);
    const w = EDGES[4], at = w.at + T, disc = (z, y, r, col, d) => th.cyl('soft', at + d, y, z, r, r, 0.001, col, 32, { rz: H90 }); for (const [z, k] of [[-16.02, 0], [-14.98, 1]]) { slabOn(th, 'wood', 'e', at, z - 0.4, z + 0.4, 1.2, 2.0, 0, 0.026, OAK); slabOn(th, 'soft', 'e', at, z - 0.38, z + 0.38, 1.22, 1.98, 0.024, 0.028, '#faf7f0'); if (k) { disc(z - 0.08, 1.66, 0.17, '#d9c3a0', 0.029); disc(z + 0.1, 1.53, 0.12, '#93a596', 0.03); } else { slabOn(th, 'soft', 'e', at, z - 0.26, z + 0.26, 1.34, 1.52, 0.028, 0.0295, '#a9b7a6'); slabOn(th, 'soft', 'e', at, z - 0.26, z + 0.26, 1.52, 1.6, 0.028, 0.0295, '#c9d1c2'); disc(z + 0.08, 1.74, 0.085, CLAY, 0.029); } }
  }
  // 빛 지도 재료 (막대 안 좌표). 유리는 빛이 들어오는 곳, 밤에는 작은 등과 간접조명만 켜 야경이 보이게 한다
  light() {
    const o = { walls: [], soft: [], day: [], lamp: [], cove: [], open: [] }; for (const e of EDGES) { o.walls.push(e.wall ? this.band(e, 0, T - 0.04) : this.band(e, -0.6, -0.45)); if (!e.wall) o.day.push([...this.band(e, -0.3, 0.2, e.a, e.b), 1]); }
    for (const q of GEAR) if (!/tree|lamp|scope/.test(q.k)) { const c = L.corners(q), xs = c.map((p) => p[0]), zs = c.map((p) => p[1]); o.soft.push([Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]); } o.soft.push([CAFE.x, CAFE.z - CAFE.w, CAFE.x + CAFE.d, CAFE.z]);
    const spot = (x, z, r, v) => o.lamp.push([x - r, z - r, x + r, z + r, v]); for (const [x, z] of L.DOTS) spot(x, z, 0.12, 0.5); for (const x of L.PENDANT) spot(x, -14.15, 0.3, 0.9); for (const q of GEAR) if (q.k === 'lamp') spot(q.x, q.z, 0.25, 0.85); o.lamp.push([CAFE.x + 0.3, CAFE.z - CAFE.w + 0.2, CAFE.x + 1.3, CAFE.z - 0.2, 0.95]); o.day.push([CAFE.x + 0.5, CAFE.z - CAFE.w + 0.3, CAFE.x + 1.2, CAFE.z - 0.3, 0.86]);
    for (const [a, b, c, d] of TRAYS) o.cove.push([a, b, c, b + 0.3, 1], [a, d - 0.3, c, d, 1], [a, b, a + 0.3, d, 1], [c - 0.3, b, c, d, 1]); const e = EDGES[2]; o.cove.push([e.at + T, e.ia, e.at + T + 0.3, DOORS[0].a - 0.2, 0.9]); return o;
  }
  // ── 엔진이 묻는 것 ──
  contains(p) { return p.y > this.y - 0.5 && p.y < this.y + H && L.inside(...D.toWing(this.w, p.x, p.z)); }
  room() { return '스카이라운지'; }
  box() { const x = POLY.map((p) => p[0]), z = POLY.map((p) => p[1]); return roomBox(this.w, [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)], this.y, H, 'lounge'); }
  bounds() { return { x: this.mid[0], z: this.mid[1], w: this.size[0], d: this.size[1] }; }
  up() { const [a, b] = this.world(0, 0), [c, d] = this.world(0, -1); return [c - a, d - b]; }
  spawn() { const [x, z, a] = L.START, [X, Z] = this.world(x, z); return { x: X, y: this.y, z: Z, yaw: heading(this.w, Math.sin(a * rad), Math.cos(a * rad)), pitch: -0.08 }; }
  set() { return false; } // 세대 옵션과 상관없다
  lid() {} tagSize() {}
  tick(dt) { this.t += dt; this.pose(); }
  // 전망 망원경: 유리 바로 바깥에 눈을 두고, 단지 곳곳의 방향과 기울기를 알려 준다
  views() { return [{ n: '망원경' }]; }
  view(n) {
    const [x, z] = this.world(...L.SCOPE.up), [ex, ez] = this.world(L.SCOPE.x, 0.2), y = this.y + 1.5, dong = (d) => { const w = D.DONGS[d].wings[0], c = D.DONGS[d].cores[0], [X, Z] = D.toWorld(w, c.u, -4); return [`${d}동`, X, D.floorY(d, c.top) * 0.86, Z]; };
    const aims = [['중앙 광장', D.LAWN.c[0], 8, D.LAWN.c[1]], ['놀이터', D.PLAY.c[0], 1, D.PLAY.c[1]], ['정문', D.SPOTS.gate[1], 2, D.SPOTS.gate[2]], ...D.DONG_IDS.filter((d) => d !== L.DONG).map(dong)].map(([name, X, Y, Z]) => [name, Math.atan2(X - ex, ez - Z), Math.atan2(Y - y, Math.hypot(X - ex, Z - ez))]);
    return { n, tele: true, x, z, eye: [ex, y, ez], out: { x: ex, y, z: ez }, yaw: heading(this.w, 0, 1), lim: [-1.4, 1.4], aims };
  }
  dispose() { this.S.h.clear(); this.S.boxes.length = this.S.surf.length = 0; dispose(this.root); }
}
