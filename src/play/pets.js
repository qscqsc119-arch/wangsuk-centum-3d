// 펫: 바깥에서 부르면 달려와 등에 태워 준다. 타고 있으면 걷는 속도가 빨라진다. 건물에 들어가면 밖에서 기다리다가 나오면 다시 태우고, 들여보내면 내린다
// 이웃의 펫은 번호만 받아서 이 화면에서 그 이웃을 태운 모습으로 그린다. 어떤 펫을 불렀는지는 이 기기에만 남는다
import * as THREE from 'three';
import { get, set, toast } from '../store.js';
import { air, ready, tone } from '../sound.js';
import { blocked, push, support } from '../world/physics.js';
import { makePet } from '../world/pets.js';
import { LOW } from '../world/kit.js';
import { PETS, BOOST } from '../data/pets.js';
import { ACT, josa } from '../data/meet.js';

const KEY = 'wangsuk-pet', { sin, cos, atan2, hypot, abs, min, max, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), turn = (a) => atan2(sin(a), cos(a)), S = THREE.MathUtils.smoothstep, V = new THREE.Vector3();
const PALS = LOW ? 8 : 16, RIDE = 4, SMALL = 1.6, BODY = 0.52; // RIDE: 태울 때의 크기(등이 1m쯤), SMALL: 단체 사진에서 옆에 설 때의 크기, BODY: 벽에 파묻히지 않게 재는 몸의 반지름. PALS: 이웃의 펫은 가까운 이만큼만 그린다
const CRY = [() => [0, 0.17].forEach((t) => { tone(560, t, 0.1, 0.16, 'sawtooth', 300); air(t, 0.05, 0.08, 1500, 700, 1); }), () => { tone(620, 0, 0.16, 0.12, 'triangle', 980); tone(980, 0.14, 0.3, 0.12, 'triangle', 560); }, () => [0, 0.11, 0.22].forEach((t) => tone(1500, t, 0.07, 0.08, 'triangle', 2100)), () => { tone(330, 0, 0.2, 0.18, 'triangle', 430); tone(430, 0.2, 0.26, 0.16, 'triangle', 300); }, () => [0, 0.16, 0.32].forEach((t) => tone(740, t, 0.11, 0.09, 'square', 980)), () => [0, 0.19].forEach((t) => { tone(480, t, 0.14, 0.13, 'sawtooth', 360); tone(960, t, 0.12, 0.05, 'square', 700); })];

class Pal { // 펫 한 마리의 자리와 기분. m: 태운 정도(0 곁에 있음, 1 다 탔음), run: 부른 뒤 달려올 남은 시간, k: 되려는 크기
  constructor(i, b) { Object.assign(this, { i, b, p: { x: 0, y: 0, z: 0 }, from: null, vx: 0, vz: 0, face: 0, ph: 0, gait: 0, size: 0, k: RIDE, s: RIDE, m: 0, run: 0, joy: 0, sit: 0, low: 0, look: 0, nod: 0, up: 0, vy: 0, ox: 0, oz: 0, rest: 0, lift: 0, t: Math.random() * 20 }); }
  go(dt, tx, tz, cap, sp) { // (tx, tz)로 간다. cap은 가장 빠른 속도
    const p = this.p, dx = tx - p.x, dz = tz - p.z, d = hypot(dx, dz), k = d < 0.12 ? 0 : 3.6, l = d * k, c = l > cap ? cap / l : 1, e = 1 - Math.exp(-9 * dt), r = this.k > 2 ? BODY : 0.22; this.vx += (dx * k * c - this.vx) * e; this.vz += (dz * k * c - this.vz) * e;
    const n = max(1, Math.ceil((hypot(this.vx, this.vz) * dt) / 0.1)), bx = p.x, bz = p.z; for (let i = 0; i < n; i++) { p.x += (this.vx * dt) / n; p.z += (this.vz * dt) / n; push(sp, p, r, 0.5); } const y = support(sp, p.x, p.z, p.y); if (y > -50) p.y += (y - p.y) * (1 - Math.exp(-18 * dt));
    this.step(dt, hypot(p.x - bx, p.z - bz) / dt); if (hypot(p.x - bx, p.z - bz) > 0.25 * dt) this.face += turn(atan2(p.x - bx, bz - p.z) - this.face) * (1 - Math.exp(-10 * dt));
  }
  step(dt, v) { const big = this.k > 2; this.gait += (clamp(v / (big ? 7.5 : 2.6), 0, 1) - this.gait) * (1 - Math.exp(-9 * dt)); this.ph += min(v * (big ? 2.6 : 6.5), big ? 17 : 21) * dt; }
  hop(v = 2.2) { if (!this.up) this.vy = v; }
  tick(dt) { this.t += dt; this.vy -= 12 * dt; this.up = max(0, this.up + this.vy * dt); if (!this.up) this.vy = 0; this.joy = max(0, this.joy - dt / 2.4); this.s += (this.k - this.s) * (1 - Math.exp(-9 * dt)); }
  put(eye) { const { b, p, size: s } = this, o = b.root; o.visible = s > 0.02 && hypot(p.x - eye.x, p.y + 0.17 * this.s - eye.y, p.z - eye.z) > 0.26 * this.s; o.position.set(p.x, p.y + this.up, p.z); o.rotation.y = PI - this.face; o.scale.setScalar(this.s * max(0.01, 1 - (1 - s) ** 2 * (2.6 * (1 - s) - 1.6))); }
  draw(dt, to, sit, eye) { // 곁에 있을 때. to: 바라볼 곳
    const { b, p } = this, e = 1 - Math.exp(-7 * dt), a = turn(atan2(to.x - p.x, p.z - to.z) - this.face), still = this.gait < 0.15; this.tick(dt); if (still && abs(a) > 0.5) this.face += a * e * 0.5; this.look += ((still ? clamp(-a, -0.95, 0.95) : 0) - this.look) * e; this.nod += ((still ? -clamp(atan2(to.y - p.y - 0.25 * this.s, max(0.4, hypot(to.x - p.x, to.z - p.z))), 0, 0.55) : 0) - this.nod) * e; this.sit += ((still && sit) - this.sit) * e;
    b.pose(this.ph, this.gait, this.t, this.sit, min(1, this.joy * 1.6), this.look, this.nod); this.put(eye);
  }
  // 캐릭터 a를 태운다. (x, y, z)는 캐릭터가 서 있을 자리, face는 보는 쪽, bow는 맞절하는 정도. 벽에 가까우면 머리가 파묻히지 않게 뒤로 물러난다(몸에서 머리까지 조금씩 옮겨 가며 재서 벽 너머로 밀려나지 않는다)
  carry(dt, a, x, y, z, face, air, sp, eye, bow = 0) {
    const { b, p } = this, w = S(this.m, 0, 1), e = 1 - Math.exp(-9 * dt), W = this.was, v = W ? hypot(x - W[0], z - W[1]) / dt : 0, r = a.root; this.was = [x, z]; this.tick(dt); this.step(dt, air || v > 40 ? 0 : v); if (air) this.gait += (0.9 - this.gait) * e * 2;
    const fx = sin(face) * 0.17, fz = -cos(face) * 0.17, c = { x, y, z }; push(sp, c, BODY, 1.3); for (let n = 0; n < 10; n++) { const k = n < 5 ? 1 : -1; c.x += fx * k; c.z += fz * k; push(sp, c, BODY, 1.3); } if ([0.4, 0.7, 1].some((k) => blocked(sp, x + (c.x - x) * k, y + 0.8, z + (c.z - z) * k, 0.02))) { c.x = x; c.z = z; } const ox = c.x - x, oz = c.z - z, l = max(1, hypot(ox, oz) / 1.2); this.ox += (ox / l - this.ox) * e; this.oz += (oz / l - this.oz) * e;
    this.rest = v > 0.35 || air ? 0 : this.rest + dt; const idle = this.rest > 1.2, f = this.from; this.look += ((idle ? 0.6 * sin(this.t * 0.8) : 0) - this.look) * e; this.low += (max(bow, idle ? S(sin(this.t * 0.45), 0.86, 0.95) : 0) - this.low) * e; this.sit = this.nod = 0;
    p.x = x + this.ox; p.y = y; p.z = z + this.oz; if (w < 1 && f) { p.x += (f.x - p.x) * (1 - w); p.y += (f.y - p.y) * (1 - w); p.z += (f.z - p.z) * (1 - w); this.face += turn(face - this.face) * w; } else this.face = face;
    b.pose(this.ph, this.gait, this.t, 0, min(1, this.joy * 1.6), this.look, 0, this.low, w); this.put(eye); b.root.updateMatrix(); b.seat(V).applyMatrix4(b.root.matrix); const { x: hx, z: hz } = b.hull.rotation; this.lift = w * (b.top * RIDE + (a.c.pet ? 0.1 : -0.325 * a.c.h));
    r.position.set(x + (V.x - x) * w, y + (V.y - y) * w + sin(PI * w) * 0.5, z + (V.z - z) * w); if (w > 0.4) { r.rotation.set(b.id === 'pengu' ? 0 : hx * 0.4, PI - face, hz * 0.7); const h = r.position.y; a.ride(this.gait, sin(this.ph)); r.position.y += (h - r.position.y) * (1 - w); } // 폴짝 뛰어 등에 올라탄다
  }
}

export default class Pets {
  constructor(sim) {
    Object.assign(this, { sim, me: null, old: [], pool: PETS.map(() => []), told: false }); sim.pets = this; this.root = new THREE.Group(); sim.scene.add(this.root); try { this.saved = PETS.findIndex((q) => q.id === localStorage.getItem(KEY)); } catch { this.saved = -1; }
    addEventListener('keydown', (e) => { const s = get(); if (e.code !== 'KeyP' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || s.screen !== 'play' || s.view !== 'walk' || s.notice || s.recs || s.pets || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; if (!s.yard || s.ride) toast(s.ride ? '배달하는 동안에는 펫을 부를 수 없어요' : '펫은 바깥에서만 부를 수 있어요'); else if (this.me) this.away(); else set({ pets: true }); });
  }
  get code() { return this.me ? this.me.i + 1 : 0; } // 이웃에게 보내는 번호
  get on() { const q = this.me; return !!q && q.size > 0 && q.m > 0.5; } // 지금 타고 있는지
  get lift() { return this.me?.size ? this.me.lift : 0; } // 등에 타서 눈높이가 올라간 만큼
  speed() { return this.on ? BOOST : 1; }
  open(area, x, z) { return area === 'site' && !(z > 300 && this.sim.station.under(x, z)); } // 바깥인지. 왕숙역 지붕 밑은 실내로 본다
  keep(id) { try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch { /* 이번에만 기억한다 */ } }
  body(i, mine) { const b = this.pool[i].pop() || makePet(PETS[i].id); b.root.traverse((o) => { o.castShadow = mine; }); b.out(!mine); this.root.add(b.root); return b; }
  drop(q) { q.b.root.visible = false; this.pool[q.i].push(q.b); }
  cry(i) { if (ready()) CRY[i](); }

  // ── 부르기와 들여보내기 ──
  call(i, quiet) {
    if (this.me?.i === i) return this.pat(); if (!quiet && !get().yard) return toast('펫은 바깥에서만 부를 수 있어요'); if (this.me) this.leave(); const q = (this.me = new Pal(i, this.body(i, true))); set({ pet: PETS[i].id }); this.keep(PETS[i].id); if (quiet) return; this.spot(q, true); q.size = 0.01; q.run = 2.2; q.joy = 1; this.cry(i); toast(`${josa(PETS[i].name, '이', '가')} 달려와요! 등에 타면 걸음이 빨라져요`);
  }
  leave() { const q = this.me, { yaw } = this.sim; this.me = null; if (!q.size) return this.drop(q); if (q.m) { q.p = { x: q.p.x + cos(yaw) * 1.2, y: q.p.y, z: q.p.z + sin(yaw) * 1.2 }; q.m = 0; } q.joy = 1; q.hop(2.6); this.old.push(q); }
  away() { const q = this.me; if (!q) return; this.leave(); set({ pet: '' }); this.keep(''); this.cry(q.i); toast(`${josa(PETS[q.i].name, '을', '를')} 들여보냈어요`); }
  pat() { const q = this.me; if (!q) return; q.joy = 1.4; q.hop(1.8); this.cry(q.i); }
  spot(q, far) { // 설 자리: 부를 때는 앞쪽 멀리서 달려오고, 사진을 찍을 때는 바로 곁에 선다
    const { p, yaw } = this.sim, sp = this.sim.spaces(), r0 = q.k > 2 ? BODY : 0.22, list = far ? [8, 6, 4.5, 3, 2].flatMap((r) => [0.35, -0.35, 0.1, 0.8, -0.8].map((a) => [r, a])) : [PI / 2, -PI / 2, 1, -1].map((a) => [0.85, a]);
    for (const [r, a] of list) { const x = p.x + sin(yaw + a) * r, z = p.z - cos(yaw + a) * r, y = support(sp, x, z, p.y + 0.3); if (abs(y - p.y) < 0.7 && !push(sp, { x, y, z }, r0, 0.5) && ![0.2, 0.4, 0.6, 0.8, 1].some((k) => blocked(sp, p.x + (x - p.x) * k, p.y + 0.5, p.z + (z - p.z) * k, 0.05))) { q.p = { x, y, z }; q.face = atan2(p.x - x, z - p.z); return; } }
    q.p = { x: p.x, y: p.y, z: p.z }; q.face = yaw;
  }

  frame(dt) {
    const s = get(), { sim } = this, play = s.screen === 'play', o = sim.p, eye = sim.cam.position, out = this.open(sim.area, o.x, o.z); this.root.visible = play; if (!play) return; if (this.saved >= 0 && !s.fade) { this.call(this.saved, true); this.saved = -1; }
    const q = this.me; if (out !== s.yard) { set({ yard: out }); if (!out && q?.size && !this.told) { this.told = true; toast(`${josa(PETS[q.i].name, '은', '는')} 밖에서 기다릴게요`); } }
    this.old = this.old.filter((a) => { a.size = max(0, a.size - dt * 2.6); a.face += dt * 10; a.draw(dt, o, false, eye); if (!a.size) this.drop(a); return a.size; }); this.pals(dt, eye); if (!q) return;
    const photo = s.view === 'fun' && sim.fun === sim.photo; if (!out || s.view === 'win' || (s.view === 'fun' && !photo)) { q.size = q.m = q.run = 0; q.was = null; q.b.root.visible = false; return; } // 건물 안이거나 놀이하는 동안에는 기다린다
    const sp = sim.spaces(), a = sim.yaw, d = hypot(q.p.x - o.x, q.p.z - o.z), fresh = !q.size; q.size = min(1, q.size + dt * 3.4);
    if (photo) { q.k = SMALL; if (q.m || fresh || d > 2) { q.m = q.run = 0; this.spot(q); } q.go(dt, o.x + cos(a) * 0.75, o.z + sin(a) * 0.75, 3, sp); q.draw(dt, eye, 1, eye); return; }
    q.k = RIDE; if (q.run > 0) { q.run = d < 1.7 ? 0 : q.run - dt; q.go(dt, o.x, o.z, 9, sp); q.draw(dt, { x: o.x, y: o.y + 1, z: o.z }, 0, eye); return; }
    if (fresh) q.m = 1; else if (!q.m) q.from = { ...q.p }; q.m = min(1, q.m + dt * 2.6); q.carry(dt, sim.actor, o.x, sim.vis, o.z, sim.face, !sim.ground, sp, eye, s.view === 'walk' ? sim.seol.nod : 0); if (!s.fp && sim.thin < 0.5) q.b.root.visible = false;
  }
  // ── 이웃의 펫 ──
  pals(dt, eye) {
    const M = this.sim.meet; if (!M) return; const L = [...M.peers.values()].filter((n) => n.pet || n.s[9]); if (!L.length) return; for (const n of L) n.gap = hypot(n.p[0] - eye.x, n.p[2] - eye.z) - (n.pet ? 4 : 0); L.sort((a, b) => a.gap - b.gap);
    L.forEach((n, k) => {
      const i = (n.s[9] || 0) - 1, [x, y, z] = n.p, act = n.s[6], photo = act >= ACT.hi, show = n.s[1] === 0 && (!act || photo) && this.open('site', x, z), a = PI - n.r; let q = n.pet; if (q && (!n.b || q.i !== i || k >= PALS)) { this.drop(q); q = n.pet = null; } if (!q) { if (!n.b || i < 0 || k >= PALS) return; q = n.pet = new Pal(i, this.body(i, false)); }
      q.size = show ? min(q.size + dt * 3, 1, n.v) : 0; q.m = +(show && !photo); q.k = photo ? SMALL : RIDE; if (n.hi > 2.9) q.joy = 1; if (!q.size) { q.b.root.visible = false; q.was = null; } else if (photo) { q.p = { x: x + cos(a) * 0.75, y, z: z + sin(a) * 0.75 }; q.gait = 0; q.face = a; q.draw(dt, { x: x + sin(a) * 5, y: y + 1, z: z - cos(a) * 5 }, 1, eye); }
    });
  }
  take(n, a, dt) { const q = n.pet; if (!q?.m || !q.size || n.s[6]) return false; q.carry(dt, a, ...n.p, PI - n.r, abs(n.up) > 1.3, [this.sim.sp.site], this.sim.cam.position); return true; } // 이웃의 몸을 등에 앉힌다 (online.js가 자세를 잡을 때 부른다)
  hit(x, y) { const q = this.me; if (!q || q.size < 0.9 || !q.b.root.visible) return false; const { w, h, cam } = this.sim, v = q.b.head(new THREE.Vector3()), r = max(44, (h * 0.17 * q.s) / (2 * Math.tan((cam.fov * PI) / 360) * v.distanceTo(cam.position))); v.project(cam); const ok = v.z < 1 && hypot(((v.x + 1) / 2) * w - x, ((1 - v.y) / 2) * h - y) < r; if (ok) this.pat(); return ok; } // 펫을 톡 누르면 쓰다듬는다
}
