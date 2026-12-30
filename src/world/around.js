// 단지 둘레 예정 용지: 예시 건물, 이름표, 다리, 먼 나무. 자리와 층수 근거는 data/around.js에 있다
import * as THREE from 'three';
import * as D from '../data/site.js';
import { LOTS, USE, RIVER, ROADS, demo, centre } from '../data/around.js';
import { Geo, materials, tex, canvas, rng, veil, U, LOW, FONT } from './kit.js';
import { AREA, footprints } from './ground.js';
import { plant } from './nature.js';
import { AT, TURN, left, toL } from '../data/station.js';
import { schoolOf } from '../data/school.js';
import { buildSchools } from './school.js';

const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const inArea = (x, z, m = 0) => x > AREA.x0 - m && x < AREA.x1 + m && z > AREA.z0 - m && z < AREA.z1 + m;
const river = (x) => { let i = 1; while (i < RIVER.length - 1 && x > RIVER[i][0]) i++; const a = RIVER[i - 1], b = RIVER[i], t = (x - a[0]) / (b[0] - a[0]); return a.map((v, k) => v + (b[k] - v) * t); };
const along = (p, gap, fn) => { let left = gap / 2; for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i], n = Math.hypot(c - a, d - b), ux = (c - a) / n, uz = (d - b) / n; for (; left < n; left += gap) fn(a + ux * left, b + uz * left, ux, uz); left -= n; } };

// 이름표: 화면에서 늘 같은 크기로 보인다
function sign(name, sub) {
  const k = 3, m = canvas(8, 8, () => {}).getContext('2d'), wide = (t, f) => { m.font = f; return m.measureText(t).width; }, F = [`800 ${13 * k}px ${FONT}`, `600 ${11 * k}px ${FONT}`], w = Math.ceil(Math.max(wide(name, F[0]), sub ? wide(sub, F[1]) : 0) + 22 * k), h = (sub ? 40 : 26) * k;
  const c = canvas(w, h, (g) => { g.fillStyle = 'rgba(255,255,255,.93)'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, h, 9 * k) : g.rect(0, 0, w, h); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#23282b'; g.font = F[0]; g.fillText(name, w / 2, (sub ? 14 : 13.5) * k); if (sub) { g.fillStyle = '#4d5659'; g.font = F[1]; g.fillText(sub, w / 2, 29 * k); } });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c, 1, 1, false), depthTest: false, transparent: true, toneMapped: false, fog: false, sizeAttenuation: false })); s.renderOrder = 18; s.visible = false; return Object.assign(s, { px: [w / k, h / k] });
}

export function buildAround() {
  const { O } = materials(), root = new THREE.Group(), kinds = [new Geo(), new Geo()], fix = new Geo(), signs = [], add = (name, sub, x, z, l, boxes = []) => { const s = sign(name, sub); Object.assign(s, { name, c: [x, z, 0], l, tops: boxes.flatMap(([X, Z, W, , t, y]) => [0, 1, -1].map((i) => [X + i * W * 0.3 * Math.cos(t), Z + i * W * 0.3 * Math.sin(t), y, i ? 12 : 0])) }); root.add(s); signs.push(s); }; // c: 용지 한가운데, tops: 예시 건물 꼭대기(가운데가 화면 끝에 걸리면 좌우로 비켜 붙인다. 12: 가운데를 먼저 보게 하는 값)
  const blocks = footprints().map((b) => ({ y: D.floorY(b.d, D.DONGS[b.d].cores[0].top) + 3, polys: b.units })); // 이름표를 가리는 것: 우리 단지 동, 다른 용지의 예시 건물
  for (const l of LOTS) {
    const u = USE[l.use], boxes = demo(l), g = kinds[l.note ? 0 : 1], own = schoolOf(l); // 2029년에 여는 학교와 완공 시기를 모르는 나머지를 나눠 담는다(연도별로 보기)
    if (!own && !l.street) for (const [x, z, w, d, t, y] of boxes) g.at(x, 0, z, -t, () => { g.box('mass', -w / 2, 0, -d / 2, w / 2, y, d / 2, u.mass, 'du'); g.box('massTop', -w / 2, y - 0.02, -d / 2, w / 2, y, d / 2, u.mass, 'dnsew'); });
    if (l.use !== 'house') for (const [x, z, w, d, t, y] of boxes) blocks.push({ y, l, polys: [[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const e = (i * w) / 2, f = (j * d) / 2; return [x + e * Math.cos(t) - f * Math.sin(t), z + e * Math.sin(t) + f * Math.cos(t)]; })] });
    if (own) add(own.name, own.open, ...centre(l.p), l, boxes); else if (l.name) add(`${l.name}${l.use === 'green' ? '' : ' 용지'}(예정)`, l.use === 'green' ? '' : u.floors ? u.cap.replace(/\(.*/, '') : '높이 미확인', ...centre(l.p), l, l.use === 'house' ? [] : boxes);
  }
  for (const x of [-250, 30, 330]) { const [, , a, b] = river(x); add('사능천·수변공원', '', x, (a + b) / 2); }
  add('경춘선', '', 40, 320); add('왕숙역(예정)', '자리는 추정', ...AT, null, [[...AT, 60, 0, TURN, 36]]);
  // 예시 건물: 비쳐 보이는 상자끼리 겹쳐 지저분해지지 않게 깊이를 먼저 그린다
  const demoG = new THREE.Group(), first = veil(new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }), U.cut); first.noCast = true;
  const part = kinds.map((g) => { const q = new THREE.Group(); g.build({ mass: first, massTop: first }, { cast: false, receive: false, group: q }); const n = q.children.length; g.build(O, { cast: false, receive: false, group: q }); q.children.forEach((o, i) => (o.renderOrder = i < n ? 1 : 2)); demoG.add(q); return q; }), up = (l) => (l ? demoG.visible && part[l.note ? 0 : 1].visible : risen); let risen = true; root.add(demoG); const schools = buildSchools(); part[0].add(schools.root);
  // 사능천을 건너는 25m 도로 다리와 보도교
  { const [, p] = ROADS[0], half = (i) => [0, 1].map((k) => (p[i][k] + p[i + 1][k]) / 2), a = half(4), b = half(5), len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]); fix.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, -t, () => { const x = len / 2; fix.box('wall', -x, 0.06, -12.5, x, 0.5, 12.5, '#cdc9c1', 'd'); fix.box('wall', -x, 0.5, -9.5, x, 0.53, 9.5, '#63666a', 'dnsew'); for (const s of [-12.4, 12.1]) fix.box('metal', -x, 0.5, s, x, 1.5, s + 0.3, '#e4e1da'); }); }
  fix.at(116, 0, -96, -Math.atan2(-92, 7), () => { fix.box('wall', -46, 0.06, -2, 46, 0.7, 2, '#d9d4ca', 'd'); for (const s of [-2, 1.85]) fix.box('metal', -46, 0.7, s, 46, 1.8, s + 0.15, '#eceae4'); });
  fix.build(O, { cast: false, group: root });
  // 먼 나무: 하천 둘레, 공원, 큰길
  const far = [], r = rng(17), road = (x, z, m) => { let near = false; along(ROADS[0][1], 6, (a, b) => { if (Math.hypot(a - x, b - z) < m) near = true; }); return near; }, yard = (x, z) => { const [u, v] = toL(x, z); return left(x, z)[0] < 17 || (u > -95 && u < 108 && v > -78 && v < 22); }, put = (x, z, s) => { if (!inArea(x, z, 2) && Math.hypot(x, z) < 590 && !yard(x, z)) far.push([x, z, s]); }; // yard: 왕숙역까지 걷는 길과 역 둘레. 거기 나무는 station.js가 심는다
  for (let i = 0; i < (LOW ? 190 : 380); i++) { const x = -560 + r() * 1070, q = river(x), up = r() < 0.5, z = up ? q[1] + 5 + r() * Math.max(1, q[2] - q[1] - 12) : q[3] + 6 + r() * Math.max(1, q[4] - q[3] - 11); if (!road(x, z, 17) && Math.hypot(x - 116, 0) > 5) put(x, z, 0.8 + r() * 0.6); }
  for (const l of LOTS) if (l.use === 'green') { const xs = l.p.map((q) => q[0]), zs = l.p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), n = ((x1 - x0) * (z1 - z0)) / (LOW ? 900 : 420); for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (inPoly(x, z, l.p) && Math.abs(z - 335) > 22) put(x, z, 0.7 + r() * 0.5); } }
  for (const [w, p] of ROADS) along(p, LOW ? 26 : 15, (x, z, ux, uz) => { const q = river(x); if (z > q[1] && z < q[4]) return; for (const s of [-1, 1]) put(x - uz * s * (w / 2 - 1.2), z + ux * s * (w / 2 - 1.2), 0.72 + r() * 0.2); });
  plant(root, 'far', far);

  const v = new THREE.Vector3();
  const cross = (a, b, p, hit) => p.some(([X, Z], i) => { const [x, z] = p[i ? i - 1 : p.length - 1], ex = X - x, ez = Z - z, dx = b.x - a.x, dz = b.z - a.z, q = dx * ez - dz * ex; if (Math.abs(q) < 1e-6) return false; const u = ((x - a.x) * ez - (z - a.z) * ex) / q, w = ((x - a.x) * dz - (z - a.z) * dx) / q; return u < 1 && w >= 0 && w <= 1 && hit(u); }); // 선분 ab가 외곽선 p를 지나는 곳마다 hit(ab 위의 비율)을 묻는다
  return {
    root, rest: 1, night: schools.night, show: (on) => { demoG.visible = on; }, stage(school, rest, station) { [school, rest].forEach((v, i) => { part[i].position.y = (v - 1) * [26, 96][i]; part[i].visible = v > 0.01; }); risen = station > 0.9; this.rest = rest; }, // stage: 학교와 나머지, 역이 땅에서 올라온 정도 0~1
    // 이름표 자리 잡기: 가까운 건물부터, 용지마다 지금 보이는 가장 가까운 건물 위에 하나씩 띄운다. 꼭대기가 화면 밖이거나 미니맵에 가리면 보이는 데까지 내린다.
    // 다른 건물이나 창틀에 가렸거나, 더 가까운 다른 건물 위에 걸쳐 그 건물 이름처럼 보이거나, 다른 이름표와 겹치면 숨긴다. win: 창밖을 볼 때 선 자리(unit.js의 view)
    names(cam, w, h, on, pad, tags, win) {
      if (!on) { if (this.on) for (const s of signs) s.visible = false; this.on = false; return; }
      if (!this.on || win !== this.win) for (const s of signs) s.last = null; this.on = true; this.win = win; const E = cam.position, eye = win ? win.out : E, k = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h, kept = [...pad.boxes], dist = (q) => Math.hypot(q[0] - E.x, q[1] - E.z); cam.updateMatrixWorld();
      for (const t of tags) { v.copy(t.position).project(cam); const q = 1 / (k * t.position.distanceTo(E)); if (v.z < 1) kept.push([((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h, t.scale.x * q, t.scale.y * q]); }
      const P = cam.projectionMatrix.elements, V = cam.matrixWorldInverse.elements, over = (q, x, y, a, b) => Math.abs(q[0] - x) < (q[2] + a) / 2 + 6 && Math.abs(q[1] - y) < (q[3] + b) / 2 + 5, fits = (s, [px, pz, top], roof = pad.top || 0) => {
        const [a, b] = s.px; v.set(px, 0, pz).applyMatrix4(cam.matrixWorldInverse); const vy = v.y, vz = v.z, lift = (py) => { const n = P[9] + 1 - (2 * py) / h, den = P[5] * V[5] + n * V[6]; return den > 0 ? -(P[5] * vy + n * vz) / den : 1e4; }; // 이 자리에서 화면 높이 py에 보이는 실제 높이
        const Y = Math.min(top + 9, lift(roof + b / 2 + 2)); if (Y < Math.max(6, top * 0.15)) return null; // 화면 위쪽 끝에 걸리는 높이까지만
        v.copy(s.position.set(px, Y, pz)).project(cam); const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h, lid = v.z < 1 && pad.boxes.find((q) => over(q, x, y, a, b)); if (lid) { const low = lid[1] + lid[3] / 2 + 5; return low > roof && low < h / 2 ? fits(s, [px, pz, top], low) : null; }
        if (v.z >= 1 || x < a / 2 + 4 || x > w - (pad.r || 0) - a / 2 - 4 || y < (pad.top || 0) + b / 2 || y > h - (pad.b || 0) - b / 2 || kept.some((q) => over(q, x, y, a, b))) return null;
        if (win) { const q = Math.atan2(px - E.x, E.z - pz) - win.yaw, e = Math.atan2(Math.sin(q), Math.cos(q)); if (e - (a * k) / 2 < win.lim[0] || e + (a * k) / 2 > win.lim[1]) return null; }
        const D = Math.hypot(px - eye.x, pz - eye.z), H = Math.min(top || 2, lift(y + b / 2 + 4)), mid = (a * k * -(vz + V[6] * Y)) / 5, seen = (i) => { const nx = ((pz - eye.z) / D) * i, nz = ((eye.x - px) / D) * i, m = Math.max(top ? 7 : 0.28, mid), a = { x: eye.x + nx * 0.28, z: eye.z + nz * 0.28 }, q = { x: px + nx * m, z: pz + nz * m }; return !blocks.some((t) => (!t.l || (up(t.l) && t.l !== s.l)) && t.polys.some((p) => cross(a, q, p, (u) => u > 0.1 / D && eye.y + (H - eye.y) * u < t.y))); };
        if (![0, -1, 1].every(seen)) return null; // 이름표 바로 아래(H)에 제 건물이 보여야 한다. 틈새로 조금만 보이는 건물은 뺀다. mid: 이름표 가운데 부분의 폭, 0.28: 외벽이 외곽선보다 나온 만큼의 여유
        return [x, y, a, b];
      };
      const all = []; for (const s of signs) { s.visible = false; if (s.name === pad.hide || (pad.year && (s.l?.use === 'house' || (w < 500 && schoolOf(s.l || {}))))) continue; const T = up(s.l) && s.tops.length ? s.tops : [s.c], L = T.map((q) => dist(q) + (q[3] || 0)), near = Math.min(...L); T.forEach((q, i) => all.push([(q === s.last ? near : L[i] + 0.01) - (pad.year && schoolOf(s.l || {}) ? 1e4 : 0), s, q])); } // 쓰던 건물을 먼저 봐서 이름표가 이리저리 뛰지 않게. 연도별로 볼 때는 학교 이름표를 먼저 놓고 학교를 가리는 단독주택 이름표는 뺀다. 좁은 화면에서는 학교 이름표도 건물을 덮어서 뺀다
      for (const [, s, q] of all.sort((a, b) => a[0] - b[0])) { const r = !s.visible && fits(s, q); if (r) { s.visible = true; s.last = q; kept.push(r); s.scale.set(s.px[0] * k, s.px[1] * k, 1); } }
    },
  };
}
