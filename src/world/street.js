// 단지 앞 상가 거리: 건물 네 채, 업종이 다른 가게 열일곱, 앞마당의 탁자와 화분, 세워 둔 배달 오토바이. 자리와 가게 이름은 data/shops.js에 있고 모양은 모두 연출이다
import * as THREE from 'three';
import { SHOPS, UP, BLOCKS, UNIT, DEEP, DOOR, GF, FLOOR, toStreet } from '../data/shops.js';
import { W25, SHOP, flare } from '../data/station.js';
import { near, track } from '../data/road.js';
import { Geo, materials, tex, canvas, rng, LOW, FONT } from './kit.js';
import { ribbon, flat, bricks } from './road.js';
import { scooter } from './scooter.js';
import { bike } from './nature.js';
import art from '../assets/signs.webp';

const { PI, sin, cos } = Math, IVORY = '#fffaf0', DARK = '#33393b';
const WALL = ['#c98567', '#ece5d8', '#d8dcdc', '#dcc7a6'], TRIM = ['#f1e7da', '#8f6f55', '#5c6a70', '#7b5c45']; // 채마다 벽과 창틀의 색
// 1층 간판은 그림 한 장(assets/signs.webp, AI로 만든 그림)에 4:1 칸으로 두 줄씩 모여 있고, 마지막 칸은 배달 놀이의 간판이다. 위층 간판은 글자만 여기서 그린다
export const signUV = (i) => cell(i, 2, 9); // 가게 안에서도 같은 간판 그림을 쓴다
const SW = LOW ? 128 : 256, SH = SW / 4, KING = 17;
const board = () => canvas(SW * 4, SH * 4, (g) => {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  UP.forEach((t, i) => { const x = (i % 4) * SW, y = (i >> 2) * SH; g.fillStyle = ['#fbf9f4', '#2f5f57', '#fbf9f4', '#46566b', '#8a4a3c'][i % 5]; g.fillRect(x, y, SW, SH); g.fillStyle = i % 5 === 0 || i % 5 === 2 ? ['#2f6f5e', '#a2453a', '#3d5f8a'][i % 3] : '#fffdf7'; g.font = `800 ${SH * 0.56}px ${FONT}`; g.fillText(t, x + SW / 2, y + SH * 0.53); });
});
const cell = (i, n, m, a = 0, b = 1) => { const x = i % n, y = Math.floor(i / n), e = 0.004, [u0, v0, u1, v1] = [(x + a + e) / n, 1 - (y + 1 - e * 4) / m, (x + b - e) / n, 1 - (y + e * 4) / m]; return [u0, v0, u1, v0, u1, v1, u0, v1]; }, mainUV = (i, a, b) => cell(i, 2, 9, a, b), upUV = (i) => cell(i, 4, 4);

// 건물 1층 앞면: 문 자리(가운데 x)만 비우고 벽을 세운다
const face = (g, w, h, doors, col) => { let t = 0; const q = (a, b, y) => b - a > 1e-3 && g.quad('wall', [a, y, 0], [b, y, 0], [b, h, 0], [a, h, 0], [0, 0, 1], col); for (const d of doors) { q(t, d - 0.5, 0); q(d - 0.5, d + 0.5, 2.38); t = d + 0.5; } q(t, w, 0); };
export function buildStreet(space) {
  const { O } = materials(), root = new THREE.Group(), g = new Geo(), r = rng(77), atlas = new THREE.TextureLoader().load(art, () => { sign.visible = true; }), small = tex(board(), 1, 1, false), see = { see: true };
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = LOW ? 4 : 8; const lit = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 }), sign = lit(atlas), up = lit(small); sign.visible = false; const glass = new THREE.MeshStandardMaterial({ color: '#7f97a1', roughness: 0.07, metalness: 0.5, envMapIntensity: 1.25, emissive: '#ffdfae', emissiveIntensity: 0.05 }), M = { ...O, sign, up, glass }; sign.noCast = up.noCast = glass.noCast = true;
  const sheet = (x0, y0, x1, y1, z, uv, k = 'sign') => g.quad(k, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], '#fff', uv), pot = (x, z, s, c = '#b96f4e') => { g.cyl('wall', x, 0, z, 0.2 * s, 0.27 * s, 0.42 * s, c, 12); g.ball('leaf', x, 0.72 * s, z, 0.36 * s, 0.42 * s, 0.36 * s, '#5f8f4e', { d: 1 }); };
  // 가게 하나의 앞면. 벽면이 z 0이고 앞이 +z, w 폭, cut 옆 가게와 닿는 기둥 두께
  const leaves = [], leafOf = new Map(), solid = new Map(), front = (q, i, x0, w, col, trim) => { // 유리의 안쪽 면은 만들지 않는다. 가게 안(world/counter.js)에서는 길이 그대로 내다보인다
    const x1 = x0 + w, m = (x0 + x1) / 2, d = x1 - DOOR, [a, b] = [x0 + 0.24, x1 - 0.24]; for (const [p, y, r] of [[a, 0.42, d - 0.5], [d + 0.5, 0.42, b], [d - 0.5, 2.38, d + 0.5]]) g.box('glass', p, y, 0.02, r, 2.82, 0.05, '#fff', 'n'); leaves.push(new THREE.Matrix4().makeTranslation(d - 0.5, 0, 0.07).premultiply(g.m)); if (!leafOf.has(q)) leafOf.set(q, leaves.length - 1); g.box('wall', a, 0, 0, d - 0.55, 0.42, 0.14, trim);
    for (const x of [a, (a + d - 0.55) / 2, d - 0.55, d + 0.55, b]) g.box('metal', x - 0.045, 0, 0.02, x + 0.045, 2.82, 0.12, DARK); g.box('metal', a, 2.3, 0.02, b, 2.38, 0.12, DARK); for (const x of [x0, x1]) g.box('wall', x - 0.24, 0, -0.02, x + 0.24, GF - 0.1, 0.2, col);
    g.box('metal', x0 + 0.1, 2.86, 0, x1 - 0.1, 4.24, 0.3, DARK); g.box('wall', x0 + 0.16, 2.92, 0.3, x1 - 0.16, 4.18, 0.33, q.col); { const k = Math.min(5.04, w - 0.34); sheet(m - k / 2, 3.55 - k / 8, m + k / 2, 3.55 + k / 8, 0.335, mainUV(i)); }
    { const t = q.id === 'side' || q.id === 'wash' ? 0.385 : 0.335, y = 4.5, h = 0.9, l = h * 4 * t, u = x0 + 0.3; g.box('metal', u - 0.05, y - 0.04, 0.1, u + 0.05, y + h + 0.04, 0.34 + l, DARK); for (const [o, a, c] of [[-0.055, 0.3, 0.3 + l], [0.055, 0.3 + l, 0.3]]) g.quad('sign', [u + o, y, a], [u + o, y, c], [u + o, y + h, c], [u + o, y + h, a], [Math.sign(o), 0, 0], '#fff', mainUV(i, 0, t)); } // 길을 따라가면서도 보이게 옆으로 내민 간판
    const n = 8, e = (b - a) / n; for (let k = 0; k < n; k++) { const c = k % 2 ? IVORY : q.awn, u = a + k * e; g.quad('wall', [u, 2.36, 1.35], [u + e, 2.36, 1.35], [u + e, 2.84, 0.3], [u, 2.84, 0.3], [0, 0.91, 0.41], c); g.quad('wall', [u + e, 2.355, 1.35], [u, 2.355, 1.35], [u, 2.835, 0.3], [u + e, 2.835, 0.3], [0, -0.91, -0.41], c); g.box('wall', u, 2.18, 1.34, u + e, 2.365, 1.36, c); } // 줄무늬 차양
    g.box('lampGlow', a + 0.3, 2.7, 0.12, b - 0.3, 2.75, 0.18, '#fff0d2');
  };
  const PROP = { // 가게 앞에 내놓은 것
    cafe: (x) => { for (const o of [-1.75, -0.15]) { g.cyl('metal', x + o, 0, 1.9, 0.03, 0.03, 0.72, '#8d9296', 8); g.cyl('wood', x + o, 0.72, 1.9, 0.36, 0.36, 0.04, '#c79d6c', 20); for (const s of [-1, 1]) { g.cyl('wood', x + o + s * 0.62, 0.42, 1.9, 0.19, 0.19, 0.05, '#b98a58', 14); g.cyl('metal', x + o + s * 0.62, 0, 1.9, 0.025, 0.025, 0.42, '#8d9296', 6); } } return [[-2.6, 1.5, 0.7, 2.3]]; },
    fruit: (x) => { for (const [o, c] of [[-2.1, '#e0433a'], [-1.2, '#f0a03a'], [-0.3, '#7fae45']]) { g.box('wood', x + o - 0.4, 0.3, 0.3, x + o + 0.4, 0.62, 1.05, '#c39a68'); for (const s of [-0.36, 0.36]) g.box('wood', x + o + s - 0.03, 0, 0.35, x + o + s + 0.03, 0.3, 1, '#a67c4e'); for (let i = 0; i < 6; i++) g.ball('wall', x + o - 0.26 + (i % 3) * 0.26, 0.68, 0.5 + (i > 2) * 0.3, 0.13, 0.13, 0.13, c, { d: 1 }); } return [[-2.55, 0.2, 0.15, 1.1]]; },
    flower: (x) => { for (let i = 0; i < 4; i++) { const u = x - 2.2 + i * 0.62, c = ['#e9779b', '#f3c944', '#ffffff', '#b58bd0'][i]; g.cyl('metal', u, 0, 0.8, 0.17, 0.22, 0.42, '#aeb6b8', 12); for (let k = 0; k < 6; k++) { const a = k * 1.05; g.ball('leaf', u + cos(a) * 0.15, 0.62 + (k % 2) * 0.1, 0.8 + sin(a) * 0.15, 0.1, 0.1, 0.1, c, { d: 0 }); } } return [[-2.5, 0.5, 0, 1.1]]; },
    ice: (x) => { g.at(x - 1.6, 0.95, 1, 0, () => { g.add('wall', new THREE.ConeGeometry(0.34, 0.95, 16), 0, -0.45, 0, '#d9a45c', { rx: PI }); g.ball('wall', 0, 0.2, 0, 0.38, 0.36, 0.38, '#f7b8c8'); g.ball('wall', 0, 0.58, 0, 0.3, 0.28, 0.3, '#fdf3df'); }); return [[-2, 0.6, -1.2, 1.4]]; },
    mart: (x) => { g.rbox('wall', x - 2.3, 0, 0.3, x - 1.4, 0.95, 0.95, 0.05, '#e9eeef', 1); g.box('glass', x - 2.25, 0.95, 0.34, x - 1.45, 1.0, 0.9); return [[-2.3, 0.3, -1.4, 0.95]]; },
    bread: (x) => { pot(x - 2.2, 0.75, 1); pot(x + 0.1, 0.75, 1); return []; }, sushi: (x) => { pot(x - 2.2, 0.75, 1.15, '#4d5458'); return []; }, soup: (x) => { pot(x - 2.2, 0.75, 1.15, '#6f4e3c'); return []; }, side: (x) => { pot(x - 2.2, 0.75, 1); return []; },
  };
  const menu = (x, z, c) => { for (const s of [-1, 1]) g.at(x, 0, z, 0, () => g.add('wood', new THREE.BoxGeometry(0.5, 0.86, 0.03), 0, 0.42, s * 0.14, '#8c6442', { rx: -s * 0.22 })); g.add('wall', new THREE.BoxGeometry(0.42, 0.6, 0.01), x, 0.5, z + 0.143, '#2f3a37', { rx: -0.22 }); for (let i = 0; i < 3; i++) g.add('wall', new THREE.BoxGeometry(i ? 0.24 : 0.3, 0.05, 0.004), x, 0.66 - i * 0.14, z + 0.115 + i * 0.03, i ? '#e8e4d8' : c, { rx: -0.22 }); };

  // ── 바닥: 보도와 가게 사이의 앞마당, 건물 사이 골목 ──
  const yard = flat(tex(canvas(512, 512, (c, w, h) => { c.fillStyle = '#a8a294'; c.fillRect(0, 0, w, h); bricks(c, 0, 0, w, h, w / 8, h / 16, ['#dcd2c0', '#d2c7b3', '#e2dacb', '#cfc5b4'], rng(19)); }), 1, 1), 7), stretch = W25.filter((q) => q[1] < 196), pav = new THREE.Mesh(ribbon(stretch, (q) => 16.2 * flare(q), (q) => (SHOP + 3.2) * flare(q), 5, 0.035), yard); pav.receiveShadow = true; root.add(pav);
  for (const b of BLOCKS) {
    const [x, z] = b.o, col = WALL[b.i], trim = TRIM[b.i], L = b.len, list = SHOPS.map((q, i) => [q, i]).filter(([q]) => q.b === b), hit = (a, v, a1, v1, y1, o = see) => { const [X, Z] = toStreet(b, (a + a1) / 2, (v + v1) / 2); return space.box(X, Z, Math.abs(a1 - a) / 2, Math.abs(v1 - v) / 2, b.r, 0, y1, o); }; solid.set(b, hit(0, 0, L, -DEEP, b.h, {}));
    g.at(x, 0, z, -b.r, () => { // 여기서 x는 앞면을 따라 남쪽, z는 큰길 쪽
      g.box('wall', 0, 0, -DEEP, L, b.h, 0, col, b.i ? 's' : 'sw'); face(g, L, b.h, list.filter(([q]) => q.a > 0).map(([q]) => q.a + UNIT / 2 - DOOR), col); if (!b.i) g.at(0, 0, -DEEP, -PI / 2, () => face(g, DEEP, b.h, [6.9 - DOOR], col)); // 문 자리는 뚫어 둔다
      g.box('wall', -0.1, GF - 0.06, -DEEP - 0.1, L + 0.1, GF + 0.16, 0.12, trim); g.box('wall', -0.12, b.h, -DEEP - 0.12, L + 0.12, b.h + 0.55, -DEEP + 0.14, trim); g.box('wall', -0.12, b.h, -0.14, L + 0.12, b.h + 0.55, 0.12, trim); for (const s of [-0.12, L - 0.14]) g.box('wall', s, b.h, -DEEP, s + 0.26, b.h + 0.55, 0, trim); g.box('wall', L * 0.62, b.h, -DEEP * 0.8, L * 0.86, b.h + 2.3, -DEEP * 0.4, col); for (let i = 0; i < 4; i++) g.rbox('metal', 2 + i * 2.4, b.h, -DEEP * 0.6, 3.4 + i * 2.4, b.h + 0.95, -DEEP * 0.6 + 0.7, 0.04, '#dfe2e0', 1); // 난간벽, 계단실, 실외기
      for (const [q, i] of list) if (q.a > 0) { front(q, i, q.a - UNIT / 2, UNIT, col, trim); for (const [a, v, a1, v1] of PROP[q.id]?.(q.a) || []) hit(q.a + a, v, q.a + a1, v1, 0.9); if (i % 2) menu(q.a + 2.45, 1.05, q.col); }
      const win = (n, u, w, y, h) => { g.box('glass', u, y, 0, u + w, y + h, 0.03); g.box('metal', u - 0.06, y - 0.06, 0, u + w + 0.06, y, 0.1, trim); g.box('metal', u + w / 2 - 0.03, y, 0, u + w / 2 + 0.03, y + h, 0.07, trim); }; let s = b.i * 4;
      for (let f = 1; f < b.floors; f++) for (let c = 0; c < 4; c++) { const y = GF + (f - 1) * FLOOR + 1.05, u = c * UNIT; for (const o of b.i === 1 ? [0.5, 3.3] : [0.7, 3.5]) win(f, u + o, 2, y, 1.65); if (f === 1 || (f === 2 && c % 2 === b.i % 2)) { const k = s++ % UP.length; if (f === 1 || s % 2) { g.box('wall', u + 1.05, y - 0.83, 0, u + 5.05, y - 0.16 + 0.17, 0.12, '#f4f1ea'); sheet(u + 1.1, y - 0.8, u + 5, y - 0.8 + 3.9 / 4, 0.125, upUV(k), 'up'); } } }
      for (let f = 1; f < b.floors; f++) for (const [sx, ry] of [[L, PI / 2], [0, -PI / 2]]) g.at(sx, 0, sx ? 0 : -DEEP, ry, () => { for (const u of [1.6, 5.6, 9.6]) win(f, u, 1.9, GF + (f - 1) * FLOOR + 1.05, 1.65); }); // 옆면의 창
      if (!b.i) g.at(0, 0, -DEEP, -PI / 2, () => { front(SHOPS[0], 0, 0.3, 6.6, col, trim); for (const [a, v, a1, v1] of PROP.mart(3.75)) hit(-v, -DEEP + 3.75 + a, -v1, -DEEP + 3.75 + a1, 1); front(SHOPS[1], 1, 6.9, 6.2, col, trim); g.box('metal', 1.1, 8.9, 0, 12.3, 11.86, 0.14, DARK); sheet(1.2, 9, 12.2, 11.75, 0.145, mainUV(KING)); }); // 단지를 보는 북쪽 면. 위에는 배달 놀이의 큰 간판
      for (let i = 0; i < 3; i++) { const u = [5.4, 11.8, 18.4][i] + b.i * 0.5; if ((b.i + i) % 2) { g.at(u, 0, 2.6, PI / 2 + 0.35 + r() * 0.2, () => scooter(g, 'car', ['#e9803a', '#4f9d6b', '#d8503f', '#5b7fb5'][(b.i * 2 + i) % 4], 1)); hit(u - 0.4, 1.9, u + 0.4, 3.3, 1); } else g.at(u, 0, 2.5, 0.3, () => bike(g, 0, 0, '#8d9a9c')); }
    });
  }
  g.build(M, { group: root });
  // 가게 문: 왼쪽 경첩에서 안쪽으로 열린다
  const leaf = new Geo(); leaf.box('glass', 0.05, 0.1, -0.02, 0.95, 2.24, 0.02); for (const [a, b, c, d] of [[0, 0.04, 0.06, 2.3], [0.94, 0.04, 1, 2.3], [0.06, 0.04, 0.94, 0.14], [0.06, 2.2, 0.94, 2.3]]) leaf.box('metal', a, b, -0.025, c, d, 0.025, DARK); for (const s of [-1, 1]) leaf.box('metal', 0.8, 0.85, s > 0 ? 0.025 : -0.09, 0.84, 1.5, s > 0 ? 0.09 : -0.025, '#d6d9d8');
  const doors = ['glass', 'metal'].map((k) => { const o = new THREE.InstancedMesh(leaf.geo(k), M[k], leaves.length); leaves.forEach((m, i) => o.setMatrixAt(i, m)); o.frustumCulled = false; root.add(o); return o; }), turn = new THREE.Matrix4(), swing = (q, v) => { const i = leafOf.get(q); turn.makeRotationY(1.5 * v).premultiply(leaves[i]); for (const o of doors) { o.setMatrixAt(i, turn); o.instanceMatrix.needsUpdate = true; } };
  const road = track(W25); return { root, swing, solid, sign, on: (x, z) => z > 77 && z < 193 && x > -100 && x < -50 && near(road, [x, z])[0] > 11.4 * flare([0, z]), night(on, k) { sign.emissiveIntensity = up.emissiveIntensity = on ? 0.72 * k : 0.12; glass.emissiveIntensity = on ? 0.85 * k : 0.05; } };
}
