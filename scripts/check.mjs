// 데이터가 공식 자료와 맞는지, 배치가 서로 겹치지 않는지 확인  (npm run check)
import assert from 'node:assert/strict';
import facts from '../src/data/facts.json' with { type: 'json' };
import { UNITS, K, planOf } from '../src/data/units.js';
import * as S from '../src/data/site.js';
import { LOTS, USE, area, demo, storeys } from '../src/data/around.js';
import { TYPES, CATS, OPTIONS, BASE, price, fitOpt, bill, total } from '../src/data/options.js';
import * as C from '../src/data/club.js';
import { RECTS, overlap, coreRects } from '../src/data/parking.js';
import { LIVES, gap, slack, fresh, flow, press, cue, spot, pulse } from '../src/beat.js';
import * as G from '../src/golf.js';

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

// 7) 클럽더휴: 지하주차장·승강기와 겹치지 않고 대지 안에 있다. 피트니스센터 넓이는 공고문 면적과 5% 안에서 같고, 기구와 운동 자리는 벽이나 서로와 겹치지 않는다
{
  const quad = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]], out = (r) => quad(r).map(([u, v]) => C.toWorld(u, v)), grow = ([a, b, c, d], m) => [a - m, b - m, c + m, d + m];
  for (const [name, r] of [['피트니스센터', grow(C.FIT, 0.2)], ['복도', grow(C.HALL, 0.2)], ['골프 로비', grow(C.LOBBY, 0.2)], ['스크린골프', grow(C.BOX, 0.2)]]) {
    const p = out(r); assert.ok(p.every((q) => inside(q, S.BOUNDARY)), `${name} 대지 밖`);
    for (const [a, b, c, d] of RECTS[-1]) assert.ok(!overlap(p, quad([a, b, c, d])), `${name} ↔ 지하주차장 겹침`);
    for (const d of S.DONG_IDS) for (const c of S.DONGS[d].cores) assert.ok(!coreRects(d, c).body.some((q) => overlap(p, q)), `${name} ↔ ${d}동 승강기·계단 겹침`);
  }
  const m2 = (C.FIT[2] - C.FIT[0]) * (C.FIT[3] - C.FIT[1]); assert.ok(Math.abs(m2 / C.AREA - 1) < 0.05, `피트니스센터 넓이 ${m2}`);
  const turn = ([, u, v, a, w, d]) => { const c = Math.cos(a), s = Math.sin(a); return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [u + x * c + z * s, v - x * s + z * c]); }, boxes = C.GEAR.map(turn), stop = [...C.WALLS, ...C.GLASS, C.SHELF].map((w) => quad(w));
  boxes.forEach((p, i) => { assert.ok(p.every(([u, v]) => C.within(C.FIT, u, v)), `${C.GEAR[i][0]} ${i} 방 밖`); assert.ok(!stop.some((q) => overlap(p, q)), `${C.GEAR[i][0]} ${i} 벽과 겹침`); assert.ok(!boxes.some((q, j) => j > i && overlap(p, q)), `${C.GEAR[i][0]} ${i} 기구끼리 겹침`); });
  for (const [k, s] of Object.entries(C.PLAY)) for (const [n, [u, v], all] of [['운동 자리', s.at, k !== 'run'], ['내려서는 자리', s.out, true]]) { const p = quad([u - 0.35, v - 0.35, u + 0.35, v + 0.35]); assert.ok(C.inside(u, v) && !stop.some((q) => overlap(p, q)) && !(all && boxes.some((q) => overlap(p, q))), `${s.name} ${n}`); }
  for (const [u, v] of [...C.CLASS, C.PLAY.aero.at]) { const m = 2 * C.PACE + 0.3, p = quad([u - m, v - 0.3, u + m, v + 0.3]); assert.ok(p.every((q) => C.within(C.GX, ...q)) && ![...stop, ...boxes].some((q) => overlap(p, q)), `에어로빅 자리 (${u}, ${v})`); } // 옆걸음으로 가장 멀리 갔을 때까지
  const [u, v] = C.TEE; assert.ok(C.within(C.BOX, u, v, -1.6) && C.within(C.BOX, ...C.BACK, -0.6) && u - C.SCREEN.w / 2 > C.BOX[0] && u + C.SCREEN.w / 2 < C.BOX[2] && C.SCREEN.v - v > 3 && C.SCREEN.y + C.SCREEN.h < C.BOXH, '스크린골프 타석과 화면');
}

// 8) 헬스장 박자 놀이: 딱 맞게 누르면 하나씩 오르고, 두 번 눌린 것은 세지 않고, 너무 일찍 누르거나 그냥 지나가면 놓친 것. 간격은 점점 줄지만 0.62초 밑으로는 내려가지 않는다
{
  const q = fresh(), play = (n) => { for (let i = 0; i < n; i++) { while (q.left > 0.004) assert.equal(flow(q, 1 / 120), undefined, '박자 전에 놓침'); const len = q.len; assert.equal(press(q), true, '제때 눌렀는데 놓침'); assert.equal(press(q), undefined, '두 번 눌린 것을 셈'); assert.ok(q.len <= len, '간격이 늘어남'); } };
  play(80); assert.deepEqual([q.n, q.miss, q.len], [80, 0, 0.62]); for (let i = 1; i < 200; i++) assert.ok(slack(gap(i)) * 2 < gap(i) * 0.7, '봐주는 시간이 겹침');
  while (q.left > q.len * 0.5) flow(q, 1 / 120); assert.equal(press(q), false, '너무 일찍 누른 것을 봐줌'); let t = 0; while (q.miss < LIVES) { flow(q, 1 / 60); assert.ok((t += 1 / 60) < 5, '끝나지 않음'); } assert.equal(q.n, 80);
}

// 9) 에어로빅: 네 동작마다 제자리로 오고 두 걸음 넘게 벗어나지 않는다. 맞는 쪽을 누르면 오르고 반대쪽은 놓친 것, 조금 일찍 눌러도 음악의 박자는 그대로
{
  const q = fresh(true); for (let i = 0; i < 96; i++) {
    assert.ok(Math.abs(spot(i)) <= 2 && (i % 4 || cue(i) + cue(i + 1) + cue(i + 2) + cue(i + 3) === 0), `안무 ${i}번째 동작`); while (q.left > (i % 3) * 0.05 + 0.005) assert.equal(flow(q, 1 / 240), undefined, '박자 전에 놓침');
    const [a, s] = pulse(q); assert.equal(press(q, cue(i)), true, `${i}번째 맞는 쪽을 눌렀는데 놓침`); const [b, e] = pulse(q); assert.ok(a === b && Math.abs(s - e) < 1e-6, `${i}번째에서 음악 박자가 밀림`);
  }
  while (q.left > 0.01) flow(q, 1 / 240); assert.equal(press(q, cue(96) ? -cue(96) : 1), false, '반대쪽을 봐줌'); assert.deepEqual([q.n, q.miss], [96, 1]);
}

// 10) 스크린골프: 클럽마다 게이지에 적힌 거리만큼 간다(±1m). 핀은 그린 위, 나무는 길·그린·물 밖. 공이 멈출 수 있는 땅에는 모두 이름이 있다. 추천대로 치면 어떤 바람에서도 더블파 전에 끝난다
{
  const flat = { at: () => [0, 0, 0], kind: () => 'fairway', trees: [] }; for (const [k, [name, far]] of G.BAG.entries()) if (k !== G.PUTT) for (const p of [0.5, 1]) { const d = G.run(G.hit(G.ball(flat), k, far * p, 0), flat).d; assert.ok(Math.abs(d - far * p) < 1, `${name} ${far * p}m → ${d.toFixed(1)}m`); }
  for (const [i, H] of G.HOLES.entries()) {
    const F = G.field(i); assert.ok(F.kind(...H.pin) === 'green' && F.green(...H.pin) < -3 && F.kind(0, 0) === 'tee' && F.trees.length > 100 && F.trees.every(([x, d]) => F.fair(x, d) > 0 && F.green(x, d) > 0 && F.water(x, d) > 0), `${i + 1}번 홀 모양`);
    for (const [px, pd, r] of H.water.flat()) for (let x = px - r - 2; x < px + r + 2; x += 0.3) for (let d = pd - r - 2; d < pd + r + 2; d += 0.3) { const k = F.kind(x, d); assert.ok(k in G.LIE || k === 'ob' || F.at(x, d)[0] < F.level(x, d), `${i + 1}번 홀 물가 ${x.toFixed(1)}, ${d.toFixed(1)}: ${k}`); }
    for (const wind of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) {
      let b = G.ball(F), n = 0; for (; n < H.par * 2; ) { const q = G.plan(F, b), D = G.left(F, b), at = [b.x, b.d]; G.run(G.hit(b, q.k, q.k === G.PUTT ? D + 0.3 : Math.min(G.reach(q.k, q.lie), D), G.face(b, q.to), 0, q.lie), F, wind); n++; if (b.end === 'in') break; if (b.end !== 'stop') { n++; b = G.ball(F, ...at); } else if (F.kind(b.x, b.d) === 'green' && G.left(F, b) < 1) { n++; break; } else b = G.ball(F, b.x, b.d); }
      assert.ok(n < H.par * 2, `${i + 1}번 홀, 바람 ${wind}: ${n}타`); if (process.argv.includes('-v')) console.log(`${i + 1}번 홀 바람 ${wind}: ${n}타`);
    }
  }
  assert.deepEqual([[1, 3], [2, 4], [3, 4], [4, 4], [6, 4], [8, 4], [9, 5]].map((q) => G.named(...q)), ['홀인원', '이글', '버디', '파', '더블보기', '더블파', '쿼드러플보기']);
}

// 11) 캐릭터: 어떤 동작을 이어서 해도 머리·팔·다리·꼬리의 관절이 몸통 제자리에 있다(골프에서 숙인 머리와 팔이 걸을 때 남아 목과 떨어져 보이던 오류). 수치는 키에 대한 비율
{
  globalThis.location ??= { search: '?high' }; const { CAST, makeActor } = await import('../src/world/actor.js'), DO = [];
  for (const v of [0, 0.3, 0.6, 1]) { DO.push([0.055, '스윙', (a) => a.swing(v, 0)], [0.055, '스윙 끝', (a) => a.swing(1 - v, v)], [0.055, '퍼팅', (a) => a.swing(0, v, true)], [0.046, '걷기', (a) => a.move(v * 6, 1, false, v)], [0.046, '뛰어오름', (a) => a.move(v * 6, 1, true, v)]); for (const k of ['lift', 'jack', 'squat', 'step', 'kick', 'curl']) for (const f of [-1, 1]) DO.push([0.01, k, (a) => a.act(k, v, f, v, 0.5)]); }
  for (const { id } of CAST) {
    const a = makeActor(id), K = a.root.children, body = K[a.c.pet ? 4 : 2], at = () => { a.root.updateMatrixWorld(true); return K.map((o) => body.worldToLocal(o.getWorldPosition(o.position.clone()))); }; a.move(0, 0, false, 0); const R = at();
    for (const [far, n, f] of [...DO, ...DO]) { f(a); at().forEach((q, i) => { assert.ok(q.distanceTo(R[i]) < far * a.c.h, `${id} ${n}: ${i}번 부위가 몸에서 ${(q.distanceTo(R[i]) * 100).toFixed(1)}cm 떨어짐`); assert.ok(n !== '걷기' || a.c.pet || i > 1 || q.y > R[i].y - 1e-6, `${id} 걷기: 다리가 몸 아래로 빠짐`); }); }
  }
}

// 12) 자료: 구분은 네 가지뿐이고 근거 기호는 모두 출처 목록에 있다
for (const [a, , k, src] of facts.sections.flatMap((q) => q.items)) assert.ok(['확인', '추정', '미확인', '연출'].includes(k) && (src.match(/\b[A-Z]\b/g) || []).every((m) => facts.meta.sources[m]) && (k !== '확인' || src !== '-'), `자료 구분·근거: ${a}`);
console.log('확인 끝: 379세대, 대지면적, 동 배치, 평면, 주변 용지, 옵션 금액, 클럽더휴 자리, 박자 놀이, 에어로빅, 스크린골프, 캐릭터 이음새, 자료 근거 모두 이상 없음');
