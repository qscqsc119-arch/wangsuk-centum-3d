// 배달 길 안내: 상가에서 단지 끝까지 1m 모눈으로 길을 찾고, 왼쪽 위 내비 화면을 그린다
import { LOW } from '../world/kit.js';
import { blocked, support } from '../world/physics.js';
import { lobbyWalls } from '../world/core.js';
import { navPlan, text } from '../world/plan.js';
import { turnOf } from '../data/drop.js';
import { HALF, W, ZEBRA, K, near, track } from '../data/road.js';
import { flare, LANE } from '../data/station.js';
import * as D from '../data/site.js';

const { sin, cos, abs, hypot, min, max, exp, atan2, floor } = Math, wrap = (a) => atan2(sin(a), cos(a));
const N = { x: -112, z: -82, w: 222, h: 276 }, at = (x, z) => (Math.round(z) - N.z) * N.w + Math.round(x) - N.x, on = (x, z) => x > N.x + 1 && x < N.x + N.w - 2 && z > N.z + 1 && z < N.z + N.h - 2;
const STEPS = [[1, 5], [-1, 5], [N.w, 5], [-N.w, 5], ...[[1, N.w], [-1, N.w], [1, -N.w], [-1, -N.w]].map(([a, b]) => [a + b, 7, a, b])]; // [옮길 칸, 비용, 비스듬할 때 지나는 양옆의 칸]

export default class Nav {
  constructor(sim) { Object.assign(this, { sim, field: null, goal: -1, line: null, dist: 0, turn: null, yaw: 0, gt: 0, job: this.survey() }); }
  *survey() { // 모눈마다 지나갈 수 있는지 한 번 재 둔다. 찻길은 멀게 쳐서 횡단보도로 이끈다
    const S = [this.sim.sp.site, lobbyWalls()], c = (this.cost = new Uint8Array(N.w * N.h)), big = track(W), p = { x: 0, z: 0 }; let t = performance.now();
    for (let z = N.z; z < N.z + N.h; z++) for (let x = N.x; x < N.x + N.w; x++) {
      p.x = x; p.z = z; const g = support(S, x, z, 0.35); if (abs(g) < 0.4 && !blocked(S, x, 0.8, z, 0.52, true)) { const mid = z - D.southZ(x), d = z > 60 || x < -88 ? near(big, [x, z])[0] : 99, road = (x > -84 || x < -118) && abs(mid) < HALF ? !ZEBRA.some((q) => abs(x - q) < 2.2) && !(x > 5 && x < 24) && abs(x - K[0] - 20) > 2.6 : d < LANE.w * flare([0, z]); c[at(x, z)] = road ? 7 : 1; }
      if (performance.now() - t > 5) { yield; t = performance.now(); }
    }
    this.goal = -1;
  }
  get ready() { return !this.job; }
  aim(x, z) { // (x, z)까지의 거리를 모눈에 퍼뜨린다. 비용이 작은 정수라 통에 나눠 담아 차례로 꺼낸다
    const { cost: c } = this, i0 = this.open(x, z); this.goal = i0; if (i0 < 0) return; const f = (this.field = new Uint16Array(N.w * N.h).fill(65535)), bins = [[i0]]; f[i0] = 0;
    for (let b = 0; b < bins.length; b++) for (const i of bins[b] || []) if (f[i] === b) for (const [d, w, e, g] of STEPS) { const j = i + d, q = b + w * c[j]; if (c[j] && (!e || (c[i + e] && c[i + g])) && q < f[j] && q < 65000) { f[j] = q; (bins[q] ||= []).push(j); } }
  }
  open(x, z) { if (!on(x, z)) return -1; const i = at(x, z); if (this.cost[i]) return i; for (let r = 1; r < 5; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (max(abs(a), abs(b)) === r && this.cost[i + a + b * N.w]) return i + a + b * N.w; return -1; }
  path(x, z, n) { // 지금 자리에서 갈 곳으로 n칸까지의 길. [점들, 남은 거리(m)]
    const f = this.field; if (!f || !this.cost) return null; let i = this.open(x, z); if (i < 0 || f[i] === 65535) return null; const o = []; let m = 0;
    for (let k = 0; k < 900 && f[i]; k++) { let b = i, q = f[i]; for (const [d, , e, g] of STEPS) if (f[i + d] < q && (!e || (this.cost[i + e] && this.cost[i + g]))) { q = f[i + d]; b = i + d; } if (b === i) break; m += abs(b - i) === 1 || abs(b - i) === N.w ? 1 : 1.414; i = b; if (o.length < n) o.push([(i % N.w) + N.x, floor(i / N.w) + N.z]); } return [o, m];
  }
  gap(a, b) { this.aim(b[0], b[1]); this.key = ''; return this.path(a[0], a[1], 0)?.[1] ?? hypot(a[0] - b[0], a[1] - b[1]) * 1.4; }
  survive() { if (this.job?.next().done) this.job = null; }
  // 장면마다: 갈 곳 to [x, z]가 바뀌면 길을 다시 재고, 남은 거리와 다음에 꺾을 곳을 고친다
  tick(dt, p, to) {
    const { sim: S } = this; this.yaw = wrap(this.yaw + wrap(S.yaw - this.yaw) * (1 - exp(-7 * dt))); if (!to) { this.line = this.turn = null; this.key = ''; return; } this.to = to; const far = hypot(to[0] - p.x, to[1] - p.z);
    if (this.job) { this.dist = far * 1.4; this.line = null; this.turn = { k: 'go', m: far }; return; } const key = to.map(Math.round).join(); if (key !== this.key) { this.key = key; this.aim(...to); this.gt = 0; }
    if ((this.gt -= dt) <= 0) { this.gt = 0.15; const q = this.goal < 0 ? null : this.path(p.x, p.z, 420); this.line = q?.[0] || null; this.dist = q ? max(q[1], far < 6 ? far : 0) : far * 1.4; this.turn = turnOf(this.line, S.pts.size ? undefined : S.face); }
  }
  // 내비 화면: 가는 쪽이 늘 위로 오게 지도를 돌린다
  draw() {
    const { cv, sim: S } = this; if (!cv) return; const map = (this.map ||= navPlan(S.site.map)), g = cv.getContext('2d'), w = cv.width, h = cv.height, k = w / (cv.clientWidth || 200), s = w / 86, cx = w / 2, cy = h * 0.66, { x, z } = S.p, a = -this.yaw, put = (u, v) => [cx + ((u - x) * cos(a) - (v - z) * sin(a)) * s, cy + ((u - x) * sin(a) + (v - z) * cos(a)) * s];
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e4e8dd'; g.fillRect(0, 0, w, h); g.setTransform(cos(a) * s, sin(a) * s, -sin(a) * s, cos(a) * s, cx, cy); g.translate(-x, -z); g.imageSmoothingQuality = LOW ? 'medium' : 'high'; g.drawImage(map.cv, map.x, map.z, map.w, map.h);
    const L = this.line; g.lineJoin = g.lineCap = 'round'; if (L?.length) for (const [lw, c] of [[4.6, '#ffffff'], [3.1, '#2f7de1']]) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); g.moveTo(x, z); for (let i = 3; i < min(L.length, 160); i += 4) { const e = L[min(L.length - 1, i + 4)]; g.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + e[0]) / 2, (L[i][1] + e[1]) / 2); } if (L.length < 160) g.lineTo(...this.to); g.stroke(); }
    g.setTransform(1, 0, 0, 1, 0, 0); for (const [t, u, v] of map.names) { const [X, Y] = put(u, v), dong = t.endsWith('동'); if ((dong || (this.to && hypot(u - this.to[0], v - this.to[1]) < 9 && t === this.name)) && X > 0 && X < w && Y > 0 && Y < h) text(g, t, X, Y, 11 * k); }
    if (this.to && this.key) { let [X, Y] = put(...this.to); const m = 13 * k, out = X < m || X > w - m || Y < m || Y > h - m; if (out) { const q = min(abs((X > cx ? w - m - cx : cx - m) / (X - cx || 1e-6)), abs((Y > cy ? h - m - cy : cy - m) / (Y - cy || 1e-6))); X = cx + (X - cx) * q; Y = cy + (Y - cy) * q; } g.beginPath(); g.arc(X, Y, 7 * k, 0, 7); g.fillStyle = '#e8590c'; g.fill(); g.lineWidth = 2.4 * k; g.strokeStyle = '#fff'; g.stroke(); }
    for (const [u, v, c] of this.dots || []) { const [X, Y] = put(u, v); g.beginPath(); g.arc(X, Y, 6 * k, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2 * k; g.strokeStyle = '#fff'; g.stroke(); }
    g.translate(cx, cy); g.rotate(wrap(S.face - this.yaw)); g.beginPath(); g.moveTo(0, -10 * k); g.lineTo(7.5 * k, 8 * k); g.lineTo(0, 4 * k); g.lineTo(-7.5 * k, 8 * k); g.closePath(); g.fillStyle = '#1f5fbf'; g.lineWidth = 2.6 * k; g.strokeStyle = '#fff'; g.stroke(); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
