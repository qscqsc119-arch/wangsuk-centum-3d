// 배달 사진: 문 앞에 놓은 음식을 찍어야 배달이 끝난다. 사진은 이 기기 안에서만 만들어 결과 화면에 한 번 보여 주고 버린다
import * as THREE from 'three';
import { set } from '../store.js';
import { sound } from '../sound.js';
import { blocked } from '../world/physics.js';
import { canvas } from '../world/kit.js';

const { PI, atan, atan2, tan, abs, hypot, min, max } = Math, RATIO = 3 / 4, FOV = 56, V = new THREE.Vector3(), clamp = (v, a, b) => min(b, max(a, v));
export default class Shot {
  constructor(rider) { Object.assign(this, { R: rider, sim: rider.sim, lens: new THREE.PerspectiveCamera(FOV, RATIO, 0.05, 80), fire: false, url: '', t: 0, turn: [0, 0] }); this.lens.rotation.order = 'YXZ'; }
  start() { // 문에서 물러날 수 있는 데까지 물러나 음식을 내려다본다
    const { sim: S, R } = this, q = R.o.door, b = R.bag.position, dx = q.out[0] - q.p[0], dz = q.out[2] - q.p[2], l = hypot(dx, dz), at = (d) => [q.p[0] + (dx / l) * d, q.p[1], q.p[2] + (dz / l) * d], sp = S.spaces(); let d = 1; while (d < 2.1 && !blocked(sp, ...((a) => [a[0], a[1] + 1.4, a[2]])(at(d + 0.1)), 0.14)) d += 0.1;
    const [x, y, z] = at(d), e = y + 1.45; this.at = [x, y, z]; this.e = [x, e, z]; this.yaw = atan2(b.x - x, -(b.z - z)); this.pitch = atan2(b.y + 0.62 - e, hypot(b.x - x, b.z - z)); Object.assign(this, { fire: false, url: '', t: 0, turn: [0, 0], tip: '음식과 현관문이 보이게 찍어 주세요', id: 0 }); S.v.set(0, 0); S.p.set(x, y, z); S.vis = y; S.yaw = S.face = this.yaw; this.ui();
  }
  stop() { this.fire = false; }
  out() { return [...this.at, this.yaw, -0.1]; }
  drag(dx, dy) { this.turn = [clamp(this.turn[0] - dx * 0.7, -0.7, 0.7), clamp(this.turn[1] - dy * 0.6, -0.45, 0.7)]; } // 끄는 쪽을 본다
  key(k) { if (k !== 'Space' && k !== 'KeyE') return false; this.shoot(); return true; }
  ui() { set({ fun: { name: '배달 사진', food: true, tip: this.tip, id: this.id, done: !!this.url, b: 168 } }); }
  shoot() { if (this.fire || this.url) return; const v = V.copy(this.R.bag.position); v.y += 0.12; v.project(this.lens); if (abs(v.x) > 0.86 || abs(v.y) > 0.88) { this.tip = '음식이 사진에 나오게 맞춰 주세요'; this.id++; return this.ui(); } this.fire = true; sound.shutter(); navigator.vibrate?.(20); }
  tick(dt) { this.sim.pose(false); if (this.url && (this.t += dt) > 0.7) { const { url } = this; this.url = ''; this.sim.setView('walk'); this.R.gave(url); } }
  eye(cam) { // 화면의 네모(.snap) 안이 그대로 사진이 된다
    const { sim: S, lens: L } = this, { l = 0, r = 0, t = 0, b = 0 } = S.pad, h = max(80, min(S.h - t - b, (S.w - l - r - 24) / RATIO)); S.actor.root.visible = false; for (const c of [cam, L]) { c.position.set(...this.e); c.rotation.set(this.pitch + this.turn[1], -(this.yaw + this.turn[0]), 0); } L.updateMatrixWorld(); L.updateProjectionMatrix(); return (2 * atan((tan((FOV * PI) / 360) * S.h) / h) * 180) / PI;
  }
  snap() { // 장면이 다 놓인 뒤 엔진이 부른다. 사진 크기로 한 번 그려 옮겨 담고, 곧바로 평소 화면을 그려 덮는다
    if (!this.fire) return; this.fire = false; const S = this.sim, { r } = S, pin = this.R.pin.visible; S.actor.root.visible = false; this.R.pin.visible = false; r.setPixelRatio(1); r.setSize(480, 640, false); r.render(S.scene, this.lens); const c = canvas(360, 480, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(S.cv, 0, 0, 360, 480); }); r.setPixelRatio(S.pr); S.lay(); this.R.pin.visible = pin; this.url = c.toDataURL('image/jpeg', 0.86); this.t = 0; this.ui();
  }
}
