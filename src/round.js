// 스크린골프 한 판. 방에서 겨누고 치면 화면 속으로 들어가 공을 따라가고, 공이 멈추면 다음 자리로 옮겨 방으로 나온다
// 규칙은 golf.js, 코스 그림은 world/course.js, 방과 골프채는 world/club.js, 버튼은 Golf.jsx. 골프연습장과 퍼팅존(play/range.js)은 이것을 물려받아 표적과 점수, 카메라만 바꾼다
import * as THREE from 'three';
import * as G from './golf.js';
import * as C from './data/club.js';
import { Course, FOV } from './world/course.js';
import { reach } from './world/actor.js';
import { LOW } from './world/kit.js';
import { set } from './store.js';
import { sound } from './sound.js';

const V = THREE.Vector3, { abs, sin, cos, tan, atan, atan2, exp, min, max, hypot, PI } = Math, rad = PI / 180, S = THREE.MathUtils.smoothstep, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => min(b, max(a, v)), ease = (t) => t * t * t * (t * (t * 6 - 15) + 10), turn = (a) => atan2(sin(a), cos(a));
const UP = 1.15, LATE = 0.16, SHARP = 0.04, NUDGE = 0.007; // 게이지가 끝까지 차는 시간, 임팩트를 기다려 주는 시간, 딱 맞은 것으로 치는 시간(초), 한 번 눌러 돌리는 각도
const records = () => { try { return JSON.parse(localStorage.getItem('wangsuk-golf')) || {}; } catch { return {}; } }; // 이 기기에만 남는 기록

export class Round {
  constructor(sim) { this.sim = sim; this.tmp = new THREE.Camera(); this.to = new V(); this.T = { at: C.TEE, s: 1, scr: C.SCREEN, room: sim.club.golf }; this.out = [C.BACK, [0, 1]]; } // T: 공 자리 [u, v], 치는 쪽(v 방향), 화면, 방의 물건. out: 끝내고 설 자리와 바라볼 쪽
  get course() { return (this.sim.course ||= new Course(this.sim.r)); } // 화면 속 하늘과 땅은 처음 칠 때 한 번만 만들어 연습장과 같이 쓴다
  get name() { return `${this.hole + 1}번 홀`; }
  get Q() { return G.HOLES[this.hole]; }
  spot(a, b) { const { at: [u, v], s } = this.T; return [u + s * a, v + s * b]; } // 공에서 사람 쪽으로 a, 치는 쪽으로 b
  start() {
    const S = this.sim, [x, z] = C.toWorld(...this.spot(1, 0)); S.p.set(x, C.Y, z); S.vis = C.Y + 0.02; Object.assign(this, { card: [], far: 0, z: 0, m: 1, full: false, hold: 0, sp: 0, tip: [2, 2], sd: null, old: records() }); this.tee(0); this.show();
  }
  stop() { const { at: [u, v], room: g } = this.T; g.stick(0, null, null); g.show(null); g.ball.visible = true; g.ball.position.set(u, 0.047, v); }
  tee(i) { const s = 0.5 + Math.random() * 3.5, a = Math.random() * 2 * PI; this.hole = i; this.F = this.course.load(i); this.wind = [sin(a) * s, cos(a) * s]; this.course.cloth.rotation.y = atan2(this.wind[1], this.wind[0]); this.b = G.ball(this.F); this.n = 0; this.next0 = null; this.address(); }
  // 공 앞에 선다: 클럽과 방향은 추천대로 맞춰 두고, 사람이 바꿀 수 있다
  address() {
    const { F, b } = this, q = G.plan(F, b), P = G.PUTT; Object.assign(this, { lie: q.lie, k: q.k, dir: G.face(b, q.to), D: G.left(F, b), off: null, pow: 0, whoosh: false, over: false, say: '', sub: '', ph: 'aim', t: 0, turned: 9 }); this.aimed = this.dir; this.scale = G.scale(this.D);
    const from = { tee: 0, fairway: 1, fringe: 1, rough: 3, sand: 4 }[q.lie] ?? P; this.list = Array.from({ length: P - from + (q.lie === 'fringe' || q.lie === 'green') }, (_, j) => from + j); this.sight();
  }
  get putt() { return this.k === G.PUTT; }
  get playing() { return this.ph === 'aim' || this.ph === 'up' || this.ph === 'down'; } // 타석에서 치는 중
  get range() { return this.putt ? this.scale : G.reach(this.k, this.lie); } // 게이지가 끝까지 찼을 때의 거리
  // 퍼팅 예상 선. 홀을 조금 지나갈 세기로 굴려 본 길의 70%까지만
  guess() { const { b, F } = this, q = G.hit({ ...b }, this.k, this.D + 0.35, this.dir), at = (o) => new V(o.x, F.at(o.x, o.d)[0] + 0.03, -o.d), l = [at(b)]; for (let i = 1; !q.end && i < 4000; i++) { G.tick(q, F); if (i % 12 === 0) l.push(at(q)); } return l.slice(0, Math.ceil(l.length * 0.7)); }
  get stand() { return this.putt ? [1.6, 1.4] : [2.6, 1.9]; } // 화면 속에서 공 뒤로 물러나고 올라가는 거리
  get gap() { return [5, 11]; } // 날아가는 공을 따라갈 때 공과의 거리(가장 가까이, 가장 멀리)
  // 지금 방향으로 볼 때 큰 화면에 보이는 모습
  sight() {
    const { b, dir, course: c, putt, D } = this, [back, up] = this.stand, s = sin(dir), o = cos(dir), p = c.at(b.x - s * back, b.d - o * back), L = putt ? max(1.1, D * 0.62) : clamp(D, 30, 170), to = c.at(b.x + s * L, b.d + o * L, putt ? 0.1 : 0.4); p.y = max(p.y, b.y) + up; this.tmp.position.copy(p); this.tmp.lookAt(to); this.dirty = true;
    const R = min(D, this.range); c.ring.visible = !putt; if (!putt) { c.ring.position.copy(c.at(b.x + s * R, b.d + o * R, 0.2)); c.ring.scale.setScalar(max(0.9, R * 0.017)); } c.line.visible = false;
    if (putt) c.line.trace(this.guess(), p, 0.0032);
    if (this.m >= 1 && !this.full) this.pose0();
  }
  pose0() { const c = this.course.cam; c.position.copy(this.tmp.position); c.quaternion.copy(this.tmp.quaternion); c.updateMatrixWorld(); this.course.shade(this.b.x + sin(this.dir) * 48, this.b.d + cos(this.dir) * 48); }
  // ── 조작 ──
  aim(s) { this.hold = s; if (s && this.ready) { this.sp = -0.28; this.spin(s * NUDGE * (this.putt ? 0.6 : 1)); } }
  spin(a) { if (!this.ready) return; this.dir = this.aimed + clamp(turn(this.dir + a - this.aimed), -1.5, 1.5); this.turned = 0; this.sight(); }
  pick(s) { if (!this.ready) return; const i = this.list.indexOf(this.k) + s; if (i < 0 || i >= this.list.length) return; this.k = this.list[i]; sound.button(); this.sight(); this.show(); }
  get ready() { return this.ph === 'aim' && this.z < 0.02 && !this.sim.still(); }
  key(c) { const s = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[c]; if (s) return this.aim(s), (this.hold = 0), true; if (c === 'ArrowUp' || c === 'KeyW') return this.pick(-1), true; if (c === 'ArrowDown' || c === 'KeyS') return this.pick(1), true; if (c === 'Space' || c === 'KeyE') return this.press(), true; }
  // 큰 버튼 하나로 스윙 시작 → 세기 → 임팩트. at: 눌린 시각. 화면에 보이던 순간으로 셈한다
  press(at = performance.now()) {
    if (this.sim.still()) return; const t = this.t - clamp((performance.now() - at) / 1000, 0, 0.08);
    if (this.ph === 'aim') { if (this.ready) { this.go('up'); sound.tick(false); } }
    else if (this.ph === 'up') { if (t > 0.1) { this.pow = clamp(t / this.rise, 0.02, 1); this.go('down'); sound.tick(false); } }
    else if (this.ph === 'down') { if (!this.putt && this.off == null && t - this.td > -0.3) this.off = t - this.td; }
    else this.skip();
  }
  skip() { if (this.ph === 'fly' && this.t > 0.6) this.fast = true; else if (this.ph === 'stop' && this.t > 0.35) this.t = 99; } // 날아가는 동안 누르면 빨리 감는다
  get rise() { return this.putt ? 1.5 : UP; }
  go(ph) { this.ph = ph; this.t = this.hold = 0; if (ph === 'down') this.td = this.putt ? 0.34 : 0.45 + 0.35 * this.pow; this.show(); }
  show(o) {
    const now = this.playing; set({ golf: { ph: this.ph, left: now ? this.D : G.left(this.F, this.b), putt: this.putt, club: G.BAG[this.k][0], full: this.range, pin: this.D / this.range, more: [this.list[0] !== this.k, this.list.at(-1) !== this.k], say: this.say, sub: this.sub, bad: this.bad, tip: this.tip[+this.putt] > 0, ...this.words(now), ...o } });
  }
  get sum() { return this.card.reduce((a, c) => a + c, 0); }
  words(now) { return { to: '홀까지', lie: G.LIE[this.lie][0], wind: hypot(...this.wind), top: [[this.name, `파${this.F.par}`], ['이번 홀', now ? `${this.n + 1}타째` : `${this.n}타`], ['합계', G.signed(this.card.reduce((a, c, i) => a + c - G.HOLES[i].par, 0))]] }; } // 화면에 쓸 글. top: 점수 카드
  // ── 진행 ──
  tick(dt) {
    const m0 = this.m; if (!this.sim.still()) {
      this.step(dt); this.m = min(1, this.m + dt / 0.75); const near = this.playing; if (this.m > 0.45) this.z = this.sim.calm ? +!near : clamp(this.z + (near ? -dt / 0.6 : this.t > 0.07 || this.ph !== 'fly' ? dt / 0.45 : 0), 0, 1);
    }
    const was = this.full; this.full = this.z >= 1; if (this.full && !was) { const c = this.course.cam; this.fov = this.f1; this.to.copy(c.position).add(new V(0, 0, -24).applyQuaternion(c.quaternion)); this.way = this.dir; this.lens = 0; }
    if (this.m < 1) this.glide(); else if (m0 < 1) this.pose0(); else if (this.full) this.follow(dt); if (!this.full) this.pose(); this.hud();
  }
  // 겨누기, 게이지, 공, 다음 차례
  step(dt) {
    const k = this.sim.keys, on = (a, b) => (k.has(a) || k.has(b) ? 1 : 0); this.t += dt; this.turned += dt; const s = this.hold || on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'); if (s && this.ready) { this.sp += dt; if (this.sp > 0) this.spin(s * dt * (this.putt ? 0.22 : 0.5) * min(1, 0.15 + this.sp)); } else this.sp = -0.28;
    if (this.ph === 'up' && this.t >= this.rise) { this.pow = 1; this.go('down'); }
    if (this.ph === 'down') { const late = this.t - this.td; if (!this.whoosh && late > -0.2) { this.whoosh = true; if (!this.putt) sound.swing(this.pow); } if (late >= 0 && (this.putt || this.off != null || late > LATE)) this.strike(); }
    else if (this.ph === 'fly') this.fly(dt); else if (this.ph === 'stop' && this.t > this.rest) this.next();
  }
  clear() { this.course.line.visible = this.course.ring.visible = false; }
  strike() {
    const { b, F } = this, o = this.off, a = o == null ? LATE : abs(o), e = this.putt || (o != null && a < SHARP) ? 0 : o == null ? 1 : min(1, 0.08 + (a - SHARP) / 0.2) * Math.sign(o); this.from = [b.x, b.d]; this.n++; this.tip[+this.putt]--; this.whoosh = false; this.fast = false; this.acc = this.c = 0; this.path = [new V(b.x, b.y + 0.03, -b.d)]; this.clear();
    G.hit(b, this.k, this.pow * this.range, this.dir, e, this.lie); sound.shot(this.kind, this.pow); navigator.vibrate?.(this.putt ? 8 : 20); this.bad = abs(e) > 0.45; this.say = this.putt ? '' : !e ? '나이스 샷!' : o == null ? '임팩트를 놓쳤어요' : !this.bad ? '좋아요' : e < 0 ? '일찍 쳐서 왼쪽으로 휘어요' : '늦게 쳐서 오른쪽으로 휘어요'; this.sub = ''; this.go('fly');
  }
  get kind() { return this.putt ? 2 : this.k < 3 ? 0 : 1; }
  fly(dt) {
    const { b, F } = this, hit = b.hit | 0, wood = b.wood, pole = b.pole; this.acc += dt * (this.fast ? 7 : b.roll ? 1.2 : 1.5); for (; this.acc > 1 / 120 && !b.end; this.acc -= 1 / 120) { G.tick(b, F, this.wind); if (++this.c % 4 === 0) this.path.push(new V(b.x, b.y + 0.03, -b.d)); }
    if ((b.hit | 0) > hit && hit < 3) sound.land(b.on); if (b.wood && !wood) sound.knock(); if (b.pole && !pole) sound.cup(true); if (b.end) this.settle();
  }
  settle() {
    const { b, F, from } = this, end = b.end, gone = hypot(b.x - from[0], b.d - from[1]), on = F.kind(b.x, b.d), tee = this.lie === 'tee'; let D = G.left(F, b); this.bad = false; this.over = end === 'in'; this.sub = '';
    if (end === 'in') { sound.cup(); }
    else if (end === 'stop') {
      if (tee && F.par > 3 && gone > this.far) this.far = gone; const m = D < 10 ? D.toFixed(1) : Math.round(D); this.say = this.putt ? `홀까지 ${m}m` : on === 'green' ? '나이스 온!' : { fairway: '페어웨이!', fringe: '그린 바로 옆이에요', rough: '러프예요', sand: '벙커에 빠졌어요', tee: '티 앞이에요' }[on]; if (!this.putt) this.sub = `${Math.round(gone)}m 갔고, 홀까지 ${m}m 남았어요`; if (on === 'green' && D < 1) { this.n++; this.over = true; this.sub = '1m 안이라 한 타 더하고 넣은 걸로 해요'; }
    } else {
      this.n++; this.bad = true; if (end === 'water') { sound.splash(); const p = this.path.findLast((q) => F.water(q.x, -q.z) > 2.6 && !/ob|water/.test(F.kind(q.x, -q.z))); this.next0 = p ? [p.x, -p.z] : from; this.say = '물에 빠졌어요'; this.sub = '벌타 하나 받고 물 앞에서 다시 쳐요'; } else { sound.miss(); this.next0 = from; this.say = 'OB예요'; this.sub = '벌타 하나 받고 같은 자리에서 다시 쳐요'; } // 물은 들어가기 전 마지막 땅, OB는 친 자리
    }
    if (end !== 'in' && this.n >= F.par * 2) { this.n = F.par * 2; this.over = true; this.bad = true; this.say = '더블파'; this.sub = '이 홀은 여기까지 칠게요'; }
    else if (this.over) { const d = this.n - F.par; this.say = `${G.named(this.n, F.par)}!`; if (d <= 0) sound.clap(d < 0 ? 2 : 1); } this.rest = this.over ? 2.8 : end === 'stop' ? 1.5 : 2.2; this.go('stop');
  }
  next() {
    if (this.over) { this.card = [...this.card, this.n]; return this.hole + 1 < G.HOLES.length ? this.move(this.hole + 1) : this.finish(); }
    if (this.next0) { this.b = G.ball(this.F, ...this.next0); this.next0 = null; } else this.b = G.ball(this.F, this.b.x, this.b.d);
    this.rewind(); this.address(); this.show();
  }
  rewind() { const c = this.course.cam; this.a = [c.position.clone(), c.quaternion.clone(), this.fov]; this.m = 0; } // 지금 보던 자리에서 다음에 칠 자리로 날아간다
  async move(i) {
    this.ph = 'move'; set({ fade: true }); await wait(300);
    if (this.sim.round === this && this.ph === 'move') { this.tee(i); this.enter(); this.show(); await wait(60); }
    if (!this.sim.busy) set({ fade: false }); // 옮기는 사이에 끝내도 흰 화면이 남지 않게. 다른 곳으로 가는 중이면 그쪽에서 걷는다
  }
  enter() { this.m = 1; this.z = 1; this.pose0(); this.fov = this.f1; this.a = [this.tmp.position.clone(), this.tmp.quaternion.clone(), this.f1]; this.m = -0.9; }
  finish() {
    const { rec } = this.sim, total = this.sum, old = this.old, first = old.best == null || total < old.best, far = Math.round(this.far), long = far > (old.far || 0); this.ph = 'end'; if (first) sound.clap(2); this.old = { best: first ? total : old.best, far: max(far, old.far || 0) };
    try { localStorage.setItem('wangsuk-golf', JSON.stringify(this.old)); } catch { /* 저장을 막아 둔 브라우저 */ } const q = rec.log('golf', total), l = rec.log('far', far); this.show({ end: true, rank: q && { ...q, say: l?.up && l.r <= 5 ? `${q.say.replace('!', '')}, 장타는 ${l.r}등!` : q.say }, first: first && old.best != null, res: [`스크린골프 ${G.HOLES.length}홀`, `${total}타`, `${G.signed(this.card.reduce((a, c, i) => a + c - G.HOLES[i].par, 0))}, ${first && old.best != null ? '새 기록이에요!' : `내 최저 기록 ${this.old.best}타`}`, this.card.map((n, i) => [`${i + 1}번 홀 파${G.HOLES[i].par}`, `${n}타`, G.named(n, G.HOLES[i].par)]), far > 0 && `가장 멀리 간 티샷 ${far}m${long && old.far > 0 ? ', 새 기록이에요!' : ''}`] });
  }
  again() { this.start(); this.show({ end: false }); }
  // ── 보이는 것 ──
  // 방 안에서 겨눌 때부터 화면에 꽉 차게 다가갈 때까지의 카메라
  eye(c, dt) {
    const { w, h, off, pad } = this.sim, tall = c.aspect < 0.8, k = ease(this.z), want = clamp((2 * atan(tan(20 * rad) / (1 - ((pad.t || 0) + (pad.b || 0)) / h))) / rad, 38, 66); if (this.playing || !this.f0) this.f0 = this.f0 && !this.full ? this.f0 + (want - this.f0) * (1 - exp(-10 * dt)) : want; const f = this.f0, // 발밑의 공부터 화면 윗단까지(위아래 40도)가 버튼에 가리지 않고 다 들어오게
      { at, scr } = this.T, L = abs(scr.v - at[1]), y = scr.y + scr.h / 2, s = min(1 / (1 + (2 * abs(off[1])) / h), scr.w / scr.h / (c.aspect * (1 + (2 * abs(off[0])) / w))), T = tan((f * rad) / 2), d = (scr.h / 2) * s / T; this.f1 = (2 * atan(tan((FOV * rad) / 2) * s)) / rad; // f1: 화면 가득 그릴 때 이어지는 시야각
    const sd = (this.sd = this.full || this.sd == null ? +this.putt : this.sd + (this.putt - this.sd) * (1 - exp(-8 * dt))); // 퍼팅할 때는 옆으로 비켜서서 머리가 예상 선을 가리지 않게
    const put = (a, b) => { const q = a.map((n, i) => n + (b[i] - n) * k), [x, z] = C.toWorld(...this.spot(q[0], q[2])); return new V(x, C.Y + q[1], z); }; c.up.set(0, 1, 0); c.position.copy(put([tall ? 0.52 - 0.47 * sd : 0.1 - 0.42 * sd, 1.52, -3.5], [0, y, L - d])); c.lookAt(put([tall ? 0.14 + 0.36 * sd : 0.1 * sd, 0.62, L], [0, y, L])); return f;
  }
  // 스윙 [뒤로 든 정도, 치고 난 뒤]. 칠 때까지는 공 앞에 서 있고, 치고 나면 끝까지 돌린다
  arc() {
    const putt = this.putt, p = this.ph === 'up' ? min(1, this.t / this.rise) : this.pow, big = putt ? 0.12 + 0.55 * p : 0.32 + 0.68 * p; let b = 0, f = 0;
    if (this.ph === 'up') b = big * S(this.t, 0, 0.32); else if (this.ph === 'down') { const q = clamp((this.t - this.td + 0.27) / 0.27, 0, 1.6); b = big * (1 - min(1, q) ** 1.7); f = max(0, q - 1) * 0.5; } else if (this.ph === 'fly' || this.ph === 'stop') f = (1 - exp(-(this.t + 0.05) * 7)) * (putt ? 0.14 + 0.5 * p : 0.34 + 0.66 * p); else if (this.ph === 'aim' && !this.sim.calm) b = 0.012 * (1 + sin(this.t * 2.2)); return [b, f];
  }
  pose() {
    const { s, scr, at, room: g } = this.T, a = this.sim.actor, putt = this.putt, p = this.spot(reach(a.k, putt), 0), [x, z] = C.toWorld(...p), ry = (-s * PI) / 2, [b, f] = this.arc(); a.root.position.set(x, C.Y + 0.02, z); a.root.rotation.set(0, ry - C.W.r, 0); g.stick(this.kind, a, a.swing(b, f, putt), ...p, ry);
    const fl = this.ph === 'fly', q = fl ? this.t * (putt ? 1.2 * Math.sqrt(1.5 * this.pow * this.scale) : 46) : 0, L = abs(scr.v - at[1]); g.ball.visible = q < L && (fl || this.ph !== 'stop'); g.ball.position.set(at[0], 0.047 + (putt ? 0 : min(1.3, q * 0.3)), at[1] + s * q);
  }
  // 공이 멈춘 자리로 날아간다. 가는 도중에 방으로 빠져나오기 시작하니 시야각은 그 전에 맞춰 둔다
  glide() { const { b, course: c } = this, k = ease(max(0, this.m)), [p, q, f] = this.a; c.cam.position.lerpVectors(p, this.tmp.position, k); c.cam.quaternion.slerpQuaternions(q, this.tmp.quaternion, k); c.cam.updateMatrixWorld(); this.fov = f + (this.f1 - f) * ease(clamp(this.m / 0.45, 0, 1)); c.shade(b.x + sin(this.dir) * 48 * k, b.d + cos(this.dir) * 48 * k); }
  // 화면 속에서 공을 따라가는 눈
  follow(dt) {
    const { course: c, b, putt } = this, m = c.cam, tall = this.sim.w / this.sim.h < 0.8;
    const q = dt * (this.fast ? 4 : 1), h = hypot(b.vx, b.vd), P = new V(b.x, b.y, -b.d); this.lens = min(1, this.lens + dt * 1.1); if (this.ph === 'fly' && h > 0.5) this.way += turn(atan2(b.vx, b.vd) - this.way) * (1 - exp(-2.4 * q)); if ((b.roll || this.ph === 'stop') && !putt && G.left(c.F, b) > 4) this.way += turn(G.face(b, c.F.pin) - this.way) * (1 - exp(-2 * q)); const D = putt ? 2.5 : clamp(4.5 + h * 0.2, ...this.gap), s = sin(this.way), o = cos(this.way), at = P.clone().add(new V(-s * D, putt ? 1.25 : 1.4 + D * 0.24, o * D)), low = c.F.at(at.x, -at.z)[0] + (putt ? 0.9 : 1.3); at.y = max(at.y, low); m.position.lerp(at, 1 - exp(-(putt ? 2.4 : 2.1) * q * this.lens)); m.position.y = max(m.position.y, c.F.at(m.position.x, -m.position.z)[0] + 0.7);
    const to = P.add(new V(s * D * 0.5, 0.2, -o * D * 0.5)), pin = c.pin.position, near = 1 - S(hypot(pin.x - b.x, pin.z + b.d), 12, 46); to.lerp(new V(pin.x, pin.y + 0.4, pin.z), near * 0.4); this.to.lerp(to, 1 - exp(-7 * q)); m.up.set(0, 1, 0); m.lookAt(this.to); this.fov += ((tall ? 60 : 50) - this.fov) * (1 - exp(-1.8 * q)); c.shade(m.position.x + s * 30, -m.position.z + o * 30);
  }
  // 화면 속에 들어와 있으면 코스를 화면 가득 그리고 true, 방에 있으면 큰 화면에만 그리고 false
  paint() {
    const { course: c, b, sim: S0 } = this, fly = this.ph === 'fly' || this.ph === 'stop' || this.ph === 'end' || this.ph === 'move', m = c.cam, y = c.F.at(b.x, b.d)[0], far = m.position.distanceTo(new V(b.x, b.y, -b.d)), r = max(0.0214, far * 0.0048), sunk = b.end === 'in' && this.ph !== 'fly'; c.u.uGrid.value = this.putt && !this.over ? (this.full ? 0.7 : 1) : 0;
    c.ball.visible = (fly && !(sunk && this.t > 0.2)) || this.m < 1; c.ball.scale.setScalar(r); c.ball.position.set(b.x, b.y + r - (sunk ? this.t * 0.6 : 0), -b.d); c.drop.visible = c.ball.visible && !sunk && b.end !== 'water'; c.drop.scale.setScalar(r * 1.5); c.drop.position.set(b.x, y + 0.015, -b.d); if (fly && this.path) c.trail.trace(this.path, m.position, this.putt ? 0.002 : 0.0018); else c.trail.visible = false;
    if (this.full) { this.T.room.show(null); c.draw([this.fov, S0.w, S0.h, S0.off]); return true; } const busy = this.dirty || this.z > 0 || this.turned < 0.3 || fly; if (busy || !((this.skipped = (this.skipped || 0) + 1) % (LOW ? 4 : 2))) c.draw(); this.dirty = false; this.T.room.show(c.rt.texture); return false;
  }
  hud() {
    const u = this.sim.ui || {}, X = (v) => `${(this.putt ? v : (v + 0.2) / 1.2) * 100}%`, now = this.ph === 'up' ? min(1, this.t / this.rise) : this.ph === 'down' ? this.pow * (1 - min(this.t, this.off != null ? this.td + this.off : 9) / this.td) : this.ph === 'aim' ? 0 : null, top = this.ph === 'up' ? now : this.ph === 'down' ? this.pow : 0;
    if (u.mark) { u.mark.style.left = X(clamp(now ?? 0, -0.2, 1)); u.fill.style.width = `${(top / (this.putt ? 1 : 1.2)) * 100}%`; const w = ((SHARP * (this.ph === 'down' ? this.pow : 1)) / (this.ph === 'down' ? this.td : 0.8)) / 1.2; if (u.zone) { u.zone.style.left = `${(0.2 / 1.2 - w) * 100}%`; u.zone.style.width = `${w * 200}%`; } }
    if (u.wind) u.wind.style.rotate = `${atan2(this.wind[0], this.wind[1]) - (this.full ? this.way ?? this.dir : this.dir)}rad`; if (u.live && this.ph === 'fly' && !this.putt) u.live.textContent = `${Math.round(hypot(this.b.x - this.from[0], this.b.d - this.from[1]))}m`; if (this.turned < 0.1 || (this.mt = (this.mt || 0) + 1) % 6 === 0) { const D = G.left(this.F, this.b); this.mark(`${D < 10 ? D.toFixed(1) : Math.round(D)}m`); if (u.map) this.map(u.map); }
  }
  mark(t) { this.course.tag.say(t); }
  // 홀 지도: 위가 홀 쪽. 공과 홀이 다 들어오게 맞춘다
  map(cv) {
    const g = cv.getContext('2d'), { width: W, height: H } = cv, { F, b, Q } = this, aim = this.ph !== 'fly' && this.ph !== 'stop', d0 = aim ? b.d : this.from?.[1] ?? 0, x0 = aim ? b.x : this.from?.[0] ?? 0, [px, pd] = F.pin, span = abs(pd - d0), m = max(4, span * 0.13), lo = min(d0, pd) - m, hi = max(d0, pd) + m, cx = (x0 + px) / 2, k = min(H / (hi - lo), W / (abs(px - x0) + m * 2)), X = (x) => W / 2 + (x - cx) * k, Y = (d) => H / 2 - (d - (lo + hi) / 2) * k, dot = (x, d, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(X(x), Y(d), r, 0, 7); g.fill(); };
    g.fillStyle = '#87a558'; g.fillRect(0, 0, W, H); Q.way.forEach(([x, d, r], i) => { if (!i) return; const [ax, ad, ar] = Q.way[i - 1]; for (let t = 0; t <= 1; t += 0.04) dot(ax + (x - ax) * t, ad + (d - ad) * t, (ar + (r - ar) * t) * k, '#aacb6e'); }); for (const [l, c, e] of [[Q.water, '#5f9db4', 0.6], [Q.sand, '#f0e2bf', 0], [[Q.green], '#cdea98', 0]]) for (const o of l) for (const [x, d, r] of o) dot(x, d, (r + e) * k, c); for (const [x, d, s] of F.trees) if (d > lo - 4 && d < hi + 4) dot(x, d, 1.7 * s * k, '#587a40'); g.fillStyle = '#c2dd8b'; g.fillRect(X(-2.8), Y(4), 5.6 * k, 7 * k);
    const z = W / 84; if (aim) { const R = min(this.D, this.range), ex = b.x + sin(this.dir) * R, ed = b.d + cos(this.dir) * R; g.strokeStyle = '#ffffff'; g.lineWidth = 1.6 * z; g.setLineDash([4 * z, 3 * z]); g.beginPath(); g.moveTo(X(b.x), Y(b.d)); g.lineTo(X(ex), Y(ed)); g.stroke(); g.setLineDash([]); if (!this.putt) { g.beginPath(); g.arc(X(ex), Y(ed), 4.5 * z, 0, 7); g.stroke(); } } else if (this.path) { g.strokeStyle = '#ffffff'; g.lineWidth = 1.6 * z; g.beginPath(); this.path.forEach((q, i) => (i ? g.lineTo(X(q.x), Y(-q.z)) : g.moveTo(X(q.x), Y(-q.z)))); g.stroke(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.4 * z; g.beginPath(); g.moveTo(X(px), Y(pd)); g.lineTo(X(px), Y(pd) - 11 * z); g.stroke(); g.fillStyle = '#e2472f'; g.beginPath(); g.moveTo(X(px), Y(pd) - 11.5 * z); g.lineTo(X(px) + 8 * z, Y(pd) - 8.5 * z); g.lineTo(X(px), Y(pd) - 5.5 * z); g.fill(); dot(b.x, b.d, 4.2 * z, '#23282b'); dot(b.x, b.d, 3 * z, '#ffffff');
  }
}
