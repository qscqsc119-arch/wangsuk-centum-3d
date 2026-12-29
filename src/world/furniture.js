// 붙박이(주방·욕실·수납·가전)와 가구. 모두 기본 도형으로 만든다.
// 붙박이 자리는 공식 평면도 비례 [추정], 모양과 색은 마감재리스트 사진과 59A 모델하우스를 보고 단순하게 옮긴 것 [추정], 가구·소품은 배치 예시 [연출]
import { Matrix4, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { K, CEIL, metre } from '../data/units.js';
import { rng } from './kit.js';
import { face, slabOn } from './towers.js';

const TURN = { d: 0, u: Math.PI, r: Math.PI / 2, l: -Math.PI / 2 }, WAY = { d: 's', u: 'n', r: 'e', l: 'w' }, OPP = { n: 's', s: 'n', e: 'w', w: 'e' }, H90 = Math.PI / 2;
const TOP = '#f3efe8', GREIGE = '#d3cabd', OAK = '#dcc7a8', LINEN = '#ece4d6', WHITE = '#fbfaf7', STEEL = [0.95, 0.95, 0.94], BRIGHT = [1.12, 1.13, 1.11], NICKEL = '#a99d8d', INK = '#17191b';
export const IVORY = '#f7f2e7'; // PET 가구문
const inr = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
// r 자리에 f 쪽을 앞(+z)으로 두고 그린다. fn(폭, 깊이)
const stand = (g, t, r, f, fn) => { const [a, b, c, d] = metre(t, r), sw = f === 'l' || f === 'r'; g.at((a + c) / 2, 0, (b + d) / 2, TURN[f], () => fn(sw ? d - b : c - a, sw ? c - a : d - b)); };
// 사각형의 한 변을 1px씩 훑어 맞닿은 것이 같은 구간끼리 묶는다
export function segs([x0, y0, x1, y1], side, cls) {
  const hz = side === 'n' || side === 's', at = { n: y0 - 2, s: y1 + 2, w: x0 - 2, e: x1 + 2 }[side], a = hz ? x0 : y0, b = hz ? x1 : y1, n = Math.max(1, Math.round(b - a)), st = (b - a) / n, out = []; let cur;
  for (let i = 0; i < n; i++) { const p = a + (i + 0.5) * st, v = hz ? cls(p, at) : cls(at, p); if (cur && cur.v === v) cur.b = a + (i + 1) * st; else out.push((cur = { a: a + i * st, b: a + (i + 1) * st, v })); }
  return out.filter((s) => s.v);
}
// 변의 위치와 구간을 미터로
export const line = (t, r, side, a, b) => { const hz = side === 'n' || side === 's', at = { n: r[1], s: r[3], w: r[0], e: r[2] }[side], o = hz ? 0 : 1; return [(at - t.o[1 - o]) * K, (a - t.o[o]) * K, (b - t.o[o]) * K]; };
// 문짝이 나란한 장: 폭 w, 앞면이 z
const fronts = (g, w, z, y0, y1, col, pitch = 0.5, k = 'gloss') => { const n = Math.max(1, Math.round(w / pitch)), p = w / n; for (let i = 0; i < n; i++) g.box(k, -w / 2 + i * p + 0.002, y0 + 0.003, z - 0.018, -w / 2 + (i + 1) * p - 0.002, y1 - 0.003, z, col, 'n'); };
const leg = (g, x, z, h, col = OAK, r = 0.016) => g.cyl('wood', x, 0, z, r * 0.8, r, h, col, 8);
const pillow = (g, x, y, z, w, h, d, col, rx = 0, ry = 0) => g.at(x, y, z, ry, () => g.add('soft', ball16(), 0, 0, 0, col, { rx, sx: w / 2, sy: h / 2, sz: d / 2 }));
// 귀퉁이가 살아 있는 쿠션 모양: 공을 상자 쪽으로 부풀린다
let puff; const ball16 = () => { if (puff) return puff; const s = new SphereGeometry(1, 20, 12), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], q = (n) => Math.sign(n) * Math.abs(n) ** 0.62; p.setXYZ(i, q(v[0]), v[1] * (1 - 0.35 * Math.max(Math.abs(v[0]), Math.abs(v[2])) ** 4), q(v[2])); } s.computeVertexNormals(); return (puff = s); };
// 유리 상부장 한 짝: 은색 테두리와 유광 유리(x0~x1, 앞면이 z)
const glassDoor = (g, x0, x1, y0, y1, z) => { g.box('metal', x0 + 0.002, y0, z - 0.02, x1 - 0.002, y1, z - 0.002, '#c6c4bf'); g.box('glassy', x0 + 0.014, y0 + 0.012, z - 0.004, x1 - 0.014, y1 - 0.012, z, '#f0eadf', 'n'); };
// 홈바형 수납장: 서랍 3단, 세라믹 상판과 벽, 불 켜진 유리 상부장 (폭 w, 깊이 d, 높이 h)
function homebar(g, w, d, h, furn) {
  const z = d / 2, s = w / 2; g.box('soft', -s, 0, -z, s, 0.86, z - 0.02, '#8d8478'); for (const [a, b] of [[0.08, 0.34], [0.34, 0.6], [0.6, 0.855]]) g.box('gloss', -s + 0.002, a + 0.002, z - 0.02, s - 0.002, b - 0.002, z, GREIGE, 'n');
  g.box('ceram', -s, 0.86, -z, s, 0.9, z + 0.004); g.box('ceram', -s, 0.9, -z, s, 1.46, -z + 0.02); for (const q of [-1, 1]) g.box('gloss', q > 0 ? s - 0.02 : -s, 0.9, -z, q > 0 ? s : -s + 0.02, h, z, IVORY);
  g.box('coveOn', -s + 0.03, 1.448, -z + 0.03, s - 0.03, 1.459, -z + 0.06); g.box('soft', -s + 0.02, 1.46, -z, s - 0.02, h, z - 0.1, '#d9d3c7'); for (const q of [0, 1]) glassDoor(g, (q - 1) * (s - 0.02), q * (s - 0.02), 1.46, 2.08, z - 0.08); g.box('gloss', -s + 0.02, 2.084, z - 0.1, s - 0.02, h, z - 0.08, IVORY, 'n');
  if (!furn) return; // 커피 머신과 잔
  g.rbox('gloss', s - 0.4, 0.9, -z + 0.08, s - 0.12, 1.24, -z + 0.4, 0.02, '#c9c9c5'); g.box('gloss', s - 0.37, 0.98, -z + 0.4, s - 0.15, 1.1, -z + 0.402, '#26292b'); g.box('metal', s - 0.38, 0.9, -z + 0.4, s - 0.14, 0.925, -z + 0.5, STEEL); for (const x of [-s + 0.12, -s + 0.24]) g.cyl('gloss', x, 0.9, -z + 0.2, 0.032, 0.042, 0.08, x < -s + 0.2 ? '#e8d9bd' : '#ffffff', 18);
}

export function fixtures({ t, g, lid, opt, solid, room, hit }) {
  const F = t.fix, P = t.at, M = (r) => metre(t, r), cab = [...F.counter, F.island], busy = [...cab, F.fridge.r], furn = opt.furn, kit = opt.kit, nice = kit !== 'none';
  const [TK, TC, WK, WC] = { none: ['gloss', TOP, 'tile', '#f3f1ec'], k1: ['estone', '#ffffff', 'estone', '#ffffff'], k2: ['ceram', '#ffffff', 'ceram', '#ffffff'] }[kit]; // 상판·벽: 인조대리석과 도기질타일 / 엔지니어드스톤 / 세라믹타일
  const on = ([s, q, a, b]) => { const o = s === 'n' || s === 's' ? 0 : 1; return [s, (q - t.o[1 - o]) * K, (a - t.o[o]) * K, (b - t.o[o]) * K]; }; // [면, 좌표, 시작, 끝] px → m
  // ── 주방 ──
  const free = (x, y) => !solid(x, y) && room(x, y) && !busy.some((r) => inr(r, x, y));
  for (const r of cab) {
    const isl = r === F.island, [x0, z0, x1, z1] = M(r), col = isl ? '#e6ded1' : GREIGE; g.box('soft', x0, 0, z0, x1, 0.86, z1, isl ? '#a79f93' : '#857b6f'); g.box(TK, x0, 0.86, z0, x1, 0.9, z1, TC); hit(r, 0, 0.9);
    for (const side of 'nsew') for (const s of segs(r, side, free)) { const [at, a, b] = line(t, r, side, s.a, s.b), n = Math.max(1, Math.round((b - a) / 0.56)), p = (b - a) / n; for (let i = 0; i < n; i++) slabOn(g, 'gloss', side, at, a + i * p + 0.002, a + (i + 1) * p - 0.002, 0.1, 0.845, 0, 0.018, col); slabOn(g, TK, side, at, a, b, 0.862, 0.898, -0.005, 0.03, TC); }
  }
  if (nice) { const [x0, z0, x1, z1] = M(P.plug); g.box('gloss', x0, 0.9, z0, x1, 0.907, z1, '#1c1e20'); } // 상판 콘센트
  if (opt.oven) { // 전기오븐: 위 조작부, 검은 유리문, 아래 프라이팬 서랍
    const [s, at, a, b] = on(P.oven), W = b - a, q = (k, u, v, y0, y1, d0, d1, c) => slabOn(g, k, s, at, a + u, b - v, y0, y1, d0, d1, c); q('metal', 0, 0, 0.73, 0.848, 0, 0.026, '#c9cbca'); q('gloss', W * 0.36, W * 0.36, 0.762, 0.818, 0.026, 0.027, INK); for (const u of [0.19, 0.76]) q('metal', W * u, W * (0.95 - u), 0.768, 0.812, 0.026, 0.044, '#8f9291');
    q('gloss', 0, 0, 0.385, 0.724, 0, 0.024, INK); q('gloss', 0.07, 0.07, 0.43, 0.63, 0.024, 0.0245, '#2a2d30'); q('metal', 0.05, 0.05, 0.676, 0.69, 0.046, 0.06, '#d2d4d3'); for (const u of [0.07, W - 0.085]) q('metal', u, W - u - 0.015, 0.676, 0.69, 0.024, 0.048, '#d2d4d3'); q('gloss', 0, 0, 0.1, 0.378, 0, 0.022, GREIGE);
  }
  if (opt.dish) { const [s, at, a, b] = on(P.dish); slabOn(g, 'gloss', s, at, a, b, 0.155, 0.848, 0, 0.026, '#ebebe8'); slabOn(g, 'gloss', s, at, a, b, 0.05, 0.148, 0, 0.012, '#3a3d3f'); slabOn(g, 'gloss', s, at, a + 0.015, b - 0.015, 0.79, 0.796, 0.026, 0.0265, '#8f9291'); } // 식기세척기
  const xs = F.counter.flatMap((r) => [r[0], r[2]]), ys = F.counter.flatMap((r) => [r[1], r[3]]), wallAt = { n: Math.min(...ys), s: Math.max(...ys), w: Math.min(...xs), e: Math.max(...xs) }, ix = { n: 1, s: 3, w: 0, e: 2 };
  const ups = (s) => F.upper.some((r) => Math.abs(r[ix[s]] - wallAt[s]) < 2 && (s === 'n' || s === 's'));
  for (const s of F.backsplash) { // 조리대 위 벽: 창 자리는 비운다
    const hz = s === 'n' || s === 's', o = hz ? 0 : 1, rs = F.counter.filter((r) => Math.abs(r[ix[s]] - wallAt[s]) < 2), A = (Math.min(...rs.map((r) => r[o])) - t.o[o]) * K, B = (Math.max(...rs.map((r) => r[o + 2])) - t.o[o]) * K, at = (wallAt[s] - t.o[1 - o]) * K + (s === 'n' || s === 'w' ? 0.005 : -0.005), y1 = ups(s) ? 1.5 : CEIL - 0.05;
    const w = t.win.find((q) => q[4] === s && q[8] === '주방'), f = (a, b, c, d) => face(g, WK, OPP[s], at, a, b, c, d, WC);
    if (w) { const p = (w[o] - t.o[o]) * K, q = (w[o + 2] - t.o[o]) * K; f(A, p, 0.9, y1); f(q, B, 0.9, y1); f(p, q, 0.9, w[5]); f(p, q, w[6], y1); } else f(A, B, 0.9, y1);
  }
  for (const r of F.upper) { // 상부장: 기본 PET 문, 주방특화2는 유리 플랩장과 하부조명
    const [x0, z0, x1, z1] = M(r), flap = kit === 'k2'; lid.box('soft', x0, 1.5, z0, x1, CEIL - 0.02, z1, '#d9d3c7'); hit(r, 1.5, CEIL); const fr = (x, y) => !solid(x, y) && room(x, y) && !F.upper.some((q) => inr(q, x, y));
    for (const side of 'nsew') for (const s of segs(r, side, fr)) {
      const [at, a, b] = line(t, r, side, s.a, s.b); if (b - a < 0.6) continue; const n = Math.round((b - a) / (flap ? 0.88 : 0.6)), p = (b - a) / n;
      for (let i = 0; i < n; i++) { const u = a + i * p + 0.002, v = a + (i + 1) * p - 0.002; slabOn(lid, flap ? 'metal' : 'gloss', side, at, u, v, 1.49, CEIL - 0.025, 0, 0.018, flap ? '#c6c4bf' : IVORY); if (flap) slabOn(lid, 'glassy', side, at, u + 0.012, v - 0.012, 1.502, CEIL - 0.037, 0.018, 0.0195, '#f0eadf'); }
      if (flap) slabOn(lid, 'coveOn', side, at, a + 0.03, b - 0.03, 1.488, 1.499, -0.06, -0.03, '#ffffff');
    }
  }
  { // 싱크볼과 거위목 수전
    const [a0, z0, a1, z1] = M(F.sink), b = F.backsplash[0], zc = b === 'n' ? z0 - 0.045 : z1 + 0.045, s = b === 'n' ? 1 : -1, xm = (a0 + a1) / 2, hw = nice ? 0.42 : 0.31, x0 = xm - hw, x1 = xm + hw, e = nice ? 0.012 : 0.03, c = nice ? NICKEL : STEEL, y = 1.17, R = 0.075;
    g.box('metal', x0 - 0.015, 0.9, z0 - 0.015, x1 + 0.015, 0.905, z1 + 0.015, STEEL); g.box('soft', x0, 0.9055, z0, x1, 0.906, z1, nice ? '#72787a' : '#868b8c', 'nsewd'); g.box('soft', x0 + e, 0.9062, z0 + e, x1 - e, 0.9066, z1 - e, nice ? '#8d9294' : '#a4a9a9', 'nsewd'); g.cyl('soft', xm, 0.9068, (z0 + z1) / 2, 0.045, 0.045, 0.001, '#4d5152', 18);
    g.cyl('metal', xm, 0.9, zc, 0.02, 0.016, 0.05, c, 14); g.cyl('metal', xm, 0.95, zc, 0.012, 0.012, y - 0.95, c, 10); g.add('metal', new TorusGeometry(R, 0.012, 8, 14, Math.PI), xm, y, zc + s * R, c, { ry: H90 }); g.cyl('metal', xm, y - 0.07, zc + s * R * 2, 0.015, 0.012, 0.07, c, 10); g.box('metal', xm + 0.018, 0.955, zc - 0.006, xm + 0.075, 0.967, zc + 0.006, c);
  }
  stand(g, t, F.cook, F.hood === 'w' ? 'r' : 'l', () => { // 쿡탑
    const c = opt.cook, W = 0.295, D = 0.25, q = -0.05, y = 0.9, disc = (x, z, r, h, col, k = 'gloss') => g.cyl(k, x, y + h, q + z, r, r, 0.002, col, 32);
    if (c === 'gas') { // 스테인리스 3구: 왼쪽 앞뒤 2구, 오른쪽 큰 1구, 앞쪽 손잡이
      g.rbox('metal', -W, y, q - D, W, y + 0.012, q + D, 0.005, BRIGHT); for (const x of [0.05, 0.13, 0.21]) g.cyl('gloss', x, y + 0.012, q + 0.2, 0.021, 0.018, 0.02, '#232527', 16);
      for (const [x, z, r] of [[-0.155, -0.12, 0.05], [-0.155, 0.115, 0.042], [0.13, -0.06, 0.068]]) {
        disc(x, z, r + 0.032, 0.0115, '#a9adac', 'metal'); g.cyl('soft', x, y + 0.012, q + z, r, r * 0.8, 0.014, '#2a2c2d', 24); g.cyl('gloss', x, y + 0.026, q + z, r * 0.6, r * 0.5, 0.006, '#4a4d4f', 20);
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = r * 0.55, b = r + 0.045, X = x + (u * (a + b)) / 2, Z = q + z + (v * (a + b)) / 2, h = (b - a) / 2, i = u ? h : 0.005, j = v ? h : 0.005; g.box('soft', X - i, y + 0.012, Z - j, X + i, y + 0.044, Z + j, '#1f2122', 'd'); }
      }
    } else { // 인덕션 3구: 쿠쿠·삼성은 검은 유리, LG는 흰 유리
      const white = c === 'lg', base = white ? '#f4f4f1' : INK, ink = white ? '#aeb2b1' : '#777c80', B = (x0, z0, x1, z1) => { const e = 0.0022, h = y + 0.0076; for (const [a, b, u, v] of [[x0, z0, x1, z0 + e], [x0, z1 - e, x1, z1], [x0, z0, x0 + e, z1], [x1 - e, z0, x1, z1]]) g.box('soft', a, y, q + b, u, h, q + v, ink, 'd'); };
      g.rbox('gloss', -W, y, q - D, W, y + 0.007, q + D, 0.003, base); B(-0.27, -0.215, -0.03, 0.005); B(-0.27, 0.005, -0.03, 0.17); if (c === 'ss') { disc(0.135, -0.04, 0.13, 0.0058, ink); disc(0.135, -0.04, 0.1275, 0.006, base); } else B(0.03, -0.17, 0.25, 0.09); for (let i = 0; i < 7; i++) g.box('soft', 0.03 + i * 0.034, y, q + 0.2, 0.044 + i * 0.034, y + 0.0076, q + 0.208, ink, 'd');
    }
    if (furn) { g.cyl('gloss', -0.155, y + 0.012, q - 0.11, 0.085, 0.09, 0.1, '#e8e2d6', 24); g.cyl('gloss', -0.155, y + 0.112, q - 0.11, 0.093, 0.06, 0.02, '#e8e2d6', 24); g.ball('wood', -0.155, y + 0.142, q - 0.11, 0.014, 0.014, 0.014, '#a98a62', { d: 1 }); }
  });
  { // 렌지후드: 기본 침니형(얇고 넓은 몸통과 굴뚝), 주방특화2는 독립형 상자
    const box = kit === 'k2', zm = ((F.cook[1] + F.cook[3]) / 2 - t.o[1]) * K, wx = (wallAt[F.hood] - t.o[0]) * K, s = F.hood === 'w' ? 1 : -1, b = (a, y0, c, y1, z, col, k = 'metal') => lid.box(k, Math.min(wx + s * a, wx + s * c), y0, zm - z, Math.max(wx + s * a, wx + s * c), y1, zm + z, col);
    if (box) { b(0, 1.62, 0.46, CEIL - 0.02, 0.23, BRIGHT); b(0.46, 1.632, 0.463, 1.676, 0.19, INK, 'gloss'); b(0.12, 1.614, 0.4, 1.62, 0.17, '#fffaf0', 'coveOn'); }
    else { b(0, 1.6, 0.48, 1.65, 0.448, BRIGHT); b(0.48, 1.606, 0.483, 1.644, 0.4, INK, 'gloss'); b(0, 1.65, 0.3, CEIL - 0.02, 0.17, BRIGHT); b(0.12, 1.596, 0.36, 1.6, 0.06, '#fffaf0', 'lampOn'); }
    const wl = wallAt[F.hood], cy = (F.cook[1] + F.cook[3]) / 2, far = wl + (s * 0.48) / K, hw = (box ? 0.23 : 0.45) / K; hit([Math.min(wl, far), cy - hw, Math.max(wl, far), cy + hw], 1.6, CEIL); // 카메라가 후드 속으로 들어가지 않게
  }
  // 냉장고장: 거실 쪽 끝부터 키큰장(또는 홈바형 수납장), 냉장고 자리 순서
  hit(F.fridge.r, 0, CEIL, { bay: opt.fridge === 'none' }); stand(g, t, F.fridge.r, F.fridge.f, (w, d) => {
    const h = CEIL - 0.02, z = d / 2, v = opt.fridge, W = w - 0.04, C = 0.6; for (const x of [-w / 2, w / 2 - 0.02]) g.box('soft', x, 0, -z, x + 0.02, h, z, IVORY); g.box('soft', -w / 2, 0, -z, w / 2, h, -z + 0.02, '#ddd6ca');
    const draw = {
      tall: (p) => { g.box('soft', -p / 2, 0, -z, p / 2, h, z - 0.02, '#cfc8bc'); fronts(g, p, z, 0.06, h, IVORY, 0.5); },
      cool: (p) => { g.box('soft', -p / 2, 0, -z, p / 2, 1.9, z - 0.045, '#1f2223'); g.box('gloss', -p / 2, 1.9, -z, p / 2, h, z - 0.021, IVORY); g.rbox('gloss', -p / 2 + 0.009, 0.06, z - 0.045, p / 2 - 0.009, 1.885, z, 0.006, '#f6f6f3'); for (const q of [-1, 1]) g.box('soft', q > 0 ? p / 2 - 0.011 : -p / 2, 0.06, z - 0.045, q > 0 ? p / 2 : -p / 2 + 0.011, 1.885, z - 0.006, '#1a1c1d'); fronts(g, p, z, 1.9, h, IVORY, 0.7); }, // 빌트인 1도어 냉장고: 문 사이에 검은 틈
      bar: (p) => homebar(g, p, d, h, furn),
      bay: (p) => { // 빈 냉장고 자리. 가구를 켜면 따로 산 냉장고 예시를 세운다
        g.box('soft', -p / 2, 1.92, -z, p / 2, h, z - 0.02, '#cfc8bc'); fronts(g, p, z, 1.93, h, IVORY, 0.55); g.box('soft', -p / 2 - 0.01, 0, -z, -p / 2 + 0.01, h, z, IVORY); if (!furn) return; let x = -p / 2 + 0.05;
        for (const [q, n] of [[Math.min(0.91, p * 0.57), 2], [Math.min(0.6, p * 0.37), 1]]) { g.box('soft', x, 0.02, -z + 0.04, x + q, 1.8, z - 0.05, '#a5a49f'); for (let i = 0; i < n; i++) for (const [a, b] of n > 1 ? [[0.05, 0.78], [0.79, 1.8]] : [[0.05, 0.44], [0.45, 0.86], [0.87, 1.8]]) g.box('gloss', x + (i * q) / n + 0.003, a, z - 0.05, x + ((i + 1) * q) / n - 0.003, b - 0.006, z - 0.012, n > 1 ? '#c9c6be' : '#bdb9b0', 'n'); x += q + 0.04; }
      },
    };
    const parts = v === 'f1' ? [['tall', W - 3 * C], ...Array(3).fill(['cool', C])] : v === 'f2' ? Array(3).fill(['cool', W / 3]) : v === 'f3' ? [['bar', W - 2 * C], ...Array(2).fill(['cool', C])] : [['tall', 0.46], ['bay', W - 0.46]]; let x = -W / 2; for (const [k, p] of parts) { g.at(x + p / 2, 0, 0, 0, () => draw[k](p)); x += p; }
  });
  if (opt.bar) { hit(P.bar, 0, CEIL); stand(g, t, P.bar, P.bar[4], (w, d) => homebar(g, w, d, CEIL - 0.002, furn)); }
  // ── 현관 ── 신발장: 기본은 아이보리 문과 브론즈경 한 짝, 현관특화2는 모두 브론즈경에 하부조명
  hit(F.shoe.r, 0, CEIL); stand(g, t, F.shoe.r, F.shoe.f, (w, d) => {
    const z = d / 2, all = opt.entry === 'e2', n = Math.max(3, Math.round(w / (all ? 0.5 : 0.42))), p = w / n; g.box('soft', -w / 2, 0.26, -z, w / 2, CEIL - 0.02, z - 0.02, '#d5cfc3'); g.box('soft', -w / 2, 0, -z, w / 2, 0.02, z - 0.04, '#c9c3b8');
    for (let i = 0; i < n; i++) { const x = -w / 2 + i * p; g.box(all || i === 1 ? 'bronze' : 'gloss', x + 0.003, 0.25, z - 0.02, x + p - 0.003, CEIL - 0.025, z, IVORY, 'n'); if (all) g.box('soft', x + p - 0.009, 0.25, z - 0.018, x + p + (i < n - 1 ? 0.009 : 0), CEIL - 0.025, z + 0.006, '#24211e', 'n'); } if (all) g.box('coveOn', -w / 2 + 0.03, 0.245, z - 0.09, w / 2 - 0.03, 0.258, z - 0.06, '#ffd9a8');
    if (furn) for (const [x, c] of [[-0.42, '#8d9a93'], [-0.29, '#8d9a93'], [0.1, '#efe9df'], [0.23, '#efe9df']]) if (Math.abs(x) < w / 2 - 0.08) g.rbox('soft', x - 0.045, 0.02, z - 0.32, x + 0.045, 0.1, z - 0.06, 0.035, c);
  });
  if (opt.entry === 'e2') { // 현관청정시스템: 천장 에어샤워기, 벽 에어브러쉬
    const [x, z] = M([...P.air, ...P.air]), [s, at, a, b] = on(P.brush), m = (a + b) / 2; lid.rbox('gloss', x - 0.21, CEIL - 0.03, z - 0.21, x + 0.21, CEIL + 0.01, z + 0.21, 0.014, '#f7f7f4'); for (let i = 0; i < 9; i++) lid.box('soft', x - 0.15 + i * 0.036, CEIL - 0.0315, z - 0.16, x - 0.138 + i * 0.036, CEIL - 0.03, z + 0.16, '#9ea3a4', 'u');
    slabOn(g, 'gloss', s, at, m - 0.12, m + 0.12, 1.12, 1.26, 0, 0.028, '#f7f7f4'); slabOn(g, 'gloss', s, at, m - 0.018, m + 0.018, 1.175, 1.211, 0.028, 0.032, '#c3c8c9'); slabOn(g, 'gloss', s, at, m - 0.026, m + 0.026, 0.98, 1.13, 0.012, 0.05, '#e6e7e4'); slabOn(g, 'soft', s, at, m - 0.03, m + 0.03, 0.955, 0.98, 0.006, 0.056, '#7f8584');
  }
  // ── 욕실 ── 욕실특화: 각진 니켈색 수전·액세서리, 복합환풍기, 욕실2 샤워부스의 짙은 틀
  const bm = opt.bath ? NICKEL : STEEL, rim = opt.bath ? '#454d56' : STEEL, rod = (x0, y0, z0, x1, y1, z1) => { // 봉 하나: 기본은 둥글고 특화는 각지다
    if (opt.bath) return g.box('metal', x0, y0, z0, x1, y1, z1, bm); const X = x1 - x0, Y = y1 - y0, Z = z1 - z0, l = Math.max(X, Y, Z), r = Math.min(X, Y, Z) / 2; g.cyl('metal', (x0 + x1) / 2, (y0 + y1) / 2 - l / 2, (z0 + z1) / 2, r, r, l, bm, 10, l === X ? { rz: H90 } : l === Z ? { rx: H90 } : undefined);
  };
  { const [x0, z0, x1, z1] = M(F.tub), h = 0.54, e = 0.065, b = (a, c, d, f, y0, y1, col = WHITE) => g.box('gloss', a, y0, c, d, y1, f, col); hit(F.tub, 0, h); b(x0, z0, x0 + e, z1, 0, h); b(x1 - e, z0, x1, z1, 0, h); b(x0, z0, x1, z0 + e, 0, h); b(x0, z1 - e, x1, z1, 0, h); b(x0, z0, x1, z1, 0, 0.17, '#f4f4f1'); const xm = (x0 + x1) / 2;
    g.box('gloss', x0, 0.86, z0 + 0.002, x1, 0.88, z0 + 0.13, '#b1b1b1'); rod(xm - 0.12, 0.88, z0 + 0.03, xm + 0.12, 0.915, z0 + 0.065); rod(xm - 0.016, 0.8, z0 + 0.04, xm + 0.016, 0.832, z0 + 0.2); rod(xm + 0.16, 0.92, z0 + 0.036, xm + 0.178, 1.82, z0 + 0.054); g.cyl('metal', xm + 0.169, 1.78, z0 + 0.1, 0.05, 0.05, 0.018, bm, 18, { rx: 0.5 }); }
  { const [x0, z0, x1, z1] = M(F.shower.r), s = F.shower.glass, H = 2.0; // 샤워부스: 유리 반쪽은 막혀 있고 반쪽으로 드나든다
    const gl = (a, c, d, f) => { g.box('clear', a, 0.02, c, d, H, f, '#ffffff'); }, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, [a, b, c, d] = F.shower.r;
    if (s === 'd') { gl(xm, z1 - 0.006, x1, z1 + 0.002); g.box('metal', x0, H, z1 - 0.014, x1, H + 0.03, z1 + 0.01, rim); g.box('metal', xm - 0.012, 0, z1 - 0.012, xm + 0.004, H, z1 + 0.008, rim); g.box('metal', x1 - 0.016, 0, z1 - 0.012, x1, H, z1 + 0.008, rim); g.box('gloss', x0, 0, z1 - 0.03, x1, 0.05, z1 + 0.02, '#a5a6a0'); hit([(a + c) / 2, d - 2, c, d + 1], 0, H); }
    else { gl(x0 - 0.002, z0, x0 + 0.006, zm); g.box('metal', x0 - 0.01, H, z0, x0 + 0.014, H + 0.03, z1, rim); g.box('metal', x0 - 0.008, 0, zm - 0.004, x0 + 0.012, H, zm + 0.012, rim); g.box('metal', x0 - 0.008, 0, z0, x0 + 0.012, H, z0 + 0.016, rim); g.box('gloss', x0 - 0.02, 0, z0, x0 + 0.03, 0.05, z1, '#a5a6a0'); hit([a - 1, b, a + 2, (b + d) / 2], 0, H); }
    const [px, pz, q] = s === 'd' ? [x0 + 0.02, z0 + 0.35, 1] : [x1 - 0.02, zm + 0.1, -1], X = (u, v) => [Math.min(px + q * u, px + q * v), Math.max(px + q * u, px + q * v)], R = (u, v, y0, y1, w0, w1) => { const [i, j] = X(u, v); rod(i, y0, pz + w0, j, y1, pz + w1); }, [w0, w1] = X(-0.02, 0.1); // 선반형 레인샤워기: 벽에서 q 쪽으로 뻗는다
    R(0, 0.024, 1.0, 2.1, -0.012, 0.012); R(0, 0.3, 2.09, 2.112, -0.011, 0.011); opt.bath ? g.rbox('metal', px + q * 0.3 - 0.11, 2.05, pz - 0.11, px + q * 0.3 + 0.11, 2.066, pz + 0.11, 0.006, bm) : g.cyl('metal', px + q * 0.3, 2.05, pz, 0.11, 0.11, 0.016, bm, 28);
    g.box('gloss', w0, 1.0, pz - 0.17, w1, 1.02, pz + 0.17, '#322d2b'); R(0.01, 0.035, 0.955, 0.98, -0.13, 0.13); R(0.03, 0.048, 1.12, 1.5, 0.1, 0.118); g.cyl('metal', xm, 0.001, zm, 0.05, 0.05, 0.004, '#a9abaa', 18); }
  F.basin.forEach(([a, b, c, d, f], i) => { hit([a, b, c, d], 0, 0.88); stand(g, t, [a, b, c, d], f, (w, dd) => {
    const z = dd / 2; g.rbox('gloss', -w / 2 + 0.03, 0.36, -z, w / 2 - 0.03, 0.75, z - 0.07, 0.008, '#9a9788'); g.rbox('gloss', -w / 2, 0.74, -z, w / 2, 0.88, z, 0.035, WHITE, 3); g.cyl('soft', 0, 0.8802, 0.03, 0.5, 0.5, 0.001, '#dadddc', 28, { sx: w * 0.78, sz: dd * 0.62 });
    rod(-0.017, 0.88, -z + 0.073, 0.017, 1.01, -z + 0.107); rod(-0.013, 0.985, -z + 0.08, 0.013, 1.01, -z + 0.22); g.box('metal', -0.006, 1.012, -z + 0.06, 0.006, 1.024, -z + 0.13, bm); const mw = w * 0.55 + 0.02; g.box('gloss', -mw, 1.16, -z, mw, 1.93, -z + 0.13, '#e9e7e1'); g.box('mirror', -mw + 0.004, 1.164, -z + 0.13, -0.002, 1.926, -z + 0.135, '#ffffff', 'n'); g.box('mirror', 0.002, 1.164, -z + 0.13, mw - 0.004, 1.926, -z + 0.135, '#ffffff', 'n'); g.box('gloss', -mw, 1.0, -z, mw, 1.025, -z + 0.13, i ? '#322d2b' : '#b1b1b1');
    if (furn) { g.cyl('gloss', w * 0.33, 1.025, -z + 0.07, 0.026, 0.026, 0.11, '#e6d9c2', 14); g.cyl('gloss', -w * 0.34, 1.025, -z + 0.07, 0.03, 0.03, 0.08, '#cfd8d2', 14); }
  }); });
  for (const [a, b, c, d, f] of F.toilet) { hit([a + 4, b, c - 4, d], 0, 0.42); stand(g, t, [a, b, c, d], f, (w, dd) => {
    const z = dd / 2; g.rbox('gloss', -0.19, 0.36, -z, 0.19, 0.76, -z + 0.17, 0.03, WHITE, 3); g.rbox('gloss', -0.2, 0.755, -z - 0.002, 0.2, 0.785, -z + 0.18, 0.012, WHITE); g.cyl('gloss', 0, 0, 0.02, 0.105, 0.17, 0.39, '#f8f8f5', 28, { sz: 1.5 }); g.cyl('gloss', 0, 0.385, 0.05, 0.19, 0.19, 0.03, WHITE, 32, { sz: 1.36 }); g.cyl('gloss', 0, 0.418, 0.05, 0.188, 0.18, 0.022, WHITE, 32, { sz: 1.36 });
    for (const q of [0.04, 0.11, 0.18]) rod(-0.27, 1.5, -z + q, 0.27, 1.514, -z + q + 0.014); for (const x of [-0.27, 0.256]) rod(x, 1.486, -z, x + 0.014, 1.5, -z + 0.2); rod(-0.27, 1.4, -z + 0.06, 0.27, 1.414, -z + 0.074); g.box('metal', 0.215, 0.72, -z, 0.365, 0.93, -z + 0.012, bm); g.box('soft', 0.235, 0.735, -z + 0.012, 0.345, 0.845, -z + 0.013, '#5f6466'); g.cyl('soft', 0.29, 0.735, -z + 0.012, 0.045, 0.045, 0.1, '#f7f5ef', 18, { rz: H90 }); // 수건 선반·걸이와 매립형 휴지걸이
    if (furn) for (const y of [1.515, 1.565]) g.rbox('fabric', -0.2, y, -z + 0.02, 0.16, y + 0.05, -z + 0.19, 0.02, y > 1.55 ? '#d8dcd2' : '#f3eee3');
  }); }
  for (const n of ['욕실1', '욕실2']) { // 환풍기: 기본은 네모 그릴, 특화는 둥근 사각 판
    const [, , ...r] = t.rooms.find((q) => q[0] === n), [a, b, c, d] = M(r), hz = c - a > d - b, x = (a + c) / 2 + (hz ? 0.45 : 0), z = (b + d) / 2 + (hz ? 0 : 0.45);
    if (opt.bath) { lid.rbox('gloss', x - 0.18, CEIL - 0.028, z - 0.18, x + 0.18, CEIL + 0.01, z + 0.18, 0.03, '#f8f8f5', 3); lid.cyl('soft', x, CEIL - 0.0295, z, 0.105, 0.105, 0.002, '#b8bcbb', 32); lid.cyl('gloss', x, CEIL - 0.031, z, 0.098, 0.098, 0.003, '#f1f1ee', 32); } else { lid.box('gloss', x - 0.12, CEIL - 0.012, z - 0.12, x + 0.12, CEIL, z + 0.12, '#f4f4f0', 'u'); for (let i = 0; i < 6; i++) lid.box('soft', x - 0.09, CEIL - 0.013, z - 0.085 + i * 0.032, x + 0.09, CEIL - 0.012, z - 0.075 + i * 0.032, '#a5a9a8', 'u'); }
  }
  // ── 파우더룸·드레스룸·팬트리 ──
  if (F.vanity) { hit(F.vanity.r, 0, 0.77); stand(g, t, F.vanity.r, F.vanity.f, (w, d) => {
    const z = d / 2; g.box('gloss', -w / 2, 0.74, -z, w / 2, 0.77, z, '#fbf8f5'); g.box('soft', -w / 2, 0.5, -z, w / 2, 0.74, z - 0.03, '#cbc3b6'); fronts(g, w, z - 0.012, 0.5, 0.735, IVORY, 0.5); for (const s of [-1, 1]) g.box('gloss', s > 0 ? w / 2 - 0.02 : -w / 2, 0, -z, s > 0 ? w / 2 : -w / 2 + 0.02, 0.74, z - 0.02, IVORY); g.box('gloss', -w / 2 + 0.05, 0.94, -z, w / 2 - 0.05, 1.86, -z + 0.02, '#e9e3d8'); g.box('mirror', -w / 2 + 0.08, 0.97, -z + 0.02, w / 2 - 0.08, 1.83, -z + 0.024, '#ffffff', 'n');
    if (furn) { g.cyl('fabric', 0, 0.36, z - 0.12, 0.17, 0.17, 0.08, LINEN, 24); g.cyl('wood', 0, 0, z - 0.12, 0.13, 0.12, 0.36, OAK, 20); g.cyl('gloss', w * 0.3, 0.77, -z + 0.12, 0.03, 0.03, 0.12, '#d9b8a4', 14); g.cyl('gloss', w * 0.21, 0.77, -z + 0.1, 0.022, 0.022, 0.09, '#f1ece2', 14); }
  }); }
  const rnd = rng(t.o[0] * 7 + 3), CL = ['#f3efe7', '#d9d2c6', '#a9b3ad', '#c7b8a4', '#8b949a', '#e6dccb', '#b7a79a'];
  const clothes = (q, y, len, z) => { for (let x = -q / 2 + 0.06; x < q / 2 - 0.05; x += 0.05 + rnd() * 0.035) { if (rnd() < 0.14) continue; const l = 0.62 + rnd() * len, q = z * (0.68 + rnd() * 0.32); g.rbox('fabric', x - 0.016, y - l, -q, x + 0.016, y, q, 0.014, CL[Math.floor(rnd() * CL.length)], 1); } };
  const lit = (w, z, n, p) => { // 드레스룸특화 조명형 벽판넬 시스템가구: 판넬 벽, 검은 세로 레일, 불 켜진 선반
    g.box('gloss', -w / 2, 0, -z, w / 2, CEIL - 0.05, -z + 0.018, '#ece8dd'); for (let i = 0; i <= n; i++) { const x = Math.min(w / 2 - 0.02, Math.max(-w / 2, -w / 2 + i * p - 0.01)); g.box('metal', x, 0.02, -z + 0.018, x + 0.02, CEIL - 0.08, -z + 0.034, '#25272a'); }
    for (let i = 0; i < n; i++) g.at(-w / 2 + (i + 0.5) * p, 0, 0, 0, () => {
      const q = p - 0.024; for (const y of i % 2 ? [2.0, 1.02] : [2.0]) { g.box('gloss', -q / 2, y, -z + 0.03, q / 2, y + 0.022, z, '#cbc1b8'); g.box('coveOn', -q / 2 + 0.01, y - 0.008, z - 0.05, q / 2 - 0.01, y, z - 0.036, '#ffffff'); }
      g.box('metal', -q / 2, 1.9, -0.012, q / 2, 1.924, 0.012, '#25272a'); g.box('gloss', -q / 2, 0.08, -z + 0.03, q / 2, 0.52, z - 0.02, '#c4bab0'); for (const y of [0.08, 0.3]) g.box('gloss', -q / 2 + 0.002, y + 0.004, z - 0.02, q / 2 - 0.002, y + 0.216, z, '#cfc6bc', 'n');
      if (furn) { clothes(q, 1.9, i % 2 ? 0.22 : 0.62, Math.min(0.18, z - 0.05)); for (const x of [-q / 4, q / 5]) g.rbox('soft', x - 0.1, 2.022, -z + 0.06, x + 0.1, 2.14, z - 0.04, 0.012, x < 0 ? '#e4dccd' : '#b9b0a4', 1); }
    });
  };
  for (const [a, b, c, d, f] of F.closet) { hit([a, b, c, d], 0, 2.0); stand(g, t, [a, b, c, d], f, (w, dd) => {
    const z = dd / 2, n = Math.max(1, Math.round(w / 0.85)), p = w / n; if (opt.dress) return lit(w, z, n, p);
    for (let i = 0; i <= n; i++) g.box('gloss', Math.min(w / 2 - 0.018, -w / 2 + i * p), 0, -z, Math.min(w / 2, -w / 2 + i * p + 0.018), 2.1, z, '#efe9de'); g.box('gloss', -w / 2, 2.08, -z, w / 2, 2.1, z, '#efe9de');
    for (let i = 0; i < n; i++) g.at(-w / 2 + (i + 0.5) * p, 0, 0, 0, () => { const q = p - 0.03; g.cyl('metal', 0, 1.86 - q / 2 + 0.1, 0, 0.012, 0.012, q, STEEL, 8, { rz: H90 }); if (i % 2 === 0) { g.box('soft', -q / 2, 0.02, -z, q / 2, 0.56, z - 0.03, '#d8d1c4'); for (const y of [0.02, 0.29]) g.box('gloss', -q / 2, y + 0.004, z - 0.03, q / 2, y + 0.264, z - 0.012, IVORY, 'n'); } else g.box('gloss', -q / 2, 0.32, -z, q / 2, 0.34, z, '#efe9de'); if (furn) clothes(q, 1.9, i % 2 ? 0.75 : 0.42, Math.min(0.2, z - 0.02)); });
  }); }
  if (opt.dress) { const [, , ...r] = t.rooms.find((q) => q[0] === '드레스룸'), [a, b, c, d] = M(r), v = d - b > c - a; lid.at((a + c) / 2 + (v ? 0 : 0.75), 0, (b + d) / 2 + (v ? -0.75 : 0), 0, () => { lid.rbox('gloss', -0.3, CEIL - 0.03, -0.23, 0.3, CEIL + 0.01, 0.23, 0.02, '#efe9da'); for (const q of [-0.11, 0.07]) lid.box('soft', -0.2, CEIL - 0.0315, q, 0.2, CEIL - 0.03, q + 0.045, '#b5ae9f', 'u'); }); } // 천장형 제습기
  for (const [a, b, c, d, f] of F.shelf) { hit([a, b, c, d], 0, 2.0); stand(g, t, [a, b, c, d], f, (w, dd) => { const z = dd / 2; for (const s of [-1, 1]) g.box('gloss', s > 0 ? w / 2 - 0.018 : -w / 2, 0, -z, s > 0 ? w / 2 : -w / 2 + 0.018, 2.05, z, '#efe9de'); for (let i = 0; i < 6; i++) { const y = 0.08 + i * 0.39; g.box('gloss', -w / 2 + 0.018, y, -z, w / 2 - 0.018, y + 0.02, z, '#f3eee4'); if (furn && i < 5) for (let x = -w / 2 + 0.05; x < w / 2 - 0.2;) { const bw = 0.13 + rnd() * 0.16, bh = 0.1 + rnd() * 0.18; if (rnd() < 0.75 && x + bw < w / 2 - 0.03) g.rbox('soft', x, y + 0.02, -z + 0.02, x + bw, y + 0.02 + bh, Math.min(z - 0.02, -z + 0.3), 0.012, CL[Math.floor(rnd() * CL.length)], 1); x += bw + 0.03; } } }); }
  if (opt.bic) { const [a, b, c, d, f] = P.bic; hit([a, b, c, d], 0, CEIL); stand(g, t, [a, b, c, d], f, (w, dd) => { // 침실2 슬라이딩 붙박이장: 방문 쪽 옆면은 은경
    const z = dd / 2, h = CEIL - 0.004, s = w / 2; g.box('soft', -s + 0.018, 0, -z, s, h, z - 0.07, '#d6cfc2'); g.box('mirror', -s, 0, -z, -s + 0.018, h, z, '#ffffff'); for (const y of [0, h - 0.05]) g.box('gloss', -s + 0.018, y, z - 0.075, s, y + 0.05, z, '#ece4d6');
    for (const [x0, x1, q] of [[-s + 0.02, 0.02, z - 0.006], [-0.02, s - 0.002, z - 0.036]]) { g.box('gloss', x0, 0.052, q - 0.026, x1, h - 0.052, q, IVORY); for (const x of [x0 + 0.012, x1 - 0.024]) g.box('metal', x, 0.052, q, x + 0.012, h - 0.052, q + 0.002, '#b9ad9b'); }
  }); }
  // ── 냉방·다용도실·실외기실 ──
  if (opt.ac !== 'none') { // 천장형 1방향 실내기: 바람 나오는 쪽이 창 반대쪽. v는 창이 서쪽인 방의 세로 배치
    for (const [n, [px, py, v]] of Object.entries(P.ac)) { if (!opt.ac.endsWith('4') && /침실/.test(n)) continue; const [x, z] = M([px, py, px, py]), L = /침실/.test(n) ? 0.48 : 0.6; lid.at(x, 0, z, v ? -H90 : 0, () => { lid.rbox('gloss', -L, CEIL - 0.03, -0.21, L, CEIL + 0.01, 0.21, 0.014, '#fafaf8'); lid.box('soft', -L + 0.05, CEIL - 0.0312, -0.165, L - 0.05, CEIL - 0.03, -0.085, '#7e8687', 'u'); lid.box('gloss', -L + 0.055, CEIL - 0.037, -0.158, L - 0.055, CEIL - 0.0315, -0.104, '#f3f4f2'); for (let i = 0; i < 9; i++) lid.box('soft', -L + 0.05, CEIL - 0.0308, -0.045 + i * 0.026, L - 0.05, CEIL - 0.03, -0.038 + i * 0.026, '#aab0b0', 'u'); }); }
    hit(F.ac, 0, 1.0); const [x0, z0, x1, z1] = M(F.ac), xm = (x0 + x1) / 2, zm = (z0 + z1) / 2; g.rbox('gloss', x0, 0.08, zm - 0.18, x1, 0.98, zm + 0.18, 0.02, '#ebebe7'); for (const s of [-1, 1]) { g.cyl('soft', xm, 0.52, zm + s * 0.18, 0.25, 0.25, 0.012, '#8f9493', 28, { rx: H90 }); g.cyl('soft', xm, 0.52, zm + s * 0.184, 0.07, 0.07, 0.012, '#dcdcd8', 20, { rx: H90 }); } for (const x of [x0 + 0.06, x1 - 0.1]) g.box('soft', x, 0, zm - 0.18, x + 0.04, 0.08, zm + 0.18, '#7f8483'); // 실외기
  }
  if (furn) { const [a, b, c, d, f] = F.washer; hit([a, b, c, d], 0, 1.74); stand(g, t, [a, b, c, d], f, (w, dd) => { const q = Math.min(0.31, w / 2 - 0.02), z = Math.min(dd / 2, 0.33); for (const y of [0.02, 0.89]) { g.rbox('gloss', -q, y, -z, q, y + 0.85, z, 0.025, '#f6f5f1'); g.cyl('gloss', 0, y + 0.4, z, 0.22, 0.22, 0.02, '#c5c8c8', 32, { rx: H90 }); g.cyl('gloss', 0, y + 0.4, z + 0.012, 0.185, 0.185, 0.02, '#2b3034', 32, { rx: H90 }); g.box('gloss', -q + 0.03, y + 0.735, z, q - 0.03, y + 0.82, z + 0.004, '#33383b'); } }); }
  // ── 벽 마감 ── 아트월: 기본 포세린타일(art), 마감특화는 세라믹 큰 판(art2). 웰컴월(59C는 아트월연장벽)은 마감특화2에서만
  const wallOf = (A, k) => { const hz = A.y !== undefined, o = hz ? 0 : 1; slabOn(g, k, WAY[A.f], ((hz ? A.y : A.x) - t.o[1 - o]) * K, ((hz ? A.x0 : A.y0) - t.o[o]) * K, ((hz ? A.x1 : A.y1) - t.o[o]) * K, 0.07, CEIL - 0.045, 0, 0.012, '#ffffff'); };
  wallOf(F.artwall, opt.art === 'none' ? 'art' : 'art2'); if (opt.art === 'a2') wallOf(F.welcome, 'art2');
}

// ── 가구 ──
const chair = (g, x, z, ry, col = LINEN) => g.at(x, 0, z, ry, () => { g.rbox('fabric', -0.215, 0.42, -0.21, 0.215, 0.485, 0.22, 0.03, col); g.rbox('fabric', -0.205, 0.55, -0.235, 0.205, 0.84, -0.19, 0.022, col); for (const s of [-1, 1]) { leg(g, s * 0.18, 0.17, 0.43); g.cyl('wood', s * 0.18, 0, -0.205, 0.013, 0.016, 0.6, OAK, 8); } });
const lampStand = (g, x, y, z, k = 1) => { g.cyl('gloss', x, y, z, 0.055 * k, 0.05 * k, 0.015, '#c9b89f', 18); g.cyl('metal', x, y, z, 0.007, 0.007, 0.26 * k, '#c9b89f', 8); g.cyl('lampOn', x, y + 0.2 * k, z, 0.085 * k, 0.06 * k, 0.14 * k, '#fff1d8', 20); };
const picture = (g, side, at, u, y, w, h, kind) => { // 벽에 거는 그림: 도형 몇 개로만
  slabOn(g, 'wood', side, at, u - w / 2, u + w / 2, y - h / 2, y + h / 2, 0, 0.022, '#e3d3ba'); slabOn(g, 'soft', side, at, u - w / 2 + 0.018, u + w / 2 - 0.018, y - h / 2 + 0.018, y + h / 2 - 0.018, 0.02, 0.0235, '#faf7f0'); const c = (du, dv, r, col, d) => { const hz = side === 'n' || side === 's', q = at + (side === 's' || side === 'e' ? 1 : -1) * d; hz ? g.cyl('soft', u + du, y + dv, q, r, r, 0.001, col, 28, { rx: H90 }) : g.cyl('soft', q, y + dv, u + du, r, r, 0.001, col, 28, { rz: H90 }); };
  if (kind) { c(-w * 0.12, h * 0.08, h * 0.24, '#d9c3a0', 0.0245); c(w * 0.14, -h * 0.1, h * 0.17, '#93a596', 0.0255); } else { c(0, h * 0.06, h * 0.2, '#cdb99b', 0.0245); slabOn(g, 'soft', side, at, u - w * 0.3, u + w * 0.3, y - h * 0.3, y - h * 0.14, 0.0235, 0.025, '#a9b4a6'); }
};
export function furnish({ t, g, hit }) {
  const one = { bed, side, tv, sofa, table, dining, sbed: (w, d, r) => bed(w, d, r, '', 0, true), desk, plant };
  t.furn.forEach(([k, a, b, c, d, f = 'd'], i) => { const r = [a, b, c, d]; if (k === 'dining') { const [x0, z0, x1, z1] = metre(t, r); return dining(x0, z0, x1, z1, f, r); } stand(g, t, r, f, (w, dd) => one[k](w, dd, r, f, i)); });
  function bed(w, L, r, f, i, single) {
    hit(r, 0, 0.5); const h = -L / 2, tint = single ? ['#d5dcd3', '#a9b8a9', '#e9efe8'] : ['#dccfba', '#bba98d', '#f3eee4']; g.rbox('fabric', -w / 2, 0.08, h + 0.05, w / 2, 0.3, L / 2, 0.035, tint[0]); g.rbox('fabric', -w / 2, 0, h, w / 2, single ? 0.82 : 1.0, h + 0.09, 0.035, tint[0]); for (const s of [-1, 1]) leg(g, s * (w / 2 - 0.08), L / 2 - 0.1, 0.1, OAK, 0.022);
    g.rbox('soft', -w / 2 + 0.02, 0.28, h + 0.09, w / 2 - 0.02, 0.49, L / 2 - 0.02, 0.06, WHITE, 3); g.rbox('fabric', -w / 2 - 0.012, 0.34, h + 0.62, w / 2 + 0.012, 0.545, L / 2 + 0.008, 0.055, tint[2], 3); g.rbox('fabric', -w / 2 - 0.016, 0.4, h + 0.6, w / 2 + 0.016, 0.56, h + 0.86, 0.05, WHITE, 3); g.rbox('fabric', -w / 2 - 0.022, 0.38, L / 2 - 0.72, w / 2 + 0.022, 0.562, L / 2 - 0.3, 0.045, tint[1], 3);
    for (const x of single ? [0] : [-w / 4, w / 4]) { pillow(g, x, 0.6, h + 0.24, single ? 0.62 : 0.66, 0.2, 0.42, WHITE, 0.5); pillow(g, x, 0.63, h + 0.4, 0.42, 0.17, 0.36, tint[1], 0.85); }
  }
  function side(w, d, r) { hit(r, 0, 0.46); g.rbox('wood', -w / 2 + 0.01, 0.1, -d / 2, w / 2 - 0.01, 0.46, d / 2, 0.012, '#e8dac3'); g.box('wood', -w / 2 + 0.03, 0.27, d / 2, w / 2 - 0.03, 0.274, d / 2 + 0.002, '#a78f6e'); for (const s of [-1, 1]) for (const q of [-1, 1]) leg(g, s * (w / 2 - 0.04), q * (d / 2 - 0.04), 0.1); lampStand(g, 0, 0.46, 0); }
  function tv(w, d, r) { hit(r, 0, 0.42); g.rbox('wood', -w / 2, 0.14, -d / 2, w / 2, 0.4, d / 2 - 0.02, 0.01, '#ead9bf'); const n = 3; for (let i = 0; i < n; i++) g.box('gloss', -w / 2 + 0.02 + (i * (w - 0.04)) / n + 0.002, 0.16, d / 2 - 0.02, -w / 2 + 0.02 + ((i + 1) * (w - 0.04)) / n - 0.002, 0.38, d / 2 - 0.008, IVORY, 'n'); for (const s of [-1, 1]) leg(g, s * (w / 2 - 0.12), 0, 0.14, OAK, 0.02); g.rbox('gloss', -0.725, 0.62, -d / 2 + 0.015, 0.725, 1.45, -d / 2 + 0.05, 0.008, '#17191c'); g.box('glassy', -0.712, 0.634, -d / 2 + 0.05, 0.712, 1.437, -d / 2 + 0.0515, '#0c0d0f', 'n'); g.cyl('gloss', w / 2 - 0.25, 0.4, -0.02, 0.05, 0.065, 0.17, '#e4ddd0', 18); for (let i = 0; i < 6; i++) g.ball('soft', w / 2 - 0.25 + Math.cos(i * 1.7) * 0.06, 0.66 + (i % 3) * 0.05, -0.02 + Math.sin(i * 1.7) * 0.06, 0.035, 0.075, 0.03, i % 2 ? '#8fa37f' : '#a5b592', { rz: Math.cos(i * 1.7) * 0.5 }); g.rbox('soft', -w / 2 + 0.16, 0.4, -0.08, -w / 2 + 0.4, 0.43, 0.09, 0.004, '#cfc3b0', 1); g.rbox('soft', -w / 2 + 0.18, 0.43, -0.07, -w / 2 + 0.39, 0.452, 0.08, 0.004, '#a9b2a8', 1); }
  function sofa(w, d, r, f) {
    const c = '#efe7da', c2 = '#f4eee3', n = Math.max(2, Math.round((w - 0.36) / 0.78)), cw = (w - 0.34) / n, z = d / 2; hit(r, 0, 0.45); hit(backOf(r, f, 0.24), 0, 0.78); g.rbox('fabric', -w / 2, 0.07, -z, w / 2, 0.31, z - 0.02, 0.05, c, 3); g.rbox('fabric', -w / 2, 0.2, -z, w / 2, 0.76, -z + 0.2, 0.075, c, 3); for (const s of [-1, 1]) g.rbox('fabric', s > 0 ? w / 2 - 0.17 : -w / 2, 0.12, -z, s > 0 ? w / 2 : -w / 2 + 0.17, 0.58, z - 0.01, 0.07, c, 3);
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.17 + i * cw; g.rbox('fabric', x + 0.004, 0.28, -z + 0.17, x + cw - 0.004, 0.46, z, 0.055, c2, 3); g.rbox('fabric', x + 0.01, 0.44, -z + 0.15, x + cw - 0.01, 0.8, -z + 0.33, 0.075, c2, 3); } for (const s of [-1, 1]) for (const q of [-1, 1]) leg(g, s * (w / 2 - 0.1), q * (z - 0.1), 0.08, '#8a7357', 0.022);
    pillow(g, -w / 2 + 0.42, 0.62, 0.0, 0.46, 0.17, 0.46, '#c9a567', 1.2, 0.35); pillow(g, w / 2 - 0.42, 0.62, 0.0, 0.46, 0.17, 0.46, '#9fae9f', 1.2, -0.35); pillow(g, w / 2 - 0.78, 0.6, 0.05, 0.4, 0.15, 0.4, '#d8ccb9', 1.15, -0.1);
  }
  function table(w, d, r) { hit([r[0] + 6, r[1] + 6, r[2] - 6, r[3] - 6], 0, 0.42); g.cyl('gloss', 0, 0.35, 0, 0.5, 0.5, 0.03, '#efe8dc', 40, { sx: w, sz: d }); for (const [x, z] of [[-0.22, 0.06], [0.2, 0.14], [0.06, -0.2]]) g.cyl('wood', x * w * 1.6, 0, z * d * 1.2, 0.035, 0.035, 0.35, '#c9ae87', 16); g.cyl('gloss', -w * 0.16, 0.38, 0.04, 0.045, 0.06, 0.14, '#ffffff', 20); for (let i = 0; i < 7; i++) g.ball('soft', -w * 0.16 + Math.cos(i * 0.9) * 0.05, 0.58 + (i % 3) * 0.035, 0.04 + Math.sin(i * 0.9) * 0.05, 0.022, 0.065, 0.02, i % 2 ? '#93a883' : '#f0e6c8', { rz: Math.cos(i * 0.9) * 0.6, rx: -Math.sin(i * 0.9) * 0.6 }); g.rbox('soft', w * 0.08, 0.38, -0.11, w * 0.32, 0.4, 0.07, 0.004, '#c8b79d', 1); }
  function dining(x0, z0, x1, z1, f, r) {
    hit(r, 0, 0.74); const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2; g.rbox('wood', x0, 0.7, z0, x1, 0.74, z1, 0.015, '#e7d3b3'); for (const [x, z] of [[x0 + 0.06, z0 + 0.06], [x1 - 0.06, z0 + 0.06], [x0 + 0.06, z1 - 0.06], [x1 - 0.06, z1 - 0.06]]) leg(g, x, z, 0.7, '#cfb48c', 0.026);
    const v = f === 'v', L = v ? z1 - z0 : x1 - x0; for (const s of [-1, 1]) for (const q of [-0.25, 0.25]) { const x = v ? (s > 0 ? x1 + 0.1 : x0 - 0.1) : xm + q * L, z = v ? zm + q * L : s > 0 ? z1 + 0.1 : z0 - 0.1, ry = v ? (s > 0 ? -H90 : H90) : s > 0 ? Math.PI : 0; chair(g, x, z, ry, q > 0 ? LINEN : '#d3d8cf'); const o = (m, i) => m / K + t.o[i]; hit([o(x - 0.2, 0), o(z - 0.2, 1), o(x + 0.2, 0), o(z + 0.2, 1)], 0, 0.46); }
    g.cyl('gloss', xm, 0.74, zm, 0.05, 0.075, 0.16, '#d9cdb9', 20); for (let i = 0; i < 9; i++) g.ball('soft', xm + Math.cos(i * 0.7) * 0.075, 0.97 + (i % 3) * 0.05, zm + Math.sin(i * 0.7) * 0.075, 0.028, 0.08, 0.024, i % 3 ? '#8fa57d' : '#b7c49f', { rz: Math.cos(i * 0.7) * 0.7, rx: -Math.sin(i * 0.7) * 0.7 }); for (const q of [-0.27, 0.27]) for (const s of [-1, 1]) { const x = v ? xm + s * (x1 - x0) * 0.3 : xm + q * L, z = v ? zm + q * L : zm + s * (z1 - z0) * 0.3; g.cyl('gloss', x, 0.74, z, 0.08, 0.105, 0.012, WHITE, 24); }
  }
  function desk(w, d, r) {
    hit(r, 0, 0.74); const z = d / 2; g.rbox('wood', -w / 2, 0.71, -z, w / 2, 0.74, z, 0.01, '#ecdcc1'); g.box('gloss', w / 2 - 0.36, 0.08, -z + 0.02, w / 2 - 0.02, 0.7, z - 0.03, IVORY); for (const y of [0.29, 0.5]) g.box('soft', w / 2 - 0.36, y, z - 0.03, w / 2 - 0.02, y + 0.004, z - 0.0285, '#a79c8c'); for (const q of [-1, 1]) leg(g, -w / 2 + 0.05, q * (z - 0.05), 0.71, OAK, 0.02); chair(g, -w * 0.12, z - 0.02, Math.PI, '#b9c4b8'); lampStand(g, w / 2 - 0.16, 0.74, -z + 0.14, 0.9);
    g.rbox('gloss', -w * 0.12 - 0.27, 0.83, -z + 0.09, -w * 0.12 + 0.27, 1.15, -z + 0.115, 0.006, '#1c1f22'); g.box('metal', -w * 0.12 - 0.02, 0.74, -z + 0.08, -w * 0.12 + 0.02, 0.86, -z + 0.1, STEEL); g.box('metal', -w * 0.12 - 0.1, 0.74, -z + 0.05, -w * 0.12 + 0.1, 0.748, -z + 0.19, STEEL);
    { g.box('wood', -w / 2 + 0.04, 1.5, -z, w / 2 - 0.04, 1.525, -z + 0.2, '#ecdcc1'); let x = -w / 2 + 0.08; for (let i = 0; i < 9; i++) { const bw = 0.022 + ((i * 7) % 5) * 0.006, bh = 0.17 + ((i * 5) % 4) * 0.022; g.box('soft', x, 1.525, -z + 0.02, x + bw, 1.525 + bh, -z + 0.16, ['#c8b89e', '#9fae9f', '#e9e2d4', '#8d979c', '#d8c4a8'][i % 5]); x += bw + 0.003; } }
  }
  function plant(w, d, r, f, i) { const s = i % 2 ? 0.86 : 1, R = rng(i * 13 + 5); hit([r[0] + 3, r[1] + 3, r[2] - 3, r[3] - 3], 0, 0.9); g.cyl('gloss', 0, 0, 0, 0.1 * s, 0.135 * s, 0.26 * s, '#ece6da', 24); g.cyl('soft', 0, 0.255 * s, 0, 0.125 * s, 0.125 * s, 0.01, '#6b5a47', 20); g.cyl('wood', 0, 0.2, 0, 0.014, 0.01, 0.75 * s, '#8a6f50', 8); for (let k = 0; k < 15; k++) { const a = k * 2.4 + R(), e = 0.35 + R() * 0.75, y = (0.62 + (k / 15) * 0.62) * s, q = (0.1 + R() * 0.12) * s; g.at(Math.cos(a) * q, y, Math.sin(a) * q, -a, () => g.ball('soft', 0.05, 0, 0, 0.13 * s, 0.012, 0.052 * s, ['#7f9a6b', '#94ad7d', '#6d8a5f'][k % 3], { rz: e - 0.5 })); } }
  if (t.fix) { // 소파 뒤 그림. 내 가구 한 점(piece)을 그릴 때는 걸지 않는다
    const S = t.furn.find((q) => q[0] === 'sofa'), side = WAY[S[5]], hz = side === 'n' || side === 's', o = hz ? 0 : 1, at = (x) => (x - t.o[1 - o]) * K, back = { l: S[3] + 2, r: S[1] - 2, u: S[4] + 2, d: S[2] - 2 }[S[5]]; picture(g, side, at(back), ((S[1 + o] + S[3 + o]) / 2 - t.o[o]) * K, 1.42, 1.1, 0.62, 1);
  }
}
const backOf = ([a, b, c, d], f, m) => { const q = m / K; return f === 'l' ? [c - q, b, c, d] : f === 'r' ? [a, b, a + q, d] : f === 'u' ? [a, d - q, c, d] : [a, b, c, b + q]; };

// ── 내 가구 한 점 ── 가운데 바닥이 원점이고 앞이 +z. 크기는 m. 소파·침대·식탁·테이블은 위의 예시 가구를 넣은 크기에 맞춰 늘인다
const TALL = { sofa: 0.8, bed: 1, sbed: 0.82, table: 0.38 };
export function piece(g, kind, w, d, h) {
  const k = kind === 'bed' && w < 1.35 ? 'sbed' : kind, s = w / 2, z = d / 2, F = 0.02;
  if (TALL[k]) { const m = g.m; g.m = (m ? m.clone() : new Matrix4()).scale(new Vector3(1, h / TALL[k], 1)); furnish({ t: { o: [0, 0], furn: [[k, -s / K, -z / K, s / K, z / K]] }, g, hit() {} }); g.m = m; return; }
  const body = (col, mt = 'soft', y = F) => g.box(mt, -s, y, -z, s, h, z - 0.02, col), rows = (list, n, col, mt = 'gloss') => { for (let i = 0; i < n; i++) for (const [a, b] of list) g.box(mt, -s + (i * w) / n + 0.003, a * h + 0.003, z - 0.02, -s + ((i + 1) * w) / n - 0.003, b * h - 0.003, z, col, 'n'); }; // 앞면을 칸마다 나눈 문짝
  if (k === 'fridge') { body('#cbc9c2'); rows([[0.03, 0.42], [0.42, 1]], w > 0.75 ? 2 : 1, '#cfccc4'); } else if (k === 'kimchi') { body('#cbc9c2'); rows([[0.03, 0.27], [0.27, 0.5], [0.5, 1]], 1, '#c4c0b7'); }
  else if (k === 'dining') { const n = Math.max(1, Math.round(w / 0.62)); g.rbox('wood', -s, h - 0.04, -z, s, h, z, 0.015, '#e7d3b3'); for (const x of [-1, 1]) for (const q of [-1, 1]) leg(g, x * (s - 0.06), q * (z - 0.06), h - 0.04, '#cfb48c', 0.026); if (h > 0.6 && d > 0.5) for (const q of [-1, 1]) for (let i = 0; i < n; i++) chair(g, ((i + 0.5) / n - 0.5) * w, q * (z - 0.12), q > 0 ? Math.PI : 0, i % 2 ? LINEN : '#d3d8cf'); }
  else if (k === 'washer' || k === 'tower') { const n = h > 1.4 ? 2 : 1, e = h / n, q = Math.min(s, e / 2) * 0.72; for (let i = 0; i < n; i++) { g.rbox('gloss', -s, i * e + 0.01, -z, s, (i + 1) * e, z - 0.02, 0.02, '#f6f5f1'); g.cyl('gloss', 0, i * e + e * 0.44, z - 0.02, q, q, 0.02, '#c5c8c8', 32, { rx: H90 }); g.cyl('gloss', 0, i * e + e * 0.44, z - 0.008, q * 0.84, q * 0.84, 0.016, '#2b3034', 32, { rx: H90 }); g.box('gloss', -s + 0.03, (i + 0.87) * e, z - 0.02, s - 0.03, (i + 0.96) * e, z - 0.016, '#33383b'); } }
  else if (k === 'closet') { body('#cfc8bc'); fronts(g, w, z, 0.05, h, IVORY, 0.45); }
  else if (k === 'drawer' || k === 'tv') { const n = k === 'tv' ? 1 : Math.max(2, Math.round(h / 0.26)); body('#e3d0b0', 'wood', 0.08); rows(Array.from({ length: n }, (_, i) => [0.1 + (i * 0.88) / n, 0.1 + ((i + 1) * 0.88) / n]), Math.max(1, Math.round(w / 0.6)), IVORY); for (const x of [-1, 1]) for (const q of [-1, 1]) leg(g, x * (s - 0.05), q * (z - 0.06), 0.08); }
  else if (k === 'desk') { g.rbox('wood', -s, h - 0.03, -z, s, h, z, 0.01, '#ecdcc1'); g.box('gloss', s - 0.36, 0.06, -z + 0.02, s - 0.02, h - 0.04, z - 0.03, IVORY); for (const q of [-1, 1]) leg(g, -s + 0.05, q * (z - 0.05), h - 0.03, OAK, 0.02); if (w > 0.8 && h > 0.6) chair(g, -w * 0.14, z - 0.06, Math.PI, '#b9c4b8'); }
  else if (k === 'shelf') { const n = Math.max(1, Math.round(h / 0.36)), t = 0.02; for (const x of [-s, s - t]) g.box('wood', x, 0, -z, x + t, h, z, '#e3d0b0'); g.box('wood', -s, 0, -z, s, h, -z + 0.01, '#dcc7a8'); for (let i = 0; i <= n; i++) { const y = (i * (h - t)) / n; g.box('wood', -s, y, -z, s, y + t, z, '#e8d7ba'); if (i < n) for (let x = -s + 0.05, j = i * 3; x < s - 0.12 - (i % 2) * w * 0.3; j++) { const b = 0.022 + ((j * 7) % 5) * 0.006; g.box('soft', x, y + t, -z + 0.02, x + b, y + t + Math.min((h / n) * 0.8, 0.17 + ((j * 5) % 4) * 0.022), Math.min(z - 0.02, -z + 0.2), ['#c8b89e', '#9fae9f', '#e9e2d4', '#8d979c', '#d8c4a8'][j % 5]); x += b + 0.003; } } }
  else if (k === 'crib') { const y = h * 0.42; g.rbox('soft', -s + 0.03, y - 0.1, -z + 0.03, s - 0.03, y, z - 0.03, 0.03, WHITE); g.rbox('fabric', -s + 0.04, y - 0.04, -z + 0.035, s * 0.3, y + 0.03, z - 0.035, 0.025, '#d5dcd3'); for (const q of [-1, 1]) { for (const u of [0.08, h - 0.04]) { g.box('wood', -s, u, q * (z - 0.0125) - 0.0125, s, u + 0.04, q * (z - 0.0125) + 0.0125, OAK); g.box('wood', q * (s - 0.0125) - 0.0125, u, -z, q * (s - 0.0125) + 0.0125, u + 0.04, z, OAK); } for (let x = -s + 0.07; x < s - 0.04; x += 0.085) g.box('wood', x, 0.1, q * (z - 0.0125) - 0.006, x + 0.014, h - 0.03, q * (z - 0.0125) + 0.006, OAK, 'ud'); for (const x of [-1, 1]) leg(g, x * (s - 0.02), q * (z - 0.02), h, OAK, 0.02); } }
  else g.rbox('soft', -s, 0, -z, s, h, z, Math.min(0.03, s / 2, z / 2, h / 2), '#d9d2c4');
}
