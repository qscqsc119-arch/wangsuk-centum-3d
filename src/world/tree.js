// 중앙 광장 초대형 트리 [모두 연출]: 가지마다 실제 가문비 잎 그림(assets/bough.webp, AI로 만든 그림)을 휘어 붙이고, 그 위에 전구를 단다
import * as THREE from 'three';
import sheet from '../assets/bough.webp';
import { TREE as T, ANGELS, GIFTS, SACKS, POP, PLAZA, FACE } from '../data/tree.js';
import { Geo, std, basic, veil, snowy, tex, canvas, rng, U, LOW } from './kit.js';
import { PINE } from './nature.js';

const PI2 = Math.PI * 2, BASE = 3; // 맨 아래 가지가 줄기에서 나오는 높이
const MODES = [['#ff2d18', '#ffa41c', '#22c955', '#2e74ff', '#ffd49a'], ['#ffc05a', '#ffd284', '#ffe2ae', '#ffb648', '#ffecc6'], ['#bfe0ff', '#ffffff', '#7db8ff', '#dff0ff', '#9fd0ff']], CAST = ['#ffb07c', '#ffb060', '#a9ccff']; // 전구 빛깔 세 가지(여러 색, 따뜻한 빛, 차가운 빛)와 그때 둘레에 비치는 빛
const reach = (h) => T.reach * (1 - h) ** 0.86 + 0.2; // 높이 0~1에서 가지가 뻗은 길이
const sag = (x, z) => -0.62 * Math.abs(x) ** 1.5 - 0.2 * z * z; // 잎 한 다발이 양옆과 끝으로 처지는 모양
const SPOT = [[-0.21, 0.5], [0.2, 0.8]]; // 잎 한 다발에 달린 전구 두 개의 자리(폭 -0.5~0.5, 길이 0~1)

function card(cell) { // 잎 한 다발: 앞면이 위
  const g = new THREE.PlaneGeometry(1, 1, LOW ? 2 : 4, LOW ? 2 : 3), p = g.attributes.position, t = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i) + 0.5; p.setXYZ(i, -x, sag(x, z), z); t.setXY(i, (cell + x + 0.5) / 2, 0.5 + z / 2); }
  g.computeVertexNormals(); return g;
}
function leafMaterial(map, u) {
  const shape = map.clone(); shape.offset.y = -0.5; // 그림 아래 절반이 잎 모양
  const mt = veil(new THREE.MeshStandardMaterial({ map, alphaMap: shape, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.25, color: '#cfd8cf' }), U.veil), was = mt.onBeforeCompile;
  mt.customProgramCacheKey = () => 'bough';
  mt.onBeforeCompile = (s, r) => {
    was.call(mt, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aLit; uniform vec3 uPal[5]; uniform float uT; varying vec2 vQ; varying vec3 vG1, vG2; varying float vDeep;`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
      transformedNormal = normalize(mix(normalize(transformedNormal), normalize(normalMatrix * vec3(normalize(instanceMatrix[3].xz + 1e-4), .35).xzy), .55)); // 잎 한 장 한 장보다 나무 전체의 둥근 모양으로 빛을 받는다
      vQ = position.xz; vDeep = aLit.z * mix(.5, 1., smoothstep(0., .75, position.z));
      vG1 = uPal[int(aLit.x * 4.99)] * (.62 + .38 * sin(uT * (1. + fract(aLit.x * 7.3) * 2.2) + aLit.x * 40.)); vG2 = uPal[int(aLit.y * 4.99)] * (.62 + .38 * sin(uT * (1. + fract(aLit.y * 7.3) * 2.2) + aLit.y * 40.));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform vec3 uCast; varying vec2 vQ; varying vec3 vG1, vG2; varying float vDeep;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      { vec2 q = vMapUv * 1280.; vec2 a = dFdx(q), b = dFdy(q); diffuseColor.a *= 1. + .24 * max(0., .5 * log2(max(dot(a, a), dot(b, b)))); // 멀어도 잎이 성겨지지 않게
        float white = smoothstep(.22, .5, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))); if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .06, .03), white) * .6; // 아래에서 보면 눈이 없는 잎
        diffuseColor.rgb *= vDeep; }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 a = vQ - vec2(${SPOT[0]}), b = vQ - vec2(${SPOT[1]}); totalEmissiveRadiance += (diffuseColor.rgb + .012) * mix(.12, 1., uNight) * ((vG1 * exp(-dot(a, a) * 46.) + vG2 * exp(-dot(b, b) * 46.)) * ${LOW ? 2.9 : 2.1} + uCast * ${LOW ? 0.3 : 0.22}); }`);
  };
  return mt;
}

// 울타리·선물·장식 줄: 밤에 트리 쪽을 보는 면이 트리 불빛을 받는다. 광원을 늘리면 단지 전체가 느려져서 재질에서 셈한다
export function lit(mt, u, fill = 0) { // fill: 밤에 트리를 등진 면도 보이게 더하는 밝기
  const was = mt.onBeforeCompile; mt.customProgramCacheKey = () => 'lit' + mt.metalness + fill + was; mt.onBeforeCompile = (s, r) => {
    was.call(mt, s, r); Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform vec3 uCast;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 to = vec3(${T.c[0].toFixed(3)}, 8., ${T.c[1].toFixed(3)}) - vSw, wn = inverseTransformDirection(normal, viewMatrix); totalEmissiveRadiance += diffuseColor.rgb * uCast * uNight * (.22 + .78 * max(0., dot(wn, normalize(to)))) * .85 * exp(-max(0., length(to.xz) - 6.) * .13) + diffuseColor.rgb * vec3(1., .9, .78) * uNight * ${fill.toFixed(2)}; }`);
  }; return mt;
}
// 나팔 부는 천사: 철사 윤곽을 따라 전구를 감은 조명. +x를 보고 서고 키는 약 2.6m. line(점들)을 부를 때마다 철사 하나, skin(고리들)은 윤곽만 은은히 빛나는 얇은 겉면
export const loft = (rings) => { const n = rings[0].length, g = new THREE.BufferGeometry(), ix = []; for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } g.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat(2), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
function angel(line, skin) {
  const ring = (cx, cy, cz, ax, az, n = 16, tilt = 0) => line(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI2; return [cx + Math.cos(a) * ax, cy + Math.cos(a) * ax * tilt, cz + Math.sin(a) * az]; }));
  const cut = [[1.6, 0.13, 0.13, 0.12], [1.25, 0.21, 0.3, 0.2], [0.8, 0.27, 0.5, 0.3], [0.4, 0.33, 0.8, 0.4], [0.02, 0.42, 1.02, 0.48]], q = ([y, f, b, w]) => [y, (f - b) / 2, (f + b) / 2, w]; // 드레스: 높이, 앞, 뒤, 옆 폭. 뒷자락이 길다
  const hoop = (m, y, ax, w) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * PI2; return [m + Math.cos(a) * ax, y, Math.sin(a) * w]; }); skin(loft(cut.map((c) => { const [y, m, ax, w] = q(c); return hoop(m, y, ax, w); })));
  const ribs = LOW ? 8 : 12; for (let i = 0; i < ribs; i++) { const a = (i / ribs) * PI2; line(cut.map((c) => { const [y, m, ax, w] = q(c); return [m + Math.cos(a) * ax, y, Math.sin(a) * w]; })); } for (const c of cut) { const [y, m, ax, w] = q(c); ring(m, y, 0, ax, w, 20); }
  const body = [[1.6, 0.13, 0.12], [1.86, 0.17, 0.16], [2.0, 0.12, 0.2], [2.12, 0.05, 0.05]]; skin(loft(body.map(([y, ax, w]) => hoop(0, y, ax, w)))); skin(new THREE.SphereGeometry(1, 16, 12).scale(0.12, 0.15, 0.12).translate(0.02, 2.27, 0)); for (let i = 0; i < 7; i++) { const a = (i / 7) * PI2; line(body.map(([y, ax, w]) => [Math.cos(a) * ax, y, Math.sin(a) * w])); } ring(0, 1.86, 0, 0.17, 0.16);
  for (const a of [0, Math.PI / 3, (Math.PI * 2) / 3]) line(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * PI2; return [0.02 + Math.cos(t) * Math.cos(a) * 0.13, 2.27 + Math.sin(t) * 0.15, Math.cos(t) * Math.sin(a) * 0.13]; })); ring(-0.02, 2.52, 0, 0.17, 0.17, 16, -0.25); // 머리와 후광
  for (const s of [-1, 1]) { line([[0, 2, s * 0.19], [0.28, 1.88, s * 0.2], [0.5, 1.98, s * 0.12], [0.56, 2.4, s * 0.03]]); line([[0, 1.9, s * 0.17], [0.3, 1.76, s * 0.2], [0.56, 1.8, s * 0.13], [0.66, 2.28, s * 0.05]]); ring(0.6, 2.16, s * 0.06, 0.09, 0.08, 8); ring(0.42, 1.86, s * 0.16, 0.07, 0.1, 8); skin(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.95, s * 0.17], [0.3, 1.82, s * 0.2], [0.54, 1.92, s * 0.12], [0.62, 2.34, s * 0.04]].map((v) => new THREE.Vector3(...v))), 14, 0.065, 8)); } // 두 팔
  const horn = (t, r, a) => [0.14 + t * 1.12 - Math.sin(a) * r * 0.34, 2.31 + t * 0.4 + Math.sin(a) * r * 0.94, Math.cos(a) * r]; line([horn(0, 0, 0), horn(0.75, 0, 0)]); for (let i = 0; i < 5; i++) line([horn(0.66, 0.02, i * 1.2566), horn(0.87, 0.05, i * 1.2566), horn(1, 0.14, i * 1.2566)]); line(Array.from({ length: 13 }, (_, i) => horn(1, 0.14, i * 0.5236))); skin(loft([[0, 0.012], [0.66, 0.02], [0.87, 0.05], [1, 0.14]].map(([t, r]) => Array.from({ length: 13 }, (_, i) => horn(t, r, i * 0.5236))))); // 나팔
  for (const s of [-1, 1]) { // 두 날개: 어깨에서 솟은 윗선을 따라 긴 깃이 나란히 늘어진다
    const w = ([x, y]) => new THREE.Vector3(-0.12 - x * 0.86, y, s * (0.07 + x * 0.5)), feather = (pts, n) => line(new THREE.CatmullRomCurve3(pts.map(w)).getPoints(n).map((v) => v.toArray()));
    feather([[0, 1.92], [0.08, 2.3], [0.32, 2.62], [0.64, 2.64], [0.9, 2.36], [1.02, 1.85], [1.04, 1.35], [0.98, 0.9]], 34); feather([[0.04, 1.98], [0.3, 2.3], [0.62, 2.3], [0.84, 2.04]], 14);
    const F = [[[0.8, 2.5], [0.88, 1.75], [0.82, 1.0]], [[0.62, 2.63], [0.7, 1.85], [0.65, 1.16]], [[0.43, 2.64], [0.52, 1.95], [0.48, 1.34]], [[0.25, 2.54], [0.34, 2.02], [0.32, 1.52]], [[0.1, 2.34], [0.17, 2.02], [0.16, 1.7]]]; let tip = [0.98, 0.9];
    for (const f of F) { feather(f, 12); feather([tip, [(tip[0] + f[2][0]) / 2, Math.min(tip[1], f[2][1]) - 0.02], f[2]], 5); tip = f[2]; } feather([tip, [0.06, 1.8], [0, 1.86]], 4);
    const top = [[0, 1.92], [0.1, 2.34], [0.25, 2.54], [0.43, 2.64], [0.62, 2.63], [0.8, 2.5], [0.93, 2.25], [1.02, 1.85]], low = [[0, 1.86], [0.16, 1.7], [0.32, 1.52], [0.48, 1.34], [0.65, 1.16], [0.82, 1.0], [0.92, 0.95], [0.98, 0.9]]; skin(loft([0, 0.25, 0.5, 0.75, 1].map((k) => top.map(([x, y], i) => { const v = w([x + (low[i][0] - x) * k, y + (low[i][1] - y) * k]); return [v.x, v.y, v.z + s * 0.16 * Math.sin(k * 3) * x]; }))));
  }
}
export const glowMap = (stops, rays) => tex(canvas(256, 256, (x) => { // 빛 번짐 그림. rays: [각도, 길이, 굵기]
  const q = x.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(([t, c]) => q.addColorStop(t, c)); x.fillStyle = q; x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = 'lighter';
  for (const [a, l, w] of rays || []) { x.save(); x.translate(128, 128); x.rotate(a); const e = x.createLinearGradient(-l, 0, l, 0); e.addColorStop(0, 'rgba(210,230,255,0)'); e.addColorStop(0.5, 'rgba(255,255,255,.85)'); e.addColorStop(1, 'rgba(210,230,255,0)'); x.fillStyle = e; x.beginPath(); x.moveTo(-l, 0); x.lineTo(0, -w); x.lineTo(l, 0); x.lineTo(0, w); x.fill(); x.restore(); }
}), 1, 1, false);

export const WRAP = [['#b3202a', '#f1e3bd'], ['#1f5a43', '#e4b548'], ['#efe9dc', '#b3202a'], ['#d6a43a', '#fff7e4'], ['#2f4f7d', '#efe9dc']]; // 포장지와 리본
export const gift = (g, x, y, z, ry, w, h, c, ribbon, k = 'rubber') => g.at(x, y, z, ry, () => { const q = w / 2, e = w * 0.075; g.rbox(k, -q, 0, -q, q, h, q, 0.025, c); g.box(k, -e, 0, -q - 0.008, e, h + 0.01, q + 0.008, ribbon); g.box(k, -q - 0.008, 0, -e, q + 0.008, h + 0.01, e, ribbon); for (const s of [-1, 1]) g.ball(k, s * w * 0.14, h + w * 0.07, 0, w * 0.16, w * 0.08, w * 0.09, ribbon, { d: 1, rz: s * 0.5 }); });
const cane = (g, x, y, z, ry, s) => g.at(x, y, z, ry, () => { const C = ['#f7f3ea', '#c8202b'], h = 0.075 * s, r = 0.026 * s, R = 0.085 * s; for (let i = 0; i < 7; i++) g.cyl('rubber', 0, i * h, 0, r, r, h, C[i % 2], 8); for (let i = 0; i < 6; i++) g.add('rubber', new THREE.TorusGeometry(R, r, 6, 4, Math.PI / 6 + 0.02).rotateZ((i * Math.PI) / 6), -R, 7 * h, 0, C[(i + 1) % 2]); }); // 지팡이 사탕
const sack = (g, x, z, ry, s) => g.at(x, 0, z, ry, () => { // 선물이 가득 담긴 산타 보따리
  const B = '#c0925c', q = { d: LOW ? 2 : 3 }; g.ball('rubber', 0, 0.33 * s, 0, 0.42 * s, 0.37 * s, 0.4 * s, B, q); g.ball('rubber', 0, 0.55 * s, 0, 0.31 * s, 0.27 * s, 0.3 * s, B, q); g.cyl('rubber', 0, 0.7 * s, 0, 0.24 * s, 0.31 * s, 0.16 * s, '#cda36c', 18); g.add('rubber', new THREE.TorusGeometry(0.245 * s, 0.03 * s, 7, 22), 0, 0.72 * s, 0, '#c8202b', { rx: Math.PI / 2 }); g.cyl('rubber', 0, 0.855 * s, 0, 0.27 * s, 0.27 * s, 0.008, '#4b3322', 18);
  gift(g, -0.1 * s, 0.74 * s, 0.07 * s, 0.3, 0.25 * s, 0.24 * s, ...WRAP[0]); gift(g, 0.13 * s, 0.72 * s, -0.02 * s, -0.4, 0.22 * s, 0.34 * s, ...WRAP[1]); gift(g, -0.04 * s, 0.76 * s, -0.13 * s, 0.9, 0.2 * s, 0.36 * s, ...WRAP[4]); cane(g, 0.05 * s, 0.7 * s, 0.17 * s, 0.4, s); gift(g, 0.55 * s, 0, 0.2 * s, 0.5, 0.3 * s, 0.24 * s, ...WRAP[3]); gift(g, -0.5 * s, 0, 0.3 * s, -0.3, 0.26 * s, 0.3 * s, ...WRAP[2]);
});

export function buildTree(uPx, pines, ready) { // pines: 광장 둘레 소나무. ready: 잎 그림이 다 불러와진 뒤(그림자를 다시 그려야 한다)
  const root = new THREE.Group(), g = new Geo(), r = rng(1224), H = T.top - BASE, u = { uPx, uT: U.time, uNight: U.night, uPal: { value: MODES[0].map((c) => new THREE.Color(c)) }, uCast: { value: new THREE.Color(CAST[0]) } }, bulbs = [], wire = []; root.position.set(T.c[0], 0, T.c[1]);
  const bulb = (x, y, z, size, seed) => bulbs.push(x, y, z, size, seed ?? r()); // 크기가 1보다 작으면 늘 따뜻한 흰 전구

  // ── 가지: 줄기에서 뻗어 나와 처지다가 끝에서 살짝 들린다. 바깥쪽 잎부터 줄기 쪽으로 겹쳐 붙인다 ──
  const LIMBS = LOW ? 480 : 900, step = LOW ? 0.72 : 0.46, size = LOW ? 1.62 : 1.24, sets = [[], []], table = []; let sum = 0; for (let i = 0; i <= 200; i++) table.push((sum += reach(i / 200) + 0.5));
  const F = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), V = new THREE.Vector3();
  for (let i = 0; i < LIMBS; i++) {
    const w = ((i + 0.5) / LIMBS) * sum, h1 = Math.min(1, table.findIndex((v) => v >= w) / 200), a = i * 2.39996 + (r() - 0.5) * 0.3, off = 0.02 * Math.sin(a * 2 + 1) + 0.016 * Math.sin(a * 5), h = THREE.MathUtils.clamp(h1 + (Math.round((h1 + off) * 21) / 21 - off - h1) * 0.66, 0, 1), up = h ** 1.4, L = Math.min(reach(h) * (0.78 + 0.26 * r() + (r() < 0.14 ? 0.13 : 0)), up < 0.35 ? (BASE - 1.3 + h * H) / (0.28 - 0.7 * up) : 99); // 층이 보이게 높이를 조금 모은다. 맨 아래 가지 끝은 울타리보다 높은 1.3m에서 멈춘다
    const y = (s) => BASE + h * H + L * ((0.08 + 0.8 * up) * s - (0.56 - 0.1 * up) * s * s + 0.2 * (1 - up) * s ** 3), n = Math.max(2, Math.ceil((L * 0.68) / step));
    for (let k = 0; k < n; k++) {
      const s = 1 - (k / n) * 0.68, z = size * (0.55 + 0.45 * Math.sqrt(L / T.reach)) * (0.86 + r() * 0.3) * (k ? 0.95 : 1.06), slope = (y(s) - y(s - 0.06)) / (L * 0.06), side = k ? (k % 2 ? 1 : -1) * (0.4 + r() * 0.5) : (r() - 0.5) * 0.3, b = a + side;
      F.set(Math.cos(b), slope - (k ? 0.1 + r() * 0.28 : 0.04), Math.sin(b)).normalize(); X.crossVectors(Y.set(0, 1, 0), F).normalize(); Y.crossVectors(F, X); const roll = (r() - 0.5) * 0.7; V.copy(X); X.multiplyScalar(Math.cos(roll)).addScaledVector(Y, Math.sin(roll)); Y.multiplyScalar(Math.cos(roll)).addScaledVector(V, -Math.sin(roll));
      const q = L * s, px = Math.cos(a) * q - F.x * z * 0.55, py = y(s) - F.y * z * 0.55, pz = Math.sin(a) * q - F.z * z * 0.55, m = new THREE.Matrix4().makeBasis(X, Y, F).scale(V.set(z, z, z)).setPosition(px, py, pz), deep = Math.min(1, 0.3 + 0.75 * THREE.MathUtils.smoothstep((q / reach(h)) + r() * 0.08, 0.3, 0.98)), c = [r(), r()];
      sets[r() < 0.6 ? 1 : 0].push([m, ...c, deep]); SPOT.forEach(([bx, bz], j) => { if (deep > 0.42 && (!LOW || (k + j) % 2 === 0)) { V.set(bx, sag(bx, bz) + 0.05, bz).applyMatrix4(m); bulb(V.x, V.y, V.z, 1 + r() * 0.35, c[j]); } });
    }
  }
  { const n = LOW ? 120 : 320; for (let i = 0; i < n; i++) { const a = (i / n) * PI2 + r() * 0.02, e = i % 2 ? 1 : -1, z = 0.46 + r() * 0.14; F.set(-Math.sin(a) * e + Math.cos(a) * (0.25 - r() * 0.7), -0.12 + r() * 0.3, Math.cos(a) * e + Math.sin(a) * (0.25 - r() * 0.7)).normalize(); X.crossVectors(Y.set(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3), F).normalize(); Y.crossVectors(F, X); sets[r() < 0.5 ? 1 : 0].push([new THREE.Matrix4().makeBasis(X, Y, F).scale(V.set(z, z, z)).setPosition(Math.cos(a) * T.fence - F.x * z * 0.5, 1 - 0.055 * Math.cos(a * 12), Math.sin(a) * T.fence - F.z * z * 0.5), r(), r(), 1]); } } // 울타리 위 장식 줄의 잎
  const load = new THREE.TextureLoader().load(sheet, () => { mt.alphaMap.needsUpdate = true; for (const o of leaves) o.visible = true; ready?.(); }); load.colorSpace = THREE.SRGBColorSpace; load.anisotropy = LOW ? 2 : 8; const mt = leafMaterial(load, u);
  const leaves = sets.map((list, k) => { // 0 눈 없는 가지, 1 눈 얹힌 가지
    const o = new THREE.InstancedMesh(card(k), mt, list.length), lit = new Float32Array(list.length * 3); list.forEach(([m, a, b, d], i) => { o.setMatrixAt(i, m); lit.set([a, b, d], i * 3); }); o.geometry.setAttribute('aLit', new THREE.InstancedBufferAttribute(lit, 3)); o.castShadow = o.receiveShadow = true; o.visible = false; o.name = 'bough'; root.add(o); return o; // 그림이 오기 전에는 네모로 보이니 감춘다
  });
  { const p = []; for (let i = 0; i <= 24; i++) { const h = i / 24; p.push(new THREE.Vector2(i === 24 ? 0 : reach(h) * 0.6, BASE - 0.5 + h * (H + 0.3) - reach(h) * 0.12)); } p.unshift(new THREE.Vector2(0, BASE + 0.4)); const o = new THREE.Mesh(new THREE.LatheGeometry(p, 28), new THREE.MeshStandardMaterial({ color: '#0f1c12', emissive: '#0a1a0c', roughness: 1, envMapIntensity: 0.1 })); o.castShadow = true; root.add(o); } // 속: 반대편이 비치지 않게 막는 어두운 심
  g.cyl('wood', 0, 0, 0, 0.62, 0.4, BASE + 1.2, '#5d4636', 14);

  // ── 크리스털 별: 사방으로 뻗은 뾰족한 가시 70개 ──
  const star = new THREE.Group(), sg = new Geo(), dirs = []; star.position.y = T.star; star.scale.setScalar(T.ray / 1.6); star.rotation.y = -FACE; for (const [x, y, z, l] of [[0, 1, 0, 1.6], [0, -1, 0, 1.45], [1, 0, 0, 1.45], [-1, 0, 0, 1.45], [0, 0, 1, 1], [0, 0, -1, 1]]) dirs.push([x, y, z, l, 0.15]); for (const x of [-1, 1]) for (const y of [-1, 1]) { dirs.push([x, y, 0, 1.08, 0.13]); for (const z of [-1, 1]) dirs.push([x, y, z, 0.86, 0.11]); }
  for (let i = 0; i < 52; i++) { const y = 1 - ((i + 0.5) / 52) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y); dirs.push([Math.cos(a) * q, y, Math.sin(a) * q, 0.5 + r() * 0.24, 0.085]); }
  for (const [x, y, z, l, w] of dirs) { const c = new THREE.ConeGeometry(w, l, 4, 1, true).translate(0, l / 2, 0).toNonIndexed(); c.computeVertexNormals(); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.set(x, y, z).normalize())); const n = c.attributes.normal, p = c.attributes.position, col = []; for (let i = 0; i < n.count; i++) { const e = 0.5 + 0.5 * Math.abs(n.getX(i) * 0.55 + n.getY(i) * 0.45 + n.getZ(i) * 0.7), t = Math.min(1, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) / l); col.push(e * (1 - 0.16 * t), e * (1 - 0.05 * t), Math.min(1, e * 1.08)); } sg.add('star', c, 0, 0, 0, col); }
  const crystal = basic({ toneMapped: false }); sg.build({ star: crystal }, { group: star, cast: false }); root.add(star);
  const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }, over = { transparent: true, depthWrite: false, toneMapped: false }, sprite = (map, y, s, o) => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map, ...add, ...o })); e.position.y = y; e.scale.setScalar(s); e.renderOrder = 6; root.add(e); return e; };
  const flare = sprite(glowMap([[0, 'rgba(255,255,255,.95)'], [0.1, 'rgba(226,238,255,.5)'], [0.32, 'rgba(190,214,255,.14)'], [1, 'rgba(170,200,255,0)']], [[0, 126, 3], [Math.PI / 2, 126, 3], [Math.PI / 4, 74, 2.4], [-Math.PI / 4, 74, 2.4]]), T.star, 9.5), aura = sprite(glowMap([[0, 'rgba(255,255,255,.42)'], [0.35, 'rgba(255,255,255,.2)'], [0.7, 'rgba(255,255,255,.05)'], [1, 'rgba(255,255,255,0)']]), 9.5, 40, { opacity: 0.55 });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(58, 58).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowMap([[0, 'rgba(255,255,255,.66)'], [0.25, 'rgba(255,255,255,.52)'], [0.42, 'rgba(255,255,255,.33)'], [0.66, 'rgba(255,255,255,.16)'], [0.84, 'rgba(255,255,255,.04)'], [1, 'rgba(255,255,255,0)']]), ...over })); pool.position.y = 0.045; root.add(pool);
  const foot = new THREE.InstancedMesh(new THREE.PlaneGeometry(5.4, 5.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowMap([[0, 'rgba(255,206,138,.72)'], [0.3, 'rgba(255,196,124,.38)'], [0.62, 'rgba(255,190,116,.1)'], [1, 'rgba(255,186,110,0)']]), ...over }), ANGELS.length); ANGELS.forEach(([x, z], i) => foot.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x - T.c[0], 0.05 + i * 0.001, z - T.c[1]))); foot.renderOrder = 1; root.add(foot);
  aura.onBeforeRender = (_, __, cam) => { aura.material.opacity = 0.5 + 0.7 * THREE.MathUtils.smoothstep(Math.hypot(cam.position.x - T.c[0], cam.position.z - T.c[1]), 45, 150); }; // 멀리서 볼수록 빛무리가 또렷하게

  // ── 큰 장식 공 ──
  const ball = new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0.7, envMapIntensity: 1.6 }); ball.customProgramCacheKey = () => 'bauble'; ball.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform vec3 uCast, uPal[5];')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 w = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix), d = w * 5.5, k = floor(d); float id = fract(sin(dot(k, vec3(12.9, 78.2, 37.7))) * 43758.5); vec3 f = fract(d) - .5 - (fract(id * vec3(31.3, 57.1, 93.7)) - .5) * .5; totalEmissiveRadiance += uNight * (diffuseColor.rgb * mix(uCast * .55, vec3(.03, .05, .1), smoothstep(-.75, .55, w.y)) + (diffuseColor.rgb + .1) * uPal[int(id * 4.99)] * step(.45, fract(id * 7.7)) * smoothstep(.42, .0, length(f)) * 2.2); }`); };
  { const N = LOW ? 90 : 170, o = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, LOW ? 2 : 3), ball, N), m = new THREE.Matrix4(), c = new THREE.Color(), pick = ['#c4141c', '#d9a02c', '#e9e6df', '#c4141c', '#d9a02c']; for (let i = 0; i < N; i++) { const h = 1 - Math.sqrt(1 - ((i + 0.5) / N) * 0.97), a = i * 2.39996 + 1, q = reach(h) * (0.9 + r() * 0.06), s = 0.15 + r() * 0.09; o.setMatrixAt(i, m.makeScale(s, s, s).setPosition(Math.cos(a) * q, BASE + h * H - reach(h) * (0.3 - 0.45 * h) - s, Math.sin(a) * q)); o.setColorAt(i, c.set(pick[i % 5])); } o.castShadow = true; root.add(o); }

  // ── 울타리와 선물 ──
  const R = T.fence, pk = LOW ? 150 : 230; for (let i = 0; i < pk; i++) { const a = (i / pk) * PI2; g.at(Math.cos(a) * R, 0, Math.sin(a) * R, -a, () => { g.box('wood', -0.018, 0.04, -0.05, 0.018, 0.86, 0.05, '#7a4f33'); }); } for (const y of [0.28, 0.66]) g.add('wood', new THREE.TorusGeometry(R - 0.04, 0.035, 4, 72), 0, y, 0, '#6b442b', { rx: Math.PI / 2 });
  { const t = new THREE.TorusGeometry(R, 0.12, 7, LOW ? 120 : 220), p = t.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = 1 + (Math.sin(a * 171 + i * 1.7) * 0.012) , d = 0.055 * Math.cos(a * 12); p.setXYZ(i, x * k, y * k, p.getZ(i) * (1 + 0.35 * Math.sin(i * 2.3)) + d); } t.computeVertexNormals(); g.add('leaf', t, 0, 0.88, 0, '#2f5a3c', { rx: Math.PI / 2 }); const n = LOW ? 120 : 240; for (let i = 0; i < n; i++) { const a = (i / n) * PI2, e = 0.13; bulb(Math.cos(a) * (R + e * Math.cos(i * 2.1)), 0.9 - 0.055 * Math.cos(a * 12) + e * Math.sin(i * 2.1), Math.sin(a) * (R + e * Math.cos(i * 2.1)), 0.62); } } // 울타리 위 초록 장식 줄
  const bow = (x, y, z, ry, s) => g.at(x, y, z, ry, () => { for (const e of [-1, 1]) { g.add('rubber', new THREE.TorusGeometry(0.12, 0.045, 7, 16).scale(1.45 * s, 0.85 * s, 1.7 * s).rotateY(Math.PI / 2).rotateX(-e * 0.3), 0.02 * s, 0.07 * s, e * 0.2 * s, '#b3161d'); g.add('rubber', new THREE.BoxGeometry(0.02 * s, 0.56 * s, 0.11 * s).translate(0, -0.28 * s, 0).rotateX(-e * 0.24), 0.02 * s, 0, e * 0.03 * s, '#9c1219'); } g.ball('rubber', 0.04 * s, 0.02 * s, 0, 0.07 * s, 0.07 * s, 0.07 * s, '#cf2129', { d: 1 }); });
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * PI2; bow(Math.cos(a) * (R + 0.12), 0.9, Math.sin(a) * (R + 0.12), -a, 0.9); }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * PI2 + (r() - 0.5) * 0.1, q = 4.9 + (i % 2) * 0.95 + r() * 0.2, w = (i % 2 ? 0.62 : 0.95) + r() * 0.35, [c, b] = WRAP[(i * 3 + (i >> 2)) % 5]; gift(g, Math.cos(a) * q, 0, Math.sin(a) * q, a * 1.3, w, w * (0.62 + r() * 0.3), c, b); if (i % 4 === 0) gift(g, Math.cos(a) * q, w * 0.72, Math.sin(a) * q, a * 2 + 0.4, w * 0.5, w * 0.4, ...WRAP[(i + 2) % 5]); }
  GIFTS.forEach(([x, z], i) => { x -= T.c[0]; z -= T.c[1]; gift(g, x, 0, z, 0.3 + i, 1.35, 0.95, ...WRAP[i * 2]); gift(g, x, 0.95, z, 0.9 + i, 0.86, 0.66, ...WRAP[1 + i * 2]); gift(g, x, 1.61, z, 0.2 + i, 0.5, 0.42, ...WRAP[(4 + i) % 5]); gift(g, x + 0.95, 0, z + 0.45, 1.2 + i, 0.66, 0.55, ...WRAP[(3 + i * 4) % 5]); });
  for (const [x, z, s] of SACKS) sack(g, x - T.c[0], z - T.c[1], Math.atan2(PLAZA[1] - x, PLAZA[2] - z), s);
  g.at(POP[0] - T.c[0], 0, POP[1] - T.c[1], Math.atan2(PLAZA[1] - POP[0], PLAZA[2] - POP[1]), () => { g.rbox('rubber', -0.48, 0, -0.48, 0.48, 0.8, 0.48, 0.03, '#1f6a4c'); g.box('rubber', -0.075, 0, -0.49, 0.075, 0.801, 0.49, '#f1cf62'); g.box('rubber', -0.49, 0, -0.075, 0.49, 0.801, 0.075, '#f1cf62'); gift(g, 0.78, 0, 0.22, 0.4, 0.42, 0.34, ...WRAP[0]); gift(g, -0.76, 0, 0.3, -0.5, 0.36, 0.44, ...WRAP[3]); cane(g, -0.62, 0, -0.28, 0.6, 1.5); }); // 산타가 튀어나오는 상자(산타와 뚜껑은 santa.js)
  const mats = { wood: lit(snowy(std({ roughness: 0.85 })), u), leaf: lit(snowy(std({ roughness: 1, envMapIntensity: 0.25 }), 'leaf'), u), rubber: lit(snowy(std({ roughness: 0.55 })), u) }; g.build(mats, { group: root });

  // ── 길 양쪽 천사 조명 ──
  const gap = LOW ? 0.18 : 0.1, body = new Geo(); for (const [ax, az, s] of ANGELS) { const yaw = FACE + s * 1.82, put = new THREE.Matrix4().makeRotationY(Math.PI / 2 - yaw).setPosition(ax - T.c[0], 0, az - T.c[1]), c = Math.sin(yaw), d = -Math.cos(yaw), P = ([x, y, z]) => [ax - T.c[0] + x * c - z * d, y, az - T.c[1] + x * d + z * c]; angel((pts) => { let left = r() * gap; for (let i = 1; i < pts.length; i++) { const p = P(pts[i - 1]), q = P(pts[i]), l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); wire.push(...p, ...q); for (; left < l; left += gap) { const t = left / l; bulb(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, 0.3); } left -= l; } }, (b) => body.add('skin', b.applyMatrix4(put))); }
  body.build({ skin: new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec3 vN, vV; void main() { vec4 v = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -v.xyz; gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform float uNight; varying vec3 vN, vV; void main() { float f = 1. - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(1., .56, .2) * (.045 + .5 * min(f * f * f, .4)) * uNight * smoothstep(1., 4.5, vV.z), 1.); }' }) }, { group: root, cast: false, receive: false });
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)), new THREE.LineBasicMaterial({ transparent: true, toneMapped: false })), DAY = new THREE.Color('#8f6a35'), NIGHT = new THREE.Color('#ffd9a0'); root.add(lines); // 낮에는 눈에 묻히지 않게 짙은 금색 철사
  lines.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <project_vertex>', '#include <project_vertex>\nvNear = smoothstep(.4, 1.7, -mvPosition.z);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= vNear;'); };

  // ── 둘레 소나무에 두른 따뜻한 전구: 실제 잎 덩어리 겉면에 붙인다 ──
  { const { pts, poses } = PINE(pines), m = LOW ? 45 : 130; for (const o of poses) for (let i = 0; i < m; i++) { V.fromArray(pts[(r() * pts.length) | 0]).applyMatrix4(o); bulb(V.x - T.c[0], V.y, V.z - T.c[1], 0.44); } }

  // ── 전구 ──
  const n = bulbs.length / 5, pos = new Float32Array(n * 3), kind = new Float32Array(n * 2), pg = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { pos.set(bulbs.slice(i * 5, i * 5 + 3), i * 3); kind.set([bulbs[i * 5 + 3], bulbs[i * 5 + 4]], i * 2); } pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aKind', new THREE.BufferAttribute(kind, 2));
  const dots = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u, vertexShader: `attribute vec2 aKind; uniform float uPx, uT, uNight; uniform vec3 uPal[5]; varying vec3 vC; varying float vB, vA, vH, vF;
    void main() { float s = aKind.y; vC = aKind.x < 1. ? vec3(1., .6, .24) : uPal[int(s * 4.99)]; vH = aKind.x < 1. ? .34 : 1.; vB = .62 + .38 * sin(uT * (1. + fract(s * 7.3) * 2.2) + s * 40.);
      vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; float z = uPx * mix(.12, .29, uNight) * aKind.x${LOW ? ' * (aKind.x < 1. ? 1.15 : 1.5)' : ''} / -v.z; vA = min(1., z / 2.2); vF = 1. - smoothstep(2., 6., z); if (aKind.x < .5) vA *= vA; if (aKind.x < .35) vA *= smoothstep(.4, 1.7, -v.z); gl_PointSize = clamp(z, 2.6, 72.); }`, // 아주 멀면 점 크기 대신 밝기를 줄인다. vF: 멀수록 심이 점 전체를 채운다. 천사 전구(0.3)는 카메라가 천사 속에 들어가면 사라진다
    fragmentShader: `uniform float uNight; varying vec3 vC; varying float vB, vA, vH, vF; void main() { float q = length(gl_PointCoord - .5) * 2.; if (q > 1.) discard; float r = mix(mix(.5, .24, uNight), 1., vF), core = smoothstep(r, r * .45, q), halo = pow(1. - q, 2.4) * mix(.1, .5, uNight) * vB * vH; gl_FragColor = vec4(mix(vC, vec3(1.), core * mix(.12, .5, uNight) * (1. - vF * .8)) * core * (.6 + .4 * vB) + vC * halo, core) * vA;
    #include <colorspace_fragment>
    }` })); dots.renderOrder = 5; root.add(dots);

  let mode = 0; const cast = () => { for (const c of [u.uCast.value, pool.material.color, aura.material.color]) c.set(CAST[mode]); }; cast(); return {
    root, u, count: { 잎: sets[0].length + sets[1].length, 전구: n, 철사: wire.length / 6 },
    next() { mode = (mode + 1) % MODES.length; MODES[mode].forEach((c, i) => u.uPal.value[i].set(c)); cast(); },
    tick(night) { flare.visible = aura.visible = pool.visible = foot.visible = night > 0.3; pool.material.opacity = foot.material.opacity = night; crystal.color.setScalar(0.86 + 0.5 * night); flare.material.opacity = 0.85 + 0.15 * Math.sin(U.time.value * 1.7); lines.material.color.lerpColors(DAY, NIGHT, night); lines.material.opacity = 0.8 - 0.28 * night; },
  };
}
