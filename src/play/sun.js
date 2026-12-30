// 해 드는 시간: 고른 날짜와 시각으로 해를 옮겨 그림자를 다시 그리고, 고른 집 거실에 해가 드는지 보여 준다. 계산은 data/sun.js, 화면은 Sun.jsx
// 드론뷰와 그 집 안에서만 이어지고, 다른 곳으로 가면 저절로 닫히며 보던 시간대로 돌아온다
import * as THREE from 'three';
import * as D from '../data/site.js';
import { STEP, clear, course, dayOf, eyeY, homeAt, now, panes, risen, sunAt } from '../data/sun.js';
import { get, set } from '../store.js';
import { TIMES } from '../world/sky.js';

const RAD = Math.PI / 180, PACE = 11, GOLD = '#f2a516', DIM = '#3f7fc4', clamp = THREE.MathUtils.clamp; // PACE: 저절로 돌 때 1초에 몇 칸(5분씩) 가는지
const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, toneMapped: false, fog: false, depthWrite: opacity === 1 });

export default class Sun {
  constructor(sim) { this.sim = sim; sim.sunny = this; this.at = null; this.memo = {}; }
  // 보고 있는 집: 집 안에서는 들어와 있는 집, 드론뷰에서는 고른 집
  home() { const s = get(); return s.view === 'drone' || !s.inUnit ? s.sel : { ...s.sel, ...s.inUnit }; }
  day(q = this.home(), n = dayOf(get().sun.d)) { const k = `${q.dong}-${q.line}-${n}`; return (this.memo[k] ||= course(q.dong, q.line, n)); }
  async open() {
    const S = this.sim, sel = S.chosen; if (!sel.line || S.busy) return; S.care.close(); if (get().view !== 'drone' || get().eye || get().year !== null) await S.setView('drone');
    const n = dayOf('win'), [a] = risen(n); this.was ??= get().time; this.sel = null; S.around.show(false); set({ sel, sun: { d: 'win', t: S.calm ? 720 : a + 10, run: !S.calm } }); this.aim();
  }
  close() { if (!get().sun) return; const S = this.sim; set({ sun: null }); this.at = null; if (this.mark) this.mark.root.visible = false; S.around.show(get().opt.around); S.setTime(this.was); this.was = undefined; }
  put(p) { const q = { ...get().sun, ...p }, [a, b] = risen(dayOf(q.d)); q.t = clamp(q.t, a, b); set({ sun: q }); this.aim(); }
  play() { const { d, t, run } = get().sun, [a, b] = risen(dayOf(d)); this.put({ run: !run, t: !run && t > b - STEP ? a : t }); }
  // 해를 그 시각 자리에 놓는다. 낮게 뜬 동안에는 아침과 노을 색을 쓴다
  aim() {
    const S = this.sim, { d, t } = get().sun, { el, az } = sunAt(dayOf(d), t), e = Math.max(el / RAD, 1.5), key = e > 13 ? 'day' : t < 740 ? 'morning' : 'sunset'; this.at = { az: az / RAD, el: e, day: TIMES[key].day.map((v) => v * 0.62) }; // 집 안에서 햇빛 자리가 또렷하도록 방의 밝기만 조금 낮춘다
    if (get().time !== key) S.setTime(key); else S.sky.aim(az, e * RAD); this.show();
  }
  // 지금 이 집 거실: { on, by, far, w } (data/sun.js의 now)
  live() { const { d, t } = get().sun, q = this.home(); return now(q.dong, q.line, q.floor, dayOf(d), t); }
  // 고른 집의 금색 테두리와, 거실 창에서 해 쪽으로 뻗은 빛줄기. 다른 동에 가리면 파랑이고 가리는 건물에서 끊긴다
  show() {
    const S = this.sim, { d, t } = get().sun, q = this.home(), M = (this.mark ||= this.build()), out = (M.root.visible = get().view === 'drone'); if (!out) return;
    const u = D.unitInfo(q.dong, q.line), v = this.live(), w = v.w || panes(q.dong, q.line)[0], y = D.floorY(q.dong, q.floor), poly = D.unitOutline(u.type, u.place).map(([x, z]) => D.toWorld(u.wing, x, z)), side = [-w.n[1], w.n[0]], at = poly.map((p) => p[0] * side[0] + p[1] * side[1]), lo = Math.min(...at), hi = Math.max(...at), front = Math.max(...poly.map((p) => p[0] * w.n[0] + p[1] * w.n[1])) + 0.45, mid = (lo + hi) / 2;
    M.box.position.set(side[0] * mid + w.n[0] * front, y + D.STOREY / 2 - 0.2, side[1] * mid + w.n[1] * front); M.box.rotation.y = Math.atan2(w.n[0], w.n[1]); const W = hi - lo; M.bars.forEach((b, i) => (i < 2 ? (b.scale.set(W + 0.9, 0.42, 0.3), b.position.set(0, (i ? 1 : -1) * 1.55, 0)) : (b.scale.set(0.42, 3.5, 0.3), b.position.set((i > 2 ? 1 : -1) * (W / 2 + 0.24), 0, 0)))); M.pane.scale.set(W, 2.9, 1);
    for (const m of [M.line, M.fill, M.ray]) m.color.set(v.on ? GOLD : DIM); M.beam.visible = !!v.w; if (!v.w) return;
    const { el, az } = sunAt(dayOf(d), t), dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)), n = v.on ? 130 : v.far / Math.cos(el); M.beam.position.set(w.at[0], eyeY(q.dong, q.floor), w.at[1]).addScaledVector(dir, n / 2); M.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); M.beam.scale.set(1, n, 1);
  }
  build() {
    const root = new THREE.Group(), box = new THREE.Group(), line = flat(GOLD), fill = flat(GOLD, 0.5), ray = flat(GOLD, 0.75), bars = [0, 1, 2, 3].map(() => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), line)), pane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fill), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1, 8), ray);
    for (const m of [line, fill]) { m.depthTest = false; m.transparent = true; } for (const m of [pane, ...bars]) m.renderOrder = m === pane ? 8 : 9; box.add(...bars, pane); root.add(box, beam); this.sim.scene.add(root); return { root, box, bars, pane, beam, line, fill, ray };
  }
  // 고른 집이 잘 보이는 쪽으로 날아간다. 앞 동에 가리지 않는 각도를 먼저 찾는다
  fly() {
    const S = this.sim, q = get().sel, w = panes(q.dong, q.line)[0], y = eyeY(q.dong, q.floor), a = Math.atan2(w.n[0], w.n[1]), tall = S.cam.aspect < 0.9, see = [0.42, -0.42, 0.75, -0.75, 0.1, 1.05, -1.05], [el, k] = [0.32, 0.5, 0.75, 1].flatMap((e) => see.map((o) => [e, o])).find(([e, o]) => clear(w.at, y, Math.PI - a - o, e)) || [1, 0.42];
    S.orb.to = { x: w.at[0], y: y - 2, z: w.at[1], d: tall ? 205 : 135, az: S.orb.az + Math.atan2(Math.sin(a + k - S.orb.az), Math.cos(a + k - S.orb.az)), el };
  }
  // 동이나 라인, 층 가운데 일부만 바꾼다. 없는 라인이나 층이면 가까운 것으로 맞춘다
  choose(p) { const q = { ...get().sel, ...p }, line = D.DONGS[q.dong].units[q.line] ? q.line : 3, u = D.unitInfo(q.dong, line); this.sim.pick({ dong: q.dong, line, type: u.type, floor: clamp(q.floor, u.lo, u.hi) }); }
  async room() { const q = get().sel; if (!q.line) return; await this.sim.go('거실', q); }
  async out() { set({ sel: this.sim.chosen }); this.sel = null; await this.sim.setView('drone'); if (get().sun) this.aim(); }
  // 드론뷰에서 건물을 누르면 그 집을, 동 이름을 누르면 그 동을 고른다
  tap(x, y) {
    if (!get().sun) return false; const S = this.sim, dong = S.tagAt(x, y); if (dong) return this.choose({ dong }), true; const { origin, direction } = S.ray.ray, q = homeAt(origin, direction); if (q) this.choose(q); return true;
  }
  frame(dt) {
    const s = get(); if (!s.sun) return; const S = this.sim, out = s.view === 'drone'; if (!S.busy && (s.year !== null || s.eye || s.care || !(out || (S.area === 'unit' && /walk|win|top/.test(s.view))))) return this.close();
    if (out && s.sel !== this.sel) { const was = this.sel; this.sel = s.sel; if (!s.sel.line) return; if (was && was.dong === s.sel.dong && was.line === s.sel.line && S.orb.to === null) S.orb.to = { x: S.orb.t.x, z: S.orb.t.z, d: S.orb.d, az: S.orb.az, el: S.orb.el, y: eyeY(s.sel.dong, s.sel.floor) - 2 }; else this.fly(); this.show(); }
    if (this.mark) this.mark.root.visible = out; if (!s.sun.run || S.still()) return; this.k = (this.k || 0) + dt * PACE; if (this.k < 1) return; this.k = 0; const [, b] = risen(dayOf(s.sun.d)), t = Math.min(b, (Math.floor(s.sun.t / STEP) + 1) * STEP); this.put({ t, run: t < b });
  }
}
