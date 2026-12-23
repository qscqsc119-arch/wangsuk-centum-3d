// 데이터가 공식 자료와 맞는지, 배치가 서로 겹치지 않는지 확인  (npm run check)
import assert from 'node:assert/strict';
import facts from '../src/data/facts.json' with { type: 'json' };
import { UNITS, K } from '../src/data/units.js';
import * as S from '../src/data/site.js';

// 1) 동호수표 합계 = 공고문 세대수
const n = { A: 0, B: 0, C: 0 };
for (const d of Object.values(facts.dongs)) for (const [t, a, b] of Object.values(d.lines)) n[t] += b - a + 1;
assert.deepEqual({ all: n.A + n.B + n.C, ...n }, facts.totals);

// 2) 대지 경계 면적 = 17,880㎡ (±0.5%)
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0)) / 2;
assert.ok(Math.abs(area(S.BOUNDARY) / 17880 - 1) < 0.005, `대지면적 ${area(S.BOUNDARY)}`);

// 3) 모든 세대가 대지 안에 있고, 다른 세대와 겹치지 않는다
const inside = ([x, z], p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const polys = [];
for (const d of S.DONG_IDS) for (const l of Object.keys(facts.dongs[d].lines)) { const u = S.unitInfo(d, l); polys.push([`${d}-${l}`, S.unitOutline(u.type, u.place).map(([x, z]) => S.toWorld(u.wing, x, z))]); }
for (const [name, p] of polys) {
  assert.ok(p.every((q) => inside(q, S.BOUNDARY)), `${name} 대지 밖`);
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
  for (const [o, q] of polys) if (o !== name) assert.ok(!p.some(([x, z]) => inside([x + (cx - x) * 0.05, z + (cz - z) * 0.05], q)), `${name} ↔ ${o} 겹침`);
}

// 4) 평면: 시작 위치와 가구가 벽 안에 있지 않다
for (const [t, u] of Object.entries(UNITS)) {
  const hit = (x, y, pad = 0) => u.walls.concat(u.shafts).some(([a, b, c, d]) => x > a - pad && x < c + pad && y > b - pad && y < d + pad);
  for (const [r, [x, y]] of Object.entries(u.spawn)) assert.ok(!hit(x, y, 0.25 / K), `59${t} ${r} 시작 위치가 벽과 겹침`);
  for (const f of u.furn) assert.ok(!hit((f[1] + f[3]) / 2, (f[2] + f[4]) / 2), `59${t} ${f[0]} 가구가 벽 안`);
  // 벽·방·문·창 어디에도 안 들어가는 자리가 있으면 벽면이 빠져 옆방이 비쳐 보인다
  const free = [u.walls, u.shafts, u.openings, u.win, u.rooms.map((r) => r.slice(2)), u.doors.map((d) => d.r), [u.front.r, u.variable]].flat();
  const xs = u.outline.map((p) => p[0]), ys = u.outline.map((p) => p[1]);
  for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x++) for (let y = Math.min(...ys) + 0.5; y < Math.max(...ys); y++) assert.ok(!inside([x, y], u.outline) || free.some(([a, b, c, d]) => x > a && x < c && y > b && y < d), `59${t} 평면에 빈 자리 (${x}, ${y})`);
  assert.equal(u.rooms.filter((r) => /^(거실|주방|침실1|침실2|현관|욕실1|욕실2|드레스룸|다용도실|실외기실|현관팬트리)$/.test(r[0])).map((r) => r[0]).filter((v, i, a) => a.indexOf(v) === i).length, 11, `59${t} 방 구성`);
}
console.log('확인 끝: 379세대, 대지면적, 동 배치, 평면 데이터 모두 이상 없음');
