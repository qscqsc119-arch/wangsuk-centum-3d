// 과속 단속: 배달 오토바이로 제한 속도를 넘겨 몇 초 달리면 경찰 오토바이가 내가 지나온 길을 따라 쫓아온다. 잡히면 잠깐 서고 벌금을 내며, 멀리 따돌리거나 오래 버티면 놓친다. 모양과 규칙은 모두 연출이다
import * as THREE from 'three';
import { get } from '../store.js';
import { ready, tone } from '../sound.js';
import { FONT, Geo, LOW, U, canvas } from '../world/kit.js';
import { part } from '../world/actor.js';
import { scooter, courier } from '../world/scooter.js';
import { LIMIT, FINE } from '../data/rider.js';

const { PI, sin, atan2, hypot, max, min, exp } = Math, wrap = (a) => atan2(Math.sin(a), Math.cos(a)), STEP = 0.8, KEEP = 150; // 지나온 길을 적는 간격(m)과 개수
export default class Police {
  constructor(rider) {
    Object.assign(this, { R: rider, sim: rider.sim, heat: 0, rest: 0, on: false, t: 0, trail: [], len: 0, c: 0, face: 0, note: 0 }); const o = (this.o = new THREE.Group()), g = (fn) => part((q) => q.at(0, 0, 0, -PI / 2, () => fn(q)));
    o.add(g((q) => { scooter(q, 'a', '#f7f9fb', LOW ? 1 : 2, '#22406f'); courier(q, 'a', '#f7f9fb'); q.box('a', -0.9, 0.52, -0.176, -0.2, 0.6, 0.176, '#22406f'); q.box('a', -0.52, 1.36, -0.2, -0.42, 1.42, 0.2, '#2b2f31'); }));
    this.lamps = ['#ff3b30', '#2f6bff'].map((c, i) => { const s = new Geo(); s.box('a', -0.55, 1.4, i ? 0.01 : -0.2, -0.39, 1.5, i ? 0.2 : -0.01, '#ffffff'); const m = new THREE.Mesh(s.geo('a'), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); m.rotation.y = -PI / 2; o.add(m); return m; });
    const c = canvas(128, 64, (q, w, h) => { q.fillStyle = '#22406f'; q.fillRect(0, 0, w, h); q.fillStyle = '#fff'; q.font = `800 40px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('경찰', w / 2, h / 2 + 2); }), t = new THREE.CanvasTexture(c), sign = new THREE.MeshBasicMaterial({ map: t }); t.colorSpace = THREE.SRGBColorSpace; for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), sign); m.position.set(s * 0.262, 1.0, -0.87); m.rotation.y = (s * PI) / 2; o.add(m); } this.sign = sign;
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); this.halo.position.set(0, 1.5, -0.47); this.halo.scale.setScalar(2.4); o.add(this.halo); o.visible = false; rider.root.add(o);
  }
  get gap() { return this.on ? this.len - this.c : 0; }
  clear(rest = 4) { this.on = false; this.heat = 0; this.rest = rest; this.o.visible = false; this.stay = 0; if (this.R.nav) this.R.nav.dots = null; this.trail.length = 0; this.len = this.c = 0; }
  at(s) { const L = this.trail; let i = L.length - 1; while (i > 0 && L[i - 1][2] > s) i--; const b = L[i], a = L[max(0, i - 1)], k = b[2] > a[2] ? min(1, max(0, (s - a[2]) / (b[2] - a[2]))) : 1; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
  tick(dt, v, ok) { // v: 지금 빠르기(m/s), ok: 오토바이를 타고 바깥을 달리는 중
    const { R, sim: S, trail: L } = this, p = S.p; this.rest = max(0, this.rest - dt); if (!ok) { if (this.on && get().view === 'walk' && !S.busy) { if (this.gap < 14 && this.t > 1) this.caught(); else { this.clear(); R.say('경찰을 따돌렸어요!'); } } else if (!this.on) this.clear(this.rest); return; }
    const z = L[L.length - 1], m = z ? hypot(p.x - z[0], p.z - z[1]) : 9; if (m > 12) { this.clear(this.rest); L.push([p.x, p.z, 0]); } else if (m > STEP) { this.len += m; L.push([p.x, p.z, this.len]); if (L.length > KEEP && !this.on) L.shift(); }
    if (this.stay > 0) { this.blink(); if ((this.stay -= dt) <= 0) this.clear(this.rest); return; }
    if (!this.on) { this.heat = max(0, min(4, this.heat + (v > LIMIT ? dt : -dt * 0.7))); if (this.heat > 3.2 && !this.rest && L.length > 12) this.begin(); return; }
    this.t += dt; const far = this.gap, speed = far > 12 ? 11.3 : 10.2; this.c = min(this.len, this.c + speed * min(1, this.t / 0.8) * dt); const [x, y] = this.at(this.c), [a, b] = this.at(min(this.len, this.c + 1.6)), o = this.o; if (hypot(a - x, b - y) > 0.05) this.face += wrap(atan2(a - x, -(b - y)) - this.face) * (1 - exp(-9 * dt)); o.position.set(x, 0.012 * sin(S.t * 26), y); o.rotation.set(0, PI - this.face, 0);
    R.nav.dots = [[x, y, this.blink() ? '#e0332a' : '#2f6bff']]; if ((this.note -= dt) <= 0 && ready()) { this.note = 0.42; this.hi = !this.hi; const q = 0.035 + 0.055 * max(0, 1 - far / 45); tone(this.hi ? 760 : 570, 0, 0.4, q, 'triangle'); tone(this.hi ? 1520 : 1140, 0, 0.36, q * 0.25, 'sine'); }
    if (hypot(x - p.x, y - p.z) < 1.9) return this.caught(); if (far > 40 || this.t > 24) { this.clear(16); R.say('경찰을 따돌렸어요!', '이제 천천히 달려요'); }
  }
  begin() { const L = this.trail; this.on = true; this.t = 0; this.note = 0; this.c = max(L[0][2], this.len - 15); const [x, z] = this.at(this.c), [a, b] = this.at(min(this.len, this.c + 1.6)); this.face = atan2(a - x, -(b - z)); this.o.position.set(x, 0, z); this.o.visible = true; this.R.say('과속 단속!', '경찰이 쫓아와요'); navigator.vibrate?.([60, 60, 60]); }
  blink() { this.sign.color.setScalar(1 - 0.6 * U.night.value); const f = (this.sim.t * 5) % 2 < 1; this.lamps[0].material.color.set(f ? '#ff3b30' : '#5a1512'); this.lamps[1].material.color.set(f ? '#14244f' : '#3f7bff'); this.halo.material.color.set(f ? '#ff5a4a' : '#4f86ff'); return f; }
  caught() { // 앞을 비스듬히 막아서고, 멈춰 있는 동안 그대로 있다가 사라진다
    const { R, sim: S } = this, a = S.face, p = S.p; this.clear(18); this.stay = R.halt = 2.6; this.o.visible = true; this.o.position.set(p.x + sin(a) * 2.5 - Math.cos(a) * 0.7, 0, p.z - Math.cos(a) * 2.5 - sin(a) * 0.7); this.o.rotation.set(0, PI - (a + 1.15), 0); this.sim.v.set(0, 0); R.fine = (R.fine || 0) + FINE; R.combo = 0; if (ready()) [523, 392, 330].forEach((f, i) => tone(f, i * 0.14, 0.2, 0.09, 'square')); R.booked(); }
}
const glow = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(0.3, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
