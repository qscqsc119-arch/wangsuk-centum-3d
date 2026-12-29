// 4개 동 외관. 층마다 같은 모양을 인스턴싱으로 반복한다.
import * as THREE from 'three';
import facts from '../data/facts.json' with { type: 'json' };
import { UNITS, K, paneAt } from '../data/units.js';
import { DONGS, DONG_IDS, STOREY, floorY, unitInfo, unitToWing, toWorld } from '../data/site.js';
import { Geo, materials, label, tex, canvas, U, rng, LOW } from './kit.js';

export const C = { white: '#f1efea', greige: '#bcb4a9', dark: '#8f867b', stone: '#6f6a64', stone2: '#8b857c', frame: '#d9d2c4', rail: '#4c5052', slab: '#dcd8d0' };
const SIDE = { s: ['z', 1], n: ['z', -1], e: ['x', 1], w: ['x', -1] };
export function face(g, k, side, at, a, b, y0, y1, col, w = 0) {
  if (b - a < 1e-3 || y1 - y0 < 1e-3) return; const [ax, s] = SIDE[side], uv = [a, y0, b, y0, b, y1, a, y1];
  if (ax === 'z') s > 0 ? g.quad(k, [a, y0, at], [b, y0, at], [b, y1, at], [a, y1, at], [0, 0, 1], col, uv, w) : g.quad(k, [b, y0, at], [a, y0, at], [a, y1, at], [b, y1, at], [0, 0, -1], col, uv, w);
  else s > 0 ? g.quad(k, [at, y0, b], [at, y0, a], [at, y1, a], [at, y1, b], [1, 0, 0], col, uv, w) : g.quad(k, [at, y0, a], [at, y0, b], [at, y1, b], [at, y1, a], [-1, 0, 0], col, uv, w);
}
// 면을 기준으로 바깥쪽(+)·안쪽(-)으로 깊이를 준 상자
export function slabOn(g, k, side, at, a, b, y0, y1, d0, d1, col) { const [ax, s] = SIDE[side], p = at + s * d0, q = at + s * d1, lo = Math.min(p, q), hi = Math.max(p, q); ax === 'z' ? g.box(k, a, y0, lo, b, y1, hi, col) : g.box(k, lo, y0, a, hi, y1, b, col); }
export function windowOn(g, side, at, a, b, y0, y1, kind, id, depth = 0.12) {
  const [ax, s] = SIDE[side], F = 0.055;
  // 창틀 안쪽 면
  const rv = (x0, x1, yy0, yy1, n) => { const p = at, q = at - s * depth; const P = ax === 'z' ? (u, y, d) => [u, y, d] : (u, y, d) => [d, y, u]; const pts = [P(x0, yy0, p), P(x1, yy1, p), P(x1, yy1, q), P(x0, yy0, q)]; const nn = ax === 'z' ? [n[0], n[1], 0] : [0, n[1], n[0]]; const e1 = [0, 1, 2].map((i) => pts[1][i] - pts[0][i]), e2 = [0, 1, 2].map((i) => pts[2][i] - pts[0][i]); const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const ok = cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2] > 0; ok ? g.quad('wall', ...pts, nn, C.white) : g.quad('wall', pts[0], pts[3], pts[2], pts[1], nn, C.white); };
  rv(a, b, y0, y0, [0, 1]); rv(b, a, y1, y1, [0, -1]); rv(a, a, y0, y1, [1, 0]); rv(b, b, y1, y0, [-1, 0]);
  if (kind === 'louver') { face(g, 'wall', side, at - s * 0.1, a, b, y0, y1, '#5f6263'); const n = 9; for (let i = 0; i < n; i++) { const y = y0 + ((i + 0.3) * (y1 - y0)) / n; slabOn(g, 'wall', side, at, a, b, y, y + 0.05, -0.08, -0.01, '#a7a39b'); } return; }
  const f = (p, q, r, t) => slabOn(g, 'wall', side, at, p, q, r, t, -depth + 0.005, -depth + 0.07, C.frame);
  f(a, b, y0, y0 + F); f(a, b, y1 - F, y1); f(a, a + F, y0, y1); f(b - F, b, y0, y1);
  if (kind === 'big') { const m = a + (b - a) * paneAt(b - a); f(m - F / 2, m + F / 2, y0, y1); slabOn(g, 'wall', side, at, a, b, 1.14, 1.19, -0.05, 0.0, C.rail); slabOn(g, 'wall', side, at, a, b, y0 + 0.06, y0 + 0.09, -0.045, -0.01, C.rail); }
  else if (kind === 'mid') f((a + b) / 2 - F / 2, (a + b) / 2 + F / 2, y0, y1);
  face(g, 'glass', side, at - s * (depth - 0.02), a + F * 0.8, b - F * 0.8, y0 + F * 0.8, y1 - F * 0.8, '#ffffff', id);
}
// 승강로와 계단실 자리: 코어 기준 [x0, z0, x1, z1, 홀과 맞닿아 그리지 않는 면]
export const shaftRects = (c) => (c.id === 1 ? [c.near ? [-0.2, -13.95, 2.35, -8.75, 'e'] : [-2.55, -14.1, 0.05, -8.75, 'e'], [0.26, -6.55, 2.72, -0.8, 'n']] : [[-4.1, -14.45, -0.6, -12.3, ''], [-4.1, -12.3, -0.8, -8.8, ''], [1.4, -12.45, 4.1, -8.8, 'w']].map(([a, b, d, e, s]) => (c.flip ? [-d, b, -a, e, s && 'e'] : [a, b, d, e, s])));
export function shaftHit(space, w, u, [a, b, c, d, skip], y0, y1) { // 엘리베이터 쪽(홀과 맞닿은 e·w)은 비워 두고 둘레만 막는다
  const t = 0.12, hit = (x0, z0, x1, z1) => space.local(w, u + x0, z0, u + x1, z1, y0, y1); if (skip !== 'e' && skip !== 'w') return hit(a, b, c, d);
  hit(a, b, c, b + t); hit(a, d - t, c, d); skip === 'e' ? hit(a, b, a + t, d) : hit(c - t, b, c, d);
}
const TURN = (dx, dz) => (dx > 0 ? 'n' : dz > 0 ? 'e' : dx < 0 ? 's' : 'w');
const FRONT = { A: 's', B: 'se', C: 'ws' };
export const edges = (type) => { const u = UNITS[type]; return u.outline.map(([x, y], i) => { const [p, q] = u.outline[(i + 1) % u.outline.length], side = TURN(p - x, q - y), hz = side === 'n' || side === 's'; const a = hz ? Math.min(x, p) : Math.min(y, q), b = hz ? Math.max(x, p) : Math.max(y, q), at = hz ? y : x; const o = u.o, A = (v, i) => (v - o[i]) * K; const fr = u.front.r, door = u.front.side === side && Math.abs({ n: fr[1], s: fr[3], w: fr[0], e: fr[2] }[side] - at) < 2 ? [A(hz ? fr[0] : fr[1], hz ? 0 : 1), A(hz ? fr[2] : fr[3], hz ? 0 : 1)] : null; return { side, door, at: A(at, hz ? 1 : 0), a: A(a, hz ? 0 : 1), b: A(b, hz ? 0 : 1), pxAt: at, wins: u.win.filter((w) => w[4] === side && Math.abs((side === 'n' ? w[1] : side === 's' ? w[3] : side === 'w' ? w[0] : w[2]) - at) < 5 && (hz ? w[0] >= a && w[2] <= b : w[1] >= a && w[3] <= b)).map((w) => ({ a: A(hz ? w[0] : w[1], hz ? 0 : 1), b: A(hz ? w[2] : w[3], hz ? 0 : 1), y0: w[5], y1: w[6], kind: w[7], room: w[8] })).sort((p, q) => p.a - q.a) }; }); };

function facade(type, mir) {
  const g = new Geo(), H = STOREY; let id = 1;
  g.at(0, 0, 0, 0, () => {
    for (const e of edges(type)) {
      const fr = FRONT[type].includes(e.side), wall = fr ? C.greige : '#c9c2b8', col = fr ? C.dark : '#a49b90'; let t = e.a;
      for (const w of e.wins) { face(g, 'wall', e.side, e.at, t, w.a, 0, H, wall); face(g, 'wall', e.side, e.at, w.a, w.b, 0, w.y0, col); face(g, 'wall', e.side, e.at, w.a, w.b, w.y1, H, col); windowOn(g, e.side, e.at, w.a, w.b, w.y0, w.y1, w.kind, id++); t = w.b; }
      if (e.door) { face(g, 'wall', e.side, e.at, t, e.door[0], 0, H, wall); face(g, 'wall', e.side, e.at, ...e.door, 2.1, H, wall); t = e.door[1]; } // 현관문 자리는 뚫어 둔다
      face(g, 'wall', e.side, e.at, t, e.b, 0, H, wall);
      if (fr && e.b - e.a > 1.5) {
        const fins = [e.a + 0.17, ...e.wins.slice(0, -1).map((w, i) => (w.b + e.wins[i + 1].a) / 2), e.b - 0.17];
        for (const x of fins) slabOn(g, 'wall', e.side, e.at, x - 0.17, x + 0.17, 0, H, -0.01, 0.24, C.white);
        slabOn(g, 'wall', e.side, e.at, e.a, e.b, -0.17, 0.13, -0.01, 0.13, C.white);
      } else for (const [a, b] of e.door ? [[e.a, e.door[0]], [e.door[1], e.b]] : [[e.a, e.b]]) slabOn(g, 'wall', e.side, e.at, a, b, -0.05, 0.03, -0.01, 0.025, '#ddd8cf');
    }
    g.prism('wall', UNITS[type].outline.map(([x, y]) => [(x - UNITS[type].o[0]) * K, (y - UNITS[type].o[1]) * K]), -0.14, -0.12, C.slab, C.slab, false, true);
  }, mir ? -1 : 1);
  return g;
}
// 코어(계단·승강로·홀) 한 층. x는 코어 기준점에서 오른쪽, z는 앞쪽(-v)
const kindOf = (c) => (c.near ? 'near' : c.flip ? 'flip' : c.alt ? 'alt' : c.id);
function coreModule(kind) {
  const g = new Geo(), H = STOREY, w = '#d2ccc2', d = '#a49b90'; let n = 40;
  const wall = (side, at, a, b, win, col = w) => { if (!win) return face(g, 'wall', side, at, a, b, 0, H, col); face(g, 'wall', side, at, a, win[0], 0, H, col); face(g, 'wall', side, at, win[1], b, 0, H, col); face(g, 'wall', side, at, win[0], win[1], 0, win[2], d); face(g, 'wall', side, at, win[0], win[1], win[3], H, d); windowOn(g, side, at, win[0], win[1], win[2], win[3], 'mid', n++); };
  g.at(0, 0, 0, 0, () => {
  if (kind === 'near') {
    wall('s', -0.8, 0, 2.75, [0.85, 1.9, 0.9, 2.2], d); wall('w', -0.2, -13.95, -8.2, null); wall('n', -13.95, -0.2, 2.35, null); wall('w', 2.35, -17.05, -13.95, [-15.75, -14.5, 0.95, 2.15]); wall('n', -17.05, 2.35, 2.95, null);
    g.prism('wall', [[-0.2, -8.2], [0, -8.2], [0, -0.8], [2.8, -0.8], [2.8, -7.3], [4.45, -7.3], [4.45, -12.3], [5.5, -12.3], [5.5, -17.05], [2.35, -17.05], [2.35, -13.95], [-0.2, -13.95]], -0.14, -0.12, C.slab, C.slab, false, true);
  } else if (kind === 1 || kind === 'alt') {
    const top = kind === 'alt' ? -16.05 : -17.05;
    wall('s', -0.8, 0, 2.75, [0.85, 1.9, 0.9, 2.2], d); wall('w', -2.55, -14.1, -8.2, null); wall('n', -14.1, -2.55, 0.05, null); wall('w', 0.05, top, -14.1, [-15.75, -14.5, 0.95, 2.15]);
    g.prism('wall', [[-2.55, -8.2], [0, -8.2], [0, -0.8], [2.8, -0.8], [2.8, top], [0.05, top], [0.05, -14.1], [-2.55, -14.1]], -0.14, -0.12, C.slab, C.slab, false, true);
  } else {
    wall('w', -4.1, -14.45, -8.6, null); wall('n', -14.45, -4.1, -0.6, [-2.9, -1.8, 0.9, 2.2]); wall('e', -0.6, -14.45, -12.45, null); wall('n', -12.45, -0.6, 1.1, [-0.35, 0.85, 0.95, 2.15]); wall('n', -12.45, 1.1, 4.1, null); wall('e', 4.1, -12.45, -8.6, null);
    g.prism('wall', [[-4.1, -6.4], [4.1, -6.4], [4.1, -12.45], [-0.6, -12.45], [-0.6, -14.45], [-4.1, -14.45]], -0.14, -0.12, C.slab, C.slab, false, true);
  }
  }, kind === 'flip' ? -1 : 1);
  return g;
}
export const MASS = { A: [[38, 175, 183, 817], [183, 141, 785, 817], [785, 292, 889, 817], [889, 310, 1074, 817]], B: [[30, 314, 397, 758], [296, 758, 397, 839], [397, 116, 1072, 839]], C: [[37, 101, 602, 705], [602, 231, 1003, 751], [98, 705, 613, 823], [232, 823, 613, 857]] };
const PIER = {
  A: [[38, 690, 70, 817], [322, 690, 352, 817], [614, 690, 648, 817], [826, 690, 856, 817], [1042, 690, 1074, 817], [38, 175, 70, 290], [318, 141, 350, 260], [610, 141, 642, 260], [753, 141, 785, 260]],
  B: [[30, 640, 62, 758], [296, 720, 328, 839], [500, 720, 532, 839], [724, 720, 756, 839], [1040, 720, 1072, 839], [1040, 116, 1072, 240], [790, 116, 822, 240], [520, 116, 552, 240], [30, 314, 62, 430]],
  C: [[37, 101, 150, 131], [37, 340, 69, 430], [37, 620, 69, 705], [470, 101, 602, 131], [971, 231, 1003, 340], [971, 640, 1003, 751], [745, 640, 777, 751], [581, 751, 613, 857], [232, 750, 264, 857], [98, 705, 130, 823]],
};
const px = (t, r) => { const o = UNITS[t].o; return [(r[0] - o[0]) * K, (r[1] - o[1]) * K, (r[2] - o[0]) * K, (r[3] - o[1]) * K]; };
export const wingRect = (p, [x0, z0, x1, z1]) => { const a = unitToWing(p, x0, z0), b = unitToWing(p, x1, z1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
export const wingMatrix = (w) => new THREE.Matrix4().makeRotationY(-w.r).setPosition(w.x, 0, w.z);
export function unitMatrix(info, f, mirrored = true) { const p = info.place, m = wingMatrix(info.wing), l = new THREE.Matrix4(); if (p.m[0] === 'r') l.makeRotationY(Math.PI / 2); l.setPosition(p.a, floorY(info.dong, f, true), p.b); m.multiply(l); if (mirrored && p.m.endsWith('m')) m.multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); return m; }

export function buildTowers(space) {
  const { O } = materials(), root = new THREE.Group(), slots = new Map(), mass = new Map();
  // 창: 낮에는 하늘 반사, 밤에는 집집마다 다른 불빛
  const glass = new THREE.MeshStandardMaterial({ color: '#668290', roughness: 0.07, metalness: 0.45, envMapIntensity: 1.3 });
  glass.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float win; attribute float seed; varying float vR; varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = fract(sin(seed * 12.71 + win * 47.31) * 43758.5453); vH = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR; varying float vH; uniform float uNight;').replace('#include <color_fragment>', '#include <color_fragment>\n float cu = step(.52, fract(vR * 5.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .65, .61), cu * .5 * smoothstep(.2, .9, vH));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float lit = step(vR, .58) * uNight; totalEmissiveRadiance += mix(vec3(1., .74, .44), vec3(1., .9, .74), fract(vR * 7.7)) * lit * (.35 + .55 * fract(vR * 13.1)) * (.7 + .3 * smoothstep(.2, 2.2, vH));');
  };
  const inst = (g, list, name) => { // 동마다 따로 묶어서 화면 밖에 있는 동은 그리지 않는다
    const wall = g.geo('wall'), pane = g.geo('glass', 'win'), r = rng(name.length * 97 + list.length), by = {}; for (const it of list) { it.seed = r() * 100; (by[it.key.slice(0, 4)] ||= []).push(it); }
    for (const part of Object.values(by)) {
      const w = new THREE.InstancedMesh(wall, O.wall, part.length), gg = pane.clone(), gl = new THREE.InstancedMesh(gg, glass, part.length);
      part.forEach((it, i) => { w.setMatrixAt(i, it.m); gl.setMatrixAt(i, it.m); w.setColorAt(i, it.c); slots.set(it.key, { gl, i, m: it.m }); });
      gg.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from(part, (it) => it.seed), 1)); w.castShadow = w.receiveShadow = gl.castShadow = true; root.add(w, gl);
    }
  };
  const tone = (dong, f) => new THREE.Color(f <= (dong === '1701' ? 2 : 3) ? '#a19a91' : '#ffffff');
  const bag = { A0: [], A1: [], B0: [], C0: [] }, cores = { 1: [], alt: [], near: [], 2: [], flip: [] };
  const S = new Geo(), G29 = new Geo(); // 한 번만 그리는 부분: 1층, 지붕, 옥탑
  const solar = tex(canvas(256, 256, (g) => { g.fillStyle = '#c9ced2'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2; i++) { const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, '#22344c'); gr.addColorStop(1, '#2f4664'); g.fillStyle = gr; g.fillRect(4 + i * 128, 4, 120, 248); g.strokeStyle = 'rgba(190,205,222,.35)'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(4 + i * 128 + k * 20, 4); g.lineTo(4 + i * 128 + k * 20, 252); g.stroke(); } for (let k = 1; k < 12; k++) { g.beginPath(); g.moveTo(4 + i * 128, 4 + k * 20.6); g.lineTo(124 + i * 128, 4 + k * 20.6); g.stroke(); } } }), 2.2, 2.2);
  const M = { ...O, solar: new THREE.MeshStandardMaterial({ map: solar, vertexColors: true, roughness: 0.22, metalness: 0.3 }) };
  const SOLAR = { A: [[70, 330, 1050, 790]], B: [[420, 330, 1050, 815], [60, 340, 390, 735]], C: [[62, 130, 585, 680], [615, 258, 980, 728]] };

  for (const dong of DONG_IDS) {
    const D = DONGS[dong], base2 = facts.dongs[dong].base2;
    for (const line of Object.keys(D.units)) {
      const u = unitInfo(dong, line), p = u.place, wm = wingMatrix(u.wing), lounge = dong === '1702' && line <= 2, hi = lounge ? 29 : u.hi;
      for (let f = u.lo; f <= u.hi; f++) bag[u.type + (p.m.endsWith('m') ? 1 : 0)].push({ key: `${dong}-${line}-${f}`, m: unitMatrix(u, f, false), c: tone(dong, f) });
      const y0 = u.lo === 1 ? 0 : base2 - 0.35, top = floorY(dong, hi) + STOREY, poly = UNITS[u.type].outline.map(([x, y]) => unitToWing(p, (x - UNITS[u.type].o[0]) * K, (y - UNITS[u.type].o[1]) * K));
      const boxes = MASS[u.type].map((r) => wingRect(p, px(u.type, r))), use = D.first[line];
      mass.set(`${dong}-${line}`, boxes.map(([a, b, c, d]) => space.local(u.wing, a, b, c, d, use && use !== 'unit' ? 0 : y0, top + 1.1)));
      const old = S.m; S.m = wm;
      if (u.lo === 1) S.prism('stone', poly, 0, 0.3, '#9a938a', null);
      else {
        S.prism('wall', poly, base2 - 0.36, base2, C.stone2, null, true, true);
        if (use) shopfront(S, poly, base2 - 0.36);
        else for (const r of PIER[u.type]) { const [a, b, c, d] = wingRect(p, px(u.type, r)); S.box('stone', a, 0, b, c, base2 - 0.36, d, '#b9b2a8'); space.local(u.wing, a, b, c, d, 0, base2); }
      }
      if (lounge) { // 29층 스카이라운지: 자료에 있는 위치만 유리 외벽으로 표현
        const y = floorY(dong, 29); G29.m = wm; G29.prism('wall', poly, y - 0.14, y + 0.12, C.white, C.white, true, true); G29.prism('shop', poly.map((q) => shrink(q, poly, 0.12)), y + 0.12, y + 2.5, '#ffffff', null); G29.prism('wall', poly, y + 2.5, y + STOREY, C.white, C.white, true, true);
        poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.7)); for (let k = 0; k < n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; G29.box('wall', x - 0.06, y, z - 0.06, x + 0.06, y + 2.6, z + 0.06, C.white); } });
      }
      // 지붕
      S.prism('wall', poly, top - 0.16, top + 0.02, C.white, '#b9b5ad');
      poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]); S.box('wall', x0 - 0.06, top, z0 - 0.06, Math.max(x1, x0 + 0.14) + 0.06, top + 1.05, Math.max(z1, z0 + 0.14) + 0.06, C.white); });
      for (const r of SOLAR[u.type]) { const [a, b, c, d] = wingRect(p, px(u.type, r)); if (dong === '1702' && line === '2') continue; S.box('solar', a, top + 1.32, b, c, top + 1.4, d, '#ffffff'); for (const [x, z] of [[a + 0.3, b + 0.3], [c - 0.4, b + 0.3], [a + 0.3, d - 0.4], [c - 0.4, d - 0.4]]) S.box('metal', x, top, z, x + 0.1, top + 1.32, z + 0.1, '#8d9296'); }
      if (dong === '1702' && line === '2') { const [a, b, c, d] = wingRect(p, px('C', [37, 101, 602, 705])); for (let i = 0; i <= 11; i++) { const x = a + ((c - a - 0.25) * i) / 11; S.box('wall', x, top + 2.7, b, x + 0.25, top + 3.0, d, C.white); } for (const [x, z] of [[a, b], [c - 0.4, b], [a, d - 0.4], [c - 0.4, d - 0.4]]) S.box('wall', x, top, z, x + 0.4, top + 3, z + 0.4, C.white); S.box('wall', a, top + 2.6, b, c, top + 3.05, b + 0.3, C.white); S.box('wall', a, top + 2.6, d - 0.3, c, top + 3.05, d, C.white); }
      S.m = old;
    }
    for (const c of D.cores) {
      const w = D.wings[c.w], wm = wingMatrix(w), at = (y) => wm.clone().multiply(new THREE.Matrix4().makeTranslation(c.u, y, 0)), first = c.id === 2 && D.first[c.lines[0]] === 'unit';
      for (let f = 2; f <= c.top; f++) cores[kindOf(c)].push({ key: `${dong}-c${c.id}-${f}`, m: at(floorY(dong, f)), c: tone(dong, f) });
      const top = floorY(dong, c.top) + STOREY, old = S.m; S.m = at(0);
      // 1층 코어 외벽(계단·승강로)과 옥탑
      for (const [a, b, e, d, skip] of shaftRects(c)) { S.box('stone', a, 0, b, e, base2, d, '#a59e94', skip); shaftHit(space, w, c.u, [a, b, e, d, skip], 0, base2); }
      const TB = c.near ? [-0.25, -12.2, 4.5, -6.9] : c.id === 1 ? [-2.6, -14.2, 2.9, -3.6] : [-4.2, -14.5, 4.2, -5.2];
      S.box('wall', TB[0], top - 0.1, TB[1], TB[2], top + 4.7, TB[3], '#e4e1da'); S.box('wall', TB[0] - 0.12, top + 4.7, TB[1] - 0.12, TB[2] + 0.12, top + 5.0, TB[3] + 0.12, C.white); S.box('wall', TB[0] + 0.5, top + 5, TB[1] + 0.6, TB[0] + 2.4, top + 6.2, TB[1] + 3.2, '#cfcbc3');
      S.m = old;
      const c0 = Math.cos(w.r), s0 = Math.sin(w.r); // 옥탑 동 번호
      for (const [z, ry] of [[TB[3] + 0.15, 0], [TB[1] - 0.15, Math.PI]]) { const l = label(dong, 4.6, 1.9, { bg: null, fg: '#4d5254', size: 0.86, weight: 800 }), [x, zz] = toWorld(w, c.u + (TB[0] + TB[2]) / 2, z); l.position.set(x, top + 2.6, zz); l.rotation.y = -w.r + ry; root.add(l); }
      void c0; void s0;
    }
    // 측벽 동 번호: 막대 왼쪽 끝 벽 위쪽
    const L = dong === '1701' ? 4 : 5, u = unitInfo(dong, L), y = floorY(dong, u.hi) - 1.4;
    const l = label(dong, 6.4, 2.6, { bg: null, fg: '#54595b', size: 0.92, weight: 800 }), [x, z] = toWorld(u.wing, -0.06, -4.1); l.position.set(x, y, z); l.rotation.y = -u.wing.r - Math.PI / 2; root.add(l);
  }
  inst(facade('A', false), bag.A0, 'a'); inst(facade('A', true), bag.A1, 'aa'); inst(facade('B', false), bag.B0, 'bbb'); inst(facade('C', false), bag.C0, 'cccc');
  inst(coreModule(1), cores[1], 'k1'); inst(coreModule('alt'), cores.alt, 'k1a'); inst(coreModule('near'), cores.near, 'k1n'); inst(coreModule(2), cores[2], 'k22'); inst(coreModule('flip'), cores.flip, 'k2f');
  S.build(M, { group: root }); const glass29 = G29.build(M); root.add(glass29); // 29층 유리는 라운지 안에 들어가면 숨긴다
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), hidden = [];
  return {
    root,
    // 지금 들어가 있는 세대·홀은 바깥 유리를 빼서 안이 보이고 빛이 들어오게 한다
    open(keys) { for (const s of hidden.splice(0)) { s.gl.setMatrixAt(s.i, s.m); s.gl.instanceMatrix.needsUpdate = true; } for (const k of keys) { const s = slots.get(k); if (s) { s.gl.setMatrixAt(s.i, zero); s.gl.instanceMatrix.needsUpdate = true; hidden.push(s); } } },
    solid(unitKey) { for (const [k, a] of mass) for (const b of a) b.off = !!unitKey?.includes(k); }, lounge(on) { glass29.visible = on; },
  };
}
const shrink = ([x, z], poly, d) => { let cx = 0, cz = 0; for (const p of poly) { cx += p[0] / poly.length; cz += p[1] / poly.length; } const l = Math.hypot(cx - x, cz - z); return [x + ((cx - x) * d) / l, z + ((cz - z) * d) / l]; };
// 1층 부대시설: 기단 + 유리 + 기둥살(바깥으로는 2cm만 나온다. 더 나오면 옆 홀의 벽을 뚫는다)
export function shopfront(g, poly, h, { base = 0.32, stone = '#b9b2a8', band = '#e8e5de' } = {}) {
  const gh = Math.min(h - 0.5, 3.0), cw = poly.reduce((s, a, i) => { const b = poly[(i + 1) % poly.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0;
  g.prism('stone', poly, 0, base, stone, null); g.prism('shop', poly.map((q) => shrink(q, poly, 0.1)), base, gh, '#ffffff', null); g.prism('wall', poly, gh, h, band, band, true, true);
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.55)), r = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let k = 0; k <= n; k++) g.at(a[0] + ((b[0] - a[0]) * k) / n, 0, a[1] + ((b[1] - a[1]) * k) / n, -r, (q) => q.box('metal', -0.025, base, cw ? -0.02 : -0.06, 0.025, gh, cw ? 0.06 : 0.02, '#5a5f61')); });
}
