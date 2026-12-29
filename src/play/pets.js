// 펫: 부르면 달려와 곁에서 같이 다니고 걷는 속도가 빨라진다. 가만히 서 있으면 둘레를 돌아다니며 논다. 들여보내면 원래 속도로 돌아온다
// 이웃의 펫은 번호만 받아서 이 화면에서 그 이웃 곁을 따라다니게 그린다. 어떤 펫을 불렀는지는 이 기기에만 남는다
import * as THREE from 'three';
import { get, set, toast } from '../store.js';
import { air, ready, tone } from '../sound.js';
import { blocked, push, support } from '../world/physics.js';
import { makePet } from '../world/pets.js';
import { LOW } from '../world/kit.js';
import { PETS, BOOST } from '../data/pets.js';
import { ACT, josa } from '../data/meet.js';

const KEY = 'wangsuk-pet', { sin, cos, atan2, hypot, abs, min, max, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), turn = (a) => atan2(sin(a), cos(a)), rnd = (a, b) => a + Math.random() * (b - a);
const PALS = LOW ? 8 : 16, SIDE = 0.85, BIG = 1.35; // BIG: 휴대폰에서도 얼굴이 보이게 실제 아기 동물보다 크게 그린다. PALS: 이웃의 펫은 가까운 이만큼만 그린다
const CRY = [() => [0, 0.17].forEach((t) => { tone(560, t, 0.1, 0.16, 'sawtooth', 300); air(t, 0.05, 0.08, 1500, 700, 1); }), () => { tone(620, 0, 0.16, 0.12, 'triangle', 980); tone(980, 0.14, 0.3, 0.12, 'triangle', 560); }, () => [0, 0.11, 0.22].forEach((t) => tone(1500, t, 0.07, 0.08, 'triangle', 2100)), () => { tone(330, 0, 0.2, 0.18, 'triangle', 430); tone(430, 0.2, 0.26, 0.16, 'triangle', 300); }, () => [0, 0.16, 0.32].forEach((t) => tone(740, t, 0.11, 0.09, 'square', 980)), () => [0, 0.19].forEach((t) => { tone(480, t, 0.14, 0.13, 'sawtooth', 360); tone(960, t, 0.12, 0.05, 'square', 700); })];

class Pal { // 펫 한 마리의 자리와 기분
  constructor(i, b) { Object.assign(this, { i, b, p: { x: 0, y: 0, z: 0 }, vx: 0, vz: 0, face: 0, ph: 0, gait: 0, size: 0, sit: 0, joy: 0, low: 0, look: 0, nod: 0, up: 0, vy: 0, act: 'sit', left: 1, goal: null, lost: 0, side: 1, t: Math.random() * 20 }); }
  // (tx, tz)로 간다. (ox, oz)는 주인이 움직이는 속도, cap은 가장 빠른 속도, S가 있으면 벽에 막힌다
  go(dt, tx, tz, ox, oz, cap, S) {
    const p = this.p, dx = tx - p.x, dz = tz - p.z, d = hypot(dx, dz), k = d < 0.12 ? 0 : 3.6; let x = ox + dx * k, z = oz + dz * k; const l = hypot(x, z); if (l > cap) { x *= cap / l; z *= cap / l; } const e = 1 - Math.exp(-9 * dt); this.vx += (x - this.vx) * e; this.vz += (z - this.vz) * e;
    const n = S ? max(1, Math.ceil((hypot(this.vx, this.vz) * dt) / 0.1)) : 1, bx = p.x, bz = p.z; let hit = false; for (let i = 0; i < n; i++) { p.x += (this.vx * dt) / n; p.z += (this.vz * dt) / n; if (S && push(S, p, 0.2, 0.5)) hit = true; }
    const v = hypot(p.x - bx, p.z - bz) / dt; this.gait += (clamp(v / 2.6, 0, 1.15) - this.gait) * e; this.ph += min(v * 6.5, 21) * dt; if (v > 0.25) this.face += turn(atan2(p.x - bx, bz - p.z) - this.face) * (1 - Math.exp(-10 * dt)); return hit;
  }
  hop(v = 2.2) { if (!this.up) this.vy = v; }
  draw(dt, to, still, eye) { // to: 바라볼 곳
    const { b, p } = this, e = 1 - Math.exp(-7 * dt); this.t += dt; this.vy -= 12 * dt; this.up = max(0, this.up + this.vy * dt); if (!this.up) this.vy = 0; let a = turn(atan2(to.x - p.x, p.z - to.z) - this.face); if (still && abs(a) > 1 && this.act !== 'spin') this.face += a * e * 0.5; if (this.act === 'spin' && still) { this.face += 9 * dt; a = 0; }
    const d = max(0.4, hypot(to.x - p.x, to.z - p.z)), sit = still && this.act === 'sit' ? 1 : 0; this.look += ((still ? clamp(-a, -0.95, 0.95) : 0) - this.look) * e; this.nod += ((still && this.act !== 'sniff' ? -clamp(atan2(to.y - p.y - 0.35, d), 0, 0.55) : 0) - this.nod) * e; this.sit += (sit - this.sit) * e; this.low += ((still && this.act === 'sniff') - this.low) * e; this.joy = max(0, this.joy - dt / 2.4);
    const o = b.root, s = this.size; o.visible = s > 0.02 && !(hypot(p.x - eye.x, p.y + 0.3 - eye.y, p.z - eye.z) < 0.5); o.position.set(p.x, p.y + this.up, p.z); o.rotation.y = PI - this.face; o.scale.setScalar(BIG * max(0.01, 1 - (1 - s) ** 2 * (2.6 * (1 - s) - 1.6))); b.pose(this.ph, min(1, this.gait), this.t, this.sit, min(1, this.joy * 1.6), this.look, this.nod, this.low);
  }
}

export default class Pets {
  constructor(sim) {
    Object.assign(this, { sim, me: null, old: [], pool: PETS.map(() => []), idle: 0, was: null }); sim.pets = this; this.root = new THREE.Group(); sim.scene.add(this.root); try { this.saved = PETS.findIndex((q) => q.id === localStorage.getItem(KEY)); } catch { this.saved = -1; }
    addEventListener('keydown', (e) => { const s = get(); if (e.code !== 'KeyP' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || s.screen !== 'play' || s.view !== 'walk' || s.notice || s.recs || s.pets || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; if (this.me) this.away(); else set({ pets: true }); });
  }
  get code() { return this.me ? this.me.i + 1 : 0; } // 이웃에게 보내는 번호
  speed(out) { return this.me ? BOOST[out ? 'out' : 'in'] : 1; }
  keep(id) { try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch { /* 이번에만 기억한다 */ } }
  body(i, mine) { const b = this.pool[i].pop() || makePet(PETS[i].id); b.root.traverse((o) => { o.castShadow = mine; }); b.out(!mine); this.root.add(b.root); return b; }
  drop(q) { q.b.root.visible = false; this.pool[q.i].push(q.b); }
  cry(i, v) { if (ready()) CRY[i](v); }

  // ── 부르기와 들여보내기 ──
  call(i, quiet) {
    if (this.me?.i === i) return this.pat(); const name = PETS[i].name; if (this.me) this.old.push(this.me); this.me = new Pal(i, this.body(i, true)); this.spot(this.me, true); this.me.joy = 1; this.idle = 0; set({ pet: PETS[i].id }); this.keep(PETS[i].id); if (quiet) return; this.cry(i); toast(`${josa(name, '이', '가')} 왔어요! 걸음이 빨라지고, 톡 누르면 쓰다듬어요`);
  }
  away() { const q = this.me; if (!q) return; this.old.push(q); this.me = null; q.joy = 1; q.hop(2.6); set({ pet: '' }); this.keep(''); this.cry(q.i); toast(`${josa(PETS[q.i].name, '을', '를')} 들여보냈어요`); }
  pat() { const q = this.me; if (!q) return; q.joy = 1.4; q.act = 'sit'; q.left = 3; q.goal = null; q.hop(1.8); this.cry(q.i); }
  // 설 자리: 부를 때는 앞쪽 멀리서 달려오고, 놓쳤을 때는 바로 곁에서 나타난다
  spot(q, far) {
    const { p, yaw, area } = this.sim, S = this.sim.spaces(), y0 = area === 'car' ? this.sim.vis : p.y; q.size = 0; q.vx = q.vz = q.lost = 0; q.goal = null; const list = far && area !== 'car' ? [5.5, 4, 2.8, 1.8].flatMap((r) => [0.4, -0.4, 0.15, 0.8, -0.8].map((a) => [r, a])) : []; for (const a of [1.2, -1.2, 0.6, -0.6, 2.2, -2.2, PI]) list.push([area === 'car' ? 0.55 : 0.85, a]);
    for (const [r, a] of list) { const x = p.x + sin(yaw + a) * r, z = p.z - cos(yaw + a) * r, y = support(S, x, z, y0 + 0.3); if (abs(y - y0) < 0.7 && !push(S, { x, y, z }, 0.22, 0.5) && ![0.2, 0.4, 0.6, 0.8, 1].some((k) => blocked(S, p.x + (x - p.x) * k, y0 + 0.5, p.z + (z - p.z) * k, 0.05))) { q.p = { x, y, z }; q.face = atan2(p.x - x, z - p.z); return; } }
    q.p = { x: p.x, y: y0, z: p.z }; q.face = yaw;
  }

  frame(dt) {
    const s = get(), { sim } = this, play = s.screen === 'play', q = this.me, o = sim.p, eye = sim.cam.position; this.root.visible = play; if (!play) return; if (this.saved >= 0 && !s.fade) { this.call(this.saved, true); this.saved = -1; }
    this.old = this.old.filter((a) => { a.size = max(0, a.size - dt * 2.6); a.face += dt * 10; a.draw(dt, o, false, eye); if (!a.size) this.drop(a); return a.size; }); this.pals(dt, eye);
    const w = this.was, vx = w ? (o.x - w.x) / dt : 0, vz = w ? (o.z - w.z) / dt : 0, spd = hypot(vx, vz), jump = !w || spd * dt > 2.5; this.was = { x: o.x, z: o.z }; if (!q) return;
    const pose = s.view === 'fun' && sim.fun === sim.photo, rest = /gym|golf|fun/.test(s.view) && !pose, car = sim.area === 'car', y0 = car ? sim.vis : o.y, d = hypot(q.p.x - o.x, q.p.z - o.z); this.idle = spd > 0.35 ? 0 : this.idle + dt;
    let still = this.idle > 0.3, to = { x: o.x, y: y0 + sim.actor.c.h * 0.8, z: o.z }, show = 1;
    if (rest) { q.act = 'sit'; q.gait = 0; still = true; const ax = o.x - eye.x, az = o.z - eye.z, k = clamp(((q.p.x - eye.x) * ax + (q.p.z - eye.z) * az) / (ax * ax + az * az || 1), 0, 1); show = +(d > 0.75 && d < 7 && hypot(eye.x + ax * k - q.p.x, eye.z + az * k - q.p.z) > 0.6); } // 놀이하는 동안에는 앉아서 기다린다. 화면을 가리면 잠깐 숨는다
    else {
      const S = sim.spaces(), a = sim.yaw, fx = sin(a), fz = -cos(a), open = sim.area === 'site' || sim.area === 'park', side = car ? 0.45 : open ? SIDE : 0.6; if (jump || d > 8 || q.lost > 0.35) this.spot(q, false); if (sim.vy > 3) q.hop(3);
      let tx = o.x + cos(a) * side * q.side, tz = o.z + sin(a) * side * q.side; const lead = car ? 0.5 : s.fp ? 2.7 : open ? 0.5 : 1.05; tx += fx * lead; tz += fz * lead; let hit = false;
      if (pose) { to = eye; q.act = 'sit'; hit = q.go(dt, o.x + cos(a) * 0.7, o.z + sin(a) * 0.7, 0, 0, 3, S); still = q.gait < 0.15; }
      else if (this.idle < 1.1 || car) { q.goal = null; q.left = 0.6; q.act = 'sit'; const stay = still && !car && d < 1.5; hit = q.go(dt, stay ? q.p.x : tx, stay ? q.p.z : tz, vx, vz, max(spd * 1.5 + 1.6, 4), S); still &&= q.gait < 0.2; if (hit && !still && (q.bump = (q.bump || 0) + dt) > 0.3) { q.side *= -1; q.bump = 0; } } // 한쪽이 벽이면 다른 쪽 곁으로 옮긴다. 실내는 카메라가 가까워 곁에 두면 화면 밖이라 앞장세운다
      else { // 서 있는 동안 둘레를 돌아다닌다: 한 군데 가서 놀고, 또 다른 데로 간다
        if (!q.goal && (q.left -= dt) < 0 && q.joy < 0.1) { const home = sim.area === 'unit' || sim.area === 'hall', r = home ? rnd(0.7, 1.4) : rnd(1.1, 2.8), b = a + rnd(-1.2, 1.2) * (s.fp ? 0.45 : sim.cam.aspect < 0.8 ? 0.7 : 1), g = { x: o.x + sin(b) * (s.fp ? r + 1.1 : r), z: o.z - cos(b) * (s.fp ? r + 1.1 : r), t: 3.5, v: rnd(1.1, 2.2) }, y = support(S, g.x, g.z, y0 + 0.3); if (abs(y - y0) < 0.4 && !push(S, { x: g.x, y, z: g.z }, 0.22, 0.5)) q.goal = g; else q.left = 0.2; }
        const g = q.goal; if (g) { hit = q.go(dt, g.x, g.z, 0, 0, g.v, S); g.t -= dt * (hit ? 4 : 1); still = false; if (g.t < 0 || hypot(g.x - q.p.x, g.z - q.p.z) < 0.16) { q.goal = null; q.act = ['sit', 'sit', 'sniff', 'spin', 'hop'][Math.floor(rnd(0, 5))]; q.left = q.act === 'spin' ? 1.4 : rnd(1.8, 3.6); } } else { q.go(dt, q.p.x, q.p.z, 0, 0, 1, S); if (q.act === 'hop') q.hop(1.9); }
      }
      const r = sim.actor.c.r + 0.27, l = hypot(q.p.x - o.x, q.p.z - o.z); if (l < r && !car) { const k = l > 0.01 ? (r - l) / l : 0; q.p.x += (q.p.x - o.x) * k; q.p.z += (q.p.z - o.z) * k; } // 몸이 겹치지 않게
      const y = support(S, q.p.x, q.p.z, q.p.y); if (car) q.p.y = y0; else if (y > -50) q.p.y += (y - q.p.y) * (1 - Math.exp(-(y > q.p.y ? 22 : 12) * dt)); const l2 = hypot(q.p.x - o.x, q.p.z - o.z); q.lost = !car && (y < -50 || abs(q.p.y - y0) > 1.3 || (l2 > 3.4 && this.idle < 1 && s.view === 'walk' && q.size > 0.9 && hit)) ? q.lost + dt : 0;
    }
    q.size = clamp(q.size + (show && !s.fade ? dt * 3.2 : -dt * 5), 0, 1); q.draw(dt, to, still, eye);
  }
  // ── 이웃의 펫 ──
  pals(dt, eye) {
    const M = this.sim.meet; if (!M) return; const L = [...M.peers.values()].filter((n) => n.pet || n.s[9]); if (!L.length) return; for (const n of L) n.gap = hypot(n.p[0] - eye.x, n.p[2] - eye.z) - (n.pet ? 4 : 0); L.sort((a, b) => a.gap - b.gap);
    L.forEach((n, k) => {
      const i = (n.s[9] || 0) - 1, [x, y, z] = n.p, a = PI - n.r, busy = n.s[6] && n.s[6] < ACT.hi; let q = n.pet; if (q && (!n.b || q.i !== i || k >= PALS)) { this.drop(q); q = n.pet = null; } if (!q) { if (!n.b || i < 0 || k >= PALS) return; q = n.pet = new Pal(i, this.body(i, false)); q.p = { x: x + cos(a) * SIDE, y, z: z + sin(a) * SIDE }; q.face = a; n.w = [x, z]; q.rest = 0; }
      const vx = (x - n.w[0]) / dt, vz = (z - n.w[1]) / dt, spd = hypot(vx, vz); n.w = [x, z]; if (hypot(q.p.x - x, q.p.z - z) > 6) { q.p.x = x + cos(a) * SIDE; q.p.z = z + sin(a) * SIDE; q.size = 0; } q.rest = spd > 0.35 ? 0 : q.rest + dt; const still = q.rest > 0.5;
      q.go(dt, still ? q.p.x : x + cos(a) * SIDE + sin(a) * 0.3, still ? q.p.z : z + sin(a) * SIDE - cos(a) * 0.3, still ? 0 : vx, still ? 0 : vz, spd * 1.5 + 1.6); q.p.y += (y - q.p.y) * min(1, dt * 14); if (still && (q.left -= dt) < 0) { q.act = q.act === 'sit' ? ['sniff', 'spin', 'hop'][Math.floor(rnd(0, 3))] : 'sit'; q.left = q.act === 'sit' ? rnd(3, 7) : 1.4; if (q.act === 'hop') q.hop(2); } if (n.hi > 2.9) q.joy = 1;
      q.size = min(clamp(q.size + (busy ? -dt * 5 : dt * 3), 0, 1), n.v); q.draw(dt, { x, y: y + 1.2, z }, still, eye);
    });
  }
  hit(x, y) { const q = this.me; if (!q || q.size < 0.9 || !q.b.root.visible) return false; const { w, h, cam } = this.sim, v = new THREE.Vector3(q.p.x, q.p.y + 0.35, q.p.z), r = max(40, (h * 0.42) / (2 * Math.tan((cam.fov * PI) / 360) * v.distanceTo(cam.position))); v.project(cam); const ok = v.z < 1 && hypot(((v.x + 1) / 2) * w - x, ((1 - v.y) / 2) * h - y) < r; if (ok) this.pat(); return ok; } // 펫을 톡 누르면 쓰다듬는다
}
