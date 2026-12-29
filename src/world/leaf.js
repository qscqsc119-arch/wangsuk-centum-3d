// 잎이 보이는 나무: 덩어리 속은 어두운 잎으로 채우고, 겉에 잎 다발 그림을 여러 장 세운다. 다발은 보는 쪽으로 얼굴을 돌리고 바람에 살랑인다
// 빛은 다발이 아니라 덩어리의 둥근 모양대로 받아서 한 그루가 부드럽게 보인다. 그루마다 그리기 한 번인 것은 그대로다(nature.js의 plant)
import * as THREE from 'three';
import { LOW, U, canvas, rng, snowy, veil } from './kit.js';

const W = 3, H = 2, N = LOW ? 256 : 512, TAU = Math.PI * 2, { sin, cos, abs, max, sqrt } = Math;
export const CELL = { broad: 0, pine: 1, bloom: 2, bush: 3, deep: 4, bark: 5 };

// 잎 그림 한 장(칸 여섯). 색은 나무마다 다르므로 밝기만 그린다
const sheet = () => canvas(W * N, H * N, (g) => {
  const r = rng(77), grey = (v) => { v = Math.round(v); return `rgb(${v},${v},${v})`; };
  const cell = (i, fn) => { g.save(); g.scale(N / 512, N / 512); g.translate((i % W) * 512 + 256, Math.floor(i / W) * 512 + 256); g.beginPath(); g.rect(-256, -256, 512, 512); g.clip(); fn(); g.restore(); };
  const leaf = (x, y, a, l, w, v) => { g.save(); g.translate(x, y); g.rotate(a); for (const s of [-1, 1]) { g.fillStyle = grey(v * (s < 0 ? 1 : 0.86)); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.42, s * w, l, 0); g.lineTo(0, 0); g.fill(); } g.restore(); };
  const spray = (x, y, a, len, l, w, v, gap) => { g.strokeStyle = grey(v * 0.55); g.lineWidth = w * 0.22; g.beginPath(); g.moveTo(x, y); const bend = (r() - 0.5) * 0.9, at = (t) => [x + cos(a + bend * t) * len * t, y + sin(a + bend * t) * len * t]; for (let t = 0.2; t <= 1; t += 0.2) g.lineTo(...at(t)); g.stroke(); for (let d = gap, s = 1; d < len; d += gap, s = -s) { const [u, q] = at(d / len); leaf(u, q, a + bend + s * (0.7 + r() * 0.5), l * (0.8 + r() * 0.4), w, v * (0.84 + r() * 0.3)); } leaf(...at(1), a + bend, l * 1.1, w, v * 1.08); };
  const sprays = (n, R, len, l, w, lo, hi, gap) => { for (let i = 0; i < n; i++) { const q = i / n, a = i * 2.39996 + r(), d = R * sqrt(r()); spray(cos(a) * d, sin(a) * d, a + (r() - 0.5) * 1.7, len * (0.75 + r() * 0.4), l, w, lo + (hi - lo) * q, gap); } };
  cell(CELL.broad, () => sprays(LOW ? 26 : 34, 118, 118, 50, 15, 105, 235, 19));
  cell(CELL.bush, () => sprays(LOW ? 60 : 84, 168, 62, 26, 8.5, 95, 235, 11));
  cell(CELL.pine, () => { for (let i = 0; i < 40; i++) { const q = i / 40, a = i * 2.39996, d = 165 * sqrt(r()), x = cos(a) * d, y = sin(a) * d * 0.72 + 26; g.lineCap = 'round'; for (let k = 0; k < 30; k++) { const b = -P2 + (r() - 0.5) * 3.5, l = 50 + r() * 34; g.strokeStyle = grey((90 + 140 * q) * (0.8 + r() * 0.35)); g.lineWidth = LOW ? 4.6 : 3.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(b) * l, y + sin(b) * l); g.stroke(); } } });
  cell(CELL.bloom, () => { sprays(12, 120, 110, 30, 10, 90, 130, 24); for (let i = 0; i < 150; i++) { const q = i / 150, a = i * 2.39996, d = 212 * sqrt(r()), x = cos(a) * d, y = sin(a) * d, s = 16 + r() * 9, t = r() * TAU, v = 165 + 85 * q; for (let k = 0; k < 5; k++) { g.fillStyle = grey(v * (0.93 + 0.07 * (k % 2))); g.beginPath(); g.ellipse(x + cos(t + k * TAU / 5) * s * 0.62, y + sin(t + k * TAU / 5) * s * 0.62, s * 0.62, s * 0.5, t + k * TAU / 5, 0, TAU); g.fill(); } g.fillStyle = grey(v * 0.6); g.beginPath(); g.arc(x, y, s * 0.2, 0, TAU); g.fill(); } });
  cell(CELL.deep, () => { g.fillStyle = grey(70); g.fillRect(-256, -256, 512, 512); sprays(110, 330, 110, 44, 14, 72, 165, 18); });
  cell(CELL.bark, () => { g.fillStyle = grey(176); g.fillRect(-256, -256, 512, 512); for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${r() < 0.6 ? '60,60,60' : '255,255,255'},${0.06 + r() * 0.16})`; g.fillRect(-256 + r() * 512, -256 + r() * 512, 3 + r() * 9, 30 + r() * 120); } });
});
const P2 = Math.PI / 2;

// 다발의 네 모서리를 보는 쪽으로 펼친다. 그림자를 그릴 때는 해가 보는 쪽으로 펼쳐진다
const VERT = `attribute vec4 aCard; uniform float uT;
#include <common>`, FACE = `#include <begin_vertex>
  { mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = M * instanceMatrix;
  #endif
  vec3 w = (M * vec4(position, 1.)).xyz; float s2 = dot(M[0].xyz, M[0].xyz), gust = sin(uT * .9 + w.x * .13 + w.z * .17) * .6 + sin(uT * 2.1 + w.x * .5 - w.z * .4) * .4; vec3 o = vec3(gust, 0., gust * .6) * .012 * position.y;
  if (aCard.z > 0.) { vec3 n = normalize(mat3(M) * normal), f = normalize(normalize(cameraPosition - w) + n * .5), x = normalize(cross(abs(f.y) > .96 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), f)), y = cross(f, x); float a = aCard.w + .09 * sin(uT * 1.9 + aCard.w * 7. + w.x); vec2 c = mat2(cos(a), sin(a), -sin(a), cos(a)) * aCard.xy * aCard.z * sqrt(s2); o += x * c.x + y * c.y; }
  transformed += transpose(mat3(M)) * o / s2; }`;
let made;
export function foliage() { // 나무 재질 하나와 그 그림자 재질
  if (made) return made; const map = new THREE.CanvasTexture(sheet()); map.premultiplyAlpha = true; map.anisotropy = LOW ? 2 : 4; const time = { uT: U.time };
  const mt = veil(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, envMapIntensity: 0.25, alphaTest: 0.42, alphaToCoverage: true, shadowSide: THREE.DoubleSide }), U.veil), was = mt.onBeforeCompile;
  mt.onBeforeCompile = (s, r) => {
    was.call(mt, s, r); Object.assign(s.uniforms, time); s.vertexShader = s.vertexShader.replace('#include <common>', VERT).replace('#include <begin_vertex>', FACE);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `{ vec4 t = texture2D(map, vMapUv); vec2 q = vMapUv * vec2(${(W * N).toFixed(1)}, ${(H * N).toFixed(1)}), a = dFdx(q), b = dFdy(q);
      diffuseColor.a = t.a * (1. + .3 * max(0., .5 * log2(max(dot(a, a), dot(b, b))))); if (diffuseColor.a < .3) discard; diffuseColor.rgb *= t.r / max(t.a, .05) * 1.42; } // 멀어도 잎이 성겨지지 않게`);
  };
  const shade = new THREE.MeshDepthMaterial({ map, alphaTest: 0.5 }); shade.onBeforeCompile = (s) => { Object.assign(s.uniforms, time); s.vertexShader = s.vertexShader.replace('#include <common>', VERT).replace('#include <begin_vertex>', FACE); };
  return (made = { mt: snowy(mt, 'leaf'), shade });
}

// 나무 한 종류의 모양. trunk: 기둥만 담은 도형 묶음, crown: 덩어리 [x, y, z, 반지름], o: { c 위쪽 색, d 아래쪽 색, sy 납작한 정도, cell 잎 그림, n 덩어리마다 잎 장수, size 다발 크기, seed }
export function grow(trunk, crown, { c, d, sy = 0.86, cell, n, size = 0.56, seed = 1, roll = TAU, mix = 0 }) {
  const v = [], nm = [], col = [], uv = [], card = [], ix = [], r = rng(seed * 31 + 7), top = new THREE.Color(c), low = new THREE.Color(d), k = new THREE.Color(), box = (i, x, y) => [((i % W) + 0.5 + x) / W, 1 - (Math.floor(i / W) + 0.5 - y) / H], hub = crown.reduce((a, q) => a.map((e, i) => e + q[i] / crown.length), [0, 0, 0]);
  const put = (p, q, tint, t, e) => { v.push(...p); nm.push(...q); col.push(tint.r, tint.g, tint.b); uv.push(...t); card.push(...e); return v.length / 3 - 1; };
  if (trunk) { const p = trunk.parts.get('leaf'), b = 0; for (let i = 0; i < p.v.length; i += 3) put(p.v.slice(i, i + 3), p.n.slice(i, i + 3), k.fromArray(p.c, i), box(CELL.bark, abs(Math.atan2(p.n[i + 2], p.n[i]) / Math.PI) * 0.9 - 0.45, Math.min(0.45, p.v[i + 1] / 6 - 0.45)), [0, 0, 0, 0]); for (const i of p.i) ix.push(b + i); }
  crown.forEach(([x, y, z, R], i) => {
    const core = new THREE.IcosahedronGeometry(1, LOW ? 0 : 1).attributes.position, b = v.length / 3; for (let j = 0; j < core.count; j++) { const p = [core.getX(j), core.getY(j), core.getZ(j)], q = abs(p[0]) + abs(p[1]) + abs(p[2]); put([x + p[0] * R * 0.76, y + p[1] * R * 0.76 * sy, z + p[2] * R * 0.76], p, k.copy(low).lerp(top, 0.3 + 0.3 * p[1]).multiplyScalar(0.9), box(CELL.deep, (p[0] / q) * 0.46, (p[2] / q) * 0.46), [0, 0, 0, 0]); ix.push(b + j); }
    const m = Math.round(n * (LOW ? 0.72 : 1)); for (let j = 0; j < m; j++) {
      const e = 1 - ((j + 0.5) / m) * (trunk ? 2 : 1.6), q = sqrt(1 - e * e), a = j * 2.39996 + i, dir = [cos(a) * q, e, sin(a) * q], p = [x + dir[0] * R * 0.8, y + dir[1] * R * 0.8 * sy, z + dir[2] * R * 0.8]; if (crown.some(([u, w, t, S], l) => l !== i && Math.hypot(p[0] - u, (p[1] - w) / sy, p[2] - t) < S * 0.62)) continue; // 다른 덩어리에 묻힌 다발은 만들지 않는다
      const out = p.map((s, l) => s - hub[l]), l = Math.hypot(...out) || 1, N0 = dir.map((s, h) => s * 0.72 + (out[h] / l) * 0.28), len = Math.hypot(...N0), leafy = mix && r() < mix, at = leafy ? CELL.bush : cell; k.copy(low).lerp(top, max(0, Math.min(1, 0.5 + 0.55 * e + (r() - 0.5) * 0.3))).multiplyScalar(0.9 + r() * 0.2); if (leafy) k.lerp(new THREE.Color('#8fae62'), 0.8);
      const s = R * size * (LOW ? 1.12 : 1) * (0.88 + r() * 0.26), w = (r() - 0.5) * roll, first = v.length / 3; for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(p, N0.map((h) => h / len), k, box(at, cx * 0.49, cy * 0.49), [cx, cy, s, w]); ix.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  });
  const g = new THREE.BufferGeometry(); for (const [name, a, s] of [['position', v, 3], ['normal', nm, 3], ['color', col, 3], ['uv', uv, 2], ['aCard', card, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); g.computeBoundingSphere(); g.boundingSphere.radius += 1; return g;
}
