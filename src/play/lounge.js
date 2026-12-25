// 스카이라운지(1702동 29층): 들어가기, 앉아서 바깥 보기, 전망 망원경. 방은 world/lounge.js, 자리는 data/lounge.js
import * as THREE from 'three';
import * as L from '../data/lounge.js';
import { get, set } from '../store.js';
import { heading } from '../world/core.js';
import { blocked } from '../world/physics.js';
import './lounge.css';

const clamp = THREE.MathUtils.clamp, wait = (ms) => new Promise((r) => setTimeout(r, ms)), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), way = (a) => ['북', '북동', '동', '남동', '남', '남서', '서', '북서'][(Math.round(a / (Math.PI / 4)) + 16) % 8];
const TIME = [['morning', '아침'], ['day', '낮'], ['sunset', '노을'], ['night', '밤']];

// 한 자리에 앉아 쉬는 동안. 화면을 밀면 고개를 돌려 둘러본다
class Sit {
  act = 'sit';
  constructor(sim, seat) { Object.assign(this, { sim, seat, fp: false, k: 0, far: 2.6, t: 0, d: 0, turn: 0 }); }
  start() { const { sim, seat: q } = this, u = sim.unit, [x, z] = u.world(...q.p); this.at = [x, u.y + q.y, z]; sim.p.set(x, u.y, z); sim.vis = u.y; sim.v.set(0, 0); this.face = sim.face = sim.yaw = heading(u.w, Math.sin((q.a * Math.PI) / 180), Math.cos((q.a * Math.PI) / 180)); sim.pitch = -0.1; this.ui(); }
  out() { const { sim, seat: q, face } = this, [x, z] = sim.unit.world(...q.up); return [x, sim.unit.y, z, face, -0.1]; }
  title() { return `1702동 29층 스카이라운지 · ${way(this.sim.yaw)}쪽`; }
  ui() {
    const { sim, seat: q } = this, c = sim.cup, tip = this.t < 7 && (sim.loose ? '화면을 밀어 바깥을 둘러보세요' : '드래그로 둘러보고, E 키로 일어나요'); this.sig = this.sign();
    set({ fun: { name: '스카이라운지', main: q.n === '소파' ? '소파에서 쉬는 중' : `${way(this.face)}쪽 창가`, tip: tip || '', opts: [['시간', TIME, get().time]], btns: [['pov', this.fp ? '3인칭으로 보기' : '1인칭으로 보기', 'sub'], ...(c?.left ? [['sip', '한 모금 마시기']] : [])], note: '안쪽은 공개된 도면이 없어 꾸민 모습이에요.', b: sim.w < 640 ? 214 : 190, quit: '일어나기' } });
  }
  sign() { const c = this.sim.cup; return [get().time, !!c?.left, this.fp, this.t < 7].join(); }
  tap(id, v) { if (id === '시간') this.sim.setTime(v); else if (id === 'pov') this.fp = !this.fp; else if (id === 'sip') this.sim.cup?.sip(); this.ui(); }
  key(k) { if (k === 'KeyV') this.tap('pov'); else if (k === 'KeyE') this.sim.setView('walk'); else return false; return true; }
  wheel(d) { this.far = clamp(this.far * Math.exp(d * 0.0011), 1.3, 3.2); }
  tick(dt) {
    const { sim } = this, a = sim.actor, o = a.root; this.t += dt; o.position.set(...this.at); o.rotation.set(0, Math.PI - this.face, 0); a.sit(0.12 + 0.05 * Math.sin(this.t * 0.9)); sim.pitch = clamp(sim.pitch, -1.1, 0.7);
    this.turn += (clamp(-turn(sim.yaw - this.face), -1, 1) - this.turn) * (1 - Math.exp(-5 * dt)); o.children[a.c.pet ? 5 : 3].rotation.y = this.turn; if (this.sig !== this.sign()) this.ui(); // 고개는 보는 쪽으로
  }
  eye(cam, dt, fit) { // 어깨 너머로 뒷모습과 창밖을 함께 담는다. 뒤가 막히면 그만큼 다가간다
    const { sim } = this, a = sim.actor.c, u = sim.unit, e = 1 - Math.exp(-7 * dt), S = sim.spaces(), si = Math.sin(sim.yaw), co = Math.cos(sim.yaw), cp = Math.cos(sim.pitch), sp = Math.sin(sim.pitch), [x, , z] = this.at, y = this.at[1] + (a.pet ? a.h * 0.86 : a.eye - a.h * 0.325); this.k = sim.calm ? +this.fp : this.k + (this.fp - this.k) * e;
    const side = a.pet ? 0.4 : 0.62, top = y + (a.pet ? 0.3 : 0.2), at = (d) => [x + co * side - si * cp * d, clamp(top - sp * d, u.y + 0.3, u.y + 2.3), z + si * side + co * cp * d]; let d = 0.1; for (; d < this.far && !blocked(S, ...at(d + 0.12), 0.12); d += 0.12); this.d = this.d && this.d < d ? this.d + (d - this.d) * e : d;
    cam.position.set(...at(this.d)).lerp(new THREE.Vector3(x + Math.sin(this.face) * 0.12, y, z - Math.cos(this.face) * 0.12), this.k); cam.rotation.set(sim.pitch, -sim.yaw, 0); this.near = 0.05; sim.actor.root.visible = this.k < 0.35 && this.d > (a.pet ? 0.5 : 0.8); return fit(58 + 10 * this.k);
  }
}

export default class Lounge {
  static glyphs = 'SKYLOUNGE스카이라운지';
  constructor(sim) { this.sim = sim; }
  // 메뉴로 바로 들어가기. 창 쪽을 보고 선다
  go = { sky: () => { const { sim } = this; sim.core.show(L.DONG, 1, L.FLOOR); sim.openUnit(L.DONG, 2, L.FLOOR); sim.area = 'sky'; const q = sim.unit.spawn(); sim.place(q.x, q.y, q.z, q.yaw, q.pitch); } };
  items(area) {
    const { sim } = this, u = sim.unit; if (area !== 'sky' || !u?.sky) return; if (u === this.u) return this.list; this.u = u; const P = (q) => { const [x, z] = u.world(...q); return [x, u.y, z]; }, s = P([L.SCOPE.x, L.SCOPE.z]);
    return (this.list = [...L.SEATS.map((q) => ({ p: P(q.p), r: 1.35, text: `${q.n}에 앉기`, act: () => sim.begin(new Sit(sim, q)) })), { p: P(L.SCOPE.up), r: 1, aim: () => s, text: '망원경 보기', act: () => this.scope() }]);
  }
  async scope() { const { sim } = this; if (sim.busy) return; sim.busy = true; sim.goal = null; set({ fade: true }); await wait(240); try { sim.stand('망원경'); } finally { sim.busy = false; set({ fade: false }); } }
}
