// 단지 바닥 그림: 공식 배치도를 보고 길·광장·놀이터를 캔버스에 다시 그린다 (미니맵도 같은 그림을 쓴다)
import * as D from '../data/site.js';
import { LOTS, USE, RIVER, ROADS, RAIL } from '../data/around.js';
import { canvas, mottle, speckle, rng, LOW, FONT } from './kit.js';

export const AREA = { x0: -118, x1: 118, z0: -84, z1: 84 };
const W = AREA.x1 - AREA.x0, H = AREA.z1 - AREA.z0, V = D.V;
const poly = (g, p) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); };
const curve = (g, p) => { g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) { const [x, z] = p[i], [u, v] = p[i + 1]; g.quadraticCurveTo(x, z, (x + u) / 2, (z + v) / 2); } g.lineTo(...p[p.length - 1]); };
const oval = (g, [x, z], a, b, r = 0) => { g.beginPath(); g.ellipse(x, z, a, b, r, 0, 7); };
// 건물이 앉은 자리 (세대 외곽선 + 계단·승강로)
export const footprints = () => D.DONG_IDS.map((d) => ({
  d,
  units: Object.keys(D.DONGS[d].units).map((l) => { const u = D.unitInfo(d, l); return D.unitOutline(u.type, u.place).map(([x, z]) => D.toWorld(u.wing, x, z)); }),
  cores: D.DONGS[d].cores.map((c) => { const w = D.DONGS[d].wings[c.w], q = (x, z) => D.toWorld(w, c.u + (c.flip ? -x : x), z), t = c.alt ? -16 : -17; return c.near ? [q(-0.2, -13.95), q(2.35, -13.95), q(2.35, t), q(5.45, t), q(5.45, -12.3), q(4.42, -12.3), q(4.42, -7.3), q(2.75, -7.3), q(2.75, -0.8), q(0, -0.8), q(0, -8.3), q(-0.2, -8.3)] : c.id === 1 ? [q(-2.55, -14.1), q(0.05, -14.1), q(0.05, t), q(2.85, t), q(4.4, -9.3), q(2.75, -0.8), q(0, -0.8), q(-2.55, -6.5)] : [q(-4.1, -14.45), q(-0.6, -14.45), q(-0.6, -12.45), q(4.1, -12.45), q(4.1, -6.5), q(-4.1, -6.5)]; }),
}));
const ANNEX = [D.SHOPS, D.KIDS_STATION, D.KIDS_CLUB, D.GROWING, ...D.SIDE.map(D.sidePoly)];
const WEST = [[-108.5, -84], [-104.5, -60], [-94, 0], [-80, 84]];
const LOOP = [V(818, 760), V(806, 690), V(806, 610), V(838, 545), V(890, 514), V(942, 524), V(964, 572), V(946, 628), V(915, 672), V(902, 720), V(900, 770)];
const ROAD = [V(785, 960), V(785, 780), V(792, 740), V(902, 740), V(920, 780), V(932, 960)];
const south = (a, b, o = 0) => { const p = []; for (let x = a; x < b; x += 6) p.push([x, D.southZ(x) + o]); return [...p, [b, D.southZ(b) + o]]; }; // 남쪽 도로와 나란한 선

// 단지 밖 예정 용지. 부지 둘레를 넓게 칠해서 부지 사이의 빈틈이 길로 보이게 한다
export function lots(g) {
  const bank = [...RIVER.map((r) => [r[0], r[1]]), ...[...RIVER].reverse().map((r) => [r[0], r[4]])], all = [...LOTS.map((l) => [l.p, USE[l.use].land]), [bank, '#a3b880']], line = (w, c, p) => { g.lineWidth = w; g.strokeStyle = c; curve(g, p); g.stroke(); };
  g.lineJoin = g.lineCap = 'round'; for (const [w, c] of [[38, '#5d6062'], [6, '#cbc7bf']]) { g.lineWidth = w; g.strokeStyle = c; for (const [p] of all) { poly(g, p); g.stroke(); } }
  for (const [p, c] of all) { poly(g, p); g.fillStyle = c; g.fill(); }
  for (const k of [1, 4]) line(3, '#cfcabf', RIVER.map((r) => [r[0], r[k] + (k === 1 ? 9 : -9)])); // 강변 산책로
  line(25, '#cbc7bf', ROADS[0][1]); line(19, '#5d6062', ROADS[0][1]); line(12, '#5d6062', ROADS[1][1]);
  for (const [w, p] of ROADS) { line(0.5, '#e2c464', p); if (w > 16) { g.setLineDash([5, 7]); for (const s of [-1, 1]) line(0.4, '#e9e7e1', p.map(([x, z]) => [x + s * w * 0.2, z])); g.setLineDash([]); } }
  line(11, '#8f8a82', RAIL); for (const s of [-2.4, 2.4]) line(1.6, '#5b5652', RAIL.map(([x, z]) => [x, z + s]));
}
function paint(g, mask) { // mask: 잔디만 빨갛게(#f00) 칠하고 나머지는 이 색으로 채운다
  const hard = (c) => mask || c;
  const paver = (cols, bw, bh, seed) => { if (mask) return mask; const c = canvas(256, 256, (x) => { const r = rng(seed); x.fillStyle = '#a9a398'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 4 / bh; j++) for (let i = -1; i < 4 / bw; i++) { x.fillStyle = cols[(r() * cols.length) | 0]; x.fillRect((i + (j % 2) / 2) * bw * 64, j * bh * 64, bw * 64 - 1, bh * 64 - 1); } }), p = g.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / 64)); return p; };
  const gray = paver(['#cbc7bf', '#bfbbb3', '#d6d2ca', '#b3afa8', '#c7c3bb'], 0.4, 0.2, 5), warm = paver(['#dccfb9', '#d3c5ad', '#e4d8c4'], 0.4, 0.2, 8), walk = paver(['#d4d0c8', '#cac6be', '#dcd8d1'], 0.6, 0.3, 11);
  const stroke = (w, c, p) => { g.lineWidth = w; g.strokeStyle = c; curve(g, p); g.stroke(); }, fill = (c, p) => { poly(g, p); g.fillStyle = c; g.fill(); };
  g.lineCap = g.lineJoin = 'round';
  // 바깥 땅: 북쪽 수변공원 산책로, 서쪽 25m 도로, 동쪽 공원길
  g.fillStyle = hard('#a9b189'); g.fillRect(AREA.x0, AREA.z0, W, H);
  if (!mask) {
    lots(g); stroke(7, walk, [[-118, -70], [-70, -74], [-20, -70], [30, -56], [70, -46], [118, -43]]); stroke(4.5, walk, [[52, -84], [56, -66], [58, -52]]); stroke(4.5, walk, [[104, -84], [103, -20], [97, 56]]);
    const w = (o) => WEST.map(([x, z]) => [x + o, z]); stroke(29, '#c9c5bd', w(-20)); stroke(22, '#5d6062', w(-20)); stroke(0.28, '#e9c55c', w(-20)); g.setLineDash([3, 3]); stroke(0.18, '#f1f0ec', w(-26)); stroke(0.18, '#f1f0ec', w(-14)); g.setLineDash([]);
  }
  if (!mask) fill(walk, [[-88, 79], [-76, 79], [-76, 84], [-88, 84]]); // 왕숙역 쪽으로 꺾는 모퉁이
  for (const { p: [a, b, ...q], use } of LOTS) if (a[0] > -90 && a[0] < 118 && a[1] > 70 && a[1] < 90 && b[1] < 100) { const e = Math.min(118, b[0]); fill(mask || USE[use].land, [[a[0], D.southZ(a[0]) + 9], ...south(a[0], e, 9), [e, D.southZ(e) + 9], [b[0], b[1] + 3], [a[0], a[1] + 3]]); } // 길 건너 용지를 보도 끝까지 잇는다. 배치도의 도로 선과 단지 앞 보도 사이가 벌어져 길이 두 겹으로 보였다
  // 남쪽 보도와 도로, 단지 잔디
  g.lineCap = 'butt'; stroke(22.4, hard(walk), south(-86, 118, -1.15)); stroke(11.9, hard('#5d6062'), south(-93, 118)); stroke(4, hard(gray), south(-85, 85, -7.95)); g.lineCap = 'round';
  fill(mask ? '#f00' : '#93a86c', D.BOUNDARY);
  if (!mask) {
    g.save(); poly(g, D.BOUNDARY); g.clip(); const r = rng(4); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,146,82' : '168,182,120'},${0.05 + r() * 0.1})`; oval(g, [-95 + r() * 190, -60 + r() * 120], 2 + r() * 7, 2 + r() * 6, r() * 3); g.fill(); } g.restore();
    for (const [a, b] of [[-88, -5], [34, 118]]) for (const o of [-0.08, 0.27]) stroke(0.15, '#e9c55c', south(a, b, o));
    g.fillStyle = '#f1efe9'; for (const x of [-84, -4.4, 29.6]) for (let i = 0; i < 12; i++) g.fillRect(x, D.southZ(x + 1.7) - 5.55 + i * 0.96, 3.4, 0.5);
    oval(g, D.LAWN.c, D.LAWN.rx, D.LAWN.rz); g.fillStyle = '#a3bb74'; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,220,.10)'; for (let i = -10; i < 10; i += 2) g.fillRect(D.LAWN.c[0] + i * 1.7, D.LAWN.c[1] - 18, 1.7, 36); g.restore();
  }
  oval(g, D.LAWN.c, D.LAWN.rx + 0.6, D.LAWN.rz + 0.6); g.lineWidth = 2.2; g.strokeStyle = hard(warm); g.stroke();
  for (const [w, p] of D.PATHS) { if (!mask) stroke(w + 0.3, '#a39e94', p); stroke(w, hard(gray), p); }
  // 동 출입구로 들어가는 길
  for (const d of D.DONG_IDS) for (const c of D.DONGS[d].cores) { const w = D.DONGS[d].wings[c.w], q = (x, z) => D.toWorld(w, c.u + (c.flip ? -x : x), z), e = c.near ? 2.5 : 0.2, p = c.id === 1 ? [q(e, -14.2), q(e, -17), q(-8, -17.4), q(-8, -13.6)] : [q(-0.7, -12.3), q(1.2, -12.3), q(1.8, -20.5), q(-1.8, -20.5)]; fill(hard(gray), p); g.lineWidth = 1.2; g.strokeStyle = hard(gray); g.stroke(); }
  fill(hard(gray), [V(620, 402), V(662, 292), V(720, 208), V(766, 262), V(806, 334), V(760, 352), V(700, 352)]); // 1703·1702동 사이 마당
  fill(hard(gray), [V(1010, 580), V(1070, 512), V(1150, 540), V(1100, 590), V(1028, 660)]);
  // 주민운동시설
  fill(hard('#b8b3a6'), D.GYM); if (!mask) { g.strokeStyle = '#9a9588'; g.lineWidth = 0.25; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 0.12; const c = V(556, 622); g.strokeRect(c[0] - 5, c[1] - 3, 10, 6); }
  // 플레이가든, 유아놀이터
  { const { c, rx, rz } = D.PLAY; oval(g, c, rx, rz, 0.05); g.fillStyle = hard('#cf9a6c'); g.fill();
    if (!mask) { oval(g, c, rx - 1, rz - 1.1, 0.05); g.fillStyle = '#ead9bd'; g.fill(); g.fillStyle = '#7fb0c4'; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.2832, k = 1 + 0.09 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 3); g.lineTo(c[0] + Math.cos(a) * (rx - 3) * k, c[1] + Math.sin(a) * (rz - 3) * k); } g.fill(); for (const [dx, dz, r, col] of [[-3.6, -4.6, 1.5, '#f0d27a'], [3.4, 5.6, 1.3, '#f0d27a'], [-4.4, 3.8, 2.0, '#a9d0dc'], [3.8, -4.8, 2.2, '#a9d0dc'], [0.6, 1, 3.2, '#5f97b0'], [-1.4, 7.4, 1.0, '#e8e6df']]) { g.fillStyle = col; oval(g, [c[0] + dx, c[1] + dz], r, r); g.fill(); } } }
  fill(hard('#b98a63'), [V(446, 498), V(520, 432), V(536, 452), V(470, 548), V(434, 540)]);
  oval(g, D.TODDLER.c, D.TODDLER.r, D.TODDLER.r * 1.08); g.fillStyle = hard('#e8c4b6'); g.fill(); if (!mask) { oval(g, D.TODDLER.c, 4.3, 4.6); g.fillStyle = '#eedbc6'; g.fill(); oval(g, [D.TODDLER.c[0] + 1.3, D.TODDLER.c[1] + 1.2], 2.2, 2); g.fillStyle = '#a9cbb9'; g.fill(); }
  // 차량 진입로와 회차로
  stroke(8.2, hard('#d8d4cb'), LOOP); fill(hard('#5d6062'), ROAD); stroke(7, hard('#5d6062'), LOOP);
  if (!mask) { stroke(0.16, '#e9c55c', [V(848, 900), V(846, 745)]); g.fillStyle = '#f1efe9'; for (let i = 0; i < 17; i++) g.fillRect(6.4 + i * 1.18, 54.7, 0.62, 3.6); for (const x of [829, 868]) { const [a, b] = V(x, 840); g.strokeStyle = '#f1efe9'; g.lineWidth = 0.14; g.beginPath(); g.moveTo(a, b + 3); g.lineTo(a, b - 1); g.lineTo(a - 0.5, b); g.moveTo(a, b - 1); g.lineTo(a + 0.5, b); g.stroke(); } }
  // 소방차 전용구역
  for (const [x, z, a] of D.FIRE) {
    g.save(); g.translate(x, z); g.rotate(a); g.fillStyle = hard(gray); g.fillRect(-6.4, -3.3, 12.8, 6.6);
    if (!mask) { g.strokeStyle = '#e3b93f'; g.lineWidth = 0.32; g.strokeRect(-6, -3, 12, 6); g.lineWidth = 0.22; g.beginPath(); for (let i = -5; i < 6; i++) { g.moveTo(i, -3); g.lineTo(i + 0.6, -2.2); g.moveTo(i, 2.2); g.lineTo(i + 0.6, 3); } g.stroke(); g.fillStyle = '#e3b93f'; g.font = `800 1.5px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('소방차 전용', 0, 0); }
    g.restore();
  }
  // 건물 자리
  g.lineWidth = mask ? 3.4 : 1.1; g.strokeStyle = g.fillStyle = hard('#b1aca3');
  for (const p of [...footprints().flatMap((b) => [...b.units, ...b.cores]), ...ANNEX]) { poly(g, p); g.fill(); g.stroke(); }
  if (mask) {
    const rect = ([x, z], w, d, r) => { g.save(); g.translate(x, z); g.rotate(r); g.fillRect(-w / 2, -d / 2, w, d); g.restore(); };
    rect(D.CAFE.c, 14, 8, D.CAFE.r); rect(D.SUNKEN.c, D.SUNKEN.w + 4, D.SUNKEN.d + 4, D.SUNKEN.r); rect([15, 50], 32, 7, 0); for (const [x, z] of [...D.RECYCLE, ...D.PAVILION]) rect([x, z], 7, 7, 0.6);
    g.lineWidth = 14; g.beginPath(); g.moveTo(D.RAMP.x, D.RAMP.z + 4); g.lineTo(D.RAMP.x + Math.cos(D.RAMP.r) * 30, D.RAMP.z + Math.sin(D.RAMP.r) * 30); g.stroke(); for (const c of D.PARASOL) { oval(g, c, 2.6, 2.6); g.fill(); }
  }
}
export function groundCanvas() {
  const px = LOW ? 2560 : 4096, s = px / W, h = Math.round(H * s);
  return canvas(px, h, (g) => { g.setTransform(s, 0, 0, s, -AREA.x0 * s, -AREA.z0 * s); paint(g, false); g.setTransform(1, 0, 0, 1, 0, 0); mottle(g, px, h, 0.16, 60, 6); speckle(g, px, h, 0.09); });
}
// 나무·벤치를 놓아도 되는 잔디인지 알려 주는 함수
export function grassMask() {
  const s = 3, w = W * s, h = H * s, c = canvas(w, h, (g) => { g.setTransform(s, 0, 0, s, -AREA.x0 * s, -AREA.z0 * s); paint(g, '#000'); }), d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const at = (x, z) => { const i = ((x - AREA.x0) * s) | 0, j = ((z - AREA.z0) * s) | 0; return i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4] > 128; };
  return (x, z, r = 0) => at(x, z) && (r <= 0 || [0, 1, 2, 3, 4, 5, 6, 7].every((k) => at(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r)));
}
// 눈 그림. 빨강: 바닥에 쌓인 정도(잔디와 들판은 두껍게, 길과 광장은 쓸어 낸 만큼 얇게, 차도는 조금), 초록: 이 높이(m × 32)까지는 지붕에 가려 눈이 없다, 파랑: 건물 높이(m × 2.5). 눈송이가 방 안에 내리지 않게 한다
export function snowCanvas() {
  const s = LOW ? 5 : 8, thin = '#6e0000', road = '#300000'; return canvas(W * s, H * s, (g) => {
    const stroke = (w, c, p) => { g.lineWidth = w; g.strokeStyle = c; curve(g, p); g.stroke(); }, fill = (c, p) => { poly(g, p); g.fillStyle = c; g.fill(); };
    g.setTransform(s, 0, 0, s, -AREA.x0 * s, -AREA.z0 * s); paint(g, thin); poly(g, D.BOUNDARY); g.rect(AREA.x0, AREA.z0, W, H); g.fillStyle = '#f00'; g.fill('evenodd'); g.lineCap = 'butt';
    stroke(29, thin, WEST.map(([x, z]) => [x - 20, z])); stroke(22, road, WEST.map(([x, z]) => [x - 20, z])); stroke(22.4, thin, south(-86, 118, -1.15)); stroke(11.9, road, south(-93, 118)); fill(road, ROAD); stroke(7, road, LOOP);
    g.globalCompositeOperation = 'lighter'; const top = (h) => Math.round(Math.min(255, h * 2.5)), tent = (h, [x, z], w, d, r = 0) => { g.save(); g.translate(x, z); g.rotate(r); g.fillStyle = `rgb(0,${Math.round(h * 32)},0)`; g.fillRect(-w / 2, -d / 2, w, d); g.restore(); };
    for (const { d, units, cores } of footprints()) { const roof = (f) => D.floorY(d, f) + D.STOREY; Object.keys(D.DONGS[d].units).forEach((l, i) => fill(`rgb(0,${Math.round((D.floorY(d, 2) - 0.3) * 32)},${top(roof(d === '1702' && l <= 2 ? 29 : D.unitInfo(d, l).hi))})`, units[i])); cores.forEach((p, i) => fill(`rgb(0,0,${top(roof(D.DONGS[d].cores[i].top))})`, p)); }
    g.globalCompositeOperation = 'lighten'; g.lineWidth = 1.2; for (const { d, cores } of footprints()) cores.forEach((p, i) => { poly(g, p); g.strokeStyle = `rgb(0,0,${top(D.floorY(d, D.DONGS[d].cores[i].top) + D.STOREY)})`; g.stroke(); }); g.globalCompositeOperation = 'lighter'; // 홀과 세대 사이 벽 틈으로 눈송이가 새지 않게 홀 둘레를 넓힌다
    for (const p of ANNEX) fill(`rgb(0,0,${top(3.5)})`, p); const { GATE: G, RAMP: R } = D; tent(4.6, [(G.x0 + G.x1) / 2, (G.z0 + G.z1) / 2], G.x1 - G.x0, G.z1 - G.z0); tent(3.3, [R.x + (Math.cos(R.r) * R.hole) / 2, R.z + (Math.sin(R.r) * R.hole) / 2], R.hole + 1.8, R.w + 1.5, R.r); tent(3, D.CAFE.c, D.CAFE.w + 0.6, D.CAFE.d + 0.6, D.CAFE.r); tent(2.9, [24, 46.1], 3.6, 3.8);
    for (const [x, z, a] of D.RECYCLE) tent(2.4, [x, z], 5.6, 3.8, a); for (const [x, z, a] of D.PAVILION) tent(2.4, [x, z], 4.2, 4.2, a); for (const c of D.PARASOL) { oval(g, c, 1.5, 1.5); g.fillStyle = 'rgb(0,76,0)'; g.fill(); }
  });
}
export const beam = (d2) => 97.3 / (21.16 + d2) ** 1.5; // 등에서 옆으로 떨어진 거리(제곱)마다 바닥에 닿는 빛 0~1
// 밤 불빛 그림. 빨강: 가로등이 바닥을 비추는 밝기(멀어질수록 어두워진다), 초록: 설날 광장의 등(seol.js). 제곱근으로 적는다
export function lampCanvas(lamps) {
  const s = LOW ? 3 : 5, R = 17, f = (d) => beam(d * d), e = f(R); return canvas(W * s, H * s, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W * s, H * s); g.setTransform(s, 0, 0, s, -AREA.x0 * s, -AREA.z0 * s); g.globalCompositeOperation = 'lighten';
    for (const [x, z] of lamps) { const q = g.createRadialGradient(x, z, 0, x, z, R); for (let i = 0; i <= R; i++) q.addColorStop(i / R, `rgb(${Math.round(255 * Math.sqrt((f(i) - e) / (1 - e)))},0,0)`); g.fillStyle = q; oval(g, [x, z], R, R); g.fill(); }
    g.globalCompositeOperation = 'lighter'; const [x, z] = D.LAWN.c, q = g.createRadialGradient(x, z, 0, x, z, 21); for (const [t, v] of [[0, 200], [0.42, 188], [0.6, 150], [0.8, 78], [1, 0]]) q.addColorStop(t, `rgb(0,${v},0)`); g.fillStyle = q; oval(g, [x, z], 21, 21); g.fill();
  });
}
export const MAP_SCALE = 5;
export function siteMap(ground) { // 미니맵용
  const s = MAP_SCALE; return canvas(W * s, H * s, (g) => {
    g.imageSmoothingQuality = 'high'; g.drawImage(ground, 0, 0, W * s, H * s); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, W * s, H * s); g.setTransform(s, 0, 0, s, -AREA.x0 * s, -AREA.z0 * s); g.lineJoin = 'round';
    g.fillStyle = '#8d9aa0'; for (const p of ANNEX) { poly(g, p); g.fill(); }
    for (const b of footprints()) {
      g.fillStyle = '#6d7a82'; for (const p of b.cores) { poly(g, p); g.fill(); } g.fillStyle = '#4f6472'; g.strokeStyle = '#f4f3ef'; g.lineWidth = 0.35; for (const p of b.units) { poly(g, p); g.fill(); g.stroke(); }
    }
  });
}
