// 옵션 전후 비교: 같은 자리에서 왼쪽은 기본 집, 오른쪽은 옵션을 넣은 집을 가운데 줄을 밀어 가며 본다. 화면은 Compare.jsx
// 기본 집을 한 채 더 지어 같은 자리에 겹쳐 두고 줄 양쪽에 하나씩만 그린다. 둘이 같이 쓰는 바닥재와 빛 지도는 그리기 직전에 갈아 끼운다
import { changed, most, PLAIN } from '../data/options.js';
import { get, set, toast } from '../store.js';
import { Space } from '../world/physics.js';
import { UnitView } from '../world/unit.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rad = Math.PI / 180, EDGE = 24; // EDGE: 줄이 화면 끝에서 떨어져 있는 거리(px). 다시 잡을 수 있게 남겨 둔다

class Look {
  near = 0.05;
  constructor(sim, id) { Object.assign(this, { sim, at: id, full: false, k: 1, to: null, rest: 0, el: null }); }
  get opt() { const o = get().opt; return this.full ? { ...o, ...most(this.type) } : o; }
  start() {
    const { sim } = this, u = (this.u = sim.unit), { opt, panel, mine } = get(); Object.assign(this, { type: u.info.type, panel, got: !!mine, none: !changed(opt, u.info.type).length }); set({ panel: false });
    const old = (this.old = new UnitView(sim.scene, new Space(2), u.info.dong, u.info.line, u.floor, { ...opt, ...PLAIN })); old.root.visible = false; for (const d of old.doors) if (d.n in u.leafs) { d.open = u.leafs[d.n]; d.t = +d.open; old.swing(d); }
    this.dim = sim.bake(old); if (this.none) this.put(true); this.go(this.at); toast(`${this.none ? '아직 고른 유상옵션이 없어서 전부 넣은 집과 비교해요. ' : ''}가운데 줄을 밀어 보세요${sim.loose ? '' : '. WASD로 걸어 다닐 수도 있어요'}`, 6000);
  }
  stop() {
    const { sim, old, u } = this; old?.dispose(); this.dim?.t.dispose(); if (sim.unit === u) { u.wear(); sim.tone(); if (this.full) sim.refit(get().opt); } if (this.panel && !sim.loose) set({ panel: true });
  }
  title() { return `59${this.type} 옵션 전후 비교 · ${this.u.room(this.sim.p)}`; }
  put(full) { if (full !== this.full) { this.full = full; this.sim.refit(this.opt); } } // 오른쪽 집: 고른 옵션 또는 그 타입의 유상옵션 전부
  go(id) { // 옵션이 잘 보이는 자리에 서고, 기본 집에서 시작해 줄이 가운데로 지나가며 바뀐 모습을 보여 준다
    const L = changed(this.opt, this.type); this.at = (L.find((o) => o.id === id) || L[0]).id; this.sim.sit(this.at); Object.assign(this, { k: 1, to: 0.5, rest: 0.55 }); this.show();
  }
  show() { set({ fun: { cmp: true, name: '옵션 전후 비교', type: this.type, opt: this.opt, at: this.at, full: this.full, none: this.none, got: this.got, b: this.sim.w < 640 ? 262 : 222, note: '공식 사진을 참고한 예시라 실제와 다를 수 있어요.' } }); }
  async tap(k, v) { // at 옵션 고르기, full 전부 넣기, 그 밖에는 밤낮 바꾸기
    const { sim } = this; if (k === 'time') return sim.setTime(v); if (sim.busy) return; sim.busy = true; set({ fade: true }); await wait(240); try { if (sim.fun === this) { if (k === 'full') this.put(v); this.go(k === 'at' ? v : this.at); } } finally { sim.busy = false; set({ fade: false }); }
  }
  tick(dt) {
    const { sim, u } = this, p = sim.p, { x, y, z } = p; sim.walk(dt); if (!u.contains(p)) { p.set(x, y, z); sim.v.set(0, 0); } // 비교하는 동안에는 집 밖으로 나가지 않는다
    if (this.to !== null && !sim.busy && (this.rest -= dt) < 0) { const d = this.to - this.k; this.k = sim.calm || Math.abs(d) < 0.002 ? this.to : this.k + d * (1 - Math.exp(-3.2 * dt)); if (this.k === this.to) this.to = null; }
  }
  eye(cam, dt, fit) { const { sim } = this; sim.actor.root.visible = false; cam.position.set(sim.p.x, sim.vis + 1.6, sim.p.z); cam.rotation.set(sim.pitch, -sim.yaw, 0); return Math.min(fit(76, 98), (2 * Math.atan(1.48 / cam.aspect)) / rad); }
  // ── 가운데 줄 ── k: 0 왼쪽 끝, 1 오른쪽 끝
  px() { const { l = 0, r = 0 } = this.sim.pad; return Math.round(l + EDGE + this.k * (this.sim.w - l - r - EDGE * 2)); }
  slide(x) { const { l = 0, r = 0 } = this.sim.pad; this.k = clamp((x - l - EDGE) / (this.sim.w - l - r - EDGE * 2), 0, 1); this.to = null; }
  step(d) { this.k = clamp((this.to ?? this.k) + d, 0, 1); this.to = null; }
  // 줄 양쪽을 따로 그린다. 카메라도 그 폭만큼만 보게 잘라서, 두 번 그려도 그리는 양은 한 번보다 조금 많은 정도다
  // ponytail: 바닥과 상판에 비친 방, 햇빛 그림자는 옵션을 넣은 집의 것을 같이 쓴다. 눈에 띄면 집마다 따로 담는다
  draw() {
    const { sim, u, old } = this, { r, cam, scene, w, h, off } = sim, x = this.px(), half = (v, light, a, b) => { u.root.visible = v === u; old.root.visible = v === old; v.wear(); sim.tone(light); cam.setViewOffset(w, h, off[0] + a, off[1], b - a, h); r.setViewport(a, 0, b - a, h); r.setScissor(a, 0, b - a, h); r.render(scene, cam); };
    r.setScissorTest(true); half(old, this.dim, 0, x); half(u, sim.lm, x, w); old.root.visible = false; r.setScissorTest(false); r.setViewport(0, 0, w, h); cam.setViewOffset(w, h, ...off, w, h);
    const e = this.el; if (e && this.was !== x) { this.was = x; e.style.transform = `translateX(${x}px)`; const n = Math.round((1 - this.k) * 100); e.setAttribute('aria-valuenow', n); e.setAttribute('aria-valuetext', `옵션 넣은 집이 ${n}% 보여요`); }
  }
}

export default class Compare {
  constructor(sim) { sim.compare = this; this.sim = sim; }
  async open(id) { const { sim } = this; if (sim.busy) return; if (!sim.inU) await sim.go('거실', sim.chosen); if (sim.inU) await sim.begin(new Look(sim, id)); } // id: 먼저 보여 줄 옵션
}
