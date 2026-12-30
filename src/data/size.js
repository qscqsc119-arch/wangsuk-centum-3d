// 방 치수 셈: 평면도 비례로 어림한 방의 가로와 세로, 줄자 끝을 벽에 붙이기. 화면은 Size.jsx, 줄자를 놓는 일은 play/mine.js가 맡는다
export const LIST = ['거실', '주방', '안방', '침실1', '침실2', '드레스룸', '욕실1', '욕실2', '현관', '다용도실', '실외기실', '주방팬트리', '현관팬트리'];
const { abs, hypot, max, min, round } = Math, SNAP = 0.09; // 벽에서 이만큼(m) 안이면 벽에 붙인다
export const cm = (v) => `약 ${round(v * 100)}cm`;
const area = ([a, b, c, d]) => (c - a) * (d - b);
export const main = (rooms, n) => rooms.filter((q) => q.n === n).reduce((m, q) => (m && area(m) >= area(q.r) ? m : q.r), null); // 방이 꺾여 있으면 넓은 네모 하나로 잰다
export const dims = (rooms) => LIST.map((n) => [n, main(rooms, n)]).filter((q) => q[1]).map(([n, [a, b, c, d]]) => ({ n, w: c - a, d: d - b }));
export function snap(x, z, rooms, from) { // 벽에 붙이고, 앞에 찍은 점과 거의 나란하면 똑바로 맞춘다
  let bx = SNAP, bz = SNAP, X = x, Z = z; for (const { r: [a, b, c, d] } of rooms) { if (x < a - SNAP || x > c + SNAP || z < b - SNAP || z > d + SNAP) continue; for (const e of [a, c]) if (abs(x - e) < bx) { bx = abs(x - e); X = e; } for (const e of [b, d]) if (abs(z - e) < bz) { bz = abs(z - e); Z = e; } }
  if (from) { const dx = abs(X - from[0]), dz = abs(Z - from[1]); if (dx > dz && dz < min(0.18, dx * 0.12)) Z = from[1]; else if (dz > dx && dx < min(0.18, dz * 0.12)) X = from[0]; } return [X, Z];
}
export const long = ([a, b]) => max(0, hypot(b[0] - a[0], b[1] - a[1]));
