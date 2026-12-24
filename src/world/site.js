// 단지 외부: 바닥, 램프, 선큰, 문주, 부대시설, 놀이터, 조경 배치
import * as THREE from 'three';
import * as D from '../data/site.js';
import * as CLUB from '../data/club.js';
import { Geo, materials, label, tex, rng, LOW, canvas } from './kit.js';
import { AREA, groundCanvas, grassMask, siteMap } from './ground.js';
import { shopfront, C } from './towers.js';
import { plant, repeat, lampGeo, benchGeo, cars, bike, farLand } from './nature.js';
import { UNITS, K as PX } from '../data/units.js';

const rot = (x, z, r) => [x * Math.cos(r) - z * Math.sin(r), x * Math.sin(r) + z * Math.cos(r)];
const quadAt = ([x, z], w, d, r) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => { const [u, v] = rot(a, b, r); return [x + u, z + v]; });
const ring = (space, p, y1, t = 0.3) => p.forEach((a, i) => space.wall(a, p[(i + 1) % p.length], t, 0, y1));
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

export function buildSite(space) {
  const { O } = materials(), root = new THREE.Group(), g = new Geo(), canv = groundCanvas(), free = grassMask(), r = rng(2029);
  // 글자판: ry는 글자가 바라보는 방향
  const text = (s, w, h, x, y, z, ry, o) => { const t = label(s, w, h, { bg: null, fg: '#4b5356', ...o }); t.position.set(x, y, z); t.rotation.y = ry; root.add(t); return t; };
  // 회전한 구역 안에서 도형과 충돌 상자를 함께 놓는 도구
  const zone = (x, z, a) => ({ draw: (fn) => g.at(x, 0, z, -a, fn), hit: (x0, z0, x1, z1, y0, y1, o) => { const [u, v] = rot((x0 + x1) / 2, (z0 + z1) / 2, a); return space.box(x + u, z + v, (x1 - x0) / 2, (z1 - z0) / 2, a, y0, y1, o); }, floor: (x0, z0, x1, z1, ya, yb) => { const [u, v] = rot((x0 + x1) / 2, (z0 + z1) / 2, a); space.floor(x + u, z + v, (x1 - x0) / 2, (z1 - z0) / 2, a, ya, yb); }, text: (s, w, h, u, y, v, ry, o) => { const [p, q] = rot(u, v, a); return text(s, w, h, x + p, y, z + q, ry - a, o); } });

  // ── 바닥: 램프와 선큰 자리는 실제로 뚫는다 ──
  const R = D.RAMP, dir = [Math.cos(R.r), Math.sin(R.r)], rc = [R.x + (dir[0] * R.hole) / 2, R.z + (dir[1] * R.hole) / 2], K = D.SUNKEN;
  {
    const s = new THREE.Shape([[AREA.x0, AREA.z0], [AREA.x1, AREA.z0], [AREA.x1, AREA.z1], [AREA.x0, AREA.z1]].map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const h of [quadAt(rc, R.hole, R.w + 0.4, R.r), quadAt(K.c, K.w, K.d, K.r)]) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
    const q = new THREE.ShapeGeometry(s), a = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < a.count; i++) uv.setXY(i, (a.getX(i) - AREA.x0) / (AREA.x1 - AREA.x0), (a.getY(i) + AREA.z1) / (AREA.z1 - AREA.z0));
    q.rotateX(-Math.PI / 2); const t = tex(canv, 1, 1, false); t.anisotropy = LOW ? 8 : 16;
    const o = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: t, roughness: 0.97, envMapIntensity: 0.35, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })); o.receiveShadow = o.castShadow = true; root.add(o);
    space.floor(0, 0, 130, 100, 0, 0, 0, [{ x: rc[0], z: rc[1], hx: R.hole / 2, hz: R.w / 2 + 0.2, c: dir[0], s: dir[1] }, { x: K.c[0], z: K.c[1], hx: K.w / 2, hz: K.d / 2, c: Math.cos(K.r), s: Math.sin(K.r) }]);
  }
  farLand(root);

  // ── 지하주차장 진입 램프와 지붕 ──
  {
    const deep = D.B1, L = R.len, w = R.w / 2, q = zone(R.x, R.z, R.r), n = Math.hypot(L, deep);
    q.draw(() => {
      const e = R.hole, ye = (deep * e) / L; g.quad('wall', [0, 0, w], [e, ye, w], [e, ye, -w], [0, 0, -w], [-deep / n, L / n, 0], '#9b9d9c');
      for (let i = 1; i < R.hole; i++) g.box('wall', i, (deep * i) / L + 0.004, -w + 0.3, i + 0.08, (deep * i) / L + 0.014, w - 0.3, '#808383');
      for (const s of [-1, 1]) {
        const a = s > 0 ? w : -w - 0.3, b = s > 0 ? w + 0.3 : -w; g.box('wall', -0.2, -5.2, a, R.hole + 0.2, 0.95, b, '#d8d4cb'); g.box('stone', -0.3, 0.95, a - 0.04, R.hole + 0.3, 1.05, b + 0.04, '#9b948a');
        for (let i = 0; i <= 5; i++) g.box('metal', i * 5 - 0.1, 1.05, s * (w + 0.15) - 0.09, i * 5 + 0.1, 3.4, s * (w + 0.15) + 0.09, '#6b5a4c');
      }
      g.box('wall', R.hole, -1.7, -w - 0.3, R.hole + 0.3, 0.95, w + 0.3, '#d8d4cb');
      g.box('metal', -0.9, 3.4, -w - 0.7, R.hole + 0.9, 3.62, w + 0.7, '#7a6858'); g.box('wall', -1.0, 3.3, -w - 0.8, -0.8, 3.85, w + 0.8, C.white); for (let i = 0; i < 29; i++) g.box('metal', -0.6 + i * 0.88, 3.62, -w - 0.7, -0.45 + i * 0.88, 3.74, w + 0.7, '#8d7a68');
    });
    q.hit(-0.2, w, R.hole + 0.2, w + 0.3, -6, 1.05); q.hit(-0.2, -w - 0.3, R.hole + 0.2, -w, -6, 1.05); q.hit(R.hole, -w, R.hole + 0.3, w, -1.7, 1.05); q.floor(0, -w, L, w, 0, deep);
    q.text('지하주차장', 3.4, 0.46, -1.02, 3.58, 0, -Math.PI / 2);
  }
  // ── 선큰: 클럽더휴로 내려가는 계단. 안쪽 벽에 헬스장 창과 출입문이 있다 (data/club.js) ──
  {
    const a = K.w / 2, b = K.d / 2, y = D.B1, q = zone(K.c[0], K.c[1], K.r), BED = [[-3.8, -2.5], [3.6, 2.3]]; // 화단 자리는 배치도를 눈으로 읽은 값
    q.draw(() => {
      g.box('stone', -a, y - 0.2, -b, a, y, b, '#cdc7bc', 'dnsew'); for (const [u, v] of BED) { g.box('stone', u - 1, y, v - 1, u + 1, y + 0.36, v + 1, '#d8d4cb'); g.box('leaf', u - 0.88, y, v - 0.88, u + 0.88, y + 0.46, v + 0.88, '#7f9a57'); }
      for (const [x0, z0, x1, z1] of [[-a - 0.3, b, a + 0.3, b + 0.3], [-a - 0.3, -b, -a, b - 2.6], [a, -b, a + 0.3, b]]) g.box('stone', x0, y, z0, x1, 0.12, z1, '#b7afa4');
      g.box('stone', -a - 0.3, y, b - 2.6, -a, -0.01, b, '#b7afa4');
      for (const [u0, u1, y0, y1] of CLUB.front(-a - 0.3, a + 0.3, 0.12 - y)) g.box('stone', u0, y + y0, -b - 0.3, u1, y + y1, -b, '#b7afa4');
      for (const [u0, u1, n] of CLUB.WIN) { const w = (u1 - u0) / n; for (let i = 0; i <= n; i++) g.box('metal', Math.max(u0, u0 + i * w - 0.03), y + CLUB.SILL, -b - 0.2, Math.min(u1, u0 + i * w + 0.03), y + CLUB.HEAD, -b - 0.12, '#5a5f61'); for (const h of [CLUB.SILL, CLUB.HEAD - 0.05]) g.box('metal', u0, y + h, -b - 0.2, u1, y + h + 0.05, -b - 0.12, '#5a5f61'); }
      g.box('metal', CLUB.DOOR[0] - 0.3, y + CLUB.HEAD + 0.05, -b, CLUB.DOOR[1] + 0.3, y + CLUB.HEAD + 0.13, -b + 1.1, '#5a5f61');
      for (const [x0, z0, x1, z1] of [[-a, -b - 0.18, a, -b - 0.12], [-a - 0.18, -b, -a - 0.12, b - 2.6], [a + 0.12, -b, a + 0.18, b], [-a, b + 0.12, a, b + 0.18]]) { g.box('pane', x0, 0.12, z0, x1, 1.15, z1); g.box('metal', x0, 1.15, z0 - 0.01, x1, 1.2, z1 + 0.01, C.rail); }
      for (let i = 0; i < 28; i++) g.box('stone', -a + i * 0.3, y, b - 2.6, -a + 0.3 + i * 0.3, -(i + 1) * 0.175, b, i % 2 ? '#c8c2b7' : '#cfc9be');
      g.box('shop', a - 0.12, y + 0.05, -b + 1.2, a - 0.06, y + 3, b - 1.2); for (let i = 0; i <= 5; i++) { const z = -b + 1.2 + (i * (K.d - 2.4)) / 5; g.box('metal', a - 0.16, y, z - 0.04, a - 0.04, y + 3.05, z + 0.04, '#5a5f61'); } g.box('wall', a - 0.6, y + 3, -b + 1, a, y + 3.3, b - 1, C.white);
    });
    q.hit(CLUB.DOOR[0], -b - 0.3, CLUB.DOOR[1], -b, y + CLUB.HEAD, 1.2);
    for (const [x0, z0, x1, z1, h] of [[-a - 0.3, -b - 0.3, CLUB.DOOR[0], -b, 1.2], [CLUB.DOOR[1], -b - 0.3, a + 0.3, -b, 1.2], [-a - 0.3, b, a + 0.3, b + 0.3, 1.2], [-a - 0.3, -b, -a, b - 2.6, 1.2], [a - 0.15, -b, a + 0.3, b, 1.2], ...BED.map(([u, v]) => [u - 1, v - 1, u + 1, v + 1, y + 0.46])]) q.hit(x0, z0, x1, z1, y, h);
    for (let i = 0; i < 7; i++) q.hit(-a + i * 1.2, b - 2.72, -a + (i + 1) * 1.2, b - 2.6, y, -(i + 1) * 0.7 + 1.5, { see: true });
    q.floor(-a, b - 2.6, -a + 8.4, b, 0, y); q.floor(-a, -b, a, b, y);
    q.text('클럽더휴', 2, 0.5, (CLUB.DOOR[0] + CLUB.DOOR[1]) / 2, y + 3.12, -b + 0.012, 0, { size: 0.8, fg: '#ffffff' }); q.text('소셜라운지', 1.6, 0.34, a - 0.62, y + 3.16, 0, -Math.PI / 2);
  }
  // ── 문주와 경비실, 차단기 ──
  {
    const G = D.GATE, w = '#7b756d'; g.box('wall', G.x0, 4.7, G.z0, G.x1, 5.75, G.z1, C.white); g.box('metal', G.x0 + 0.1, 4.62, G.z0 + 0.1, G.x1 - 0.1, 4.7, G.z1 - 0.1, '#c7b7a0'); g.box('stone', G.x0, 0, G.z0 + 0.3, G.x0 + 4.6, 4.7, G.z0 + 1.3, w); g.box('stone', G.x1 - 1.1, 0, G.z0 + 0.3, G.x1 - 0.2, 4.7, G.z1 - 0.3, w);
    space.box(G.x0 + 2.3, G.z0 + 0.8, 2.3, 0.5, 0, 0, 5); space.box(G.x1 - 0.65, (G.z0 + G.z1) / 2, 0.45, 1.3, 0, 0, 5);
    text('왕숙 한신더휴 센텀', 8.4, 0.86, 11.6, 5.22, G.z1 + 0.01, 0, { size: 0.8 }); text('왕숙 한신더휴 센텀', 8.4, 0.86, 22, 5.22, G.z0 - 0.01, Math.PI, { size: 0.8 });
    shopfront(g, [[22.6, 44.6], [25.4, 44.6], [25.4, 47.6], [22.6, 47.6]], 2.9); g.box('wall', 22.2, 2.9, 44.2, 25.8, 3.1, 48, C.white); space.box(24, 46.1, 1.4, 1.5, 0, 0, 3); text('경비실', 1.4, 0.34, 22.57, 2.66, 46.1, -Math.PI / 2);
    for (const [x, s] of [[7.4, 1], [21.6, -1]]) { g.box('metal', x - 0.18, 0, 47.2, x + 0.18, 1.1, 47.6, '#e6e3dc'); g.box('metal', Math.min(x, x + s * 5.6), 0.92, 47.36, Math.max(x, x + s * 5.6), 1.0, 47.44, '#f3f1ec'); for (let i = 0; i < 4; i++) { const a = x + s * (0.7 + i * 1.3); g.box('metal', Math.min(a, a + s * 0.5), 0.915, 47.355, Math.max(a, a + s * 0.5), 1.005, 47.445, '#d9694f'); } space.box(x, 47.4, 0.2, 0.25, 0, 0, 1.1); }
  }
  // ── 부대시설: 배치도에 나온 1층 건물 ──
  const annex = (p, h, name, at, ry, green = true) => {
    const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]), inn = p.map(([x, z]) => { const l = Math.hypot(c[0] - x, c[1] - z); return [x + ((c[0] - x) * 0.45) / l, z + ((c[1] - z) * 0.45) / l]; });
    shopfront(g, p, h); g.prism(green ? 'leaf' : 'wall', inn, h, h + 0.12, green ? '#8ba760' : '#c4c0b7'); ring(space, p, h + 0.5); if (name) text(name, Math.max(2.2, name.length * 0.33), 0.44, at[0], h - 0.32, at[1], ry);
  };
  const E = 0.05 * 0.82, E2 = 0.05 * 0.57;
  annex(D.SHOPS, 4.2, '근린생활시설', [33, D.SHOPS[5][1] + 0.05], 0);
  { const [x, z] = mid(D.KIDS_STATION[0], D.KIDS_STATION[3]); annex(D.KIDS_STATION, 3.6, '키즈스테이션', [x - E2, z + E], -0.62, false); }
  { const [x, z] = mid(D.KIDS_CLUB[1], D.KIDS_CLUB[2]); annex(D.KIDS_CLUB, 4.2, '키즈클럽(어린이집)', [x + E, z + E2], 0.965); }
  { const [x, z] = mid(D.GROWING[1], D.GROWING[2]); annex(D.GROWING, 4.0, '그로잉센터(공동육아방)', [x + E, z + E2], 0.965); }
  for (const s of D.SIDE) { const [d, x0, z0, x1, z1, h, name, front] = s, W = D.DONGS[d].wings[0]; annex(D.sidePoly(s), h, name, D.toWorld(W, (x0 + x1) / 2, front ? z1 + 0.05 : z0 - 0.05), -W.r + (front ? 0 : Math.PI)); }
  { const u = D.unitInfo('1703', 2), xs = D.unitOutline(u.type, u.place).map((q) => q[0]), [x, z] = D.toWorld(u.wing, (Math.min(...xs) + Math.max(...xs)) / 2, 0.07); text('게스트하우스 · 커뮤니티 카페', 4.2, 0.36, x, 2.63, z, -u.wing.r); }
  { const q = zone(D.CAFE.c[0], D.CAFE.c[1], D.CAFE.r), a = D.CAFE.w / 2, b = D.CAFE.d / 2; q.draw(() => { g.box('wood', -a, 0, -b, a, 0.12, b, '#cdb393'); g.box('wall', -a - 0.3, 3.1, -b - 0.3, a + 0.3, 3.45, b + 0.3, '#fbfaf6'); for (const x of [-a + 0.2, 0.8, a - 0.2]) for (const z of [-b + 0.2, b - 0.2]) g.box('metal', x - 0.07, 0.12, z - 0.07, x + 0.07, 3.1, z + 0.07, '#e6e2d9'); g.box('shop', -a + 0.5, 0.12, -b + 0.4, 0.6, 3.1, b - 0.7); for (const x of [1.4, 3.6]) { g.box('wood', x, 0.8, -0.8, x + 1.2, 0.86, 0.4, '#dcc6a8'); g.box('metal', x + 0.5, 0.12, -0.3, x + 0.7, 0.8, -0.1, '#8d9194'); } }); q.hit(-a + 0.5, -b + 0.4, 0.6, b - 0.7, 0, 3.1); for (const x of [1.4, 3.6]) q.hit(x, -0.8, x + 1.2, 0.4, 0, 0.86); q.floor(-a, -b, a, b, 0.12); q.text('그린카페', 1.9, 0.36, 0, 3.27, b + 0.32, 0); }
  // 재활용품 보관소, 파고라, 파라솔
  for (const [x, z, a] of D.RECYCLE) { const q = zone(x, z, a); q.draw(() => { g.box('stone', -2.5, 0, -1.6, 2.5, 0.1, 1.6, '#b7b1a6'); for (const s of [-1, 1]) for (let i = 0; i < 12; i++) g.box('wood', -2.4 + i * 0.4, 0.1, s * 1.5 - 0.03, -2.12 + i * 0.4, s > 0 ? 1.2 : 2.3, s * 1.5 + 0.03, '#9a7c62'); for (const [u, v] of [[-2.4, -1.5], [2.4, -1.5], [-2.4, 1.5], [2.4, 1.5]]) g.box('metal', u - 0.06, 0, v - 0.06, u + 0.06, 2.5, v + 0.06, '#5c5049'); g.box('metal', -2.8, 2.5, -1.9, 2.8, 2.66, 1.9, '#7c6555'); for (let i = 0; i < 4; i++) g.rbox('rubber', -2.1 + i * 1.05, 0.1, -1.3, -1.3 + i * 1.05, 1.15, -0.6, 0.06, ['#7f9f86', '#7d98ad', '#c9a95f', '#a9a59d'][i]); }); q.hit(-2.5, -1.6, 2.5, 1.6, 0, 2.5); q.text('재활용품 보관소', 1.9, 0.26, 0, 2.3, 1.62, 0, { fg: '#f4f2ec', bg: '#7c6555' }); }
  for (const [x, z, a] of D.PAVILION) { const q = zone(x, z, a); q.draw(() => { g.box('wood', -1.9, 0, -1.9, 1.9, 0.14, 1.9, '#c2a686'); for (const [u, v] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) g.box('metal', u - 0.07, 0.14, v - 0.07, u + 0.07, 2.5, v + 0.07, '#5f6466'); g.box('metal', -2.1, 2.5, -2.1, 2.1, 2.68, 2.1, '#6f7577'); g.box('wood', -1.6, 0.54, -1.65, 1.6, 0.6, -1.2, '#b8946c'); g.box('wood', -1.5, 0.14, -1.5, 1.5, 0.54, -1.4, '#8a7156'); }); q.floor(-1.9, -1.9, 1.9, 1.9, 0.14); q.hit(-1.6, -1.65, 1.6, -1.2, 0, 0.6); }
  for (const [x, z] of D.PARASOL) { g.cyl('metal', x, 0, z, 0.05, 0.05, 2.5, '#d9d6cf', 8); g.add('wall', new THREE.ConeGeometry(1.6, 0.42, 8), x, 2.5, z, '#fdfcf8'); g.cyl('wood', x, 0.68, z, 0.6, 0.6, 0.05, '#d8bf9c', 20); for (const a of [0.4, 2.5, 4.6]) g.cyl('wood', x + Math.cos(a) * 1.05, 0, z + Math.sin(a) * 1.05, 0.2, 0.22, 0.44, '#c9a981', 12); space.box(x, z, 0.45, 0.45, 0, 0, 0.75); }
  playground(g, space); gym(g, space);
  for (const [d, x] of [['1701', 4.5], ['1702', 31], ['1703', 4.5], ['1704', 4.5]]) { const W = D.DONGS[d].wings[0], [X, Z] = D.toWorld(W, x, -3); g.at(X, 0, Z, -W.r, () => { for (let i = 0; i < 6; i++) { g.add('metal', new THREE.TorusGeometry(0.34, 0.025, 6, 16, Math.PI), i * 0.7, 0.32, 0, '#8d9296', { ry: Math.PI / 2 }); if (i % 3 !== 2) bike(g, i * 0.7 + 0.24, 0, ['#5f7f8c', '#b56d5a', '#d8d4cb', '#6f8a6a'][i % 4]); } }); }
  { const W = D.DONGS['1702'].wings[0], u = D.DONGS['1702'].cores[0].u, p = [[u + 6.5, 1.3], [u + 9.4, 1.3], [u + 9.4, 4.1], [u + 6.5, 4.1]].map(([x, z]) => D.toWorld(W, x, z)), [x, z] = D.toWorld(W, u + 7.95, 4.16); shopfront(g, p, 3.4); g.prism('wall', p, 3.4, 3.5, C.white); ring(space, p, 3.5); text('외부 계단·엘리베이터(지하 연결)', 2.7, 0.26, x, 3.17, z, -W.r); }

  // ── 경계 산울타리: 정문과 보행 연결부는 열어 둔다 ──
  const bush = [], flower = [], gaps = [[15, 56, 17], ...D.LINKS.map(([x, z]) => [x, z, 3.2])];
  D.BOUNDARY.forEach((a, i) => {
    const b = D.BOUNDARY[(i + 1) % D.BOUNDARY.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len), at = (k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; let run = null;
    const end = (k) => { if (run !== null && k > run) space.wall(at(run), at(k), 0.7, 0, 1.25, { see: true }); run = null; };
    for (let k = 0; k <= n; k++) { const [x, z] = at(k); if (gaps.some(([u, v, q]) => Math.hypot(x - u, z - v) < q) || (z > 50 && x > 22 && x < 50)) { end(k - 1); continue; } run ??= k; bush.push([x - ((b[1] - a[1]) / len) * 0.4 + (r() - 0.5) * 0.3, z + ((b[0] - a[0]) / len) * 0.4, 1.25 + r() * 0.35]); }
    end(n);
  });
  for (const [x, z, hx, hz] of [[-117, 0, 0.5, 90], [117, 0, 0.5, 90], [0, -83, 120, 0.5], [0, 82, 120, 0.5]]) space.box(x, z, hx, hz, 0, -1, 6, { see: true });
  // ── 나무 심기 ──
  const put = [], bag = { broad: [], pine: [], pink: [], white: [], cone: [] }, gapOf = { broad: [3.4, 2.4], pine: [2.6, 1.6], pink: [2.3, 1.3], white: [2.3, 1.3], cone: [1.5, 0.9] }, [lx, lz] = D.LAWN.c, inB = (x, z) => inPoly(x, z, D.BOUNDARY) && Object.values(D.SPOTS).every(([, a, b]) => (a - x) ** 2 + (b - z) ** 2 > 40); // 시작 지점 둘레는 비운다
  const tryPut = (k, x, z, s, edge) => { const [gap, clear] = gapOf[k]; if (!free(x, z, clear * s) || !inB(x, z) || put.some(([a, b, q]) => (a - x) ** 2 + (b - z) ** 2 < ((gap + q) * 0.5 * s) ** 2) || (!edge && ((x - lx) / (D.LAWN.rx - 0.5)) ** 2 + ((z - lz) / (D.LAWN.rz - 0.5)) ** 2 < 1)) return; put.push([x, z, gap]); bag[k].push([x, z, s]); if (k !== 'cone') space.box(x, z, 0.16 * s, 0.16 * s, 0, 0, 2.2, { see: true }); };
  for (let i = 0; i < 17; i++) { const a = -2.7 + i * 0.27; tryPut('pine', lx + Math.cos(a) * (D.LAWN.rx - 2.9), lz + Math.sin(a) * (D.LAWN.rz - 3), 0.95 + r() * 0.25, true); }
  for (let i = 0; i < (LOW ? 2600 : 5200); i++) { const x = -96 + r() * 192, z = -61 + r() * 122, e = r(); tryPut(e < 0.3 ? 'pink' : e < 0.48 ? 'white' : e < 0.7 ? 'broad' : e < 0.84 ? 'pine' : 'cone', x, z, 0.75 + r() * 0.42); }
  for (let i = 0; i < (LOW ? 2500 : 5200); i++) { const x = -96 + r() * 192, z = -61 + r() * 122; if (free(x, z, 0.75) && inB(x, z) && ((x - lx) / 14.5) ** 2 + ((z - lz) / 15.5) ** 2 > 1 && Math.sin(x * 0.21) + Math.sin(z * 0.27 + x * 0.05) > 0.1) (r() < 0.28 ? flower : bush).push([x, z, 0.8 + r() * 0.6]); }
  // 단지 밖 가로수와 공원 나무
  for (let x = -84; x < 108; x += 9) { if (x < -2 || x > 34) bag.broad.push([x, D.southZ(x) - 7.35, 0.85 + r() * 0.15]); bag.broad.push([x + 4, D.southZ(x + 4) + 8.85, 0.9 + r() * 0.2]); }
  for (let i = 0; i < 14; i++) { const z = -78 + i * 11; bag.broad.push([(z < 0 ? -108 - z * -0.17 : -94 + z * 0.167 - 14) + (z < 0 ? -7 : 7), z, 0.9 + r() * 0.2]); }
  for (let i = 0; i < 60; i++) { const x = -110 + r() * 220, z = -82 + r() * 9; if (Math.abs(z + 74) > 3 || x > 40) bag.broad.push([x, z - 1, 0.8 + r() * 0.4]); } for (let i = 0; i < 12; i++) { const z = -78 + i * 11; bag.broad.push([(z < -20 ? 103 : 103 - (z + 20) * 0.08) + (z < -30 ? 5.5 : 4), z, 0.75 + r() * 0.2]); }
  for (const k in bag) plant(root, k, bag[k], O); plant(root, 'bush', bush, O); plant(root, 'flower', flower, O);

  // ── 가로등·벤치 ──
  const lamps = [], benches = [];
  for (const [w, p] of D.PATHS) { let acc = 6, side = 1; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; for (let t = 0; t < len; t++) { if (++acc < 11) continue; for (const s of [side, -side]) { const o = w / 2 + 0.75, x = a[0] + ux * t - uz * o * s, z = a[1] + uz * t + ux * o * s; if (!free(x, z, 0.35) || lamps.some(([u, v]) => (u - x) ** 2 + (v - z) ** 2 < 64)) continue; lamps.push([x, z]); const bx = x + ux * 2.6, bz = z + uz * 2.6; if (benches.length < 46 && free(bx, bz, 0.6)) benches.push([bx, bz, Math.atan2(uz, ux) + (s > 0 ? Math.PI : 0)]); acc = 0; side = -s; break; } } } }
  for (let i = 0; i < 7; i++) { const a = 0.5 + i * 0.9; benches.push([lx + Math.cos(a) * (D.LAWN.rx - 1.6), lz + Math.sin(a) * (D.LAWN.rz - 1.6), a + Math.PI / 2]); }
  // 필로티 아래 유아놀이·휴게시설: 있다는 사실은 공고문에서 확인, 생김새와 자리는 추정
  for (const [d, l, px, py] of [['1703', 1, 700, 500], ['1704', 2, 330, 400]]) {
    const u = D.unitInfo(d, l), t = UNITS[u.type], [x, z] = D.toWorld(u.wing, ...D.unitToWing(u.place, (px - t.o[0]) * PX, (py - t.o[1]) * PX)), a = u.wing.r, at = (p, q) => { const [m, n] = rot(p, q, a); return [x + m, z + n]; };
    g.at(x, 0, z, -a, () => { g.box('rubber', -2.6, 0, -1.9, 2.6, 0.03, 1.9, '#b9cfc0'); g.cyl('rubber', -1.1, 0.03, 0.2, 1.25, 1.25, 0.008, '#e9dcbf', 28); g.rbox('rubber', 0.9, 0.03, -1.3, 2.1, 0.5, -0.4, 0.06, '#e8c77a'); g.rbox('rubber', 1.3, 0.03, -0.35, 2.1, 0.28, 0.25, 0.05, '#7fae8c'); });
    { const [p, q] = at(1.5, -0.6); space.box(p, q, 0.62, 0.78, a, 0, 0.5); } ride(g, space, ...at(-1.5, -0.4), '#e07f5f', 0.4 - a); ride(g, space, ...at(-0.7, 0.9), '#6fa3b8', 2.2 - a); benches.push([...at(0, 2.5), a + Math.PI], [...at(-2.4, 2.5), a + Math.PI]);
  }
  repeat(root, lampGeo(), O, lamps); repeat(root, benchGeo(), O, benches);
  for (const [x, z] of lamps) space.box(x, z, 0.12, 0.12, 0, 0, 3.8, { see: true }); for (const [x, z, a] of benches) space.box(x, z, 0.8, 0.24, a, 0, 0.46);
  // 밤에 바닥에 떨어지는 가로등 빛
  const spot = tex(canvas(128, 128, (x) => { const q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,150,.55)'); q.addColorStop(0.35, 'rgba(255,205,140,.24)'); q.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }), 1, 1, false);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), lamps.length), pm = new THREE.Matrix4(); lamps.forEach(([x, z], i) => pool.setMatrixAt(i, pm.makeTranslation(x, 0.03 + (i % 7) * 0.002, z))); pool.frustumCulled = pool.visible = false; root.add(pool);

  const parked = [[-60, -4.45], [-52, -4.45], [-34, -4.45], [58, -4.45], [68, -4.45], [-40, 4.65], [50, 4.65]].map(([x, o]) => [x, D.southZ(x) + o, Math.atan(D.southZ(x + 1) - D.southZ(x)) + (o > 0 ? Math.PI : 0)]); cars(root, O.car, parked); for (const [x, z, a] of parked) space.box(x, z, 2.1, 0.88, a, 0, 1.3);
  g.build(O, { group: root });
  return { root, map: siteMap(canv), night(on) { pool.visible = on; } };
}
function gym(g, space) { // 주민운동시설
  const c = D.V(556, 622); for (const [dx, dz, t] of [[-5.6, 1.4, 0], [-2.4, 3.4, 1], [4.6, -2.8, 0], [1.4, -4.4, 1]]) { const x = c[0] + dx, z = c[1] + dz; if (t) { for (const s of [-0.7, 0.7]) g.cyl('metal', x + s, 0, z, 0.045, 0.045, 2.2, '#7d8c85', 8); g.add('metal', new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), x, 2.18, z, '#d8d4cb', { rz: Math.PI / 2 }); } else { g.cyl('metal', x, 0, z, 0.06, 0.05, 1.5, '#7d8c85', 8); g.add('metal', new THREE.TorusGeometry(0.4, 0.03, 6, 20), x, 1.35, z + 0.08, '#c9a95f'); g.cyl('rubber', x, 0, z + 0.7, 0.32, 0.32, 0.12, '#7f9f86', 16); } space.box(x, z, t ? 0.75 : 0.2, 0.2, 0, 0, 2); }
}
function ride(g, space, x, z, c, a) { g.cyl('metal', x, 0, z, 0.1, 0.1, 0.34, '#8d9296', 10); g.at(x, 0, z, a, () => { g.rbox('rubber', -0.4, 0.34, -0.13, 0.4, 0.66, 0.13, 0.12, c, 3); g.ball('rubber', 0.42, 0.84, 0, 0.17, 0.17, 0.14, c); g.box('metal', 0.18, 0.86, -0.22, 0.23, 0.9, 0.22, '#f3f1ec'); }); space.box(x, z, 0.3, 0.3, 0, 0, 0.66); }
function playground(g, space) {
  const [cx, cz] = D.PLAY.c;
  const deck = (x, z, s, h, roof, side) => { for (const [a, b] of [[-s, -s], [s, -s], [-s, s], [s, s]]) g.cyl('metal', cx + x + a, 0, cz + z + b, 0.06, 0.06, h + 1.9, '#f3f1ec', 8); g.box('rubber', cx + x - s, h - 0.1, cz + z - s, cx + x + s, h, cz + z + s, '#e9e4d8'); g.add('rubber', new THREE.ConeGeometry(s * 1.75, 0.9, 4), cx + x, h + 2.3, cz + z, roof, { ry: Math.PI / 4 }); for (const [a, b, w, d] of [[0, -s, s, 0.03], [-s, 0, 0.03, s]]) g.box('rubber', cx + x + a - w, h, cz + z + b - d, cx + x + a + w, h + 0.75, cz + z + b + d, side); };
  deck(-1.2, -0.4, 0.85, 1.7, '#e6b84d', '#6fa3b8'); deck(1.5, 0.9, 0.8, 1.2, '#6fa3b8', '#e8c77a');
  const slide = (x, z, h, len, ry, col) => g.at(cx + x, 0, cz + z, ry, () => { const a = Math.atan2(h - 0.25, len), L = Math.hypot(h - 0.25, len); g.add('rubber', new THREE.BoxGeometry(L, 0.06, 0.6), len / 2, (h + 0.25) / 2, 0, col, { rz: -a }); for (const s of [-0.32, 0.32]) g.add('rubber', new THREE.BoxGeometry(L, 0.24, 0.05), len / 2, (h + 0.25) / 2 + 0.09, s, col, { rz: -a }); g.box('rubber', len, 0.2, -0.34, len + 0.6, 0.26, 0.34, col); g.box('metal', len + 0.2, 0, -0.05, len + 0.3, 0.2, 0.05, '#8d9296'); });
  slide(-2.05, -0.4, 1.7, 3.2, Math.PI, '#e07f5f'); slide(1.5, 1.7, 1.2, 2.4, -Math.PI / 2, '#7fae8c'); g.add('rubber', new THREE.BoxGeometry(1.5, 0.08, 0.7), cx + 0.2, 1.42, cz + 0.2, '#d8b98d', { rz: -0.35 });
  for (let i = 0; i < 6; i++) g.box('wood', cx + 2.3 + i * 0.24, 0, cz + 0.6, cx + 2.54 + i * 0.24, 1.2 - i * 0.2, cz + 1.2, '#cda877');
  space.box(cx - 1.2, cz - 0.4, 0.9, 0.9, 0, 0, 1.7); space.box(cx + 1.5, cz + 0.9, 0.85, 0.85, 0, 0, 1.2); space.box(cx - 3.8, cz - 0.4, 1.8, 0.35, 0, 0, 0.9); space.box(cx + 1.5, cz + 3.1, 0.35, 1.4, 0, 0, 0.7); for (let i = 0; i < 6; i++) space.box(cx + 2.42 + i * 0.24, cz + 0.9, 0.12, 0.3, 0, 0, 1.2 - i * 0.2);
  // 그네
  for (const x of [-2.2, 2.2]) { for (const s of [-1, 1]) g.add('metal', new THREE.CylinderGeometry(0.05, 0.05, 2.75, 8), cx + x, 1.32, cz - 6.2 + s * 0.45, '#e6b84d', { rx: s * -0.33 }); space.box(cx + x, cz - 6.2, 0.1, 0.8, 0, 0, 2.6); }
  g.add('metal', new THREE.CylinderGeometry(0.05, 0.05, 4.6, 8), cx, 2.62, cz - 6.2, '#e6b84d', { rz: Math.PI / 2 }); for (const x of [-1.1, 1.1]) { for (const s of [-0.22, 0.22]) g.box('metal', cx + x + s - 0.01, 0.5, cz - 6.21, cx + x + s + 0.01, 2.6, cz - 6.19, '#8d9296'); g.rbox('rubber', cx + x - 0.26, 0.45, cz - 6.33, cx + x + 0.26, 0.51, cz - 6.07, 0.02, '#4f6472'); }
  // 흔들 놀이, 유아놀이터
  ride(g, space, cx - 4.6, cz + 5, '#e07f5f', 0.5); ride(g, space, cx - 3.0, cz + 6.6, '#7fae8c', 1.6); ride(g, space, cx + 3.6, cz + 5.6, '#e6b84d', 2.6);
  const [tx, tz] = D.TODDLER.c; ride(g, space, tx - 2.6, tz - 1.6, '#7fae8c', 0.2); ride(g, space, tx - 2.2, tz + 1.6, '#e6b84d', 5.6);
  g.rbox('rubber', tx + 0.5, 0, tz + 0.4, tx + 2.1, 0.9, tz + 1.8, 0.08, '#6fa3b8'); g.add('rubber', new THREE.ConeGeometry(1.15, 0.8, 4), tx + 1.3, 2.4, tz + 1.1, '#e07f5f', { ry: Math.PI / 4 }); for (const [a, b] of [[0.6, 0.5], [2, 0.5], [0.6, 1.7], [2, 1.7]]) g.cyl('metal', tx + a, 0.9, tz + b, 0.04, 0.04, 1.15, '#f3f1ec', 8); g.add('rubber', new THREE.BoxGeometry(1.7, 0.06, 0.55), tx - 0.2, 0.46, tz + 1.1, '#e6b84d', { rz: 0.5 }); space.box(tx + 1.3, tz + 1.1, 0.8, 0.7, 0, 0, 0.9);
}
