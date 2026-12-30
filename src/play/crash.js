// 차에 치였을 때. 살짝이면 다쳐서 한동안 느리게 걷고, 세게 치이거나 다친 채로 또 치이면 쓰러졌다가 정문에서 다시 시작한다. 피는 없고 별과 천사 고리만 나온다
import * as THREE from 'three';
import { push } from '../world/physics.js';
import { part } from '../world/actor.js';
import { harm, HURT } from '../data/road.js';
import { get, set, toast } from '../store.js';
import { ready, tone, air } from '../sound.js';

const { PI, sin, cos, atan2, hypot, min, max, exp, ceil } = Math, ease = (v, a, b) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const DOWN = [0, 2.1, 2.8]; // 쓰러져 있는 시간(초). 다쳤을 때, 사망했을 때

export default class Crash {
  constructor(sim) {
    Object.assign(this, { sim, down: null, left: 0, safe: 0, quiet: 0 }); sim.crash = this; this.root = new THREE.Group(); sim.scene.add(this.root);
    this.stars = new THREE.Group(); for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2, s = part((g) => { for (let k = 0; k < 5; k++) { const t = (k / 5) * PI * 2; g.add('a', new THREE.ConeGeometry(0.032, 0.085, 4), sin(t) * 0.035, cos(t) * 0.035, 0, '#f2bd3a', { rz: -t }); } }, sin(a) * 0.3, 0, cos(a) * 0.3); this.stars.add(s); }
    const W = '#fbfdff'; this.soul = new THREE.Group(); this.soul.add(part((g) => { g.ball('a', 0, 0.34, 0, 0.19, 0.2, 0.18, W, { d: 3 }); g.cyl('a', 0, 0.02, 0, 0.24, 0.18, 0.3, W, 16); for (const s of [-1, 1]) { g.ball('a', s * 0.07, 0.37, 0.165, 0.02, 0.034, 0.016, '#2b2422'); g.ball('a', s * 0.12, 0.31, 0.15, 0.03, 0.016, 0.012, '#f0b3a4'); g.add('a', new THREE.ConeGeometry(0.1, 0.3, 4), s * 0.28, 0.26, -0.06, W, { rz: -s * 1.15, sz: 0.3 }); } g.add('a', new THREE.TorusGeometry(0.13, 0.02, 8, 24), 0, 0.64, 0, '#f2c84a', { rx: PI / 2 }); })); this.root.add(this.stars, this.soul); this.stars.visible = this.soul.visible = false;
  }
  pace() { return this.left > 0 ? 0.42 : 1; } // 다친 동안의 걸음
  get off() { return this.sim.busy || !!this.down || this.safe > 0; } // 지금은 치이지 않는다
  // q: road.js의 tick이 알려 준 충돌 { v 부딪힌 빠르기(m/s), u 차가 가는 쪽 }. 치였으면 true
  hit(q) {
    const S = this.sim, k = this.off ? 0 : harm(q.v, this.left > 0); if (!k) return false; if (S.pets.me) S.pets.leave(), set({ pet: '' }); S.rider.fall(k); S.goal = null; S.v.set(0, 0); S.vy = k > 1 ? 4.4 : 2; S.ground = false;
    this.down = { k, t: 0, u: q.u, v: min(q.v, 12), at: [S.p.x, S.p.z] }; S.face = atan2(-q.u[0], q.u[1]); S.actor.root.rotation.order = 'YXZ'; set({ hurt: 0 }); this.left = 0;
    if (ready()) { tone(k > 1 ? 120 : 170, 0, 0.28, 0.32, 'sine', 45); air(0, 0.16, 0.22, 900, 240); if (k > 1) { air(0.05, 0.5, 0.07, 2400, 700); [784, 659, 523, 392].forEach((f, i) => tone(f, 0.75 + i * 0.17, 0.3, 0.07, 'triangle')); } else [1175, 988].forEach((f, i) => tone(f, 0.3 + i * 0.12, 0.14, 0.05, 'triangle')); }
    toast(k > 1 ? '차에 크게 치여 사망했어요. 정문에서 부활해요' : `차에 치여 다쳤어요. ${HURT}초 동안 천천히 걸어요`, 3600); return true;
  }
  horn() { if (this.quiet > 0 || !ready()) return; this.quiet = 3.5; for (const t of [0, 0.24]) for (const f of [415, 523]) tone(f, t, t ? 0.42 : 0.16, 0.035, 'square'); }
  end() { this.down = null; this.soul.visible = false; const o = this.sim.actor.root; o.rotation.order = 'XYZ'; }
  frame(dt) {
    const S = this.sim, s = get(), D = this.down, p = S.p, o = S.actor.root, h = S.actor.c.h; this.safe = max(0, this.safe - dt); this.quiet = max(0, this.quiet - dt); const show = s.screen === 'play' && s.view === 'walk';
    if (D && (!show || S.area !== 'site' || hypot(p.x - D.at[0], p.z - D.at[1]) > 3)) this.end(); // 메뉴로 다른 곳에 갔으면 그대로 일어난다
    if (this.down) {
      D.t += dt; const { k, t, u } = D, m = D.v * 0.62 * exp(-2.4 * t) * dt; for (let i = 0; i < 3; i++) { p.x += (u[0] * m) / 3; p.z += (u[1] * m) / 3; push(S.spaces(), p, S.actor.c.r, h); } D.at = [p.x, p.z];
      const up = k > 1 ? 0 : ease(t, 1.45, 2.05), lie = ease(t, 0, 0.38) * (1 - up), flip = k > 1 && !S.calm ? PI * 2 * ease(t, 0, 0.62) : 0; o.rotation.set(-(PI / 2) * lie - flip, PI - S.face, 0); o.position.y += lie * 0.13 * h * 0.6 + (flip && t < 0.62 ? sin((t / 0.62) * PI) * h * 0.4 : 0);
      if (k > 1) { const f = ease(t, 0.95, 1.4), x = p.x + u[0] * h * 0.45, z = p.z + u[1] * h * 0.45; this.soul.visible = f > 0; this.soul.scale.setScalar(max(0.01, f) * (0.75 + h * 0.3)); this.soul.position.set(x + sin(t * 3) * 0.1, p.y + 0.35 + max(0, t - 0.95) * 0.85, z); this.soul.rotation.y = -S.yaw + PI + PI; }
      if (t > DOWN[k]) { this.end(); this.safe = 2.5; if (k > 1) S.go('gate').then(() => toast('정문에서 부활했어요. 횡단보도로 건너면 차가 서 줘요', 4600)); else this.left = HURT; }
    } else if (this.left > 0) { this.left = max(0, this.left - (s.fade ? 0 : dt)); if (show && !S.pets.on && S.area !== 'car') { const g = min(1, S.gait * 2.4); o.rotation.z = sin(S.ph) * 0.1 * g; o.position.y -= max(0, sin(S.ph)) * 0.035 * h * g; } } // 절뚝절뚝
    const n = ceil(this.left); if (n !== s.hurt) { set({ hurt: n }); if (!n && s.hurt && !this.down) toast('다 나았어요! 다시 뛸 수 있어요', 2200); }
    const lie = !!this.down && this.down.k < 2 && this.down.t > 0.4; this.stars.visible = show && !(s.fp && !this.down) && (lie || this.left > HURT - 5); if (this.stars.visible) { const e = this.down ? 1 - ease(this.down.t, 1.45, 2.05) : 0, u = this.down?.u || [0, 0]; this.stars.position.set(p.x + u[0] * h * 0.9 * e, S.vis + (h + 0.14) * (1 - e) + 0.4 * e, p.z + u[1] * h * 0.9 * e); this.stars.rotation.y = S.t * 3.2; }
  }
}
