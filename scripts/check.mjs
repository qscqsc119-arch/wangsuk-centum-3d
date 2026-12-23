// 데이터가 공식 자료와 맞는지, 배치가 서로 겹치지 않는지 확인  (npm run check)
import assert from 'node:assert/strict';
import facts from '../src/data/facts.json' with { type: 'json' };
import { UNITS, K, planOf } from '../src/data/units.js';
import * as S from '../src/data/site.js';
import { LOTS, USE, area, demo, storeys } from '../src/data/around.js';
import { TYPES, CATS, OPTIONS, BASE, price, fitOpt, bill, total } from '../src/data/options.js';

// 1) 동호수표 합계 = 공고문 세대수
const n = { A: 0, B: 0, C: 0 };
for (const d of Object.values(facts.dongs)) for (const [t, a, b] of Object.values(d.lines)) n[t] += b - a + 1;
assert.deepEqual({ all: n.A + n.B + n.C, ...n }, facts.totals);

// 2) 대지 경계 면적 = 17,880㎡ (±0.5%)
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

// 3-2) 코어 둘레: 단지배치도에서 잰 1호와 2호의 왼쪽 끝 차이(1701동만 2.6m 오른쪽), 4·5호 쪽 승강기는 1702동만 왼쪽
for (const [d, want] of [['1701', 0.15], ['1702', -2.45], ['1703', -2.45]]) { const x = (l) => { const u = S.unitInfo(d, l); return Math.min(...S.unitOutline(u.type, u.place).map((p) => p[0])); }; assert.ok(Math.abs(x(1) - x(2) - want) < 0.1, `${d}동 1호 자리 ${(x(1) - x(2)).toFixed(2)}`); }
assert.deepEqual(S.DONG_IDS.filter((d) => S.DONGS[d].cores.find((c) => c.id === 2).flip), ['1702'], '4·5호 쪽 코어 방향');

// 4) 평면: 시작 위치와 가구가 벽 안에 있지 않다. 평면이 바뀌는 옵션(드레스룸특화·주방수납특화)을 골랐을 때도 본다
for (const [t, u] of Object.keys(UNITS).flatMap((k) => [[k, UNITS[k]], [k, planOf(k, { dress: true, bar: true })]])) {
  const hit = (x, y, pad = 0) => u.walls.concat(u.shafts).some(([a, b, c, d]) => x > a - pad && x < c + pad && y > b - pad && y < d + pad);
  for (const [r, [x, y]] of Object.entries({ ...u.spawn, ...u.see })) assert.ok(!hit(x, y, 0.2 / K), `59${t} ${r} 서는 자리가 벽과 겹침`);
  for (const f of u.furn) assert.ok(!hit((f[1] + f[3]) / 2, (f[2] + f[4]) / 2), `59${t} ${f[0]} 가구가 벽 안`);
  // 벽·방·문·창 어디에도 안 들어가는 자리가 있으면 벽면이 빠져 옆방이 비쳐 보인다
  const free = [u.walls, u.shafts, u.openings, u.win, u.rooms.map((r) => r.slice(2)), u.doors.map((d) => d.r), [u.front.r, u.variable]].flat();
  const xs = u.outline.map((p) => p[0]), ys = u.outline.map((p) => p[1]);
  for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x++) for (let y = Math.min(...ys) + 0.5; y < Math.max(...ys); y++) assert.ok(!inside([x, y], u.outline) || free.some(([a, b, c, d]) => x > a && x < c && y > b && y < d), `59${t} 평면에 빈 자리 (${x}, ${y})`);
  assert.equal(u.rooms.filter((r) => /^(거실|주방|침실1|침실2|현관|욕실1|욕실2|드레스룸|다용도실|실외기실|현관팬트리)$/.test(r[0])).map((r) => r[0]).filter((v, i, a) => a.indexOf(v) === i).length, 11, `59${t} 방 구성`);
}

// 5) 단지 밖: 용지 넓이는 고시 면적과 3% 안에서 같고, 예시 건물은 용지 안에서 층수 상한을 넘지 않고 단지와 겹치지 않는다
for (const l of LOTS) {
  const u = USE[l.use], name = `${l.name || u.name} (${l.p[0]})`;
  if (l.m2) assert.ok(Math.abs(area(l.p) / l.m2 - 1) < 0.03, `${name} 넓이 ${area(l.p)}`);
  assert.ok(!l.p.some((q) => inside(q, S.BOUNDARY)) && !S.BOUNDARY.some((q) => inside(q, l.p)), `${name} 단지와 겹침`);
  for (const [x, z, w, d, t, h] of demo(l)) {
    const c = Math.cos(t), s = Math.sin(t); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.ok(inside([x + (i * w * c - j * d * s) / 2, z + (i * w * s + j * d * c) / 2], l.p), `${name} 예시 건물이 용지 밖`);
    assert.ok(h <= storeys(l) * S.STOREY + 0.01 && (!u.floors || storeys(l) <= u.floors), `${name} 층수 상한`);
  }
}

// 6) 옵션: 금액은 타입마다 하나씩, 기본 상태는 0원, 가장 비싼 것만 고른 합계는 공고문 9~10쪽 금액을 따로 더한 값과 같다
const max = {};
for (const o of OPTIONS) {
  const costs = o.list ? o.list.map((q) => q[3]) : [o.cost]; assert.ok(CATS.some((c) => c[0] === o.cat), `${o.name} 묶음`);
  for (const c of costs) if (Array.isArray(c)) assert.ok(c.length === 3 && c.every((v) => v === null || (Number.isInteger(v) && v > 0)), `${o.name} 금액`);
}
for (const [i, t] of TYPES.entries()) {
  assert.equal(bill(BASE, t).length, 0, `59${t} 기본 상태에 유상옵션이 있음`);
  max[t] = Object.fromEntries(OPTIONS.map((o) => [o.id, (o.list ? o.list.map((q) => q[0]) : [false, true]).reduce((a, v) => ((price(o, v, t) ?? -1) > (price(o, a, t) ?? -1) ? v : a))]));
  assert.equal(total(bill(max[t], t)), [4590, 4525, 4340][i], `59${t} 옵션 합계`);
}
for (const t of TYPES) for (const k of TYPES) assert.ok(OPTIONS.every((o) => price(o, fitOpt(max[k], t)[o.id], t) !== null), `59${k}에서 고른 옵션이 59${t}에 맞지 않음`);

// 7) 자료: 구분은 네 가지뿐이고 근거 기호는 모두 출처 목록에 있다
for (const [a, , k, src] of facts.sections.flatMap((q) => q.items)) assert.ok(['확인', '추정', '미확인', '연출'].includes(k) && (src.match(/\b[A-Z]\b/g) || []).every((m) => facts.meta.sources[m]) && (k !== '확인' || src !== '-'), `자료 구분·근거: ${a}`);
console.log('확인 끝: 379세대, 대지면적, 동 배치, 평면, 주변 용지, 옵션 금액, 자료 근거 모두 이상 없음');
