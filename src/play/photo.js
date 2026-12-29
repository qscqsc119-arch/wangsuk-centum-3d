// 단체 사진: 중앙 광장 트리 앞에 이웃과 나란히 서서 찍는다. 저마다 자세를 고르고, 누구나 자기 화면에서 셔터를 누른다. 자리와 구도는 data/photo.js, 화면은 Photo.jsx
// 사진은 찍은 사람의 기기 안에서만 만들고 어디에도 보내지 않는다. 이름표와 말풍선은 찍히지 않고, 테두리에는 인사말·날짜·인원만 적는다
import * as THREE from 'three';
import { get, set } from '../store.js';
import { sound } from '../sound.js';
import { ACT, AREAS } from '../data/meet.js';
import { FACE, at } from '../data/tree.js';
import { CARD, SPOTS, VIEW, finder, frame, seat, which, wish } from '../data/photo.js';
import { CAST } from '../world/actor.js';
import { support } from '../world/physics.js';
import { FONT, canvas } from '../world/kit.js';

const { PI, sin, tan, atan, exp, max, ceil, floor, hypot, random } = Math, deg = 180 / PI, tall = (c) => c.h * (c.pet ? 1.7 : 1), low = (c) => c.h < 1.3;
export default class Photo {
  constructor(sim) { Object.assign(this, { sim, pose: 'hi', far: true, slot: 0, left: 0, fire: false, shot: null, now: null, quiet: 0, lens: new THREE.PerspectiveCamera(60, VIEW[0] / VIEW[1], 0.1, 1800) }); this.lens.rotation.order = 'YXZ'; sim.photo = this; const [x, z] = at(19.6); this.list = [{ p: [x, 0, z], r: 3.4, low: 3, text: '단체 사진 찍기', act: () => this.open() }]; }
  get act() { return this.pose; } // 이웃에게는 자세가 하는 일로 전해진다
  items(area) { return area === 'site' ? this.list : null; }
  go = { photo: () => { const S = this.sim, [x, z] = at(21.4, 1.2); S.closeUnit(); S.area = 'site'; S.place(x, 0, z, FACE, 0.2); } };
  async open() { const S = this.sim, [x, , z] = this.list[0].p; if (S.busy || S.fun === this) return; if (S.area !== 'site' || get().view !== 'walk' || hypot(S.p.x - x, S.p.z - z) > 8) await S.go('photo'); if (S.area === 'site') await S.begin(this); }
  called(q) { const t = performance.now(); if (t < this.quiet || get().view !== 'walk') return; this.quiet = t + 45000; set({ call: { name: q.name } }); clearTimeout(this.ct); this.ct = setTimeout(() => set({ call: null }), 14000); } // 이웃이 사진 찍자고 부른다

  // ── 한 판 ──
  crew() { return [...(this.sim.meet?.peers.values() || [])].filter((q) => !q.gone && q.s[6] >= ACT.hi && AREAS[q.s[1]] === 'site'); } // 자세를 잡고 선 이웃
  take(i) { // 자리 차지하기. stand라고 부르면 안 된다(play/online.js가 서 있는 놀이로 보고 자세를 보내지 않는다)
    const S = this.sim, [x, z] = at(...SPOTS[(this.slot = i)]), y = support(S.spaces(), x, z, 0.6); S.p.set(x, y > -1 ? y : 0, z); S.vis = S.p.y;
  }
  free() { return seat(new Set(this.crew().map((q) => which(q.s[2], q.s[4]))), low(this.sim.actor.c)); }
  start() { const S = this.sim, word = this.word(9); set({ call: null }); S.v.set(0, 0); S.face = FACE + PI; S.yaw = FACE; this.now = null; this.take(this.free() ?? floor(random() * SPOTS.length)); for (const w of [600, 800]) document.fonts.load(`${w} 40px ${FONT}`, word.join('')); this.ui(); }
  out() { const [x, z] = at(21.4, 1.2); return [x, 0, z, FACE, 0.2]; }
  stop() { this.left = 0; this.fire = false; this.shot = this.file = null; }
  title() { return '중앙 광장 단체 사진'; }
  drag() {} // 구도는 정해져 있다
  key(k) { if (k !== 'Space') return false; this.shoot(); return true; }
  tap(id, v) { if (id === 'pose') this.pose = v; else if (id === 'far') this.far = v; sound.button(); this.ui(); }
  call() { this.sim.meet?.say(9); }
  shoot() { if (this.left || this.shot) return; this.left = 3; sound.button(); this.ui(); }
  again() { this.shot = this.file = null; this.ui(); }
  async send() { try { await navigator.share({ files: [this.file] }); } catch { /* 보내지 않고 닫았다 */ } }
  hop(ph = 0) { return this.fire ? 1 : max(0, sin(this.sim.t * 5.4 + ph)); } // 폴짝: 찍히는 순간에는 누구나 가장 높이 떠 있다
  sign() { return [this.n, ceil(this.left), this.pose, this.far, get().snow, !!this.shot].join(); }
  ui() { this.sig = this.sign(); set({ fun: { name: '단체 사진', photo: true, n: this.n || 1, left: ceil(this.left), pose: this.pose, far: this.far, shot: this.shot, b: this.sim.w < 640 ? 232 : 250 } }); }

  tick(dt) {
    const S = this.sim, a = S.actor, o = a.root, id = S.meet?.id, crew = this.crew(), i = crew.some((q) => which(q.s[2], q.s[4]) === this.slot && q.id < id) ? this.free() : undefined; if (i !== undefined) this.take(i); // 둘이 같은 자리를 골랐으면 번호가 큰 쪽이 옮긴다
    if (this.left > 0) { const was = ceil(this.left); this.left = max(0, this.left - dt); if (!this.left) { this.fire = true; sound.shutter(); } else if (ceil(this.left) < was) sound.button(); }
    const { x, y, z } = S.p; o.position.set(x, y, z); o.rotation.set(0, PI - S.face, 0); a.photo(this.pose, S.t, this.hop()); o.position.x = x; o.position.z = z;
    this.men = [[...SPOTS[this.slot], tall(a.c)], ...crew.flatMap((q) => { const i = which(q.s[2], q.s[4]); return i < 0 ? [] : [[...SPOTS[i], tall(CAST[q.s[0]])]]; })]; this.n = this.men.length; if (this.sig !== this.sign()) this.ui();
  }
  eye(cam, dt) { // 화면의 네모(.finder) 안이 그대로 사진이 된다
    const S = this.sim, { lens } = this, T = frame(this.men || [[...SPOTS[this.slot], tall(S.actor.c)]], this.far, S.ny.t > 0 ? 1.35 : get().snow ? undefined : 0.62), n = (this.now ||= { ...T }), e = S.calm ? 1 : 1 - exp(-5 * dt); for (const k in T) n[k] += (T[k] - n[k]) * e;
    const [x, z] = at(n.r, n.s); cam.position.set(x, n.y, z); cam.rotation.set(n.pitch, -FACE, 0); lens.position.copy(cam.position); lens.rotation.copy(cam.rotation); lens.fov = n.fov * deg; lens.updateProjectionMatrix(); return 2 * atan((tan(n.fov / 2) * S.h) / max(60, finder(S.w, S.h, S.pad))) * deg;
  }

  // ── 찍기: 장면이 다 놓인 뒤 엔진이 부른다. 사진 크기로 한 번 그려 옮겨 담고, 곧바로 엔진이 평소 화면을 그려 덮는다 ──
  snap() {
    if (!this.fire) return; const S = this.sim, { r, meet: M, ny } = S, { lens } = this, [W, H] = VIEW, px = H / (2 * tan(lens.fov / deg / 2)), hid = [], hide = (o) => { if (o?.visible) { o.visible = false; hid.push(o); } };
    hide(M?.mine.o); for (const q of M?.peers.values() || []) { hide(q.b?.tag); hide(q.b?.talk.o); } for (const o of [...(S.snow.santa?.root.children || []), ...S.seol.root.children]) if (o.isSprite && o.renderOrder === 9) hide(o); // 이름표와 말풍선
    S.snow.u.uEye.value.copy(lens.position); S.snow.u.uPx.value = px; if (ny.lit) ny.fire.tick(ny.t, lens, W, H, px); r.setPixelRatio(1); r.setSize(W, H, false); r.render(S.scene, lens); const c = this.print(); r.setPixelRatio(S.pr); S.lay(); for (const o of hid) o.visible = true; this.fire = false;
    const d = new Date(), name = `단체사진_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, 0)}${String(d.getDate()).padStart(2, 0)}_${String(d.getHours()).padStart(2, 0)}${String(d.getMinutes()).padStart(2, 0)}.jpg`, shot = (this.shot = { url: c.toDataURL('image/jpeg', 0.92), name, n: this.n, can: false }); this.ui();
    c.toBlob((b) => { if (!b || this.shot !== shot) return; this.file = new File([b], name, { type: 'image/jpeg' }); if (navigator.canShare?.({ files: [this.file] })) { this.shot = { ...shot, can: true }; this.ui(); } }, 'image/jpeg', 0.92);
  }
  word(n) { const d = new Date(); return [wish(d), `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.${n > 1 ? ` · ${n}명이 함께` : ''}`]; }
  print() { const [W, H] = CARD, [w, h] = VIEW, m = (W - w) / 2, y = (m + h + H) / 2 + 2, [a, b] = this.word(this.n); return canvas(W, H, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.fillRect(m, m, w, h); g.drawImage(this.sim.cv, m, m, w, h); g.textBaseline = 'middle'; g.fillStyle = '#23282b'; g.font = `800 46px ${FONT}`; g.fillText(a, m + 4, y); g.textAlign = 'right'; g.fillStyle = '#5d666a'; g.font = `600 30px ${FONT}`; g.fillText(b, W - m - 4, y + 2); }); }
}
