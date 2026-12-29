// 내 가구 놓아 보기의 계산. 세대 안 좌표(m)로 벽·붙박이·문 자리와 겹치는지, 얼마나 남는지 본다
// [추정] 방 크기는 평면도 비례로 어림한 값이라(units.js의 K) 결과도 어림이다. 냉장고 자리의 높이(BAY)는 사진 비율이다
// 가구 한 점: { k 종류, w 가로, d 깊이, h 높이 (cm), x, z 가운데 (m), r 시계 방향으로 90도씩 돌린 횟수. 0이면 앞이 평면도 아래쪽 }. 이 기기에만 타입별로 저장하고 동·호수는 적지 않는다
import { CEIL, metre } from './units.js';

export const BAY = 1.92, LIMIT = 24, ROOMS = ['거실', '주방', '안방', '침실1', '침실2', '다용도실'], BEDS = '안방 침실1 침실2';
// [이름, 가로, 깊이, 높이, 어울리는 방, 평면 예시의 같은 가구]. 크기는 고쳐 쓰라고 넣은 예시
export const KINDS = {
  sofa: ['소파', 210, 90, 80, '거실', 'sofa'], table: ['테이블', 90, 60, 40, '거실', 'table'], tv: ['TV장', 180, 40, 45, '거실 안방', 'tv'], dining: ['식탁', 120, 75, 74, '주방 거실', 'dining'], fridge: ['냉장고', 91, 92, 178, '주방'],
  bed: ['침대', 160, 208, 100, BEDS, 'bed sbed'], closet: ['옷장', 120, 60, 210, BEDS], drawer: ['서랍장', 80, 45, 80, BEDS], desk: ['책상', 120, 60, 74, '침실1 침실2 거실', 'desk'], kimchi: ['김치냉장고', 67, 80, 178, '주방'],
  shelf: ['책장', 80, 30, 180, '침실1 침실2 거실'], crib: ['아기침대', 125, 70, 95, BEDS], washer: ['세탁기', 69, 83, 99, '다용도실'], tower: ['세탁건조기', 69, 83, 189, '다용도실'], box: ['그 밖', 60, 60, 60, ROOMS.join(' ')],
};
export const WHY = { '': '놓을 수 있어요', tight: '거의 딱 맞아서 실제로는 안 들어갈 수 있어요', door: '문을 여닫거나 드나드는 자리예요', wall: '벽이나 붙박이와 겹쳐요', item: '다른 가구와 겹쳐요', tall: `천장(${CEIL}m)보다 높아요` };
export const size = (v) => Math.min(400, Math.max(5, Math.round(+v) || 5));
export const tidy = (raw) => Object.fromEntries(['A', 'B', 'C'].map((t) => [t, (Array.isArray(raw?.[t]) ? raw[t] : []).filter((q) => q && Object.hasOwn(KINDS, q.k) && [q.w, q.d, q.h].every(Number.isFinite) && [q.x, q.z].every((v) => Number.isFinite(v) && Math.abs(v) < 20) && [0, 1, 2, 3].includes(q.r)).slice(0, LIMIT).map(({ k, w, d, h, x, z, r }) => ({ k, w: size(w), d: size(d), h: size(h), x, z, r }))]));
export const kept = (() => { try { return tidy(JSON.parse(localStorage.getItem('wangsuk-mine'))); } catch { return tidy(); } })(); // 타입마다 놓아 둔 가구
export const keep = () => { try { localStorage.setItem('wangsuk-mine', JSON.stringify(kept, (k, v) => (k === 'x' || k === 'z' ? Math.round(v * 1000) / 1000 : v))); } catch { /* 저장을 막아 둔 브라우저 */ } };

export const foot = ({ w, d, x, z, r }) => { const [a, b] = r % 2 ? [d, w] : [w, d]; return [x - a / 200, z - b / 200, x + a / 200, z + b / 200]; }; // 바닥에서 차지하는 네모
export const spin = (r) => (-r * Math.PI) / 2; // 앞(+z)을 돌리는 각도
const FACE = { d: 0, l: 1, u: 2, r: 3, h: 0, v: 1 }, within = (x, z, r) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
const laps = (a, b, e = 0.012) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > e && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > e;

// ── 자리 ── 냉장고장(세 타입 모두 세로로 길다)은 거실 쪽 끝의 키큰장을 뺀 나머지가 비어 있다. 모양은 world/furniture.js의 bay와 같게
export const bayOf = (t) => { const [a, b, c, d] = metre(t, t.fix.fridge.r), k = 0.47; return t.fix.fridge.f === 'r' ? [a, b + 0.02, c, d - 0.02 - k] : [a, b + 0.02 + k, c, d - 0.02]; };
export const solids = (r, y0, y1, bay) => (bay ? [[r[0], r[1], r[2], bay[1], y0, y1], [r[0], bay[3], r[2], r[3], y0, y1], [r[0], bay[1], r[2], bay[3], BAY, y1]] : [[...r, y0, y1]]);
// 문 없이 이어지는 폭 2m 안쪽의 길목(안방에서 드레스룸으로 가는 곳, 복도 끝)은 가운데 60cm를 비워 둔다. 방 네모끼리 맞닿은 변에서 붙박이가 차지한 만큼을 빼고 찾는다
const necks = (R, blocks) => R.flatMap((a, i) => R.slice(i + 1).flatMap((b) => [0, 1].flatMap((o) => {
  const p = 1 - o, h = 0.3, e = a[p + 2] === b[p] ? b[p] : b[p + 2] === a[p] ? a[p] : null; let lo = Math.max(a[o], b[o]), hi = Math.min(a[o + 2], b[o + 2]); if (e === null || hi - lo > 2) return [];
  for (const q of blocks) if (q[p] < e + 0.2 && q[p + 2] > e - 0.2 && q[o] < hi && q[o + 2] > lo) { if (q[o] < lo + 0.05) lo = q[o + 2]; else if (q[o + 2] > hi - 0.05) hi = q[o]; } const c = (lo + hi) / 2; return hi - lo < 0.6 ? [] : [o ? [e - h, c - h, e + h, c + h] : [c - h, e - h, c + h, e + h]];
})));
// blocks: 벽·창·붙박이 [x0, z0, x1, z1, 바닥, 위]. gates: 문짝이 지나가는 네모와 문 앞뒤 30cm, 길목. zone: 그 점이 있는 방(트인 거실·주방·복도는 하나로 본다)
export function envOf(t, opt, rooms, blocks) {
  const m = (r) => metre(t, r), pass = ([a, b, c, d], s = 0.3) => (c - a > d - b ? [a, b - s, c, d + s] : [a - s, b, c + s, d]), swing = ([a, b, c, d], s, k) => { const n = Math.max(c - a, d - b) * k; return { u: [a, b - n, c, b], d: [a, d, c, d + n], l: [a - n, b, a, d], r: [c, b, c + n, d] }[s]; };
  const list = rooms.map((q) => ({ n: q.n, r: m(q.r) })), glass = t.win.map(m), gates = [...t.doors.flatMap((q) => [swing(m(q.r), q.s, 1), pass(m(q.r))]), ...t.openings.flatMap((r) => [swing(m(r), r[4], 0.5), pass(m(r))]), ...[t.front.r, ...(t.slide ? [t.slide.door] : []), ...(opt.entry !== 'none' ? [t.fix.midDoor] : [])].map((r) => pass(m(r))), ...necks(list.map((q) => q.r), blocks)]; // 드레스룸·팬트리는 두 짝 문이라 반만 나온다
  return { t, rooms: list, blocks, gates, glass, bay: opt.fridge === 'none' ? bayOf(t) : null, zone: (x, z) => list.find((q) => within(x, z, q.r))?.n.replace(/주방$|복도/, '거실') || '' };
}
const near = (q, { blocks }, rest) => [...blocks.filter((b) => b[4] < q.h / 100 - 0.005), ...rest.filter((o) => o !== q).map((o) => Object.assign(foot(o), { q: o }))]; // 이 높이의 가구가 부딪힐 수 있는 것
// 왼쪽, 위, 오른쪽, 아래(평면도 방향)로 처음 닿는 것까지 [거리, 그 거리를 잰 자리, 닿는 것이 가구면 그 가구, 아니면 그것의 높이]
export function gaps(q, env, rest = []) {
  const f = foot(q), out = [0, 1, 2, 3].map(() => [9, 0]);
  for (const b of near(q, env, rest)) for (let i = 0; i < 4; i++) { const a = i % 2, o = 1 - a, lo = Math.max(f[o], b[o]), hi = Math.min(f[o + 2], b[o + 2]), g = i < 2 ? f[a] - b[a + 2] : b[a] - f[a + 2]; if (hi - lo > 0.02 && g > -0.013 && g < out[i][0]) out[i] = [Math.max(0, g), Math.min(hi - 0.01, Math.max(lo + 0.01, (f[o] + f[o + 2]) / 2)), b.q, b[5]]; }
  return out;
}
const spare = (q, i, env, rest, n = 6) => { const [g, , by] = gaps(q, env, rest)[i]; return by && n ? g + spare(by, i, env, rest, n - 1) : g; }; // 나란히 선 가구까지 밀었을 때 벽까지 남는 거리
// '' 놓을 수 있음, 아니면 WHY의 까닭
export function state(q, env, rest = []) {
  const f = foot(q); if (q.h / 100 > CEIL) return 'tall'; if (env.blocks.some((b) => b[4] < q.h / 100 - 0.005 && laps(f, b))) return 'wall'; if (rest.some((o) => o !== q && laps(f, foot(o)))) return 'item'; if (env.gates.some((g) => laps(f, g, 0.03))) return 'door'; if (!env.zone(q.x, q.z)) return 'wall';
  return [0, 1].some((a) => spare(q, a, env, rest) + spare(q, a + 2, env, rest) < 0.05) ? 'tight' : '';
}
// 끌다가 벽이나 다른 가구에 가까워지면 딱 붙인다
export function snap(q, env, rest = [], reach = 0.08) {
  for (const a of [0, 1]) { const f = foot(q), o = 1 - a; let best = reach, move = 0; for (const b of near(q, env, rest)) if (Math.min(f[o + 2], b[o + 2]) - Math.max(f[o], b[o]) > 0.02) for (const m of [b[a + 2] - f[a], b[a] - f[a + 2]]) if (Math.abs(m) < best) { best = Math.abs(m); move = m; } q[a ? 'z' : 'x'] += move; }
  return q;
}
// 돌리거나 크기를 바꿔 벽이나 다른 가구와 겹치면, 같은 방에서 가장 가까운 빈자리로 비킨다
export function settle(q, env, rest = [], reach = 1) {
  const bad = () => /wall|item/.test(state(q, env, rest)), { x, z } = q, home = env.zone(x, z), n = Math.round(reach / 0.05), L = []; if (!bad()) return true;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) L.push([i * 0.05, j * 0.05]); L.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  for (const [i, j] of L) { q.x = x + i; q.z = z + j; snap(q, env, rest, 0.06); if (env.zone(q.x, q.z) === home && !bad()) return true; } q.x = x; q.z = z; return false;
}
// (x, z)에 서 있는데 가구가 그 자리를 차지했을 때 비켜설 가장 가까운 자리. 있던 방(n)부터 찾는다. hit: 거기 서면 부딪히는지
export function vacant(rooms, n, x, z, r, hit) {
  let best = null; for (const q of rooms) { const [a, b, c, d] = q.r; for (let i = a + r; i <= c - r; i += 0.1) for (let j = b + r; j <= d - r; j += 0.1) { const s = Math.hypot(i - x, j - z) + (q.n === n ? 0 : 9); if ((!best || s < best[2]) && !hit(i, j)) best = [i, j, s]; } } return best;
}
// 새 가구를 방 안의 알맞은 자리에 놓는다: 평면 예시의 자리, 냉장고 자리, 벽을 등진 자리 순서. 들어갈 자리가 없으면 방 가운데에 두고 lost를 붙여 돌려준다
export function put(k, room, env, rest = []) {
  const [, w, d, h, , like = ''] = KINDS[k], q = { k, w, d, h, x: 0, z: 0, r: 0 }, { t } = env, rects = env.rooms.filter((r) => r.n === room).map((r) => r.r), ok = () => /^(tight)?$/.test(state(q, env, rest)), inn = () => rects.some((r) => within(q.x, q.z, r)), roomy = () => k !== 'dining' || gaps(q, env, rest).every(([g, , by]) => !by || g > 0.45); // 식탁은 다른 가구 앞을 막지 않게 띄운다
  const against = (R, r, at = 0.5) => { const [hx, hz] = r % 2 ? [d / 200, w / 200] : [w / 200, d / 200]; q.r = r; q.x = r % 2 ? (r === 1 ? R[2] - hx : R[0] + hx) : R[0] + hx + (R[2] - R[0] - 2 * hx) * at; q.z = r % 2 ? R[1] + hz + (R[3] - R[1] - 2 * hz) * at : r ? R[3] - hz : R[1] + hz; }; // 네모 R의 한 변을 등지고 선다
  for (const [n, ...f] of /washer|tower/.test(k) ? [['', ...t.fix.washer]] : t.furn) if (like.split(' ').includes(n)) { against(metre(t, f), FACE[f[4]] ?? 0); snap(q, env, rest); if (inn() && ok() && roomy()) return q; }
  if (/fridge|kimchi/.test(k) && env.bay && room === '주방') for (let i = 0; i <= 40; i++) { against(env.bay, FACE[t.fix.fridge.f], i / 40); if (ok()) return q; }
  const [a, b, c, e] = [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...rects.map((r) => r[i]))), cx = (a + c) / 2, cz = (b + e) / 2, free = /dining|table|box/.test(k); let best = null;
  const seek = (cost) => { if (!roomy()) cost += 3; if (inn() && (!best || cost < best.cost) && ok()) best = { ...q, cost }; };
  for (let r = 0; r < (free ? 2 : 4); r++) for (let i = 0; i <= 24; i++) for (const m of free ? Array.from({ length: 25 }, (_, j) => j / 24) : [0.5, 0.25, 0.75]) { // 벽 가구는 방 안에서 뒤로 밀어 벽이나 붙박이에 닿는 데 세운다. 키가 크면 창이나 낮은 붙박이 앞은 피한다
    const u = i / 24, v = r % 2 ? [m, u] : [u, m]; q.r = r; q.x = a + (c - a) * v[0]; q.z = b + (e - b) * v[1]; if (free) { seek(Math.hypot(q.x - cx, q.z - cz) + r * 0.01); continue; }
    if (state(q, env) === 'wall') continue; const [g, , , top] = gaps(q, env)[[1, 2, 3, 0][r]]; if (g > 5) continue; q[r % 2 ? 'x' : 'z'] += [-g, g, g, -g][r]; snap(q, env, rest, 0.12); const f = foot(q); seek(Math.abs(r % 2 ? q.z - cz : q.x - cx) + (h > 90 && (top < h / 100 - 0.3 || env.glass.some((s) => laps([f[0] - 0.05, f[1] - 0.05, f[2] + 0.05, f[3] + 0.05], s))) ? 9 : 0));
  }
  if (best) { delete best.cost; return best; } return Object.assign(q, { r: 0, x: cx, z: cz, lost: true });
}
