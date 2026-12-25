// 중앙 광장 OX 퀴즈: 정해 둔 시각에 저절로 시작하고, 맞다고 생각하는 쪽에 가서 서면 된다. 문제와 시간표는 data/ox.js, 화면은 Ox.jsx
// 채점은 고르는 시간이 끝난 뒤 서 있는 자리로 한다. 이웃의 점수도 내 화면에 온 자리로 세니, 늦게 들어온 사람의 화면에서는 등수가 다를 수 있다
import * as THREE from 'three';
import { get, set } from '../store.js';
import { sound } from '../sound.js';
import { canvas, tex } from '../world/kit.js';
import { support } from '../world/physics.js';
import { AREAS, nameOf } from '../data/meet.js';
import { COURT as C, QUIZ, START, near, phase, side } from '../data/ox.js';

const { PI, sin, min, max, abs } = Math, INK = { O: ['#2f7fc4', '#1f5f98'], X: ['#d9543a', '#a83c26'] };
const mark = (g, w, x, y, r) => { g.lineCap = 'round'; g.beginPath(); if (w === 'O') g.arc(x, y, r, 0, 7); else { g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); } g.stroke(); };

export default class Ox {
  constructor(sim) { Object.assign(this, { sim, at: START, skew: 0, key: '', last: '', pts: new Map(), mine: 0, seen: 0, won: false, off: false, res: null, spots: [[C.x, C.z]] }); sim.ox = this; if (abs(START - Date.now()) < 864e5) this.clock(); }
  now() { return Date.now() + this.skew; }
  // 기기 시계가 틀려도 같은 때 같은 문제를 보게, 이 페이지를 보내 주는 서버의 시각에 맞춘다. 초 단위로 버려진 값이 오니 여러 번 물어 가장 늦은 값을 쓴다
  async clock() {
    const got = []; for (let i = 0; i < 5; i++) { try { const a = Date.now(), r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }), d = Date.parse(r.headers.get('date')); if (d) got.push(d - (a + Date.now()) / 2); } catch { /* 못 받으면 기기 시계를 그대로 쓴다 */ } await new Promise((r) => setTimeout(r, 230)); }
    if (got.length) this.skew = max(...got);
  }
  marks() { return get().ox ? this.spots : null; } // 미니맵에 그릴 자리
  go = { ox: () => { const S = this.sim, r = (n) => (Math.random() - 0.5) * n; S.closeUnit(); S.area = 'site'; S.place(C.x + r(4), 0, C.z + C.d - 0.6 + r(1), 0, -0.2); } };
  // O·X 단추: 그쪽 칸까지 스스로 걸어간다
  pick(w) { const S = this.sim, r = () => (Math.random() - 0.5) * 4.4, x = C.x + (w === 'O' ? -1 : 1) * (C.w / 2 + 0.2) + r(), z = C.z + r(); if (/wait|intro|ask/.test(this.ph)) S.stroll([[x, 0, z]], [x, 0, z - 9]); }
  close() { this.off = true; this.last = ''; } // 안내 띠만 접는다. 광장에 오면 다시 나온다

  // 한 문제가 끝났을 때 서 있는 자리로 채점한다
  grade(k, my) {
    const { a } = QUIZ[k], n = { O: 0, X: 0 }; if (my) { n[my]++; this.seen++; if (my === a) this.mine++; }
    for (const q of this.sim.meet?.peers.values() || []) { const w = !q.gone && AREAS[q.s[1]] === 'site' && side(q.s[2], q.s[4]); if (!w) continue; n[w]++; this.pts.set(q.n, (this.pts.get(q.n) || 0) + (w === a)); }
    return { a, my, ok: my === a, ...n };
  }
  rank() { const all = [...this.pts].map(([n, v]) => ({ name: nameOf(n), v })), best = max(this.mine, ...all.map((q) => q.v)), top = all.filter((q) => q.v === best).map((q) => q.name), r = 1 + all.filter((q) => q.v > this.mine).length; this.won = this.mine > 0 && r === 1; if (this.won) top.unshift('나'); return { r, of: all.length + (this.seen > 0), best, top }; }

  frame(dt, p) {
    const s = get(), S = this.sim, f = phase(this.now(), this.at); if (!f || s.screen !== 'play') { if (s.ox) set({ ox: null }); S.hold = false; if (this.root) this.root.visible = !!f; return; }
    this.root ||= this.build(); this.root.visible = true; const site = S.area === 'site', on = site && s.view === 'walk' && near(p.x, p.z), my = site && s.view === 'walk' ? side(p.x, p.z) : null, key = f.ph + f.k, sec = Math.ceil(f.left); this.ph = f.ph;
    S.hold = f.ph === 'lock' && !!my; if (S.hold) S.goal = null; // 멈춤 동안에는 광장 칸 안에서만 발이 묶인다
    if (key !== this.key) { const first = !this.key; this.key = key; this.hop = 0; if (on && f.ph === 'intro') sound.chime(true); if (on && f.ph === 'ask') sound.button(); if (f.ph === 'ask') this.res = null;
      if (f.ph === 'show' && !first) { this.res = this.grade(f.k, my); if (my) { if (this.res.ok) { sound.hit(f.k); this.hop = 2; } else sound.miss(); } }
      if (f.ph === 'end') { this.fin = this.rank(); if (on) { sound.chime(true); sound.clap(min(4, 1 + this.fin.of / 4)); } } }
    if (this.hop > 0 && S.ground && f.ph === 'show' && s.view === 'walk') { this.hop--; S.jump(); } // 맞히면 폴짝폴짝 뛴다. 이웃에게도 보인다
    let here = +on; for (const q of S.meet?.peers.values() || []) here += !q.gone && AREAS[q.s[1]] === 'site' && near(q.s[2], q.s[4]); if (on) this.off = false;
    const now = [key, sec, on, my, here, this.off].join(); if (now !== this.last) { if (on && f.ph === 'ask' && sec <= 3 && sec !== this.sec) sound.tick(true); this.last = now; this.sec = sec; set({ ox: { ph: f.ph, k: f.k, left: sec, on, my, here, off: this.off, res: this.res, mine: this.mine, seen: this.seen, fin: this.fin } }); }
    for (const w of ['O', 'X']) { const q = this.side[w], a = f.ph === 'show' ? this.res?.a || QUIZ[f.k].a : '', yes = a === w, to = a ? (yes ? 1 : 0.16) : my === w ? 0.95 : 0.68, e = 1 - Math.exp(-7 * dt); q.floor.material.opacity += (to - q.floor.material.opacity) * e; q.up += ((yes ? 1 : 0) - q.up) * e; q.sign.scale.setScalar(1 + 0.28 * q.up); q.sign.position.y = 2.75 + 0.3 * q.up + (yes ? 0.12 * abs(sin(S.t * 7)) : 0); q.face.material.opacity = a && !yes ? 0.4 : 1; }
  }
  // 바닥 칸 두 개와 그 뒤에 선 동그란 판
  build() {
    const S = this.sim, root = new THREE.Group(), sp = S.spaces(); this.side = {}; let y = 0; for (let x = -8; x <= 8; x += 2) for (let z = -4; z <= 4; z += 2) { const g = support(sp, C.x + x, C.z + z, 0.3); if (g > -1) y = max(y, g); }
    for (const w of ['O', 'X']) {
      const s = w === 'O' ? -1 : 1, x = C.x + s * (C.w / 2 + 0.15), px = 512, mat = (c, o) => new THREE.MeshBasicMaterial({ map: tex(c, 1, 1, false), transparent: true, toneMapped: false, ...o });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(C.w - 0.3, C.d * 2), mat(canvas(px, px, (g) => { g.fillStyle = INK[w][0]; g.beginPath(); g.roundRect ? g.roundRect(4, 4, px - 8, px - 8, 44) : g.rect(4, 4, px - 8, px - 8); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(26, 26, px - 52, px - 52); g.lineWidth = 58; mark(g, w, px / 2, px / 2, w === 'O' ? 128 : 112); }), { opacity: 0.68, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
      floor.rotation.x = -PI / 2; floor.position.set(x, y + 0.05, C.z); floor.renderOrder = 2;
      const sign = new THREE.Group(), face = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), mat(canvas(256, 256, (g) => { g.fillStyle = INK[w][0]; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#fff'; g.lineWidth = 36; mark(g, w, 128, 128, w === 'O' ? 66 : 56); }))), back = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.14, 48), new THREE.MeshBasicMaterial({ color: INK[w][1] }));
      back.rotation.x = PI / 2; face.position.z = 0.08; sign.add(back, face); sign.position.set(x, 2.75, C.z - C.d + 0.3); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2, 10), new THREE.MeshBasicMaterial({ color: '#7d8688' })); post.position.set(x, 1, C.z - C.d + 0.26);
      root.add(floor, sign, post); this.side[w] = { floor, sign, face, up: 0 };
    }
    S.out.add(root); return root;
  }
}
