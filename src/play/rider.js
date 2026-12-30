// 배달 놀이: 상가에서 음식을 받아 오토바이로 단지의 공동현관까지 가져다주고 돈을 번다. 이번 달에 가장 많이 번 사람을 서버가 가린다
// 가게 자리와 요금 규칙은 data/shops.js, 화면은 Rider.jsx. 달리는 것은 engine.js의 walk가 맡고, 여기서는 빠르기와 주문, 길 안내, 이웃의 오토바이를 맡는다
import * as THREE from 'three';
import { get, set, toast } from '../store.js';
import { air, ready, sound, tone } from '../sound.js';
import { Geo, LOW } from '../world/kit.js';
import { part } from '../world/actor.js';
import { blocked, support } from '../world/physics.js';
import { scooter, SEAT, GRIP } from '../world/scooter.js';
import { entry, lobbyWalls } from '../world/core.js';
import { SHOPS } from '../data/shops.js';
import { RIDE, WAIT, cash, month, pay, time, fee } from '../data/rider.js';
import { HALF, W, ZEBRA, K, near, track } from '../data/road.js';
import { flare, LANE } from '../data/station.js';
import * as D from '../data/site.js';

const { sin, cos, abs, hypot, min, max, exp, atan2, floor, random, PI } = Math, turn = (a) => atan2(sin(a), cos(a)), KEY = 'wangsuk-rider', V = new THREE.Vector3();
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 저장을 막아 둔 브라우저 */ } };
const COLORS = ['#e9803a', '#4f9d6b', '#d8503f', '#5b7fb5'], GOLD = '#e2ad2c', TAKE = 2.5, DROP = 2.8, PALS = LOW ? 8 : 16; // TAKE·DROP: 이만큼 가까이 가면 저절로 받고 건넨다
// 길 찾기에 쓰는 모눈: 상가에서 단지 끝까지 1m 간격
const N = { x: -112, z: -82, w: 222, h: 276 }, at = (x, z) => (Math.round(z) - N.z) * N.w + Math.round(x) - N.x, on = (x, z) => x > N.x + 1 && x < N.x + N.w - 2 && z > N.z + 1 && z < N.z + N.h - 2;
const STEPS = [[1, 5], [-1, 5], [N.w, 5], [-N.w, 5], ...[[1, N.w], [-1, N.w], [1, -N.w], [-1, -N.w]].map(([a, b]) => [a + b, 7, a, b])]; // [옮길 칸, 비용, 비스듬할 때 지나는 양옆의 칸]

const bikeOf = (col) => { const o = part((g) => g.at(0, 0, 0, -PI / 2, () => scooter(g, 'a', col, LOW ? 1 : 2))), h = new THREE.Group(); h.add(o); h.body = o; return h; };

export default class Rider {
  constructor(sim) {
    const m = month(), s = read(); Object.assign(this, { sim, on: false, o: null, combo: 0, v: 0, k: 0, field: null, goal: -1, pool: [], last: -1e9, hum: 0, tilt: 0 }); sim.rider = this;
    this.mine = s.m === m ? s : { m, k: floor(random() * 4e9), won: 0, n: 0, due: [] }; // m 달, k 순위표에서 내 줄을 찾는 임의의 번호, won 번 돈, n 배달 횟수, due 아직 못 알린 배달
    this.root = new THREE.Group(); sim.scene.add(this.root); this.bike = this.own = bikeOf(COLORS[floor(random() * COLORS.length)]); this.gold = false; this.root.add(this.bike); this.bike.visible = false; this.build();
  }
  get code() { return this.riding ? (this.boss ? 2 : 1) : 0; } // 이웃에게 보내는 번호. 2는 이번 달 1등의 금빛 오토바이
  get boss() { return this.me?.[0] === 1 && this.me[1] > 0; }
  get riding() { return this.on && this.k > 0.5; }
  get lift() { return this.riding ? 0.3 : 0; }
  drops() { // 배달할 곳: 동마다 공동현관, 단지 안의 다른 네 곳
    return (this.to ||= [...D.DONG_IDS.flatMap((d) => D.DONGS[d].cores.map((c) => { const e = entry(d, c.id, 1, 2.1), l = c.lines; return { name: `${d}동 ${l[0]}~${l[l.length - 1]}라인 현관`, x: e.x, z: e.z }; })), ...[['중앙 광장', D.SPOTS.plaza], ['어린이 놀이터', D.SPOTS.play]].map(([name, s]) => ({ name, x: s[1], z: s[2] }))]);
  }

  // ── 길 안내 ── 모눈마다 지나갈 수 있는지 한 번 재 두고, 갈 곳이 바뀔 때마다 거기서부터 거리를 퍼뜨린다. 찻길은 멀게 쳐서 횡단보도로 이끈다
  *survey() {
    const S = [this.sim.sp.site, lobbyWalls()], c = (this.cost = new Uint8Array(N.w * N.h)), big = track(W), p = { x: 0, z: 0 }; let t = performance.now();
    for (let z = N.z; z < N.z + N.h; z++) for (let x = N.x; x < N.x + N.w; x++) {
      p.x = x; p.z = z; const g = support(S, x, z, 0.35); if (abs(g) < 0.4 && !blocked(S, x, 0.8, z, 0.52, true)) { const mid = z - D.southZ(x), d = z > 60 || x < -88 ? near(big, [x, z])[0] : 99, road = (x > -84 || x < -118) && abs(mid) < HALF ? !ZEBRA.some((q) => abs(x - q) < 2.2) && !(x > 5 && x < 24) && abs(x - K[0] - 20) > 2.6 : d < LANE.w * flare([0, z]); c[at(x, z)] = road ? 7 : 1; }
      if (performance.now() - t > 5) { yield; t = performance.now(); }
    }
    this.goal = -1;
  }
  aim(x, z) { // (x, z)까지의 거리를 모눈에 퍼뜨린다. 비용이 작은 정수라 통에 나눠 담아 차례로 꺼낸다
    const { cost: c } = this, i0 = this.open(x, z); if (i0 < 0) return; const f = (this.field = new Uint16Array(N.w * N.h).fill(65535)), bins = [[i0]]; f[i0] = 0; this.goal = i0; const st = STEPS;
    for (let b = 0; b < bins.length; b++) for (const i of bins[b] || []) if (f[i] === b) for (const [d, w, e, g] of st) { const j = i + d, q = b + w * c[j]; if (c[j] && (!e || (c[i + e] && c[i + g])) && q < f[j] && q < 65000) { f[j] = q; (bins[q] ||= []).push(j); } }
  }
  open(x, z) { if (!on(x, z)) return -1; const i = at(x, z); if (this.cost[i]) return i; for (let r = 1; r < 5; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (max(abs(a), abs(b)) === r && this.cost[i + a + b * N.w]) return i + a + b * N.w; return -1; }
  path(x, z, n) { // 지금 자리에서 갈 곳으로 n칸까지의 길. [점들, 남은 거리(m)]
    const f = this.field; if (!f || !this.cost) return null; let i = this.open(x, z); if (i < 0 || f[i] === 65535) return null; const o = []; let m = 0;
    for (let k = 0; k < 900 && f[i]; k++) { let b = i, q = f[i]; for (const [d, , e, g] of STEPS) if (f[i + d] < q && (!e || (this.cost[i + e] && this.cost[i + g]))) { q = f[i + d]; b = i + d; } if (b === i) break; m += abs(b - i) === 1 || abs(b - i) === N.w ? 1 : 1.414; i = b; if (o.length < n) o.push([(i % N.w) + N.x, floor(i / N.w) + N.z]); } return [o, m];
  }
  gap(a, b) { this.aim(b[0], b[1]); return this.path(a[0], a[1], 0)?.[1] ?? hypot(a[0] - b[0], a[1] - b[1]) * 1.4; }

  // ── 시작과 끝 ──
  start(shop) { // 가게 앞에서 시작하면 그 가게의 음식을 바로 받는다
    const { sim } = this; if (this.on) return; sound.unlock(); if (sim.pets.me) { sim.pets.leave(); set({ pet: '' }); } this.on = true; this.k = 0; this.combo = 0; if (!this.cost) this.job = this.survey(); this.hi(); this.next(shop); sim.setPov(false); toast('화살표를 따라가세요. 가까이 가면 저절로 받고 건네줘요', 4200);
  }
  quit(why) { if (!this.on) return; this.on = false; this.o = this.word = null; set({ ride: null }); this.bike.visible = this.pin.visible = this.way.visible = false; toast(why || `오늘도 수고했어요! 이번 달 수입은 ${cash(this.mine.won)}이에요`, 4200); }
  next(shop) { const L = SHOPS.filter((q) => q !== this.o?.shop && q !== this.prev); this.prev = this.o?.shop; this.o = { ph: 'get', shop: shop || L[floor(random() * L.length)], t: 0 }; this.goal = -1; if (shop) this.o.now = true; }
  got() { // 음식을 받았다
    const { o } = this, L = this.drops().filter((q) => q !== this.spot), to = (this.spot = L[floor(random() * L.length)]), d = this.cost && !this.job ? this.gap(o.shop.door, [to.x, to.z]) : hypot(to.x - o.shop.door[0], to.z - o.shop.door[1]) * 1.5; Object.assign(o, { ph: 'give', to, d, all: time(d), t: time(d), hurt: false }); this.goal = -1; if (ready()) [784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.16, 0.08, 'triangle')); this.say(`${o.shop.what} 받았어요!`);
  }
  gave() { // 건네줬다
    const { o, mine } = this, q = pay({ d: o.d, left: o.t / o.all, combo: this.combo, hurt: o.hurt }); this.combo = o.hurt ? 0 : this.combo + 1; this.fresh(); mine.won += q.sum; mine.n++; (mine.due ||= []).push(q.sum); save(mine); if (ready()) { [988, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.07, 0.22, 0.08, 'triangle')); air(0.05, 0.12, 0.05, 5200, 7600, 1.4); }
    this.say(`+${cash(q.sum)}`, [q.tip && `빨리 와서 +${cash(q.tip)}`, q.more && `연속 배달 +${cash(q.more)}`, o.hurt && '음식이 쏟아져 반만 받았어요'].filter(Boolean).join(' · ')); this.next(); this.post();
  }
  lose(why) { this.combo = 0; this.next(); this.say('배달 실패', why); }
  say(t, sub = '') { this.word = { t, sub, id: (this.word?.id || 0) + 1 }; this.wt = 2.6; }
  warp() { if (!this.on) return; if (this.o.ph === 'give') this.lose('빠른 이동을 하면 배달이 취소돼요'); this.combo = 0; } // 빠른 이동을 쓰면 싣고 가던 것은 없던 일이 된다 (engine.js의 go가 부른다)
  fall(k) { if (!this.on) return; if (k > 1) { if (this.o.ph === 'give') this.lose('사고가 나서 음식을 잃어버렸어요'); this.combo = 0; } else if (this.o.ph === 'give') this.o.hurt = true; } // crash.js가 부른다

  // ── 이번 달 순위 ──
  fresh() { const m = month(); if (this.mine.m !== m) { this.mine = { m, k: floor(random() * 4e9), won: 0, n: 0, due: [] }; this.me = null; save(this.mine); } }
  hi() { this.fresh(); this.sim.meet?.post(['p', 0, this.mine.k]); }
  post() { const t = performance.now(), { due, k } = this.mine; if (!due?.length || t - this.last < WAIT + 600 || !this.sim.meet?.post(['p', due[0], k])) return; this.last = t; due.shift(); save(this.mine); } // 서버는 한 사람의 배달을 9초에 하나씩만 받는다
  // 서버의 순위표 { m 달, t [[이름, 돈]…], p 지난달 1등 [이름, 돈], n 이번 달 배달한 사람 수 }, 내 자리 [등수, 서버가 센 내 돈, 바로 위와의 차이]. 남이 벌어서 온 순위표에는 내 자리가 없으니 열 명 안이면 여기서 다시 센다
  hear(b, me) { if (me) { const [r, won] = me, { mine } = this, owe = (mine.due || []).reduce((s, v) => s + v, 0); if (won) { mine.won = won + owe; save(mine); } this.me = won ? me : null; void r; } else if (this.me && b.m === this.mine.m) { const up = b.t.filter((q) => q[1] > this.me[1]); if (up.length < b.t.length) this.me = [up.length + 1, this.me[1], up.length ? up[up.length - 1][1] - this.me[1] : 0]; } set({ pay: { ...b, me: this.me || null, won: this.mine.won, cnt: this.mine.n } }); }

  // ── 보이는 것: 길 안내 화살표, 갈 곳의 표시 ──
  build() {
    const g = new Geo(), c = '#fff'; g.quad('a', [-0.72, 0, 0.3], [0, 0, -0.5], [0, 0, 0.12], [-0.72, 0, 0.92], [0, 1, 0], c); g.quad('a', [0, 0, -0.5], [0.72, 0, 0.3], [0.72, 0, 0.92], [0, 0, 0.12], [0, 1, 0], c); const mt = new THREE.MeshBasicMaterial({ color: '#ff7a2f', transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 });
    this.way = new THREE.InstancedMesh(g.geo('a'), mt, 16); this.way.frustumCulled = false; this.way.renderOrder = 5; const P = new THREE.Group(); this.pin = P; const lit = (o) => new THREE.MeshBasicMaterial({ color: '#ff7a2f', transparent: true, depthWrite: false, toneMapped: false, ...o });
    P.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 40).rotateX(-PI / 2), lit({ opacity: 0.85 })); P.ring.position.y = 0.12; P.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 7, 32, 1, true), lit({ opacity: 0.16, side: THREE.DoubleSide })); P.beam.position.y = 3.5; P.mark = part((q) => { q.add('a', new THREE.ConeGeometry(0.34, 0.8, 20), 0, 0.4, 0, '#ff7a2f', { rx: PI }); q.ball('a', 0, 0.86, 0, 0.42, 0.42, 0.42, '#ff7a2f'); q.ball('a', 0, 0.88, 0, 0.2, 0.2, 0.44, '#ffffff'); }); P.add(P.ring, P.beam, P.mark); this.root.add(this.way, P); P.visible = this.way.visible = false; this.m4 = new THREE.Matrix4();
  }
  guide(dt, tx, tz) {
    const { sim: S, pin: P } = this, p = S.p, t = S.t; P.visible = true; P.position.set(tx, 0, tz); const near = hypot(tx - p.x, tz - p.z); P.ring.scale.setScalar(1 + 0.08 * sin(t * 4)); P.mark.position.y = 2.3 + 0.18 * sin(t * 3); P.mark.rotation.y = t * 1.6; P.beam.material.opacity = 0.16 * min(1, near / 8);
    if (this.job) { if (this.job.next().done) this.job = null; this.dist = near * 1.4; this.way.visible = false; return; } if (this.goal < 0) this.aim(tx, tz); if ((this.gt = (this.gt || 0) - dt) <= 0) { this.gt = 0.15; this.line = this.path(p.x, p.z, 34); } this.dist = this.line ? this.line[1] : near * 1.4;
    const L = this.line?.[0] || [], n = 13, q = (t * 3.2) % 2.6; let k = 0; for (let i = 0; i < n; i++) { const s = 1.8 + i * 2.6 + q, a = floor(s), A = L[a], B = L[min(L.length - 1, a + 3)], Z = L[max(0, a - 2)]; if (!A || !B || (B === A && B === Z)) break; const f = s - a, nx = L[min(L.length - 1, a + 1)], x = A[0] + (nx[0] - A[0]) * f, z = A[1] + (nx[1] - A[1]) * f, size = min(1, i ? 1 : q / 2.6) * min(1, (n - i) / 5); this.m4.makeRotationY(atan2(-(B[0] - Z[0]), -(B[1] - Z[1]))).scale(V.set(size, 1, size)).setPosition(x, 0.13, z); this.way.setMatrixAt(k++, this.m4); } this.way.count = k; this.way.visible = k > 0; this.way.instanceMatrix.needsUpdate = true;
  }

  // ── 장면마다 ──
  honk() { if (!ready() || this.sim.t - (this.beep || 0) < 0.5) return; this.beep = this.sim.t; for (const t of [0, 0.16]) for (const f of [660, 830]) tone(f, t, 0.12, 0.05, 'square'); }
  engine(dt) { if (!ready()) return; this.hum -= dt; if (this.hum > 0) return; const v = min(1, this.v / RIDE); this.hum = 0.085 - 0.035 * v; tone(62 + 46 * v, 0, 0.07, 0.03 + 0.035 * v, 'sawtooth', 48 + 40 * v); } // 통통거리는 엔진 소리
  frame(dt) {
    const { sim: S, mine } = this, s = get(), p = S.p, play = s.screen === 'play'; if (play && mine.due?.length) this.post(); this.friends(); if (!this.on || !play) return;
    const gold = this.boss; if (gold !== this.gold) { this.gold = gold; this.root.remove(this.bike); this.bike = gold ? (this.crown ||= bikeOf(GOLD)) : this.own; this.root.add(this.bike); } const B = this.bike, out = s.yard && s.view === 'walk';
    const o = this.o; if (o.ph === 'give' && s.view === 'walk') o.t = max(0, o.t - dt); if ((this.wt = (this.wt || 0) - dt) <= 0) this.word = null; if (!out) { this.k = 0; this.fw = undefined; B.visible = this.pin.visible = this.way.visible = false; this.show(true); return; }
    this.k = min(1, this.k + dt * 4); this.v += (hypot(S.v.x, S.v.y) - this.v) * (1 - exp(-10 * dt)); const to = () => (this.o.ph === 'get' ? this.o.shop.door : [this.o.to.x, this.o.to.z]), d = hypot(to()[0] - p.x, to()[1] - p.z); if (!S.crash.down && !s.fade) { if (o.ph === 'get' && (d < TAKE || o.now)) { o.now = false; this.got(); } else if (o.ph === 'give' && d < DROP) this.gave(); } this.guide(dt, ...to());
    if (S.crash.down) { B.visible = true; B.rotation.z += (1.45 - B.rotation.z) * (1 - exp(-7 * dt)); B.position.y += (0.12 - B.position.y) * (1 - exp(-7 * dt)); this.show(); return; } this.engine(dt);
    if (S.yaw !== undefined && !S.pts.size && this.v > 1.2) { const e = turn(S.face - S.yaw); if (abs(e) < 2.3) S.yaw = turn(S.yaw + e * (1 - exp(-1.5 * dt))); } // 달리는 쪽을 화면이 따라간다. 손으로 둘러보는 동안에는 가만히 둔다
    this.sit(dt, S.actor, B, p.x, S.vis, p.z, S.face, this.v, this); B.visible = !s.fp || S.thin > 0.5 || S.pitch < -0.35; this.show();
  }
  sit(dt, a, B, x, y, z, face, v, q) { // 사람을 안장에 앉힌다. q: 기울기를 기억하는 곳
    const w = turn(face - (q.fw ?? face)) / max(dt, 0.004); q.fw = face; q.tilt = (q.tilt || 0) + (max(-0.42, min(0.42, w * 0.13 * min(1, v / 4))) - (q.tilt || 0)) * (1 - exp(-7 * dt)); const ry = PI - face, bob = 0.012 * sin(this.sim.t * 26) * min(1, v / 3), r = a.root, small = a.c.pet ? 0.1 : 0; B.position.set(x, y + bob, z); B.rotation.set(0, ry, q.tilt, 'YXZ');
    const [sx, sy] = SEAT, f = sx + small, [g, h, l] = GRIP; r.position.set(x + sin(face) * f, y + sy + bob, z - cos(face) * f); r.rotation.set(0, ry, 0); a.sit(0.05, a.c.pet ? true : [g, h, l], 0.1); r.rotation.z += q.tilt; r.position.x -= cos(ry) * sin(q.tilt) * sy; r.position.z += sin(ry) * sin(q.tilt) * sy;
  }
  show(idle) { const { o } = this, r = this.me, c = { ph: o.ph, shop: o.shop, to: o.to?.name || '', m: Math.round((this.dist || 0) / 5) * 5, warm: o.ph === 'give' ? Math.ceil((o.t / o.all) * 40) / 40 : 0, fee: o.ph === 'give' ? fee(o.d) : 0, hurt: !!o.hurt, combo: this.combo, won: this.mine.won, rank: r?.[0] || 0, up: r?.[2] || 0, word: this.word, idle: !!idle }, w = get().ride; if (!w || Object.keys(c).some((k) => c[k] !== w[k])) set({ ride: c }); }

  // ── 이웃의 오토바이 ──
  friends() { const M = this.sim.meet; if (!M) return; let n = 0; for (const q of M.peers.values()) { const g = q.s[10], want = q.b && g > 0 && q.s[1] === 0 && !q.s[6] && n < PALS; if (want) n++; if (q.bike && (!want || q.bike.g !== g)) this.drop(q); if (want && !q.bike) { const i = this.pool.findIndex((b) => b.g === g); q.bike = i < 0 ? bikeOf(g > 1 ? GOLD : COLORS[q.n % COLORS.length]) : this.pool.splice(i, 1)[0]; q.bike.g = g; this.root.add(q.bike); q.fw = undefined; } if (q.bike) q.bike.visible = q.b.a.root.visible; } }
  drop(q) { q.bike.visible = false; this.pool.push(q.bike); q.bike = null; } // 나간 이웃의 오토바이는 두었다가 다음 이웃이 탄다
  take(n, a, dt) { if (!n.bike || !(n.s[10] > 0)) return false; const v = n.gait * a.c.walk; this.sit(dt, a, n.bike, ...n.p, PI - n.r, v, n); return true; } // 이웃의 몸을 안장에 앉힌다 (online.js가 부른다)

  items(area) { return area !== 'site' || this.on || get().fade ? null : (this.list ||= SHOPS.map((q) => ({ p: [q.door[0], 0, q.door[1]], r: 2.6, text: `${q.name} 배달 시작하기`, act: () => this.start(q) }))); }
  marks() { return this.on && !this.sim.away && this.o?.ph === 'give' ? [[this.o.to.x, this.o.to.z]] : []; }
  go = { shops: () => { const { sim: S } = this; S.closeUnit(); S.area = 'site'; const q = SHOPS[1 + floor(random() * 4)]; S.place(q.door[0] - 1.6, 0, q.door[1] + 0.6, PI / 2 - 0.3); } };
}
