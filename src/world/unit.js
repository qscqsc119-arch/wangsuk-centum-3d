// 세대 실내. 공식 평면도에서 읽은 좌표(units.js)로 벽·창·문·마감을 세우고 가구와 옵션을 얹는다.
// 세대 안 좌표: x는 평면도 오른쪽, z는 평면도 아래쪽(미터). 좌우가 바뀐 세대는 x를 뒤집는다.
import * as THREE from 'three';
import * as D from '../data/site.js';
import { planOf, K, CEIL, metre, paneAt } from '../data/units.js';
import { envOf, bayOf, solids as split, foot, kept, spin } from '../data/mine.js';
import { fitOpt } from '../data/options.js';
import { Geo, materials, dispose, label, FLOORS } from './kit.js';
import { face, slabOn, wingRect, unitMatrix, MASS } from './towers.js';
import { fixtures, furnish, piece, segs, line, IVORY } from './furniture.js';
import { roomBox } from './room.js';
import { sound } from '../sound.js';

const DH = 2.1, OPP = { n: 's', s: 'n', e: 'w', w: 'e' }, WAY = { d: 's', u: 'n', r: 'e', l: 'w' }, TRIM = '#efe7da', WHITE = '#fbfaf6', ease = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let built = 0; // 세대를 지은 횟수. 같은 집을 다시 지어도 방 비침(room.js)이 새로 담기게 한다
const FLOOR = { live: 'live', bed: 'bed', wet: 'wet', entry: 'entry' };
const FIN = { 거실: '#f3f0e9', 주방: '#f3f0e9', 복도: '#f3f0e9', 안방: '#f2ede3', 침실1: '#f4f2ec', 침실2: '#f4f2ec', 드레스룸: '#eeeae1', 현관: '#f1eee7', 현관팬트리: '#ece8df', 주방팬트리: '#ece8df', 욕실1: '#f3f2ee', 욕실2: '#e6e5e1', 다용도실: '#eeede9', 실외기실: '#e6e5e1' };
const inr = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
// 바닥재: [거실·주방·복도, 침실]
const LAY = { basic: ['basic', 'basic'], vinyl: ['vinyl', 'vinyl'], wide: ['wide', 'wide'], stone: ['stone', 'basic'], mix: ['stone', 'wide'] }, maps = {};
function lay(key) { const { I } = materials(), [a, b] = LAY[key] || LAY.basic; for (const [m, n] of [[I.live, a], [I.bed, b]]) { const first = !m.map; m.map = maps[n] ||= FLOORS[n](); m.fin.value = m.map.fin; m.roughness = n === 'stone' ? 0.2 : 0.27; if (first) m.needsUpdate = true; } }

export class UnitView {
  constructor(scene, space, dong, ln, floor, opt) {
    const info = (this.info = D.unitInfo(dong, ln)); Object.assign(this, { scene, S: space, floor, y: D.floorY(dong, floor, true), mir: info.place.m.endsWith('m'), leafs: {}, items: [] });
    this.root = new THREE.Group(); this.root.matrixAutoUpdate = false; this.root.matrix.copy(unitMatrix(info, floor, false)); scene.add(this.root); this.pick(opt); this.build();
  }
  pick(opt) { // 이 타입에 없는 옵션은 기본으로 돌리고, 고른 옵션에 맞는 평면을 쓴다
    const q = (this.opt = fitOpt(opt, this.info.type)), mine = kept[this.info.type]; this.own = q.furn && !this.edit ? mine : []; q.furn &&= !this.edit && !mine.length; // 놓아 둔 내 가구가 있으면 예시 가구 대신 그것을 세운다. 옮기는 동안(edit)에는 play/mine.js가 따로 세운다
    this.t = planOf(this.info.type, q); this.wear();
  }
  wear() { lay(this.opt.floor); } // 바닥재는 모든 세대가 같이 쓰는 재질이라, 두 집을 번갈아 그릴 때는 그릴 집의 것으로 갈아 끼운다 (play/compare.js)
  // ── 좌표 바꾸기 ──
  world(ux, uz) { return D.toWorld(this.info.wing, ...D.unitToWing(this.info.place, ux, uz)); }
  local(x, z) { return D.wingToUnit(this.info.place, ...D.toWing(this.info.wing, x, z)); }
  px(x, z) { const [a, b] = this.local(x, z); return [a / K + this.t.o[0], b / K + this.t.o[1]]; }
  dir(dx, dz) { const [a, b] = this.local(0, 0), [c, d] = this.local(dx, dz); return [c - a, d - b]; }
  out(ux, uz) { const [a, b] = this.world(0, 0), [c, d] = this.world(ux, uz); return [c - a, d - b]; }
  rect(r) { return wingRect(this.info.place, metre(this.t, r)); }
  solid(rect, y0, y1, o) { return this.S.local(this.info.wing, ...rect, this.y + y0, this.y + y1, o); }
  hit(r, y0, y1, o) { this.blocks.push(...split(metre(this.t, r), y0, y1, o?.bay && bayOf(this.t))); return this.solid(this.rect(r), y0, y1); } // 내 가구가 부딪히는 자리(blocks)로도 적어 둔다
  env() { return envOf(this.t, this.opt, this.rooms, this.blocks); }
  // 반사에 쓰는 지금 방의 네모. 거실과 주방은 트여 있어서 하나로 보고, 두 칸으로 나뉜 방은 큰 칸을 쓴다
  box() {
    const n = this.last || '거실', ldk = /^(거실|주방)$/.test(n), L = this.rooms.filter((q) => (ldk ? /^(거실|주방)$/.test(q.n) : q.n === n)).map((q) => this.rect(q.r)); if (!L.length) return null;
    const [a, b, c, d] = ldk ? [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...L.map((r) => r[i]))) : L.sort((p, q) => (q[2] - q[0]) * (q[3] - q[1]) - (p[2] - p[0]) * (p[3] - p[1]))[0];
    return roomBox(this.info.wing, [a, b, c, d], this.y, CEIL, `${this.info.dong}|${this.info.line}|${this.floor}|${ldk ? '거실' : n}|${this.n}|${this.opt.floor}`);
  }
  // ── 짓기 ──
  clear() { for (const c of [...this.root.children]) dispose(c); this.items = []; this.blocks = []; this.slides = []; this.blade = null; this.S.h.clear(); this.S.boxes.length = this.S.surf.length = 0; }
  build() {
    this.clear(); this.n = ++built; const { t, opt } = this, { I } = materials(), M = (r) => metre(t, r), lineOf = (r, s, q) => line(t, r, s, q.a, q.b);
    const g = new Geo(), lid = new Geo(), cap = new Geo(), sh = new Geo(), th = new Geo(), solids = [...t.walls, ...t.shafts, ...(opt.wall ? [t.variable] : [])];
    const rooms = [...t.rooms, ...(opt.wall ? [] : [['침실1', 'bed', ...t.variable]])].map((r) => ({ n: r[0], z: r[1], r: r.slice(2) })); this.rooms = rooms;
    const holes = [...t.doors.map((d) => ({ d, r: d.r })), ...t.openings.map((r) => ({ r })), { r: t.front.r, front: true }];
    const solid = (x, y) => solids.some((r) => inr(r, x, y)), roomAt = (x, y) => (solid(x, y) || t.win.some((w) => inr(w, x, y)) || holes.some((h) => inr(h.r, x, y)) ? null : rooms.find((r) => inr(r.r, x, y)) || null);
    const parts = [g, lid, cap, sh, th], all = (fn) => { for (const q of parts) q.m = this.mir ? new THREE.Matrix4().makeScale(-1, 1, 1) : null; fn(); for (const q of parts) q.m = null; };
    // 벽 마감: 마감특화2는 정해진 벽에 시트판넬, 현관특화2는 현관창고 문이 있는 벽에 세로 줄무늬 가구판넬
    const near = (u, v) => Math.abs(u - v) < 0.02, pan = t.openings.find((r) => r[5] === '현관팬트리'), pi = { l: 0, u: 1, r: 2, d: 3 }[pan[4]], panAt = (pan[pi] - t.o[pi % 2]) * K;
    const sheets = opt.art === 'a2' ? t.at.sheet.map(([d, p, u, v]) => { const o = d === 'h' ? 0 : 1; return [d, (p - t.o[1 - o]) * K, (u - t.o[o]) * K, (v - t.o[o]) * K]; }) : [];
    const skin = (room, side, at, a, b) => {
      if (room.n.startsWith('욕실')) return [[a, b, 'tile']]; if (opt.entry === 'e2' && room.n === '현관' && side === WAY[pan[4]] && near(at, panAt)) return [[a, b, 'slat']];
      const d = side === 'n' || side === 's' ? 'h' : 'v', q = /^(거실|주방|복도|현관)$/.test(room.n) && sheets.find((s) => s[0] === d && near(s[1], at) && Math.min(b, s[3]) - Math.max(a, s[2]) > 0.06); if (!q) return [[a, b, 'paint']];
      const u = q[2] - a < 0.2 ? a : q[2], v = b - q[3] < 0.2 ? b : q[3]; return [[a, u, 'paint'], [u, v, 'sheet'], [v, b, 'paint']].filter(([i, j]) => j - i > 0.001);
    };
    // 방 벽 한 칸: 마감, 걸레받이, 천장 몰딩
    const wall = (G, room, side, at, a, b, y0, y1) => { for (const [p, q, k] of skin(room, side, at, a, b)) face(G, k, side, at, p, q, y0, y1, k === 'sheet' || k === 'slat' ? '#ffffff' : FIN[room.n]); if (room.z === 'wet') return; if (!y0) slabOn(G, 'gloss', side, at, a, b, 0, 0.07, 0, 0.012, '#f1eade'); if (y1 === CEIL) slabOn(lid, 'gloss', side, at, a, b, CEIL - 0.04, CEIL, 0, 0.018, WHITE); };
    all(() => {
      // 벽
      for (const r of solids) { for (const s of 'nsew') for (const q of segs(r, s, roomAt)) wall(g, q.v, s, ...lineOf(r, s, q), 0, CEIL); const [a, b, c, d] = M(r); sh.box('shade', a, 0, b, c, 2.6, d); cap.box('cap', a, CEIL, b, c, CEIL + 0.012, d, t.shafts.includes(r) ? '#8b9294' : '#454b4e', 'nsewd'); this.hit(r, -0.1, 2.7); }
      // 바닥과 천장
      const outline = t.outline.map(([x, y]) => [(x - t.o[0]) * K, (y - t.o[1]) * K]), F = t.fix, C = M(F.coffer), ceil = (a, b, c, d, y = CEIL) => lid.box('paint', a, y, b, c, y + 0.01, d, '#fbfaf7', 'nsewu');
      g.prism('paint', outline, -0.06, -0.003, '#dcd6ca', '#dcd6ca', false); sh.prism('shade', outline, -0.2, -0.02, '#fff', '#fff', true, true); sh.prism('shade', outline, 2.5, 2.75, '#fff', '#fff', true, true);
      for (const { n, z, r } of rooms) { const [a, b, c, d] = M(r); g.box(FLOOR[z], a, -0.01, b, c, 0, d, '#ffffff', 'nsewd'); if (n === '거실' && C[0] > a && C[2] < c && C[1] > b && C[3] < d) { ceil(a, b, c, C[1]); ceil(a, C[3], c, d); ceil(a, C[1], C[0], C[3]); ceil(C[2], C[1], c, C[3]); } else ceil(a, b, c, d); }
      { const [a, b, c, d] = C, h = CEIL + 0.15; ceil(a, b, c, d, h); face(lid, 'paint', 's', b, a, c, CEIL, h, WHITE); face(lid, 'paint', 'n', d, a, c, CEIL, h, WHITE); face(lid, 'paint', 'e', a, b, d, CEIL, h, WHITE); face(lid, 'paint', 'w', c, b, d, CEIL, h, WHITE); // 우물천장
        if (opt.light !== 'none') { // 조명특화: 긴 변을 따라 위아래로 비추는 상하향 라인조명 두 줄, 아트월 위 픽쳐레일 조명
          for (const z of [b + 0.116, d - 0.116]) { const x0 = a + 0.13, x1 = c - 0.13; lid.box('gloss', x0, CEIL + 0.024, z - 0.045, x1, CEIL + 0.075, z + 0.045, WHITE); lid.box('lampOn', x0 + 0.008, CEIL + 0.016, z - 0.035, x1 - 0.008, CEIL + 0.0242, z + 0.035, '#fffaf0', 'u'); lid.box('coveOn', x0 + 0.01, CEIL + 0.075, z - 0.035, x1 - 0.01, CEIL + 0.083, z + 0.035); }
          const A = F.artwall, hz = A.y !== undefined, o = hz ? 0 : 1, at = ((hz ? A.y : A.x) - t.o[1 - o]) * K, p = ((hz ? A.x0 : A.y0) - t.o[o]) * K + 0.03, q = ((hz ? A.x1 : A.y1) - t.o[o]) * K - 0.03, w = WAY[A.f]; slabOn(lid, 'gloss', w, at, p, q, CEIL - 0.022, CEIL, 0.02, 0.085, WHITE); slabOn(lid, 'coveOn', w, at, p + 0.01, q - 0.01, CEIL - 0.03, CEIL - 0.0215, 0.03, 0.075);
        } }
      // 창
      for (const w of t.win) {
        const [x0, y0, x1, y1, s, sill, top, kind, name] = w, hz = s === 'n' || s === 's', k = s === 's' || s === 'e' ? 1 : -1, [X0, Z0, X1, Z1] = M(w), out = hz ? (k > 0 ? Z1 : Z0) : k > 0 ? X1 : X0, inn = hz ? (k > 0 ? Z0 : Z1) : k > 0 ? X0 : X1, a = hz ? X0 : Z0, b = hz ? X1 : Z1, dep = Math.abs(out - inn), back = OPP[s], room = rooms.find((r) => r.n === name);
        wall(g, room, back, inn, a, b, 0, sill); wall(lid, room, back, inn, a, b, top, CEIL); this.hit(w, -0.1, 2.7);
        for (const [y, v] of [[0, sill], [top, 2.6]]) sh.box('shade', X0, y, Z0, X1, v, Z1); slabOn(g, 'gloss', s, out, a - 0.02, b + 0.02, sill - 0.03, sill, -dep - 0.02, -0.115, '#f4eee4'); slabOn(lid, 'gloss', s, out, a, b, top, top + 0.01, -dep, -0.115, '#f4eee4');
        for (const [u, sd] of hz ? [[a, 'e'], [b, 'w']] : [[a, 's'], [b, 'n']]) { const p = out - k * 0.115, lo = Math.min(p, inn), hi = Math.max(p, inn); face(g, 'gloss', sd, u, lo, hi, sill, top, '#f4eee4'); }
        const deep = Math.min(dep - 0.008, 0.2), f = (p, q, u, v, col = '#ece2d2', d0 = -deep, d1 = -0.122) => slabOn(g, 'gloss', s, out, p, q, u, v, d0, d1, col), E = 0.05;
        if (kind === 'louver') { face(g, 'soft', back, out - k * 0.122, a, b, sill, top, '#8e9292'); for (let y = sill + 0.02; y < top - 0.05; y += 0.11) f(a, b, y, y + 0.055, '#d3d2cd', -0.168, -0.126); sh.box('shade', X0, sill, Z0, X1, top, Z1); continue; }
        f(a, b, sill, sill + E); f(a, b, top - E, top); f(a, a + E, sill, top); f(b - E, b, sill, top); const u = a + (b - a) * paneAt(b - a); f(u - 0.035, u + 0.035, sill, top); f(u - 0.024, u - 0.012, 1.05, 1.25, '#b9b4aa', -deep - 0.018, -deep);
        g.box('clear', ...(hz ? [a + E, sill + E, out - k * 0.16 - 0.003, b - E, top - E, out - k * 0.16 + 0.003] : [out - k * 0.16 - 0.003, sill + E, a + E, out - k * 0.16 + 0.003, top - E, b - E]), '#ffffff');
        if (kind === 'big') for (let u = a + 0.06; u < b - 0.03; u += 0.115) slabOn(g, 'metal', s, out, u, u + 0.014, sill + 0.08, 1.15, -0.035, -0.02, '#4c5052');
        if (opt.furn && (kind === 'big' || kind === 'mid')) this.curtain(g, back, inn - k * 0.09, a, b, b - a > 2.2 ? 0.42 : 0.26, solid, t, hz);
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
      for (const q of this.own) { th.at(q.x, 0, q.z, spin(q.r), () => piece(th, q.k, q.w / 100, q.d / 100, q.h / 100)); this.solid(wingRect(this.info.place, foot(q)), 0, q.h / 100); }
      if (opt.mat) { const [a, b, c, d] = M(t.mat), n = 4, p = (d - b) / n; for (let i = 0; i < n; i++) th.rbox('soft', a, 0.002, b + i * p + 0.002, c, 0.034, b + (i + 1) * p - 0.002, 0.012, i % 2 ? '#e9e1d2' : '#f1ebdf'); }
      this.lampsOn(lid);
    });
    const add = (q, o) => { const G = q.build(I, o); this.root.add(G); return G; }; add(g, { cast: false }); add(th); add(sh, { receive: false }); this.lidG = add(lid, { cast: false }); this.capG = add(cap, { cast: false }); this.names();
    // 디딜 바닥과 천장
    for (const r of MASS[this.info.type]) { const [a, b, c, d] = this.rect(r), [x, z] = D.toWorld(this.info.wing, (a + c) / 2, (b + d) / 2); this.S.floor(x, z, (c - a) / 2, (d - b) / 2, this.info.wing.r, this.y); this.S.local(this.info.wing, a, b, c, d, this.y + CEIL, this.y + 2.6, { ghost: true }); }
    if (opt.mat) { const [a, b, c, d] = this.rect(t.mat), [x, z] = D.toWorld(this.info.wing, (a + c) / 2, (b + d) / 2); this.S.floor(x, z, (c - a) / 2, (d - b) / 2, this.info.wing.r, this.y + 0.034); }
    this.hang(); if (opt.entry !== 'none') this.slides.push(this.slider(t.fix.midDoor, 3, 1, '#8f857a', '#4c463f', 'satin')); if (t.slide) this.slides.push(this.slider(t.slide.door, t.slide.n, 0, '#b7b1a7', '#a19b91', 'reed')); if (opt.light === 'l2') this.fan(); this.lid(!this.topv);
  }
  // 주름 커튼: 창 양옆
  curtain(g, side, at, a, b, w, solid, t, hz) {
    for (const [p, q] of [[a - 0.16, a - 0.16 + w], [b + 0.16 - w, b + 0.16]]) { const m = (p + q) / 2, o = [m / K + t.o[hz ? 0 : 1], at / K + t.o[hz ? 1 : 0]]; if (solid(...(hz ? o : [o[1], o[0]]))) continue; const n = Math.round(w / 0.026), P = (i) => [p + ((q - p) * i) / n, at + Math.sin(i * 1.55) * 0.024]; for (let i = 0; i < n; i++) { const [u0, v0] = P(i), [u1, v1] = P(i + 1), sg = side === 's' || side === 'e' ? 1 : -1, l = Math.hypot(u1 - u0, v1 - v0), nu = (-(v1 - v0) / l) * sg, nv = ((u1 - u0) / l) * sg, A = hz ? [u0, 0.02, v0] : [v0, 0.02, u0], B = hz ? [u1, 0.02, v1] : [v1, 0.02, u1], up = (c) => [c[0], CEIL - 0.03, c[2]], N = hz ? [nu * sg, 0, nv] : [nv, 0, nu * sg], flip = (side === 's' || side === 'w') ? 0 : 1; flip ? g.quad('fabric', B, A, up(A), up(B), N, '#efe8db', [u1, 0, u0, 0, u0, 2.2, u1, 2.2]) : g.quad('fabric', A, B, up(B), up(A), N, '#efe8db', [u0, 0, u1, 0, u1, 2.2, u0, 2.2]); } }
  }
  // ── 조명 ──
  spots() { // [x, y, 종류, 반지름, 밤 밝기, 낮에도 켜진 밝기]
    const t = this.t, L = t.label, c = t.fix.coffer, o = [...(this.opt.light === 'none' ? [-42, 42] : []).map((d) => [(c[0] + c[2]) / 2 + d, (c[1] + c[3]) / 2, 'panel', 0.3, 1, 0]), [...L.주방, 'bar', 0.4, 0.95, 0.5]]; for (const n of ['안방', '침실1', '침실2']) { const r = t.rooms.find((q) => q[0] === n); o.push([(r[2] + r[4]) / 2, (r[3] + r[5]) / 2, 'disc', 0.3, 0.92, 0]); }
    for (const [n, v] of [['욕실1', 0.72], ['욕실2', 0.7], ['현관', 0.62], ['드레스룸', 0.6], ['다용도실', 0.5], ['실외기실', 0.45], ['현관팬트리', 0.55], ['주방팬트리', 0.5]]) { const r = t.rooms.find((q) => q[0] === n); if (r) o.push([(r[2] + r[4]) / 2, (r[3] + r[5]) / 2, 'small', 0.14, 0.88, v]); }
    const h = t.rooms.find((q) => q[0] === '복도'), n = Math.max(2, Math.round(((h[4] - h[2]) * K) / 1.5)); for (let i = 0; i < n; i++) o.push([h[2] + ((i + 0.5) * (h[4] - h[2])) / n, (h[3] + h[5]) / 2, 'dot', 0.05, 0.85, 0.56]); return o;
  }
  lampsOn(g) {
    const t = this.t, y = CEIL; for (const [x, z, k] of this.spots()) { const a = (x - t.o[0]) * K, b = (z - t.o[1]) * K; if (k === 'panel') { g.rbox('gloss', a - 0.31, y + 0.095, b - 0.31, a + 0.31, y + 0.15, b + 0.31, 0.02, WHITE); g.box('lampOn', a - 0.29, y + 0.09, b - 0.29, a + 0.29, y + 0.0952, b + 0.29, '#fffaf0', 'u'); }
      else if (k === 'bar') for (const [s, w] of [[-0.42, 0.45], [0.42, 0.3]]) { g.box('gloss', a - w - 0.02, y - 0.028, b + s - 0.16, a + w + 0.02, y, b + s + 0.16, WHITE, 'u'); g.box('lampOn', a - w, y - 0.03, b + s - 0.14, a + w, y - 0.027, b + s + 0.14, '#fffaf0', 'u'); } else if (k === 'disc') { g.cyl('gloss', a, y - 0.05, b, 0.25, 0.25, 0.05, WHITE, 36); g.cyl('lampOn', a, y - 0.053, b, 0.235, 0.235, 0.01, '#fffaf0', 36); } else if (k === 'small') g.box('lampOn', a - 0.13, y - 0.012, b - 0.13, a + 0.13, y, b + 0.13, '#fffaf0', 'u'); else { g.cyl('gloss', a, y - 0.006, b, 0.062, 0.062, 0.006, WHITE, 20); g.cyl('lampOn', a, y - 0.007, b, 0.046, 0.046, 0.004, '#fffaf0', 20); } }
    const [x0, z0, x1, z1] = metre(t, t.furn.find((q) => q[0] === 'dining').slice(1, 5)), v = z1 - z0 > x1 - x0; for (const s of [-0.3, 0.3]) { const x = (x0 + x1) / 2 + (v ? 0 : s), z = (z0 + z1) / 2 + (v ? s : 0); g.cyl('gloss', x, y - 0.12, z, 0.045, 0.045, 0.12, WHITE, 24); g.cyl('lampOn', x, y - 0.122, z, 0.034, 0.034, 0.003, '#fff4df', 20); } // 식탁등: 천장에 붙은 원통 스포트
  }
  // 빛 지도 재료 (막대 안 좌표)
  light() {
    const t = this.t, opt = this.opt, o = { walls: [], soft: [], day: [], lamp: [], cove: [], open: [] }, R = (r) => this.rect(r); for (const r of [...t.walls, ...t.shafts, ...(opt.wall ? [t.variable] : [])]) o.walls.push(R(r)); for (const h of [...t.doors.map((d) => d.r), ...t.openings]) o.open.push(R(h));
    const F = t.fix; for (const r of [...F.counter, F.island, F.fridge.r, F.shoe.r, F.tub, ...F.closet, ...F.shelf, ...(F.vanity ? [F.vanity.r] : []), ...(opt.bic ? [t.at.bic] : []), ...(opt.bar ? [t.at.bar] : [])]) o.soft.push(R(r)); if (opt.furn) for (const q of t.furn) if (q[0] !== 'plant') o.soft.push(R(q.slice(1, 5))); for (const q of this.own) o.soft.push(wingRect(this.info.place, foot(q)));
    for (const [a, b, c, d, s, , , kind] of t.win) if (kind !== 'louver') { const m = 9, r = s === 'n' ? [a, d - m, c, d + m] : s === 's' ? [a, b - m, c, b + m] : s === 'w' ? [c - m, b, c + m, d] : [a - m, b, a + m, d]; o.day.push([...R(r), { big: 1, mid: 0.96, small: 0.8 }[kind]]); }
    for (const [x, z, , r, v, dv] of this.spots()) { const q = r / K, k = R([x - q, z - q, x + q, z + q]); o.lamp.push([...k, v]); if (dv) o.day.push([...k, dv]); }
    if (opt.dress) for (const r of F.closet) { const k = R(r); o.lamp.push([...k, 0.8]); o.day.push([...k, 0.78]); } // 조명형 벽판넬의 선반 조명
    if (opt.light !== 'none') { const [a, b, c, d] = F.coffer, A = F.artwall; for (const y of [b + 9, d - 9]) { const k = R([a + 10, y - 4, c - 10, y + 4]); o.lamp.push([...k, 0.5]); o.cove.push([...k, 1]); } o.cove.push([...R(A.y !== undefined ? [A.x0, A.y, A.x1, A.y + 8] : [A.x, A.y0, A.x + 8, A.y1]), 0.9]); }
    return o;
  }
  // ── 문 ──
  hang() { // 방문은 한 짝, 드레스룸·팬트리 입구는 두 짝 가구문
    const { I } = materials(), t = this.t, m = this.mir ? -1 : 1, IN = { l: [1, 0], r: [-1, 0], t: [0, 1], b: [0, -1] }, TO = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
    this.doors = [...t.doors, ...t.openings.map(([a, b, c, d, s, n]) => ({ n, s, r: [a, b, c, d], pair: true }))].map(({ n, r, h, s, pair }) => {
      const [x0, z0, x1, z1] = metre(t, r), hz = x1 - x0 > z1 - z0, span = (hz ? x1 - x0 : z1 - z0) - 0.066, W = pair ? span / 2 - 0.0015 : span, T = pair ? 0.022 : 0.038, slat = n === '현관팬트리' && this.opt.entry === 'e2';
      const L = (pair ? (hz ? ['l', 'r'] : ['t', 'b']) : [h]).map((e) => { // e: 경첩이 붙는 쪽
        const a = IN[e], b = TO[s], px = hz ? (e === 'l' ? x0 + 0.033 : x1 - 0.033) : s === 'l' ? x0 : x1, pz = hz ? (s === 'u' ? z0 : z1) : e === 't' ? z0 + 0.033 : z1 - 0.033;
        const ax = a[0] * m, bx = b[0] * m, be = Math.atan2(-a[1], ax), zs = Math.sign(bx * Math.sin(be) + b[1] * Math.cos(be)), sg = Math.sign(bx * a[1] - b[1] * ax), g = new Geo(), lo = Math.min(0, -zs * T), hi = Math.max(0, -zs * T);
        g.box(slat ? 'slat' : 'gloss', 0, 0.022, lo, W, DH - 0.034, hi, slat ? '#ffffff' : pair ? IVORY : '#f3ecdf');
        if (pair) { const z = [0, zs * 0.02]; g.box('metal', W - 0.045, 0.92, Math.min(...z), W - 0.033, 1.12, Math.max(...z), '#b3aa9c'); } // 손잡이는 방 쪽에만
        else { for (const z of [lo - 0.0008, hi]) g.box('gloss', W * 0.14, 0.2, z, W * 0.86, DH - 0.22, z + 0.0008, '#efe6d7'); for (const q of [-1, 1]) { const z = q > 0 ? hi : lo; g.box('metal', W - 0.085, 0.93, Math.min(z, z + q * 0.012), W - 0.035, 1.07, Math.max(z, z + q * 0.012), '#b7b0a4'); g.box('metal', W - 0.17, 0.99, Math.min(z + q * 0.03, z + q * 0.045), W - 0.05, 1.008, Math.max(z + q * 0.03, z + q * 0.045), '#b7b0a4'); g.box('metal', W - 0.066, 0.99, Math.min(z, z + q * 0.045), W - 0.052, 1.008, Math.max(z, z + q * 0.045), '#b7b0a4'); } }
        const G = g.build(I); G.position.set(px * m, 0, pz); this.root.add(G); return { G, be, sg };
      });
      const open = this.leafs[n] ?? !/실외기실|현관팬트리/.test(n), [cx, cz] = this.world((x0 + x1) / 2, (z0 + z1) / 2), D1 = { n, L, t: open ? 1 : 0, open, c: [cx, cz], b: this.solid(this.rect(r), 0, 2.1) }; this.swing(D1);
      this.items.push({ p: [cx, this.y, cz], r: 1.25, text: () => `${n} 문 ${D1.open ? '닫기' : '열기'}`, act: () => { D1.open = !D1.open; this.leafs[n] = D1.open; sound.latch(); } }); return D1;
    });
  }
  swing(d) { for (const l of d.L) l.G.rotation.y = l.be + l.sg * ease(d.t) * 1.52; d.b.off = d.t > 0.35; }
  // 유리 슬라이딩 도어(현관 중문, 드레스룸특화). 3연동은 한쪽 끝(end 0 왼쪽·위쪽, 1 오른쪽·아래쪽)으로 겹치고, 한 짝짜리는 옆벽 앞으로 밀려 나간다
  slider(r, n, end, col, rail, glass) {
    const { I } = materials(), m = this.mir ? -1 : 1, [x0, z0, x1, z1] = metre(this.t, r), hz = x1 - x0 > z1 - z0, W = hz ? x1 - x0 : z1 - z0, dz = (hz ? z1 - z0 : x1 - x0) / 2, one = n === 1, p = one ? W + 0.05 : W / n + 0.03, Y = 2.2, f = 0.03, off = one ? (dz + 0.022) * m : 0, H = new THREE.Group(), q = new Geo();
    H.position.set((hz ? x0 : (x0 + x1) / 2) * m, 0, hz ? (z0 + z1) / 2 : z0); H.rotation.y = hz ? (m < 0 ? Math.PI : 0) : -Math.PI / 2; this.root.add(H); // 묶음 안에서는 언제나 x가 문을 따라간다
    if (one) q.box('metal', -W - 0.06, Y, off - 0.028, W + 0.03, CEIL, off + 0.028, rail); else { q.box('metal', 0, Y, -dz, W, CEIL, dz, rail); q.box('metal', 0, 0, -dz, f, Y, dz, col); q.box('metal', W - f, 0, -dz, W, Y, dz, col); } q.build(I, { group: H });
    const P = Array.from({ length: n }, (_, i) => { const g = new Geo(), z = one ? off : (i - (n - 1) / 2) * 0.03, y = Y - 0.04; for (const [a, b, c, d] of [[0, 0.01, f, Y], [p - f, 0.01, p, Y], [f, 0.01, p - f, 0.05], [f, y, p - f, Y]]) g.box('metal', a, b, z - 0.012, c, d, z + 0.012, col); g.quad(glass, [f, 0.05, z], [p - f, 0.05, z], [p - f, y, z], [f, y, z], [0, 0, 1], '#ffffff', [f, 0, p - f, 0, p - f, 2, f, 2]); const G = g.build(I); H.add(G); return G; });
    const set = (k) => P.forEach((G, i) => { const a = one ? -0.025 : (i * (W - p)) / (n - 1); G.position.x = a + ((one ? -W - 0.03 : end * (W - p)) - a) * k; }); set(0); return { set, c: this.world((x0 + x1) / 2, (z0 + z1) / 2), t: 0, on: false };
  }
  fan() { const { I } = materials(), c = this.t.fix.coffer, x = ((c[0] + c[2]) / 2 - this.t.o[0]) * K * (this.mir ? -1 : 1), z = ((c[1] + c[3]) / 2 - this.t.o[1]) * K, g = new Geo(), b = new Geo(), y = CEIL + 0.15; g.cyl('gloss', 0, -0.06, 0, 0.07, 0.09, 0.06, '#e9e3d9', 24); g.cyl('gloss', 0, -0.2, 0, 0.016, 0.016, 0.15, '#dcd6cb', 10); g.cyl('gloss', 0, -0.3, 0, 0.13, 0.1, 0.1, '#e9e3d9', 28); g.cyl('lampOn', 0, -0.325, 0, 0.1, 0.12, 0.026, '#fffaf0', 28); for (let i = 0; i < 3; i++) b.at(0, -0.25, 0, (i * Math.PI * 2) / 3, () => b.add('gloss', new THREE.CylinderGeometry(0.5, 0.5, 1, 28), 0.36, 0, 0, '#e4ddd1', { rx: 0.13, sx: 0.56, sy: 0.012, sz: 0.16 })); const G = g.build(I, { cast: false }), B = b.build(I, { cast: false }); G.position.set(x, y, z); G.add(B); this.lidG.add(G); this.blade = B; }
  // 위에서 볼 때 방 이름
  names() { const t = this.t; this.tags = []; for (const [n, [x, z]] of Object.entries(t.label)) { const big = !/욕실|드레스|다용도|실외기|현관/.test(n), h = big ? 0.36 : 0.27, w = n.length * h * 0.74 + h * 0.7, l = label(n, w, h, { bg: 'rgba(255,255,255,.86)', fg: '#2c3438', size: 0.62, weight: 700, radius: 0.32, px: 320 }); l.material.toneMapped = false; l.material.depthTest = false; l.renderOrder = 9; l.rotation.x = -Math.PI / 2; l.position.set((x - t.o[0]) * K * (this.mir ? -1 : 1), CEIL + 0.3, (z - t.o[1]) * K); this.capG.add(l); this.tags.push(l); } }
  tagSize(px) { const k = Math.min(1.75, Math.max(1, 52 / px)); for (const l of this.tags) l.scale.setScalar(k); } // px: 1m가 화면에서 차지하는 크기. 휴대폰처럼 작게 보이면 이름표를 키운다
  tick(dt, p) {
    for (const d of this.doors) { const n = clamp(d.t + (d.open ? dt : -dt) / 0.5, 0, 1); if (n !== d.t) { d.t = n; this.swing(d); } } if (this.blade) this.blade.rotation.y -= dt * 2.6;
    const v = this.was ? Math.hypot(p.x - this.was[0], p.z - this.was[1]) : 0; this.was = [p.x, p.z]; // 한 프레임에 걸은 거리(0.5m를 넘으면 순간이동)
    for (const s of this.slides) { const near = Math.hypot(p.x - s.c[0], p.z - s.c[1]) < 1.25 && Math.abs(p.y - this.y) < 1.2; s.on = near && (s.on || (v > 0.002 && v < 0.5)); const n = clamp(s.t + (s.on ? dt : -dt) / 0.6, 0, 1); if (n === s.t) continue; if (!s.t) sound.slide(true); s.t = n; s.set(ease(n)); } // 걸어서 다가가면 열리고 멀어지면 닫힌다
  }
  // ── 엔진이 묻는 것 ──
  set(opt, keys) { this.pick(opt); const re = keys.some((k) => k !== 'floor' && k !== 'around'); if (re) this.build(); return re; } // 다시 지었으면 true
  contains(p) { return p.y > this.y - 0.5 && p.y < this.y + 2.5 && inPoly(...this.px(p.x, p.z), this.t.outline); }
  room(p) { const [x, y] = this.px(p.x, p.z), r = this.rooms.find((q) => inr(q.r, x, y)); if (r) return (this.last = r.n); return this.last || '복도'; }
  lid(on) { this.topv = !on; if (this.lidG.visible !== on) this.lidG.visible = on; this.capG.visible = !on; }
  bounds() { const xs = this.t.outline.map((p) => (p[0] - this.t.o[0]) * K), zs = this.t.outline.map((p) => (p[1] - this.t.o[1]) * K), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), [x, z] = this.world((a + b) / 2, (c + d) / 2); return { x, z, w: b - a, d: d - c }; }
  up() { return this.out(0, -1); }
  spawn(n) { // 방에서 처음 서는 자리(방 이름) 또는 옵션이 잘 보이는 자리(고른 값 자리가 따로 있으면 그곳)
    const v = this.opt[n], S = this.t.see, q = this.t.spawn[n] || S[v === true ? n + 1 : v] || S[n] || this.t.spawn.거실, [x, y, a, pitch] = q, [wx, wz] = this.world((x - this.t.o[0]) * K, (y - this.t.o[1]) * K), r = (a * Math.PI) / 180, [dx, dz] = this.out(Math.sin(r), -Math.cos(r)); if (this.t.spawn[n]) this.last = n; return { x: wx, y: this.y, z: wz, yaw: Math.atan2(dx, -dz), pitch };
  }
  // 창밖 보기: 큰 창마다 유리 바로 안쪽에 눈을 두고(eye) 창가에 선다(x, z). 가운데 창틀이 앞을 막지 않게 한쪽 유리 앞에 선다(거실은 넓은 쪽)
  views() { const S = ['거실', '거실 옆창', '안방']; return this.t.win.filter((w) => w[7] === 'big').map((w) => ({ w, n: w[4] === 'e' ? S[1] : w[8] })).sort((a, b) => S.indexOf(a.n) - S.indexOf(b.n)); }
  view(n) {
    const L = this.views(), { w, n: name } = L.find((q) => q.n === n) || L[0], [x0, y0, x1, y1, s] = w, { o } = this.t, hz = s === 'n' || s === 's', k = s === 's' || s === 'e' ? 1 : -1, a = hz ? x0 : y0, b = hz ? x1 : y1, mid = paneAt((b - a) * K), at = a + (b - a) * (mid < 0.5 ? 2 / 3 : 0.27), face = hz ? (k > 0 ? y1 : y0) : k > 0 ? x1 : x0;
    const p = (d, u = at) => this.world(...(hz ? [(u - o[0]) * K, (face - o[1]) * K - k * d] : [(face - o[0]) * K - k * d, (u - o[1]) * K])), [dx, dz] = this.out(...(hz ? [0, k] : [k, 0])), [x, z] = p(0.67), [ex, ez] = p(0.2), [ox, oz] = p(-0.3), y = this.y + 1.55, yaw = Math.atan2(dx, -dz);
    const e = [[a, 0], [b, 0], ...[-1, 1].map((q) => [a + (b - a) * mid + (q * 0.035) / K, 0.05])].map(([u, d]) => { const [X, Z] = p(d, u), q = Math.atan2(X - ex, ez - Z) - yaw; return Math.atan2(Math.sin(q), Math.cos(q)); }); // 창틀과 벽 모서리의 방향
    return { n: name, x, z, eye: [ex, y, ez], out: { x: ox, y, z: oz }, yaw, lim: [Math.max(...e.filter((q) => q < 0)), Math.min(...e.filter((q) => q > 0))] }; // out: 창 바로 바깥, lim: 창틀에 막히지 않는 좌우 범위
  }
  dispose() { this.clear(); this.root.removeFromParent(); }
}
