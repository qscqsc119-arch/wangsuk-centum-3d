// 공사장: 연도 막대에서 우리 단지가 다 지어지기 전의 모습. 크레인과 울타리, 흙더미는 모두 연출이다
import * as THREE from 'three';
import * as D from '../data/site.js';
import { Geo, materials, tex, canvas, mottle, speckle, rng, std } from './kit.js';

const TOP = 118; // 크레인 높이. 건물 위로 나온 만큼만 남기고 땅속으로 내려 둔다
export function buildWorks() {
  const root = new THREE.Group(), cranes = new THREE.Group(), g = new Geo(), r = rng(41), { O } = materials(), arms = [];
  const soil = std({ roughness: 1, map: tex(canvas(1024, 1024, (c, S) => { c.fillStyle = '#c0a886'; c.fillRect(0, 0, S, S); mottle(c, S, S, 0.2, 18, 5); c.lineWidth = 5; for (let i = 0; i < 34; i++) { const x = r() * S, y = r() * S, a = r() * 6.3, b = a + r() * 1.6 - 0.8, n = 160 + r() * 420; c.strokeStyle = r() < 0.6 ? 'rgba(126,100,70,.2)' : 'rgba(232,216,188,.24)'; for (const o of [-6, 6]) { c.beginPath(); c.moveTo(x - o * Math.sin(a), y + o * Math.cos(a)); c.quadraticCurveTo(x + (Math.cos(a) * n) / 2 - o * Math.sin(a), y + (Math.sin(a) * n) / 2 + o * Math.cos(a), x + Math.cos(b) * n - o * Math.sin(b), y + Math.sin(b) * n + o * Math.cos(b)); c.stroke(); } } speckle(c, S, S, 0.07); }), 230) }); soil.map.offset.set(0.5, 0.5); // 흙바닥과 차가 지나간 자국. 이음매가 단지 밖으로 나가게 반 칸 옮긴다
  g.prism('soil', D.BOUNDARY, -0.2, 0.4, '#ffffff'); D.BOUNDARY.forEach((a, i) => { const b = D.BOUNDARY[(i + 1) % D.BOUNDARY.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]); g.at(a[0], 0, a[1], -t, () => { g.box('wall', 0, 0, -0.1, n, 3.4, 0.1, '#f3f4f1'); g.box('wall', 0, 2.7, -0.13, n, 3.1, 0.13, '#3f9c80'); }); }); // 가설 울타리
  for (const d of D.DONG_IDS) { const w = D.DONGS[d].wings[0], c = D.DONGS[d].cores[0], [x, z] = D.toWorld(w, c.u, -4); g.at(x, 0, z, -w.r, () => g.box('soil', -15, 0.3, -11, 15, 0.7, 11, '#d8c9b0', 'd')); } // 동이 설 자리
  for (let i = 0; i < 9; i++) { const x = -60 + r() * 120, z = -34 + r() * 74, s = 2.6 + r() * 2.4; g.add('soil', new THREE.ConeGeometry(s * 1.5, s, 9), x, 0.4 + s / 2, z, '#e6d3b4'); } for (const [x, z, c] of [[24, 40, '#e8e6df'], [31, 40, '#7fa5b5'], [24, 44, '#e2b34c']]) g.box('wall', x - 3, 0.4, z - 1.2, x + 3, 3, z + 1.2, c); // 흙더미와 현장 사무실
  g.build({ ...O, soil }, { cast: false, group: root });
  // 타워크레인: 기둥과 도는 팔
  const mast = new Geo(), arm = new Geo(), Y = '#e9b93f'; for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) mast.box('metal', x - 0.14, 0, z - 0.14, x + 0.14, TOP, z + 0.14, Y); for (let y = 1; y < TOP; y += 2.4) { mast.box('metal', -0.8, y, -0.86, 0.8, y + 0.16, -0.76, Y); mast.box('metal', -0.8, y, 0.76, 0.8, y + 0.16, 0.86, Y); mast.box('metal', -0.86, y, -0.8, -0.76, y + 0.16, 0.8, Y); mast.box('metal', 0.76, y, -0.8, 0.86, y + 0.16, 0.8, Y); }
  arm.box('metal', -1.3, 0, -1.3, 1.3, 2.4, 1.3, '#f4f4f0'); arm.box('metal', -13, 2.4, -0.6, 42, 3, 0.6, Y); arm.box('metal', 0, 4.6, -0.12, 38, 4.86, 0.12, Y); arm.box('metal', -0.3, 3, -0.3, 0.3, 9, 0.3, Y); arm.box('stone', -13, 0.2, -1.1, -9.6, 2.6, 1.1, '#9a9d9c'); for (let x = 3; x < 38; x += 5) arm.box('metal', x - 0.1, 3, -0.1, x + 0.1, 4.7, 0.1, Y); arm.box('metal', 27.9, -16, -0.05, 28.1, 2.4, 0.05, '#4b5458'); arm.box('stone', 26.9, -17.6, -0.9, 29.1, -16, 0.9, '#c9c4ba');
  D.DONG_IDS.forEach((d, i) => { const w = D.DONGS[d].wings[0], c = D.DONGS[d].cores[0], [x, z] = D.toWorld(w, c.u + 9, -14), o = new THREE.Group(), a = arm.build(O, { cast: false }); mast.build(O, { cast: false, group: o }); a.position.y = TOP; a.rotation.y = i * 1.7; o.add(a); o.position.set(x, 0, z); cranes.add(o); arms.push(a); }); root.add(cranes);
  // k 동이 올라온 정도, h 동의 높이
  return { root, show(k, h) { root.visible = k < 0.985; cranes.visible = k > 0.02; cranes.position.y = Math.max(k * h + 20, 46) - TOP; }, tick(dt) { arms.forEach((a, i) => (a.rotation.y += dt * (i % 2 ? 0.11 : -0.09))); } };
}
