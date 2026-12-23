// 지하주차장 배치. 대수(지하 1층 207대·지하 2층 252대)는 공고문 48쪽 [확인],
// 칸·기둥·통로·내부 램프 위치는 공개 도면이 없어 대수와 주차 칸 규격에 맞춰 만든 값 [추정]
import * as D from './site.js';

export const COUNT = { '-1': { all: 207, disabled: 16, ev: 47 }, '-2': { all: 252, disabled: 0, ev: 0 } };
export const LEVELS = { '-1': { y: D.B1, top: -1.7 }, '-2': { y: D.B2, top: -5.3 } };
const SW = 2.5, SL = 5.1, AISLE = 6.3, GAP = 0.6; // 주차 칸 폭·길이, 통로 폭, 기둥 자리
export const AISLES = [-42.3, -25.8, -9.3, 7.2, 23.7, 40.2], HALF = AISLE / 2 + SL; // 동서 방향 통로의 z
export const CROSS = [-64.5, -33.5, 6, 37]; // 남북 방향 통로의 x
export const INNER = { x0: -60.6, x1: -40, z: -1.05, w: 6.4 }; // 지하 1층 → 2층 램프 (서쪽이 낮은 쪽)
// 통로마다 왼쪽·오른쪽 끝, 그리고 동 출입문 앞을 잇는 자리
export const EXT = {
  '-1': [[-68.3, 3], [-68.3, 58], [-61.2, 56.8], [-61.2, 51.9], [-61.2, 51.9], [-30, 72]],
  '-2': [[-68.3, 3], [-68.3, 58], [-68.3, 63], [-68.3, 63], [-61.2, 66], [-30, 72]],
};
const EXTRA = { '-1': [[23, -38.3, 37, -33], [51.9, 20.1, 57, 33], [55, 25.6, 70.6, 33]], '-2': [[23, -38.3, 37, -33], [64, 25.6, 70.6, 33]] };
export const RECTS = Object.fromEntries([-1, -2].map((lv) => [lv, [...EXT[lv].map(([a, b], i) => [a, AISLES[i] - HALF, b, AISLES[i] + HALF]), ...EXTRA[lv]]]));

const rect = (x, z, a, x0, z0, x1, z1) => { const c = Math.cos(a), s = Math.sin(a); return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]); };
const axes = (p) => p.map((a, i) => { const b = p[(i + 1) % p.length]; return [-(b[1] - a[1]), b[0] - a[0]]; });
export const overlap = (p, q) => { for (const [x, z] of [...axes(p), ...axes(q)]) { const f = (r) => { const d = r.map(([a, b]) => a * x + b * z); return [Math.min(...d), Math.max(...d)]; }, [a, b] = f(p), [c, d] = f(q); if (b <= c + 1e-6 || d <= a + 1e-6) return false; } return true; };

// 코어가 차지하는 자리와 출입문 앞 통로 (막대 안 좌표는 core.js와 같다)
export function coreRects(dong, c, pad = 0) {
  const w = D.DONGS[dong].wings[c.w], q = (x0, z0, x1, z1) => [[x0 - pad, z0 - pad], [x1 + pad, z0 - pad], [x1 + pad, z1 + pad], [x0 - pad, z1 + pad]].map(([x, z]) => D.toWorld(w, c.u + (c.flip ? -x : x), z));
  if (c.near) return { body: [q(-0.25, -14.05, 2.6, -6.3), q(2.3, -17.2, 5.65, -6.6), q(0, -7, 3.05, -0.7)], front: q(-1.7, -16.8, 2.3, -14.6) };
  return c.id === 1 ? { body: [q(-2.6, -14.2, 0.1, -6.3), q(0, c.alt ? -16.2 : -17.2, 3.05, -0.7), q(2.8, -9.5, 4.65, -7.1)], front: q(-4, c.alt ? -16.1 : -16.8, 0, c.alt ? -14 : -14.6) } : { body: [q(-4.2, -14.55, -0.75, -6.3), q(-1, -12.5, 4.2, -6.3)], front: q(-0.6, -16.4, 1.3, -12.4) };
}
function obstacles(lv) {
  const o = []; for (const d of D.DONG_IDS) for (const c of D.DONGS[d].cores) { const r = coreRects(d, c, 0.25); o.push(...r.body, r.front); }
  { const a = INNER.x0 - 0.5, b = INNER.x1 + (lv === -1 ? 3.4 : 0.5), h = INNER.w / 2 + 0.35; o.push([[a, INNER.z - h], [b, INNER.z - h], [b, INNER.z + h], [a, INNER.z + h]]); }
  if (lv === -1) { const R = D.RAMP, K = D.SUNKEN; o.push(rect(R.x, R.z, R.r, -1, -R.w / 2 - 0.7, R.len + 9, R.w / 2 + 0.7), rect(K.c[0], K.c[1], K.r, -K.w / 2 - 0.7, -K.d / 2 - 0.7, K.w / 2 + 0.7, K.d / 2 + 0.7)); }
  return o;
}
const cache = {};
export function layout(lv) {
  if (cache[lv]) return cache[lv];
  const ob = obstacles(lv), all = [], cols = [], doors = D.DONG_IDS.flatMap((d) => D.DONGS[d].cores.map((c) => D.toWorld(D.DONGS[d].wings[c.w], c.u + (c.near ? 1.3 : c.id === 1 ? -1 : c.flip ? -0.3 : 0.3), c.id === 1 ? -15.5 : -13.5)));
  const hit = (p) => ob.some((q) => overlap(p, q));
  AISLES.forEach((az, i) => {
    const [x0, x1] = EXT[lv][i];
    for (const s of [-1, 1]) { const z = az + s * (AISLE / 2 + SL / 2);
      for (let x = x0 + GAP; x + SW * 3 <= x1 + 0.01; x += SW * 3 + GAP) {
        if (!CROSS.some((c) => Math.abs(c - x + GAP / 2) < 3.4)) { const cz = az + s * (AISLE / 2 + 1.1), cp = rect(x - GAP / 2, cz, 0, -0.3, -0.35, 0.3, 0.35); if (!hit(cp)) cols.push([x - GAP / 2, cz]); }
        for (let k = 0; k < 3; k++) { const cx = x + SW * (k + 0.5), p = rect(cx, z, 0, -SW / 2, -SL / 2, SW / 2, SL / 2); if (CROSS.some((c) => Math.abs(c - cx) < 3.15 + SW / 2) || hit(p)) continue; all.push({ x: cx, z, s, i, d: Math.min(...doors.map(([u, v]) => Math.hypot(u - cx, v - z))) }); }
      }
    }
  });
  const n = COUNT[lv], sorted = [...all].sort((a, b) => a.d - b.d), keep = sorted.slice(0, n.all), drop = sorted.slice(n.all);
  // 장애인 칸은 동 출입문마다 가까운 곳, 전기차 칸은 한 구역에 모은다
  const used = new Set(); for (const [u, v] of doors) keep.filter((k) => !used.has(k)).sort((a, b) => Math.hypot(a.x - u, a.z - v) - Math.hypot(b.x - u, b.z - v)).slice(0, n.disabled / doors.length).forEach((k) => { k.kind = 'disabled'; used.add(k); });
  keep.filter((k) => !used.has(k)).sort((a, b) => Math.hypot(a.x + 42, (a.z + 20) * 1.6) - Math.hypot(b.x + 42, (b.z + 20) * 1.6)).slice(0, n.ev).forEach((k) => { k.kind = 'ev'; });
  return (cache[lv] = { stalls: keep, spare: drop, cols, total: all.length });
}
export const inside = (lv, x, z) => RECTS[lv].some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d);
// 외벽: 직사각형들의 바깥 윤곽 [x0, z0, x1, z1, 안쪽을 보는 방향]
export function walls(lv) {
  const R = RECTS[lv], uq = (a) => [...new Set(a.map((v) => +v.toFixed(3)))].sort((p, q) => p - q), X = uq(R.flatMap((r) => [r[0], r[2]])), Z = uq(R.flatMap((r) => [r[1], r[3]])), w = [], at = (i, j) => i >= 0 && j >= 0 && i < X.length - 1 && j < Z.length - 1 && inside(lv, (X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2);
  const run = (n, m, test, emit) => { for (let k = 0; k <= n; k++) for (const s of [0, 1]) { let from = null; for (let t = 0; t <= m; t++) { const on = t < m && test(k, t, s); if (on && from === null) from = t; if (!on && from !== null) { emit(k, from, t, s); from = null; } } } };
  run(Z.length - 1, X.length - 1, (j, i, s) => (s ? at(i, j) && !at(i, j - 1) : at(i, j - 1) && !at(i, j)), (j, a, b, s) => w.push([X[a], Z[j], X[b], Z[j], s ? 's' : 'n']));
  run(X.length - 1, Z.length - 1, (i, j, s) => (s ? at(i, j) && !at(i - 1, j) : at(i - 1, j) && !at(i, j)), (i, a, b, s) => w.push([X[i], Z[a], X[i], Z[b], s ? 'e' : 'w']));
  return w;
}
