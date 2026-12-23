// 세대 실내. 공식 평면도에서 읽은 좌표(units.js)로 벽·창·문·마감을 세우고 가구와 옵션을 얹는다.
// 세대 안 좌표: x는 평면도 오른쪽, z는 평면도 아래쪽(미터). 좌우가 바뀐 세대는 x를 뒤집는다.
import * as THREE from 'three';
import * as D from '../data/site.js';
import { UNITS, K, CEIL } from '../data/units.js';
import { Geo, materials, dispose, label, FLOORS } from './kit.js';
import { face, slabOn, wingRect, unitMatrix, MASS } from './towers.js';
import { fixtures, furnish, segs, line, metre } from './furniture.js';
import { sound } from '../sound.js';

const DH = 2.1, OPP = { n: 's', s: 'n', e: 'w', w: 'e' }, TRIM = '#efe7da', WHITE = '#fbfaf6', ease = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FLOOR = { live: 'live', bed: 'bed', wet: 'wet', entry: 'entry' };
const FIN = { 거실: '#f3f0e9', 주방: '#f3f0e9', 복도: '#f3f0e9', 안방: '#f2ede3', 침실1: '#f4f2ec', 침실2: '#f4f2ec', 드레스룸: '#eeeae1', 현관: '#f1eee7', 현관팬트리: '#ece8df', 주방팬트리: '#ece8df', 욕실1: '#f3f2ee', 욕실2: '#e6e5e1', 다용도실: '#eeede9', 실외기실: '#e6e5e1' };
const inr = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
// 바닥재: [거실·주방·복도, 침실]
const LAY = { basic: ['basic', 'basic'], vinyl: ['vinyl', 'vinyl'], wide: ['wide', 'wide'], stone: ['stone', 'basic'], mix: ['stone', 'wide'] }, maps = {};
function lay(key) { const { I } = materials(), [a, b] = LAY[key] || LAY.basic; for (const [m, n] of [[I.live, a], [I.bed, b]]) { const first = !m.map; m.map = maps[n] ||= FLOORS[n](); m.roughness = n === 'stone' ? 0.36 : 0.55; if (first) m.needsUpdate = true; } }

export class UnitView {
  constructor(scene, space, dong, ln, floor, opt) {
    const info = (this.info = D.unitInfo(dong, ln)); Object.assign(this, { scene, S: space, floor, opt, t: UNITS[info.type], y: D.floorY(dong, floor, true), mir: info.place.m.endsWith('m'), leafs: {}, items: [] });
    this.root = new THREE.Group(); this.root.matrixAutoUpdate = false; this.root.matrix.copy(unitMatrix(info, floor, false)); scene.add(this.root); lay(opt.floor); this.build();
  }
  // ── 좌표 바꾸기 ──
  world(ux, uz) { return D.toWorld(this.info.wing, ...D.unitToWing(this.info.place, ux, uz)); }
  local(x, z) { return D.wingToUnit(this.info.place, ...D.toWing(this.info.wing, x, z)); }
  px(x, z) { const [a, b] = this.local(x, z); return [a / K + this.t.o[0], b / K + this.t.o[1]]; }
  dir(dx, dz) { const [a, b] = this.local(0, 0), [c, d] = this.local(dx, dz); return [c - a, d - b]; }
  out(ux, uz) { const [a, b] = this.world(0, 0), [c, d] = this.world(ux, uz); return [c - a, d - b]; }
  rect(r) { return wingRect(this.info.place, metre(this.t, r)); }
  hit(r, y0, y1, o) { return this.S.local(this.info.wing, ...this.rect(r), this.y + y0, this.y + y1, o); }
  // ── 짓기 ──
  clear() { for (const c of [...this.root.children]) dispose(c); this.items = []; this.S.h.clear(); this.S.boxes.length = this.S.surf.length = 0; }
  build() {
    this.clear(); const { t, opt } = this, { I } = materials(), M = (r) => metre(t, r), lineOf = (r, s, q) => line(t, r, s, q.a, q.b);
    const g = new Geo(), lid = new Geo(), cap = new Geo(), sh = new Geo(), th = new Geo(), pend = new Geo(), solids = [...t.walls, ...t.shafts, ...(opt.wall ? [t.variable] : [])];
    const rooms = [...t.rooms, ...(opt.wall ? [] : [['침실1', 'bed', ...t.variable]])].map((r) => ({ n: r[0], z: r[1], r: r.slice(2) })); this.rooms = rooms;
    const holes = [...t.doors.map((d) => ({ d, r: d.r })), ...t.openings.map((r) => ({ r })), { r: t.front.r, front: true }];
    const solid = (x, y) => solids.some((r) => inr(r, x, y)), roomAt = (x, y) => (solid(x, y) || t.win.some((w) => inr(w, x, y)) || holes.some((h) => inr(h.r, x, y)) ? null : rooms.find((r) => inr(r.r, x, y)) || null);
    const parts = [g, lid, cap, sh, th, pend], all = (fn) => { for (const q of parts) q.m = this.mir ? new THREE.Matrix4().makeScale(-1, 1, 1) : null; fn(); for (const q of parts) q.m = null; };
    // 방 벽 한 칸: 마감, 걸레받이, 천장 몰딩
    const wall = (G, room, side, at, a, b, y0, y1) => { const wet = room.z === 'wet', k = room.n.startsWith('욕실') ? 'tile' : 'paint'; face(G, k, side, at, a, b, y0, y1, FIN[room.n]); if (wet) return; if (!y0) slabOn(G, 'gloss', side, at, a, b, 0, 0.07, 0, 0.012, '#f1eade'); if (y1 === CEIL) slabOn(lid, 'gloss', side, at, a, b, CEIL - 0.04, CEIL, 0, 0.018, WHITE); };
    all(() => {
      // 벽
      for (const r of solids) { for (const s of 'nsew') for (const q of segs(r, s, roomAt)) wall(g, q.v, s, ...lineOf(r, s, q), 0, CEIL); const [a, b, c, d] = M(r); sh.box('shade', a, 0, b, c, 2.6, d); cap.box('cap', a, CEIL, b, c, CEIL + 0.012, d, t.shafts.includes(r) ? '#8b9294' : '#454b4e', 'nsewd'); this.hit(r, -0.1, 2.7); }
      // 바닥과 천장
      const outline = t.outline.map(([x, y]) => [(x - t.o[0]) * K, (y - t.o[1]) * K]), F = t.fix, C = M(F.coffer), ceil = (a, b, c, d, y = CEIL) => lid.box('paint', a, y, b, c, y + 0.01, d, '#fbfaf7', 'nsewu');
      g.prism('paint', outline, -0.06, -0.003, '#dcd6ca', '#dcd6ca', false); sh.prism('shade', outline, -0.2, -0.02, '#fff', '#fff', true, true); sh.prism('shade', outline, 2.5, 2.75, '#fff', '#fff', true, true);
      for (const { n, z, r } of rooms) { const [a, b, c, d] = M(r); g.box(FLOOR[z], a, -0.01, b, c, 0, d, '#ffffff', 'nsewd'); if (n === '거실' && C[0] > a && C[2] < c && C[1] > b && C[3] < d) { ceil(a, b, c, C[1]); ceil(a, C[3], c, d); ceil(a, C[1], C[0], C[3]); ceil(C[2], C[1], c, C[3]); } else ceil(a, b, c, d); }
      { const [a, b, c, d] = C, h = CEIL + 0.15; ceil(a, b, c, d, h); face(lid, 'paint', 's', b, a, c, CEIL, h, WHITE); face(lid, 'paint', 'n', d, a, c, CEIL, h, WHITE); face(lid, 'paint', 'e', a, b, d, CEIL, h, WHITE); face(lid, 'paint', 'w', c, b, d, CEIL, h, WHITE); // 우물천장과 간접조명 띠
        const e = 0.05, y0 = CEIL + 0.03, y1 = CEIL + 0.055; lid.box('coveOn', a, y0, b, c, y1, b + e); lid.box('coveOn', a, y0, d - e, c, y1, d); lid.box('coveOn', a, y0, b, a + e, y1, d); lid.box('coveOn', c - e, y0, b, c, y1, d); for (const [p, q, u, v] of [[a, b, c, b + e + 0.02], [a, d - e - 0.02, c, d], [a, b, a + e + 0.02, d], [c - e - 0.02, b, c, d]]) lid.box('gloss', p, CEIL - 0.004, q, u, CEIL + 0.012, v, WHITE); }
      // 창
      for (const w of t.win) {
        const [x0, y0, x1, y1, s, sill, top, kind, name] = w, hz = s === 'n' || s === 's', k = s === 's' || s === 'e' ? 1 : -1, [X0, Z0, X1, Z1] = M(w), out = hz ? (k > 0 ? Z1 : Z0) : k > 0 ? X1 : X0, inn = hz ? (k > 0 ? Z0 : Z1) : k > 0 ? X0 : X1, a = hz ? X0 : Z0, b = hz ? X1 : Z1, dep = Math.abs(out - inn), back = OPP[s], room = rooms.find((r) => r.n === name);
        wall(g, room, back, inn, a, b, 0, sill); wall(lid, room, back, inn, a, b, top, CEIL); this.hit(w, -0.1, 2.7);
        for (const [y, v] of [[0, sill], [top, 2.6]]) sh.box('shade', X0, y, Z0, X1, v, Z1); slabOn(g, 'gloss', s, out, a - 0.02, b + 0.02, sill - 0.03, sill, -dep - 0.02, -0.115, '#f4eee4'); slabOn(lid, 'gloss', s, out, a, b, top, top + 0.01, -dep, -0.115, '#f4eee4');
        for (const [u, sd] of hz ? [[a, 'e'], [b, 'w']] : [[a, 's'], [b, 'n']]) { const p = out - k * 0.115, lo = Math.min(p, inn), hi = Math.max(p, inn); face(g, 'gloss', sd, u, lo, hi, sill, top, '#f4eee4'); }
        const deep = Math.min(dep - 0.008, 0.2), f = (p, q, u, v, col = '#ece2d2', d0 = -deep, d1 = -0.122) => slabOn(g, 'gloss', s, out, p, q, u, v, d0, d1, col), E = 0.05;
        if (kind === 'louver') { face(g, 'soft', back, out - k * 0.122, a, b, sill, top, '#8e9292'); for (let y = sill + 0.02; y < top - 0.05; y += 0.11) f(a, b, y, y + 0.055, '#d3d2cd', -0.168, -0.126); sh.box('shade', X0, sill, Z0, X1, top, Z1); continue; }
        f(a, b, sill, sill + E); f(a, b, top - E, top); f(a, a + E, sill, top); f(b - E, b, sill, top); const wide = b - a > 2.2, mids = wide ? [0.36, 0.64] : [0.5]; for (const m of mids) { const u = a + (b - a) * m; f(u - 0.035, u + 0.035, sill, top); f(u + (m > 0.5 ? 0.012 : -0.024), u + (m > 0.5 ? 0.024 : -0.012), 1.05, 1.25, '#b9b4aa', -deep - 0.018, -deep); }
        g.box('clear', ...(hz ? [a + E, sill + E, out - k * 0.16 - 0.003, b - E, top - E, out - k * 0.16 + 0.003] : [out - k * 0.16 - 0.003, sill + E, a + E, out - k * 0.16 + 0.003, top - E, b - E]), '#ffffff');
        if (kind === 'big') for (let u = a + 0.06; u < b - 0.03; u += 0.115) slabOn(g, 'metal', s, out, u, u + 0.014, sill + 0.08, 1.15, -0.035, -0.02, '#4c5052');
        if (opt.furn && (kind === 'big' || kind === 'mid')) this.curtain(g, back, inn - k * 0.09, a, b, kind === 'big' && wide ? 0.42 : 0.26, solid, t, hz);
      }
      // 문틀, 문 위 벽, 문턱
      for (const h of holes) {
        const { r } = h, [a, b, c, d] = M(r), hz = r[2] - r[0] > r[3] - r[1], sides = hz ? 'ns' : 'ew', near = [], e = 0.012, w = 0.055, f = 0.03; for (const s of sides) for (const q of segs(r, s, roomAt)) { near.push(q.v); wall(lid, q.v, s, ...lineOf(r, s, q), DH, CEIL); }
        sh.box('shade', a, DH, b, c, 2.6, d); const n0 = h.front && t.front.side === 'n' ? 0 : e, w0 = h.front && t.front.side === 'w' ? 0 : e;
        if (hz) { g.box('gloss', a - w, 0, b - n0, a + f, DH, d + e, TRIM); g.box('gloss', c - f, 0, b - n0, c + w, DH, d + e, TRIM); lid.box('gloss', a - w, DH - f, b - n0, c + w, DH + w, d + e, TRIM); } else { g.box('gloss', a - w0, 0, b - w, c + e, DH, b + f, TRIM); g.box('gloss', a - w0, 0, d - f, c + e, DH, d + w, TRIM); lid.box('gloss', a - w0, DH - f, b - w, c + e, DH + w, d + w, TRIM); }
        const wet = near.some((q) => q.z === 'wet'), zone = h.front ? 'entry' : wet ? null : near.find((q) => q.z !== 'live')?.z || 'live'; zone ? g.box(FLOOR[zone], a, -0.01, b, c, 0.0005, d, '#ffffff', 'nsewd') : g.box('gloss', a, 0, b, c, 0.02, d, '#ddd5c8', hz ? 'ewd' : 'nsd');
      }
      { const F2 = t.fix.midDoor, [a, b, c, d] = M(F2); g.box('gloss', a, 0, b, c, 0.004, d, '#cfc8bc', 'nsewd'); } // 현관 디딤판
      fixtures({ t, g: th, lid, opt, solid, room: roomAt, hit: (...a) => this.hit(...a) }); if (opt.furn) furnish({ t, g: th, hit: (...a) => this.hit(...a) });
      if (opt.mat) { const [a, b, c, d] = M(t.mat), n = 4, p = (d - b) / n; for (let i = 0; i < n; i++) th.rbox('soft', a, 0.002, b + i * p + 0.002, c, 0.034, b + (i + 1) * p - 0.002, 0.012, i % 2 ? '#e9e1d2' : '#f1ebdf'); }
      this.lampsOn(lid, pend);
    });
    const add = (q, o) => { const G = q.build(I, o); this.root.add(G); return G; }; add(g, { cast: false }); add(th); add(sh, { receive: false }); this.lidG = add(lid, { cast: false }); this.pendG = add(pend, { cast: false }); this.capG = add(cap, { cast: false }); this.names();
    // 디딜 바닥과 천장
    for (const r of MASS[this.info.type]) { const [a, b, c, d] = this.rect(r), [x, z] = D.toWorld(this.info.wing, (a + c) / 2, (b + d) / 2); this.S.floor(x, z, (c - a) / 2, (d - b) / 2, this.info.wing.r, this.y); this.S.local(this.info.wing, a, b, c, d, this.y + CEIL, this.y + 2.6, { ghost: true }); }
    if (opt.mat) { const [a, b, c, d] = this.rect(t.mat), [x, z] = D.toWorld(this.info.wing, (a + c) / 2, (b + d) / 2); this.S.floor(x, z, (c - a) / 2, (d - b) / 2, this.info.wing.r, this.y + 0.034); }
    this.hang(); this.mid = opt.mid ? this.sliding() : null; if (opt.fan) this.fan(); this.lid(!this.topv);
  }
  // 주름 커튼: 창 양옆
  curtain(g, side, at, a, b, w, solid, t, hz) {
    for (const [p, q] of [[a - 0.16, a - 0.16 + w], [b + 0.16 - w, b + 0.16]]) { const m = (p + q) / 2, o = [m / K + t.o[hz ? 0 : 1], at / K + t.o[hz ? 1 : 0]]; if (solid(...(hz ? o : [o[1], o[0]]))) continue; const n = Math.round(w / 0.026), P = (i) => [p + ((q - p) * i) / n, at + Math.sin(i * 1.55) * 0.024]; for (let i = 0; i < n; i++) { const [u0, v0] = P(i), [u1, v1] = P(i + 1), sg = side === 's' || side === 'e' ? 1 : -1, l = Math.hypot(u1 - u0, v1 - v0), nu = (-(v1 - v0) / l) * sg, nv = ((u1 - u0) / l) * sg, A = hz ? [u0, 0.02, v0] : [v0, 0.02, u0], B = hz ? [u1, 0.02, v1] : [v1, 0.02, u1], up = (c) => [c[0], CEIL - 0.03, c[2]], N = hz ? [nu * sg, 0, nv] : [nv, 0, nu * sg], flip = (side === 's' || side === 'w') ? 0 : 1; flip ? g.quad('fabric', B, A, up(A), up(B), N, '#efe8db', [u1, 0, u0, 0, u0, 2.2, u1, 2.2]) : g.quad('fabric', A, B, up(B), up(A), N, '#efe8db', [u0, 0, u1, 0, u1, 2.2, u0, 2.2]); } }
  }
  // ── 조명 ──
  spots() { // [x, y, 종류, 반지름, 밤 밝기, 낮에도 켜진 밝기]
    const t = this.t, L = t.label, c = t.fix.coffer, o = [[(c[0] + c[2]) / 2, (c[1] + c[3]) / 2, 'panel', 0.45, 1, 0], [...L.주방, 'bar', 0.4, 0.95, 0.5]]; for (const n of ['안방', '침실1', '침실2']) { const r = t.rooms.find((q) => q[0] === n); o.push([(r[2] + r[4]) / 2, (r[3] + r[5]) / 2, 'disc', 0.3, 0.92, 0]); }
    for (const [n, v] of [['욕실1', 0.72], ['욕실2', 0.7], ['현관', 0.62], ['드레스룸', 0.6], ['다용도실', 0.5], ['실외기실', 0.45], ['현관팬트리', 0.55], ['주방팬트리', 0.5]]) { const r = t.rooms.find((q) => q[0] === n); if (r) o.push([(r[2] + r[4]) / 2, (r[3] + r[5]) / 2, 'small', 0.14, 0.88, v]); }
    const h = t.rooms.find((q) => q[0] === '복도'), n = Math.max(2, Math.round(((h[4] - h[2]) * K) / 1.5)); for (let i = 0; i < n; i++) o.push([h[2] + ((i + 0.5) * (h[4] - h[2])) / n, (h[3] + h[5]) / 2, 'dot', 0.05, 0.85, 0.56]); return o;
  }
  lampsOn(g, p) {
    const t = this.t, y = CEIL; for (const [x, z, k] of this.spots()) { const a = (x - t.o[0]) * K, b = (z - t.o[1]) * K; if (k === 'panel') { if (this.opt.fan) continue; g.rbox('gloss', a - 0.42, y + 0.09, b - 0.42, a + 0.42, y + 0.15, b + 0.42, 0.03, WHITE); g.box('lampOn', a - 0.39, y + 0.085, b - 0.39, a + 0.39, y + 0.0902, b + 0.39, '#fffaf0', 'u'); }
      else if (k === 'bar') for (const s of [-0.42, 0.42]) g.box('lampOn', a - 0.5, y - 0.02, b + s - 0.075, a + 0.5, y, b + s + 0.075, '#fffaf0', 'u'); else if (k === 'disc') { g.cyl('gloss', a, y - 0.05, b, 0.25, 0.25, 0.05, WHITE, 36); g.cyl('lampOn', a, y - 0.053, b, 0.235, 0.235, 0.01, '#fffaf0', 36); } else if (k === 'small') g.box('lampOn', a - 0.13, y - 0.012, b - 0.13, a + 0.13, y, b + 0.13, '#fffaf0', 'u'); else { g.cyl('gloss', a, y - 0.006, b, 0.062, 0.062, 0.006, WHITE, 20); g.cyl('lampOn', a, y - 0.007, b, 0.046, 0.046, 0.004, '#fffaf0', 20); } }
    if (this.opt.furn) { const [x0, z0, x1, z1] = metre(t, t.furn.find((q) => q[0] === 'dining').slice(1, 5)), v = z1 - z0 > x1 - x0, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2; for (const s of [-0.28, 0.28]) { const x = v ? xm : xm + s, z = v ? zm + s : zm; p.cyl('metal', x, 1.62, z, 0.004, 0.004, CEIL - 1.62, '#b9ad99', 6); p.cyl('gloss', x, 1.5, z, 0.12, 0.05, 0.13, '#efe6d6', 28); p.cyl('lampOn', x, 1.497, z, 0.105, 0.105, 0.006, '#fff4df', 28); } this.pc = this.world(xm, zm); }
  }
  glow(on, lamp) { const { I } = materials(); on ? I.coveOn.color.setRGB(1.0, 0.95, 0.86) : I.coveOn.color.setScalar(0.62 - lamp * 0.4); }
  // 빛 지도 재료 (막대 안 좌표)
  light() {
    const t = this.t, o = { walls: [], soft: [], day: [], lamp: [], cove: [], open: [] }, R = (r) => this.rect(r); for (const r of [...t.walls, ...t.shafts, ...(this.opt.wall ? [t.variable] : [])]) o.walls.push(R(r)); for (const h of [...t.doors.map((d) => d.r), ...t.openings]) o.open.push(R(h));
    const F = t.fix; for (const r of [...F.counter, F.island, F.fridge.r, F.shoe.r, F.vanity.r, F.tub, ...F.closet, ...F.shelf]) o.soft.push(R(r)); if (this.opt.furn) for (const q of t.furn) if (q[0] !== 'plant') o.soft.push(R(q.slice(1, 5)));
    for (const [a, b, c, d, s, , , kind] of t.win) if (kind !== 'louver') { const m = 9, r = s === 'n' ? [a, d - m, c, d + m] : s === 's' ? [a, b - m, c, b + m] : s === 'w' ? [c - m, b, c + m, d] : [a - m, b, a + m, d]; o.day.push([...R(r), { big: 1, mid: 0.96, small: 0.8 }[kind]]); }
    for (const [x, z, , r, v, dv] of this.spots()) { const q = r / K, k = R([x - q, z - q, x + q, z + q]); o.lamp.push([...k, v]); if (dv) o.day.push([...k, dv]); } const [a, b, c, d] = F.coffer, e = 8; for (const r of [[a, b, c, b + e], [a, d - e, c, d], [a, b, a + e, d], [c - e, b, c, d]]) o.cove.push([...R(r), 1]); return o;
  }
  // ── 문 ──
  hang() {
    const { I } = materials(), t = this.t, m = this.mir ? -1 : 1; this.doors = t.doors.map(({ n, r, h, s }) => {
      const [x0, z0, x1, z1] = metre(t, r), hz = x1 - x0 > z1 - z0, W = (hz ? x1 - x0 : z1 - z0) - 0.066, a = { l: [1, 0], r: [-1, 0], t: [0, 1], b: [0, -1] }[h], b = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[s], px = hz ? (h === 'l' ? x0 + 0.033 : x1 - 0.033) : s === 'l' ? x0 : x1, pz = hz ? (s === 'u' ? z0 : z1) : h === 't' ? z0 + 0.033 : z1 - 0.033;
      const ax = a[0] * m, bx = b[0] * m, be = Math.atan2(-a[1], ax), zs = Math.sign(bx * Math.sin(be) + b[1] * Math.cos(be)), sg = Math.sign(bx * a[1] - b[1] * ax), g = new Geo(), lo = Math.min(0, -zs * 0.038), hi = Math.max(0, -zs * 0.038);
      g.box('gloss', 0, 0.022, lo, W, DH - 0.034, hi, '#f3ecdf'); for (const z of [lo - 0.0008, hi]) g.box('gloss', W * 0.14, 0.2, z, W * 0.86, DH - 0.22, z + 0.0008, '#efe6d7'); for (const q of [-1, 1]) { const z = q > 0 ? hi : lo; g.box('metal', W - 0.085, 0.93, Math.min(z, z + q * 0.012), W - 0.035, 1.07, Math.max(z, z + q * 0.012), '#b7b0a4'); g.box('metal', W - 0.17, 0.99, Math.min(z + q * 0.03, z + q * 0.045), W - 0.05, 1.008, Math.max(z + q * 0.03, z + q * 0.045), '#b7b0a4'); g.box('metal', W - 0.066, 0.99, Math.min(z, z + q * 0.045), W - 0.052, 1.008, Math.max(z, z + q * 0.045), '#b7b0a4'); }
      const G = g.build(I); G.position.set(px * m, 0, pz); this.root.add(G); const open = this.leafs[n] ?? n !== '실외기실', [cx, cz] = this.world((x0 + x1) / 2, (z0 + z1) / 2), D1 = { n, G, be, sg, t: open ? 1 : 0, open, c: [cx, cz], b: this.hit(r, 0, 2.1) }; this.swing(D1);
      this.items.push({ p: [cx, this.y, cz], r: 1.25, text: () => `${n} 문 ${D1.open ? '닫기' : '열기'}`, act: () => { D1.open = !D1.open; this.leafs[n] = D1.open; sound.latch(); } }); return D1;
    });
  }
  swing(d) { d.G.rotation.y = d.be + d.sg * ease(d.t) * 1.52; d.b.off = d.t > 0.35; }
  // 현관 3연동 중문(옵션): 다가가면 열린다
  sliding() {
    const { I } = materials(), [x0, z0, x1, z1] = metre(this.t, this.t.fix.midDoor), W = x1 - x0, p = W / 3 + 0.03, m = this.mir ? -1 : 1, zc = (z0 + z1) / 2, q = new Geo(); q.box('metal', x0, 2.12, z0, x1, CEIL, z1, '#8d8174'); q.box('metal', x0, 0, z0, x0 + 0.03, 2.12, z1, '#8d8174'); q.box('metal', x1 - 0.03, 0, z0, x1, 2.12, z1, '#8d8174'); const fr = new THREE.Group(); q.build(I, { group: fr }); fr.scale.x = 1; if (this.mir) fr.position.x = -(x0 + x1); this.root.add(fr);
    const P = [0, 1, 2].map((i) => { const g = new Geo(), f = 0.028, c = '#8d8174', z = (i - 1) * 0.034; g.box('metal', 0, 0.01, z - 0.012, f, 2.12, z + 0.012, c); g.box('metal', p - f, 0.01, z - 0.012, p, 2.12, z + 0.012, c); g.box('metal', f, 0.01, z - 0.012, p - f, 0.05, z + 0.012, c); g.box('metal', f, 2.08, z - 0.012, p - f, 2.12, z + 0.012, c); g.box('clear', f, 0.05, z - 0.003, p - f, 2.08, z + 0.003, '#ffffff'); const G = g.build(I); G.position.set(0, 0, zc); this.root.add(G); return G; }), [cx, cz] = this.world((x0 + x1) / 2, zc);
    return { P, c: [cx, cz], t: 0, set: (k) => P.forEach((G, i) => { const u = x0 + i * (W - p) * 0.5, v = u + (x1 - p - u) * k; G.position.x = m > 0 ? v : -v - p; }) };
  }
  fan() { const { I } = materials(), c = this.t.fix.coffer, x = ((c[0] + c[2]) / 2 - this.t.o[0]) * K * (this.mir ? -1 : 1), z = ((c[1] + c[3]) / 2 - this.t.o[1]) * K, g = new Geo(), b = new Geo(), y = CEIL + 0.15; g.cyl('gloss', 0, -0.06, 0, 0.07, 0.09, 0.06, '#f1ebe0', 24); g.cyl('gloss', 0, -0.2, 0, 0.016, 0.016, 0.15, '#f1ebe0', 10); g.cyl('gloss', 0, -0.3, 0, 0.13, 0.1, 0.1, '#f1ebe0', 28); g.cyl('lampOn', 0, -0.325, 0, 0.1, 0.12, 0.026, '#fffaf0', 28); for (let i = 0; i < 3; i++) b.at(0, -0.25, 0, (i * Math.PI * 2) / 3, () => b.add('gloss', new THREE.CylinderGeometry(0.5, 0.5, 1, 28), 0.36, 0, 0, '#f4eee3', { rx: 0.13, sx: 0.56, sy: 0.012, sz: 0.16 })); const G = g.build(I, { cast: false }), B = b.build(I, { cast: false }); G.position.set(x, y, z); G.add(B); this.lidG.add(G); this.blade = B; }
  // 위에서 볼 때 방 이름
  names() { const t = this.t; this.tags = []; for (const [n, [x, z]] of Object.entries(t.label)) { const big = !/욕실|드레스|다용도|실외기|현관/.test(n), h = big ? 0.36 : 0.27, w = n.length * h * 0.74 + h * 0.7, l = label(n, w, h, { bg: 'rgba(255,255,255,.86)', fg: '#2c3438', size: 0.62, weight: 700, radius: 0.32, px: 320 }); l.material.toneMapped = false; l.material.depthTest = false; l.renderOrder = 9; l.rotation.x = -Math.PI / 2; l.position.set((x - t.o[0]) * K * (this.mir ? -1 : 1), CEIL + 0.3, (z - t.o[1]) * K); this.capG.add(l); this.tags.push(l); } }
  tagSize(px) { const k = Math.min(1.75, Math.max(1, 52 / px)); for (const l of this.tags) l.scale.setScalar(k); } // px: 1m가 화면에서 차지하는 크기. 휴대폰처럼 작게 보이면 이름표를 키운다
  tick(dt, p) {
    for (const d of this.doors) { const n = clamp(d.t + (d.open ? dt : -dt) / 0.5, 0, 1); if (n !== d.t) { d.t = n; this.swing(d); } } if (this.blade && this.opt.fan) this.blade.rotation.y -= dt * 2.6;
    const m = this.mid; if (m) { const near = Math.hypot(p.x - m.c[0], p.z - m.c[1]) < 1.25 && Math.abs(p.y - this.y) < 1.2; if (near && !m.t) sound.slide(true); m.t = clamp(m.t + (near ? dt : -dt) / 0.6, 0, 1); m.set(ease(m.t)); }
  }
  // ── 엔진이 묻는 것 ──
  set(opt, key) { this.opt = opt; if (key === 'floor') lay(opt.floor); else if (key !== 'cove') this.build(); }
  contains(p) { return p.y > this.y - 0.5 && p.y < this.y + 2.5 && inPoly(...this.px(p.x, p.z), this.t.outline); }
  room(p) { const [x, y] = this.px(p.x, p.z), r = this.rooms.find((q) => inr(q.r, x, y)); if (r) return (this.last = r.n); return this.last || '복도'; }
  lid(on) { this.topv = !on; if (this.lidG.visible !== on) this.lidG.visible = on; this.capG.visible = !on; if (!on) this.pendG.visible = false; }
  seen(c, fp) { this.pendG.visible = fp || !this.pc || Math.hypot(c.x - this.pc[0], c.z - this.pc[1]) > 1.6; } // 3인칭 카메라 바로 옆의 식탁 조명은 화면을 가려서 잠깐 숨긴다
  bounds() { const xs = this.t.outline.map((p) => (p[0] - this.t.o[0]) * K), zs = this.t.outline.map((p) => (p[1] - this.t.o[1]) * K), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), [x, z] = this.world((a + b) / 2, (c + d) / 2); return { x, z, w: b - a, d: d - c }; }
  up() { return this.out(0, -1); }
  spawn(n) { const [x, y, a] = this.t.spawn[n] || this.t.spawn.거실, [wx, wz] = this.world((x - this.t.o[0]) * K, (y - this.t.o[1]) * K), r = (a * Math.PI) / 180, [dx, dz] = this.out(Math.sin(r), -Math.cos(r)); this.last = n; return { x: wx, y: this.y, z: wz, yaw: Math.atan2(dx, -dz) }; }
  dispose() { this.clear(); this.root.removeFromParent(); }
}
