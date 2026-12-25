// 무인카페: 원두를 갈아 커피를 내리고, 잔을 들고 다니며 마신다. 순서와 재료는 ../cafe.js, 기계와 잔은 ../world/cafe.js
// 라운지(sim.unit)가 cafe를 갖고 있을 때만 나온다. 든 잔은 sim.cup = { name, left(1→0), sip() }
import * as THREE from 'three';
import { MENU, STEP, order, now, pick, press, tick, title, plan, held, drink } from '../cafe.js';
import { SPOT, GLYPHS, Drink, carry } from '../world/cafe.js';
import { Geo, dispose } from '../world/kit.js';
import { set, get, toast } from '../store.js';
import { ready, tone, air } from '../sound.js';

// 1인칭에서 보이는 손: 소매와 손, 네발 친구는 앞발. 잔(반지름 r)의 오른쪽을 감싸 쥔다
const V3 = THREE.Vector3, bar = (a, b, r) => { const p = new V3(...a), d = new V3(...b).sub(p), l = d.length(); return new THREE.CapsuleGeometry(r, l, 6, 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().divideScalar(l))).translate(...p.addScaledVector(d, 0.5).toArray()); };
const arm = (c, { r1: r, h }) => {
  const g = new Geo(), skin = c.pet ? c.belly : c.skin, x = r + 0.017, low = h < 0.08 ? -0.016 : 0; g.add('ware', bar([x + 0.022, 0.012 + low, 0.03], [x + 0.17, -0.2, 0.24], c.pet ? 0.024 : 0.03), 0, 0, 0, c.pet ? c.fur : c.top); g.ball('ware', x, 0.036 + low, 0.008, 0.024, low ? 0.026 : 0.031, 0.031, skin, { d: 3 });
  g.add('ware', bar([x - 0.004, 0.05 + low, 0.026], [x - 0.036, 0.057 + low * 1.3, r + 0.007], 0.0088), 0, 0, 0, skin); for (let i = 0; i < (low ? 2 : 3); i++) g.add('ware', bar([x - 0.002, 0.02 + low / 2 + i * 0.0175, -0.014], [x - 0.04, 0.02 + low / 2 + i * 0.0175, -r - 0.006], 0.0088), 0, 0, 0, skin); return g.build(carry(), { cast: false, receive: false });
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), S = THREE.MathUtils.smoothstep, near = (k, dt) => 1 - Math.exp(-k * dt);
// 단계마다 [누를 단추, 기다릴 때의 글, 진행 중 단추 글, 끝났을 때 잠깐 뜨는 글]
const SAY = {
  cup: ['컵 놓기', '메뉴를 고르고 컵을 놓아 주세요', '컵 놓는 중', ''], grind: ['꾹 눌러 갈기', '단추를 꾹 누르고 있으면 원두가 갈려요', '', '원두 향이 올라와요'], brew: ['커피 내리기', '갓 간 원두로 커피를 내려요', '내리는 중', '크레마가 올라왔어요'],
  ice: ['얼음 넣기', '얼음을 여섯 개 담아요', '얼음 담는 중', '차가워졌어요'], water: ['물 붓기', '물을 부으면 아메리카노가 돼요', '물 붓는 중', ''], milk: ['우유 붓기', '우유를 부으면 카페라테가 돼요', '우유 붓는 중', ''], take: ['컵 들기', '완성! 들고 다니며 마실 수 있어요'],
};
// 카메라 [눈, 보는 곳, 시야각]. 눈과 보는 곳의 x는 잔이 선 자리에서 잰다
const SHOT = { cup: [[0.1, 1.5, 2.15], [0, 1.4, 0.2], 44], grind: [[0.16, 1.48, 1.32], [0, 1.37, 0.38], 42], brew: [[0.17, 1.3, 1.02], [0, 1.16, 0.4], 40], ice: [[0.12, 1.36, 1.14], [-0.02, 1.18, 0.4], 42], water: [[0.12, 1.36, 1.02], [-0.03, 1.15, 0.4], 40], milk: [[0.12, 1.4, 1.0], [-0.03, 1.14, 0.4], 40], take: [[0.1, 1.42, 0.92], [0, 1.1, 0.41], 38] };
const fx = {
  put() { if (ready()) { tone(1850, 0, 0.09, 0.07, 'triangle', 1500); tone(640, 0, 0.07, 0.12, 'triangle', 420); air(0, 0.03, 0.08, 2600, 1500, 1); } },
  grind() { if (ready()) { air(0, 0.2, 0.17, 900, 1250, 0.7); air(0, 0.2, 0.07, 3200, 2600, 0.9); tone(124, 0, 0.17, 0.05, 'sawtooth', 119); for (let i = 0; i < 3; i++) air(Math.random() * 0.14, 0.018, 0.16, 2400 + Math.random() * 2600, 1700, 2); } },
  pump() { if (ready()) { tone(58, 0, 0.3, 0.13, 'triangle', 56); tone(116, 0, 0.3, 0.028, 'sawtooth', 113); air(0, 0.3, 0.035, 420, 520, 0.8); } },
  drip(up) { if (ready()) { const f = 520 + up * 620 + Math.random() * 380; tone(f, 0, 0.045, 0.05, 'sine', f * 1.5); air(0, 0.1, 0.028, 1500 + up * 900, 1900 + up * 900, 1.2); } }, // 잔이 차오를수록 소리가 높아진다
  pour(up) { if (ready()) { air(0, 0.2, 0.085, 800 + up * 900, 1000 + up * 1100, 0.9); const f = 420 + up * 500 + Math.random() * 300; tone(f, 0, 0.05, 0.035, 'sine', f * 1.4); } },
  steam() { if (ready()) { air(0, 0.24, 0.11, 5200, 6100, 0.5); air(0, 0.24, 0.035, 2300, 2700, 1.4); } },
  ice() { if (ready()) { const f = 2300 + Math.random() * 1100; tone(f, 0, 0.11, 0.1, 'triangle', f * 0.94); tone(f * 1.52, 0.03, 0.08, 0.05, 'triangle'); air(0, 0.025, 0.12, 5200, 3600, 1.2); } },
  done() { if (ready()) [[1047, 0], [1319, 0.11], [1568, 0.22]].forEach(([f, t]) => { tone(f, t, 0.5, 0.11); tone(f * 2, t, 0.24, 0.028); }); },
  sip() { if (ready()) { air(0, 0.3, 0.1, 700, 2100, 1.6); air(0.05, 0.2, 0.05, 2600, 4200, 2); tone(210, 0.42, 0.09, 0.07, 'sine', 120); } },
};

// 커피 한 잔 내리는 판
class Brew {
  act = 'brew';
  constructor(mod, cafe) { Object.assign(this, { mod, sim: mod.sim, cafe }); }
  start() { const { last } = this.mod; Object.assign(this, { q: order(last.kind, last.ice), hold: false, up: null, n: 0, beat: 0, say: '', sid: 0, turn: [0, 0], E: null }); this.mod.clear(); this.fresh(); const o = this.out(); this.sim.place(...o); this.ui(); }
  stop() { this.d?.free(); this.d = null; this.q = null; }
  out() { const p = this.mod.world(SPOT.A[0], 0, 1.42), q = this.mod.world(SPOT.A[0] + 0.25, 0, 0); return [p.x, p.y, p.z, Math.atan2(q.x - p.x, -(q.z - p.z)), -0.12]; }
  title() { return '스카이라운지 무인 카페'; }
  fresh() { this.d?.free(); this.d = new Drink(this.q.kind, this.q.ice); this.d.o.visible = false; this.cafe.root.add(this.d.o); } // 메뉴를 바꾸면 잔도 바뀐다
  ui() {
    const { q } = this, k = now(q), [go, tip, busy] = SAY[k], two = !!MENU[q.kind][1], pickOpt = k === 'cup' && !q.on;
    set({ fun: { name: '무인 카페', main: title(q.kind, q.ice), tip, say: this.say, id: this.sid, b: pickOpt ? (two ? 318 : 252) : k === 'grind' ? 246 : 178, note: '카페와 커피 기계는 놀이용으로 꾸민 거예요.',
      opts: pickOpt ? [['메뉴', Object.entries(MENU).map(([id, [n]]) => [id, n]), q.kind], ...(two ? [['온도', [['hot', '따뜻하게'], ['ice', '차갑게']], q.ice ? 'ice' : 'hot']] : [])] : [], btns: [k === 'grind' ? ['go', go, 'beat'] : ['go', q.on ? busy : go, '', q.on]] } });
  }
  tap(id, e) {
    const { q } = this; if (!q || this.up != null || this.sim.still()) return; if (id === '메뉴' || id === '온도') { pick(q, id === '메뉴' ? { kind: e } : { ice: e === 'ice' }); this.mod.last = { kind: q.kind, ice: q.ice }; this.fresh(); return this.ui(); } if (id !== 'go') return;
    const k = now(q); if (q.on && k !== 'grind') return; if (e?.type === 'pointerdown') { this.hold = true; const off = () => { this.hold = false; removeEventListener('pointerup', off); removeEventListener('pointercancel', off); }; addEventListener('pointerup', off); addEventListener('pointercancel', off); }
    this.say = ''; if (press(q)) { this.up = 0; fx.put(); } this.ui();
  }
  key(c) { if (c !== 'Space' && c !== 'KeyE') return false; this.tap('go'); return true; }
  drag(dx, dy) { this.turn = [clamp(this.turn[0] + dx * 0.9, -0.55, 0.55), clamp(this.turn[1] + dy * 0.6, -0.12, 0.34)]; } // 기계를 이리저리 둘러본다
  tick(dt) {
    const { q, sim, cafe } = this; sim.pose(false); if (!q) return; const k = now(q), p0 = q.t / (STEP[k] || 1), hold = this.hold || sim.keys.has('Space') || sim.keys.has('KeyE'), going = k === 'grind' ? q.on && (hold || q.push > 0) : q.on, still = sim.still(), was = Math.floor(q.in.ice), done = still ? undefined : tick(q, dt, hold);
    if (!still) this.noise(k, going, p0, dt, was); if (sim.rings[0]) { const p = k === 'grind' ? p0 : 1; sim.rings[0].style.transform = `scale(${1.55 - 0.55 * p})`; sim.rings[0].style.opacity = k === 'grind' && q.on ? 0.95 : 0; }
    if (done) { if (done === 'cup') fx.put(); this.say = SAY[done][3]; this.sid++; if (now(q) === 'take') { this.d.done = true; fx.done(); this.say = '완성!'; } this.beat = 0; this.ui(); }
    cafe.show(q, this.d, sim.t, dt, going && !still && !done && k === 'grind');
    if (this.up != null) { this.up += dt / 0.55; const e = S(this.up, 0, 1); this.d.o.position.y += e * 0.2; this.d.o.position.z += e * 0.3; this.d.shade.visible = false; if (this.up >= 1 && !sim.busy) { const d = this.d; this.d = null; this.mod.hold(d); sim.setView('walk'); sim.face += 0.85; } } // 살짝 돌아서서 손에 든 잔이 보이게 한다
  }
  noise(k, going, p, dt, was) { // 진행하는 동안 짧은 소리를 이어 붙인다
    const q = this.q; if (k === 'ice') { if (Math.floor(q.in.ice + 1e-6) > was) fx.ice(); return; } if (!going || (this.beat -= dt) > 0) return; this.beat = { grind: 0.13, brew: 0.12, water: 0.12, milk: 0.14 }[k] || 1; if (k === 'grind') fx.grind(); if (k === 'brew') { if (this.n++ % 2 === 0) fx.pump(); if (p > 0.1) fx.drip(p); } if ((k === 'water' || k === 'milk') && p > 0.2) { fx.pour(p); if (k === 'milk' && !q.ice) fx.steam(); }
  }
  eye(c, dt, fit) {
    const { sim, q } = this, k = now(q), [e, l, f] = SHOT[q.on || k === 'cup' || k === 'grind' || k === 'take' ? k : plan(q.kind, q.ice)[q.i - 1] === 'cup' ? 'grind' : k], x = q.i ? this.d?.o.position.x ?? SPOT.A[0] : SPOT.A[0]; sim.actor.root.visible = false;
    const E = new V3(x + e[0], e[1], e[2]), L = new V3(x + l[0], l[1], l[2]), o = E.clone().sub(L).applyAxisAngle(new V3(0, 1, 0), this.turn[0]); o.y += this.turn[1]; if (this.d?.s.h < 0.08 && k !== 'cup' && k !== 'grind') o.multiplyScalar(0.8); E.copy(L).add(o); const m = this.E && !sim.calm ? near(3.6, dt) : 1; if (!this.E) Object.assign(this, { E: E.clone(), L: L.clone(), F: f }); this.E.lerp(E, m); this.L.lerp(L, m); this.F += (f - this.F) * m; c.position.copy(this.cafe.root.localToWorld(this.E.clone())); c.lookAt(this.cafe.root.localToWorld(this.L.clone())); return fit(this.F);
  }
}

export default class Cafe {
  static glyphs = GLYPHS;
  constructor(sim) {
    Object.assign(this, { sim, d: null, v: 0, t: 9, last: { kind: 'americano', ice: false }, list: [] }); sim.cup = null; sim.scene.add(sim.cam); // 1인칭에서는 잔을 카메라에 붙인다
    this.make = { p: [0, 0, 0], r: 1.9, text: '커피 내리기', aim: () => this.spot, act: () => { const c = sim.unit?.cafe; if (c) sim.begin(new Brew(this, c)); } };
    this.back = { p: [0, 0, 0], r: 2.5, text: () => (sim.cup?.left ? '컵 반납하기' : '다 마신 컵 반납하기'), aim: () => this.bin, act: () => this.giveBack() };
    this.more = { p: [0, 0, 0], r: 2, text: () => (sim.cup?.n === sim.cup?.all ? `${sim.cup?.name} 마시기` : '한 모금 더 마시기'), aim: () => this.ahead, act: () => sim.cup?.sip() }; this.ahead = [0, 0, 0];
  }
  world(x, y, z) { return this.at.root.localToWorld(new V3(x, y, z)); }
  items() {
    const { sim, list } = this, c = sim.unit?.cafe; list.length = 0; if (c) { if (c !== this.at) { this.at = c; this.old?.free(); this.old = null; this.make.p = this.world(SPOT.A[0], 0, 1.35).toArray(); this.spot = this.world(SPOT.A[0], 0, 0.3).toArray(); this.back.p = this.world(SPOT.back[0] + 0.3, 0, 1.1).toArray(); this.bin = this.world(SPOT.back[0], 0, 0.3).toArray(); } list.push(sim.cup ? this.back : this.make); }
    if (sim.cup?.left) { const x = Math.sin(sim.yaw), z = -Math.cos(sim.yaw), p = sim.p; this.more.p = [p.x + x * 1.95, p.y, p.z + z * 1.95]; this.ahead = [p.x + x, p.y, p.z + z]; list.push(this.more); } // 가까운 문이나 버튼이 있으면 그쪽이 먼저 뽑히게 멀찍이 둔다
    return list;
  }
  // ── 들고 다니기 ──
  hold(d) { this.clear(); this.d = d; this.v = 0; this.t = 9; const h = held(d.kind), { sim } = this; sim.cup = { name: d.name, ...h, sip: () => this.sip() }; d.o.removeFromParent(); toast(`${d.name} 완성! 들고 다니며 마셔요`, 4200); }
  sip() { const c = this.sim.cup; if (!c || this.t < 1.1 || !drink(c)) return false; this.t = 0; fx.sip(); if (!c.left) toast(this.sim.unit?.cafe ? '다 마셨어요. 컵은 카페에 반납해 주세요' : '다 마셨어요!'); return true; }
  giveBack() { const { d, sim } = this; if (!d) return; this.d = null; this.clear(); this.old?.free(); this.old = d; this.at.root.add(d.o); d.o.position.set(...SPOT.back); d.o.rotation.set(0, 0.6, 0); d.o.scale.setScalar(1); d.o.visible = d.shade.visible = true; fx.put(); toast('컵을 반납했어요. 고마워요!'); }
  clear() { this.d?.free(); this.d = null; this.sim.cup = null; if (this.arm) dispose(this.arm); this.arm = null; }
  frame(dt) {
    const { sim } = this, f = sim.fun; if (!(f instanceof Brew)) sim.unit?.cafe?.show(null, null, sim.t, dt); this.old?.tick(sim.t); if (!sim.cup || !this.d) return;
    if (sim.play || sim.round || (f && !sim.unit?.cafe) || (!sim.cup.left && this.t > 2.4 && !sim.unit?.cafe)) return this.clear(); // 다른 놀이를 시작하거나, 라운지 밖에서 다 마시면 내려놓는다
    this.t += dt; const { d } = this, a = sim.actor, s = get(), fp = s.view === 'walk' ? s.fp && sim.fpk > 0.9 : !!f?.fp && !(f.k < 0.9), live = this.t < 1.1, to = S(this.t, 0, 0.35) * (1 - S(this.t, 0.75, 1.1)), l = sim.cup.left, was = l + 1 / sim.cup.all; this.v = to; if (live || this.live) d.show(d.in, live ? was + (l - was) * S(this.t, 0.3, 0.8) : l); this.live = live; d.shade.visible = false; d.tick(sim.t);
    if (this.arm) this.arm.visible = fp; if (fp) { const { o } = d, k = 0.6, bob = Math.sin(sim.ph) * sim.gait * 0.003, half = Math.tan((sim.cam.fov * Math.PI) / 360) * 0.22, low = half * (sim.cam.aspect < 1 ? 0.46 : 0.62); if (o.parent !== sim.cam) sim.cam.add(o); if (this.arm?.who !== a) { if (this.arm) dispose(this.arm); this.arm = arm(a.c, d.s); this.arm.who = a; sim.cam.add(this.arm); } o.scale.setScalar(k); o.position.set(Math.min(0.1, half * sim.cam.aspect * 0.62) * (1 - to), -low + (low + 0.008 - d.s.h * k) * to + bob, -0.22 + 0.075 * to); o.rotation.set(0.7 * to, 0, 0); o.visible = true; this.arm.scale.setScalar(k); this.arm.position.copy(o.position); this.arm.rotation.copy(o.rotation); }
    else { const { o } = d; if (o.parent !== sim.scene) sim.scene.add(o); o.scale.setScalar(a.c.pet ? 0.85 : 1.25); a.cup(to, o); o.visible = a.root.visible && sim.thin > 0.4; }
  }
}
