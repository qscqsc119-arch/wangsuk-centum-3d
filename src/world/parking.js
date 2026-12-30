// 지하주차장 1·2층 3D. 대수는 공고문 값, 칸·기둥·벽 위치는 추정 (data/parking.js)
import * as THREE from 'three';
import * as D from '../data/site.js';
import * as P from '../data/parking.js';
import { Geo, indoor, std, basic, plain, label, planSet, canvas, tex, rng, LOW } from './kit.js';
import { face } from './towers.js';
import { buildShells, coreOf } from './core.js';
import { carGeo, CAR_COLORS } from './nature.js';

export const parkLight = planSet();
const { INNER: N } = P, R = D.RAMP;

function outline(lv) { // 벽 선분을 이어 한 바퀴 도는 다각형으로
  const S = P.walls(lv).map(([a, b, c, d]) => [[a, b], [c, d]]), eq = (p, q) => Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01, first = S.shift(), o = [first[0]]; let cur = first[1];
  while (S.length) { const i = S.findIndex(([p, q]) => eq(p, cur) || eq(q, cur)); if (i < 0) break; o.push(cur); const [p, q] = S.splice(i, 1)[0]; cur = eq(p, cur) ? q : p; }
  if (S.length || !eq(cur, o[0])) console.warn('주차장 외벽이 닫히지 않음', lv, S.length); return o;
}
const flat = (g, k, poly, holes, y, up, col) => { const f = (p) => p.map(([x, z]) => new THREE.Vector2(x, up ? -z : z)), s = new THREE.Shape(f(poly)); for (const h of holes) s.holes.push(new THREE.Path(f(h))); g.add(k, new THREE.ShapeGeometry(s), 0, y, 0, col, { rx: up ? -Math.PI / 2 : Math.PI / 2 }); };
// 위·아래가 비스듬한 판 (x0 쪽 높이 a0~a1, x1 쪽 높이 b0~b1)
function wedge(g, k, x0, x1, z0, z1, a0, a1, b0, b1, col) {
  const L = Math.hypot(x1 - x0, b1 - a1), nx = -(b1 - a1) / L, ny = (x1 - x0) / L; g.quad(k, [x0, a1, z1], [x1, b1, z1], [x1, b1, z0], [x0, a1, z0], [nx, ny, 0], col, [x0, -z1, x1, -z1, x1, -z0, x0, -z0]); g.quad(k, [x0, a0, z0], [x1, b0, z0], [x1, b0, z1], [x0, a0, z1], [-nx, -ny, 0], col, [x0, z0, x1, z0, x1, z1, x0, z1]);
  g.quad(k, [x0, a0, z1], [x1, b0, z1], [x1, b1, z1], [x0, a1, z1], [0, 0, 1], col, [x0, a0, x1, b0, x1, b1, x0, a1]); g.quad(k, [x1, b0, z0], [x0, a0, z0], [x0, a1, z0], [x1, b1, z0], [0, 0, -1], col, [-x1, b0, -x0, a0, -x0, a1, -x1, b1]);
}
function mats() {
  const m = (o) => indoor(std(o), false, parkLight), line = (k, o) => m({ roughness: 0.5, envMapIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 4, ...o });
  return { epoxy: m({ map: plain('#ffffff', 0.05, 6), roughness: 0.34, envMapIntensity: 0.25 }), lane: line(1), line: line(2), stone: m({ map: plain('#ffffff', 0.05, 3) }), paint: m({ map: plain('#ffffff', 0.05, 3) }), concrete: m({ map: plain('#ffffff', 0.1, 5), roughness: 0.95 }), wall: m({}), metal: m({ roughness: 0.4, metalness: 0.4, envMapIntensity: 0.4 }), car: m({ roughness: 0.3, metalness: 0.2, envMapIntensity: 0.5 }), shop: m({ roughness: 0.12, envMapIntensity: 0.15, emissive: '#fff0d6', emissiveIntensity: 0.16 }), lampOn: basic({}) };
}
export function buildParking(space) {
  const M = mats(), root = new THREE.Group(), lv = {}, shells = {}, r = rng(41), ramp = (x0, x1, h) => [[x0, -h], [x1, -h], [x1, h], [x0, h]].map(([u, v]) => [R.x + u * Math.cos(R.r) - v * Math.sin(R.r), R.z + u * Math.sin(R.r) + v * Math.cos(R.r)]), inner = [[N.x0, N.z - N.w / 2], [N.x1, N.z - N.w / 2], [N.x1, N.z + N.w / 2], [N.x0, N.z + N.w / 2]];
  { // 밝기 지도: 통로 가운데가 밝고 주차 칸 안쪽이 조금 어둡다 (통로 간격으로 반복)
    const n = 64, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const v = 0.66 + 0.2 * Math.cos((i / n) * Math.PI * 2); d.set([v * 255 * 0.9, 0, v * 255, 0], i * 4); } const t = new THREE.DataTexture(d, 1, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    parkLight.plan.value = t; parkLight.planM.value.set(0, 0, 0.5, 0, 1 / 16.5, -P.AISLES[0] / 16.5 + 0.5 / n, 0, 0, 1); parkLight.fh.value = 3.1; parkLight.tx.value = 1 / n;
  }
  const icon = (draw, w, h) => { const mt = new THREE.MeshBasicMaterial({ map: tex(canvas(256, Math.round((256 * h) / w), draw), 1, 1, false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, color: '#dcdcda' }); return [new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), mt]; };
  const wheel = icon((g) => { g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 17; g.lineCap = 'round'; g.beginPath(); g.arc(118, 38, 19, 0, 7); g.fill(); g.beginPath(); g.moveTo(120, 76); g.lineTo(126, 142); g.lineTo(176, 142); g.lineTo(202, 206); g.moveTo(122, 104); g.lineTo(166, 104); g.stroke(); g.beginPath(); g.arc(120, 172, 56, -2.5, 1.0, true); g.stroke(); }, 1.25, 1.25), ev = icon((g, w, h) => { g.fillStyle = '#fff'; g.font = `800 92px ${'"Pretendard Variable", sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('전기차', w / 2, h / 2); }, 1.9, 0.8);
  for (const f of [-1, -2]) {
    const { y, top } = P.LEVELS[f], g = new Geo(), grp = new THREE.Group(), L = P.layout(f), poly = outline(f), b1 = f === -1, base = b1 ? '#8fb3a4' : '#9fb0bf';
    flat(g, 'epoxy', poly, b1 ? [inner] : [], y, true, '#dfe1de'); flat(g, 'concrete', poly, b1 ? [ramp(-0.25, R.hole + 0.25, R.w / 2 + 0.3)] : [inner], top, false, '#efefec');
    for (const [x0, z0, x1, z1] of P.RECTS[f]) space.floor((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y, y, b1 ? [{ x: (N.x0 + N.x1) / 2, z: N.z, hx: (N.x1 - N.x0) / 2, hz: N.w / 2, c: 1, s: 0 }] : undefined);
    // 통로 색 띠
    const plate = (k, x0, z0, x1, z1, col, d = 0.002) => g.quad(k, [x0, y + d, z1], [x1, y + d, z1], [x1, y + d, z0], [x0, y + d, z0], [0, 1, 0], col);
    P.AISLES.forEach((a, i) => { const [x0, x1] = P.EXT[f][i], xs = P.CROSS.filter((c) => c - 3.2 >= x0 - 0.7 && c + 3.2 <= x1 + 0.7); plate('lane', x0, a - 3.15, x1, a + 3.15, '#c4ccc8'); for (const c of xs) for (const [p, q] of [[a - P.HALF, a - 3.15], [a + 3.15, a + P.HALF]]) if (!(b1 && Math.abs(c - 6) < 1 && i > 6)) plate('lane', Math.max(x0, c - 3.15), p, Math.min(x1, c + 3.15), q, '#c4ccc8'); });
    // 벽: 아래쪽에 옅은 색 띠
    for (const [x0, z0, x1, z1, s] of P.walls(f)) { const h = z0 === z1, at = h ? z0 : x0, a = h ? x0 : z0, b = h ? x1 : z1; face(g, 'paint', s, at, a, b, y, y + 0.95, base); face(g, 'paint', s, at, a, b, y + 0.95, y + 1.05, '#ffffff'); face(g, 'paint', s, at, a, b, y + 1.05, top, '#f1f1ee'); space.wall([x0, z0], [x1, z1], 0.3, y - 0.2, top); }
    for (const [x, z] of L.cols) { g.box('paint', x - 0.3, y, z - 0.35, x + 0.3, y + 1.2, z + 0.35, base, 'ud'); g.box('paint', x - 0.3, y + 1.2, z - 0.35, x + 0.3, top, z + 0.35, '#f4f4f1', 'ud'); space.box(x, z, 0.3, 0.35, 0, y, top); }
    // 칸 선, 멈춤턱, 바닥 그림
    const dis = [], evs = []; for (const s of L.stalls) {
      const col = s.kind === 'ev' ? '#5d9b80' : s.kind === 'disabled' ? '#4f7fb5' : '#ffffff', z0 = s.z - 2.55, z1 = s.z + 2.55, back = s.z + s.s * 2.0; if (s.kind) plate('lane', s.x - 1.2, z0, s.x + 1.2, z1, s.kind === 'ev' ? '#a9cdbb' : '#a7c1dc', 0.003);
      for (const e of [-1.25, 1.25]) plate('line', s.x + e - 0.05, z0, s.x + e + 0.05, z1, col, 0.005); for (const e of [-0.62, 0.62]) g.box('wall', s.x + e - 0.3, y, back - 0.08, s.x + e + 0.3, y + 0.1, back + 0.08, '#8b9093', 'd');
      if (s.kind === 'ev') { const w = s.z + s.s * 2.43; g.box('wall', s.x + 0.72, y, w - 0.09, s.x + 1.0, y + 1.35, w + 0.09, '#f5f5f2', 'd'); g.box('lampOn', s.x + 0.76, y + 1.06, w - s.s * 0.095 - 0.004, s.x + 0.96, y + 1.22, w - s.s * 0.095 + 0.004, '#8fd0ae'); evs.push(s); } if (s.kind === 'disabled') dis.push(s);
    }
    for (const [list, [geo, mt]] of [[dis, wheel], [evs, ev]]) if (list.length) { const o = new THREE.InstancedMesh(geo, mt, list.length), m = new THREE.Matrix4(); list.forEach((s, i) => o.setMatrixAt(i, m.makeRotationY(s.s > 0 ? 0 : Math.PI).setPosition(s.x, y + 0.008, s.z - s.s * 0.9))); o.frustumCulled = false; grp.add(o); }
    // 보와 등
    const clear = (x0, z0, x1, z1) => { const q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; return !(b1 && P.overlap(q, ramp(-0.6, R.len, R.w / 2 + 0.7))) && !(!b1 && P.overlap(q, inner)); };
    P.AISLES.forEach((a, i) => { const [x0, x1] = P.EXT[f][i]; for (const s of [-1, 1]) for (let x = x0; x < x1; x += 2.7) { const e = Math.min(x1, x + 2.7), z = a + s * 4.25; if (clear(x, z - 0.25, e, z + 0.25)) g.box('concrete', x, top - 0.34, z - 0.22, e, top, z + 0.22, '#e9e9e6', 'uew'); } for (let x = x0 + 2.5; x < x1 - 1; x += 5.4) for (const s of [-1, 1]) if (clear(x, a + s * 1.7 - 0.3, x + 1.5, a + s * 1.7 + 0.3)) { g.box('metal', x - 0.02, top - 0.42, a + s * 1.7 - 0.07, x + 1.52, top - 0.36, a + s * 1.7 + 0.07, '#d9dbda'); g.box('lampOn', x, top - 0.44, a + s * 1.7 - 0.055, x + 1.5, top - 0.42, a + s * 1.7 + 0.055, '#fffdf6'); } });
    // 주차된 차 (연출)
    const parked = L.stalls.filter((s) => r() < (s.kind === 'disabled' ? 0.3 : s.kind === 'ev' ? 0.5 : LOW ? 0.4 : 0.56)), o = new THREE.InstancedMesh(carGeo('sedan', true), M.car, parked.length), m = new THREE.Matrix4(), c = new THREE.Color(); parked.forEach((s, i) => { o.setMatrixAt(i, m.makeRotationY((r() < 0.72 ? s.s : -s.s) * (Math.PI / 2)).setPosition(s.x + (r() - 0.5) * 0.16, y, s.z - s.s * 0.12)); o.setColorAt(i, c.set(CAR_COLORS[Math.floor(r() * CAR_COLORS.length)])); space.box(s.x, s.z - s.s * 0.12, 0.88, 2.12, 0, y, y + 1.4); }); o.receiveShadow = true; o.frustumCulled = false; grp.add(o);
    // 엘리베이터 홀 바깥벽
    shells[f] = buildShells(space, f, M); grp.add(shells[f].root);
    if (b1) for (const d of D.DONG_IDS) { // 무인택배: 동마다 한 곳, 지하 1층 출입구 옆 [위치·크기 추정]
      const k = coreOf(d, 1), w = D.DONGS[d].wings[k.w], [x, z] = D.toWorld(w, k.u, 0), x0 = k.near ? -0.2 : -2.5, x1 = k.near ? 2.15 : k.alt ? -0.95 : -0.15, zb = k.near ? -13.95 : -14.1, zf = zb - 0.62; g.at(x, y, z, -w.r, () => { g.box('metal', x0, 0.08, zf, x1, 2.05, zb - 0.02, '#e9e7e1'); g.box('metal', x0, 0, zf + 0.05, x1, 0.08, zb - 0.02, '#6d7275'); const n = k.alt ? 3 : 5, q = (x1 - x0) / n; for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) if (!(i === 2 && j > 1 && j < 4)) g.box('metal', x0 + i * q + 0.02, 0.12 + j * 0.385, zf - 0.012, x0 + (i + 1) * q - 0.02, 0.48 + j * 0.385, zf, ['#f6f4ef', '#dfe7e2'][(i + j) % 2]); g.box('lampOn', x0 + 2 * q + 0.08, 1.05, zf - 0.012, x0 + 3 * q - 0.08, 1.45, zf, '#cfe3da'); }); space.local(w, k.u + x0, zf, k.u + x1, zb, y, y + 2.05);
      const t = label('무인택배', 0.95, 0.2, { bg: '#2f6f5e', fg: '#ffffff', size: 0.62, radius: 0.2 }), [tx, tz] = D.toWorld(w, k.u + (x0 + x1) / 2, zf - 0.02); t.position.set(tx, y + 2.22, tz); t.rotation.y = -w.r + Math.PI; grp.add(t);
    }
    g.build(M, { group: grp, cast: false }); root.add(grp); lv[f] = { grp, L };
  }
  // ── 램프 두 곳: 지상 → 지하 1층(뒷부분), 지하 1층 → 2층 ──
  const g = new Geo(), sl = (u) => (D.B1 * u) / R.len, H = R.hole, w = R.w / 2;
  g.at(R.x, 0, R.z, -R.r, () => {
    g.quad('epoxy', [H, sl(H), w], [R.len, D.B1, w], [R.len, D.B1, -w], [H, sl(H), -w], [0.156, 0.988, 0], '#b9bdbb', [H, -w, R.len, -w, R.len, w, H, w]);
    for (const s of [-1, 1]) { const a = s > 0 ? w : -w - 0.3, b = s > 0 ? w + 0.3 : -w; wedge(g, 'paint', H + 0.2, R.len, a, b, D.B1, sl(H) + 0.9, D.B1, D.B1 + 0.9, '#f1f1ee'); const p = s * (w + 0.32); g.box('paint', -0.45, D.B1, Math.min(p, s * (w + 0.3)), H + 0.24, -1.7, Math.max(p, s * (w + 0.3)), '#f1f1ee'); } g.box('paint', -0.47, D.B1, -w - 0.32, -0.45, -1.7, w + 0.32, '#f1f1ee'); g.box('paint', H + 0.3, -1.85, -w - 0.3, H + 0.34, -1.7, w + 0.3, '#f1f1ee');
  });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const u = H + 0.2 + i * 1.95, [x, z] = D.toWorld({ x: R.x, z: R.z, r: R.r }, u + 0.97, s * (w + 0.15)); space.box(x, z, 0.98, 0.15, R.r, D.B1 - 0.3, sl(u) + 0.9); }
  { const [x, z] = D.toWorld({ x: R.x, z: R.z, r: R.r }, -0.4, 0); space.box(x, z, 0.1, w + 0.3, R.r, D.B1 - 0.2, -1.75); const t = label('지상 출구', 2.4, 0.42, { bg: '#2f6f5e', fg: '#ffffff', size: 0.6, radius: 0.16 }), [tx, tz] = D.toWorld({ x: R.x, z: R.z, r: R.r }, H + 0.36, 0); t.position.set(tx, -1.98, tz); t.rotation.y = -R.r + Math.PI / 2; root.add(t); }
  const z0 = N.z - N.w / 2, z1 = N.z + N.w / 2, d = Math.hypot(N.x1 - N.x0, D.B1 - D.B2); g.quad('epoxy', [N.x0, D.B2, z1], [N.x1, D.B1, z1], [N.x1, D.B1, z0], [N.x0, D.B2, z0], [-(D.B1 - D.B2) / d, (N.x1 - N.x0) / d, 0], '#b9bdbb', [N.x0, -z1, N.x1, -z1, N.x1, -z0, N.x0, -z0]);
  for (let i = 1; i < 26; i++) { const x = N.x0 + (i * (N.x1 - N.x0)) / 26, h = D.B2 + ((x - N.x0) * (D.B1 - D.B2)) / (N.x1 - N.x0); g.box('wall', x, h + 0.006, z0 + 0.3, x + 0.07, h + 0.022, z1 - 0.3, '#9a9f9d', 'd'); }
  for (const [a, b] of [[z0 - 0.2, z0], [z1, z1 + 0.2]]) { g.box('paint', N.x0, D.B2, a, N.x1, D.B1 + 0.95, b, '#f1f1ee'); space.box((N.x0 + N.x1) / 2, (a + b) / 2, (N.x1 - N.x0) / 2, 0.1, 0, D.B2 - 0.2, D.B1 + 0.95); }
  g.box('paint', N.x0 - 0.2, D.B1 - 0.4, z0 - 0.2, N.x0, D.B1 + 0.95, z1 + 0.2, '#f1f1ee'); space.box(N.x0 - 0.1, N.z, 0.1, N.w / 2 + 0.2, 0, D.B1 - 0.4, D.B1 + 0.95); g.box('paint', N.x1 - 0.1, D.B2, z0 - 0.2, N.x1 + 0.1, D.B1 - 0.02, z1 + 0.2, '#f1f1ee'); space.box(N.x1, N.z, 0.1, N.w / 2 + 0.2, 0, D.B2 - 0.2, D.B1 - 0.3);
  space.floor((N.x0 + N.x1) / 2, N.z, (N.x1 - N.x0) / 2, N.w / 2, 0, D.B2, D.B1); for (const [s, x, yy, ry] of [['지하 2층', N.x1 + 0.02, D.B1 + 0.02, Math.PI / 2], ['지하 1층', N.x0 - 0.02, D.B1 - 0.18, -Math.PI / 2]]) { const t = label(s, 1.8, 0.34, { bg: '#2f6f5e', fg: '#ffffff', size: 0.62, radius: 0.16 }); t.position.set(x, s === '지하 2층' ? -1.95 : yy - 0.45, N.z); t.rotation.y = ry; root.add(t); }
  const rampGrp = g.build(M, { cast: false }); root.add(rampGrp); root.visible = false;
  return {
    root, shells, light: parkLight,
    // 있는 층만 그린다. 층 사이 램프 근처에서는 두 층을 다 그린다
    show(p, on) { root.visible = on; if (!on) return; const near = p.x > N.x0 - 14 && p.x < N.x1 + 16 && Math.abs(p.z - N.z) < 16, mid = (D.B1 + D.B2) / 2; lv[-1].grp.visible = p.y > mid || near; lv[-2].grp.visible = p.y <= mid || near; parkLight.fy.value = p.y > mid ? D.B1 : D.B2; },
  };
}
