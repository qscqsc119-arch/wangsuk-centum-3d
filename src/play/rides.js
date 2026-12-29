// 어린이 놀이터에서 그네·미끄럼틀·시소를 직접 탄다. 자리와 규칙은 data/playground.js, 도형은 world/playground.js
import * as THREE from 'three';
import { get, set, toast } from '../store.js';
import { sound, ready, tone, air } from '../sound.js';
import { CAST, makeActor } from '../world/actor.js';
import { dispose } from '../world/kit.js';
import * as P from '../data/playground.js';
import { GAME } from '../data/records.js';

const PI = Math.PI, V3 = THREE.Vector3, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), { max } = Math, mix = (a, b, t) => a + (b - a) * t, ease = (dt, k) => 1 - Math.exp(-dt * k), wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 이 기기에 남기는 기록 { swings, saws: 연속으로 구른 가장 많은 횟수, slide: 미끄럼틀을 탄 횟수 }. 저장이 막힌 브라우저에서는 창을 닫을 때까지만 기억한다
const KEY = 'wangsuk-play', mem = {}, book = () => { try { return { ...mem, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return mem; } };
const keep = (k, v) => { mem[k] = v; try { localStorage.setItem(KEY, JSON.stringify({ ...book(), [k]: v })); } catch { /* 저장이 막힌 브라우저 */ } };
// 소리: 쇠줄 삐걱임, 스치는 바람, 덜컹, 미끄러지는 소리, 짧은 웃음(캐릭터마다 높이가 다르다)
const PITCH = { man: 330, woman: 520, kid: 680, senior: 360, dog: 560, cat: 820 };
const creak = (v) => ready() && (tone(700, 0, 0.11, 0.004 + 0.026 * v, 'triangle', 520), tone(1090, 0.07, 0.09, 0.002 + 0.012 * v, 'sine', 840));
const wind = (v) => ready() && air(0, 0.95, 0.012 + 0.15 * v, 240, 420 + 620 * v, 0.6);
const thud = (v) => ready() && (tone(112, 0, 0.15, 0.12 + 0.24 * v, 'sine', 46), tone(340, 0, 0.05, 0.05 + 0.06 * v, 'triangle', 190), air(0, 0.07, 0.05 + 0.06 * v, 900, 380, 1));
const swish = (t) => ready() && (air(0, t, 0.17, 320, 1500, 0.55), tone(360, 0, 0.5, 0.05, 'triangle', 760));
const giggle = (id) => ready() && [0, 0.1, 0.2, 0.33].forEach((t, i) => tone(PITCH[id] * (i % 2 ? 1.12 : 1), 0.04 + t, 0.085, 0.06, 'triangle', PITCH[id] * 1.32));

const T = new V3(), H = new V3();
// 타는 동안의 공통 부분: 캐릭터를 앉는 자리(seat)에 붙이고, 둘레를 도는 카메라와 앉은 눈높이를 오간다
class Ride {
  constructor(mod) { this.mod = mod; this.sim = mod.sim; this.seat = new THREE.Group(); this.look = new V3(); this.far = 5; this.zoom = 1; this.fp = false; this.cold = true; this.hush = 0; this.n = 0; this.run = 0; this.nod = 0; this.dip = -0.06; this.ui = { id: 0, say: '' }; } // side·tip 옆에서 보는 방향, front·dip 1인칭 방향, nod 몸이 기우는 만큼 따라 움직이는 고개
  paint(p) { Object.assign(this.ui, p); set({ fun: { ...this.ui } }); }
  talk(say, t = 1.25) { this.hush = t; this.paint({ say, id: this.ui.id + 1 }); }
  quiet(dt) { if (this.hush > 0 && (this.hush -= dt) <= 0) this.paint({ say: '' }); }
  face(yaw, pitch) { this.sim.yaw = yaw; this.sim.pitch = pitch; this.cold = true; }
  pov() { this.fp = !this.fp; this.fp ? this.face(this.front, this.dip) : this.face(this.side, this.tip); this.btns(); }
  // 앉는 자리에 캐릭터를 앉힌다. 도중에 캐릭터를 바꿔도 새 캐릭터가 바로 앉는다
  put(a, seat, v, hold, lean = 0, y = 0, z = 0) { if (a.root.parent !== seat) seat.add(a.root); a.root.position.set(0, y, z); a.root.rotation.set(0, 0, 0); a.sit(v, hold, lean); }
  stop() { this.sim.scene.add(this.sim.actor.root); this.seat.removeFromParent(); this.ring(9); }
  key(code) { if (code === 'Space') { this.push(); return true; } if (code === 'KeyV') { this.pov(); return true; } }
  wheel(d) { this.zoom = clamp(this.zoom * Math.exp(d * 0.001), 0.65, 1.7); }
  ring(t, span = 0.95) { const e = this.sim.rings[0], p = clamp(t / span); if (e) { e.style.transform = `scale(${1 + 1.25 * p})`; e.style.opacity = t > span ? 0 : 1 - 0.7 * p; } } // t: 누를 때까지 남은 시간
  btns() { this.paint({ btns: [['pov', this.fp ? '3인칭' : '1인칭', 'sub'], ['kick', '발 구르기', 'beat'], ['recs', '기록판', 'sub']] }); }
  tap(id) { if (id === 'pov') this.pov(); else if (id === 'recs') set({ recs: '놀이터' }); else this.push(); }
  // 연속으로 구르기: 딱 맞춘 만큼 이어지고, 너무 이르거나 늦으면 끊긴다. off: 딱 맞는 때에서 벗어난 시간(초, +면 늦음). 이 게임에서 할 말이 있으면 돌려준다
  chain(ok, off) {
    const id = this.act, k = `${id}s`, { rec } = this.sim, n = this.run + 1; if (!ok || Math.abs(off - P.LAG) > P.snug(this.run, P.SNUG[id])) { const was = this.run, q = this.cut(); return q ? `${was}번! ${q}` : was > 2 ? `${was}번에서 끊겼어요` : ''; }
    this.run = n; if (n > (book()[k] || 0)) keep(k, n); if (rec.passed(id, n)) { sound.chime(true); return '단지 1등을 넘었어요!'; } if (this.old > 2 && n === this.old + 1) { sound.chime(true); return '내 기록을 깼어요!'; } return '';
  }
  cut() { const { rec } = this.sim, id = this.act, n = this.run, q = n && rec.log(id, n); this.run = 0; this.old = Math.max(this.old, n); return q?.up && q.r <= 5 ? q.say : ''; } // 이어 온 것을 한 번의 기록으로 낸다. 다섯 등 안에 들었으면 할 말을 돌려준다
  done() { const n = this.run, q = this.cut(); if (q) toast(`${GAME[this.act].name} ${n}번! ${q}`, 4200); }
  score(cm) { const [t, v] = this.sim.rec.next(this.act, this.run, book()[`${this.act}s`] || 0); this.paint({ main: `${this.run}번`, stats: [['높이', `${cm}cm`], [t, `${v}번`]] }); }
  eye(c, dt, fit) {
    const s = this.sim, k = s.actor.c;
    if (this.fp) {
      s.actor.root.visible = false; if (this.stand) H.set(s.actor.root.position.x, s.actor.root.position.y + k.eye, s.actor.root.position.z); else { this.seat.updateWorldMatrix(true, false); this.seat.localToWorld(H.set(0, k.pet ? k.h * 0.95 : k.eye - k.h * 0.325, 0.1)); }
      c.position.copy(H); c.rotation.set(clamp(s.pitch + (s.calm ? 0 : this.nod), -1.45, 1.45), -s.yaw, 0); return fit(74, 96);
    }
    const want = this.aim(T) * (0.72 + 0.28 * clamp(k.h / 1.7)) * this.zoom, e = this.cold ? 1 : ease(dt, 7); this.look.lerp(T, e); this.far += (want - this.far) * (this.cold ? 1 : ease(dt, 2.5)); this.cold = false;
    const y = (s.pitch = clamp(s.pitch, -1.2, 0.3)), q = Math.cos(y) * this.far; c.position.set(this.look.x - Math.sin(s.yaw) * q, Math.max(0.3, this.look.y - Math.sin(y) * this.far), this.look.z + Math.cos(s.yaw) * q); c.lookAt(this.look); return fit(48);
  }
}

class Swing extends Ride {
  act = 'swing'; // 같이 걷기에서 남에게 보일 모습 (data/meet.js의 ACT)
  constructor(mod, i) { super(mod); this.i = i; this.s = mod.sway[i]; this.part = mod.parts.swings[i]; this.v = this.lean = this.pump = 0; this.cm = -1; }
  start() {
    const [x, z] = P.at(P.SWING.x[this.i], P.SWING.z), w = this.i ? 1 : -1, s = this.sim; Object.assign(this.s, P.still()); this.mod.on = this.i; this.at = [x, z]; this.old = book().swings || 0;
    this.part.add(this.seat); this.seat.position.set(0, -P.SWING.L, 0); s.p.set(x, 0, z); s.vis = 0; this.front = PI; this.side = PI - w * 0.82; this.tip = -0.13; this.face(this.side, this.tip);
    this.ui = { ...this.ui, name: '연속 구르기', tip: '뒤로 갔다가 앞으로 나올 때 딱 맞춰 눌러요', b: 176 }; this.btns(); this.show();
  }
  title() { return '어린이 놀이터 그네'; }
  out() { return [this.at[0], 0, this.at[1] - 1.5, PI, -0.12]; }
  stop() { this.done(); super.stop(); this.mod.on = -1; this.s.a *= 0.12; this.s.w *= 0.12; this.s.goal = 0; }
  press() { this.push(true); }
  show() { const cm = Math.round(P.rise(P.peak(this.s)) * 100); if (cm === this.cm && this.run === this.shown) return; this.cm = cm; this.shown = this.run; this.score(cm); }
  push(soft) { // soft: 화면을 누른 것. 둘러보려고 끄는 것일 수 있어서 때가 맞을 때만 센다
    if (this.sim.still() || (soft && P.kick({ ...this.s }) <= 0)) return; const off = P.peak(this.s) < 0.1 ? 0 : P.slip(this.s), q = P.kick(this.s); if (!q) return; const was = this.run, say = this.chain(q > 0, off); this.pump = q > 0 ? 1 : 0;
    if (q > 0) { this.n++; sound.hit(max(0, this.run - 1)); if (this.n === 4) this.paint({ tip: '' }); this.talk(say || (was && !this.run) ? say || (off > 0 ? '살짝 늦었어요' : '살짝 일러요') : P.peak(this.s) > P.SWING.max - 0.1 ? '하늘까지 닿겠어요!' : q > 1 ? ['딱 맞아요!', '쭉쭉!', '더 높이!'][this.n % 3] : '좋아요!', say ? 2.6 : 1.25); } else this.talk(say || (q === -1 ? '조금 일러요' : '조금 늦었어요'), say ? 2.6 : 1.25);
  }
  tick(dt) {
    const s = this.s, A = P.peak(s), big = clamp(A / 0.45), top = A / P.SWING.max; this.quiet(dt);
    if (!this.sim.still()) { const e = P.swing(s, dt); if (e === 'low') { wind(top); if (s.w > 0 && top > 0.75) giggle(this.sim.actor.c.id); } else if (e) { creak(top); } this.show(); }
    const f = clamp(s.w / (2.18 * Math.max(A, 0.2)), -1, 1); this.pump *= 1 - ease(dt, 2.2); this.v += (big * mix(-0.35, 0.95, (f + 1) / 2) + 0.3 * this.pump - this.v) * ease(dt, 8); this.lean += (-0.34 * f * big - 0.12 * this.pump - this.lean) * ease(dt, 8);
    this.part.rotation.x = -s.a; this.nod = s.a * 0.6; this.put(this.sim.actor, this.seat, this.v, [P.SWING.rope, null, 0], this.sim.actor.c.pet ? Math.min(0.1, this.lean) : this.lean); const t = P.left(s), T0 = 2 * PI / 2.18; this.ring(A < 0.1 ? 0.12 : t > T0 - 0.28 ? 0 : t);
  }
  aim(o) { const a = this.s.a, l = P.SWING.L - 0.42, tall = this.sim.cam.aspect < 1, k = tall ? 0.66 : 0.4; o.set(this.at[0], P.SWING.top - mix(l, l * Math.cos(a), k), this.at[1] + k * l * Math.sin(a)); return (tall ? 4.7 : 4.2) + (tall ? 1.5 : 1.2) * clamp(P.peak(this.s) / P.SWING.max); } // 높이 올라갈수록 조금 물러난다
}

class Slide extends Ride {
  act = 'slide';
  constructor(mod, k, deck) { super(mod); this.k = k; this.deck = deck; this.walk = 0; this.dip = -0.3; }
  start() { this.count = book().slide || 0; this.sim.vis = 0; this.ui = { ...this.ui, name: '이번에 탄 횟수', b: 232 }; this.climb(this.deck); }
  // 계단 → 데크 → (긴 것은 비탈 다리 → 높은 데크) → 미끄럼틀 앞
  climb(deck) {
    const S = P.SLIDES[this.k], { a, b } = P.DECK, q = P.STAIRS, foot = q.x + q.n * q.go, way = [[foot + 0.7, 0, q.z], [foot + 0.2, 0, q.z], [q.x - 0.05, b.h, q.z], ...(this.k === 'long' ? [[b.x - b.s, b.h, b.z], [a.x + a.s, a.h, a.z], [S.x + 0.32, a.h, S.z]] : [[b.x, b.h, b.z], [S.x, b.h, S.z - 0.32]])];
    this.S = S; this.way = (deck ? way.slice(-2) : way).map(([x, y, z]) => { const [u, w] = P.at(x, z); return new V3(u, y, w); }); this.pos = this.way[0].clone(); this.st = 'up'; this.s = null; this.stand = true; this.t = 0; this.arms = 0; const [dx, dz] = S.d;
    this.front = Math.atan2(dx, -dz); this.dir = Math.atan2(this.way[1].x - this.pos.x, -(this.way[1].z - this.pos.z)); this.side = this.k === 'long' ? 0.95 : -0.62; this.tip = -0.2; this.trip = this.way.reduce((d, q, i) => d + (i ? q.distanceTo(this.way[i - 1]) : 0), 0); this.gone = 0; this.turn = this.k === 'long' && !deck ? 1.6 : 0; this.face(this.fp ? this.front : this.side - this.turn, this.fp ? this.dip : this.tip); this.end = P.at(S.x + dx * (S.run + S.out + 0.62), S.z + dz * (S.run + S.out + 0.62)); this.show();
  }
  show() { this.paint({ main: `${this.n}번`, stats: [['지금까지', `${this.count}번`]], opts: [['미끄럼틀', [['long', '긴 것'], ['short', '짧은 것']], this.k]], tip: this.st === 'up' ? '올라가는 중이에요' : this.st === 'sit' ? '준비되면 출발!' : '', b: 232 }); this.btns(); }
  btns() { const [name, off] = { up: ['출발', true], sit: ['출발'], go: ['만세'], off: ['한 번 더', true], end: ['한 번 더'] }[this.st]; this.paint({ btns: [['pov', this.fp ? '3인칭' : '1인칭', 'sub'], ['go', name, 'beat', !!off]] }); }
  title() { return '어린이 놀이터 미끄럼틀'; }
  out() { return [this.end[0], 0, this.end[1], this.front + PI, -0.12]; } // 내려온 자리에서 놀이터를 돌아본다
  tap(id, k) { if (id === 'pov') this.pov(); else if (id === '미끄럼틀') { if (k !== this.k) this.again(k); } else this.push(); }
  push() {
    if (this.sim.still() || this.off) return;
    if (this.st === 'sit') { this.st = 'go'; this.s = { u: 0.02, v: 0.75 }; swish(this.k === 'long' ? 2 : 1.6); this.show(); } else if (this.st === 'go') { if (!this.arms) { this.arms = 1; giggle(this.sim.actor.c.id); this.talk('만세!'); } } else if (this.st === 'end') this.again(this.k);
  }
  async again(k) { if (this.off) return; this.off = true; set({ fade: true }); await wait(230); if (this.sim.fun === this) { this.k = k; this.climb(); } this.off = false; set({ fade: false }); }
  spot(u) { const S = this.S, [y, a] = P.chute(S, u), [x, z] = P.at(S.x + S.d[0] * u, S.z + S.d[1] * u); this.pos.set(x, y, z); this.a = a; this.seat.position.copy(this.pos); this.seat.rotation.set(a, PI - this.front, 0, 'YXZ'); this.nod = -a * 0.5; }
  tick(dt) {
    const s = this.sim, a = s.actor, o = a.root, go = !s.still(); this.quiet(dt); if (go) this.t += dt; if (this.stand && o.parent !== s.scene) s.scene.add(o); if (!this.stand && this.seat.parent !== s.scene) s.scene.add(this.seat);
    if (this.st === 'up') {
      let d = go ? Math.min(3.1, a.c.run * 0.72) * dt : 0; const was = this.gone; this.gone = Math.min(this.trip, was + d); if (!this.fp) s.yaw += this.turn * (THREE.MathUtils.smoothstep(this.gone / this.trip, 0.1, 1) - THREE.MathUtils.smoothstep(was / this.trip, 0.1, 1)); this.walk += (d * 3.4) / Math.sqrt(a.c.h); while (d > 0 && this.way.length) { const q = this.way[0], l = this.pos.distanceTo(q); if (l <= d) { this.pos.copy(q); this.way.shift(); d -= l; } else { this.pos.lerp(q, d / l); this.want = Math.atan2(q.x - this.pos.x, -(q.z - this.pos.z)); d = 0; } }
      if (this.want != null) { const r = this.want - this.dir; this.dir += Math.atan2(Math.sin(r), Math.cos(r)) * ease(dt, 12); } o.position.copy(this.pos); o.rotation.set(0, PI - this.dir, 0); a.move(this.walk, 1, false, s.t);
      if (!this.way.length) { this.st = 'sit'; this.stand = false; this.t = 0; this.spot(0.02); this.from = o.position.clone().sub(this.pos); s.scene.add(this.seat); thud(0.1); this.show(); }
    }
    if (this.st === 'sit' || this.st === 'go') {
      if (this.st === 'go' && go && P.glide(this.S, this.s, dt)) { this.st = 'off'; this.stand = true; this.t = 0; this.v0 = this.s.v; this.spot(this.S.run + this.S.out); this.from = this.pos.clone(); this.n++; keep('slide', ++this.count); s.scene.add(o); this.show(); }
      else { if (this.st === 'go') this.spot(this.s.u); const pet = a.c.pet, k = clamp(this.t / 0.22), l = this.a * 0.8 + 0.14; this.arms = Math.max(0, this.arms); const g = a.c.h * 0.37, v = 0.95 + (this.a - Math.atan2(this.pos.y - P.chute(this.S, (this.s?.u || 0) + g)[0], g)) / 0.55; this.put(a, this.seat, this.st === 'go' ? v : mix(0.2, v, k), this.arms ? [a.c.h * 0.17, null, -0.02] : pet ? false : [0.31, 0.17, 0.1], pet ? -this.a * 0.6 : -l, this.st === 'sit' ? (1 - k) * 0.25 : 0); this.ring(this.st === 'sit' ? 0.12 : 9); }
    }
    if (this.st === 'off' || this.st === 'end') { // 끝에서 폴짝 내려서서 두 팔을 든다
      const k = clamp(this.t / 0.42); this.pos.set(mix(this.from.x, this.end[0], k), mix(P.LIP, 0, k) + 0.75 * k * (1 - k), mix(this.from.z, this.end[1], k)); o.position.copy(this.pos); o.rotation.set(0, PI - this.front, 0); this.nod = 0;
      if (k < 1) a.move(0, 0, true, s.t); else { if (this.st === 'off') { this.st = 'end'; thud(0.45); this.talk(['슝!', '신난다!', '또 탈까요?'][this.n % 3]); this.show(); } const h = clamp((this.t - 0.42) / 0.75); if (h < 1) a.act('jack', 0.62 * Math.sin(PI * h), 1, s.t); else a.move(0, 0, false, s.t); } this.ring(this.st === 'end' ? 0.12 : 9);
    }
    s.p.set(this.pos.x, 0, this.pos.z);
  }
  aim(o) { o.copy(this.pos); o.y += this.stand ? 0.5 * this.sim.actor.c.h : 0.45; return this.st === 'up' ? 4.9 : 4.3; }
}

class Saw extends Ride {
  act = 'saw';
  constructor(mod, w) { super(mod); this.w = w; this.part = mod.parts.plank; this.s = P.level(); this.me = { a: null, seat: this.seat, v: 0, up: 0, vy: 0, w }; this.pal = { a: null, seat: new THREE.Group(), v: 0, up: 0, vy: 0, w: -w }; } // w: 1 남쪽 자리, -1 북쪽 자리
  start() {
    const [x, z] = P.at(P.SAW.x, P.SAW.z), s = this.sim, w = this.w; this.mod.on = 'saw'; this.at = [x, z]; this.old = book().saws || 0; this.part.add(this.seat, this.pal.seat); s.p.set(x, 0, z + w * P.SAW.seat); s.vis = 0; this.s.t = 0.6;
    this.front = w > 0 ? 0 : PI; this.side = w > 0 ? -0.72 : -2.42; this.tip = -0.13; this.face(this.side, this.tip); this.ui = { ...this.ui, name: '연속 구르기', tip: '내려가서 땅에 닿을 때 딱 맞춰 눌러요', b: 176 }; this.btns(); this.show();
  }
  friend() { const id = this.sim.actor.c.id; if (this.pal.a && this.pal.a.c.id !== id) return; if (this.pal.a) dispose(this.pal.a.root); const l = CAST.filter((c) => c.id !== id); this.pal.a = makeActor(l[Math.floor(Math.random() * l.length)].id); this.pal.seat.add(this.pal.a.root); } // 나와 다른 캐릭터가 맞은편에 앉는다
  title() { return '어린이 놀이터 시소'; }
  out() { return [this.at[0] - 0.95, 0, this.at[1] + this.w * P.SAW.seat, this.front, -0.12]; }
  stop() { this.done(); super.stop(); if (this.pal.a) dispose(this.pal.a.root); this.pal.seat.removeFromParent(); this.mod.on = -1; }
  press() { this.push(true); }
  show() { this.score(Math.round(P.crest(this.s.pow) * 100)); }
  push(soft) {
    if (this.sim.still() || (soft && P.stomp({ ...this.s }) <= 0)) return; const off = -P.land(this.s), q = P.stomp(this.s); if (!q) return; const was = this.run, say = this.chain(q > 0, off);
    if (q > 0) { this.n++; sound.hit(max(0, this.run - 1)); if (this.n === 4) this.paint({ tip: '' }); this.talk(say || (was && !this.run) ? say || (off > 0 ? '살짝 늦었어요' : '살짝 일러요') : this.s.pow > 0.8 ? '엉덩이가 붕!' : q > 1 ? ['딱 맞아요!', '영차!', '더 높이!'][this.n % 3] : '좋아요!', say ? 2.6 : 1.25); } else this.talk(say || (q === -1 ? '땅에 닿을 때 눌러요' : '조금 늦었어요'), say ? 2.6 : 1.25); this.show();
  }
  tick(dt) {
    this.quiet(dt); this.friend(); const s = this.s; if (!this.sim.still()) { const e = P.saw(s, dt), { me, pal } = this; if (e === 'up' || e === 'down') { const q = e === 'up' ? me : pal; thud(0.25 + 0.75 * s.pow); q.vy = Math.sqrt(19.6 * P.hop(s.pow)); q.up = 0.001; if (e === 'up') { if (s.pow > 0.35) giggle(me.a.c.id); } else if (s.pow > 0.35) giggle(pal.a.c.id); this.show(); } }
    const y = P.tilt(s), r = -this.w * y; this.me.a = this.sim.actor; this.part.rotation.x = r; this.nod = y * 0.3; for (const q of [this.me, this.pal]) this.pose(q, q === this.me ? y : -y, r, dt); const t = P.land(s); this.ring(t < 0 && s.got ? 9 : t < 0 ? 0 : t);
  }
  // y: 이 자리의 기울기(+면 위), r: 판의 회전. 꼭대기에서는 엉덩이가 떠오르고, 땅에서는 발이 바닥에 닿는다
  pose(q, y, r, dt) {
    const { a, seat, w } = q, c = a.c, S = P.SAW, now = S.y + S.seat * Math.sin(y); if (q.up > 0) { q.vy -= 9.8 * dt; q.up += q.vy * dt - (now - (q.last ?? now)); if (q.up <= 0) q.up = 0; } q.last = now;
    const near = S.near[c.id] || 0, [gx, gy, gz] = S.grab, leg = c.h * 0.37, hip = now + c.h * 0.045, low = Math.acos(clamp((hip - 0.05) / leg)); seat.position.set(0, q.up / Math.cos(r), w * (S.seat - near)); seat.rotation.set(-r * 0.75, w > 0 ? PI : 0, 0); q.v += ((y < -0.05 ? (low - 0.95) / 0.55 : -0.5 + 1.2 * clamp(q.up * 5)) - q.v) * ease(dt, 11);
    seat.updateMatrix(); const g = H.set(0, gy, w * (S.seat - gz)).applyMatrix4(seat.matrix.clone().invert()), k = clamp((q.up - 0.05) / 0.14), b = c.pet ? c.h : c.h * 0.52; this.put(a, seat, q.v, [mix(gx, c.h * 0.2, k), mix(g.y, b, k), mix(g.z, 0.1, k)], 0.12 - 0.3 * k); if (!c.pet) for (const i of [0, 1]) a.root.children[i].rotation.z = (i - 0.5) * 0.62; // 판을 가운데 두고 다리를 벌린다
  }
  aim(o) { o.set(this.at[0], 0.95 + 0.25 * this.s.pow, this.at[1] + this.w * 0.2); return 5.1; }
}

export default class Rides {
  constructor(sim) {
    this.sim = sim; this.parts = sim.site.play; this.sway = P.SWING.x.map(P.still); this.on = -1; const go = (f) => () => sim.begin(f()), it = (x, y, z, r, text, act) => { const [u, w] = P.at(x, z); return { p: [u, y, w], r, text, act: go(act) }; }, { a, b } = P.DECK, L = P.SLIDES.long, M = P.SLIDES.short, end = (S) => S.run + S.out + 0.5;
    this.list = [
      ...P.SWING.x.map((x, i) => it(x, 0, P.SWING.z, 1.6, '그네 타기', () => new Swing(this, i))), ...[1, -1].map((k) => it(P.SAW.x, 0, P.SAW.z + k * P.SAW.seat, 1.5, '시소 타기', () => new Saw(this, k))),
      it(P.STAIRS.x + P.STAIRS.n * P.STAIRS.go + 0.5, 0, P.STAIRS.z, 1.5, '미끄럼틀 타기', () => new Slide(this, 'long')), it(L.x - end(L), 0, L.z, 1.4, '긴 미끄럼틀 타기', () => new Slide(this, 'long')), it(M.x, 0, M.z + end(M), 1.4, '짧은 미끄럼틀 타기', () => new Slide(this, 'short')),
      it(a.x, a.h, a.z, 1.15, '긴 미끄럼틀 타기', () => new Slide(this, 'long', true)), it(b.x, b.h, b.z, 1, '짧은 미끄럼틀 타기', () => new Slide(this, 'short', true)),
    ];
  }
  items(area) { return area === 'site' ? this.list : null; }
  frame(dt, p) { // 아무도 안 탈 때는 그네가 바람에 살짝 흔들리고(걸어서 지나가면 밀린다), 시소는 한쪽이 내려와 쉰다
    const s = this.sim; if (s.area !== 'site') return; const t = s.t;
    if (!s.calm) this.sway.forEach((q, i) => { if (this.on === i) return; const [x, z] = P.at(P.SWING.x[i], P.SWING.z + P.SWING.L * Math.sin(q.a)), d = z - p.z; if (Math.abs(x - p.x) < 0.5 && Math.abs(d) < 0.4) q.w += (d < 0 ? -1 : 1) * (0.4 - Math.abs(d)) * 60 * dt; q.w += (Math.sin(t * 1.9 + i * 2.1) * 0.06 + Math.sin(t * 0.43 + i) * 0.03) * dt; P.swing(q, dt, 0.4); this.parts.swings[i].rotation.x = -q.a; });
    if (this.on !== 'saw') { const r = this.parts.plank.rotation; r.x += ((r.x < 0 ? -1 : 1) * P.SAW.tilt - r.x) * ease(dt, 3); }
  }
}
