// 왕숙7유치원과 왕숙11초등학교(예정). 설계공모 당선작 조감도를 보고 도형으로 단순하게 다시 그린 모습이라 실제 시공과 다를 수 있다. 자리와 높이는 data/school.js에 있다
// 바깥에서만 보는 건물이라 창과 벽은 그림 한 장(skin)에 모아 그리고, 도형은 재질마다 하나로 합친다
import * as THREE from 'three';
import { SCHOOLS, place, schoolOf } from '../data/school.js';
import { LOTS } from '../data/around.js';
import { Geo, materials, tex, canvas, rng, std, snowy, speckle, mottle, LOW } from './kit.js';
import { plant } from './nature.js';

const { PI, hypot, max, min, round, ceil, floor } = Math, SEG = LOW ? 2 : 5;
const WHITE = '#fbfbf8', BRICK = '#bd8b7a', WOOD = '#cfae8e', LEMON = '#f7f2c4', TEAL = '#74a3a1', MINT = '#a3c9c6', ORANGE = '#ecb24f', GREY = '#a4a6b0';

// ── 평면 ── 점은 남서, 남동, 북동, 북서 순서. 밖에서 볼 때 왼쪽에서 오른쪽으로 간다
const R = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
const edges = (p) => p.map((a, i) => { const b = p[(i + 1) % p.length], l = hypot(b[0] - a[0], b[1] - a[1]); return [a, b, l, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
const grow = (p, d) => { const e = edges(p); return p.map(([x, z], i) => { const [, , , a, b] = e[(i + p.length - 1) % p.length], [, , , c, f] = e[i], k = d / (1 + a * c + b * f); return [x - (b + f) * k, z + (a + c) * k]; }); }; // d만큼 밖으로 넓힌다
const curve = (p, r) => { const e = edges(p); return r <= 0 ? p : p.flatMap(([x, z], i) => { const [, , l0, a, b] = e[(i + p.length - 1) % p.length], [, , l1, c, d] = e[i], q = min(r, l0 / 2.1, l1 / 2.1); return Array.from({ length: SEG + 1 }, (_, k) => { const t = k / SEG, u = (1 - t) ** 2 * q, v = t * t * q; return [x - a * u + c * v, z - b * u + d * v]; }); }); }; // 모서리를 둥글린다

// ── 그림 ── [이름, 폭, 높이(m), 그리기]. b(색, x, y, 폭, 높이) 칠하기, w(x, y, 폭, 높이, 칸 수) 유리창. y는 위에서 아래로. 밤 그림에는 켜진 창만 남는다
const fins = (p, x, y, w, h, gap = 0.85, c = '#f4f6f6') => { for (let i = x + gap / 2; i < x + w; i += gap) p.b(c, i, y, 0.2, h); };
const lines = (p, c, w, h, gap, t = 0.06) => { for (let i = 0; i < w; i += gap) p.b(c, i, 0, t, h); };
const PV = (p, w, h, base, line, n, m) => { p.b(base, 0, 0, w, h); for (let i = 0; i <= n; i++) p.b(line, (i * w) / n - 0.05, 0, 0.1, h); for (let j = 0; j <= m; j++) p.b(line, 0, (j * h) / m - 0.05, w, 0.1); };
const PICS = [
  ['aW', 16.6, 12.6, (p) => { p.b(WHITE, 0, 0, 16.6, 12.6); for (const x of [1.3, 3.5]) p.w(x, 2, 0.9, 8.6, 1); p.arch(5.8, 2, 13, 9.4, 1.5, TEAL); p.w(6.6, 2.7, 11, 8, 13); fins(p, 6.6, 2.7, 11, 8); }],
  ['aS', 19.5, 12.6, (p) => { p.b(WHITE, 0, 0, 19.5, 12.6); p.arch(-3, 2, 14.6, 9.4, 1.5, TEAL); p.w(0, 2.7, 10.8, 8, 13); fins(p, 0, 2.7, 10.8, 8); for (const y of [1.9, 7]) { p.b('#dfe3e4', 13.1, y - 0.2, 5, 4.4); p.w(13.4, y, 4.4, 4, 3); p.b('#efe9c0', 13.4, y + 3.1, 1.4, 0.9); } }],
  ['wg', 9.6, 4.4, (p) => { p.b(WOOD, 0, 0, 9.6, 4.4); lines(p, '#b99474', 9.6, 4.4, 0.4); p.w(2.6, 0.7, 5.6, 3.2, 7); fins(p, 2.6, 0.7, 5.6, 3.2, 0.8, '#d9d6d2'); }],
  ['bW', 26.8, 13, (p) => { p.b(WHITE, 0, 0, 26.8, 13); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) p.w(18.6 + i * 1.35, 2.6 + j * 1.5, 0.75, 0.85, 1); p.w(2, 3, 6, 2.4, 4); }],
  ['bS', 21, 13, (p) => { p.b(WHITE, 0, 0, 21, 13); p.b(WOOD, 15.4, 1.4, 5.6, 11.6); lines({ b: (c, x, ...o) => p.b(c, x + 15.4, 1.4, ...o.slice(1)) }, '#b99474', 5.6, 11.6, 0.4); p.w(1.2, 1.8, 5.6, 4, 3); p.b('#efe9c0', 1.2, 4.8, 2, 1); p.w(1.2, 7, 5.6, 4.4, 3); p.b(TEAL, 1.2, 10, 2.4, 1.4); p.w(8, 1.8, 6.4, 9.6, 7); fins(p, 8, 1.8, 6.4, 9.6); p.b('#dbe08e', 7.6, 11.4, 7.2, 0.5); }],
  ['cW', 22, 6.8, (p) => { p.b(LEMON, 0, 0, 22, 6.8); p.arch(1.6, 0.9, 7.4, 5.4, 1, '#c79a5e'); lines({ b: (c, x, y, w, h) => p.b(c, x + 2, 1.2, w, h) }, '#e6c48d', 6.6, 4.8, 0.7, 0.3); for (let j = 0; j < 6; j++) p.w(14.6, 1.1 + j * 0.85, 3.4, 0.36, 1); }],
  ['cS', 14.2, 6.8, (p) => { p.b(LEMON, 0, 0, 14.2, 6.8); p.b('#ece5a8', 3.6, 1, 6.2, 5); p.w(4, 1.3, 5.4, 4.4, 6); fins(p, 4, 1.3, 5.4, 4.4); }],
  ['rec', 8, 3.8, (p) => { p.b(GREY, 0, 0, 8, 3.8); p.w(0.3, 0.5, 7.4, 3.3, 9); fins(p, 0.3, 0.5, 7.4, 3.3, 0.8, '#c8cad3'); }],
  ['pW', 25.8, 6.4, (p) => { p.b(WHITE, 0, 0, 25.8, 6.4); p.arch(1.6, 1.3, 27, 4.4, 1.2, '#8d919b'); p.w(1.9, 1.6, 23.9, 3.9, 26); fins(p, 1.9, 1.6, 23.9, 3.9, 0.95, '#b9bdc6'); }],
  ['pS', 19.6, 6.4, (p) => { p.b(WHITE, 0, 0, 19.6, 6.4); p.w(0, 1.6, 6.4, 3.9, 7); for (const x of [8, 11.2, 14.4]) p.w(x, 0.9, 2.4, 5, 2); }],
  ['tall', 8, 13.2, (p) => { p.b(WHITE, 0, 0, 8, 13.2); for (const y of [1.2, 5.2, 9.3]) { p.w(0.8, y, 6.4, 3, 7); fins(p, 0.8, y, 6.4, 3, 0.9); } }],
  ['ts', 7, 13.8, (p) => { p.b('#85aeac', 0, 0, 7, 13.8); lines(p, '#739d9b', 7, 13.8, 0.5, 0.2); }],
  ['pvt', 6.4, 6.8, (p) => PV(p, 6.4, 6.8, '#6b9a98', '#557f7d', 4, 5)],
  ['rib', 6, 6, (p) => { p.b('#a8a4a2', 0, 0, 6, 6); lines(p, '#8b8785', 6, 6, 0.75, 0.18); }],
  ['lav', 9, 8, (p) => { p.b('#c9cce6', 0, 0, 9, 8); for (const y of [0.9, 4.6]) p.w(0.8, y, 7.4, 2.4, 8); }],
  ['wd', 6, 6, (p) => { p.b(WOOD, 0, 0, 6, 6); lines(p, '#b99474', 6, 6, 0.4); }],
  // 초등학교
  ['rb', 12, 2.6, (p) => { p.b(BRICK, 0, 0, 12, 2.6); p.w(1.7, 0.1, 10.3, 2.4, 9); p.b('#b9bfc3', 1.7, 1.7, 10.3, 0.12); }],
  ['rg', 12, 2.6, (p) => { p.b('#d8dcde', 0, 0, 12, 2.6); p.w(0.1, 0.1, 11.8, 2.4, 10); p.b('#b9bfc3', 0, 1.7, 12, 0.12); }],
  ['ar', 8.4, 3.6, (p) => { p.b(WHITE, 0, 0, 8.4, 3.6); p.arch(0.6, 0.6, 7.2, 5, 0.9, '#7e868c'); p.w(0.8, 0.9, 6.8, 2.7, 7); }],
  ['hS', 39.7, 12.2, (p) => { p.brick(39.7, 12.2); [[4.4, 13.4, 25, 33.4], [3.6, 16, 26.4, 34], [5.6, 15, 24.4, 33.2]].forEach((q, j) => q.forEach((x, i) => p.w(x, 1.7 + j * 3.75, (i + j) % 2 ? 5.6 : 4.4, 1.9, (i + j) % 2 ? 5 : 4))); }],
  ['hW', 22, 12.2, (p) => { p.brick(22, 12.2); for (let j = 0; j < 3; j++) p.w(5, 1.7 + j * 3.75, 4.6, 1.8, 3); }],
  ['bk', 8, 6, (p) => p.brick(8, 6)],
  ['pv', 5.6, 8.6, (p) => PV(p, 5.6, 8.6, '#6d7c93', '#a9b4c4', 3, 5)],
  ['gw', 23, 8, (p) => { p.b('#dfe2e4', 0, 0, 23, 8); p.w(0.4, 0.5, 22.2, 7.1, 18); const r = rng(5); for (let i = 0; i < 60; i++) p.b(['#eef0f0', '#c3c9cd', '#f8f9f8'][(r() * 3) | 0], 0.4 + floor(r() * 18) * 1.233, 0.5 + floor(r() * 6) * 1.18, 1.1, r() < 0.5 ? 1.1 : 0.4); }],
  ['sky', 3.4, 2.4, (p) => { p.b('#eceeee', 0, 0, 3.4, 2.4); p.w(0.3, 0.25, 2.8, 1.9, 3); }],
  ['dk', 6, 6, (p) => { p.b('#c08a62', 0, 0, 6, 6); lines(p, '#a87450', 6, 6, 0.4); }],
];
function skins() {
  const K = LOW ? 11 : 22, W = 2048 / (22 / K), pad = 4 / K, at = {}; let x = pad, y = pad, row = 0;
  for (const [n, w, h] of PICS) { if ((x + w + pad) * K > W) { x = pad; y += row + pad * 2; row = 0; } at[n] = [x, y, w, h]; x += w + pad * 2; row = max(row, h); }
  const H = ceil(((y + row + pad) * K) / 4) * 4, paint = (night) => canvas(W, H, (g) => {
    const r = rng(31); g.fillStyle = night ? '#000' : WHITE; g.fillRect(0, 0, W, H); g.scale(K, K);
    for (const [n, w, h, draw] of PICS) {
      const [X, Y] = at[n], b = (c, a, d, e, f) => { g.fillStyle = night ? '#000' : c; g.fillRect(a, d, e, f); }; g.save(); g.beginPath(); g.rect(X - pad, Y - pad, w + pad * 2, h + pad * 2); g.clip(); g.translate(X, Y);
      const bleed = (c, a, d, e, f) => b(c, a <= 0 ? a - pad : a, d <= 0 ? d - pad : d, e + (a <= 0 ? pad : 0) + (a + e >= w - 0.01 ? pad : 0), f + (d <= 0 ? pad : 0) + (d + f >= h - 0.01 ? pad : 0)); // 그림 끝 색을 여백까지 늘려 멀리서 옆 그림이 배어들지 않게
      draw({
        b: bleed, w: (a, d, e, f, m) => { for (let i = 0; i < m; i++) { const k = r(), q = r(), u = a + (i * e) / m, v = e / m; if (night) { g.fillStyle = k < 0.62 ? `rgb(${[255, 206, 140].map((s) => round(s * (0.45 + q * 0.5)))})` : '#0a0c10'; g.fillRect(u, d, v - 0.08, f); } else { g.fillStyle = `hsl(${204 + q * 8},${14 + k * 8}%,${50 + k * 12}%)`; g.fillRect(u, d, v, f); g.fillStyle = 'rgba(30,38,46,.34)'; g.fillRect(u, d, v, min(0.5, f * 0.2)); g.fillStyle = '#e9ebeb'; g.fillRect(u + v - 0.08, d, 0.08, f); } } },
        arch: (a, d, e, f, q, c) => { g.fillStyle = night ? '#000' : c; g.beginPath(); g.moveTo(a + q, d); g.arcTo(a + e, d, a + e, d + f, q); g.arcTo(a + e, d + f, a, d + f, q); g.arcTo(a, d + f, a, d, q); g.arcTo(a, d, a + e, d, q); g.fill(); },
        brick: (e, f) => { bleed(BRICK, 0, 0, e, f); if (night) return; for (let j = 0; j < f; j += 0.3) { g.fillStyle = `rgba(${j % 0.6 < 0.3 ? '120,52,34' : '236,150,118'},.13)`; g.fillRect(-pad, j, e + pad * 2, 0.15); } },
      }); g.restore();
    }
  });
  const uv = {}; for (const n in at) { const [a, b, w, h] = at[n]; uv[n] = [(a * K) / W, 1 - ((b + h) * K) / H, ((a + w) * K) / W, 1 - (b * K) / H, w, h]; }
  return { uv, mt: snowy(std({ map: tex(paint(false), 1, 1, false), emissiveMap: tex(paint(true), 1, 1, false), emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.7, envMapIntensity: 0.7 })) };
}

// ── 마당 ── 두 용지의 바닥을 그림 한 장에 나란히 그린다. 자리는 [왼쪽 여백(m), x 시작, z 시작]
const YARD = { ele: [0, -1, -1], kid: [118, -3, -80] }, YW = 178, YH = 137;
function yards() {
  const K = LOW ? 5.5 : 11, W = round(YW * K), H = round(YH * K);
  return canvas(W, H, (g) => {
    const r = rng(12), on = (id, fn) => { const [a, x, z] = YARD[id]; g.save(); g.setTransform(K, 0, 0, K, (a - x) * K, -z * K); fn(SCHOOLS.find((s) => s.id === id)); g.restore(); }, b = (c, x0, z0, x1, z1) => { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); }, blob = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, z], i) => { const [u, v] = p[(i + 1) % p.length]; i ? g.quadraticCurveTo(x, z, (x + u) / 2, (z + v) / 2) : g.moveTo((x + u) / 2, (z + v) / 2); }); g.quadraticCurveTo(...p[0], (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2); g.fill(); }, line = (c, w, fn) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); fn(); g.stroke(); }, dot = (c, x, z, q) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, q, 0, 7); g.fill(); };
    const grass = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? 'rgba(112,142,78,.14)' : 'rgba(206,218,160,.16)'; g.fillRect(x0 + r() * (x1 - x0), z0 + r() * (z1 - z0), 0.3 + r() * 0.7, 0.2 + r() * 0.4); } }, stripes = (x0, z0, x1, z1, gap, c = '#f3ede2', t = 0.5) => { for (let x = x0; x < x1; x += gap) b(c, x, z0, min(x + t, x1), z1); }, foot = (s) => { g.save(); g.shadowColor = 'rgba(58,48,38,.75)'; g.shadowBlur = 3.2 * K; g.fillStyle = '#9a9084'; for (const [, x0, z0, x1, z1, y0] of s.parts) if (!y0) for (let i = 0; i < 2; i++) g.fillRect(x0, z0, x1 - x0, z1 - z0); g.restore(); };
    g.fillStyle = '#e4dbca'; g.fillRect(0, 0, W, H);
    on('ele', (s) => {
      b('#e4dbca', -1, -1, 117, 136); stripes(-1, -1, 117, 14, 2.4, '#ece5d8', 1.2); b('#c3d0a0', 4, 3, 58, 20); grass(4, 3, 58, 20, 400); for (let i = 0; i < 5; i++) b('#efe8dc', 13 + i * 9, 5, 15 + i * 9, 20);
      b('#c3d0a0', 0, 22, 9.5, 62); grass(0, 22, 9.5, 62, 260); stripes(8, 49, 40, 67, 3.4); for (let i = 0; i < 9; i++) { const x = 20 + r() * 17, z = 50 + r() * 14; b(i % 2 ? '#a9c08a' : '#f7f4ee', x, z, x + 1 + r() * 3, z + 1 + r()); }
      stripes(6, 89, 112, 94, 4.2); for (let x = 20; x < 108; x += 9) b('#a9c08a', x - 2, 88.6, x + 2.4, 90.2); b('#bd8f76', 34, 94, 112, 94.7);
      b('#dfe0c2', 35.5, 94.7, 114, 131); b('#bccbb0', 37.5, 96.5, 97.5, 128); for (let i = 0; i < 10; i += 2) b('#b3c4a5', 37.5 + i * 6, 96.5, 43.5 + i * 6, 128); grass(37.5, 96.5, 97.5, 128, 900);
      line('#f7f9f2', 0.28, () => { g.rect(38.5, 97.5, 58, 29.5); g.moveTo(67.5, 97.5); g.lineTo(67.5, 127); g.moveTo(73, 112.2); g.arc(67.5, 112.2, 5.5, 0, 7); for (const [x, d] of [[38.5, 1], [96.5, -1]]) { g.rect(min(x, x + d * 9), 103, 9, 18.4); g.rect(min(x, x + d * 3.6), 107.6, 3.6, 9.2); } g.moveTo(47.5, 108.6); g.arc(44.5, 112.2, 4.7, -0.87, 0.87); g.moveTo(87.5, 115.8); g.arc(90.5, 112.2, 4.7, PI - 0.87, PI + 0.87); });
      b('#b0c4a8', 100, 96.5, 112, 113.5); line('#f7f9f2', 0.28, () => { g.rect(100.6, 97.1, 10.8, 15.8); g.moveTo(100.6, 105); g.lineTo(111.4, 105); g.moveTo(107.8, 105); g.arc(106, 105, 1.8, 0, 7); g.rect(104.2, 97.1, 3.6, 4.4); g.rect(104.2, 108.5, 3.6, 4.4); }); b('#b0c4a8', 101, 116, 111.5, 125); line('#f7f9f2', 0.24, () => { g.rect(101.5, 116.5, 9.5, 8); g.moveTo(106.2, 116.5); g.lineTo(106.2, 124.5); g.moveTo(101.5, 120.5); g.lineTo(111, 120.5); });
      b('#c3d0a0', 5, 95, 34.5, 134); grass(5, 95, 34.5, 134, 500); g.save(); g.translate(20, 111); g.rotate(-0.5); b('#f1ebe0', -11, -13, 11, 15); for (let i = 0; i < 7; i++) b(i % 2 ? '#dccfba' : '#fbf9f4', -11, -13 + i * 4, 11, -11.6 + i * 4); g.restore(); blob('#c9e4f2', [[16, 104], [20, 101], [23, 104], [27, 103], [26, 109], [28, 113], [22, 112], [18, 115], [18, 109]]); for (let i = 0; i < 26; i++) dot(['#9ab67c', '#fbfaf5', '#86a56c'][i % 3], 9 + r() * 23, 98 + r() * 32, 0.5 + r() * 0.7); foot(s);
    });
    on('kid', (s) => {
      b('#e6dccb', -3, -80, 57, 1); stripes(-3, -80, 57, 1, 5, '#efe8db', 0.35); for (let z = -78; z < 0; z += 4.4) b('#d6c7b1', -3, z, 1, z + 0.4); stripes(28, -7, 50, 1, 3.4, '#cbb7a0', 1.1); stripes(0, -5, 20, 1, 3.4, '#cbb7a0', 1.1); blob('#b4c78f', [[1, -15], [12, -16], [25, -14], [33, -9], [27, -4], [16, -3], [6, -4], [1, -8]]); grass(3, -14, 26, -5, 120); blob('#e6dccb', [[21, -15], [28, -12], [27, -6], [22, -3], [20, -5], [24, -9]]); dot('#cbb296', 15, -9.4, 2.9); dot('#f3ead6', 15, -9.4, 2.3); dot('#cbb296', 9.5, -13.2, 1.9); dot('#eadfc9', 9.5, -13.2, 1.5);
      line('#cbb296', 0.35, () => { g.moveTo(24, -15); g.quadraticCurveTo(31, -9, 25, -2); g.moveTo(3, -6); g.quadraticCurveTo(12, -3, 20, -6); }); b('#b4c78f', 1.6, -49, 8.4, -47); foot(s);
    });
    g.setTransform(1, 0, 0, 1, 0, 0); mottle(g, W, H, 0.12, 18, 5); speckle(g, W, H, 0.05);
  });
}

export function buildSchools() {
  const { O } = materials(), root = new THREE.Group(), g = new Geo(), { uv, mt } = skins();
  const deck = snowy(std({ map: tex(canvas(256, 256, (c, S) => { const r = rng(8); c.fillStyle = '#a9aaa6'; c.fillRect(0, 0, S, S); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const v = 198 + r() * 16; c.fillStyle = `rgb(${v},${v},${v - 3})`; c.fillRect((i * S) / 3 + 1.5, (j * S) / 3 + 1.5, S / 3 - 3, S / 3 - 3); } speckle(c, S, S, 0.06); }), 9), roughness: 0.95 }));
  const lot = snowy(new THREE.MeshStandardMaterial({ map: tex(yards(), 1, 1, false), vertexColors: true, roughness: 1, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }), 'far'), M = { ...O, skin: mt, deck, lot };
  // 벽 한 면에 그림을 붙인다. 폭이 그림보다 넓으면 되풀이한다
  const face = (n, [ax, az], [bx, bz], y0, y1) => { const [u0, v0, u1, v1, w] = uv[n], l = hypot(bx - ax, bz - az), m = max(1, round(l / w)), nx = -(bz - az) / l, nz = (bx - ax) / l; for (let i = 0; i < m; i++) { const p = i / m, q = (i + 1) / m, a = [ax + (bx - ax) * p, az + (bz - az) * p], b = [ax + (bx - ax) * q, az + (bz - az) * q]; g.quad('skin', [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [nx, 0, nz], '#fff', [u0, v0, u1, v0, u1, v1, u0, v1]); } };
  const walls = (p, y0, y1, pics) => p.forEach((a, i) => face(Array.isArray(pics) ? pics[i] : pics, a, p[(i + 1) % p.length], y0, y1)); // pics: 남, 동, 북, 서
  const flat = (n, x0, z0, x1, z1, y, y2 = y) => { const [u0, v0, u1, v1, w, h] = uv[n], a = max(1, round((x1 - x0) / w)), b = max(1, round((z1 - z0) / h)), l = hypot(z1 - z0, y2 - y), N = [0, (z1 - z0) / l, (y2 - y) / l], Y = (t) => y2 + (y - y2) * t; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const [p, q] = [i / a, (i + 1) / a].map((t) => x0 + (x1 - x0) * t), [s, t] = [j / b, (j + 1) / b], [e, f] = [s, t].map((k) => z0 + (z1 - z0) * k); g.quad('skin', [p, Y(t), f], [q, Y(t), f], [q, Y(s), e], [p, Y(s), e], N, '#fff', [u0, v0, u1, v0, u1, v1, u0, v1]); } }; // 위를 보는 판. y 남쪽 끝 높이, y2 북쪽 끝 높이
  const band = (p, y0, y1, c, r = 0) => g.prism('wall', curve(p, r), y0, y1, c); // 둘레를 도는 띠
  const roof = (p, y0, y1, c, r = 0, t = 0.7, h = 0.5, k = 'deck') => { const a = curve(p, r), b = curve(grow(p, -t), max(0, r - t * 0.6) || (r ? 0.05 : 0)); g.prism('wall', a, y0, y1 + h, c, null); a.forEach((q, i) => { const j = (i + 1) % a.length; g.quad('wall', [q[0], y1 + h, q[1]], [a[j][0], y1 + h, a[j][1]], [b[j][0], y1 + h, b[j][1]], [b[i][0], y1 + h, b[i][1]], [0, 1, 0], c); const l = hypot(b[j][0] - b[i][0], b[j][1] - b[i][1]); if (l > 1e-3) g.quad('wall', [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]], [b[i][0], y1 + h, b[i][1]], [b[j][0], y1 + h, b[j][1]], [(b[j][1] - b[i][1]) / l, 0, -(b[j][0] - b[i][0]) / l], c); }); if (k) g.prism(k, b, y1 - 0.01, y1, '#fff', '#fff', false); }; // 둘레가 턱진 지붕
  const bar = (a, b, w, h, c) => { const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = new THREE.BoxGeometry(l, h, w).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize())); g.add('wall', q, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, c); }, stairs = (a, b, w) => { bar(a, b, w, 0.3, ORANGE); const l = hypot(b[0] - a[0], b[2] - a[2]), X = (-(b[2] - a[2]) / l) * (w / 2), Z = ((b[0] - a[0]) / l) * (w / 2); for (const s of [-1, 1]) bar([a[0] + X * s, a[1] + 0.6, a[2] + Z * s], [b[0] + X * s, b[1] + 0.6, b[2] + Z * s], 0.12, 1, ORANGE); };
  const box = (x0, z0, x1, z1, y0, y1, c, skip = 'd') => g.box('wall', x0, y0, z0, x1, y1, z1, c, skip);

  const kid = () => {
    const A = R(4, -33, 23.5, -16.4), B = R(26, -35, 47, -8.2), C = R(6.8, -76, 21, -54), D = R(27.5, -73, 46.5, -52.6), P = R(1.4, -76, 21, -50.2), r = rng(3), win = (x0, z0, x1, z1, n, y) => { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); box(x, z, x + 0.85, z + 0.85, y, y + 0.35, i % 3 ? '#c3cbd8' : '#a9b4c6'); } };
    walls(grow(A, -0.45), 0, 4.5, 'wg'); band(A, 4.4, 4.5, '#e9e6df'); walls(A, 4.5, 16.4, ['aS', 'tall', 'tall', 'aW']); roof(A, 16.4, 16.9, WHITE, 0, 1.1); win(8, -28, 19, -19.5, 16, 16.9);
    walls(grow(B, -0.45), 0, 5, 'wg'); band(B, 4.9, 5, '#e9e6df'); walls(B, 5, 17.6, ['bS', 'tall', 'tall', 'bW']); roof(B, 17.6, 17.9, WHITE, 0, 1.1); win(33, -20, 44, -10.5, 20, 17.9);
    walls(P, 0, 6, ['pS', 'pS', 'pW', 'pW']); roof(P, 6, 6.4, WHITE, 0.8, 0.35, 0.55); for (const [a, b] of [[[1.6, 7.1, -75.8], [1.6, 7.1, -50.4]], [[1.6, 7.1, -50.4], [8, 7.1, -50.4]], [[10.5, 7.1, -50.4], [21, 7.1, -50.4]]]) bar(a, b, 0.4, 0.3, ORANGE);
    walls(grow(C, -1.1), 6.4, 10.4, 'rec'); band(C, 10.3, 10.4, '#d8d3a8'); walls(C, 10.4, 16.4, ['cS', 'cS', 'cW', 'cW']); roof(C, 16.4, 16.7, LEMON, 0, 1.3); box(10.4, -70, 17.2, -60, 16.7, 17, '#d8d4b4', 'du'); flat('rib', 10.4, -70, 17.2, -60, 17);
    walls(D, 0, 5, 'tall'); walls(D, 5, 18, 'ts'); roof(D, 18, 18.3, MINT, 0, 0.8, 0.5, null); flat('pvt', 28.3, -72.2, 45.7, -53.4, 18.4);
    // 가운데: 옥상 마당과 뚫린 중정, 골 지붕을 얹은 나무빛 덩어리 둘
    for (const q of [R(7, -54, 22.5, -33), R(22.5, -54, 31.5, -50.5), R(31.5, -54, 47, -35), R(22.5, -39.5, 31.5, -33)]) { walls(q, 0, 12.7, 'tall'); g.prism('wall', q, 12.7, 13.2, WHITE, null); g.prism('deck', q, 13.1, 13.2, '#fff', '#fff', false); }
    { const [a, b, c, d] = R(22.5, -50.5, 31.5, -39.5); for (const [p, q] of [[d, c], [c, b], [b, a], [a, d]]) face('lav', p, q, 5, 13.2); g.prism('deck', [a, b, c, d], 4.9, 5, '#e8e4ee', '#e8e4ee', false); box(27.8, -50, 31.4, -45, 5, 11.6, MINT, 'du'); box(27.8, -50, 31.4, -45, 11.5, 11.6, '#e2d3bd', 'dnsew'); }
    for (const [x0, z0, x1, z1] of [[6, -46.2, 22.4, -39.4], [38.6, -52.4, 47.4, -42]]) { const y = x0 < 9 ? 0 : 13.2, q = R(x0, z0, x1, z1); walls(q, y, 14.4, 'wd'); box(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, 14.4, 14.7, '#a5a19f', 'u'); flat('rib', x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, 14.7); } box(5.9, -43.4, 6, -42.7, 1, 12.6, '#8d7f78', 'ed');
    stairs([9.3, 6.3, -49.2], [3, 3, -49.2], 1.7); box(1.6, -50, 3.1, -46.4, 2.7, 3, ORANGE); stairs([3, 2.9, -47.2], [9.4, 0.1, -47.2], 1.7); box(23.5, -24, 26, -17, 4.2, 4.5, '#cfd884'); stairs([24.8, 4.4, -17.2], [24.8, 0.1, -9.6], 1.7);
    for (const [x, z, a] of [[5.2, -9.6, 0.5], [8.6, -8.4, -0.5]]) g.add('wall', new THREE.TorusGeometry(1.7, 0.24, LOW ? 4 : 6, LOW ? 8 : 16, PI), x, 0, z, WHITE, { ry: a, sy: 1.15 }); for (const [x, z] of [[4.4, -6.6], [7.4, -6], [10.2, -6.8]]) g.ball('wall', x, 0.35, z, 0.55, 0.45, 0.55, WHITE, { d: 1 });
    if (!LOW) { for (let i = 0; i < 12; i++) { box(3.7, -27.2 + i * 0.88 + 0.05, 4, -27.2 + i * 0.88 + 0.23, 6.4, 13.6, WHITE, 'dw'); box(4.4 + i * 0.88, -16.4, 4.58 + i * 0.88, -16.1, 6.4, 13.6, WHITE, 'dn'); } }
  };

  const ele = () => {
    const F = [0, 5, 9.2, 13.4, 17.6], top = 21.8, W = 2.7, storey = (p, i, pic) => walls(grow(p, -0.55), F[i], F[i] + W + (i ? 0 : 1), pic), white = (p, i, r = 1.3) => band(p, F[i] + W + (i ? 0 : 0.8), (F[i + 1] ?? top) + 0.05, WHITE, r), brick = (p, i) => band(grow(p, -0.2), F[i] + W, F[i + 1] + 0.05, BRICK, 0.9);
    // 북서쪽 벽돌 동: 흰 아치 1층, 유리 2층, 그 위 세 층은 벽돌
    { const p = R(11.4, 23.5, 62, 47.2), q = R(17.3, 22.3, 57, 44.3); storey(p, 0, 'ar'); roof(p, 3.7, 5, WHITE, 1.3, 0.6); walls(grow(q, -0.5), 5, 9, 'rg'); band(q, 8.9, 9, '#a97a69'); walls(q, 9, 21.6, ['hS', 'hW', 'hS', 'hW']); roof(R(17.3, 31.8, 57, 44.3), 21.6, 21.7, WHITE, 0, 0.8, 0.35);
      const lo = 22.8, hi = 24.9, z0 = 22.3, z1 = 31.8, X = 39.7 / 7; for (let i = 0; i < 7; i++) flat('pv', 17.4 + i * X, z0, 17.2 + (i + 1) * X, z1, lo + 0.12, hi + 0.12); g.quad('wall', [17.3, lo, z1], [57, lo, z1], [57, hi, z0], [17.3, hi, z0], [0, 0.98, 0.2], '#f1f2f0'); g.quad('wall', [17.3, 20.2, z1], [57, 20.2, z1], [57, lo, z1], [17.3, lo, z1], [0, 0, 1], BRICK); g.quad('wall', [57, 20.2, z0], [17.3, 20.2, z0], [17.3, hi, z0], [57, hi, z0], [0, 0, -1], BRICK); g.quad('wall', [17.3, 20.2, z0], [17.3, 20.2, z1], [17.3, lo, z1], [17.3, hi, z0], [-1, 0, 0], BRICK); g.quad('wall', [57, 20.2, z1], [57, 20.2, z0], [57, hi, z0], [57, lo, z1], [1, 0, 0], BRICK); }
    // 가운데 몸통과 동쪽 동: 한 지붕 아래 다섯 층
    { const p = [[62, 77.5], [111, 77.5], [111, 55.5], [84, 55.5], [84, 15], [62, 15]]; for (let i = 0; i < 5; i++) storey(p, i, i ? (i === 2 ? 'rg' : 'rb') : 'ar'); for (const i of [0, 1, 2]) white(p, i); brick(p, 3); roof(p, F[4] + W, top, WHITE, 1.3, 0.8); box(68, 38.5, 71.6, 58, top, top + 1, '#e4e6e5', 'du'); flat('sky', 68, 38.5, 71.6, 58, top + 1); }
    // 남쪽 동: 서쪽 끝이 층마다 물러난다
    { const a = R(17, 68.6, 76, 87.6), b = R(21.5, 68, 76, 87.6), c = R(30, 66, 75.5, 87.3); storey(a, 0, 'ar'); roof(a, 3.7, 5, WHITE, 1.3, 0.7); storey(b, 1, 'rb'); roof(b, F[1] + W, 9.2, WHITE, 1.3, 0.7); storey(c, 2, 'rb'); brick(c, 2); storey(c, 3, 'rg'); roof(c, F[3] + W, 17.6, WHITE, 1.3, 0.8); }
    for (const p of [R(78, 74, 89.6, 85.6), R(92, 74, 110.4, 85.2)]) { walls(grow(p, -0.5), 0, 3.3, 'rg'); band(p, 3.2, 5, WHITE, 2.2); }
    // 두 동 사이 마당: 유리 벽 위의 나무 데크와 흰 보
    walls(R(41, 44, 62.5, 68), 0, 9.1, 'gw'); flat('dk', 41, 44, 62.5, 68, 9.2); box(41, 44, 41.4, 68, 9.1, 10.3, BRICK); box(47, 44, 47.4, 67, 9.1, 10.1, '#e6d9c8'); band(R(54.2, 43.5, 57.2, 68), 16.3, 17.6, WHITE, 0.4); for (const z of [47, 52, 57, 62]) { box(49, z, 52, z + 1.2, 9.2, 9.8, WHITE); box(58.2, z + 1, 61, z + 2.2, 9.2, 10, '#d5dadb'); }
    // 체육관: 톱니 지붕 네 줄
    { const [x0, z0, x1, z1] = [87, 9, 109.8, 37], lo = 17.8, hi = 20.3, d = (z1 - z0) / 4; walls(R(x0, z0, x1, z1), 0, lo, 'bk'); for (let i = 0; i < 4; i++) { const a = z0 + i * d, b = a + d; g.quad('wall', [x1, lo, a], [x0, lo, a], [x0, hi, a], [x1, hi, a], [0, 0, -1], '#e6e8e8'); for (const [x, s] of [[x0, -1], [x1, 1]]) g._push(g._p('wall'), s < 0 ? [x, lo, a, x, lo, b, x, hi, a] : [x, lo, b, x, lo, a, x, hi, a], [s, 0, 0], new THREE.Color(BRICK).toArray(), [0, 0, 1, 0, 0, 1], [0, 1, 2], 0); g.quad('wall', [x0, lo, b], [x1, lo, b], [x1, hi, a], [x0, hi, a], [0, 0.95, 0.32], '#f1f2f0'); for (let j = 0; j < 4; j++) flat('pv', x0 + 0.1 + j * 5.7, a + 0.15, x0 - 0.1 + (j + 1) * 5.7, b - 0.1, lo + 0.16, hi + 0.1); } }
    for (const [x, s] of [[38.5, 1], [96.5, -1]]) for (const [a, b] of [[[x, 0, 110], [x, 2.2, 110]], [[x, 0, 114.4], [x, 2.2, 114.4]], [[x, 2.2, 110], [x, 2.2, 114.4]]]) bar(a, b, 0.14, 0.14, WHITE); for (const z of [97.4, 112.6]) { box(105.9, z - 0.1, 106.1, z + 0.1, 0, 2.9, '#8a9094'); box(105.1, z - 0.05, 106.9, z + 0.05, 2.6, 3.8, WHITE, ''); }
  };

  for (const s of SCHOOLS) {
    g.at(s.at[0], 0, s.at[1], -s.turn, () => { const [a, X, Z] = YARD[s.id], c = Math.cos(s.turn), n = Math.sin(s.turn); (s.id === 'kid' ? kid : ele)();
      const p = [...LOTS.find((l) => schoolOf(l) === s).p].reverse().map(([x, z]) => { const u = x - s.at[0], v = z - s.at[1]; return [u * c + v * n, v * c - u * n]; }), t = ([x, z]) => [(x - X + a) / YW, 1 - (z - Z) / YH]; g.quad('lot', ...p.map(([x, z]) => [x, 0.03, z]), [0, 1, 0], '#fff', p.flatMap(t)); });
  }
  g.build(M, { cast: false, receive: false, group: root });
  // 나무: 조감도의 가로수와 마당 나무
  const r = rng(27), bag = [], put = (s, list) => list.forEach(([x, z, k = 1], i) => { if (!LOW || i % 2 === 0) bag.push([...place(s, x + (r() - 0.5) * 0.8, z + (r() - 0.5) * 0.8), k * (0.72 + r() * 0.24)]); }), along = (x0, z0, x1, z1, n, k) => Array.from({ length: n }, (_, i) => [x0 + ((x1 - x0) * i) / (n - 1), z0 + ((z1 - z0) * i) / (n - 1), k]), [K, E] = SCHOOLS;
  put(K, [...along(-0.3, -70, 0.8, -26, 4, 0.7), [3, -2.6, 0.8], [12, -4.6], [19, -11.5], [30, -4.4, 0.8], [38, -3.6, 0.8], [23, -76, 0.9], [25, -64, 0.8], [50, -45, 0.8]]);
  put(E, [...along(8, 8, 56, 5, 5), ...along(5, 24, 6.5, 60, 5, 1.1), ...along(12, 74, 13, 92, 2, 1.1), ...along(24, 91.4, 104, 91.4, 6, 0.7), ...along(42, 130, 108, 129.6, 6), ...along(113.4, 99, 114, 125, 3, 0.9), [9, 98], [11, 109], [13, 126], [23, 130], [31, 124], [32, 113]]);
  plant(root, LOW ? 'far' : 'broad', bag); for (const o of root.children) if (o.isInstancedMesh) o.castShadow = o.receiveShadow = false;
  return { root, night(on, k) { mt.emissiveIntensity = on ? 0.95 * k : 0; } }; // 밤에는 창에 은은하게 불이 든다
}
