// 어린이 놀이터: 데크와 미끄럼틀 둘, 그네, 시소, 흔들 놀이. 자리는 data/playground.js, 타는 것은 play/rides.js
// 움직이는 것(그네 둘, 시소 판)은 따로 떼어 돌려준다. 단지 그림자는 한 번만 그리므로 움직이는 것은 그림자를 만들지 않는다
import * as THREE from 'three';
import * as D from '../data/site.js';
import { at, DECK, STAIRS, LIP, SLIDES, SWING, SAW, SPRING, chute } from '../data/playground.js';
import { Geo, materials } from './kit.js';

const PI = Math.PI, V2 = THREE.Vector2, V3 = THREE.Vector3, POST = '#f3f1ec', FLOOR = '#e9e4d8', SAND = '#e6b84d', BLUE = '#6fa3b8', CORAL = '#e07f5f', GREEN = '#7fae8c', CREAM = '#e8c77a', STEEL = '#8d9296', SEAT = '#4f6472';
const facet = (q) => { const f = q.toNonIndexed(); f.computeVertexNormals(); return f; }; // 면마다 각이 서게
const plate = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5); return s; };
// 모서리가 둥근 판. holes: 둥근 구멍 [x, y, 반지름]
const board = (g, w, h, holes, x, y, z, col, o) => { const s = plate(w, h, Math.min(0.1, h / 2.2)); for (const [a, b, r] of holes) { const p = new THREE.Path(); p.absarc(a, b, r, 0, PI * 2, true); s.holes.push(p); } g.add('rubber', new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -0.013), x, y, z, col, o); };
const tube = (g, pts, r, col, k = 'metal', seg = 20) => g.add(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), false, 'catmullrom', 0.18), seg, r, 8), 0, 0, 0, col);
const rod = (g, [x, y, z], [u, v, w], r, col, k = 'metal') => { const a = new V3(x, y, z), d = new V3(u, v, w).sub(a), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.add(k, new THREE.CylinderGeometry(r, r, l, 12), (x + u) / 2, (y + v) / 2, (z + w) / 2, col, { rx: e.x, ry: e.y, rz: e.z }); };
// 옆모습(shape: [옆, 위])을 길(way: [앞, 위, 기울기])을 따라 잇는다
function sweep(way, shape) {
  const v = [], ix = [], q = new THREE.BufferGeometry();
  shape.forEach(([a, b], j) => { const [c, d] = shape[(j + 1) % shape.length], o = v.length / 3; way.forEach(([u, y, t], i) => { const s = Math.sin(t), k = Math.cos(t); v.push(u + s * b, y + k * b, a, u + s * d, y + k * d, c); if (i) { const p = o + i * 2 - 2; ix.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } }); });
  q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(ix); q.computeVertexNormals(); return q;
}
const TRAY = [[-0.36, 0.19], [-0.345, -0.035], [0.345, -0.035], [0.36, 0.19], [0.33, 0.2], [0.3, 0.05], [0.25, 0.008], [0.18, 0], [-0.18, 0], [-0.25, 0.008], [-0.3, 0.05], [-0.33, 0.2]];

export function ride(g, space, x, z, c, a) { g.cyl('metal', x, 0, z, 0.1, 0.1, 0.34, '#8d9296', 10); g.at(x, 0, z, a, () => { g.rbox('rubber', -0.4, 0.34, -0.13, 0.4, 0.66, 0.13, 0.12, c, 3); g.ball('rubber', 0.42, 0.84, 0, 0.17, 0.17, 0.14, c); g.box('metal', 0.18, 0.86, -0.22, 0.23, 0.9, 0.22, '#f3f1ec'); }); space.box(x, z, 0.3, 0.3, 0, 0, 0.66); }

export function playground(g, space, root) {
  const { O } = materials(), [cx, cz] = D.PLAY.c;
  // 데크: 기둥, 둥근 바닥, 지붕. side: 막힌 면 [방향, 색]. 방향은 북쪽(0)에서 서(π/2)·남(π)·동(-π/2)
  const deck = ({ x, z, s, h }, roof, side, gates) => {
    g.at(cx + x, 0, cz + z, 0, () => {
      const q = s + 0.17, y = h + 1.95;
      for (const a of [-s, s]) for (const b of [-s, s]) { g.cyl('metal', a, 0, b, 0.055, 0.055, y + 0.02, POST, 14); g.cyl('rubber', a, 0, b, 0.105, 0.085, 0.05, '#cfcabd', 14); g.cyl('rubber', a, h - 0.17, b, 0.075, 0.075, 0.2, roof, 14); }
      g.rbox('rubber', -s - 0.04, h - 0.1, -s - 0.04, s + 0.04, h, s + 0.04, 0.03, FLOOR, 2); g.rbox('rubber', -q, y - 0.05, -q, q, y + 0.03, q, 0.035, roof, 2); g.add('rubber', facet(new THREE.ConeGeometry((q - 0.02) * Math.SQRT2, 0.74, 4)), 0, y + 0.39, 0, roof, { ry: PI / 4 }); g.ball('metal', 0, y + 0.79, 0, 0.075, 0.075, 0.075, POST);
      for (const [r, col] of side) g.at(0, h, 0, r, () => { board(g, 2 * s - 0.17, 0.56, [[-0.46, 0, 0.12], [0, 0, 0.12], [0.46, 0, 0.12]], 0, 0.38, -s, col); rod(g, [-s, 0.8, -s], [s, 0.8, -s], 0.024, POST); });
      for (const [r, col] of gates) g.at(0, h, 0, r, () => { const w = s - 0.45; for (const k of [-1, 1]) board(g, w, 0.56, [], k * (0.41 + w / 2), 0.38, -s, col); rod(g, [-0.41, 0, -s], [-0.41, 1.06, -s], 0.024, POST); rod(g, [0.41, 0, -s], [0.41, 1.06, -s], 0.024, POST); g.add('metal', new THREE.TorusGeometry(0.41, 0.024, 10, 28, PI), 0, 1.06, -s, POST); }); // 미끄럼틀 입구: 양옆 판과 둥근 봉. 어른이 앉아도 머리가 닿지 않는 높이
    });
    space.box(cx + x, cz + z, s + 0.05, s + 0.05, 0, 0, h); for (const a of [-s, s]) for (const b of [-s, s]) space.box(cx + x + a, cz + z + b, 0.06, 0.06, 0, 0, h + 1.9, { see: true });
    for (const [r] of side) { const c = Math.round(Math.sin(r)), d = Math.round(Math.cos(r)); space.box(cx + x - c * s, cz + z - d * s, c ? 0.05 : s, c ? s : 0.05, 0, h, h + 0.8, { see: true }); }
  };
  deck(DECK.a, SAND, [[0, BLUE], [PI, BLUE]], [[PI / 2, BLUE]]); deck(DECK.b, BLUE, [[0, CREAM]], [[PI, CREAM]]);
  { // 데크 아래: 북쪽은 손잡이를 잡고 노는 벽, 남쪽은 둥근 창이 난 판
    const { x, z, s, h } = DECK.a, a = h - 0.28; g.at(cx + x, 0, cz + z, 0, () => { board(g, 2 * s - 0.15, a, [], 0, a / 2 + 0.1, -s, FLOOR); [[-0.5, 0.35, CORAL], [-0.15, 0.55, GREEN], [0.3, 0.32, SAND], [0.55, 0.62, BLUE], [-0.55, 0.85, SAND], [0.12, 0.9, CORAL], [-0.25, 1.18, BLUE], [0.45, 1.12, GREEN], [0.02, 1.36, SAND]].forEach(([u, v, c]) => g.ball('rubber', u, v, -s - 0.035, 0.07, 0.055, 0.05, c)); board(g, 2 * s - 0.15, a, [[0, 0.12, 0.34]], 0, a / 2 + 0.1, s, GREEN); });
    const b = DECK.b, e = b.h - 0.28; g.at(cx + b.x, 0, cz + b.z, 0, () => board(g, 2 * b.s - 0.15, e, [[-0.32, 0, 0.2], [0.32, 0, 0.2]], 0, e / 2 + 0.1, -b.s, CORAL));
  }
  { // 두 데크 사이 비탈 다리
    const x0 = DECK.a.x + DECK.a.s, x1 = DECK.b.x - DECK.b.s, y0 = DECK.a.h, y1 = DECK.b.h, z = DECK.a.z, w = 0.55, a = Math.atan2(y1 - y0, x1 - x0), n = 8;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; g.add('wood', new THREE.BoxGeometry(((x1 - x0) / n / Math.cos(a)) * 0.9, 0.05, 2 * w), cx + x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 0.02, cz + z, '#d8b98d', { rz: a }); }
    for (const s of [-1, 1]) { const q = cz + z + s * w; rod(g, [cx + x0, y0 - 0.06, q], [cx + x1, y1 - 0.06, q], 0.03, SAND); rod(g, [cx + x0, y0 + 0.78, q], [cx + x1, y1 + 0.78, q], 0.024, POST); for (let i = 1; i < 6; i++) { const t = i / 6, y = y0 + (y1 - y0) * t; rod(g, [cx + x0 + (x1 - x0) * t, y - 0.05, q], [cx + x0 + (x1 - x0) * t, y + 0.78, q], 0.014, POST); } }
    for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4, y = y0 + (y1 - y0) * t; space.box(cx + x0 + (x1 - x0) * t, cz + z, (x1 - x0) / 8, w, 0, 0, y); for (const s of [-1, 1]) space.box(cx + x0 + (x1 - x0) * t, cz + z + s * w, (x1 - x0) / 8, 0.04, 0, 0, y + 0.8, { see: true }); }
  }
  { // 계단과 손잡이
    const { x, z, w, n, go } = STAIRS, h = DECK.b.h, L = n * go, a = Math.atan2(-h, L);
    for (let i = 0; i < n; i++) { const y = h - ((i + 1) * h) / (n + 1), u = x + go * i; g.rbox('wood', cx + u, y - 0.05, cz + z - w / 2, cx + u + go + 0.03, y, cz + z + w / 2, 0.018, '#cda877', 2); g.rbox('rubber', cx + u + go - 0.02, y - 0.055, cz + z - w / 2, cx + u + go + 0.04, y + 0.006, cz + z + w / 2, 0.012, SAND, 1); space.box(cx + u + go / 2, cz + z, go / 2, w / 2, 0, 0, y); }
    for (const s of [-1, 1]) { const q = cz + z + s * (w / 2 + 0.03); g.add('rubber', new THREE.BoxGeometry(Math.hypot(L, h) + 0.02, 0.2, 0.05), cx + x + L / 2 + 0.05, h / 2 - 0.03, q, BLUE, { rz: a }); tube(g, [[cx + x, h + 0.8, q], [cx + x + 0.12, h + 0.8, q], [cx + x + L - 0.05, 0.86, q], [cx + x + L + 0.12, 0.72, q], [cx + x + L + 0.13, 0, q]], 0.024, POST, 'metal', 32); rod(g, [cx + x + L / 2, h / 2, q], [cx + x + L / 2, h / 2 + 0.83, q], 0.018, POST); space.box(cx + x + L / 2, cz + z + s * (w / 2 + 0.05), L / 2 + 0.1, 0.04, 0, 0, h + 0.4, { see: true }); }
  }
  // 미끄럼틀 둘: 매끈하게 휘어 내려와 끝에서 평평해진다
  for (const [S, col] of [[SLIDES.long, CORAL], [SLIDES.short, GREEN]]) {
    const [dx, dz] = S.d, ry = Math.atan2(-dz, dx), end = S.run + S.out, way = [[-0.1, S.h + 0.03, 0]]; for (let i = 0; i <= 22; i++) { const u = (S.run * i) / 22; way.push([u, ...chute(S, u)]); } way.push([end, LIP, 0]);
    g.at(cx + S.x, 0, cz + S.z, ry, () => {
      g.add('rubber', sweep(way, TRAY), 0, 0, 0, col); g.add('rubber', new THREE.ShapeGeometry(new THREE.Shape(TRAY.map((p) => new V2(...p)))), end, LIP, 0, col, { ry: PI / 2 });
      for (const [u, w] of [[S.run * 0.42, 0.26], [S.run + S.out * 0.45, 0.24]]) { const y = chute(S, u)[0] - 0.062; for (const s of [-1, 1]) { rod(g, [u, 0, s * w], [u, y, s * w], 0.028, POST); g.cyl('rubber', u, 0, s * w, 0.07, 0.055, 0.035, '#cfcabd', 12); } rod(g, [u, y - 0.03, -w], [u, y - 0.03, w], 0.022, POST); }
    });
    const n = Math.round(end / 0.34); for (let i = 0; i < n; i++) { const u = ((i + 0.5) * end) / n; space.box(cx + S.x + dx * u, cz + S.z + dz * u, dx ? end / n / 2 : 0.34, dx ? 0.34 : end / n / 2, 0, 0, chute(S, u)[0], { see: true }); }
  }
  // 그네: 틀은 그대로 있고 줄과 앉는 판만 움직인다
  { const z = cz + SWING.z, y = SWING.top + 0.05, w = SWING.post;
    rod(g, [cx - w - 0.12, y, z], [cx + w + 0.12, y, z], 0.055, SAND); for (const s of [-1, 1]) { g.ball('metal', cx + s * (w + 0.12), y, z, 0.07, 0.07, 0.07, POST); for (const t of [-1, 1]) { rod(g, [cx + s * w, y, z], [cx + s * (w + 0.1), 0, z + t * 0.95], 0.048, SAND); g.cyl('rubber', cx + s * (w + 0.1), 0, z + t * 0.95, 0.1, 0.075, 0.06, '#cfcabd', 14); } rod(g, [cx + s * (w + 0.057), 1.12, z - 0.545], [cx + s * (w + 0.057), 1.12, z + 0.545], 0.03, POST); space.box(cx + s * (w + 0.06), z, 0.1, 0.95, 0, 0, 1.3); space.box(cx + s * w, z, 0.1, 0.4, 0, 1.3, 2.6, { see: true }); }
    for (const x of SWING.x) for (const s of [-1, 1]) { g.cyl('metal', cx + x + s * SWING.rope, SWING.top - 0.03, z, 0.02, 0.02, 0.06, STEEL, 10); g.add('metal', new THREE.TorusGeometry(0.062, 0.014, 8, 16), cx + x + s * SWING.rope, y, z, STEEL, { ry: PI / 2 }); } }
  const move = (x, y, z, draw) => { const q = new Geo(), o = new THREE.Group(); draw(q); q.build(O, { cast: false, group: o }); o.position.set(x, y, z); root.add(o); return o; };
  const strap = new THREE.BoxGeometry(0.56, 0.03, 0.2, 14, 1, 3); { const p = strap.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.28; p.setY(i, p.getY(i) - 0.015 + 0.055 * u * u); } strap.computeVertexNormals(); }
  const swings = SWING.x.map((x, i) => move(cx + x, SWING.top, cz + SWING.z, (q) => { q.add('rubber', strap, 0, -SWING.L, 0, SEAT); for (const s of [-1, 1]) { const r = s * SWING.rope; q.cyl('metal', r, 0.06 - SWING.L, 0, 0.0085, 0.0085, SWING.L - 0.06, STEEL, 6); q.cyl('rubber', r, 0.34 - SWING.L, 0, 0.017, 0.017, 0.7, i ? CORAL : GREEN, 10); q.rbox('metal', r - 0.02, 0.01 - SWING.L, -0.045, r + 0.02, 0.075 - SWING.L, 0.045, 0.012, STEEL, 1); } }));
  // 시소: 받침과 바닥에 반쯤 묻힌 바퀴는 그대로, 판만 움직인다. 판의 원점은 앉는 면 높이의 한가운데
  const [sx, sz] = at(SAW.x, SAW.z), axis = SAW.y - 0.12; for (const s of [-1, 1]) { for (const t of [-1, 1]) rod(g, [sx + s * 0.15, axis, sz], [sx + s * 0.2, 0, sz + t * 0.3], 0.036, POST); g.cyl('rubber', sx + s * 0.2, 0, sz - 0.3, 0.08, 0.065, 0.04, '#cfcabd', 12); g.cyl('rubber', sx + s * 0.2, 0, sz + 0.3, 0.08, 0.065, 0.04, '#cfcabd', 12); g.ball('metal', sx + s * 0.19, axis, sz, 0.05, 0.05, 0.05, STEEL); g.add('rubber', new THREE.TorusGeometry(0.12, 0.055, 10, 20), sx, 0, sz + s * (SAW.half - 0.1), SEAT, { ry: PI / 2 }); }
  rod(g, [sx - 0.19, axis, sz], [sx + 0.19, axis, sz], 0.034, STEEL); space.box(sx, sz, 0.18, SAW.half, 0, 0, SAW.y, { see: true });
  const plank = move(sx, SAW.y, sz, (q) => { q.rbox('rubber', -0.085, -0.13, -SAW.half, 0.085, -0.055, SAW.half, 0.03, SAND, 2); for (const s of [-1, 1]) { const z = s * SAW.seat; q.rbox('rubber', -0.15, -0.055, z - 0.16, 0.15, 0, z + 0.16, 0.026, s > 0 ? CORAL : GREEN, 3); for (const t of [-1, 1]) { rod(q, [t * 0.05, -0.08, z - s * 0.36], [t * 0.15, 0.27, z - s * 0.32], 0.014, STEEL); q.ball('rubber', t * 0.2, 0.28, z - s * 0.32, 0.026, 0.026, 0.026, SEAT); } rod(q, [-0.2, 0.28, z - s * 0.32], [0.2, 0.28, z - s * 0.32], 0.017, SEAT, 'rubber'); q.ball('rubber', 0, -0.092, s * SAW.half, 0.085, 0.045, 0.05, SAND); } });
  plank.rotation.x = SAW.tilt; // 아무도 없을 때는 남쪽이 내려가 있다
  for (const [x, z, c, a] of SPRING) ride(g, space, cx + x, cz + z, c, a);
  // 유아놀이터
  const [tx, tz] = D.TODDLER.c; ride(g, space, tx - 2.6, tz - 1.6, '#7fae8c', 0.2); ride(g, space, tx - 2.2, tz + 1.6, '#e6b84d', 5.6);
  g.rbox('rubber', tx + 0.5, 0, tz + 0.4, tx + 2.1, 0.9, tz + 1.8, 0.08, '#6fa3b8'); g.add('rubber', new THREE.ConeGeometry(1.15, 0.8, 4), tx + 1.3, 2.4, tz + 1.1, '#e07f5f', { ry: Math.PI / 4 }); for (const [a, b] of [[0.6, 0.5], [2, 0.5], [0.6, 1.7], [2, 1.7]]) g.cyl('metal', tx + a, 0.9, tz + b, 0.04, 0.04, 1.15, '#f3f1ec', 8); g.add('rubber', new THREE.BoxGeometry(1.7, 0.06, 0.55), tx - 0.2, 0.46, tz + 1.1, '#e6b84d', { rz: 0.5 }); space.box(tx + 1.3, tz + 1.1, 0.8, 0.7, 0, 0, 0.9);
  return { swings, plank };
}
