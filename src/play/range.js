// 골프연습장 열 번 치기와 퍼팅존. 스윙과 게이지, 공이 날고 구르는 계산은 스크린골프(round.js, golf.js) 것을 그대로 쓰고 표적과 점수, 카메라만 다르다
// 방은 world/range.js, 화면은 Golf.jsx. 표적 거리와 점수, 컵 자리는 모두 연출
import * as THREE from 'three';
import * as C from '../data/club.js';
import * as G from '../golf.js';
import { Round } from '../round.js';
import { heading } from '../world/core.js';
import { reach } from '../world/actor.js';
import { blocked } from '../world/physics.js';
import { sound } from '../sound.js';

const V = THREE.Vector3, { abs, atan, atan2, cos, exp, hypot, max, min, sin, tan, PI } = Math, rad = PI / 180, clamp = (v, a, b) => min(b, max(a, v)), S = THREE.MathUtils.smoothstep;
const saved = () => { try { return JSON.parse(localStorage.getItem('wangsuk-range')) || {}; } catch { return {}; } }, save = (k, v) => { try { localStorage.setItem('wangsuk-range', JSON.stringify({ ...saved(), [k]: v })); } catch { /* 저장을 막아 둔 브라우저 */ } }; // 이 기기에만 남는 기록

// 연습장: 들판에 놓인 세 표적을 번갈아 열 번. 화면 속은 스크린골프처럼 공을 따라간다
class Drive extends Round {
  sit(i) { const { v, back, w, h, y } = C.ROW, u = C.BAYS[i]; this.T = { at: [u, v], s: -1, scr: { v: back, w, h, y }, room: this.sim.club.range.bays[i] }; this.out = [[u, C.ROW.out], [0, -1]]; return this; }
  get name() { return `${this.hole + 1}번째 공`; }
  get Q() { return G.YARD; }
  get stand() { return [7, 10]; } // 바닥에 그린 표적이 넓게 보이게 높은 데서 내려다본다
  start() { this.miss = null; super.start(); this.old = saved().range; }
  tee(i) {
    const c = this.course; if (!this.F || c.F !== this.F) { this.F = c.load(G.YARD); G.MARKS.forEach(([x, d], k) => [...G.RINGS].reverse().forEach(([r], j) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r * G.FAR[k], 48).rotateX(-PI / 2), PAINT[j]); o.position.set(x, 0.004, -d); o.renderOrder = j; c.root.add(o); })); }
    this.hole = i; this.F.pin = G.MARKS[G.TURNS[i]]; c.pin.position.copy(c.at(...this.F.pin)); this.wind = [0, 0]; c.cloth.rotation.y = 0; this.b = G.ball(this.F); this.n = 0; this.address();
  }
  get gap() { const m = 2 + G.FAR[G.TURNS[this.hole]] * 0.08; return [m, max(11, m)]; } // 공이 멈췄을 때 표적의 동그라미가 다 보이게
  words(now) { return { to: '표적까지', lie: '바람 없음', wind: null, note: '표적 거리와 점수는 놀이용으로 꾸민 거예요.', top: [['표적', `${G.FAR[G.TURNS[this.hole]]}m`], ['공', `${min(G.TURNS.length, this.hole + 1)}/${G.TURNS.length}`], ['점수', `${this.sum}점`]] }; }
  settle() {
    const { b, F } = this, D = G.left(F, b), n = b.end === 'in' ? 10 : G.points(G.FAR[G.TURNS[this.hole]], D); this.card = [...this.card, n]; this.miss = min(this.miss ?? 1e9, D); this.over = true; this.bad = !n; if (b.end === 'in') sound.cup(); if (n > 5) sound.clap(n === 10 ? 2 : 1);
    this.say = b.end === 'in' ? '깃발에 쏙! 10점' : n ? `${n}점!` : '표적 밖이에요'; this.sub = b.end === 'in' ? `${G.FAR[G.TURNS[this.hole]]}m 표적 한가운데예요` : `${Math.round(hypot(b.x, b.d))}m 갔고, 표적에서 ${D < 10 ? D.toFixed(1) : Math.round(D)}m 떨어졌어요`; this.rest = 1.9; this.go('stop');
  }
  next() { if (this.hole + 1 >= G.TURNS.length) return this.finish(); this.rewind(); this.tee(this.hole + 1); this.show(); }
  finish() {
    const n = this.sum, old = this.old, first = old == null || n > old; this.ph = 'end'; if (first) { save('range', n); this.old = n; sound.clap(2); } const at = (k) => this.card.filter((_, i) => G.TURNS[i] === k);
    this.show({ end: true, rank: this.sim.rec.log('range', n), first: first && old != null, res: ['골프연습장 공 10개', `${n}점`, first && old != null ? '새 기록이에요!' : `내 최고 기록 ${this.old}점`, G.FAR.map((m, k) => [`${m}m 표적`, `${at(k).reduce((a, c) => a + c, 0)}점`, `${at(k).filter(Boolean).length}/${at(k).length} 맞힘`]), `표적에 가장 가까웠던 공 ${this.miss.toFixed(1)}m`] });
  }
}
const PAINT = [['#d6ecab', 0.55], ['#eff7da', 0.6], ['#ffffff', 0.75], ['#e2472f', 0.85]].map(([color, opacity], j) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 - j, polygonOffsetUnits: -4 - 4 * j })); // 표적의 동그라미: 바깥부터 안쪽으로

// 퍼팅존: 방 안의 진짜 그린에서 컵 셋을 차례로. 공이 멈춘 자리까지 걸어가 이어서 친다
class Putt extends Round {
  constructor(sim) { super(sim); this.room = sim.club.range.green; this.F = this.room.F; this.out = [[7.1, -24.1], [0.25, -1]]; this.cam = null; }
  get name() { return `${this.hole + 1}번 컵`; }
  start() { Object.assign(this, { card: [], z: 0, m: 1, full: false, hold: 0, sp: 0, tip: [2, 2], ph0: 0 }); this.old = saved().putt; this.tee(0); this.show(); }
  stop() { this.room.rest(); }
  tee(i) { this.hole = i; this.F.pin = G.CUPS[i].pin; this.wind = [0, 0]; this.b = G.ball(this.F, ...G.CUPS[i].from); this.n = 0; this.cam = null; this.address(); }
  address() {
    super.address(); this.scale = [2, 4, 8].find((v) => v >= this.D * 1.35) || 12; this.at = this.foot(this.b, this.dir); const q = G.read(this.F, this.b), a = (q.dir - this.dir) / rad, k = q.dist / this.D;
    this.word = `${abs(a) < 1.2 ? '똑바로' : `${a < 0 ? '왼쪽' : '오른쪽'}으로 ${abs(a) < 7 ? '조금' : '많이'}`}${k > 1.14 ? ', 조금 세게' : ''}`;
  }
  // 공 앞에 서는 자리 [u, v, 발 높이, 도는 각도]
  foot(b, dir) { const r = reach(this.sim.actor.k, true), x = b.x - r * cos(dir), d = b.d + r * sin(dir); return [x, -d, this.F.at(x, d)[0], PI / 2 - dir]; }
  sight() { this.path = null; this.pts = this.guess(); if (this.ph === 'aim') this.at = this.foot(this.b, this.dir); this.sim.p.copy(this.world(this.at[0], this.at[2], this.at[1])); }
  world(u, y, v) { const [x, z] = C.toWorld(u, v); return new V(x, C.Y + y, z); }
  clear() { this.pts = null; }
  enter() { this.cam = null; }
  mark(t) { this.room.tag.say(t); }
  words(now) { return { to: '컵까지', lie: this.word, wind: null, flat: true, note: '그린 모양과 컵 자리는 놀이용으로 꾸민 거예요.', top: [['컵', `${this.hole + 1}/${G.CUPS.length}`], ['이번 컵', now ? `${this.n + 1}타째` : `${this.n}타`], ['합계', `${this.sum + (this.ph === 'end' ? 0 : this.n)}타`]] }; }
  tick(dt) { if (!this.sim.still()) this.step(dt); this.pose(dt); this.hud(); }
  settle() {
    const { b, F } = this, D = G.left(F, b), past = cos(G.face(b, F.pin) - this.dir) < 0, one = this.n === 1; this.over = b.end === 'in'; this.bad = false; this.sub = '';
    if (this.over) { sound.cup(); sound.clap(one ? 2 : 1); this.say = one ? '한 번에 쏙!' : `${this.n}번 만에 쏙!`; } else if (this.n >= G.TRIES) { this.over = this.bad = true; this.n++; this.say = '다음 기회에!'; this.sub = `한 컵에 ${G.TRIES}번까지예요. 한 타 더하고 넘어갈게요`; } else {
      const [u0, v0, u1, v1] = C.GREEN, m = D > 2.5 ? 1.35 : 0.9; this.lay = [clamp(b.x, u0 + m, u1 - m), clamp(b.d, m - v1, -v0 - m)]; this.say = past ? `컵을 ${D.toFixed(1)}m 지나갔어요` : `컵까지 ${D.toFixed(1)}m 남았어요`; if (hypot(this.lay[0] - b.x, this.lay[1] - b.d) > 0.02) this.sub = '벽에 붙어서 조금 떼어 놓을게요'; // 벽에 바짝 붙으면 설 자리가 없다
    }
    this.rest = this.over ? 2.1 : 1; this.go('stop');
  }
  next() {
    if (this.over) { this.card = [...this.card, this.n]; if (this.hole + 1 >= G.CUPS.length) return this.finish(); return this.move(this.hole + 1); }
    this.b = G.ball(this.F, ...this.lay); const to = this.foot(this.b, G.face(this.b, this.F.pin)); this.way2 = [this.at, to, clamp(hypot(to[0] - this.at[0], to[1] - this.at[1]) / 1.7, 0.45, 3.2)]; this.ph = 'walk'; this.t = 0; this.show();
  }
  step(dt) { super.step(dt); if (this.ph === 'walk' && this.t > this.way2[2]) { this.address(); this.show(); } }
  skip() { if (this.ph === 'walk') this.t = 99; else super.skip(); }
  finish() {
    const n = this.sum, old = this.old, first = old == null || n < old; this.ph = 'end'; if (first) { save('putt', n); this.old = n; sound.clap(2); }
    this.show({ end: true, rank: this.sim.rec.log('putt', n), first: first && old != null, res: ['퍼팅존 컵 3개', `${n}타`, first && old != null ? '새 기록이에요!' : `내 최저 기록 ${this.old}타`, this.card.map((k, i) => [`${i + 1}번 컵`, `${k}타`, k === 1 ? '한 번에!' : k > G.TRIES ? '아쉬워요' : '성공!'])] });
  }
  // 공 뒤에서 컵 쪽을 본다. 공부터 깃발과 머리 끝까지 다 들어오게 시야각을 맞춘다. 벽에 막혀 물러설 자리가 없으면 공 둘레로 돌아서서 공과 컵이 가장 잘 들어오는 데를 고른다
  eye(c, dt) {
    const { b, F, sim } = this, { w, h, pad } = sim, walk = this.ph === 'walk', roll = this.ph === 'fly' || (this.ph === 'stop' && !this.over), dir = walk ? G.face(b, F.pin) : this.dir, want = roll ? 2 : 2.35, spaces = sim.spaces(), [px, pd] = F.pin, [u0, v0, u1, v1] = C.GREEN, [gu, gv, gy] = walk ? this.way2[1] : this.at;
    const vh = 1 - ((pad.t || 0) + (pad.b || 0)) / h, vw = (w - (pad.l || 0) - (pad.r || 0)) / h, wrap = (a) => atan2(sin(a), cos(a));
    const from = (a) => { // 공 뒤에서 오른쪽으로 a만큼 돌아간 자리. need는 다 담는 데 드는 시야각(작을수록 좋은 자리)
      const s = sin(dir - a), o = cos(dir - a), put = (r) => new V(b.x - s * r + cos(dir) * 0.06, min(C.H - 0.22, b.y + 1.5 + (want - r) * 0.42), o * r - b.d + sin(dir) * 0.06); let r = 0.3; for (; r < want; r += 0.1) { const q = put(r + 0.1), p = this.world(q.x, q.y, q.z); if (blocked(spaces, p.x, p.y, p.z, 0.2)) break; }
      const p = put(min(r, want)); p.x = clamp(p.x, u0 + 0.2, u1 - 0.2); p.z = clamp(p.z, v0 + 0.2, p.x > C.LOBBY[2] - 0.2 ? v1 - 0.2 : v1 + 1.8);
      const see = (x, z) => [hypot(x - p.x, z - p.z), atan2(x - p.x, p.z - z)], [B, hb] = see(b.x, -b.d), [L, hc] = see(px, -pd), [M, hm] = see(gu, gv), gap = a ? wrap(hc - hb) : 0, hid = !roll && [[B, hb], [L, hc]].some(([q, k]) => M < q && abs(wrap(hm - k)) * M < 0.36); // 사람이 공이나 컵을 가리는지
      const low = atan2(p.y - b.y, B) + 0.07, top = min(atan2(p.y - b.y - 1.2, a ? L : B + (cos(G.face(b, F.pin) - dir) > 0 ? clamp(G.left(F, b), 0.4, 6) : 1)), roll ? 9 : atan2(p.y - gy - sim.actor.k * 0.95, B)) - 0.05;
      const yaw = a ? hb + gap / 2 : dir, m = (low + top) / 2, half = (e) => { const f = cos(e) * cos(gap / 2), z = sin(e) * sin(m) + f * cos(m); return z < 0.05 ? 20 : max(abs(f * sin(m) - sin(e) * cos(m)) / z / vh, (abs(cos(e) * sin(gap / 2)) / z + 0.06) / vw); }; // 화면 한가운데서 그 점까지의 거리
      const need = (2 * atan(max(half(low), half(top)))) / rad, fov = clamp(need, 38, 88), mid = max(m, low - atan(tan((fov * rad) / 2) * vh)); // 다 못 담으면 깃발 끝보다 공이 먼저다
      return { a, need: need + abs(a) * 10 + (hid ? 40 : 0), view: [p, new V(p.x + sin(yaw) * 3 * cos(mid), p.y - 3 * sin(mid), p.z - cos(yaw) * 3 * cos(mid)), fov] };
    };
    const still = walk || this.ph === 'aim'; let best = from(still ? 0 : this.turn || 0); if (best.need > 70) for (const a of [0, 0.3, 0.6, 0.9, 1.2, 1.5, -0.3, -0.6, -0.9]) { const q = from(a); if (q.need < best.need - (still ? 0 : 8)) best = q; } this.turn = best.a;
    const [p, to, fov] = best.view, k = !this.cam || sim.calm ? 1 : 1 - exp(-(this.ph === 'aim' ? 7 : walk ? 5 : 2.4) * dt); this.cam ||= [p, to, fov]; this.cam[0].lerp(p, k); this.cam[1].lerp(to, k); this.cam[2] += (fov - this.cam[2]) * k; const [q, t] = this.cam; c.up.set(0, 1, 0); c.position.copy(this.world(q.x, q.y, q.z)); c.lookAt(this.world(t.x, t.y, t.z)); return this.cam[2];
  }
  arc() { return /move|end/.test(this.ph) ? this.last : (this.last = super.arc()); } // 컵을 바꾸거나 끝났을 때는 치고 난 자세 그대로
  pose(dt) {
    const a = this.sim.actor, o = a.root, walk = this.ph === 'walk'; let [u, v, y, ry] = this.at, k = 0; if (walk) { // 다음 자리로 걸어간다
      const [p, q, len] = this.way2, n = (x, z, t) => x + atan2(sin(z - x), cos(z - x)) * t, go = atan2(q[0] - p[0], q[1] - p[1]); k = clamp(this.t / len, 0, 1); const e = S(k, 0, 1); u = p[0] + (q[0] - p[0]) * e; v = p[1] + (q[1] - p[1]) * e; y = this.F.at(u, -v)[0]; ry = k < 0.8 ? n(p[3], go, S(k, 0, 0.18)) : n(go, q[3], S(k, 0.8, 1));
    }
    o.position.copy(this.sim.p.copy(this.world(u, y, v))); o.rotation.set(0, ry - C.W.r, 0); if (walk) { this.ph0 += dt * 7.5; a.move(this.ph0, min(1, 5 * k, 5 * (1 - k)) * 0.8, false, this.sim.t); } this.room.stick(2, a, walk ? null : a.swing(...this.arc(), true), u, v, ry, y); // 네발 친구는 swing이 몸을 세우니 자리를 먼저 잡는다
  }
  paint() {
    const { room: R, b, F, sim } = this, eye = R.loc.worldToLocal(sim.cam.position.clone()), sunk = b.end === 'in' && this.ph !== 'fly', r = 0.0214 * max(1, eye.distanceTo(new V(b.x, b.y, -b.d)) * 0.24), aim = this.playing, [px, pd] = F.pin; R.ball.scale.setScalar(r / 0.0214); R.ball.visible = !(sunk && this.t > 0.22); R.ball.position.set(b.x, b.y + r - (sunk ? this.t * 0.6 : 0), -b.d); R.drop.visible = !sunk; R.drop.scale.setScalar(r * 1.4); R.drop.position.set(b.x, b.y + 0.004, -b.d);
    R.un.uGrid.value += ((aim ? 1 : this.ph === 'fly' ? 0.45 : 0) - R.un.uGrid.value) * 0.12; R.tag.visible = this.ph !== 'end' && !sunk; R.tag.position.set(px, F.at(px, pd)[0] + 1, -pd); const n0 = aim ? 0.75 : 1.3, near = S(eye.distanceTo(R.loc.worldToLocal(sim.actor.root.position.clone()).add(new V(0, sim.actor.k * 0.8, 0))), n0, n0 + 0.55); sim.actor.fade(near); sim.actor.root.visible = near > 0.03; if (near < 0.6) R.stick(2, sim.actor, null); // 공을 따라가다 사람 옆을 지날 때는 사람을 지운다
    if (aim && this.pts) R.line.trace(this.pts, eye, 0.0032); else if (this.path && this.ph !== 'walk') R.line.trace(this.path, eye, 0.0018); else R.line.visible = false; return false;
  }
}

export default class Range {
  static glyphs = '실내골프연습장퍼팅존번타석 ·0123456789.m';
  constructor(sim) {
    const at = (u, v, r, text, act) => { const [x, z] = C.toWorld(u, v); return { p: [x, C.Y, z], r, text, act }; }, putt = () => sim.golf((this.putt ||= new Putt(sim)));
    this.sim = sim; this.list = [...C.BAYS.flatMap((u, i) => (C.TAKEN.includes(i) ? [] : [at(u, C.ROW.v + 0.7, 2, '골프 연습하기', () => sim.golf((this.drive ||= new Drive(sim)).sit(i)))])), at(7.4, -26, 2.2, '퍼팅하기', putt), at(11, -27.4, 2.4, '퍼팅하기', putt)];
    this.go = { range: () => { const [x, z] = C.toWorld(C.BAYS[2], C.ROW.out); sim.closeUnit(); sim.area = 'club'; sim.place(x, C.Y, z, heading(C.W, 0, -1)); } };
  }
  items(area) { return area === 'club' ? this.list : null; }
}
