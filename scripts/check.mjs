// 데이터가 공식 자료와 맞는지, 배치가 서로 겹치지 않는지 확인  (npm run check)
import assert from 'node:assert/strict';
import facts from '../src/data/facts.json' with { type: 'json' };
import { UNITS, K, planOf } from '../src/data/units.js';
import * as S from '../src/data/site.js';
import { LOTS, USE, area, centre, demo, storeys } from '../src/data/around.js';
import { schoolOf, place } from '../src/data/school.js';
import { TYPES, CATS, OPTIONS, BASE, PLAIN, price, fitOpt, bill, changed, most, total, pack, unpack, tidy } from '../src/data/options.js';
import * as C from '../src/data/club.js';
import { RECTS, overlap, coreRects } from '../src/data/parking.js';
import { LIVES, gap, slack, fresh, flow, press, cue, spot, pulse } from '../src/beat.js';
import * as G from '../src/golf.js';
import * as R from '../src/data/road.js';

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
    assert.ok(h <= (schoolOf(l) ? schoolOf(l).max * 4.8 : storeys(l) * S.STOREY) + 0.01 && (!u.floors || storeys(l) <= u.floors), `${name} 층수 상한`);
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
  globalThis.location ??= { search: '?high' }; const { CAST, makeActor } = await import('../src/world/actor.js'), { POSES } = await import('../src/data/meet.js'), DO = [];
  for (const v of [0, 0.3, 0.6, 1]) { DO.push([0.055, '스윙', (a) => a.swing(v, 0)], [0.055, '스윙 끝', (a) => a.swing(1 - v, v)], [0.055, '퍼팅', (a) => a.swing(0, v, true)], [0.046, '걷기', (a) => a.move(v * 6, 1, false, v)], [0.046, '뛰어오름', (a) => a.move(v * 6, 1, true, v)], [0.01, '앉기', (a) => a.sit(v, v > 0.5)], [0.046, '걸으며 마시기', (a) => { a.move(v * 6, 1, false, v); a.cup(v); }], [0.046, '앉아서 마시기', (a) => { a.sit(0); a.cup(v); }]); for (const k of ['lift', 'jack', 'squat', 'step', 'kick', 'curl']) for (const f of [-1, 1]) DO.push([0.01, k, (a) => a.act(k, v, f, v, 0.5)]); DO.push([0.046, '걸으며 눈 던지기', (a) => { a.move(v * 6, 1, false, v); a.toss(v); }]); for (const [k, n] of POSES) DO.push([0.046, `사진 ${n}`, (a) => a.photo(k, v * 6, v)]); }
  for (const { id } of CAST) {
    const a = makeActor(id), K = a.root.children, body = K[a.c.pet ? 4 : 2], at = () => { a.root.updateMatrixWorld(true); return K.map((o) => body.worldToLocal(o.getWorldPosition(o.position.clone()))); }; a.move(0, 0, false, 0); const R = at();
    for (const [far, n, f] of [...DO, ...DO]) { f(a); at().forEach((q, i) => { assert.ok(q.distanceTo(R[i]) < far * a.c.h, `${id} ${n}: ${i}번 부위가 몸에서 ${(q.distanceTo(R[i]) * 100).toFixed(1)}cm 떨어짐`); assert.ok(n !== '걷기' || a.c.pet || i > 1 || q.y > R[i].y - 1e-6, `${id} 걷기: 다리가 몸 아래로 빠짐`); }); assert.equal(a.root.userData.love.visible, n === '사진 하트', `${id} ${n}: 하트`); }
  }
}

// [트리]
{ // 중앙 광장 초대형 트리: 별 끝까지 22~25m, 가지 폭 12~14m. 울타리와 소품이 산책로·동 벽·서로와 떨어져 있고, 눈 오는 날 서는 자리는 트리 밖이다
  const { TREE: t, ANGELS, GIFTS, SNOWMAN, PLAZA, SACKS, POP, HELLO, DANCE, RING, WAY, SAY } = await import('../src/data/tree.js'), gapTo = (x, z, a, b) => { const p = b[0] - a[0], q = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * p + (z - a[1]) * q) / (p * p + q * q))); return Math.hypot(x - a[0] - p * k, z - a[1] - q * k); };
  const line = (x, z, p, shut) => Math.min(...p.map((a, i) => (i || shut ? gapTo(x, z, p.at(i - 1), a) : 1e9))), far = ([x, z]) => Math.hypot(x - t.c[0], z - t.c[1]), tip = t.star + t.ray, wide = 2 * t.reach; assert.ok(tip >= 22 && tip <= 25 && wide >= 12 && wide <= 14 && t.reach < t.fence, `트리 크기: 높이 ${tip}m, 폭 ${wide}m`);
  const props = [['울타리', ...t.c, t.fence], ...ANGELS.map(([x, z], i) => [`천사 ${i}`, x, z, 1.1]), ...GIFTS.map(([x, z], i) => [`선물 ${i}`, x, z, 1.4]), ['춤추는 산타들', ...SNOWMAN, DANCE + 0.35], ['산타 상자', ...POP, 0.95], ['마중 산타', ...HELLO[0], 0.25], ['루돌프', HELLO[1][0] + Math.cos(WAY) * 0.55, HELLO[1][1] + Math.sin(WAY) * 0.55, 0.4], ...SACKS.map(([x, z, s], i) => [`선물 꾸러미 ${i}`, x, z, 0.65 * s])];
  for (const [n, x, z, r] of props.slice(1)) assert.ok(far([x, z]) - r > RING + 0.55, `${n}: 썰매가 지나는 길을 막음`); assert.ok(RING - t.fence > 0.85, '썰매가 울타리에 닿음'); assert.ok([SAY.hello, SAY.deer, SAY.ride, SAY.pop].every((a) => a.length > 1), '번갈아 할 인사말이 모자람'); // 썰매 반폭은 0.45m
  for (const [i, [name, x, z, r]] of props.entries()) { for (const [w, p] of S.PATHS) assert.ok(line(x, z, p) - w / 2 > r + 0.5, `${name}: 산책로와 겹침`); for (const [home, p] of polys) assert.ok(line(x, z, p, true) > r + 2, `${name}: ${home}에 너무 가까움`); for (const [n2, x2, z2, r2] of props.slice(i + 1)) assert.ok(Math.hypot(x - x2, z - z2) > r + r2, `${name}과 ${n2}이 겹침`); assert.ok(Math.hypot(x - PLAZA[1], z - PLAZA[2]) > r + 1, `서는 자리가 ${name}에 걸림`); }
  assert.ok(far(PLAZA.slice(1)) > t.fence + 10, '눈 오는 날 서는 자리에서 트리가 한눈에 안 들어옴');
}
// [라운지]
{ // 스카이라운지: 가구가 방 안에 있고 서로·카페·문 앞과 겹치지 않는지, 일어나 설 자리와 메뉴로 들어와 설 자리가 비어 있는지
  const L = await import('../src/data/lounge.js'), box = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];
  const { CAFE: c, INNER: P, EDGES, DOORS, GEAR, SEATS, SCOPE, START, BANDS, POLY } = L, all = GEAR.map((q) => [`${q.k} ${q.x},${q.z}`, L.corners(q)]), way = DOORS.map((d) => { const e = EDGES[d.e], k = e.hz ? 1 : 0, p = e.at + e.n[k] * e.off, q = p + e.n[k] * 1.6, r = [Math.min(p, q), Math.max(p, q)]; return box(e.hz ? [d.a, r[0], d.b, r[1]] : [r[0], d.a, r[1], d.b]); }), cafe = box([c.x, c.z - c.w, c.x + c.d + c.clear, c.z]);
  for (const [n, p] of all) { for (const [x, z] of p) assert.ok(L.inside(x, z, P), `라운지 ${n}: 벽이나 유리에 걸림`); assert.ok(!overlap(p, cafe), `라운지 ${n}: 카페 앞을 막음`); for (const w of way) assert.ok(!overlap(p, w), `라운지 ${n}: 문 앞을 막음`); }
  all.forEach(([n, p], i) => all.slice(i + 1).forEach(([m, q]) => assert.ok(!overlap(p, q), `라운지 ${n}와 ${m}가 겹침`)));
  for (const [n, [x, z]] of [...SEATS.map((q) => [`${q.n} ${q.p}`, q.up]), ['망원경', SCOPE.up], ['들어와 설 자리', START]]) { const b = box([x - 0.24, z - 0.24, x + 0.24, z + 0.24]); assert.ok(b.every(([u, v]) => L.inside(u, v, P)), `라운지 ${n}: 설 자리가 벽에 걸림`); for (const [m, q] of all) assert.ok(!overlap(b, q), `라운지 ${n}: 설 자리에 ${m}`); }
  assert.ok(Math.abs(BANDS.reduce((a, [x0, z0, x1, z1]) => a + (x1 - x0) * (z1 - z0), 0) - Math.abs(area(POLY))) < 1e-6, '라운지 바닥을 나눈 넓이'); assert.ok(SEATS.length >= 10 && L.DOTS.every(([x, z]) => L.inside(x, z, P) && !L.TRAYS.some(([a, b, u, v]) => x > a && x < u && z > b && z < v)), '라운지 천장 등 자리');
  const u = [1, 2].map((l) => S.unitOutline(S.unitInfo('1702', l).type, S.unitInfo('1702', l).place)); for (const [x, z] of POLY) assert.ok(u.some((o) => o.some(([a, b], i) => { const [p, q] = o[(i + 1) % o.length], m = Math.hypot(p - a, q - b), t = Math.max(0, Math.min(1, ((x - a) * (p - a) + (z - b) * (q - b)) / (m * m))); return Math.hypot(a + (p - a) * t - x, b + (q - b) * t - z) < 0.02; })), `라운지 둘레가 1·2호 라인 외곽선과 다름: ${x},${z}`);
}
// [커피]
{
  const K = await import('../src/cafe.js'); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, MUST = { espresso: ['', ''], americano: [',water', ',ice,water'], latte: [',milk', ',ice,milk'] }; // 원두를 갈고 내린 다음에 넣는 것 [따뜻하게, 차갑게]
  for (const kind of Object.keys(K.MENU)) for (const ice of [false, true]) for (let n = 0; n < 12; n++) { // 누르는 빠르기와 순서를 바꿔 가며
    const q = K.order(kind, ice), done = []; let t = 0, hold = false, up; for (; !up; t += 1 / 60) { if (rnd() < 0.08) up = K.press(q) && t; if (rnd() < 0.1) hold = rnd() < 0.4; if (rnd() < 0.05 && q.i) K.pick(q, { kind: 'latte' }); const k = K.tick(q, 1 / 60, hold); if (k) done.push(k); assert.ok(t < 60, `${K.title(kind, ice)}: ${K.now(q)}에서 막힘`); }
    assert.equal(done.join(), `cup,grind,brew${MUST[kind][+ice]}`, '커피 순서'); assert.equal(q.kind, kind, '잔을 놓은 뒤에 메뉴가 바뀜'); for (const [k, v] of Object.entries(K.want(kind, ice))) assert.ok(Math.abs(q.in[k] - v) < 1e-9, `${K.title(kind, ice)} ${k} ${q.in[k]} ≠ ${v}`);
  }
  const has = (kind, ice) => Object.entries(K.want(kind, ice)).filter((e) => e[1]).map((e) => e[0]).join(); assert.deepEqual([has('espresso', true), has('americano', false), has('americano', true), has('latte', false), has('latte', true)], ['bean,shot', 'bean,shot,water', 'bean,shot,ice,water', 'bean,shot,milk', 'bean,shot,ice,milk'], '커피 재료');
  for (const kind of Object.keys(K.MENU)) { const c = K.held(kind); let n = 0; while (K.drink(c)) assert.ok(++n < 9); assert.ok(c.left === 0 && n === c.all, '다 마셨는데 남음'); }
}
// [놀이터]
// 놀이터: 기구끼리(그네는 가장 크게 흔들릴 때의 앞뒤 자리까지) 겹치지 않고 고무 바닥 안에 있다. 때맞춰 구르면 높아지고 상한을 넘지 않으며, 안 구르면 줄어든다. 손은 정말 줄과 손잡이를 잡는다
{
  const P = await import('../src/data/playground.js'), { rx, rz } = S.PLAY, hit = (p, q) => Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.02 && Math.min(p[4], q[4]) - Math.max(p[2], q[2]) > 0.02, spot = [S.SPOTS.play[1] - S.PLAY.c[0], S.SPOTS.play[2] - S.PLAY.c[1]];
  for (const [i, p] of P.AREAS.entries()) {
    for (const x of [p[1], p[3]]) for (const z of [p[2], p[4]]) assert.ok((x / (rx - 1)) ** 2 + (z / (rz - 1.1)) ** 2 < 1, `놀이터 ${p[0]}: 고무 바닥 밖`);
    for (const q of P.AREAS.slice(i + 1)) assert.ok(!hit(p, q) || (p[0] === '데크와 계단' && q[0].startsWith('미끄럼틀')), `놀이터 겹침: ${p[0]} / ${q[0]}`); assert.ok(!hit(p, ['', spot[0] - 0.5, spot[1] - 0.5, spot[0] + 0.5, spot[1] + 0.5]), `놀이터 빠른 이동 자리와 겹침: ${p[0]}`);
  }
  // 그네: dt마다 when(s)이면 구른다. 60초 동안 가장 높이 오른 각도와 마지막 각도
  const sway = (when, s = P.still(), sec = 60) => { let top = 0; for (let t = 0; t < sec; t += 1 / 60) { if (when(s, t)) P.kick(s); P.swing(s, 1 / 60); top = Math.max(top, Math.abs(s.a)); } return [top, P.peak(s), s]; }, sync = (s) => P.peak(s) < 0.1 || Math.abs(P.phase(s) - 0.1) < 0.15;
  const [best, , high] = sway(sync), [mash] = sway((s, t) => Math.round(t * 60) % 9 === 0), begun = P.peak(high), [, rest] = sway(() => false, high), lazy = P.still(); assert.ok(best > 0.9 && best < P.SWING.max + 0.01, `그네 최고 ${best}`); assert.ok(mash < best * 0.65, `그네를 마구 눌러도 ${mash}`); assert.ok(rest < begun * 0.3, `그네가 안 줄어듦 ${begun} → ${rest}`);
  for (let t = 0, was = 0; t < 20; t += 1 / 60) { const q = sync(lazy) ? P.kick(lazy) : 0; P.swing(lazy, 1 / 60); if (q > 0 && t > 3) { assert.ok(P.peak(lazy) > was - 0.02, '때맞춰 굴렀는데 낮아짐'); was = P.peak(lazy); } } P.swing(lazy, 0.05); assert.ok(Number.isFinite(lazy.a) && P.left(lazy) >= 0 && P.left(lazy) < 3);
  // 시소: 땅에 닿을 때 구르면 세지고, 안 구르면 다시 약해진다. 판은 정해 둔 기울기를 넘지 않는다
  const see = (when, s, sec = 40) => { let top = 0; for (let t = 0; t < sec; t += 1 / 60) { if (when(s)) P.stomp(s); P.saw(s, 1 / 60); top = Math.max(top, s.pow); assert.ok(Math.abs(P.tilt(s)) <= P.SAW.tilt + 1e-9 && s.pow >= 0 && s.pow <= 1); } return top; }, s = P.level();
  assert.ok(see((q) => Math.abs(P.land(q)) < 0.05, s) > 0.99 && s.pow > 0.8, '시소가 안 높아짐'); see(() => false, s); assert.equal(s.pow, 0); assert.ok(P.SAW.y - P.SAW.seat * Math.sin(P.SAW.tilt) > 0.25 && P.crest(1) < 1.6);
  // 미끄럼틀: 앉아서 내려갈 만한 기울기이고 5초 안에 끝까지 간다. 높이는 데크에서 끝까지 이어진다
  for (const L of Object.values(P.SLIDES)) { const q = { u: 0.02, v: 0.75 }; let t = 0; while (!P.glide(L, q, 1 / 60) && t < 9) { t += 1 / 60; assert.ok(P.chute(L, q.u)[1] < 0.7 && q.v < 5); } assert.ok(t > 1 && t < 5, `미끄럼틀 ${L.name} ${t}초`); assert.ok(Math.abs(P.chute(L, 0)[0] - P.DECK[L.deck].h) < 0.04 && Math.abs(P.chute(L, 9)[0] - P.LIP) < 1e-9); }
  // 키가 다른 캐릭터 모두 두 손이 그네 줄과 시소 손잡이에 닿고, 팔이 지나치게 늘거나 줄지 않는다
  const { CAST, makeActor } = await import('../src/world/actor.js'), [gx, gy, gz] = P.SAW.grab;
  for (const { id } of CAST) { const a = makeActor(id), h = a.root.position.clone(); for (const [g, lean] of [...[-0.46, -0.2, 0, a.c.pet ? 0.1 : 0.34].map((q) => [[P.SWING.rope, null, 0], q]), [[gx, gy, gz - (P.SAW.near[id] || 0)], 0.12]]) for (const v of [-0.4, 0, 1]) { a.root.position.set(0, 0, 0); a.root.rotation.set(0, 0, 0); a.sit(v, g, lean); a.root.updateMatrixWorld(true); for (const i of [0, 1]) { a.hand(i, h); const k = a.root.children[a.c.pet ? i : i + 4]; assert.ok(Math.hypot(Math.abs(h.x) - g[0], g[1] == null ? 0 : h.y - g[1], h.z - g[2]) < 0.02, `${id} 손이 ${g[1] == null ? '그네 줄' : '시소 손잡이'}에서 떨어짐 ${h.toArray().map((q) => q.toFixed(3))}`); assert.ok(k.scale.y > 0.6 && k.scale.y < 1.75, `${id} 팔 길이 ${k.scale.y.toFixed(2)}배`); } } }
}
// [연습장] 골프연습장과 퍼팅존: 대지 안에 있고 지하주차장·승강기·진입로·옆방과 겹치지 않는다. 들어가는 길과 타석이 벽이나 기둥에 막히지 않는다. 같은 세기는 같은 거리, 세게 치면 더 멀리. 퍼팅은 경사에 휘고, 추천대로 치면 정해 둔 횟수 안에 들어간다
{
  const quad = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]], apart = ([a, b, c, d], [e, f, g, h]) => c <= e + 1e-6 || g <= a + 1e-6 || d <= f + 1e-6 || h <= b + 1e-6, stop = [...C.WALLS, C.POST], free = (q) => quad(q).every(([u, v]) => C.inside(u, v)) && stop.every((w) => apart(q, w)), R = S.RAMP, ramp = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = (a > 0 ? R.len : 0) + a, v = b * (R.w / 2 + 0.4); return [R.x + u * Math.cos(R.r) - v * Math.sin(R.r), R.z + u * Math.sin(R.r) + v * Math.cos(R.r)]; });
  for (const [name, r] of [['골프연습장', C.RANGE], ['퍼팅존', C.GREEN]]) {
    const p = quad([r[0] - 0.2, r[1] - 0.2, r[2] + 0.2, r[3] + 0.2]).map((q) => C.toWorld(...q)); assert.ok(p.every((q) => inside(q, S.BOUNDARY)), `${name} 대지 밖`); assert.ok(!overlap(p, ramp), `${name} ↔ 주차장 진입로 겹침`); for (const o of [C.FIT, C.HALL, C.LOBBY, C.BOX, C.RANGE, C.GREEN]) assert.ok(o === r || apart(r, o), `${name} ↔ 옆방 겹침`);
    for (const [a, b, c, d] of RECTS[-1]) assert.ok(!overlap(p, quad([a, b, c, d])), `${name} ↔ 지하주차장 겹침`); for (const d of S.DONG_IDS) for (const c of S.DONGS[d].cores) assert.ok(!coreRects(d, c).body.some((q) => overlap(p, q)), `${name} ↔ ${d}동 승강기·계단 겹침`);
  }
  const door = (C.INTO[0] + C.INTO[1]) / 2, way = [[7.1, -15], [7.1, door], [7.1, -26], [7.1, door], [4, door], [-7, -22.7]]; way.slice(1).forEach(([c, d], i) => { const [a, b] = way[i]; for (let t = 0; t <= 1; t += 0.02) { const u = a + (c - a) * t, v = b + (d - b) * t; assert.ok(free([u - 0.3, v - 0.3, u + 0.3, v + 0.3]), `들어가는 길이 막힘 (${u.toFixed(1)}, ${v.toFixed(1)})`); } });
  const { v, out, back, w, h, y } = C.ROW; C.BAYS.forEach((u, i) => { for (const [n, q] of [['치는 자리', [u - 1.3, v - 0.35, u + 0.35, v + 0.35]], ['물러서는 자리', [u - 0.35, out - 0.35, u + 0.35, out + 0.35]], ['화면', [u - w / 2, back, u + w / 2, back + 0.1]]]) assert.ok(free(q), `${i + 1}번 타석 ${n}`); assert.ok(!i || u - C.BAYS[i - 1] > w + 0.2, '화면끼리 겹침'); assert.ok(free([u - 0.1, back, u + 0.1, v]), `${i + 1}번 타석 앞이 막힘`); }); assert.ok(y + h < C.BOXH && C.TAKEN.length < C.BAYS.length);
  const F = G.field(G.YARD), drive = (k, m) => { const b = G.run(G.hit(G.ball(F), k, m, 0, 0, 'tee'), F); return Math.hypot(b.x, b.d); }; G.BAG.slice(0, G.PUTT).forEach(([n, far], k) => { let was = 0; for (let p = 0.2; p < 1.01; p += 0.1) { const m = drive(k, far * p); assert.equal(m, drive(k, far * p), `${n} 같은 세기인데 거리가 다름`); assert.ok(m > was && Math.abs(m - far * p) < 1, `${n} ${(far * p).toFixed(0)}m가 아니라 ${m.toFixed(1)}m`); was = m; } });
  assert.deepEqual([G.TURNS.length, new Set(G.TURNS).size], [10, G.FAR.length]); G.FAR.forEach((far, i) => { assert.ok(Math.abs(Math.hypot(...G.MARKS[i]) - far) < 0.01, `${far}m 표적 자리`); let was = 10; for (let m = 0; m < far * 0.3; m += far / 200) { const n = G.points(far, m); assert.ok(n <= was, '멀수록 점수가 오름'); was = n; } assert.deepEqual([G.points(far, 0), was], [10, 0]); F.pin = G.MARKS[i]; const b = G.ball(F), q = G.plan(F, b); G.run(G.hit(b, q.k, far, G.face(b, F.pin), 0, 'tee'), F); assert.ok(b.end === 'in' || G.points(far, G.left(F, b)) === 10, `${far}m 표적을 맞게 쳤는데 10점이 아님`); });
  const L = G.lawn(), [x0, v0, x1, v1] = C.GREEN; for (const [i, { from, pin }] of G.CUPS.entries()) {
    L.pin = pin; assert.ok(G.edge(...pin) < -0.3 && G.edge(...from) < -0.1, `${i + 1}번 컵이나 공이 그린 밖`); const s = G.ball(L, ...from); G.run(G.hit(s, G.PUTT, G.left(L, s) + 0.35, G.face(s, pin)), L); assert.notEqual(s.end, 'in', `${i + 1}번 컵은 똑바로 쳐도 들어감`);
    for (const at of [from, [x0 + 0.6, -v0 - 0.6], [x1 - 0.6, -v1 + 0.6], [x1 - 0.6, -v0 - 0.6]]) { let b = G.ball(L, ...at), n = 0; while (b.end !== 'in' && n++ < G.TRIES) { b = G.ball(L, b.x, b.d); const q = G.read(L, b); G.run(G.hit(b, G.PUTT, q.dist, q.dir), L); } assert.ok(b.end === 'in' && n <= (at === from ? 2 : G.TRIES), `${i + 1}번 컵 추천대로 ${n}번`); }
    for (let a = 0; a < 6.28; a += 0.31) { const b = G.run(G.hit(G.ball(L, ...from), G.PUTT, 12, a), L); assert.ok(b.end && C.within(C.GREEN, b.x, -b.d), `${i + 1}번 컵에서 세게 친 공이 방 밖으로`); }
  }
}
// 14) 트리 옆 캐럴: 멜로디와 반주의 길이가 맞고, 음이 오르골 음역 안에 있다
{
  const { SONGS, score, hz } = await import('../src/carol.js'), sum = (s) => s.split(' ').reduce((a, q) => a + +q.split(':')[1], 0); assert.equal(hz('A4'), 440);
  SONGS.forEach((s, i) => { assert.equal(sum(s.tune), sum(s.chords), `${s.name} 멜로디와 반주 길이`); assert.ok(score(i).notes.every(([t, f]) => t >= 0 && f > 100 && f < 1500), `${s.name} 음역`); });
}
// 15) 같이 걷기: 앱과 서버가 같은 목록을 쓰고, 로비·세대나 2층 위의 자리는 서버도 받지 않는다. 글자와 엉뚱한 숫자도 버린다
{
  const { CAST } = await import('../src/world/actor.js'), M = await import('../src/data/meet.js'), { MAX, clean, pick } = await import('../server/rules.js'), ok = [0, 0, 1, 0, 2, 1.5, 0, 0, 0, 0, 0], put = (i, v) => JSON.stringify(ok.with(i, v));
  assert.equal(M.CHARS, CAST.length, '캐릭터 가짓수'); assert.ok(!M.AREAS.some((a) => ['hall', 'car', 'unit'].includes(a)), '남에게 보이면 안 되는 구역'); assert.deepEqual(Object.values(M.ACT), M.ACTS.slice(1).map((_, i) => i + 1), '하는 일 번호'); assert.equal(new Set(Array.from({ length: M.NAMES }, (_, n) => M.nameOf(n))).size, M.NAMES, '이름이 겹침');
  for (const k of ['gate', 'plaza', 'play']) assert.ok(M.fits(0, S.SPOTS[k][1], 0, S.SPOTS[k][2]), `${k}에서 안 보임`);
  for (const d of S.DONG_IDS) for (let f = 2; f <= facts.dongs[d].top; f++) M.AREAS.forEach((a, i) => assert.ok(!M.fits(i, 0, S.floorY(d, f), 0) || (a === 'sky' && d === '1702' && f === 29), `${d}동 ${f}층 높이를 받아 줌`));
  assert.deepEqual([clean(JSON.stringify(ok)), clean('[]')], [ok, []]); for (const bad of ['{}', 'hi', '[1]', ' '.repeat(90), JSON.stringify([...ok, 1]), put(0, 6), put(1, 4), put(2, 999), put(2, '1703동'), put(3, 3.25), put(5, 8), put(6, M.ACTS.length), put(7, M.SAYS.length), put(8, 2), put(9, 7), put(10, 3), put(4, null)]) assert.equal(clean(bad), null, `받으면 안 되는 글을 받음: ${bad}`);
  assert.ok(MAX <= M.NAMES, '다 들어오면 이름이 모자람'); assert.equal(pick(new Set(), 7), 7); assert.notEqual(pick(new Set([7]), 7), 7);
}
// 16) 채팅: 보통 말은 보내고 동·호수, 연락처, 욕설은 막는다. 서버는 앱을 거치지 않은 글도 다시 거르고, 가까운 사람에게만 전한다
{
  const { HEAR, LONG, hears, pace, tidy } = await import('../src/data/chat.js'), { word } = await import('../server/rules.js'), at = (a, x, y = 0) => [0, a, x, y, 0, 0, 0, 0, 0];
  for (const t of ['안녕하세요 ㅎㅎ', '29층 라운지에서 만나요', '7시 30분에 트리 앞이요', '2029년 입주 기대돼요', '18홀 다 치셨어요?', '다시 발표해 주세요', '새끼 고양이 귀여워요', '질병 신고는 어디서 하나요', '커피 2잔이요', '메리 크리스마스 🎄❤️', 'Merry Christmas!']) assert.equal(tidy(t).text, t, `보통 말을 막음: ${t}`);
  for (const t of ['1703동이에요', '9동 3호', '제 번호는 010 1234 5678', '①⑦⓪③', '공일공일이삼사오육칠팔', 'www.naver.com', '카톡 아이디 알려 주세요', '씨발', '씨 발', '시1발', 'ㅅㅂ', 'fuck', '\u1109\u1175\u1107\u1161\u11af', '가'.repeat(LONG + 1), 'привет']) assert.ok(tidy(t).why, `막아야 할 글을 보냄: ${t}`);
  assert.deepEqual([tidy('  \u200b ').why, tidy('줄\n바꿈').text, word('["안녕"]')], ['', '줄 바꿈', '안녕']); for (const bad of ['["1703동"]', '["씨발"]', '["안녕","또"]', '[["안녕"]]', '["안녕"', '[1]', `["${'a'.repeat(300)}"]`]) assert.equal(word(bad), '', `서버가 받으면 안 되는 글: ${bad}`);
  assert.deepEqual([hears(at(0, 0), at(0, HEAR - 1)), hears(at(0, 0), at(0, HEAR + 1)), hears(at(0, 0), at(2, 0)), hears(at(1, 0, -4), at(1, 0, -7.8)), hears(at(0, 0), []), hears([], at(0, 0))], [true, false, false, false, false, false]);
  const b = {}; assert.deepEqual([0, 1, 2, 3, 4, 2600].map((t) => pace(b, t)), [true, true, true, true, false, true]);
}
// 17) 광장 OX 퀴즈: 단지 문제의 답이 자료와 맞고, 시간표가 빈틈없이 이어지고, 칸이 단지 안의 갈 수 있는 자리다
{
  const { QUIZ, START, LEAD, INTRO, ASK, LOCK, SHOW, TURN, END, COURT, near, phase, side } = await import('../src/data/ox.js'), ans = (t) => { const q = QUIZ.filter((o) => o.q.includes(t)); assert.equal(q.length, 1, `문제 없음: ${t}`); return q[0].a === 'O'; }, tops = Object.values(facts.dongs).map((d) => d.top);
  assert.equal(ans('모두 4개 동'), S.DONG_IDS.length === 4); assert.equal(ans('가장 높은 층은 30층'), Math.max(...tops) === 30); assert.ok(QUIZ.some((q) => q.why.includes(`${Math.max(...tops)}층`))); assert.equal(ans('59B 타입이 59C'), facts.totals.B > facts.totals.C); assert.ok(QUIZ.some((q) => q.why.includes(`59B는 ${facts.totals.B}세대, 59C는 ${facts.totals.C}세대`))); assert.equal(ans('29층 스카이라운지는 1702동'), facts.dongs['1702'].top === 29);
  assert.ok(QUIZ.every((q) => /^[OX]$/.test(q.a) && q.q.length <= 30 && q.why.length <= 30) && Math.abs(QUIZ.filter((q) => q.a === 'O').length * 2 - QUIZ.length) <= 2, '문제 길이나 답이 치우침');
  const p = (s) => phase(START + s * 1000), L = INTRO + QUIZ.length * TURN, seq = []; for (let t = -LEAD; t < L + END - 0.05; t += 0.1) { const f = p(t + 1e-4), k = f.ph + f.k; assert.ok(f.left >= 0); if (seq.at(-1) !== k) seq.push(k); }
  assert.equal(TURN, ASK + LOCK + SHOW); assert.deepEqual(seq, ['wait-1', 'intro-1', ...QUIZ.flatMap((_, k) => [`ask${k}`, `lock${k}`, `show${k}`]), `end${QUIZ.length}`]); assert.deepEqual([p(-LEAD - 1), p(L + END + 1)], [null, null]);
  assert.deepEqual([side(COURT.x - 4, COURT.z), side(COURT.x + 4, COURT.z), side(COURT.x, COURT.z + 9), side(0, 0)], ['O', 'X', null, null]); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = COURT.x + i * COURT.w, z = COURT.z + j * COURT.d; assert.ok(side(x, z) && near(x, z) && inside([x, z], S.BOUNDARY), 'OX 칸이 단지 밖'); }
}
// 18) 새해 카운트다운: 알리기, 큰 숫자, 불꽃놀이가 이어지고 끝나면 사라진다. 휴대폰에서도 숫자와 하트 불꽃은 빠지지 않고, 단체 사진에 불꽃이 담긴다
{
  const { HI, LAST, LEAD, SHELLS, SHOW, ZERO, seats, shapes, when } = await import('../src/data/newyear.js'), p = (s) => when(ZERO + s * 1000)?.ph ?? null; assert.deepEqual([-LEAD - 1, -LEAD, -LAST - 1, -LAST + 1, -0.1, 0, SHOW - 1, SHOW].map(p), [null, 'wait', 'wait', 'last', 'last', 'show', 'show', null]); assert.equal(new Date(ZERO).toISOString().slice(5), '12-31T15:00:00.000Z', '한국 시각 새해 0시가 아님');
  for (const [m, most] of [[28, 0], [16, 20]]) { const q = seats(m); assert.ok(SHELLS.length - q.length <= most, `불꽃 칸 ${m}개에서 ${SHELLS.length - q.length}발이 빠짐`); assert.equal(q.filter((s) => s.k > 2 && s.k < 8).length, SHELLS.filter((s) => s.k > 2 && s.k < 8).length, '숫자나 하트 불꽃이 빠짐'); }
  for (const [m, wide, most] of [[16, 24, 25], [28, 45, 14]]) for (const g of [125, 175, 215]) { let end = 0; for (const s of [...seats(m), { t: SHOW - 5, p: [Math.sin((g * Math.PI) / 180) * 200, 0, -Math.cos((g * Math.PI) / 180) * 200], life: 0 }]) if (s.k !== 7 && Math.hypot(s.p[0], s.p[2]) > 120 && Math.abs(((Math.atan2(s.p[0], -s.p[2]) * 180) / Math.PI - g + 540) % 360 - 180) < wide) { assert.ok(s.t - end < most, `${g}도로 난 창에서 ${end.toFixed(0)}초부터 ${(s.t - end).toFixed(0)}초 동안 불꽃이 안 보임(칸 ${m}개)`); end = Math.max(end, s.t + s.life * 0.7); } }
  assert.ok(HI < SHOW && SHELLS.every((s) => s.t >= 0 && s.t + s.life <= SHOW) && shapes(40).every((q) => q.length === 40 && q.flat().every(Number.isFinite)), '불꽃이 끝난 뒤에도 남음');
}
// 19) 눈싸움: 겨냥한 자리에 닿고, 서버가 받는 빠르기를 넘지 않는다. 남에게 안 보이는 곳이나 손이 안 닿는 데서 던진 눈은 버린다
{
  const { FAR, FAST, HEAR, LIFE, fly, lob, near, seen, snow } = await import('../src/data/snowball.js'), me = [0, 0, 5, 0, 5, 0, 0, 0, 0];
  for (let r = 0.6; r <= FAR; r += 0.7) for (const y of [0.3, 1.4, 3]) { const a = [5, 1.4, 5], b = [5 + r, y, 5], v = lob(a, b), T = r / v[0]; assert.ok(Math.hypot(...v) <= FAST && T < LIFE, `${r.toFixed(1)}m: 빠르기 ${Math.hypot(...v).toFixed(1)}`); fly([...a, ...v], T).forEach((q, i) => assert.ok(Math.abs(q - b[i]) < 1e-6, '겨냥한 자리에 안 닿음')); }
  assert.deepEqual([snow('[1,2,3,4,5,6]'), snow('[3]'), snow('[1.234,2,3,4,5,6]')?.[0]], [[1, 2, 3, 4, 5, 6], [3], 1.23]); for (const bad of ['[]', '[-1]', '[1.5]', '[1,2,3]', '["a"]', `[0,0,0,${FAST + 1},0,0]`, '{"0":1}', '[1,2,3,4,5,null]', `[${'1,'.repeat(60)}1]`]) assert.equal(snow(bad), null, `받으면 안 되는 눈: ${bad}`);
  assert.deepEqual([near(me, [5.5, 1.3, 5]), near(me, [12, 1.3, 5]), near(me, [5, 9, 5]), near([], [5, 1, 5]), near(me.with(1, 2), [5, 1.3, 5])], [true, false, false, false, false]); assert.deepEqual([seen(me, me), seen(me, me.with(2, 5 + HEAR)), seen(me, []), seen(me, me.with(1, 1))], [true, false, false, false]);
}
// 20) 단체 사진: 서는 자리가 서로·소품·썰매 길과 겹치지 않고, 몇 명이 어디에 서든 머리끝부터 발끝까지 네모 안에 담긴다. 트리까지 담을 때는 별 끝도 보인다
{
  const { CAST } = await import('../src/world/actor.js'), { CARD, RATIO, SPOTS, VIEW, frame, seat, which, wish } = await import('../src/data/photo.js'), { ANGELS, HELLO, RING, SACKS, TREE, at } = await import('../src/data/tree.js'), place = SPOTS.map((q) => at(...q)), tall = CAST.map((c) => c.h * (c.pet ? 1.7 : 1)), gapOf = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
  assert.ok(Math.abs(RATIO - VIEW[0] / VIEW[1]) < 1e-9 && VIEW[0] < CARD[0] && VIEW[1] < CARD[1] - 100); place.forEach((p, i) => { assert.equal(which(...p), i); assert.ok(inside(p, S.BOUNDARY) && gapOf(p, TREE.c) > RING + 1, `${i}번 자리`); for (const q of place.slice(i + 1)) assert.ok(gapOf(p, q) > 0.95, '사진 자리끼리 겹침'); for (const [x, z, r] of [...SACKS.map(([x, z, k]) => [x, z, 0.75 * k]), ...ANGELS.map(([x, z]) => [x, z, 1.1]), ...HELLO.map(([x, z]) => [x, z, 0.6])]) assert.ok(gapOf(p, [x, z]) > r + 0.4, `${i}번 자리가 소품과 겹침`); });
  for (const small of [false, true]) { const busy = new Set(); for (let i; (i = seat(busy, small)) !== undefined; ) busy.add(i); assert.equal(busy.size, SPOTS.length, '빈자리를 다 못 채움'); }
  let n = 5; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, look = (T, r, s, y) => { const f = T.r - r, c = Math.cos(T.pitch), q = Math.sin(T.pitch), d = f * c + (y - T.y) * q, h = Math.tan(T.fov / 2); return [(s - T.s) / d / h / RATIO, ((y - T.y) * c - f * q) / d / h]; };
  for (let t = 0; t < 400; t++) { const busy = new Set(), men = []; for (let i = 0; i < (t < 60 ? 1 : 1 + rnd() * SPOTS.length); i++) { const h = tall[Math.floor(rnd() * tall.length)], k = t % 3 ? seat(busy, h < 1.3) : Math.floor(rnd() * SPOTS.length); busy.add(k); men.push([...SPOTS[k], h]); }
    for (const [far, up] of [[true], [true, 0.62], [true, 1.35], [false]]) { const T = frame(men, far, up); assert.ok(T.fov < 1.75, `시야각 ${T.fov}`); for (const [r, s, h] of men) for (const e of [-0.3, 0.3]) for (const y of [0, h]) assert.ok(look(T, r, s + e, y).every((v) => Math.abs(v) < 1), `사진 밖으로 잘림: ${men.length}명, ${far ? '멀리' : '가까이'}`); if (far && !up) assert.ok(look(T, 0, 0, TREE.star + TREE.ray)[1] < 1, '별 끝이 잘림'); } }
  assert.deepEqual([[2026, 11, 14], [2026, 11, 25], [2026, 11, 26], [2027, 0, 1], [2027, 5, 1]].map((d) => wish(new Date(...d))), ['이웃과 함께 찰칵!', '메리 크리스마스!', '2027 새해 복 많이 받으세요!', '2027 새해 복 많이 받으세요!', '이웃과 함께 찰칵!']);
}
// 21) 옵션 보내기: 어느 타입에서 무엇을 골라 보내도 받는 쪽에서 같은 옵션과 합계가 되고, 링크에는 타입과 옵션 말고 아무것도 없다. 이상한 링크는 버리거나 기본으로 읽는다
{
  const all = OPTIONS.flatMap((o) => (o.list ? o.list.map((q) => q[0]) : [true, false]).map((v) => ({ ...BASE, [o.id]: v }))); let n = 3; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 200; i++) all.push(Object.fromEntries(OPTIONS.map((o) => { const l = o.list ? o.list.map((q) => q[0]) : [true, false]; return [o.id, l[Math.floor(rnd() * l.length)]]; })));
  for (const t of TYPES) for (const opt of all) { const s = pack(opt, t), q = unpack(s), f = fitOpt(opt, t); assert.equal(q.type, t); for (const o of OPTIONS) assert.equal(q.opt[o.id], o.cat === 'show' ? undefined : f[o.id], `${o.name}이 링크에서 달라짐`); assert.equal(total(bill(q.opt, t)), total(bill(f, t)), '합계가 달라짐'); assert.ok([...new URLSearchParams(s).keys()].every((k) => k === 't' || OPTIONS.some((o) => o.id === k && o.cat !== 'show')) && /^[\w=&-]+$/.test(s), `링크에 다른 것이 들어감: ${s}`); assert.deepEqual(tidy(JSON.parse(JSON.stringify(opt))), opt, '저장했다 읽으면 달라짐'); }
  for (const bad of ['', 't=D', 'floor=stone', 'zzz', '%%%']) assert.equal(unpack(bad), null); assert.equal(pack(unpack('t=C&floor=x&bar=true&fridge=f1&__proto__=1').opt, 'C'), 't=C'); for (const bad of [null, 5, 'a', [], { floor: 'x', bic: 'x' }]) assert.deepEqual(tidy(bad), BASE);
}
// 22) 카톡에서 넘기기: 카톡 안에서만 넘긴다. 기록은 옮기되 이미 있는 것은 덮지 않고, 누가 고쳐 보낸 주소에서는 아는 이름과 숫자만 받는다
{
  const { again, inKakao, load, outside, unload } = await import('../src/data/kakao.js'), A = 'Mozilla/5.0 (Linux; Android 14; wv) Chrome/131.0.0.0 Mobile Safari/537.36;KAKAOTALK 2411040', I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148 KAKAOTALK 11.4.0', url = 'https://a.b/c/#t=B&floor=stone';
  assert.deepEqual([A, I, 'Mozilla/5.0 (iPhone) Version/18.1 Safari/604.1', 'facebookexternalhit/1.1; kakaotalk-scrap/1.0'].map(inKakao), [true, true, false, false]); assert.deepEqual([new URL(outside(url)).searchParams.get('url'), again(I, url), again(A, url)], [url, outside(url), 'intent://a.b/c/#t=B&floor=stone#Intent;scheme=https;package=com.android.chrome;end']);
  const a = { opt: '{"t":"B","bar":true}', gym: '{"run":31}', golf: '{}' }, move = (hash, to) => [unload(hash, (k) => to[k], (k, v) => { to[k] = v; }), to], sent = (q) => move(`keep=${encodeURIComponent(btoa(JSON.stringify(q)))}`, {});
  assert.deepEqual(move(load('t=C', (k) => a[k]), { gym: '{"run":5}' }), ['t=C', { gym: '{"run":5}', opt: a.opt }]); assert.deepEqual([load('t=C', () => null), load('', () => null), move('t=C', {})[0], move('t=C&keep=', {})[0]], ['t=C&keep=', 'keep=', 't=C', 't=C']);
  assert.deepEqual(sent({ gym: [1], opt: { t: '<img>', bar: { x: 1 }, wall: true }, zz: { a: 1 } }), ['', { opt: '{"wall":true}' }]); for (const bad of ['keep=', 'keep=!!', 'keep=bnVsbA==', `keep=${'A'.repeat(5000)}`]) assert.deepEqual(move(bad, {}), ['', {}]);
}
// 23) 설날 광장: 대보름까지만 서고, 양과 소품이 서로 겹치지 않고, 사진 자리와 들어오는 길을 막지 않는다. 가락은 여덟 장단이 딱 맞는다
{
  const { DANCE, FLYERS, GATE, HALF, HOSTS, POLES, PURSES, SEESAW, UNTIL, YARD, yard } = await import('../src/data/seol.js'), { SPOTS, wish } = await import('../src/data/photo.js'), { at } = await import('../src/data/tree.js'), { garak } = await import('../src/carol.js'), gap = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
  assert.equal(new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Seoul' }).format(UNTIL - 1), '1/15'); assert.deepEqual([[2027, 1, 21], [2027, 1, 22]].map((d) => wish(new Date(...d))), ['2027 새해 복 많이 받으세요!', '이웃과 함께 찰칵!']);
  const all = [[0, 0, DANCE + 0.45], [...SEESAW, HALF + 0.35], ...POLES.map((q) => [...q, 0.13]), ...[-1, 1].map((s) => [s * GATE.w, GATE.z, 0.3]), ...HOSTS.map((q) => [...q, 0.3]), ...PURSES.map(([x, z]) => [x, z, 0.7]), ...FLYERS.map((q) => [...q, 0.3])];
  all.forEach(([x, z, r], i) => { for (const [u, v, w] of all.slice(i + 1)) assert.ok(gap([x, z], [u, v]) > r + w + 0.7, `설날 소품 사이가 좁음: ${x},${z} / ${u},${v}`); const p = yard(x, z); assert.ok(inside(p, S.BOUNDARY)); for (const q of SPOTS) assert.ok(gap(p, at(...q)) > r + 0.4, `사진 자리와 겹침: ${x},${z}`); assert.ok(Math.abs(x) - r > 1.2 || z < DANCE + 1, `들어오는 길을 막음: ${x},${z}`); });
  { const d = gap(yard(0, GATE.z), YARD.slice(1, 3)); assert.ok(d > 5 && d < 9, `도착하는 자리가 대문에서 ${d.toFixed(1)}m`); } const g = garak(), last = Math.max(...g.notes.map((n) => n[0])); assert.ok(Math.abs(g.len / 144 - 0.178) < 1e-9 && last < g.len && g.notes.every(([t, f]) => t >= 0 && (f < 3 || (f > 190 && f < 1000)))); assert.equal(Math.round(Math.max(...g.notes.filter((n) => n[1] > 2).map((n) => n[0])) / 0.178) + 12, 120, '가락과 장단 길이');
}
// 24) 방문자 수와 오류: 아는 이름과 우리 파일의 오류 자리만 세고, 글·숫자·동·호수처럼 다른 것은 하나도 남기지 않는다. 보여 주는 화면도 이상한 이름에 깨지지 않는다
{
  const { bug, chip, kst, marks, os } = await import('../src/data/tally.js'), { page } = await import('../server/stats.js'), at = (stack, name = 'TypeError') => bug({ name, stack, message: '○○동 ○○호' }, 'ios');
  assert.deepEqual(marks('open day new ios open 12 ○○호 e:ios:TypeError@main-aB_1.js:1:23 e:ios:x@y.js:1 slow:Mali-G68 slow:이름 drop;table'), ['open', 'day', 'new', 'ios', 'e:ios:TypeError@main-aB_1.js:1:23', 'slow:Mali-G68']); for (const bad of [null, '', 5, 'x'.repeat(600)]) assert.deepEqual(marks(bad), []);
  assert.deepEqual([at('TypeError: ○○동\n at a (https://a.b/assets/main-aB1.js:2:345)'), at('f@https://a.b/c/assets/three-x_9.js:1:9\ng@x'), at('E\n at chrome-extension://q/a.js:1:2'), at(undefined), bug(null, 'pc'), at('a/assets/m.js:1:2', '이상한 이름')], ['e:ios:TypeError@main-aB1.js:2:345', 'e:ios:TypeError@three-x_9.js:1:9', '', '', '', 'e:ios:Error@m.js:1:2']);
  assert.deepEqual(['ANGLE (Qualcomm, Adreno (TM) 640, OpenGL ES 3.2)', 'ANGLE (ARM, Mali-G68 MC4, OpenGL ES 3.2)', 'ANGLE (Samsung Electronics Co., Ltd., Samsung Xclipse 940, OpenGL)', 'Apple GPU', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11)', '', null].map(chip), ['Adreno-640', 'Mali-G68', 'Xclipse-940', 'Apple', 'NVIDIA', 'etc', 'etc']); assert.ok(['Adreno-640', 'Xclipse-940', 'etc'].every((c) => marks(`fail:${c}`).length)); assert.deepEqual(marks('fail:off-pc fail:many-ios fail:load fail:○○호'), ['fail:off-pc', 'fail:many-ios', 'fail:load']); { const h = page({ rows: [{ day: '2027-01-01', name: 'fail:off-pc', n: 2 }, { day: '2027-01-01', name: 'fail:load', n: 1 }], all: 1, since: '2027-01-01' }, Date.UTC(2026, 11, 31, 16)); assert.ok(h.includes('PC 그래픽 가속 꺼짐 2번') && h.includes('앱을 내려받지 못함 1번'), '3D를 못 띄운 까닭'); }
  assert.deepEqual([os('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1)', 5), os('Mozilla/5.0 (Macintosh)', 5), os('Mozilla/5.0 (Macintosh)', 0), os('Mozilla/5.0 (Linux; Android 10; K)', 5), kst(Date.UTC(2026, 11, 31, 15))], ['ios', 'ios', 'pc', 'and', '2027-01-01']);
  const now = Date.UTC(2026, 11, 31, 16), html = page({ rows: [{ day: '2027-01-01', name: 'day', n: 1234 }, { day: '2026-12-31', name: 'e:ios:TypeError@main-a.js:1:2', n: 3 }, { day: '2026-12-31', name: 'e::<script>', n: 1 }, { day: '2026-12-30', name: 'slow:Mali-G68', n: 2 }], all: 9, since: '2026-12-30' }, now); assert.equal(html.match(/<tr>/g).length, 4); for (const t of ['1월 1일 (금)', '12월 30일 (수)부터', '1,234', '아이폰·아이패드 TypeError', 'Mali-G68 2번', '마지막 12월 31일 (목)']) assert.ok(html.includes(t), `방문 기록 화면에 없음: ${t}`); assert.ok(!html.includes('<script') && !/undefined|NaN/.test(html + page({ rows: [], all: 0, since: null }, now)));
}
// 25) 내 가구: 세 타입 모두 어울리는 방마다 벽·붙박이·문과 겹치지 않는 자리를 찾고, 한 집을 채워도 서로 겹치지 않는다. 못 놓는 까닭이 맞고, 저장한 것이 이상하면 버린다
{
  const { Geo } = await import('../src/world/kit.js'), { fixtures } = await import('../src/world/furniture.js'), M = await import('../src/data/mine.js'), { metre } = await import('../src/data/units.js'), inr = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3], tight = /^(tight)?$/;
  const home = (T, over) => { // 세대를 짓는 world/unit.js처럼 벽·창·붙박이를 모은다
    const opt = { ...BASE, furn: false, ...over }, t = planOf(T, opt), S = [...t.walls, ...t.shafts, ...(opt.wall ? [t.variable] : [])], rooms = [...t.rooms, ...(opt.wall ? [] : [['침실1', 'bed', ...t.variable]])].map((r) => ({ n: r[0], z: r[1], r: r.slice(2) })), blocks = [], hit = (r, y0, y1, o) => blocks.push(...M.solids(metre(t, r), y0, y1, o?.bay && M.bayOf(t)));
    const solid = (x, y) => S.some((r) => inr(r, x, y)), holes = [...t.win, ...t.doors.map((d) => d.r), ...t.openings, t.front.r]; for (const r of [...S, ...t.win]) hit(r, -0.1, 2.7); fixtures({ t, g: new Geo(), lid: new Geo(), opt, solid, room: (x, y) => (solid(x, y) || holes.some((h) => inr(h, x, y)) ? null : rooms.find((r) => inr(r.r, x, y)) || null), hit }); return M.envOf(t, opt, rooms, blocks);
  };
  for (const T of 'ABC') for (const over of [{}, { dress: true }, { wall: false }, { fridge: 'f1' }]) {
    const env = home(T, over), all = []; assert.ok(env.blocks.length > 20 && (over.fridge ? !env.bay : env.bay[3] - env.bay[1] > 1.3), `${T} 붙박이`);
    for (const [k, [name, , , , where]] of Object.entries(M.KINDS)) for (const room of where.split(' ')) { const q = M.put(k, room, env); if (over.fridge && /fridge|kimchi/.test(k)) continue; assert.ok(!q.lost && tight.test(M.state(q, env)) && env.zone(q.x, q.z) === room.replace('주방', '거실'), `59${T} ${room}에 ${name}: ${q.lost ? '자리 없음' : M.state(q, env)}`); }
    for (const [k, room] of [['sofa', '거실'], ['tv', '거실'], ['table', '거실'], ['fridge', '주방'], ['dining', '주방'], ['bed', '안방'], ['closet', '안방'], ['crib', '침실1'], ['bed', '침실2'], ['desk', '침실2'], ['tower', '다용도실']]) { const { lost, ...q } = M.put(k, room, env, all); if (!lost) all.push(q); else assert.ok(over.fridge, `59${T} 한 집 채우기: ${room} ${k}`); } for (const q of all) assert.ok(tight.test(M.state(q, env, all)), `59${T} 채운 집의 ${q.k}: ${M.state(q, env, all)}`);
    const q = M.put('sofa', '거실', env), g = M.gaps(q, env), why = (o, rest) => M.state({ ...q, ...o }, env, rest); assert.ok(Math.min(...g.map((v) => v[0])) < 0.02, '소파는 벽에 붙는다'); { const f = M.foot(q), hit = (x, z) => [...env.blocks, f].some((o) => Math.hypot(x - Math.min(o[2], Math.max(o[0], x)), z - Math.min(o[3], Math.max(o[1], z))) < 0.25), v = M.vacant(env.rooms, '거실', q.x, q.z, 0.25, hit); assert.ok(hit(q.x, q.z) && v && !hit(v[0], v[1]) && env.zone(v[0], v[1]) === '거실' && v[2] < 1.6, '소파가 놓인 자리에 서 있으면 거실 안에서 비켜선다'); } assert.deepEqual([why({ h: 235 }), why({ w: 400, d: 400 }), why({}, [q]), why({ x: 19 })], ['tall', 'wall', 'item', 'wall']); const [a, b, c, d] = env.gates[0]; assert.equal(M.state({ ...q, w: 20, d: 20, h: 40, x: (a + c) / 2, z: (b + d) / 2 }, env), 'door'); const N = env.rooms.filter((o) => o.n === '안방').map((o) => o.r); if (!over.dress) { const [u, v] = N, e = [Math.max(u[0], v[0]), Math.max(u[1], v[1]), Math.min(u[2], v[2]), Math.min(u[3], v[3])]; assert.ok(Array.from({ length: 9 }, (_, j) => M.state({ ...q, w: 120, d: 40, h: 40, r: e[2] - e[0] < 0.1 ? 1 : 0, x: e[0] + ((e[2] - e[0]) * j) / 8, z: e[1] + ((e[3] - e[1]) * j) / 8 }, env)).every((s) => /wall|door/.test(s)), `59${T} 안방 길목`); }
    const [i, s] = [[0, 'x', 1], [1, 'z', 1], [2, 'x', -1], [3, 'z', -1]].filter(([j]) => g[j][0] < 0.02).map(([, k, m]) => [k, m])[0], far = { ...q, [i]: q[i] + s * 0.05 }; M.snap(far, env); assert.ok(Math.abs(far[i] - q[i]) < 1e-9, '벽에 다시 붙는다'); const into = { ...q, [i]: q[i] - s * 0.4 }; assert.ok(M.settle(into, env) && tight.test(M.state(into, env)), '벽에서 비킨다');
  }
  assert.ok(Math.abs(M.foot({ w: 200, d: 100, x: 1, z: 2, r: 1 })[2] - 1.5) < 1e-9); assert.deepEqual([M.size('0'), M.size('abc'), M.size(999), M.size(71.6)], [5, 5, 400, 72]); const one = { k: 'bed', w: 150, d: 200, h: 90, x: 1, z: -2, r: 3 };
  assert.deepEqual(M.tidy({ A: [one, { ...one, k: 'constructor' }, { ...one, x: NaN }, { ...one, x: 99 }, { ...one, r: 1.5 }, { ...one, w: '넓게' }, null, { ...one, w: 9000, name: '이름' }], B: 'x' }), { A: [one, { ...one, w: 400 }], B: [], C: [] }); assert.equal(M.tidy({ C: Array(99).fill(one) }).C.length, M.LIMIT);
}
// 26) 윷놀이: 지름길과 백도, 나는 자리가 맞고, 끝까지 가면 이긴 편이 있다. 사람이 아무 때나 앉고 일어나도 빈자리에 차례가 가지 않는다. 멍석과 방석은 다른 소품, 사진 자리, OX 칸과 겹치지 않는다
{
  const Y = await import('../src/data/yut.js'), { DANCE, FLYERS, GATE, HALF, HOSTS, POLES, PURSES, SEESAW, yard } = await import('../src/data/seol.js'), { SPOTS } = await import('../src/data/photo.js'), { at } = await import('../src/data/tree.js'), { side } = await import('../src/data/ox.js'), rng = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32, go = (p, n) => Y.path(p, n).map((q) => (q === Y.DONE ? '나기' : Y.node(q)));
  const mo = Y.path(Y.HOME, 5).at(-1), bang = Y.path(mo, 3).at(-1), first = Y.path(Y.HOME, 1)[0], gate = Y.path(first, -1)[0]; assert.deepEqual([go(mo, 5), go(bang, 4), go(Y.path(mo, 1)[0], 5), go(9, 3), go(first, -1), go(gate, 1), go(Y.HOME, -1), go(8, 3)], [[20, 21, 22, 23, 24], [27, 28, 0, '나기'], [21, 22, 23, 24, 15], [25, 26, 22], [0], ['나기'], [], [10, 11, 12]]); assert.equal(new Set(Array.from({ length: 29 }, (_, n) => Y.dot(n).map((v) => v.toFixed(2)).join())).size, 29);
  const won = [0, 0]; for (let g = 0; g < 300; g++) { let n = 0; const G = new Y.Yut(() => {}, { rnd: rng(g * 7919 + 3), demo: true }); G.start(0); while (G.ph !== 2) { G.tick(G.due); assert.ok(++n < 900, '윷놀이가 끝나지 않음'); const [a, b] = G.men.map((t) => t.filter(Y.out).map(Y.node)); assert.ok(!a.some((q) => b.includes(q)), '두 편의 말이 한자리에 있음'); } won[G.team]++; } assert.ok(Math.min(...won) > 110, `윷놀이가 한쪽으로 기움: ${won}`);
  for (let g = 0; g < 60; g++) { const R = rng(g * 104729 + 11); let now = 0, s; const G = new Y.Yut((q) => { s = q; }, { rnd: R }); for (let i = 0; i < 300; i++) { now += R() * 3000; while (G.due <= now) G.tick(G.due); const id = 1 + Math.floor(R() * 10), w = R(); Y.act(G, id, id, w < 0.08 ? [1, 0] : w < 0.11 ? [2, 0] : w < 0.6 ? [3, 0] : [4, Math.floor(R() * 3) * 10 + Math.floor(R() * 2)], now); if (!s) continue; const ids = s.seat.filter(Boolean).map((q) => q[0]); assert.ok(new Set(ids).size === ids.length && (G.due < Infinity) === ids.length > 0 && (s.by < 0 || (s.seat[s.by] && s.by % 2 === s.team)) && JSON.stringify(s).length < 400, '윷판의 자리나 차례가 어긋남'); } }
  assert.deepEqual(['[1,0]', '[4,11]', '[5,0]', '[1,-1]', '[1,0,0]', '["a"]', '[1,100]', 7].map(Y.call), [[1, 0], [4, 11], null, null, null, null, null, null]); const mat = [[-1, 1], [1, 1], [-1, 2], [1, 2]].map(([s, k]) => [s * Y.MAT[0], Y.MAT[k], 0]), seats = [...Array.from({ length: Y.SEATS }, (_, i) => Y.place(i)), ...Y.CAPS].map((q) => [...q, 0.33]);
  for (const [x, z, r] of [...mat, ...seats]) { for (const [u, v, w] of [[0, 0, DANCE + 0.45], [...SEESAW, HALF + 0.35], ...POLES.map((q) => [...q, 0.13]), [-GATE.w, GATE.z, 0.3], [GATE.w, GATE.z, 0.3], ...HOSTS.map((q) => [...q, 0.3]), ...PURSES.map(([a, b]) => [a, b, 0.7]), ...FLYERS.map((q) => [...q, 0.3])]) assert.ok(Math.hypot(x - u, z - v) > r + w + 0.5, `윷놀이 자리가 좁음: ${x},${z} / ${u},${v}`); const p = yard(x, z); assert.ok(inside(p, S.BOUNDARY) && !side(...p) && SPOTS.every((q) => Math.hypot(at(...q)[0] - p[0], at(...q)[1] - p[1]) > r + 1), `윷놀이 자리가 사진 자리나 OX 칸과 겹침: ${x},${z}`); }
  seats.forEach(([x, z], i) => { assert.ok(z - 0.33 > Y.MAT[2], '방석이 멍석 위에 있음'); for (const [u, v] of seats.slice(i + 1)) assert.ok(Math.hypot(x - u, z - v) > 0.56, `방석이 겹침: ${x},${z}`); });
}
// 27) 왕숙역까지 걷는 길과 연도별로 보기: 길 위에서는 이웃에게 보이고, 길이 단지나 다른 용지, 예시 건물, 울타리에 막히지 않는다. 해가 갈수록 건물이 늘기만 하고, 우리 단지는 2029년에 다 지어진다
{
  const W = await import('../src/data/station.js'), { inside: within } = await import('../src/data/around.js'), { YEARS, nowAt } = await import('../src/data/years.js'), { fits } = await import('../src/data/meet.js'), lots = LOTS.filter((l) => l.use !== 'green'), boxes = LOTS.flatMap(demo);
  assert.ok(W.LEN > 700 && W.LEN < 800 && W.MIN === 11, `역까지 ${W.LEN}m, ${W.MIN}분`); const seg = (x, z, [a, b], [c, d]) => { const n = (c - a) ** 2 + (d - b) ** 2, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / n)); return Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t); };
  W.ROUTE.slice(1).forEach((q, i) => { const p = W.ROUTE[i], m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2); for (let k = 0; k <= m; k++) { const x = p[0] + ((q[0] - p[0]) * k) / m, z = p[1] + ((q[1] - p[1]) * k) / m, at = `${x.toFixed()},${z.toFixed()}`; assert.ok(fits(0, x, 0, z), `이웃에게 안 보이는 길: ${at}`); assert.ok(!lots.some((l) => within(x, z, l.p) && l.p.every((a, j) => seg(x, z, a, l.p[(j + 1) % l.p.length]) > 0.5)), `길이 용지를 지남: ${at}`); assert.ok(!boxes.some(([X, Z, w, d, t]) => Math.abs((x - X) * Math.cos(t) + (z - Z) * Math.sin(t)) < w / 2 + 1 && Math.abs((z - Z) * Math.cos(t) - (x - X) * Math.sin(t)) < d / 2 + 1), `길이 예시 건물에 막힘: ${at}`); for (const [kind, line] of W.EDGE) line.slice(1).forEach((b, j) => assert.ok(seg(x, z, line[j], b) > 0.6, `길이 울타리(${kind})에 막힘: ${at}`)); } });
  for (const [u, v, y] of [[W.DECK.u0, -8, W.DECK.y], [W.DECK.u1, -8, W.DECK.y], [0, -30, W.DECK.y], [-21, -20, W.HALL.y], [39, 13, W.HALL.y], [39, -20, W.HALL.y], [-60, 8, W.DECK.y]]) { const [x, z] = W.toW(u, v); assert.ok(fits(0, x, y, z), `역 안에서 이웃이 안 보임: ${u},${v}`); const [a, b] = W.toL(x, z); assert.ok(Math.hypot(a - u, b - v) < 1e-6); }
  assert.ok(!fits(0, 0, 3.3, 0) && !fits(0, -100, W.HALL.y, 60), '단지 안 2층 세대 높이가 밖으로 나감'); { const { u, p } = W.LIFT, rise = W.HALL.y - W.DECK.y, inside = (a) => a > W.HALL.u0 && a < W.HALL.u1; assert.ok(u.every(inside) && Math.atan(rise / (u[1] - u[0])) < 0.53 && u[1] - u[0] === u[3] - u[2] && p[0] > 4 && p[1] < 12, '역 계단'); assert.ok(W.GATES.u >= 2 && W.GATES.u + W.GATES.n * W.GATES.w < 16 && W.GATES.v < -p[1] - 1 && W.GATES.v > W.LIFT.v[1] + 5, '개찰구 앞뒤가 좁음'); assert.ok(Math.abs(W.roof(W.MID + W.HALF) - W.LID) < 1e-9 && W.roof(W.HALL.u0) > W.HALL.y + 4 && W.roof(W.HALL.u1) > W.HALL.y + 4, '역 지붕이 낮음'); }
  const up = (k) => YEARS.map((q) => q[k] || 0); assert.ok(YEARS.every((q, i) => q.name && q.text && (!i || q.y > YEARS[i - 1].y) && [undefined, '예정', '목표'].includes(q.when))); for (const k of ['tower', 'school', 'station', 'rest']) assert.ok(up(k).every((v, i, a) => v >= 0 && v <= 1 && (!i || v >= a[i - 1])) && up(k).at(-1) === 1, `연도 막대에서 건물이 줄어듦: ${k}`);
  assert.deepEqual(YEARS.filter((q) => q.tower === 1).map((q) => q.y)[0], 2029); assert.deepEqual([2020, 2023, 2026, 2027, 2029, 2099].map(nowAt), [-1, 0, 2, 2, 4, YEARS.length - 1]);
}
// 28) 왕숙7유치원과 왕숙11초등학교: 건물 덩어리가 모두 제 용지 안에 있고, 보도로 확인한 층수 상한을 넘지 않는다. 예시 건물 대신 이 모양이 두 용지에만 들어간다
{
  const own = LOTS.filter(schoolOf); assert.deepEqual(own.map((l) => schoolOf(l).id).sort(), ['ele', 'kid']);
  for (const l of own) { const s = schoolOf(l), at = ([x, z]) => inside(place(s, x, z), l.p); assert.equal(s.m2, l.m2, `${s.name} 대지 넓이`); assert.ok(Math.hypot(s.view.x - centre(l.p)[0], s.view.z - centre(l.p)[1]) < 30 && s.view.d <= 330, `${s.name} 드론 자리`); assert.equal(Math.max(...s.parts.map((q) => q[7])), s.max); for (const [n, x0, z0, x1, z1, y0, y1, f] of s.parts) assert.ok([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].every(at) && y0 < y1 && f <= s.max && y1 <= f * 5 + 6, `${s.name} ${n}`); }
}
// 29) 옵션 전후 비교: "전부 넣기"는 타입마다 항목별로 가장 비싼 금액의 합과 같고, 기본 집은 0원이다. 바뀐 옵션마다 보러 갈 자리가 있다
for (const t of TYPES) {
  const full = { ...BASE, ...most(t) }, top = OPTIONS.reduce((a, o) => a + Math.max(0, ...(o.list ? o.list.map((q) => q[0]) : [true]).map((v) => price(o, v, t) || 0)), 0), L = changed(full, t);
  assert.deepEqual(fitOpt(full, t), full, `59${t} 고를 수 없는 옵션이 들어감`); assert.equal(total(bill(full, t)), top, `59${t} 전부 넣은 금액`); assert.equal(L.length, bill(full, t).length); assert.ok(L.length > 10 && L.every((o) => UNITS[t].see[o.id]), `59${t} 보러 갈 자리`);
  assert.equal(total(bill({ ...full, ...PLAIN }, t)), 0); assert.equal(changed({ ...full, ...PLAIN }, t).length, 0); assert.ok(['furn', 'mat', 'around'].every((k) => !(k in PLAIN)), '연출은 건드리지 않는다');
}
// 30) 게임 기록판: 순위는 좋은 기록부터 다섯 명, 같은 사람은 한 줄뿐이고 월요일(한국 시각)에 바뀐다. 서버는 있을 수 없는 기록을 받지 않는다
{
  const { GAME, GAMES, TOP, enter, feat, gapTo, week } = await import('../src/data/records.js'), CL = await import('../src/data/club.js'), GF = await import('../src/golf.js'), PG = await import('../src/data/playground.js'), at = (t) => week(Date.parse(t));
  assert.deepEqual([at('2026-12-28T00:00:00+09:00'), at('2026-12-27T23:59:59+09:00'), at('2027-01-03T23:59:59+09:00'), at('2027-01-04T00:00:00+09:00')], ['2026-12-28', '2026-12-21', '2026-12-28', '2027-01-04']);
  const run = GAME.run, golf = GAME.golf, put = (g, rows) => rows.reduce((l, q) => enter(g, l, q) || l, []);
  assert.deepEqual(put(run, [[1, 10, 1], [2, 30, 2], [3, 20, 3], [4, 20, 4]]).map((q) => q[2]), [2, 3, 4, 1], '같은 기록은 먼저 세운 사람이 위'); assert.deepEqual(put(golf, [[1, 12, 1], [2, 9, 2], [3, 15, 3]]).map((q) => q[1]), [9, 12, 15], '타수는 적은 순');
  assert.deepEqual(put(run, [[1, 10, 1], [2, 30, 2], [9, 40, 1], [9, 5, 1]]), [[9, 40, 1], [2, 30, 2]], '같은 사람은 나은 기록 한 줄만'); const full = put(run, [9, 8, 7, 6, 5, 4].map((v, i) => [i, v, i])); assert.equal(full.length, TOP); assert.equal(enter(run, full, [50, 5, 50]), null);
  assert.deepEqual(feat('["r","run",12,345]'), { g: run, v: 12, k: 345 }); for (const bad of ['["r","run",1,3]', '["r","run",1000,3]', '["r","golf",2,3]', '["r","golf",25,3]', '["r","none",9,3]', '["r","toString",9,3]', '["r","run",12]', '["r","run",12,3,4]', '["r","run",-9,3]', '["r","run","9",3]', '["안녕"]', 7]) assert.equal(feat(bad), null, `받으면 안 되는 기록을 받음: ${bad}`);
  for (const k of Object.keys(CL.PLAY)) assert.equal(GAME[k].go[1], CL.PLAY[k].go, `${k} 단추 이름`); assert.deepEqual([golf.range, GAME.putt.range, GAME.range.range[1]], [[GF.HOLES.length, GF.HOLES.reduce((a, h) => a + h.par * 2, 0)], [GF.CUPS.length, GF.CUPS.length * (GF.TRIES + 1)], GF.TURNS.length * GF.RINGS[0][1]], '골프 기록의 범위');
  assert.deepEqual([gapTo(run, 10, 14), gapTo(golf, 12, 10), gapTo(GAME.far, 180, 200)], ['50m', '3타', '21m']); assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length); assert.ok(GAMES.every((g) => GAMES.every((q) => q === g || `${q.keep}` !== `${g.keep}`)));
  for (const w of Object.values(PG.SNUG)) assert.ok(PG.snug(0, w) === w && PG.snug(5, w) < w && PG.snug(500, w) > 0.04, '연속으로 구르는 폭');
}
// 31) 펫: 이웃에게 보내는 번호가 서버 규칙과 맞고(지난 버전 앱의 아홉 개짜리 글도 받는다), 어떤 자세에서도(등에 태웠을 때도) 땅에 파묻히거나 몸과 떨어지지 않는다
{
  const { PETS, BOOST } = await import('../src/data/pets.js'), { makePet } = await import('../src/world/pets.js'), { clean } = await import('../server/rules.js'), T = await import('three'), me = [0, 0, 1, 0, 2, 1.5, 0, 0, 0]; assert.equal(new Set(PETS.map((q) => q.id)).size, 6); assert.deepEqual([clean(JSON.stringify(me)), clean(JSON.stringify([...me, 6]))], [[...me, 0, 0], [...me, 6, 0]]); assert.deepEqual([clean(JSON.stringify([...me, 0, 2])), clean(JSON.stringify([...me, 0, 3]))], [[...me, 0, 2], null]); assert.ok(BOOST > 1);
  for (const { id } of PETS) { const a = makePet(id), B = new T.Box3(); for (const [k, sit, joy, low] of [[0, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1], [0.4, 0, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0]]) for (let ph = 0; ph < 6.3; ph += 0.5) { a.pose(ph, k, ph, sit, joy, 0.5, 0, low); a.root.updateMatrixWorld(true); B.makeEmpty(); for (const o of a.root.children.slice(0, -1)) B.expandByObject(o, true); assert.ok(B.min.y > -0.035 && B.min.y < (joy || k ? 0.13 : 0.03) && B.max.y < 1.05, `${id} 자세 k${k} 앉음${sit} 신남${joy} 냄새${low}: ${B.min.y.toFixed(3)}~${B.max.y.toFixed(3)}`); }
    for (const k of [0, 0.6, 1]) for (let ph = 0; ph < 6.3; ph += 0.5) { a.pose(ph, k, ph, 0, 0, 0.5, 0, 0, 1); a.root.updateMatrixWorld(true); B.makeEmpty(); for (const o of a.root.children.slice(0, -1)) B.expandByObject(o, true); const v = a.seat(new T.Vector3()), h = a.head(new T.Vector3()); assert.ok(B.min.y > -0.04 && B.min.y < 0.13 && v.y > 0.12 && v.y < 0.4 && h.z > v.z + 0.1, `${id} 태운 자세 k${k}: 바닥 ${B.min.y.toFixed(3)}, 앉는 자리 ${v.y.toFixed(3)}, 머리 ${h.z.toFixed(3)}`); }
  }
}
// 32) 해 드는 시간: 해 뜨고 지는 때가 알려진 시각과 맞고(서울, 3분 안), 높은 층이 낮은 층보다 해가 덜 들지 않으며, 막는 것이 없으면 온종일 든다. 건물을 누르면 그 집이 골라진다
{
  const H = await import('../src/data/sun.js'), hm = (t) => { const [h, m] = t.split(':'); return h * 60 + +m; };
  for (const [id, up, down] of [['win', '7:43', '17:17'], ['mid', '6:35', '18:44'], ['sum', '5:11', '19:57']]) { const n = H.dayOf(id), [a, b] = H.risen(n); assert.ok(Math.abs(a - hm(up)) <= 3 && Math.abs(b - hm(down)) <= 3, `${id} 해 뜨고 지는 때: ${a}, ${b}`); const noon = H.sunAt(n, 752); assert.ok(Math.abs(noon.az - Math.PI) < 0.06 && Math.abs(noon.el * 180 / Math.PI - (90 - 37.65 + { win: -23.44, mid: 0, sum: 23.44 }[id])) < 0.6, `${id} 남중 높이`); }
  for (const dong of S.DONG_IDS) for (const l of Object.keys(S.DONGS[dong].units)) { const u = S.unitInfo(dong, l), P = H.panes(dong, l); assert.equal(P.length, u.type === 'B' ? 2 : 1, `${dong}동 ${l}호 거실 창`); for (const [, , n] of H.DAYS) { const day = H.course(dong, l, n), h = []; for (let f = u.lo; f <= u.hi; f++) { const y = H.eyeY(dong, f), m = H.lasts(day, y); h.push(m); assert.equal(m, H.spans(day, y).reduce((a, [s, e]) => a + e - s, 0)); } assert.ok(h.every((m, i) => !i || m >= h[i - 1]) && h.at(-1) <= H.lasts(day, 1e9) && h.at(-1) > 60, `${dong}동 ${l}호 해 드는 시간`); for (const [t] of day.filter((_, i) => i % 17 === 0)) assert.equal(!!H.now(dong, +l, u.lo, n, t).on, day.find((q) => q[0] === t)[1] < H.eyeY(dong, u.lo), '한순간과 하루 계산이 다름'); }
    const w = P[0], f = u.hi, y = H.eyeY(dong, f), far = 3, o = { x: w.at[0] + w.n[0] * far, y, z: w.at[1] + w.n[1] * far }; assert.deepEqual(H.homeAt(o, { x: -w.n[0], y: 0, z: -w.n[1] }), { dong, line: +l, floor: f }, '건물을 눌러 집 고르기'); }
  assert.equal(H.homeAt({ x: 0, y: 200, z: 0 }, { x: 0, y: 1, z: 0.1 }), null); assert.deepEqual([H.clock(720), H.clock(65), H.spell(125), H.spell(60), H.spell(0)], ['오후 12:00', '오전 1:05', '2시간 5분', '1시간', '0분']);
}
// 33) 동별 유의사항: 동마다 있고, 핀이 단지 안에 서며, 공고문 46~49쪽을 가리킨다. 남의 말을 옮기는 말투와 특정 층을 쓰지 않는다
{
  const { ALL, CARE, careOf } = await import('../src/data/care.js'); assert.equal(new Set(CARE.map((q) => q.id)).size, CARE.length); assert.deepEqual(S.DONG_IDS.map((d) => careOf(d).length), [8, 7, 4, 6]);
  for (const q of CARE) { assert.ok(inside(q.at, S.BOUNDARY) && q.y > 0 && q.dongs.every((d) => S.DONG_IDS.includes(d)) && q.page.split('·').every((n) => n >= 46 && n <= 49), `유의사항 핀: ${q.name}`); assert.ok(!/래요|대요|\d+\d\d호/.test(q.text + ALL), q.name); }
}
// 34) 인기 옵션: 바뀐 것만 더하고 빼서 한 기기는 한 번만 세고, 목록에 없는 옵션이나 규칙에 어긋난 글은 받지 않는다. 적게 모인 타입은 비율을 내보내지 않는다
{
  const { NEED, face, rank, swap } = await import('../src/data/picks.js'), all = {}, put = (raw) => { for (const [k, d] of swap(raw)) all[k] = Math.max(0, (all[k] || 0) + d); }, a = pack({ ...BASE, floor: 'stone', bic: true }, 'A'), b = pack({ ...BASE, floor: 'mix' }, 'B');
  assert.deepEqual(swap(`|${a}`), [['A', 1], ['A:floor:stone', 1], ['A:bic:true', 1]]); assert.deepEqual(swap(`${a}|${a}`), []); put(`|${a}`); put(`${a}|${b}`); assert.deepEqual(Object.values(all).reduce((m, n) => m + n, 0), 2, '타입을 바꾸면 앞의 것이 빠진다'); assert.deepEqual([all.A, all.B, all['B:floor:mix']], [0, 1, 1]);
  for (const bad of ['', '|', a, `${a}|`, `|${a}|${a}`, '|t=Z&floor=stone', `x|${a}`, `|${a}&${'z'.repeat(400)}`, 7, null]) assert.deepEqual(swap(bad), [], `받으면 안 되는 글: ${bad}`); assert.deepEqual(swap('|t=A&floor=none&hack=1'), [['A', 1]]); assert.deepEqual(swap(`|${pack({ ...BASE, bar: true }, 'B')}`), [['B', 1]], '그 타입에 없는 옵션');
  for (const t of TYPES) assert.ok(swap(`|${pack({ ...BASE, ...most(t) }, t)}`).length > 10 && `${pack({ ...BASE, ...most(t) }, t)}`.length < 195, '모두 골라도 글이 짧다'); const few = { A: NEED - 1, 'A:floor:stone': 2 }, many = { A: 10, 'A:floor:stone': 3, 'A:floor:mix': 4, 'A:bic:true': 9, 'A:art:a1': 99, 'B:bic:true': 1 }; assert.deepEqual(face(few).A, { n: NEED - 1, c: {} });
  const R = rank(face(many).A, 'A'), of = (id) => R.find((q) => q.o.id === id); assert.deepEqual([R[0].o.id, of('bic').on, of('floor').on, of('art').on], ['art', 0.9, 0.7, 1]); assert.deepEqual(of('floor').list.map((q) => q[0]), ['mix', 'stone']); assert.ok(of('wall').free && !rank(face({ B: 9 }).B, 'B').some((q) => q.o.id === 'bar'));
}
// 35) 도로: 신호가 서로 엇갈리고, 10분을 달려도 앞차를 들이받거나 빨간불에 정지선을 넘지 않는다. 길을 건너는 사람 앞에서는 선다
{
  const rngOf = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // kit.js의 rng와 같은 식
  for (let t = 0; t < R.CYCLE; t += 0.1) { const p = R.phase(t); assert(p.a === 2 || p.b === 2, '두 길이 함께 초록불'); assert(!(p.wa && p.a === 2) && !(p.wb && p.b === 2), '차가 가로지르는데 걷는 신호가 켜짐'); }
  for (const few of [false, true]) {
    const cars = R.traffic(rngOf(2027), few), half = (c) => R.KINDS[c.kind].len / 2; let moved = 0, stopped = 0; for (let i = 0; i < 1800; i++) R.drive(cars, 0.05, R.phase(i * 0.05));
    for (let i = 1800; i < 13800; i++) {
      const ph = R.phase(i * 0.05), was = cars.map((c) => c.s); R.drive(cars, 0.05, ph);
      cars.forEach((c, k) => { const l = R.LANES[c.lane]; assert(c.v >= 0 && c.v <= l.v * 1.05, '빠르기가 어긋남'); moved += c.v * 0.05; stopped += +(c.v < 0.1); for (const [s, key] of l.stops) if (ph[key] === 2 && was[k] + half(c) <= s && c.s + half(c) > s + 0.6) assert.fail(`빨간불에 정지선을 넘음: ${c.lane}번 차로`); for (const o of cars) if (o !== c && o.lane === c.lane) { const g = (o.s - c.s + l.len) % l.len; assert(g > half(c) + half(o), '앞차와 겹침'); } });
    }
    assert(moved / cars.length > 2000 && stopped > 1000, '차가 너무 못 달리거나 한 번도 서지 않음');
  }
  const one = [{ lane: 4, s: 100, v: 9, kind: 0 }]; for (let i = 0; i < 400; i++) R.drive(one, 0.05, { a: 0, b: 0 }, { 4: [0.5, 160] }); assert(one[0].v < 0.05 && one[0].s + 2.15 < 160 - 0.6, '사람 앞에서 서지 않음');
  const meet = (v0, d, calm, lane = 4) => { const c = { lane, s: 100, v: v0, kind: 0 }, at = 100 + 2.17 + d; for (let i = 0; i < 400; i++) { R.drive([c], 0.02, { a: 0, b: 0 }, { [lane]: [0.5, at, calm] }); if (c.s + 2.17 + 0.3 >= at) return R.harm(c.v, false); } return 0; }; assert(meet(12.5, 25, false, 0) === 0 && meet(9, 14, true) === 0, '멀리서도 못 섬'); assert(meet(12.5, 4, false, 0) === 2 && meet(9, 4, false) === 1 && R.harm(3, true) === 2 && R.harm(0.8, true) === 0, '치이는 정도가 어긋남');
  for (const x of [-100, -60, 0, 60, 110]) assert(R.near(R.track(R.S), [x, S.southZ(x)])[0] < 0.05, '단지 앞길이 배치도와 어긋남');
}
// 36) 배달: 가게 열일곱은 근린생활시설 용지 안의 건물 앞에 있고, 요금은 멀고 빠를수록 많다. 순위로 보내는 글은 상한과 형식을 지킨 것만 받는다
{
  const { SHOPS, BLOCKS, toStreet, DEEP } = await import('../src/data/shops.js'), Q = await import('../src/data/rider.js'), lot = LOTS.find((l) => l.street); assert.equal(new Set(SHOPS.map((q) => q.name)).size, 17); assert.equal(lot.use, 'shop');
  BLOCKS.forEach((b, i) => { assert(b.floors <= storeys(lot), '상가 층수 상한'); const c = toStreet(b, b.len / 2, -DEEP / 2), [x, z, w, d, t] = lot.b[i]; assert(Math.hypot(c[0] - x, c[1] - z) < 0.15 && Math.abs(b.len - w) < 0.05 && DEEP === d && Math.abs(b.r - t) < 0.002, '주변 용지의 예시 자리와 어긋남'); for (const q of BLOCKS.slice(0, i)) assert(Math.hypot(q.o[0] - b.o[0], q.o[1] - b.o[1]) > b.len + 2, '상가끼리 겹침'); });
  const road = R.track(R.W); for (const q of SHOPS) { assert(R.near(road, q.door)[0] > 14, `${q.name} 앞이 찻길`); assert(!inside(q.door, S.BOUNDARY)); }
  const p = (o) => Q.pay({ d: 200, left: 1, combo: 0, hurt: false, ...o }).sum; assert(p({ d: 300 }) > p({}) && p({}) > p({ left: 0 }) && p({ combo: 3 }) > p({}) && p({ hurt: true }) < p({}) && p({ d: 1e5, combo: 99 }) === Q.FEE.top && p({ d: 0, left: -5, hurt: true }) > 0, '배달료'); assert(Q.time(200) > 200 / Q.RIDE); assert.equal(Q.cash(1234), '123,400원'); assert.equal(Q.month(Date.UTC(2026, 11, 31, 15)), '2027-01');
  assert.deepEqual([Q.earn('["p",43,4000000000]'), Q.earn('["p",0,7]')], [{ v: 43, k: 4000000000 }, { v: 0, k: 7 }]); for (const bad of ['["p",121,7]', '["p",-1,7]', '["p",4.5,7]', '["p",43]', '["p","43",7]', '["r","jack",3,7]', '["p",43,7,1]', '', null]) assert.equal(Q.earn(bad), null, `받으면 안 되는 배달 기록: ${bad}`);
}

// 37) 배달할 집과 가게 안: 집은 379세대에서 고르게 뽑고, 가게마다 문과 계산대가 자기 칸 안에 있다. 벌금을 물어도 조금은 남는다
{
  const P = await import('../src/data/drop.js'), H = await import('../src/data/shops.js'), Q = await import('../src/data/rider.js'); assert.equal(P.HOMES.length, 379); assert.equal(new Set(P.HOMES.map((h) => `${h.dong}|${h.floor}|${h.line}`)).size, 379); assert.ok([0, 0.5, 0.999999].every((r) => P.HOMES.includes(P.pickHome(() => r))) && P.pickHome(() => 0) !== P.pickHome(() => 0.999999)); { const n = new Set(); for (let i = 0; i < 379; i++) n.add(P.pickHome(() => (i + 0.5) / 379)); assert.equal(n.size, 379, '고르게 뽑기'); }
  const line = (f) => Array.from({ length: 60 }, (_, i) => f(i)); assert.equal(P.turnOf(line((i) => [0, -i]), 0).k, 'go'); assert.equal(P.turnOf(line((i) => (i < 20 ? [0, -i] : [i - 20, -20])), 0).k, 'right'); assert.equal(P.turnOf(line((i) => (i < 20 ? [0, -i] : [20 - i, -20])), 0).k, 'left'); assert.equal(P.turnOf(line((i) => [0, i]), 0).k, 'back');
  for (const q of H.SHOPS) { const f = H.frontOf(q), [x, z] = f.at(f.d, 1.5); assert.ok(f.d > f.x0 + 1 && f.d < f.x0 + f.w - 1, `${q.name} 문`); assert.ok(Math.hypot(x - q.door[0], z - q.door[1]) < 4, `${q.name} 앞자리`); }
  assert.ok(Q.pay({ d: 0, left: 0, combo: 0, hurt: true, fine: 1e4 }).sum >= 1 && Q.pay({ d: 200, left: 1, combo: 0, fine: Q.FINE }).sum === Q.pay({ d: 200, left: 1, combo: 0 }).sum - Q.FINE); assert.ok(Q.RIDE < Q.LIMIT && Q.FAST > Q.LIMIT, '과속은 가속했을 때만');
}
// 38) 치수와 줄자: 방 크기가 말이 되고, 줄자는 벽에 붙는다
{
  const Z = await import('../src/data/size.js'), U = await import('../src/data/units.js'); for (const [k, t] of Object.entries(U.UNITS)) { const R = t.rooms.map((r) => ({ n: r[0], r: U.metre(t, r.slice(2)) })), L = Z.dims(R); assert.ok(L.length >= 11, `59${k} 방 수`); for (const q of L) assert.ok(q.w > 0.4 && q.w < 7 && q.d > 0.4 && q.d < 7, `59${k} ${q.n} 크기`); }
  const R = [{ n: '방', r: [0, 0, 3, 4] }]; assert.deepEqual(Z.snap(0.05, 2, R), [0, 2]); assert.deepEqual(Z.snap(2.95, 2.1, R, [0, 2]), [3, 2]); assert.equal(Z.long([[0, 0], [3, 4]]), 5); assert.equal(Z.cm(3.634), '약 363cm');
}
// 12) 자료: 구분은 네 가지뿐이고 근거 기호는 모두 출처 목록에 있다
for (const [a, , k, src] of facts.sections.flatMap((q) => q.items)) assert.ok(['확인', '추정', '미확인', '연출'].includes(k) && (src.match(/\b[A-Z]\b/g) || []).every((m) => facts.meta.sources[m]) && (k !== '확인' || src !== '-'), `자료 구분·근거: ${a}`);
console.log('확인 끝: 379세대, 대지면적, 동 배치, 평면, 주변 용지, 옵션 금액, 클럽더휴 자리, 박자 놀이, 에어로빅, 스크린골프, 골프연습장, 퍼팅존, 캐릭터 이음새, 라운지, 커피, 놀이터, 캐럴, 같이 걷기, 채팅, OX 퀴즈, 새해 카운트다운, 눈싸움, 단체 사진, 옵션 보내기, 카톡에서 넘기기, 설날 광장, 방문자 수와 오류, 내 가구, 윷놀이, 왕숙역 가는 길과 연도별로 보기, 학교 당선작, 옵션 전후 비교, 게임 기록판, 펫, 해 드는 시간, 동별 유의사항, 인기 옵션, 도로와 신호, 상가와 배달, 배달할 집과 가게 안, 방 치수와 줄자, 자료 근거 모두 이상 없음');
