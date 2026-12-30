// 엘리베이터 홀(1층 로비·지하·각 층 복도)과 움직이는 엘리베이터. 한 번에 한 층만 만든다.
// 홀·승강로 위치는 세대안내의 작은 동 배치 그림에서 비례로 읽은 값 [추정]
import { Space } from './physics.js';
import * as THREE from 'three';
import facts from '../data/facts.json' with { type: 'json' };
import * as D from '../data/site.js';
import { UNITS, K } from '../data/units.js';
import { Geo, materials, label, canvas, dispose, FONT } from './kit.js';
import { face, wingRect, shaftRects, shaftHit, C } from './towers.js'; import { roomBox } from './room.js';
import { get, set, toast } from '../store.js';
import { sound } from '../sound.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
export const isFirst = (dong, c) => c.id === 2 && D.DONGS[dong].first[c.lines[0]] === 'unit';
export const coreY = (dong, c, f) => D.floorY(dong, f, f === 1 ? isFirst(dong, c) : undefined);
export const coreOf = (dong, id) => D.DONGS[dong].cores.find((c) => c.id === id);
export const floorsOf = (c) => [-2, -1, ...Array.from({ length: c.top }, (_, i) => i + 1)];
export const linesName = (c) => `${[...c.lines].join('·')}호 라인`;
const hallH = (dong, c, f) => (f === 1 ? Math.min(facts.dongs[dong].base2 - 0.42 - (isFirst(dong, c) ? 0.3 : 0), 2.9) : f === -1 ? 2.75 : 2.4);
const IDX = (f) => (f < 0 ? f : f - 1), UNI = (i) => (i < 0 ? i : i + 1), short = (f) => (f < 0 ? `B${-f}` : String(f));

// ── 홀 모양: x는 코어 기준 오른쪽, z는 앞(남)쪽. 계단 옆 2.73은 2호 외벽(2.75)보다 안쪽이라야 마감이 가려지지 않는다 ──
export function hallPoly(c) {
  if (c.id === 2) { const p = [[-0.75, -12.3], [1.25, -12.3], [1.25, -8.7], [2.3, -8.7], [2.3, -6.53], [-2.3, -6.53], [-2.3, -8.7], [-0.75, -8.7]]; return c.flip ? p.map(([x, z]) => [-x, z]).reverse() : p; }
  if (c.near) return [[2.55, -16.95], [5.45, -16.95], [5.45, -15.1], [4.42, -15.1], [4.42, -7.28], [2.73, -7.28], [2.73, -6.75], [1.5, -6.75], [1.5, -8.7], [2.55, -8.7]];
  const p = c.alt ? [[0.25, -16], [2.24, -16], [2.24, -14.66], [2.47, -14.66], [2.47, -12.28], [2.85, -12.28]] : [[0.25, -16.95], [2.85, -16.95]];
  p.push([2.85, -9.3], [4.42, -9.3], [4.42, -7.28], [2.73, -7.28], [2.73, -6.75], [0.25, -6.75], [0.25, -6.53], [-2.4, -6.53], [-2.4, -8.7], [0.25, -8.7]); return p;
}
// 다각형을 t만큼 바깥(+)·안(-)으로 옮긴다
const grow = (P, t) => { const n = P.length, out = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }); return P.map((p, i) => { const a = out[(i + n - 1) % n], b = out[i]; return [p[0] + (a[0] + b[0]) * t, p[1] + (a[1] + b[1]) * t]; }); };
// 변마다 문·창 자리를 붙인다. inset: 홀 안쪽 벽은 옆 세대 외벽 면과 겹치지 않게 조금 들여 그린다
export function hallEdges(dong, c, f, inset = 0) {
  const P = grow(hallPoly(c), -inset), E = P.map((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], hz = Math.abs(dx) > Math.abs(dz); return { hz, side: hz ? (dx > 0 ? 's' : 'n') : dz > 0 ? 'w' : 'e', at: hz ? a[1] : a[0], a: Math.min(hz ? a[0] : a[1], hz ? b[0] : b[1]), b: Math.max(hz ? a[0] : a[1], hz ? b[0] : b[1]), ops: [] }; });
  const on = (hz, at, a, b, o) => { const e = E.filter((q) => q.hz === hz && Math.abs(q.at - at) < 0.25 && q.a <= a + 0.05 && q.b >= b - 0.05)[0]; if (!e) return console.warn('문 자리 없음', dong, c.id, f, o); e.ops.push({ a, b, y0: 0, ...o }); };
  const ground = f <= 1;
  if (c.id === 1) { const [x, l, s] = c.near ? [2.55, -11.125, 1.65] : [0.25, -11.825, 1.05]; on(false, x, l, l + 0.95, { kind: 'lift', h: 2.1 }); on(true, -6.75, s, s + 0.9, { kind: 'stair', h: 2.1 }); ground ? on(false, x, ...(c.alt ? [-15.85, -14.25] : [-16.6, -14.8]), { kind: 'main', h: 2.25 }) : on(false, x, -15.75, -14.5, { kind: 'win', y0: 0.95, h: 2.15 }); }
  else { const k = c.flip ? -1 : 1, X = (a, b) => (c.flip ? [-b, -a] : [a, b]); on(false, 1.25 * k, -10.925, -9.975, { kind: 'lift', h: 2.1 }); on(false, -0.75 * k, -11.35, -10.45, { kind: 'stair', h: 2.1 }); ground ? on(true, -12.3, ...X(-0.6, 1.1), { kind: 'main', h: 2.25 }) : on(true, -12.3, ...X(-0.35, 0.85), { kind: 'win', y0: 0.95, h: 2.15 }); }
  if (f > 0) for (const line of c.lines) {
    const u = D.unitInfo(dong, line), lounge = dong === '1702' && f === 29 && line <= 2; if (!lounge && (f < u.lo || f > u.hi)) continue;
    const t = UNITS[u.type], q = t.front, px = ([x, y]) => D.unitToWing(u.place, (x - t.o[0]) * K, (y - t.o[1]) * K), r = wingRect(u.place, [...[q.r[0], q.r[1]].map((v, i) => (v - t.o[i]) * K), ...[q.r[2], q.r[3]].map((v, i) => (v - t.o[i]) * K)]).map((v, i) => (i % 2 ? v : v - c.u));
    const mid = [(q.r[0] + q.r[2]) / 2, (q.r[1] + q.r[3]) / 2], hin = px(q.h === 'l' ? [q.r[0], mid[1]] : q.h === 'r' ? [q.r[2], mid[1]] : q.h === 't' ? [mid[0], q.r[1]] : [mid[0], q.r[3]]); hin[0] -= c.u;
    const out = px(q.side === 'n' ? [mid[0], q.r[1]] : q.side === 's' ? [mid[0], q.r[3]] : q.side === 'w' ? [q.r[0], mid[1]] : [q.r[2], mid[1]]), hz = r[2] - r[0] > r[3] - r[1];
    on(hz, hz ? out[1] : out[0] - c.u, hz ? r[0] : r[1], hz ? r[2] : r[3], { kind: 'unit', h: 2.1, line, hinge: hz ? hin[0] : hin[1], lounge });
  }
  return { P, E };
}
// 다각형을 t만큼 바깥으로 넓혀 바깥 면을 그린다
export function shell(g, mat, col, P, E, t, y0, y1, yb = 0) {
  const n = P.length, Q = grow(P, t);
  E.forEach((e, i) => { const a = Q[i], b = Q[(i + 1) % n], side = { s: 'n', n: 's', e: 'w', w: 'e' }[e.side], at = e.hz ? a[1] : a[0], k = e.hz ? 0 : 1; let p = Math.min(a[k], b[k]); const end = Math.max(a[k], b[k]); for (const o of e.ops.filter((q) => q.kind === 'main' || q.kind === 'unit' || q.kind === 'lift').sort((x, y) => x.a - y.a)) { face(g, mat, side, at, p, o.a, y0, y1, col); face(g, mat, side, at, o.a, o.b, yb + o.h, y1, col); p = o.b; } face(g, mat, side, at, p, end, y0, y1, col); });
}
const seat = (e, o) => { const fwd = e.side === 's' || e.side === 'w', u = fwd ? o.a : o.b; return { x: e.hz ? u : e.at, z: e.hz ? e.at : u, th: { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[e.side], fwd }; };
const nor = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] };
// 벽 두께만큼 파인 옆면
function jamb(g, k, e, o, d, col, near = 0) {
  const s = e.side === 's' || e.side === 'e' ? 1 : -1, p = e.at - s * near, q = e.at - s * d, lo = Math.min(p, q), hi = Math.max(p, q), y0 = o.y0 || 0;
  if (e.hz) { face(g, k, 'e', o.a, lo, hi, y0, o.h, col); face(g, k, 'w', o.b, lo, hi, y0, o.h, col); g.box(k, o.a, o.h, lo, o.b, o.h + 0.01, hi, col, 'nsewu'); if (y0) g.box(k, o.a, y0 - 0.01, lo, o.b, y0, hi, col, 'nsewd'); } else { face(g, k, 's', o.a, lo, hi, y0, o.h, col); face(g, k, 'n', o.b, lo, hi, y0, o.h, col); g.box(k, lo, o.h, o.a, hi, o.h + 0.01, o.b, col, 'nsewu'); if (y0) g.box(k, lo, y0 - 0.01, o.a, hi, y0, o.b, col, 'nsewd'); }
}

// 홀 바깥벽과 현관: 1층과 지하 두 층은 8개 코어 모두 항상 보인다
export function buildShells(space, f = 1, mats = materials().O) {
  const g = new Geo(), root = new THREE.Group(), panes = {}, up = f === 1;
  for (const dong of D.DONG_IDS) for (const c of D.DONGS[dong].cores) {
    const w = D.DONGS[dong].wings[c.w], { P, E } = hallEdges(dong, c, f), [x, z] = D.toWorld(w, c.u, 0), y = coreY(dong, c, f), top = up ? facts.dongs[dong].base2 - 0.13 : f === -1 ? -1.7 : -5.3, e = E.find((q) => q.ops.some((o) => o.kind === 'main')), o = e.ops.find((q) => q.kind === 'main'), [nx, nz] = nor[e.side];
    g.at(x, 0, z, -w.r, () => {
      shell(g, 'stone', up ? '#c3bcb1' : '#f1f0ec', P, E, 0.2, up ? 0 : y, top, y);
      if (!up) for (const [a, b, d, h, skip] of shaftRects(c)) { g.box('stone', a, y, b, d, top, h, '#e4e4e0', skip); shaftHit(space, w, c.u, [a, b, d, h, skip], y, top); }
      const s = seat(e, o), W = o.b - o.a; g.at(s.x, y, s.z, s.th, () => { // 문 앞: 로컬 +z가 실내 쪽
        for (const a of [-0.12, W]) g.box('wall', a, up ? -y : 0, -0.26, a + 0.12, 2.42, -0.17, up ? C.white : '#2f6f5e'); g.box('wall', -0.12, 2.25, -0.26, W + 0.12, 2.42, -0.17, up ? C.white : '#2f6f5e');
        if (up) { const [l, r] = c.id === 1 ? [0.45, 0.45] : c.flip ? [0.2, 0.45] : [0.45, 0.2]; g.box('wall', -l, 2.44, -1.95, W + r, 2.62, -0.2, C.white); g.box('metal', 0.1 - l, 2.42, -1.85, W + r - 0.1, 2.44, -0.25, '#c7b7a0'); if (c.id === 1) g.box('metal', -0.38, -y, -1.86, -0.3, 2.44, -1.78, '#5f6466'); }
      });
      const pg = new Geo(); pg.at(s.x, y, s.z, s.th, () => { pg.box('shop', 0, 0, -0.13, W, 2.25, -0.11, up ? '#ffffff' : '#aebdc0'); pg.box('metal', W / 2 - 0.03, 0, -0.14, W / 2 + 0.03, 2.25, -0.1, '#5f6466'); }); const pane = pg.build(mats, { cast: false }); pane.position.set(x, 0, z); pane.rotation.y = -w.r; root.add(pane); panes[`${dong}-${c.id}`] = pane;
      if (up && y > 0) { const a = Math.min(o.a, o.b), q = e.at - 0.15; g.quad('stone', [a, 0, q - 3.05], [a, y, q], [o.b + 0.1, y, q], [o.b + 0.1, 0, q - 3.05], [0, 0.995, -0.098], '#c9c4ba', [0, 0, 3, 0, 3, 1.8, 0, 1.8]); const [fx, fz] = D.toWorld(w, c.u + (a + o.b + 0.1) / 2, q - 1.525); space.floor(fx, fz, 1.525, (o.b + 0.1 - a) / 2, w.r + Math.PI / 2, 0, y); }
    });
    const m = (o.a + o.b) / 2, d = up ? 1.96 : 0.23, bx = e.hz ? m : e.at - nx * d, bz = e.hz ? e.at - nz * d : m, [sx, sz] = D.toWorld(w, c.u + bx, bz), t = up ? label(`${dong}동 ${linesName(c)}`, 1.9, 0.17, { bg: null, fg: '#3f474b', size: 0.92, px: 768 }) : label(`${dong}동 ${linesName(c)}`, 2.1, 0.36, { bg: '#2f6f5e', fg: '#ffffff', size: 0.56, px: 768, radius: 0.12 }); t.position.set(sx, y + (up ? 2.53 : 2.66), sz); t.rotation.y = -w.r + Math.atan2(-nx, -nz); root.add(t);
  }
  g.build(mats, { group: root, cast: up }); return { root, active(key) { for (const k in panes) panes[k].visible = k !== key; } };
}

// ── 층수 전광판 (홀·엘리베이터 안이 같은 그림을 쓴다) ──
const ledTex = () => { const c = canvas(160, 80, () => {}), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; let last; return { t, draw(txt, dir, ph) { const k = `${txt}${dir}${dir ? ph : 0}`; if (k === last) return; last = k; const g = c.getContext('2d'); g.fillStyle = '#1d2326'; g.fillRect(0, 0, 160, 80); g.fillStyle = '#ffe2b0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 58px ${FONT}`; g.fillText(txt, dir ? 100 : 80, 44); if (dir) { const y = 40 - dir * (ph * 5 - 5); g.beginPath(); g.moveTo(34, y - dir * 17); g.lineTo(52, y + dir * 13); g.lineTo(16, y + dir * 13); g.fill(); } t.needsUpdate = true; } }; };

// 현관문에서 d만큼 떨어진 자리(바깥 +, 안쪽 -)와 홀 안을 보는 각도
// 여덟 공동현관의 1층 로비 벽(문 자리도 막힌 것으로). 가까이 간 로비만 만들어지므로, 배달 길을 잴 때 쓴다
export function lobbyWalls() {
  const s = new Space(); for (const d of D.DONG_IDS) for (const { id } of D.DONGS[d].cores) { const c = coreOf(d, id), w = D.DONGS[d].wings[c.w], y = coreY(d, c, 1); for (const e of hallEdges(d, c, 1, 0.03).E) { const o = e.at - (e.side === 's' || e.side === 'e' ? 0.2 : -0.2), p = Math.min(e.at, o), q = Math.max(e.at, o); e.hz ? s.local(w, c.u + e.a, p, c.u + e.b, q, y, y + 3) : s.local(w, c.u + p, e.a, c.u + q, e.b, y, y + 3); } }
  return s;
}
export function entry(dong, id, f, d) {
  const c = coreOf(dong, id), w = D.DONGS[dong].wings[c.w], e = hallEdges(dong, c, f).E.find((q) => q.ops.some((o) => o.kind === 'main')), o = e.ops.find((q) => q.kind === 'main'), [nx, nz] = nor[e.side], m = (o.a + o.b) / 2, [x, z] = D.toWorld(w, c.u + (e.hz ? m : e.at) - nx * d, (e.hz ? e.at : m) - nz * d); return { x, y: coreY(dong, c, f), z, yaw: heading(w, nx, nz) };
}
export const heading = (w, dx, dz) => Math.atan2(dx * Math.cos(w.r) - dz * Math.sin(w.r), -(dx * Math.sin(w.r) + dz * Math.cos(w.r)));

const outer = (d, p) => (p.x - d.p[0]) * (d.out[0] - d.p[0]) + (p.z - d.p[2]) * (d.out[2] - d.p[2]); // 현관문에서 홀 쪽으로 떨어진 거리(집 안이면 음수)

export class CoreView {
  constructor(scene, sp, hooks) {
    this.scene = scene; this.hall = sp.hall; this.cs = sp.car; this.k = hooks; this.at = new Map(); this.led = ledTex(); this.ledM = new THREE.MeshBasicMaterial({ map: this.led.t, toneMapped: false }); this.key = null; this.items = []; this.doors = []; this.lift = { st: 'idle', d: 0, y: 0, t: 0 }; this.carKey = ''; this.build();
  }
  // 엘리베이터 칸: 로컬 +z가 홀 쪽, 원점은 홀 벽면의 문 가운데
  build() {
    const { I } = materials(), g = new Geo(), w = 0.86, z0 = -1.92, z1 = -0.3, h = 2.36, wall = '#eceae5', st = '#c9c7c2';
    g.box('lobby', -w, -0.04, z0, w, 0.013, -0.24, '#d9d3c9', 'nsewd'); g.box('metal', -0.475, -0.02, -0.26, 0.475, 0.017, 0, '#a7a49e', 'nsewd'); g.box('paint', -w, h, z0, w, h + 0.02, z1, '#f6f5f2', 'nsewu');
    face(g, 'gloss', 's', z0, -w, w, 0, h, wall); face(g, 'gloss', 'e', -w, z0, z1, 0, h, wall); face(g, 'gloss', 'w', w, z0, z1, 0, h, wall); for (const [a, b, c] of [[-w, -0.475, 0], [0.475, w, 0], [-0.475, 0.475, 2.1]]) face(g, 'metal', 'n', z1, a, b, c, h, st); face(g, 'metal', 'e', -0.475, z1, -0.225, 0, 2.1, st); face(g, 'metal', 'w', 0.475, z1, -0.225, 0, 2.1, st); g.box('metal', -0.475, 2.1, z1, 0.475, 2.11, -0.225, st, 'nsewu'); // 문틀 안쪽 면까지 막아야 틈으로 밖이 안 보인다
    for (const s of [-1, 1]) { g.box('metal', s > 0 ? w - 0.012 : -w, 0.02, z0 + 0.02, s > 0 ? w : -w + 0.012, 0.82, z1 - 0.02, '#b9b2a6'); for (let i = 1; i < 3; i++) g.box('metal', s > 0 ? w - 0.016 : -w, 0.84, z0 + (i * (z1 - z0)) / 3 - 0.006, s > 0 ? w : -w + 0.016, h - 0.06, z0 + (i * (z1 - z0)) / 3 + 0.006, '#c9bfae'); }
    const back = new Geo(), more = new Geo(); back.box('metal', -w, 0.02, z0, w, 0.82, z0 + 0.012, '#b9b2a6'); back.box('metal', -w + 0.12, 0.9, z0 + 0.04, w - 0.12, 0.94, z0 + 0.075, '#a7a49e'); back.box('gloss', -w + 0.1, 0.98, z0, w - 0.1, 2.12, z0 + 0.014, '#dfe4e4'); // 손잡이와 뒷판
    more.box('lobby', -w, -0.04, z0 - 1.6, w, 0.013, z0, '#d9d3c9', 'nsewd'); // 뒷벽 밖에서 볼 때만 쓰는 바닥
    g.box('lampOn', -0.52, h - 0.012, -1.55, 0.52, h, -0.68, '#fffaf0'); g.box('metal', -0.56, h - 0.02, -1.59, 0.56, h - 0.004, -0.64, '#d9d6cf');
    g.box('metal', 0.545, 0.82, z1 - 0.018, 0.8, 1.86, z1, '#8d8a84');
    this.car = new THREE.Group(); g.build(I, { group: this.car, cast: false }); this.back = back.build(I, { cast: false }); this.more = more.build(I, { cast: false }); this.car.add(this.back, this.more); const led = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), this.ledM); led.position.set(0, 2.23, z1 - 0.008); led.rotation.y = Math.PI; this.car.add(led);
    this.keyC = canvas(192, 784, () => {}); this.keyT = new THREE.CanvasTexture(this.keyC); this.keyT.colorSpace = THREE.SRGBColorSpace; this.keyT.anisotropy = 4; const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.255, 1.04), new THREE.MeshBasicMaterial({ map: this.keyT, toneMapped: false })); keys.position.set(0.6725, 1.34, z1 - 0.02); keys.rotation.y = Math.PI; this.car.add(keys);
    const L = (s) => { const q = new Geo(); q.box('metal', s < 0 ? -0.49 : 0, 0, -0.22, s < 0 ? 0 : 0.49, 2.11, -0.19, '#cfccc6'); q.box('metal', s < 0 ? -0.012 : 0, 0, -0.223, s < 0 ? 0 : 0.012, 2.11, -0.187, '#8d8a84'); return q.build(I, { cast: false }); }; this.cd = [L(-1), L(1)]; this.car.add(...this.cd); this.car.visible = false; this.scene.add(this.car);
  }
  clear() { if (this.root) dispose(this.root); this.root = null; this.key = null; this.items = []; this.doors = []; this.hall.h.clear(); this.hall.boxes.length = this.hall.surf.length = 0; }
  // dong·id 코어의 f층 홀을 보여 준다
  show(dong, id, f) {
    const key = `${dong}-${id}-${f}`; if (key === this.key) return false; this.reset(); this.clear(); this.key = key;
    const c = coreOf(dong, id), w = D.DONGS[dong].wings[c.w], y = coreY(dong, c, f), H = hallH(dong, c, f), { P, E } = hallEdges(dong, c, f, 0.03), { I } = materials(), g = new Geo(), root = (this.root = new THREE.Group()), [X, Z] = D.toWorld(w, c.u, 0), lobby = f === 1, low = f < 0;
    Object.assign(this, { dong, id, f, c, w, y, H, P, E }); root.position.set(X, y, Z); root.rotation.y = -w.r; this.scene.add(root);
    const put = (o, x, yy, z, ry) => { o.position.set(x, yy, z); o.rotation.y = ry; root.add(o); return o; }, hit = (x0, z0, x1, z1, y0, y1, o) => this.hall.local(w, c.u + x0, z0, c.u + x1, z1, y + y0, y + y1, o), wp = (x, z) => { const [a, b] = D.toWorld(w, c.u + x, z); return [a, y, b]; };
    // 바닥·천장·벽
    const lift = f < 0 || (lobby && y === 0) ? 0.012 : 0; g.prism('lobby', P, -0.05, lift, '#ffffff', '#ffffff', false); g.prism('paint', P, H, H + 0.1, '#f7f6f3', null, false, true);
    const wall = low ? '#ebece9' : lobby ? '#ffffff' : '#f3f1ec', mat = lobby ? 'art' : 'paint';
    for (const e of E) {
      let t = e.a; const s = e.side, n = nor[s], seg = (a, b) => { if (b - a < 0.01) return; face(g, mat, s, e.at, a, b, 0, H, wall); const q = e.at + (s === 's' || s === 'e' ? 0.012 : -0.012); if (e.hz) g.box('paint', a, 0, Math.min(e.at, q), b, 0.09, Math.max(e.at, q), '#b3aca1'); else g.box('paint', Math.min(e.at, q), 0, a, Math.max(e.at, q), 0.09, b, '#b3aca1'); const o = e.at - (s === 's' || s === 'e' ? 0.2 : -0.2); e.hz ? hit(a, Math.min(e.at, o), b, Math.max(e.at, o), -0.1, H + 0.3) : hit(Math.min(e.at, o), a, Math.max(e.at, o), b, -0.1, H + 0.3); };
      for (const o of e.ops.sort((p, q) => p.a - q.a)) { seg(t, o.a); t = o.b; face(g, mat, s, e.at, o.a, o.b, o.h, H, wall); if (o.y0) face(g, mat, s, e.at, o.a, o.b, 0, o.y0, wall); this.op(g, e, o, { hit, wp, put, I, n }); } seg(t, e.b);
    }
    // 천장 등
    const k = c.flip ? -1 : 1, lamps = c.near ? [[3.95, -16, 1], [3.48, -13.4, 0], [3.48, -10.9, 0], [3.48, -8.6, 0], [2.2, -7.7, 1]] : c.id === 1 ? [[1.5, -15.3, 0], [1.55, -12.9, 0], [1.55, -10.4, 0], [1.55, -8, 0], [3.55, -8.3, 1], [-1.1, -7.6, 1]] : [[0.25 * k, -11.5, 0], [0.25 * k, -9.6, 0], [-1.35, -7.62, 1], [1.35, -7.62, 1]];
    for (const [x, z, h] of lamps) { const a = h ? 0.6 : 0.09, b = h ? 0.09 : 0.62; g.box('lampOn', x - a, H - 0.012, z - b, x + a, H - 0.004, z + b, '#fffaf0'); }
    this.lamps = lamps;
    if (lobby) { const at = c.near ? [5.41, -16.02, -Math.PI / 2] : c.id === 1 ? [c.alt ? 2.2 : 2.81, -15.7, -Math.PI / 2] : [-0.71 * k, -9.5, (Math.PI / 2) * k]; put(label(`${dong}동`, 1.05, 0.42, { bg: null, fg: '#4c5659', size: 0.86, weight: 800 }), at[0], 1.78, at[1], at[2]); put(label(linesName(c), 1.05, 0.17, { bg: null, fg: '#6d7478', size: 0.8 }), at[0], 1.48, at[1], at[2]); }
    g.build(I, { group: root }); this.hall.floor(...(() => { const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), [a, b] = D.toWorld(w, c.u + (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2); return [a, b, (Math.max(...xs) - Math.min(...xs)) / 2 + 0.3, (Math.max(...zs) - Math.min(...zs)) / 2 + 0.3, w.r, y]; })());
    { const b = P.reduce((q, [x, z]) => [Math.min(q[0], x), Math.min(q[1], z), Math.max(q[2], x), Math.max(q[3], z)], [9, 9, -99, -99]); hit(b[0] - 0.2, b[1] - 0.2, b[2] + 0.2, b[3] + 0.2, H, H + 0.3, { ghost: true }); }
    // 엘리베이터 칸을 이 코어로 옮긴다
    const ck = `${dong}-${id}`, le = E.find((e) => e.ops.some((o) => o.kind === 'lift')), lo = le.ops.find((o) => o.kind === 'lift'), m = (lo.a + lo.b) / 2, n = nor[le.side];
    this.lp = { x: le.at, z: m, n };
    this.way = null; if (!lobby) { // 내리면 바로 보이는 벽에 층수와 호수 방향을 적는다
      const at = c.id === 1 ? [c.near ? 4.38 : 2.81, m, -Math.PI / 2] : [-0.71 * k, -9.4, (Math.PI / 2) * k], way = { l: [], r: [] }, sum = (a) => a.map((s, i) => (i < a.length - 1 ? s.replace('호', '') : s)).join('·');
      for (const e of E) for (const o of e.ops) { const name = o.kind === 'main' ? '주차장' : o.kind !== 'unit' ? null : o.lounge ? '스카이라운지' : D.hoName(f, o.line), q = (o.a + o.b) / 2, dx = (e.hz ? q : e.at) - le.at, dz = (e.hz ? e.at : q) - m; if (name) way[dz * n[0] - dx * n[1] > 0 ? 'r' : 'l'].push(name); } this.way = way;
      put(label(D.floorName(f), 1.0, 0.46, { bg: null, fg: low ? '#2f6f5e' : '#5d676b', size: 0.86, weight: 800 }), at[0], 1.74, at[1], at[2]); put(label([way.l.length && `← ${sum(way.l.sort())}`, way.r.length && `${sum(way.r.sort())} →`].filter(Boolean).join('          '), 1.36, 0.13, { bg: null, fg: '#5d676b', size: 0.78 }), at[0], 1.42, at[1], at[2]);
    }
    if (ck !== this.carKey) { this.carKey = ck; const [cx, cz] = D.toWorld(w, c.u + le.at, m), th = seat(le, lo).th; this.car.position.set(cx, 0, cz); this.car.rotation.y = th - w.r; const S = this.cs, r = w.r - th; S.h.clear(); S.boxes.length = S.surf.length = 0; const box = (x0, z0, x1, z1, o) => { const a = (x0 + x1) / 2, b = (z0 + z1) / 2; return S.box(cx + a * Math.cos(r) - b * Math.sin(r), cz + a * Math.sin(r) + b * Math.cos(r), (x1 - x0) / 2, (z1 - z0) / 2, r, -12, 110, o); };
      box(-1.1, -2.2, 1.1, -1.92); box(-1.1, -1.95, -0.86, 0); box(0.86, -1.95, 1.1, 0); box(-0.9, -0.3, -0.475, 0); box(0.475, -0.3, 0.9, 0); this.gate = box(-0.475, -0.24, 0.475, -0.04); S.floor(cx + 0.97 * Math.sin(r), cz - 0.97 * Math.cos(r), 0.9, 1.0, r, 0); this.cf = S.surf[0];
      const at = this.at.get(ck) ?? clamp(3 + ((+dong * 7 + id * 5) % 9), 1, c.top); this.lift = { st: 'idle', at, d: 0, y: coreY(dong, c, at), t: 0, to: null, hold: 0 }; this.at.set(ck, at); this.carY(this.lift.y); this.show2(); }
    this.k.changed?.(); return true;
  }
  show2() { const l = this.lift; this.led.draw(short(l.shown ?? l.at), l.st === 'coming' || l.st === 'moving' ? Math.sign(IDX(l.to) - IDX(l.from)) : 0, Math.floor(l.t * 2.5) % 3); this.keys(l.st === 'coming' ? null : l.to ?? null); }
  keys(to) { // 층 버튼판: 이 코어의 실제 층만큼, 누른 층에 불이 들어온다
    const k = `${this.c.top}${to}`; if (k === this.keyK) return; this.keyK = k; const g = this.keyC.getContext('2d'); g.fillStyle = '#8d8a84'; g.fillRect(0, 0, 192, 784); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 25px ${FONT}`;
    floorsOf(this.c).forEach((f, i) => { const x = 36 + (i % 3) * 60, y = 730 - Math.floor(i / 3) * 66; g.beginPath(); g.arc(x, y, 25, 0, 7); g.fillStyle = f === to ? '#ffb84d' : '#f4f1ea'; g.fill(); g.fillStyle = '#30383b'; g.fillText(short(f), x, y + 1); }); this.keyT.needsUpdate = true;
  }
  carY(y) { this.lift.y = y; this.car.position.y = y; if (this.cf) this.cf.ya = this.cf.yb = y; }
  // 문·창 하나
  op(g, e, o, { hit, wp, put, I, n }) {
    const s = seat(e, o), W = o.b - o.a, m = (o.a + o.b) / 2, cx = e.hz ? m : e.at, cz = e.hz ? e.at : m, front = (d) => wp(cx + n[0] * d, cz + n[1] * d), sg = e.side === 's' || e.side === 'e' ? 1 : -1, gate = (d0, d1, opt) => { const p = e.at - sg * d0, q = e.at - sg * d1; return e.hz ? hit(o.a, Math.min(p, q), o.b, Math.max(p, q), 0, o.h, opt) : hit(Math.min(p, q), o.a, Math.max(p, q), o.b, 0, o.h, opt); };
    if (o.kind === 'win') { jamb(g, 'paint', e, o, 0.09, '#f3f1ec'); g.at(s.x, 0, s.z, s.th, () => { g.box('clear', 0.02, o.y0 + 0.02, -0.1, W - 0.02, o.h - 0.02, -0.092, '#ffffff'); g.box('gloss', -0.03, o.y0 - 0.03, -0.02, W + 0.03, o.y0, 0.05, '#e9e6e0'); }); gate(0, 0.2); this.win = [cx, cz, n]; return; }
    if (o.kind === 'stair') { g.at(s.x, 0, s.z, s.th, () => { g.box('metal', -0.06, 0, 0, W + 0.06, o.h + 0.06, 0.02, '#a9a59d'); g.box('gloss', 0, 0, 0.012, W, o.h, 0.03, '#dcd9d2'); g.box('clear', W * 0.3, 1.25, 0.031, W * 0.7, 1.75, 0.034, '#8fa3aa'); g.box('metal', W - 0.13, 0.98, 0.03, W - 0.09, 1.16, 0.075, '#8d8a84'); }); const t = put(label('계단실', 0.34, 0.12, { bg: '#2f6f5e', fg: '#ffffff', radius: 0.2 }), s.x + 0, 0, 0, s.th); const c = Math.cos(s.th), q = Math.sin(s.th); t.position.set(s.x + (W / 2) * c + 0.036 * q, o.h + 0.17, s.z - (W / 2) * q + 0.036 * c); gate(0, 0.2); this.items.push({ p: front(0.25), r: 0.7, aim: () => front(-1), text: '계단실 문 살펴보기', act: () => toast('계단실은 문까지만 만들었어요. 층 이동은 엘리베이터로 해 주세요.') }); return; }
    if (o.kind === 'main') { // 자동으로 열리는 유리 현관문
      jamb(g, 'metal', e, o, 0.2, '#d5d0c6'); g.at(s.x, 0, s.z, s.th, () => g.box('lobby', 0, -0.03, -0.32, W, this.f < 0 || this.y === 0 ? 0.014 : 0.004, 0, '#e4dfd6', 'nsewd'));
      const L = [0, 1].map((k) => { const q = new Geo(), h = W / 2; q.box('metal', 0, 0, -0.12, h, 0.09, -0.08, '#6b7174'); q.box('metal', 0, o.h - 0.07, -0.12, h, o.h, -0.08, '#6b7174'); q.box('metal', 0, 0, -0.12, 0.045, o.h, -0.08, '#6b7174'); q.box('metal', h - 0.045, 0, -0.12, h, o.h, -0.08, '#6b7174'); q.box('clear', 0.045, 0.09, -0.104, h - 0.045, o.h - 0.07, -0.096, '#ffffff'); q.box('frost', 0.045, 1.0, -0.106, h - 0.045, 1.22, -0.094, '#ffffff'); const G = new THREE.Group(), i = q.build(I, { cast: false }); G.position.set(s.x, 0, s.z); G.rotation.y = s.th; i.position.x = k * h; G.add(i); this.root.add(G); return i; });
      const b = gate(0.06, 0.14); this.main = { p: wp(cx, cz), t: 0, L, W, b, x: cx, z: cz, n }; return;
    }
    if (o.kind === 'lift') {
      jamb(g, 'metal', e, o, 0.26, '#b7b3ab'); g.at(s.x, 0, s.z, s.th, () => { for (const a of [-0.09, W]) g.box('metal', a, 0, -0.01, a + 0.09, o.h + 0.09, 0.022, '#c4c0b8'); g.box('metal', 0, o.h, -0.01, W, o.h + 0.09, 0.022, '#c4c0b8'); if (this.f !== 1) g.box('art', -0.6, 0, 0, -0.09, Math.min(this.H, 2.4), 0.008, '#f3efe8') && g.box('art', W + 0.09, 0, 0, W + 0.6, Math.min(this.H, 2.4), 0.008, '#f3efe8'); g.box('metal', W + 0.24, 1.0, 0, W + 0.37, 1.3, 0.024, '#8d8a84'); g.box('metal', W / 2 - 0.2, o.h + 0.12, 0, W / 2 + 0.2, Math.min(o.h + 0.3, this.H - 0.02), 0.02, '#3a4144'); });
      const c = Math.cos(s.th), q = Math.sin(s.th), at = (u, d) => [s.x + u * c + d * q, s.z - u * q + d * c], led = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), this.ledM), [lx, lz] = at(W / 2, 0.024); put(led, lx, Math.min(o.h + 0.21, this.H - 0.1), lz, s.th);
      this.btn = [1, -1].map((d, i) => { const b = new THREE.Mesh(new THREE.CircleGeometry(0.034, 20), new THREE.MeshBasicMaterial({ color: '#f1eee6' })); b.material.own = true; const [x, z] = at(W + 0.305, 0.026); return put(b, x, 1.21 - i * 0.12, z, s.th); });
      this.ld = [0, 1].map((k) => { const d = new Geo(); d.box('metal', k ? 0 : -0.49, 0, -0.1, k ? 0.49 : 0, o.h + 0.01, -0.07, '#d3d0ca'); d.box('metal', k ? 0 : -0.01, 0, -0.103, k ? 0.01 : 0, o.h + 0.01, -0.067, '#97938c'); const G = new THREE.Group(), i = d.build(I, { cast: false }), [x, z] = at(W / 2, 0); G.position.set(x, 0, z); G.rotation.y = s.th; G.add(i); this.root.add(G); return i; }); this.lgate = gate(0.04, 0.12);
      this.items.push({ p: front(0.55), r: 2.3, wait: () => ['coming', 'opening', 'moving'].includes(this.lift.st), aim: () => (this.lift.st === 'open' ? front(-1) : null), text: () => ({ idle: '엘리베이터 부르기', coming: `엘리베이터 오는 중 (${short(this.lift.shown ?? this.lift.at)})`, opening: '문이 열리는 중', open: '엘리베이터 타기', closing: '문 다시 열기' })[this.lift.st] || '엘리베이터 이동 중', act: () => { const go = this.lift.st === 'open'; this.call(); if (go) this.k.walk?.([front(0.35), front(-1.1)]); } }); return;
    }
    // 세대 현관문 (홀 쪽으로 열린다)
    const name = o.lounge ? '스카이라운지' : D.hoName(this.f, o.line), left = Math.abs(o.hinge - (s.fwd ? o.a : o.b)) < W / 2, d = new Geo(), a = left ? 0 : -W, col = '#8a8176'; g.at(s.x, 0, s.z, s.th, () => { for (const u of [-0.07, W]) g.box('metal', u, 0, -0.05, u + 0.07, o.h + 0.07, 0.026, '#a49d92'); g.box('metal', 0, o.h, -0.05, W, o.h + 0.07, 0.026, '#a49d92'); for (const u of [0, W - 0.03]) g.box('metal', u, 0, -0.08, u + 0.03, o.h, -0.05, '#7d766c'); g.box('metal', 0, o.h - 0.03, -0.08, W, o.h, -0.05, '#7d766c'); g.box('metal', 0, 0, -0.08, W, 0.014, 0, '#a49d92'); }); // 문틀 턱: 닫힌 문 틈으로 밖이 새어 보이지 않게
    d.box('gloss', a + 0.008, 0.01, -0.045, a + W - 0.008, o.h - 0.008, 0.004, col); d.box('gloss', a + 0.1, 0.18, 0.004, a + W - 0.1, 1.98, 0.009, '#958c80'); const lx = left ? W - 0.1 : -W + 0.1; d.rbox('gloss', lx - 0.035, 1.0, 0.009, lx + 0.035, 1.28, 0.036, 0.012, '#2c3235'); d.box('metal', lx - 0.012, 0.86, 0.009, lx + 0.012, 0.98, 0.05, '#c4c0b8'); d.box('metal', Math.min(lx, lx + (left ? -0.13 : 0.13)), 0.9, 0.045, Math.max(lx, lx + (left ? -0.13 : 0.13)), 0.925, 0.062, '#c4c0b8'); d.cyl('metal', a + W / 2, 1.5, 0, 0.012, 0.012, 0.001, '#3a4144', 10, { rx: Math.PI / 2 });
    const G = new THREE.Group(), c = Math.cos(s.th), q = Math.sin(s.th), ho = left ? 0 : W; G.position.set(s.x + ho * c, 0, s.z - ho * q); G.rotation.y = s.th; const leaf = d.build(I); G.add(leaf); this.root.add(G); const tw = o.lounge ? 0.24 : 0.3, u = left ? W + 0.09 + tw / 2 : -0.09 - tw / 2; put(label(name, tw, 0.12, { bg: '#f7f5f0', fg: '#3a4245', size: 0.62, radius: 0.12, px: 256 }), s.x + u * c + 0.016 * q, 1.52, s.z - u * q + 0.016 * c, s.th);
    const door = { line: o.line, t: 0, open: false, leaf, sg: left ? -1 : 1, b: gate(-0.02, 0.06), p: wp(cx, cz), out: front(1), pin: wp(s.x + ho * c, s.z - ho * q), w: W, name }; this.doors.push(door);
    this.items.push({ p: front(0.35), r: 1.55, text: (q) => (!door.open ? `${name} 문 열기` : outer(door, q) > 0 ? `${name} 들어가기` : `${name} 문 닫기`), act: (q) => (door.open && outer(door, q) > 0 ? this.k.walk?.([front(0.5), front(-1.1)]) : this.unitDoor(door, !door.open)) });
  }
  unitDoor(door, open) { if (open === door.open) return; if (open) { for (const d of this.doors) if (d !== door && d.open) this.unitDoor(d, false); this.k.openUnit?.(this.dong, door.line, this.f); sound.lock(); } else sound.latch(); door.open = open; }
  // 현관문은 홀 쪽으로 열리니, 움직이는 문이 지나갈 자리에 서 있으면 뒤로 물러날 속도를 준다
  shove(p, r) { for (const d of this.doors) { if (d.t <= 0 || d.t >= 1 || Math.abs(p.y - this.y) > 1) continue; if (outer(d, p) > 0 && Math.hypot(p.x - d.pin[0], p.z - d.pin[2]) < d.w + r) return [(d.out[0] - d.p[0]) * 2.4, (d.out[2] - d.p[2]) * 2.4]; } return null; }
  openDoor(line) { const d = this.doors.find((q) => q.line === line); if (d) { d.open = true; d.t = 1; d.leaf.rotation.y = d.sg * 1.75; d.b.off = true; } }
  // ── 엘리베이터 ──
  call() { const l = this.lift; if (l.st === 'idle') { sound.button(); if (l.at === this.f) l.st = 'opening', sound.slide(true); else { l.from = l.at; l.to = this.f; l.t = 0; l.dur = clamp(0.7 + 0.2 * Math.abs(IDX(l.to) - IDX(l.from)), 1.2, 3.6); l.st = 'coming'; } } else if (l.st === 'closing') { l.st = 'opening'; sound.slide(true); } else if (l.st === 'open') l.hold = 5; }
  pick(f) { // 안에서 층 버튼
    const l = this.lift; if (l.st === 'moving' || l.st === 'coming') return; sound.button(); if (f === this.f) { if (l.st !== 'open') { l.st = 'opening'; sound.slide(true); } toast(`지금 ${D.floorName(f)}이에요. 다른 층을 눌러 주세요.`); return; } l.to = f; this.show2(); set({ lift: { ...get().lift, target: f } }); if (l.st === 'open' || l.st === 'opening') { l.st = 'closing'; sound.slide(false); } else if (l.st === 'idle') this.go();
  }
  close() { const l = this.lift; if (l.st === 'open') { sound.button(); l.st = 'closing'; sound.slide(false); } }
  // 움직임을 멈추고 문을 닫은 상태로 되돌린다
  reset() { const l = this.lift; if (!this.root) return; Object.assign(l, { st: 'idle', d: 0, to: null, wait: 0, shown: l.at }); this.carY(coreY(this.dong, this.c, l.at)); for (const d of this.doors) { d.open = false; d.t = 0; } this.show2(); }
  go() { const l = this.lift, f = l.to, from = this.f, y0 = l.y; this.k.leave?.(); this.show(this.dong, this.id, f); Object.assign(l, { from, to: f, t: 0, y0, y1: this.y }); this.carY(y0); l.dur = clamp(2 + 0.24 * Math.abs(IDX(f) - IDX(l.from)), 2.6, 8.6); l.st = 'moving'; sound.hum(Math.sign(l.y1 - l.y0)); set({ lift: { ...get().lift, moving: true } }); }
  local(p) { const [a, b] = D.toWing(this.w, p.x, p.z), x = a - this.c.u; return [x, b]; }
  // 엘리베이터 문에서 홀 쪽으로 d만큼 떨어진 자리
  front(d) { const { x, z, n } = this.lp, [a, b] = D.toWorld(this.w, this.c.u + x + n[0] * d, z + n[1] * d); return [a, this.y, b]; }
  // 엘리베이터 안에서 쓰는 3인칭 카메라 자리: 사람 뒤쪽, 칸을 벗어나지 않게
  eye(px, py, pz, dir, a) { const { x, z, n } = this.lp, [lx, lz] = this.local({ x: px - dir.x * 1.5, z: pz - dir.z * 1.5 }), dx = lx - x, dz = lz - z, d = clamp(dx * n[0] + dz * n[1], -1.84, -0.36), s = clamp(dx * -n[1] + dz * n[0], -0.78, 0.78), [wx, wz] = D.toWorld(this.w, this.c.u + x + n[0] * d - n[1] * s, z + n[1] * d + n[0] * s); return [wx, clamp(py + 0.5 - dir.y * 1.5, this.lift.y + Math.min(0.5, a.h), this.lift.y + 2.24), wz]; }
  behind(p) { const [x, z] = this.local(p), { n } = this.lp; return -1.92 - (x - this.lp.x) * n[0] - (z - this.lp.z) * n[1]; } // 뒷벽 밖으로 나간 거리
  cut(on) { this.back.visible = !on; this.more.visible = on; }
  inCar(p, pad = 0) { if (!this.root || Math.abs(p.y - this.lift.y) > 1.2) return false; const [x, z] = this.local(p), { n } = this.lp, dx = x - this.lp.x, dz = z - this.lp.z, d = dx * n[0] + dz * n[1], s = Math.abs(dx * n[1] - dz * n[0]); return d < -0.2 + pad && d > -2 && s < 0.95; }
  contains(p) { if (!this.root || p.y < this.y - 0.4 || p.y > this.y + 2.2) return false; const [x, z] = this.local(p); if (this.lp) { const d = (x - this.lp.x) * this.lp.n[0] + (z - this.lp.z) * this.lp.n[1]; if (d <= 0 && d > -0.5 && Math.abs((x - this.lp.x) * this.lp.n[1] - (z - this.lp.z) * this.lp.n[0]) < 0.6) return true; } let c = false; const P = this.P; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
  tick(dt, p) { // 돌려주는 값: 엘리베이터가 올라간 높이
    if (!this.root) return 0; const l = this.lift, inn = this.inCar(p), was = l.y; let rode = 0;
    { const m = this.main; if (m && this.f <= 1) { const near = Math.hypot(p.x - m.p[0], p.z - m.p[2]) < 2.3 && Math.abs(p.y - this.y) < 1.4 ? 1 : 0; if (near && m.t === 0 && this.root.visible) sound.slide(true); m.t = clamp(m.t + (near ? dt : -dt) / 0.55, 0, 1); const s = ease(m.t) * (m.W / 2 - 0.05); m.L[0].position.x = -s; m.L[1].position.x = m.W / 2 + s; m.b.off = m.t > 0.45; } }
    for (const d of this.doors) { if (d.open && d.t === 1 && Math.abs(p.y - this.y) < 1 && outer(d, p) > 0 && Math.hypot(p.x - d.p[0], p.z - d.p[2]) > 2.8) this.unitDoor(d, false); d.t = clamp(d.t + (d.open ? dt : -dt) / 0.7, 0, 1); d.leaf.rotation.y = d.sg * 1.75 * ease(d.t); d.b.off = d.t > 0.4; }
    const from = l.st; if (l.st === 'coming' || l.st === 'moving') {
      l.t += dt; const k = clamp(l.t / l.dur, 0, 1); if (l.st === 'coming') { l.shown = UNI(Math.round(IDX(l.from) + (IDX(l.to) - IDX(l.from)) * k)); if (k >= 1) this.carY(this.y); } else { const e = ease(k) * 0.55 + k * 0.45, q = l.y0 + (l.y1 - l.y0) * (k < 1 ? clamp(e, 0, 1) : 1); this.carY(q); rode = inn ? q - was : 0; let f = -2; for (const n of floorsOf(this.c)) if (coreY(this.dong, this.c, n) <= q + (l.y1 > l.y0 ? 0.35 : 1.6)) f = n; l.shown = l.y1 > l.y0 ? Math.min(f, l.to) : Math.max(f, l.to); if (!l.shown) l.shown = 1; }
      if (k >= 1) { const up = IDX(l.to) > IDX(l.from); l.at = l.to; l.shown = l.at; this.at.set(this.carKey, l.at); if (l.st === 'moving') { sound.hum(0); set({ lift: { ...get().lift, moving: false, target: null, open: false } }); this.k.arrive?.(); } l.st = 'opening'; l.to = null; sound.chime(up); setTimeout(() => sound.slide(true), 420); l.wait = 0.45; }
    } else if (l.st === 'opening') { if (l.wait > 0) l.wait -= dt; else { l.d = Math.min(1, l.d + dt / 0.95); if (l.d >= 1) { l.st = 'open'; l.hold = 6; } } }
    else if (l.st === 'open') { const [x, z] = this.local(p), door = Math.hypot(x - this.lp.x, z - this.lp.z) < 1.0 && Math.abs(p.y - l.y) < 1.2; l.hold = inn || door ? Math.max(l.hold, 2.4) : l.hold - dt; if (l.hold <= 0) { l.st = 'closing'; sound.slide(false); } }
    else if (l.st === 'closing') { const [x, z] = this.local(p), d = (x - this.lp.x) * this.lp.n[0] + (z - this.lp.z) * this.lp.n[1], s = Math.abs((x - this.lp.x) * this.lp.n[1] - (z - this.lp.z) * this.lp.n[0]); if (s < 0.75 && d > -0.42 && d < 0.3 && Math.abs(p.y - l.y) < 1) { l.st = 'opening'; l.wait = 0; } else { l.d = Math.max(0, l.d - dt / 0.95); if (l.d <= 0) { l.st = 'idle'; if (l.to !== null && l.to !== undefined && inn) this.go(); else l.to = null; } } }
    if (from !== l.st || l.st === 'coming' || l.st === 'moving') this.show2(); const s = ease(l.d) * 0.47; this.cd[0].position.x = -s; this.cd[1].position.x = s; this.ld[0].position.x = -s; this.ld[1].position.x = s; this.gate.off = this.lgate.off = l.d > 0.62; this.car.visible = l.d > 0 || inn;
    const lit = l.st === 'coming' ? '#ffc46b' : '#f1eee6'; if (this.lit !== lit) { this.lit = lit; } this.btn[0].material.color.set(lit); this.btn[1].material.color.set(lit); return rode;
  }
  box() { const x = this.P.map((p) => p[0]), z = this.P.map((p) => p[1]), u = this.c.u; return roomBox(this.w, [u + Math.min(...x), Math.min(...z), u + Math.max(...x), Math.max(...z)], this.y, this.H, this.key); }
  // 빛 지도 재료 (막대 안 좌표)
  light() {
    const u = this.c.u, o = { walls: [], soft: [], day: [], lamp: [], cove: [], open: [] }; for (const e of this.E) { const s = e.side === 's' || e.side === 'e' ? -1 : 1, q = e.at + s * 0.12, lo = Math.min(e.at + s * 0.02, q), hi = Math.max(e.at + s * 0.02, q); o.walls.push(e.hz ? [u + e.a - 0.1, lo, u + e.b + 0.1, hi] : [u + lo, e.a - 0.1, u + hi, e.b + 0.1]); }
    for (const [x, z, h] of this.lamps) { const a = h ? 0.5 : 0.12, b = h ? 0.12 : 0.5; o.day.push([u + x - a, z - b, u + x + a, z + b, 0.74]); o.lamp.push([u + x - a, z - b, u + x + a, z + b, 0.86]); }
    const src = (x, z, n, v) => o.day.push(n[0] ? [u + Math.min(x, x + n[0] * 0.25), z - 0.6, u + Math.max(x, x + n[0] * 0.25), z + 0.6, v] : [u + x - 0.6, Math.min(z, z + n[1] * 0.25), u + x + 0.6, Math.max(z, z + n[1] * 0.25), v]); if (this.f > 1 && this.win) src(...this.win, 1); if (this.f === 1 && this.main) src(this.main.x, this.main.z, this.main.n, 1);
    const { x, z, n } = this.lp, a = x - n[0] * 0.2, b = x - n[0] * 2, r = n[0] ? [u + Math.min(a, b), z - 0.95, u + Math.max(a, b), z + 0.95] : [u + x - 0.95, z - 2, u + x + 0.95, z]; o.day.push([...r, 0.86]); o.lamp.push([...r, 0.9]); return o;
  }
}
