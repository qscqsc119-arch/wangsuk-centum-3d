// 눈싸움: 눈 오는 날 바깥에서 눈을 던진다(F, 눈 던지기 단추). 보는 쪽에 있는 이웃이나 산타를 저절로 겨냥한다. 규칙은 data/snowball.js, 전하는 일은 server/worker.js
// 맞았는지는 맞은 사람의 화면에서 정해서 알린다. 연결이 안 돼도 산타와는 혼자 할 수 있다
import * as THREE from 'three';
import { get, set, toast } from '../store.js';
import { sound } from '../sound.js';
import { LOW } from '../world/kit.js';
import { blocked, support } from '../world/physics.js';
import { AREAS, josa } from '../data/meet.js';
import { FAR, LIFE, PACE, REST, fly, lob } from '../data/snowball.js';

const { sin, cos, abs, min, max, hypot, atan2, random } = Math, turn = (a) => atan2(sin(a), cos(a)), r2 = (v) => Math.round(v * 100) / 100;
const BALLS = 24, DUST = LOW ? 90 : 200, ARM = 0.45, OUT = 0.17, BACK = 0.95; // 팔을 휘두르는 시간, 그중 눈이 손을 떠나는 때, 맞은 산타가 되던지는 때(초)
const m4 = new THREE.Matrix4(), at = new THREE.Vector3();

export default class Snowball {
  static glyphs = '아이코받아라';
  constructor(sim) {
    const mat = new THREE.MeshStandardMaterial({ color: '#f3f8fd', roughness: 0.95 }), make = (r, d, n) => { const o = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, d), mat, n); o.frustumCulled = false; o.count = 0; sim.scene.add(o); return o; };
    Object.assign(this, { sim, balls: [], dust: [], cool: 0, arm: -1, rest: 0, white: 0, jolt: 0, n: 0, big: make(0.14, 1, BALLS), bits: make(0.055, 0, DUST) }); sim.snowball = this;
    addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !get().notice && !get().recs && !get().pets && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) this.toss(); });
  }
  get can() { const s = get(), S = this.sim; return s.screen === 'play' && s.snow && S.area === 'site' && s.view === 'walk' && !s.ox?.on; }
  get santa() { return this.sim.snow.santa; }
  near() { return [...(this.sim.meet?.peers.values() || [])].filter((q) => q.b && !q.gone && AREAS[q.s[1]] === 'site'); } // 바깥에 보이는 이웃

  // ── 던지기 ──
  toss() { const S = this.sim; if (!this.can || S.busy || this.cool > 0) return; const to = this.aim(); this.cool = PACE; this.arm = 0; S.face = to ? atan2(to[0] - S.p.x, S.p.z - to[2]) : S.yaw; }
  aim() { // 보는 쪽 가까이에 있는 이웃, 없으면 산타와 루돌프의 자리. 걷는 이웃은 가는 쪽을 조금 앞질러 겨냥한다
    const { p, yaw } = this.sim; let best = null, low = 9;
    const see = (x, y, z, far) => { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz), off = abs(turn(atan2(dx, -dz) - yaw)), q = off + d * 0.006 + far; if (d < 1 || d > FAR || off > (d < 4 ? 0.7 : 0.38) || q > low) return; low = q; best = [x, y, z]; };
    for (const q of this.near()) { const [x, y, z] = q.p, T = q.k < 1 ? (hypot(x - p.x, z - p.z) / 15 + 0.12) / q.len : 0; see(x + (q.s[2] - q.from[0]) * T, y + q.b.a.c.h * 0.62, z + (q.s[4] - q.from[2]) * T, 0); }
    for (const d of this.santa?.dolls || []) { const o = d.root.position; if (o.y > -0.2) see(o.x, o.y + 0.75, o.z, 0.2); } return best;
  }
  free() { // 눈이 손을 떠난다
    const S = this.sim, { p, actor: { c }, yaw, face: f, meet: M } = S, to = this.aim(), h = c.h * (c.pet ? 1.15 : 1), from = [p.x + sin(f) * 0.3 + cos(f) * c.h * 0.12, S.vis + h, p.z - cos(f) * 0.3 + sin(f) * c.h * 0.12], u = max(-0.5, min(1.1, S.pitch + 0.2)), b = [...from, ...(to ? lob(from, to) : [sin(yaw) * cos(u) * 16, sin(u) * 16, -cos(yaw) * cos(u) * 16])].map(r2);
    this.add(b, null); sound.swing(0); if (M?.ws?.readyState === 1 && !get().net.hid) M.ws.send(JSON.stringify(b));
  }
  add(b, by) { this.balls.push({ b, by, t: 0, e: 0 }); if (this.balls.length > BALLS) this.balls.shift(); } // by: 던진 이웃, 산타면 'santa', 나면 null
  hear(k, id, a) { // [5, 번호, 던진 눈], [6, 맞은 사람, 던진 사람]
    const M = this.sim.meet, q = M.peers.get(id); if (!q || !get().snow || M.shut.has(q.n)) return; if (k === 5) { q.arm = OUT - 0.04; return this.add(a, q); }
    const mine = a[0] === M.id, by = mine ? null : M.peers.get(a[0]), o = this.balls.find((v) => v.by === by && by !== undefined); if (o) o.end = true; Object.assign(q, { white: 5, jolt: 1 }); if (q.b) this.burst([q.p[0], q.p[1] + q.b.a.c.h * 0.7, q.p[2]]);
    if (mine) { this.n++; toast(`${josa(q.name, '을', '를')} 맞혔어요! (${this.n}번째)`); sound.hit(this.n); }
  }

  // ── 맞기 ──
  burst(p, n = LOW ? 9 : 17) { for (let i = 0; i < n; i++) { const a = random() * 6.28, v = 0.6 + random() * 2.2; this.dust.push({ p: [...p], v: [cos(a) * v, 0.8 + random() * 2.2, sin(a) * v], t: 0, life: 0.45 + random() * 0.35, s: 0.7 + random() * 1.1 }); } sound.snow(max(0, 1 - at.fromArray(p).distanceTo(this.sim.cam.position) / 30)); }
  struck(q) { // 내가 맞았다: 화면에 눈이 묻고 머리에 쌓인다
    const { meet: M } = this.sim; Object.assign(this, { rest: REST, white: 5, jolt: 1 }); navigator.vibrate?.(40); set({ splat: get().splat + 1 }); if (q === 'santa') return toast('산타가 되던졌어요!');
    toast(`${q.name}에게 눈을 맞았어요!`); if (M.ws?.readyState === 1) M.ws.send(JSON.stringify([q.id]));
  }
  // 눈덩이가 무엇에 닿았는지. 닿으면 true
  meets(o, [x, y, z]) {
    const S = this.sim, v = get().view, on = (px, py, pz, r, h) => hypot(x - px, z - pz) < r + 0.27 && y > py - 0.1 && y < py + h + 0.12, spaces = S.spaces();
    if (o.by && this.rest <= 0 && S.area === 'site' && (v === 'walk' || v === 'fun') && !get().ox?.on) { S.actor.root.getWorldPosition(at); if (on(at.x, at.y, at.z, S.actor.c.r, S.actor.c.h)) { this.struck(o.by); return true; } }
    for (const q of this.near()) if (q !== o.by && on(q.p[0], q.p[1], q.p[2], q.b.a.c.r, q.b.a.c.h)) return true;
    if (o.by !== 'santa') for (const d of this.santa.dolls) { const p = d.root.position; if (p.y > -0.2 && on(p.x, p.y, p.z, 0.2, 1.05)) { this.santa.struck(d); if (!o.by && d.armR) this.back = { d, t: BACK }; return true; } }
    return y < support(spaces, x, z, y) + 0.05 || y < -4 || blocked(spaces, x, y, z, 0.04, true);
  }

  frame(dt) {
    const s = get(), S = this.sim, a = S.actor, can = !!this.can; if (can !== s.toss) set({ toss: can }); if (!s.snow) this.balls.length = 0; for (const k of ['cool', 'rest', 'white']) this[k] -= dt; this.jolt = max(0, this.jolt - dt * 1.8);
    if (this.arm >= 0) { const was = this.arm; this.arm = can ? was + dt : -1; if (can) { a.toss(min(1, this.arm / ARM)); if (was < OUT && this.arm >= OUT) this.free(); if (this.arm > ARM) this.arm = -1; } }
    this.dress(a, this, S.t); for (const q of S.meet?.peers.values() || []) { q.white -= dt; q.jolt = max(0, (q.jolt || 0) - dt * 1.8); if (!q.b) continue; if (q.arm >= 0) { q.arm += dt; if (q.arm > ARM) q.arm = -1; else q.b.a.toss(q.arm / ARM); } this.dress(q.b.a, q, S.t); }
    if (this.back && (this.back.t -= dt) <= 0) { const { d } = this.back; this.back = null; if (can) { const f = d.root.rotation.y, o = d.root.position, from = [o.x + sin(f) * 0.3, o.y + 1.15, o.z + cos(f) * 0.3]; this.add([...from, ...lob(from, [S.p.x, S.p.y + a.c.h * 0.6, S.p.z], 11)], 'santa'); } }
    for (const o of this.balls) for (let i = 0; i < 4 && !o.end; i++) { o.t += dt / 4; o.p = fly(o.b, o.t); if (this.meets(o, o.p)) { o.end = true; this.burst(o.p); } else if (o.t - o.e > 0.035) { o.e = o.t; this.dust.push({ p: o.p, v: [0, 0, 0], t: 0, life: 0.34, s: 1.1 }); } }
    this.balls = this.balls.filter((o) => !o.end && o.t < LIFE); if (this.dust.length > DUST) this.dust.splice(0, this.dust.length - DUST); this.dust = this.dust.filter((o) => (o.t += dt) < o.life); for (const o of this.dust) { o.v[1] -= 7 * dt * !!o.v[0]; for (const i of [0, 1, 2]) o.p[i] += o.v[i] * dt; }
    this.draw(this.big, this.balls, (o) => 1); this.draw(this.bits, this.dust, (o) => o.s * (1 - o.t / o.life)); this.big.visible = this.bits.visible = S.showOut;
  }
  dress(a, q, t) { a.cap.visible = q.white > 0; if (q.white > 0) a.cap.scale.setScalar(min(1, 0.3 + q.white * 0.5)); if (q.jolt > 0) a.root.rotation.z += 0.13 * q.jolt * sin(t * 38); } // 머리에 쌓인 눈은 천천히 녹고, 맞은 몸은 부르르 떤다
  draw(mesh, list, size) { mesh.count = list.length; list.forEach(({ p }, i) => { const k = size(list[i]); mesh.setMatrixAt(i, m4.makeScale(k, k, k).setPosition(...p)); }); if (list.length) mesh.instanceMatrix.needsUpdate = true; }
}
