// 방 치수와 줄자(ruler가 참일 때)도 같은 화면을 쓴다. 두 곳을 누르면 거리를 재고, 끝점은 끌어 옮긴다. 셈은 data/size.js, 화면은 Size.jsx
// 내 가구 놓아 보기: 세대를 위에서 보며 가구를 넣고, 끌고, 돌리고, 크기를 바꾼다. 셈은 data/mine.js, 모양은 world/furniture.js, 화면은 Mine.jsx
// 옮기는 동안에는 한 점씩 따로 세워 두고(G), 나갈 때 세대를 다시 지으며 집에 합친다(world/unit.js의 own). 그래야 걸어 다닐 때 부딪히고 그늘도 진다
import * as THREE from 'three';
import * as M from '../data/mine.js';
import { cm as say, dims, long, main, snap } from '../data/size.js';
import { metre } from '../data/units.js';
import { get, set, toast } from '../store.js';
import { Geo, dispose, materials } from '../world/kit.js';
import { piece } from '../world/furniture.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms)), put = (e, k, v) => e.getAttribute(k) !== v && e.setAttribute(k, v), NEAR = [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]; // 손가락은 굵으니 조금 빗나가도 잡아 준다

export default class Mine {
  constructor(sim) { sim.own = this; Object.assign(this, { sim, on: false, ruler: false, tape: [], at: -1, room: '거실', held: null, aim: null, G: [], ray: new THREE.Raycaster(), v: new THREE.Vector3(), n2: new THREE.Vector2() }); }
  get list() { return M.kept[this.type]; }
  get q() { return this.list[this.at]; }
  async open(size = false) {
    const { sim } = this; if (sim.busy) return; if (this.on) { this.ruler = size; this.tape = []; this.pick(-1); if (!size && !M.ROOMS.includes(this.room)) this.go('거실'); return; } if (!sim.inU) await sim.go('거실', sim.chosen); if (!sim.inU || sim.busy) return;
    sim.busy = true; sim.goal = null; set({ fade: true, toast: '', help: false }); await wait(240);
    try {
      this.ruler = size; this.tape = []; const u = (this.u = sim.unit), room = u.room(sim.p); this.type = u.info.type; this.panel = get().panel; this.on = u.edit = true; sim.setOpt('furn', get().opt.furn); // 세워 둔 가구를 치우고 다시 짓는다
      this.at = -1; Object.assign(sim.top, { zoom: 1 }, this.look(M.ROOMS.includes(room) ? room : '거실')); this.aim = null; this.raise(); set({ view: 'top', panel: false }); this.show(); sim.locate(true);
    } finally { sim.busy = false; set({ fade: false }); }
  }
  close() { // 위에서 보기를 벗어나면 놓은 가구를 집에 합친다. 가구를 꺼 둔 집이라도 놓은 것이 있으면 켠다
    const { sim, u } = this; this.on = false; this.held = null; for (const G of this.G) dispose(G); this.G = []; set({ fit: null, ...(this.panel && !sim.loose && { panel: true }) });
    u.edit = false; const was = get().opt.furn, on = was || this.list.length > 0; if (sim.unit === u || on !== was) sim.setOpt('furn', on);
  }
  async walk() { // 고른 방에 서서 본다
    const { sim, room } = this; if (sim.busy) return; sim.busy = true; set({ fade: true }); await wait(240); try { set({ view: 'walk' }); this.close(); sim.sit(M.ROOMS.includes(room) || room === '현관' ? room : '거실'); } finally { sim.busy = false; set({ fade: false }); }
  }
  // ── 그리기 ──
  raise() { const { t } = this.u, xs = t.outline.map((p) => p[0]), ys = t.outline.map((p) => p[1]); this.lim = metre(t, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); for (const G of this.G) dispose(G); this.G = []; this.n = this.u.n; this.env = this.u.env(); this.list.forEach((_, i) => this.make(i)); } // 세대를 새로 지었으면 가구도 다시 세운다
  make(i) { const q = this.list[i], g = new Geo(); if (this.G[i]) dispose(this.G[i]); if (this.u.mir) g.m = new THREE.Matrix4().makeScale(-1, 1, 1); piece(g, q.k, q.w / 100, q.d / 100, q.h / 100); this.u.root.add((this.G[i] = g.build(materials().I, { cast: false }))); this.place(i); }
  place(i) { const q = this.list[i], m = this.u.mir ? -1 : 1; this.G[i].position.set(q.x * m, 0, q.z); this.G[i].rotation.y = M.spin(q.r) * m; }
  why() { return this.list.map((q) => M.state(q, this.env, this.list)); }
  show() { const why = this.why(); this.sig = why.join(); set({ fit: { type: this.type, room: this.room, ...(this.ruler && { mode: 'size', sizes: dims(this.env.rooms), tape: this.tape.length, long: this.tape.length > 1 ? long(this.tape) : 0 }), at: this.at, list: this.list.map(({ k, w, d, h }, i) => ({ k, w, d, h, why: why[i] })) } }); }
  save() { M.keep(); this.show(); }
  look(room) { // 그 방이 화면에 차는 카메라 자리 (engine.js의 top)
    this.room = room; const { u } = this, L = u.rooms.filter((r) => r.n === room).map((r) => metre(u.t, r.r)), [a, b, c, d] = [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...L.map((r) => r[i]))), [x, z] = u.world((a + c) / 2, (b + d) / 2), B = u.bounds(), [ux, uz] = u.up(), dx = x - B.x, dz = z - B.z; return { x: dz * ux - dx * uz, y: -(dx * ux + dz * uz), w: c - a, d: d - b };
  }
  go(room) { this.aim = { zoom: 1, ...this.look(room) }; this.pick(-1); }
  frame(dt) {
    if (!this.on) return; const { sim } = this, T = sim.top; if (get().view !== 'top' || sim.unit !== this.u) return this.close(); if (this.n !== this.u.n) { this.raise(); this.show(); }
    if (this.aim) { const e = sim.calm ? 1 : 1 - Math.exp(-7 * dt); let left = 0; for (const k in this.aim) { const v = this.aim[k] - T[k]; T[k] += v * e; left = Math.max(left, Math.abs(v)); } if (left < 0.004) this.aim = null; }
  }
  // 고른 가구의 테두리와 네 방향 거리, 겹친 가구, 가구 이름을 화면에 얹는다. 카메라가 자리를 잡은 뒤에 부른다
  draw() {
    if (!this.on) return; if (this.ruler) return this.lines(); const { svg, sim, u, list, env, q } = this; if (!svg || svg.children.length < 5) return; const cam = sim.cam; cam.updateMatrixWorld(); const [bad, on, rule, cm, names] = svg.children;
    const P = (x, z, y = 0) => { const [a, b] = u.world(x, z), v = this.v.set(a, u.y + y, b).project(cam); return [((v.x + 1) / 2) * sim.w, ((1 - v.y) / 2) * sim.h]; }, D = (p) => p.map((n) => n.toFixed(1)).join(' '), box = (o) => { const [a, b, c, d] = M.foot(o), y = o.h / 100; return `M${[[a, b], [c, b], [c, d], [a, d]].map((p) => D(P(...p, y))).join('L')}Z`; }, why = this.sig?.split(',') || [];
    put(bad, 'd', list.filter((o, i) => i !== this.at && /wall|item|tall|door/.test(why[i])).map(box).join('')); put(on, 'd', q ? box(q) : ''); put(on, 'class', /wall|item|tall|door/.test(why[this.at]) ? 'on no' : 'on');
    let line = ''; const g = q && M.gaps(q, env, list), f = q && M.foot(q), { l = 0, r = 0, b: low = 0 } = sim.pad, in2 = (a, b, lo, hi) => ((Math.min(hi, Math.max(lo, a)) + Math.min(hi, Math.max(lo, b))) / 2).toFixed(1); // 글자는 선에서 화면에 보이는 부분의 가운데에 적는다
    [...cm.children].forEach((t, i) => { const [v, at] = g?.[i] || [], ok = v > 0.015 && v < 9; put(t, 'visibility', ok ? 'visible' : 'hidden'); if (!ok) return; const s = i < 2 ? -1 : 1, e = f[i], y = q.h / 100, a = P(...(i % 2 ? [at, e] : [e, at]), y), b = P(...(i % 2 ? [at, e + s * v] : [e + s * v, at]), y); line += `M${D(a)}L${D(b)}`; put(t, 'x', in2(a[0], b[0], l + 34, sim.w - r - 34)); put(t, 'y', in2(a[1], b[1], 72, sim.h - low - 12)); const n = `약 ${Math.round(v * 100)}cm`; if (t.textContent !== n) t.textContent = n; }); put(rule, 'd', line);
    [...names.children].forEach((t, i) => { const o = list[i]; if (!o) return; const [x, y] = P(o.x, o.z, o.h / 100); put(t, 'visibility', Math.max(o.w, o.d) / 100 / sim.top.k > t.textContent.length * 12 ? 'visible' : 'hidden'); put(t, 'x', x.toFixed(1)); put(t, 'y', y.toFixed(1)); });
  }
  lines() { // 고른 방의 가로·세로와 다른 방의 크기, 줄자
    const { svg, sim, u, env, tape, room } = this; if (!svg?.classList.contains('size')) return; const cam = sim.cam; cam.updateMatrixWorld(); const [gap, line, ends, cms, names] = svg.children, P = (x, z) => { const [a, b] = u.world(x, z), v = this.v.set(a, u.y + 0.02, b).project(cam); return [((v.x + 1) / 2) * sim.w, ((1 - v.y) / 2) * sim.h]; }, D = (p) => p.map((n) => n.toFixed(1)).join(' '), text = (t, p, s) => { put(t, 'visibility', p ? 'visible' : 'hidden'); if (!p) return; put(t, 'x', p[0].toFixed(1)); put(t, 'y', p[1].toFixed(1)); if (t.textContent !== s) t.textContent = s; }, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const arrow = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(-(b[1] - a[1]) / l) * 6, ((b[0] - a[0]) / l) * 6]; return `M${D(a)}L${D(b)}` + [a, b].map((p) => `M${D([p[0] - n[0], p[1] - n[1]])}L${D([p[0] + n[0], p[1] + n[1]])}`).join(''); }, r = main(env.rooms, room);
    if (r) { const [a, b, c, d] = r, z = b + (d - b) * 0.78, x = a + (c - a) * 0.2, h = [P(a, z), P(c, z)], v = [P(x, b), P(x, d)]; put(gap, 'd', arrow(...h) + arrow(...v)); text(cms.children[0], mid(...h), say(c - a)); text(cms.children[1], mid(...v), say(d - b)); }
    const T = tape.map((p) => P(...p)); put(line, 'd', T.length > 1 ? `M${D(T[0])}L${D(T[1])}` : ''); [...ends.children].forEach((e, i) => { put(e, 'visibility', T[i] ? 'visible' : 'hidden'); if (T[i]) { put(e, 'cx', T[i][0].toFixed(1)); put(e, 'cy', T[i][1].toFixed(1)); } }); text(cms.children[2], T.length > 1 && mid(...T).map((v, i) => v - i * 16), T.length > 1 ? say(long(tape)) : ''); this.ends = T;
    const all = (this.sz ||= {})[this.type + env.rooms.length] ||= dims(env.rooms); [...names.children].forEach((t, i) => { const q = all[i]; if (!q) return put(t, 'visibility', 'hidden'); const [a, b, c, d] = main(env.rooms, q.n), p = P((a + c) / 2, (b + d) / 2); text(t, Math.min(q.w, q.d) / sim.top.k > 30 && q.w / sim.top.k > q.n.length * 12 && p, q.n); });
  }
  wipe() { this.tape = []; this.show(); }
  // ── 고치기 ──
  pick(i) { this.at = i; const q = this.q, n = q && this.env.rooms.find(({ r }) => q.x > r[0] && q.x < r[2] && q.z > r[1] && q.z < r[3])?.n; if (M.ROOMS.includes(n)) this.room = n; this.show(); }
  add(k) {
    if (this.list.length >= M.LIMIT) return toast(`한 집에 ${M.LIMIT}개까지 놓을 수 있어요`); const { lost, ...q } = M.put(k, this.room, this.env, this.list); this.list.push(q); this.make(this.list.length - 1); this.at = this.list.length - 1; this.aim = { zoom: 1, ...this.look(this.room) }; this.save();
    if (lost) toast(`예시 크기로는 ${this.room}에 빈자리가 없어요. 크기를 바꾸거나 끌어서 옮겨 보세요`, 5000);
  }
  turn() { const { q } = this; if (!q) return; q.r = (q.r + (this.u.mir ? 3 : 1)) % 4; M.settle(q, this.env, this.list); this.place(this.at); this.save(); }
  size(k, v) { // 깊이를 바꾸면 등진 쪽은 그대로 두고 앞으로 늘거나 준다
    const { q } = this, n = M.size(v), s = (n - q[k]) / 200; if (k === 'd') { q.x += [0, -s, 0, s][q.r]; q.z += [s, 0, -s, 0][q.r]; } q[k] = n; M.settle(q, this.env, this.list); this.make(this.at); this.save();
  }
  del() { if (!this.q) return; dispose(this.G[this.at]); this.G.splice(this.at, 1); this.list.splice(this.at, 1); this.at = -1; this.save(); }
  empty() { for (const G of this.G) dispose(G); this.G = []; this.list.length = 0; this.at = -1; this.save(); }
  // ── 손가락과 자판 ── (engine.js의 bind가 부른다)
  cast(x, y) { const b = this.sim.cv.getBoundingClientRect(); this.ray.setFromCamera(this.n2.set(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.sim.cam); return this.ray; }
  spot(x, y, h) { const { origin: o, direction: d } = this.cast(x, y).ray, t = (h - o.y) / d.y; return this.u.local(o.x + d.x * t, o.z + d.z * t); } // 화면의 점이 높이 h인 바닥과 만나는 곳
  press(e) { // 가구를 누르면 고르고, 그대로 끌면 옮긴다
    this.took = false; if (!this.on) return; if (this.ruler) { const b = this.sim.cv.getBoundingClientRect(), i = (this.ends || []).findIndex((p) => Math.hypot(p[0] - (e.clientX - b.left), p[1] - (e.clientY - b.top)) < 26); if (i >= 0) { this.held = { id: e.pointerId, i }; this.took = true; this.aim = null; } return; } for (const [a, b] of NEAR) { const h = this.cast(e.clientX + a, e.clientY + b).intersectObjects(this.G)[0]; if (!h) continue; const i = this.G.indexOf(h.object.parent), q = this.list[i], [x, z] = this.spot(e.clientX, e.clientY, h.point.y); this.held = { id: e.pointerId, q, y: h.point.y, dx: q.x - x, dz: q.z - z, from: [e.clientX, e.clientY] }; this.aim = null; this.took = true; if (i !== this.at) this.pick(i); return; }
  }
  move(e) { // 끄는 중이면 true
    const H = this.held; if (!H) { this.aim = null; return false; } if (e.pointerId !== H.id) return true; if (this.ruler) { this.tape[H.i] = this.dot(e.clientX, e.clientY, this.tape[1 - H.i]); this.show(); return true; } if (H.from && Math.hypot(e.clientX - H.from[0], e.clientY - H.from[1]) < 5) return true; H.from = null;
    const [x, z] = this.spot(e.clientX, e.clientY, H.y), [a, b, c, d] = this.lim; H.q.x = Math.min(c, Math.max(a, x + H.dx)); H.q.z = Math.min(d, Math.max(b, z + H.dz)); M.snap(H.q, this.env, this.list); this.place(this.list.indexOf(H.q)); H.moved = true; if (this.why().join() !== this.sig) this.show(); return true;
  }
  up() { const H = this.held; this.held = null; if (H?.moved) { M.keep(); this.pick(this.at); } }
  dot(x, y, from) { const [a, b, c, d] = this.lim, [u, v] = this.spot(x, y, this.u.y); return snap(Math.min(c, Math.max(a, u)), Math.min(d, Math.max(b, v)), this.env.rooms, from); }
  tap(x, y) { if (!this.on || this.took) return; if (this.ruler) { if (this.tape.length > 1) this.tape = []; this.tape.push(this.dot(x, y, this.tape[0])); return this.show(); } if (this.at >= 0) this.pick(-1); }
  key(e) {
    if (!this.on || !this.q) return false; const s = e.shiftKey ? 0.1 : 0.01, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.code];
    if (d) { this.q.x += this.u.mir ? -d[0] : d[0]; this.q.z += d[1]; this.place(this.at); this.save(); } else if (e.repeat) return false; else if (e.code === 'KeyR') this.turn(); else if (/^(Delete|Backspace)$/.test(e.code)) this.del(); else return false; return true;
  }
}
