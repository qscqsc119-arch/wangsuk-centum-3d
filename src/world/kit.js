// 도형 묶기, 캔버스 무늬, 재질. 외부 3D 모델 파일은 쓰지 않고, 그림 파일은 트리 잎(assets/bough.webp) 하나뿐이다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const q = new URLSearchParams(location.search);
export const LOW = q.has('low') || (!q.has('high') && matchMedia('(pointer: coarse)').matches);
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

const cc = new Map();
export const rgb = (c) => { if (Array.isArray(c)) return c; let v = cc.get(c); if (!v) { const k = new THREE.Color(c); cc.set(c, (v = [k.r, k.g, k.b])); } return v; };
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();

const GRAIN = new Set(['fabric', 'wood', 'oak']);
// 상자·면을 재질 이름별로 모아 한 덩어리로 만든다. uv는 미터 단위.
export class Geo {
  constructor() { this.parts = new Map(); this.m = null; }
  _p(k) { let p = this.parts.get(k); if (!p) this.parts.set(k, (p = { v: [], n: [], c: [], t: [], i: [], w: [] })); return p; }
  at(x, y, z, ry = 0, fn, sx = 1) { const o = this.m, m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); if (sx !== 1) m.multiply(new THREE.Matrix4().makeScale(sx, 1, 1)); this.m = o ? o.clone().multiply(m) : m; fn(this); this.m = o; return this; }
  _push(p, pts, nrm, col, uvs, idx, w) {
    const b = p.v.length / 3, m = this.m; let flip = false;
    if (m) { _nm.getNormalMatrix(m); flip = m.determinant() < 0; }
    for (let k = 0; k < pts.length; k += 3) {
      _v.set(pts[k], pts[k + 1], pts[k + 2]); if (m) _v.applyMatrix4(m);
      p.v.push(_v.x, _v.y, _v.z);
      const o = nrm.length === 3 ? 0 : k; _n.set(nrm[o], nrm[o + 1], nrm[o + 2]); if (m) _n.applyMatrix3(_nm).normalize();
      p.n.push(_n.x, _n.y, _n.z);
      const c = col.length === 3 ? 0 : k; p.c.push(col[c], col[c + 1], col[c + 2]);
      p.w.push(w);
    }
    for (const u of uvs) p.t.push(u);
    for (let k = 0; k < idx.length; k += 3) flip ? p.i.push(b + idx[k], b + idx[k + 2], b + idx[k + 1]) : p.i.push(b + idx[k], b + idx[k + 1], b + idx[k + 2]);
  }
  // 앞에서 볼 때 반시계 방향 네 점
  quad(k, a, b, c, d, nrm, col = '#fff', uv = [0, 0, 1, 0, 1, 1, 0, 1], w = 0) { this._push(this._p(k), [...a, ...b, ...c, ...d], nrm, Array.isArray(col) && col.length > 3 ? col : rgb(col), uv, [0, 1, 2, 0, 2, 3], w); return this; }
  box(k, x0, y0, z0, x1, y1, z1, col = '#fff', skip = '', w = 0) {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return this;
    const c = rgb(col), p = this._p(k), f = (s, a, n, t) => skip.includes(s) || this._push(p, a, n, c, t, [0, 1, 2, 0, 2, 3], w);
    f('s', [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], [0, 0, 1], [x0, y0, x1, y0, x1, y1, x0, y1]);
    f('n', [x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0], [0, 0, -1], [-x1, y0, -x0, y0, -x0, y1, -x1, y1]);
    f('e', [x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1], [1, 0, 0], [-z1, y0, -z0, y0, -z0, y1, -z1, y1]);
    f('w', [x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0], [-1, 0, 0], [z0, y0, z1, y0, z1, y1, z0, y1]);
    f('u', [x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0], [0, 1, 0], [x0, -z1, x1, -z1, x1, -z0, x0, -z0]);
    f('d', [x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1], [0, -1, 0], [x0, z0, x1, z0, x1, z1, x0, z1]);
    return this;
  }
  add(k, g, x = 0, y = 0, z = 0, col = '#fff', o = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1));
    const old = this.m; this.m = old ? old.clone().multiply(m) : m;
    const pos = g.attributes.position, idx = g.index ? g.index.array : Array.from({ length: pos.count }, (_, i) => i), c = rgb(col);
    let cols = g.attributes.color ? [...g.attributes.color.array] : c; // 이미 색을 칠한 모양은 그 색 그대로
    if (o.grad) { g.computeBoundingBox(); const { min, max } = g.boundingBox, c2 = rgb(o.grad); cols = []; for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) - min.y) / (max.y - min.y || 1); cols.push(c2[0] + (c[0] - c2[0]) * t, c2[1] + (c[1] - c2[1]) * t, c2[2] + (c[2] - c2[2]) * t); } }
    this._push(this._p(k), pos.array, g.attributes.normal.array, cols, g.attributes.uv ? g.attributes.uv.array : new Float32Array(pos.count * 2), idx, o.w || 0);
    this.m = old; return this;
  }
  rbox(k, x0, y0, z0, x1, y1, z1, r = 0.03, col = '#fff', seg = 2) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, b = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), t = b.attributes.uv, n = t.count / 6;
    if (GRAIN.has(k)) for (let i = 0; i < t.count; i++) { const f = Math.floor(i / n / 2); t.setXY(i, t.getX(i) * (f ? w : d) + x0, t.getY(i) * (f === 1 ? d : h) + y0); } // 결이 있는 재질은 무늬 좌표를 미터로 맞춘다
    return this.add(k, b, x0 + w / 2, y0 + h / 2, z0 + d / 2, col);
  }
  cyl(k, x, y0, z, r0, r1, h, col = '#fff', seg = 12, o) { return this.add(k, new THREE.CylinderGeometry(r1, r0, h, seg), x, y0 + h / 2, z, col, o); }
  ball(k, x, y, z, rx, ry = rx, rz = rx, col = '#fff', o = {}) { return this.add(k, new THREE.IcosahedronGeometry(1, o.d ?? 2), x, y, z, col, { ...o, sx: rx, sy: ry, sz: rz }); }
  // 다각형을 세운 기둥. pts는 [x, z]
  prism(k, pts, y0, y1, col = '#fff', top = col, sides = true, bottom = false, topKey = k) {
    let a = 0; pts.forEach(([x, z], i) => { const [u, v] = pts[(i + 1) % pts.length]; a += x * v - u * z; });
    const P = a > 0 ? pts : [...pts].reverse(), tri = THREE.ShapeUtils.triangulateShape(P.map(([x, z]) => new THREE.Vector2(x, z)), []);
    if (sides) P.forEach(([x, z], i) => { const [u, v] = P[(i + 1) % P.length], l = Math.hypot(u - x, v - z); if (l > 1e-4) this.quad(k, [u, y0, v], [x, y0, z], [x, y1, z], [u, y1, v], [(v - z) / l, 0, -(u - x) / l], col, [0, y0, l, y0, l, y1, 0, y1]); });
    const flat = (key, y, ny, c) => { const p = this._p(key), v = [], t = [], ix = []; P.forEach(([x, z]) => { v.push(x, y, z); t.push(x, -z); }); tri.forEach(([i, j, l]) => (ny > 0 ? ix.push(i, l, j) : ix.push(i, j, l))); this._push(p, v, [0, ny, 0], rgb(c), t, ix, 0); };
    if (top) flat(topKey, y1, 1, top); if (bottom) flat(k, y0, -1, col);
    return this;
  }
  geo(k, extra) {
    const p = this.parts.get(k); if (!p) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(p.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.t, 2));
    if (extra) g.setAttribute(extra, new THREE.Float32BufferAttribute(p.w, 1));
    g.setIndex(p.v.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(p.i, 1) : new THREE.Uint16BufferAttribute(p.i, 1));
    g.computeBoundingSphere(); return g;
  }
  build(mats, { cast = true, receive = true, group = new THREE.Group() } = {}) {
    for (const k of this.parts.keys()) { const mt = mats[k]; if (!mt) throw new Error('재질 없음: ' + k); const o = new THREE.Mesh(this.geo(k), mt); o.castShadow = cast && !mt.noCast; o.receiveShadow = receive && !mt.isMeshBasicMaterial; o.name = k; group.add(o); }
    return group;
  }
}
export const dispose = (o) => { o.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material?.own) { c.material.map?.dispose(); c.material.dispose(); } }); o.removeFromParent(); };

// ── 캔버스 무늬 ──
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: false }), w, h); return c; }
export function tex(c, sw = 1, sh = sw, repeat = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / sw, 1 / sh); } t.anisotropy = LOW ? 4 : 8; return t; }
let grain;
export function mottle(g, w, h, a = 0.08, cells = 24, seed = 1) { // 은은한 얼룩
  const r = rng(seed), c = canvas(cells, cells, (x) => { const d = x.createImageData(cells, cells); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); });
  g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'soft-light'; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); g.restore();
}
export function speckle(g, w, h, a = 0.06, seed = 3) {
  grain ||= canvas(256, 256, (x) => { const r = rng(seed), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); });
  g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, w, h); g.restore();
}
const shade = (hex, k) => { const c = new THREE.Color(hex), h = {}; c.getHSL(h); return '#' + c.setHSL(h.h, h.s, Math.min(1, Math.max(0, h.l + k))).getHexString(); };
// fin: 매끈한 면에 비칠 때 쓰는 그림. 빨강·초록은 판의 기울기, 파랑은 윤기(이음줄은 윤기가 없다)
const finish = (t, W, H, draw) => { const f = (t.fin = tex(canvas(W, H, (g) => { g.fillStyle = 'rgb(128,128,235)'; g.fillRect(0, 0, W, H); draw(g); }))); f.colorSpace = THREE.NoColorSpace; return t; };
const tilt = (r, k) => `rgb(${128 + (r() - 0.5) * k},${128 + (r() - 0.5) * k},${215 + r() * 40})`;
function planks(w, l, base, rows, off, { joint = 0.13, vary = 0.035, grainA = 0.05, seed = 5 } = {}) { // w·l 미터
  const W = 1024, sx = W / (l * 2), H = Math.round(w * rows * sx), each = (fn) => { for (let i = 0; i < rows; i++) for (let j = -1; j < 3; j++) fn((j + (i * off) % 1) * l * sx, i * w * sx, l * sx, w * sx, rng(seed + i * 31 + ((j + 4) % 2) * 7)); };
  const t = tex(canvas(W, H, (g) => {
    each((x, y, pw, ph, s) => {
      const d = (s() - 0.5) * 2 * vary, ink = (a) => (s() < 0.62 ? `rgba(120,95,65,${a})` : `rgba(255,252,244,${a * 1.3})`), n = Math.round(ph / 2.2);
      g.fillStyle = shade(base, d); g.fillRect(x, y, pw, ph); g.save(); g.beginPath(); g.rect(x, y, pw, ph); g.clip();
      const ln = (lw, a, amp) => { g.strokeStyle = ink(a); g.lineWidth = lw; const yy = y + s() * ph; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + pw * 0.3, yy + (s() - 0.5) * amp, x + pw * 0.7, yy + (s() - 0.5) * amp, x + pw, yy + (s() - 0.5) * amp * 0.5); g.stroke(); };
      for (let k = 0; k < 5; k++) ln(ph * (0.08 + s() * 0.2), grainA * 0.55, ph * 0.3); for (let k = 0; k < n; k++) ln(0.5 + s() * 1.1, grainA * (0.5 + s()), 9);
      if (s() < 0.5) { const cx = x + pw * (0.15 + s() * 0.7), cy = y + ph * (0.35 + s() * 0.3), q = s() < 0.5 ? -1 : 1; g.lineWidth = 1.1; for (let k = 1; k < 8; k++) { const e = pw * (0.03 + 0.035 * k), v = ph * 0.062 * k; g.strokeStyle = `rgba(120,95,65,${grainA * (1.5 - k * 0.12)})`; g.beginPath(); g.moveTo(cx + q * pw, cy - v * 1.25); g.bezierCurveTo(cx + q * pw * 0.35, cy - v * 1.1, cx - q * e, cy - v * 0.55, cx - q * e, cy); g.bezierCurveTo(cx - q * e, cy + v * 0.55, cx + q * pw * 0.35, cy + v * 1.1, cx + q * pw, cy + v * 1.25); g.stroke(); } }
      g.restore(); g.strokeStyle = `rgba(90,75,58,${joint * 2})`; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, pw, ph);
    });
    speckle(g, W, H, 0.05);
  }), l * 2, w * rows);
  return finish(t, W, H, (g) => each((x, y, pw, ph, s) => {
    g.fillStyle = tilt(s, 120); g.fillRect(x, y, pw, ph); g.save(); g.beginPath(); g.rect(x, y, pw, ph); g.clip();
    for (let k = 0; k < ph / 3; k++) { g.fillStyle = `rgba(128,${s() < 0.5 ? 40 : 216},${150 + s() * 90},${0.06 + s() * 0.12})`; g.fillRect(x + s() * pw * 0.5, y + s() * ph, pw * (0.2 + s() * 0.8), 1 + s() * 2); }
    g.restore(); if (joint) { g.strokeStyle = 'rgba(128,128,20,.85)'; g.lineWidth = 1.6; g.strokeRect(x + 0.5, y + 0.5, pw, ph); }
  }));
}
// 대리석 결: 작은 그림에 그려 크게 늘려서 부드럽게 번지게 한다
function marble(r, n, a = 1) {
  return canvas(72, 120, (g, W, H) => { const t = (r() - 0.5) * 1.1; for (let k = 0; k < n * 3; k++) { const y = r() * H * 1.4 - H * 0.2, d = r() < 0.6; g.strokeStyle = d ? `rgba(168,152,130,${a * (0.04 + r() * 0.1)})` : `rgba(255,255,255,${0.1 + r() * 0.2})`; g.lineWidth = 0.6 + r() * r() * 9; g.beginPath(); g.moveTo(-4, y); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y + x * t + Math.sin(x * 0.09 + y) * 4 + (r() - 0.5) * 5); g.stroke(); } });
}
function tiles(w, h, base, nx, ny, { joint = 'rgba(120,115,108,.4)', jw = 1.5, vary = 0.015, vein = 0, soft = 1, px = 1024, seed = 9 } = {}) {
  const W = px, s = W / (w * nx), H = Math.round(h * ny * s), lines = (g) => { for (let i = 0; i <= nx; i++) { g.beginPath(); g.moveTo(i * w * s, 0); g.lineTo(i * w * s, H); g.stroke(); } for (let j = 0; j <= ny; j++) { g.beginPath(); g.moveTo(0, j * h * s); g.lineTo(W, j * h * s); g.stroke(); } };
  const t = tex(canvas(W, H, (g) => {
    const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = i * w * s, y = j * h * s, a = w * s, b = h * s; g.fillStyle = shade(base, (r() - 0.5) * 2 * vary); g.fillRect(x, y, a, b);
      g.save(); g.beginPath(); g.rect(x, y, a, b); g.clip();
      if (vein) g.drawImage(marble(r, vein, soft), x, y, a, b);
      g.restore();
    }
    mottle(g, W, H, 0.35, 14, seed); speckle(g, W, H, 0.05);
    g.strokeStyle = joint; g.lineWidth = jw * 2; lines(g);
  }), w * nx, h * ny);
  return finish(t, W, H, (g) => { const r = rng(seed + 1); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { g.fillStyle = tilt(r, 34); g.fillRect(i * w * s, j * h * s, w * s, h * s); } g.strokeStyle = 'rgb(128,128,20)'; g.lineWidth = jw * 2; lines(g); });
}
export const plain = (base, a = 0.06, sz = 1) => tex(canvas(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); mottle(g, w, h, a * 2, 10); speckle(g, w, h, a); }), sz);
// 한 방향 결: up이면 세로(시트판넬), 아니면 가로(세라믹타일). joint는 이음줄 간격(m)
const streaks = (base, up, { sz = 2.4, joint = 0, ink = '140,122,98', a = 0.1, seed = 7 } = {}) => tex(canvas(1024, 1024, (g, S) => {
  const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, S, S); g.save(); if (up) { g.translate(S, 0); g.rotate(Math.PI / 2); }
  for (let i = 0; i < 420; i++) { const y = r() * S, dark = r() < 0.62, h = up ? 1 + r() * 3 : 1 + r() * r() * 26, w = S * (0.3 + r() * 0.9), x = r() * S; g.fillStyle = `rgba(${dark ? ink : '255,255,255'},${(up ? 0.3 : 0.55) * a * (0.3 + r())})`; for (const o of [0, -S]) g.fillRect(x + o, y, w, h); }
  g.restore(); speckle(g, S, S, 0.05); if (joint) { g.fillStyle = 'rgba(120,108,90,.42)'; for (let u = 0; u < sz; u += joint) g.fillRect((u / sz) * S, 0, 2, S); }
}), sz);
const stone = (base) => tex(canvas(512, 512, (g, S) => { const r = rng(61); g.fillStyle = base; g.fillRect(0, 0, S, S); mottle(g, S, S, 0.22, 7, 5); mottle(g, S, S, 0.22, 26, 8); mottle(g, S, S, 0.2, 90, 11); for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,253,246,.16)' : 'rgba(92,88,76,.1)'; g.beginPath(); g.ellipse(r() * S, r() * S, 1 + r() * 7, 1 + r() * 3, r() * 3, 0, 7); g.fill(); } }), 1.3);
const slats = (base, n, a) => tex(canvas(512, 16, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); const p = W / n; for (let i = 0; i < n; i++) { g.fillStyle = `rgba(96,84,66,${a})`; g.fillRect(i * p, 0, p * 0.36, H); } }), 0.24, 1); // 가는 세로 줄무늬
const weave = (a = 0.13) => tex(canvas(512, 512, (g, S) => { const r = rng(9), n = S / 4, A = Array.from({ length: n }, () => r() * r()), B = Array.from({ length: n }, () => r() * r()); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const up = (i + j) % 2, k = up ? A[j] : B[i]; g.fillStyle = `rgba(84,74,62,${a * (0.12 + k * 0.9 + r() * 0.25)})`; up ? g.fillRect(i * 4 - 1, j * 4, 6, 3) : g.fillRect(i * 4, j * 4 - 1, 3, 6); } mottle(g, S, S, 0.12, 18, 4); }), 0.5); // 굵기가 고르지 않은 실로 짠 천
// 바닥 규격·색은 마감재리스트 1쪽 사진 평균값
export const FLOORS = {
  basic: () => planks(0.095, 0.8, '#e2ddce', 10, 0.37),
  vinyl: () => planks(0.19, 1.2, '#e6e1d3', 8, 0.43, { joint: 0.05, vary: 0.016, seed: 14 }),
  wide: () => planks(0.165, 1.2, '#e9e3d5', 8, 0.35, { seed: 21, grainA: 0.06 }),
  stone: () => tiles(0.45, 0.9, '#dedad2', 4, 2, { vary: 0.012, joint: 'rgba(150,144,134,.55)', jw: 1 }),
};

// ── 실내 조명: 평면에서 빛이 퍼지는 정도를 미리 계산해 한 장의 그림으로 쓴다 (light.js) ──
const u = (value) => ({ value });
export const U = { plan: u(null), planM: u(new THREE.Matrix3()), day: u(new THREE.Color(1, 1, 1)), lamp: u(new THREE.Color(0, 0, 0)), cove: u(new THREE.Color(0, 0, 0)), fy: u(0), fh: u(2.3), tx: u(1 / 200), inside: u(0), near: u(0), veil: u(0), cut: u(0), night: u(0), time: u(0), snow: u(0), snowT: u(null), noise: u(null), pit: u(new THREE.Vector4()), glow: u(new THREE.Color(0, 0, 0)), lampT: u(null), fest: u(0), px: u(1), room: u(null), roomA: u(new THREE.Vector4(0, 0, 1, 0)), roomB: u(new THREE.Vector4(1, 1, 0, 2.3)), roomK: u(0), roomE: u(1), glass: u(1) };
export const ROOM_PX = LOW ? 128 : 256; // glow: 밤에 밖을 걷는 캐릭터가 받는 가로등·트리 불빛, lampT: 바닥에 퍼지는 가로등 빛 그림(site.js), fest: 설날 등이 켜졌는지, px: 1m 앞의 1m가 화면에서 몇 화소인지, room*: 방 안을 둘러본 모습(room.js)과 그 방의 네모
const ON = u(1), FLAT = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); FLAT.needsUpdate = true;
// 해 그림자 지도는 두 장이다: 0 단지 전체, 1 지금 있는 세대·홀 둘레(더 촘촘하게). 재질마다 한 장만 쓴다. 2는 캐릭터처럼 자리에 따라 바뀌는 것
{
  const C = THREE.ShaderChunk, s = C.lights_fragment_begin, a = s.indexOf('directionalLight = directionalLights[ i ];'), b = s.indexOf('RE_Direct(', a), e = s.indexOf(';', b) + 1; if (a < 0 || b < 0) throw new Error('three.js 조명 코드가 바뀌었어요');
  C.lights_fragment_begin = `#ifndef SUN_PICK\n#define SUN_PICK 0\n#endif\n${s.slice(0, a)}\n#if SUN_PICK == 2 || UNROLLED_LOOP_INDEX == SUN_PICK\n${s.slice(a, b)}\n#if SUN_PICK == 2\n directLight.color *= abs(uNear - float(UNROLLED_LOOP_INDEX)) < .5 ? 1. : 0.;\n#endif\n${s.slice(b, e)}\n#endif\n${s.slice(e)}`;
}
export const planSet = () => ({ plan: u(null), planM: u(new THREE.Matrix3()), fy: u(0), fh: u(2.3), tx: u(1 / 200) });
// 방 네모 안에서 r쪽으로 나간 빛이 닿는 곳을 찾아 방 모습(room)을 읽는다. 멀리 비칠수록, 거칠수록(a) 흐리다. 담긴 그림은 화면에 낼 색이라서 톤매핑(Neutral)을 거꾸로 풀어 빛의 세기로 되돌린다
const LOOK = `uniform samplerCube uRoom; uniform vec4 uRoomA, uRoomB; uniform float uRoomK, uRoomE;
  vec3 turnIn(vec3 v) { return vec3(dot(v.xz, uRoomA.zw), v.y, dot(v.xz, vec2(-uRoomA.w, uRoomA.z))); }
  float inRoom(vec3 w, float m, out vec3 q) { q = turnIn(w - vec3(uRoomA.x, uRoomB.z + 1.25, uRoomA.y)); vec2 o = abs(q.xz) - uRoomB.xy; return uRoomK * (1. - smoothstep(m, m + .18, max(o.x, o.y))); }
  vec3 look(vec3 q, vec3 r, float a) {
    vec3 hi = vec3(uRoomB.x, uRoomB.w - 1.25, uRoomB.y), lo = vec3(-uRoomB.x, -1.25, -uRoomB.y); q = clamp(q, lo + .01, hi - .01); r = turnIn(r);
    vec3 m = max((hi - q) / r, (lo - q) / r); float t = min(min(m.x, m.y), m.z); vec3 h = q + r * t, c = textureLod(uRoom, h, log2(max(1., ${ROOM_PX}. * a * t / length(h)))).rgb;
    c = mix(pow(c * .9478673 + .0521327, vec3(2.4)), c * .0773994, vec3(lessThanEqual(c, vec3(.04045)))); float k = min(c.r, min(c.g, c.b)); return (c + (k < .04 ? sqrt(k * .16) - k : .04)) * uRoomE;
  }`;
const roomUniforms = () => ({ uRoom: U.room, uRoomA: U.roomA, uRoomB: U.roomB, uRoomK: U.roomK, uRoomE: U.roomE });
export function indoor(mt, dynamic, X = U) { // X: 빛 지도 묶음(세대·홀은 U, 주차장은 따로)
  mt.defines = { ...mt.defines, SUN_PICK: dynamic ? 2 : X === U ? 1 : 0 }; const still = !dynamic && X === U; if (still) { mt.defines.STILL = 1; mt.fin ||= u(mt.map?.fin || FLAT); } // 재질마다 다른 것은 셰이더를 나누지 않고 값(uFin, uFuzz, uMir)으로 넘긴다. 셰이더 종류가 늘면 처음 들어갈 때 멈칫한다
  mt.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uPlan: X.plan, uPlanM: X.planM, uDay: U.day, uLamp: U.lamp, uCove: U.cove, uFy: X.fy, uFh: X.fh, uTx: X.tx, uIn: dynamic ? U.inside : ON, uNear: U.near, uGlow: U.glow }, still && { ...roomUniforms(), uFin: mt.fin, uFuzz: u(mt.fuzz ? 0.3 : 0), uMir: u(mt.glint ? 1 : 0) });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vWp = (modelMatrix * wq).xyz; vWn = inverseTransformDirection(transformedNormal, viewMatrix);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec3 vWn; uniform sampler2D uPlan; uniform mat3 uPlanM; uniform vec3 uDay, uLamp, uCove, uGlow; uniform float uFy, uFh, uTx, uIn, uNear;
      #ifdef STILL
        uniform sampler2D uFin; uniform float uFuzz, uMir;
        ${LOOK}
      #endif`)
      .replace('#include <lights_fragment_maps>', `
      vec3 amb, mir = vec3(0.); float ao, keep_ = 1., mw = 0.;
      {
        vec3 wn = normalize(vWn) * (gl_FrontFacing ? 1. : -1.);
        vec2 q0 = (uPlanM * vec3(vWp.xz + wn.xz * .17, 1.)).xy;
        vec4 p = texture2D(uPlan, q0);
        vec2 e = vec2(uTx * 1.5, 0.);
        vec4 px = texture2D(uPlan, q0 + e.xy) - texture2D(uPlan, q0 - e.xy), pz = texture2D(uPlan, q0 + e.yx) - texture2D(uPlan, q0 - e.yx);
        vec2 nq = normalize((uPlanM * vec3(wn.xz, 0.)).xy + 1e-5) * length(wn.xz);
        float gd = clamp((nq.x * px.r + nq.y * pz.r) * 5., -1., 1.), gl = clamp((nq.x * px.b + nq.y * pz.b) * 5., -1., 1.);
        float h = clamp((vWp.y - uFy) / uFh, 0., 1.), flat_ = abs(wn.y);
        amb = uDay * (.5 + .6 * p.r) * (1. + .18 * gd + .03 * wn.y);
        amb += uLamp * (.10 + p.b) * (1. + .16 * gl + .10 * wn.y) * mix(1., .82 + .24 * h, 1. - flat_);
        amb += uCove * p.a * (.55 + .55 * smoothstep(.35, 1., h)) * (1. - .22 * wn.y);
        ao = mix(1. - .13 * exp(-h * 14.) - .07 * exp(-(1. - h) * 14.) - .13 * p.g, 1. - mix(.38, .10, smoothstep(.03, .16, h)) * p.g, step(.5, flat_)); // 바닥은 벽·가구 옆이 어둡고, 가구 윗면과 천장은 거의 그대로
        #ifdef STILL
          vec3 V = normalize(cameraPosition - vWp), n = wn; float rg = mix(roughnessFactor, .02, uMir);
          #ifdef USE_MAP
            vec3 f = texture2D(uFin, vMapUv).rgb, dx = dFdx(vWp), dy = dFdy(vWp); vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv);
            n = normalize(n + (normalize(dx * uy.y - dy * ux.y + 1e-9) * (f.r - .502) + normalize(dy * ux.x - dx * uy.x + 1e-9) * (f.g - .502)) * .07); rg = mix(.85, rg, f.b);
          #endif
          amb *= 1. + uFuzz * pow(1. - clamp(abs(dot(wn, V)), 0., 1.), 3.);
          radiance = amb * .55;
          if (roughnessFactor < .6) {
            vec3 q, sum = vec3(0.); float w = inRoom(vWp, .12, q);
            #ifdef USE_ENVMAP
              radiance = w < 1. ? getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * dot(amb, vec3(.333)) * .75 : vec3(0.);
            #endif
            if (w > 0.) {
              float nv = clamp(dot(n, V), 0., 1.), a = rg * rg; vec3 tv = normalize(V - n * dot(V, n) + 1e-4);
              for (int i = 0; i < 3; i++) { vec3 r = reflect(-V, normalize(n + tv * (float(i) - 1.) * a * .8)); r -= wn * min(0., dot(r, wn) * 2.); sum += look(q, r, a * .8); }
              sum /= 3.; radiance = mix(radiance, sum, w); mw = w * .92 * uMir; mir = sum * diffuseColor.rgb; keep_ = 1. - w * (.04 + max(0., .96 - rg) * pow(1. - nv, 5.));
            }
          }
        #endif
      }
      #ifndef STILL
        #include <lights_fragment_maps>
      #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        vec3 dc = diffuseColor.rgb * keep_;
        #ifdef STANDARD
          dc *= 1. - metalnessFactor;
        #endif
        #ifndef STILL
          reflectedLight.indirectSpecular *= mix(1., dot(amb, vec3(.333)) * .75, uIn);
        #endif
        reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse + dc * uGlow, dc * amb * ao, uIn) * (1. - mw);
        reflectedLight.directDiffuse *= 1. - mw; reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mir, mw);
      }`);
  };
  mt.customProgramCacheKey = () => 'in' + (dynamic ? 1 : 0);
  return mt;
}

// 카메라 앞을 가리는 것은 가까울수록 점점이 비치게 한다. v: 비치기 시작하는 거리(U.veil 캐릭터 앞의 잎, U.cut 드론뷰 앞의 단지 밖 건물)
export const veil = (mt, v) => { mt.onBeforeCompile = (s) => { s.uniforms.uVeil = v; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uVeil;').replace('#include <color_fragment>', `#include <color_fragment>
  { float q = 1. / gl_FragCoord.w; if (q < uVeil && fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))) > smoothstep(uVeil * .62, uVeil, q)) discard; }`); }; return mt; };
// 눈: 위를 보는 면에 쌓인다. 지붕 밑과 땅속에는 쌓이지 않는다(눈 그림은 ground.js의 snowCanvas, 선큰만 땅 밑이라도 하늘이 보인다)
export const SNOW = `uniform sampler2D uSnM; uniform vec4 uPit;
  vec4 snowAt(vec3 w) { return texture2D(uSnM, (w.xz + vec2(118., 84.)) / vec2(236., 168.)); }
  float inPit(vec3 w) { vec2 d = w.xz - uPit.xy; return step(abs(dot(d, uPit.zw)), 7.7) * step(abs(dot(d, vec2(-uPit.w, uPit.z))), 5.35); }`;
const PILE = { // 쌓이는 모양: 기본은 윗면, leaf는 나무처럼 옆까지, ground는 눈 그림의 두께대로, far는 어두운 길을 비우고, hill은 먼 산
  top: 'smoothstep(.42, .78, vSn + (n - .5) * .5)', leaf: 'smoothstep(-.05, .55, vSn + (n - .5) * .9)', ground: 'smoothstep(-.17, .17, m.r + (n - .5) * 1.1 - .5)',
  far: 'smoothstep(.15, .3, dot(diffuseColor.rgb, vec3(.333)))', hill: 'mix(.35, .92, smoothstep(.36, .6, texture2D(uSnN, vSw.xz * .0045).r))',
};
export function snowy(mt, kind = 'top') {
  const was = mt.onBeforeCompile; mt.customProgramCacheKey = () => 'snow' + kind + was;
  mt.onBeforeCompile = (s, r) => {
    was.call(mt, s, r); Object.assign(s.uniforms, { uSnow: U.snow, uSnM: U.snowT, uSnN: U.noise, uPit: U.pit, uLampM: U.lampT, uDark: U.night, uFest: U.fest });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw; varying float vSn;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
      vSw = (modelMatrix * q).xyz; vSn = inverseTransformDirection(transformedNormal, viewMatrix).y; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSw; varying float vSn; uniform float uSnow, uDark, uFest; uniform sampler2D uSnN, uLampM; ${SNOW}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float pile = 0.; if (uSnow > 0.) { float n = texture2D(uSnN, vSw.xz * .083).r * .55 + texture2D(uSnN, (vSw.xz + vSw.y) * .71).r * .45; vec4 m = snowAt(vSw);
        pile = uSnow * max(inPit(vSw), step(-.6, vSw.y) * smoothstep(-.1, .1, vSw.y + .1 - m.g * 8.)) * ${PILE[kind]}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .885, .94), pile); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .96, pile);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= 1. - pile;');
    if (kind !== 'far' && kind !== 'hill') s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uDark > .01) { vec2 l = texture2D(uLampM, (vSw.xz + vec2(118., 84.)) / vec2(236., 168.)).rg; l *= l * uDark * smoothstep(-1.5, -.2, vSw.y); // 빨강: 가로등, 초록: 설날 등. 어두운 데가 층지지 않게 제곱근으로 적어 둔 값이다
        totalEmissiveRadiance += diffuseColor.rgb * ((.64 + .36 * vSn) * l.r * (1. - smoothstep(3.2, 6.6, vSw.y)) * vec3(1.05, .79, .48) + uFest * (.7 + .3 * vSn) * l.g * (1. - smoothstep(4.5, 10., vSw.y)) * vec3(.96, .7, .46)); }`);
  }; return mt;
}
// 불빛 알갱이: 등마다 둘레로 번지는 빛무리와 하얀 심. 밤에만 보인다. list: [x, y, z, 빛무리 지름(m), 심 지름(m), 색]
export function glowDots(list) {
  const g = new THREE.BufferGeometry(), at = (n, k, fn) => g.setAttribute(n, new THREE.Float32BufferAttribute(list.flatMap(fn), k)); at('position', 3, (q) => q.slice(0, 3)); at('aS', 2, (q) => [q[3], q[4]]); at('aC', 3, (q) => rgb(q[5]));
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: U.px, uDark: U.night }, vertexShader: `attribute vec3 aC; attribute vec2 aS; uniform float uPx, uDark; varying vec3 vC; varying float vK, vA;
    void main() { vec4 v = modelViewMatrix * vec4(position, 1.); v.z += aS.y; gl_Position = projectionMatrix * v; float s = uPx * aS.x / -v.z; gl_PointSize = clamp(s, 2.4, 220.); vA = uDark * min(1., s / 2.4) * smoothstep(.3, 1.6, -v.z); vK = aS.y / aS.x; vC = aC; }`,
  fragmentShader: `varying vec3 vC; varying float vK, vA; void main() { float q = length(gl_PointCoord - .5) * 2.; if (q > 1.) discard; gl_FragColor = vec4((vC * pow(1. - q, 2.7) * .62 + mix(vC, vec3(1.), .55) * smoothstep(vK, vK * .4, q)) * vA, 1.);
    #include <colorspace_fragment>
    }` })); o.renderOrder = 6; return o;
}
export const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...o });
export const basic = (o) => { const mt = new THREE.MeshBasicMaterial({ vertexColors: true, ...o }); mt.noCast = true; return mt; };
let mats;
export function materials() {
  if (mats) return mats;
  const wallTex = plain('#ffffff', 0.05, 1.3), fab = weave();
  // 실외
  const O = {
    wall: std({ roughness: 0.88 }), stone: std({ map: tiles(0.6, 0.3, '#ffffff', 4, 8, { vary: 0.045, joint: 'rgba(70,66,60,.35)', px: 512 }), roughness: 0.75 }),
    metal: std({ roughness: 0.42, metalness: 0.35 }), leaf: veil(std({ roughness: 1, envMapIntensity: 0.25 }), U.veil), rubber: std({ roughness: 0.95 }), wood: std({ map: planks(0.12, 1.6, '#ffffff', 8, 0.4, { joint: 0.2, grainA: 0.12 }), roughness: 0.8 }),
    water: std({ roughness: 0.08, metalness: 0.1 }), car: std({ roughness: 0.28, metalness: 0.25 }), glow: basic({}), lampGlow: basic({ toneMapped: true }),
    pane: new THREE.MeshStandardMaterial({ color: '#8fa9b5', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.34, depthWrite: false }),
    mass: veil(std({ map: tex(canvas(8, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 64); g.fillStyle = '#aeb6bb'; g.fillRect(0, 0, 8, 9); }), 1, 2.95), transparent: true, opacity: 0.84, envMapIntensity: 0.4 }), U.cut), massTop: veil(std({ transparent: true, opacity: 0.84, envMapIntensity: 0.4 }), U.cut), // 단지 밖 예시 건물
    shop: new THREE.MeshStandardMaterial({ color: '#7b929d', roughness: 0.07, metalness: 0.5, envMapIntensity: 1.25, emissive: '#ffdfae', emissiveIntensity: 0 }),
  };
  O.pane.noCast = O.shop.noCast = true; for (const k of ['wall', 'stone', 'metal', 'rubber', 'wood', 'car', 'massTop']) snowy(O[k]); snowy(O.leaf, 'leaf');
  // 실내
  const I = {
    paint: std({ map: wallTex }), wood: std({ map: planks(0.4, 1.2, '#ffffff', 3, 0, { joint: 0, vary: 0.012, grainA: 0.09, seed: 40 }), roughness: 0.5 }), fabric: std({ map: fab, roughness: 1 }), soft: std({ roughness: 0.95 }),
    gloss: std({ roughness: 0.28, envMapIntensity: 0.6 }), metal: std({ roughness: 0.34, metalness: 0.38, envMapIntensity: 1.2 }), mirror: new THREE.MeshStandardMaterial({ color: '#e6ebec', roughness: 0.16, metalness: 0.42, envMapIntensity: 1.3 }), bronze: new THREE.MeshStandardMaterial({ color: '#e2d6c6', roughness: 0.12, metalness: 0.3, envMapIntensity: 1.6 }),
    live: std({ roughness: 0.27, envMapIntensity: 0.5 }), bed: std({ roughness: 0.27, envMapIntensity: 0.4 }), wet: std({ map: tiles(0.3, 0.3, '#8b8681', 4, 4, { px: 512, joint: 'rgba(60,56,52,.5)' }), roughness: 0.6 }), entry: std({ map: tiles(0.6, 0.6, '#e8e3df', 2, 2, { joint: 'rgba(130,124,118,.5)' }), roughness: 0.35 }),
    tile: std({ map: tiles(0.6, 0.3, '#f1f1ee', 2, 4, { joint: 'rgba(160,160,156,.5)', jw: 1.1, vary: 0.008 }), roughness: 0.3 }), art: std({ map: tiles(0.6, 1.2, '#eeebe5', 3, 2, { vein: 5, joint: 'rgba(150,144,134,.45)', jw: 0.8 }), roughness: 0.34 }), art2: std({ map: tiles(1.2, 2.4, '#f3efeb', 2, 1, { vein: 11, soft: 0.5, joint: 'rgba(150,144,134,.35)', jw: 0.6, seed: 33 }), roughness: 0.22 }),
    lobby: std({ map: tiles(0.8, 0.8, '#eeebe5', 3, 3, { vein: 2, joint: 'rgba(150,144,134,.5)', jw: 0.8, seed: 12 }), roughness: 0.3 }), concrete: std({ map: plain('#ffffff', 0.12, 4), roughness: 0.95 }), epoxy: std({ map: plain('#ffffff', 0.05, 5), roughness: 0.42 }), glassy: std({ roughness: 0.07, envMapIntensity: 1.5 }), lampOn: basic({ toneMapped: false }), coveOn: basic({ color: new THREE.Color(1, 0.96, 0.89), toneMapped: false }), sign: basic({}),
  };
  I.mirror.vertexColors = I.bronze.vertexColors = false;
  I.mirror.glint = I.bronze.glint = true; I.fabric.fuzz = true; for (const mt of Object.values(I)) if (mt.isMeshStandardMaterial) indoor(mt); // 세대 바닥의 무늬는 unit.js가 고른 바닥재로 끼운다
  // 옵션을 골랐을 때 처음 만드는 마감. 색은 마감재리스트 사진의 평균값
  const later = {
    estone: () => std({ map: stone('#bab6a8'), roughness: 0.42 }), ceram: () => std({ map: streaks('#ebe8e2', false, { a: 0.11, ink: '150,142,128' }), roughness: 0.4 }), // 주방특화1 엔지니어드스톤, 주방특화2·홈바 세라믹타일
    sheet: () => std({ map: streaks('#f0e9dd', true, { joint: 1.2, a: 0.2 }), roughness: 0.62 }), slat: () => std({ map: slats('#efeae0', 20, 0.13), roughness: 0.55 }), // 시트판넬, 현관창고 도어·가구판넬
  };
  for (const [k, make] of Object.entries(later)) { let v; Object.defineProperty(I, k, { get: () => (v ||= indoor(make())) }); }
  I.satin = indoor(new THREE.MeshStandardMaterial({ color: '#c3b39a', roughness: 0.3, transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide })); // 현관 중문 브론즈 사틴유리
  I.reed = indoor(new THREE.MeshStandardMaterial({ color: '#e3e8ea', map: slats('#ffffff', 24, 0.2), roughness: 0.35, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide })); // 드레스룸 패턴유리
  for (const k of ['satin', 'reed']) { I[k].noCast = true; I[k].defines.SUN_PICK = 1; }
  I.clear = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }); I.clear.noCast = true;
  I.frost = new THREE.MeshStandardMaterial({ color: '#f4f7f7', roughness: 0.5, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }); I.frost.noCast = true;
  I.sheer = new THREE.MeshBasicMaterial({ color: '#fbf8f1', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }); I.sheer.noCast = true;
  I.clear.defines.SUN_PICK = I.frost.defines.SUN_PICK = 1;
  I.clear.onBeforeCompile = (s) => { // 창유리: 비스듬히 볼수록, 밖이 어두울수록 방 안이 비친다
    Object.assign(s.uniforms, roomUniforms(), { uGlass: U.glass }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = inverseTransformDirection(transformedNormal, viewMatrix);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp, vWn; uniform float uGlass;\n${LOOK}`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      { vec3 q, V = normalize(cameraPosition - vWp), n = normalize(vWn); n *= sign(dot(n, V)); float w = inRoom(vWp, .4, q) * uGlass;
        if (w > 0.) { float f = w * (.075 + .925 * pow(1. - clamp(dot(n, V), 0., 1.), 5.)), a = f + gl_FragColor.a * (1. - f); gl_FragColor = vec4(mix(gl_FragColor.rgb * gl_FragColor.a, min(look(q, reflect(-V, n), .004), vec3(1.15)), f) / a, a); } }`); }; I.cap = basic({}); I.cap.toneMapped = false; // 위에서 볼 때 벽 윗면
  I.shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // 화면에는 안 보이고 해 그림자만 만드는 벽·천장
  return (mats = { O, I });
}
// 글자판
export function label(text, w, h, { bg = '#ffffff', fg = '#2a3033', size = 0.6, weight = 700, px = 512, radius = 0, sub, border } = {}) {
  const c = canvas(px, Math.round((px * h) / w), (g, W, H) => {
    if (bg) { g.fillStyle = bg; radius && g.roundRect ? (g.beginPath(), g.roundRect(0, 0, W, H, radius * H), g.fill()) : g.fillRect(0, 0, W, H); }
    if (border) { g.strokeStyle = border; g.lineWidth = H * 0.03; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = H * size; g.font = `${weight} ${f}px ${FONT}`;
    const tw = g.measureText(text).width; if (tw > W * 0.9) { f *= (W * 0.9) / tw; g.font = `${weight} ${f}px ${FONT}`; }
    g.fillText(text, W / 2, H * (sub ? 0.4 : 0.53)); if (sub) { g.font = `600 ${H * size * 0.42}px ${FONT}`; g.globalAlpha = 0.75; g.fillText(sub, W / 2, H * 0.76); }
  });
  const mt = new THREE.MeshBasicMaterial({ map: tex(c, 1, 1, false), transparent: !bg || !!radius }); mt.own = true;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); return o;
}
