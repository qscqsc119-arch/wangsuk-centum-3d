// 광장 윷놀이: 방석에 앉으면 윷을 던지고 말을 옮긴다. 규칙과 자리는 data/yut.js, 여럿이 하는 판은 서버(server/worker.js)가 들고 있다
// 앉은 사람이 없는 동안에는 양 두 마리가 이 기기 안에서 둔다. 연결이 안 되면 그 판에 끼어 양과 둔다
import * as THREE from 'three';
import { get, set, toast } from '../store.js';
import { air, ready, sound, tone } from '../sound.js';
import { FONT, Geo, LOW, U, canvas, materials, rng, std, tex } from '../world/kit.js';
import { bounce, bubble, feet, put, turn, waveBoth } from '../world/santa.js';
import { LAWN } from '../data/site.js';
import { TURN, yard } from '../data/seol.js';
import { nameOf } from '../data/meet.js';
import * as Y from '../data/yut.js';
import './yut.css';

const { PI, sin, cos, tan, atan2, hypot, min, max, floor, abs } = Math, clamp = (v, a, b) => max(a, min(b, v)), S = THREE.MathUtils.smoothstep, V3 = THREE.Vector3, now = () => performance.now();
const BLUE = '#2f62c4', RED = '#d23b45', INK = '#6b4a30', CREAM = '#fbe3c4', GOLD = '#e3ae32', TEAM = [BLUE, RED], B = Y.HALF, L = 0.64, R = 0.092, ME = -1; // L·R 윷가락의 길이와 반지름, ME 연결 없이 둘 때의 내 번호
const HAND = 0.3, FLY = 0.95, HOP = 0.34, READ = HAND + FLY + HOP + 0.12, STEP = 0.27, WAIT = 0.12; // 초: 팔을 드는 동안, 날아가는 동안, 튀는 동안, 무엇이 나왔는지 보이는 때, 한 칸 가는 동안, 옮기기 전에 쉬는 동안
const lamp = (mt) => { mt.onBeforeCompile = (s) => { s.uniforms.uDark = U.night; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .5 * uDark;'); }; return mt; }; // 밤에는 머리 위의 등불을 받는다

// ── 도형 ──
const cloth = () => tex(canvas(1024, 1024, (g, W) => { // 천에 그린 말판
  const K = (B / 2.74) * W, at = (n) => { const [x, y] = Y.dot(n); return [W / 2 + x * K, W / 2 - y * K]; }, line = (...l) => { g.beginPath(); l.forEach((n, i) => (i ? g.lineTo(...at(n)) : g.moveTo(...at(n)))); g.stroke(); }, word = (t, x, y, px, col, a = 1) => { g.globalAlpha = a; g.fillStyle = col; g.font = `800 ${px}px ${FONT}`; g.fillText(t, W / 2 + x * K, W / 2 - y * K); g.globalAlpha = 1; };
  g.fillStyle = '#fbf3e0'; g.fillRect(0, 0, W, W); const N = 32, w = W / N; for (let i = 0; i < N; i++) { g.fillStyle = [RED, '#f4c944', '#2f8a63', BLUE, '#f2a3b4', '#fffaf0'][i % 6]; for (const q of [[i * w, 0, w + 1, 24], [W - (i + 1) * w, W - 24, w + 1, 24], [0, W - (i + 1) * w, 24, w + 1], [W - 24, i * w, 24, w + 1]]) g.fillRect(...q); } g.strokeStyle = GOLD; g.lineWidth = 5; g.strokeRect(31, 31, W - 62, W - 62);
  g.textAlign = 'center'; g.textBaseline = 'middle'; word('청', L, 0, 150, BLUE, 0.2); word('홍', -L, 0, 150, RED, 0.2); word('난 말', 0, -0.42, 40, INK, 0.55); word('새해 윷놀이', 0, 0.66, 58, INK, 0.7);
  g.strokeStyle = INK; g.lineWidth = 8; line(0, 5, 10, 15, 0); line(5, 15); line(10, 0);
  g.fillStyle = INK; for (const [a, b] of [[0, 1], [5, 20], [10, 25], [22, 27]]) { const [x0, y0] = at(a), [x1, y1] = at(b), r = atan2(y1 - y0, x1 - x0); g.save(); g.translate((x0 + x1) / 2 + cos(r) * 8, (y0 + y1) / 2 + sin(r) * 8); g.rotate(r); g.beginPath(); g.moveTo(15, 0); g.lineTo(-10, -14); g.lineTo(-10, 14); g.fill(); g.restore(); } // 꺾이는 쪽 화살표
  for (let n = 0; n < 29; n++) { const [x, y] = at(n), big = n % 5 === 0 && n < 16, mid = n === 22, r = big || mid ? 50 : 31; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = n === 0 ? '#f7d774' : big || mid ? '#fde9c9' : '#ffffff'; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); if (big || mid) { g.beginPath(); g.arc(x, y, r - 11, 0, 7); g.lineWidth = 3; g.stroke(); g.fillStyle = INK; g.font = `800 ${n === 0 ? 34 : 30}px ${FONT}`; g.fillText({ 0: '출발', 5: '모', 10: '뒷모', 15: '찌모', 22: '방' }[n], x, y + 2); } }
}), 1, 1, false);
function man(col) { // 말: 우리 편 색 털을 두른 작은 양. +z가 보는 쪽
  const g = new Geo(), lo = { d: LOW ? 1 : 2 }; g.cyl('a', 0, 0, 0, 0.15, 0.142, 0.04, '#fffaf0', 24); g.cyl('a', 0, 0.04, 0, 0.124, 0.118, 0.014, GOLD, 24); g.ball('a', 0, 0.155, -0.012, 0.108, 0.1, 0.104, col, lo);
  for (let i = 0; i < 16; i++) { const y = 1 - ((i + 0.5) / 16) * 1.6, q = Math.sqrt(1 - y * y), a = i * 2.39996, z = sin(a) * q; if (z > 0.5) continue; g.ball('a', cos(a) * q * 0.092, 0.16 + y * 0.082, -0.012 + z * 0.088, 0.044, 0.042, 0.044, col, { d: 1 }); }
  g.ball('a', 0, 0.195, 0.076, 0.066, 0.058, 0.052, CREAM, lo); g.ball('a', 0, 0.262, 0.042, 0.052, 0.034, 0.044, '#ffffff', { d: 1 }); for (const s of [-1, 1]) { g.ball('a', s * 0.027, 0.208, 0.124, 0.0105, 0.015, 0.007, '#2b2422', { d: 1 }); g.ball('a', s * 0.078, 0.216, 0.05, 0.034, 0.015, 0.02, CREAM, { d: 1, rz: -s * 0.4 }); g.ball('a', s * 0.046, 0.186, 0.114, 0.013, 0.009, 0.007, '#f5a194', { d: 1 }); } return g.geo('a');
}
function stick(mark) { // 윷가락. 배(납작한 쪽)가 +y, 긴 쪽이 z
  const g = new Geo(), half = new THREE.CylinderGeometry(R, R, L, LOW ? 10 : 18, 1, false, 0, PI).rotateX(PI / 2).rotateZ(-PI / 2); g.add('a', half, 0, 0, 0, '#9c5f2e'); g.quad('a', [-R, 0.001, L / 2], [R, 0.001, L / 2], [R, 0.001, -L / 2], [-R, 0.001, -L / 2], [0, 1, 0], '#fbe7bd');
  const ex = (y, z, s, col, w = 0.018) => { for (const k of [-1, 1]) g.add('a', new THREE.BoxGeometry(s, 0.006, w), 0, y, z, col, { ry: k * PI / 4 }); }; for (const z of [-0.18, 0, 0.18]) ex(-R, z, 0.115, '#3f2412'); if (mark) ex(0.003, 0, 0.13, RED, 0.026); return g.geo('a');
}
const ground = (root) => { // 멍석과 방석
  const g = new Geo(), [w, z0, z1] = Y.MAT; g.at(LAWN.c[0], 0, LAWN.c[1], TURN, () => {
    g.box('rubber', -w, 0.004, z0, w, 0.02, z1, '#b98f4f'); g.box('rubber', -w + 0.07, 0.005, z0 + 0.07, w - 0.07, 0.0215, z1 - 0.07, '#d9b777'); for (let i = 1; i < 22; i++) { const z = z0 + 0.07 + ((z1 - z0 - 0.14) * i) / 22; g.box('rubber', -w + 0.07, 0.02, z - 0.012, w - 0.07, 0.0225, z + 0.012, '#c9a462'); }
    for (const [x, z, c] of [...Array.from({ length: Y.SEATS }, (_, i) => [...Y.place(i), TEAM[i % 2]]), ...Y.CAPS.map((q, i) => [...q, TEAM[i]])]) { const s = atan2(-x, Y.TOSS - 0.7 - z); g.at(x, 0, z, s, () => { g.rbox('rubber', -0.25, 0.01, -0.23, 0.25, 0.085, 0.23, 0.035, c); g.rbox('rubber', -0.19, 0.05, -0.17, 0.19, 0.09, 0.17, 0.02, c === BLUE ? '#5f8ae0' : '#ea6a70'); g.ball('rubber', 0, 0.09, 0, 0.03, 0.012, 0.03, GOLD, { d: 1 }); }); }
  }); g.build(materials().O, { group: root });
};

const aside = (s) => { const [x, z] = yard(s * (2.3 + Math.random() * 0.5), 10 + Math.random() * 0.4), [a, b] = yard(0, Y.TOSS); return [x, 0, z, atan2(a - x, z - b), -0.42]; }; // 멍석 옆에 서는 자리. 대문 기둥이 뒤 카메라를 가리지 않는다

// ── 방석에 앉아 있는 동안 ──
class Seat {
  act = 'sit'; arm = -1; sent = -1; j = 0; t = 0; sig = '';
  constructor(game, i, live) { Object.assign(this, { game, sim: game.sim, i, live }); }
  start() { const { sim, i } = this, [x, z] = yard(...Y.place(i)); this.at = [x, 0.085, z]; this.r = this.game.toward(x, z); sim.p.set(x, 0, z); sim.vis = 0; sim.v.set(0, 0); sim.face = sim.yaw = PI - this.r; sim.pitch = -0.3; this.size = ''; sim.seol.lights.visible = false; this.ui(); } // 머리 위의 등줄은 말판을 가려서 앉아 있는 동안 내 화면에서만 치운다
  stop() { this.sim.seol.lights.visible = true; this.game.leave(this); }
  out() { return aside(this.i % 2 ? -1 : 1); }
  title() { const t = this.sim.ny?.t; return t > -3600 && t < -10 ? `윷놀이 · 새해까지 ${Math.ceil(-t / 60)}분` : '중앙 광장 윷놀이'; }
  drag() {} // 판이 한눈에 들어오게 화면은 고정한다
  key(k) { if (k === 'Space') this.toss(); else if (/^Digit[1-4]$/.test(k)) { const o = this.list?.[+k.slice(5) - 1]; if (o) this.move(o); } else if (k !== 'KeyE') return false; return true; }
  tap(id, v) { if (id === 'toss') this.toss(); else if (id === '쓸 윷') { this.j = v; this.ui(); } else { const o = this.list?.find((q) => id === `m${q[0]}${q[1]}`); if (o) this.move(o); } }
  get turn() { const { game: G } = this, s = G.s; return !G.ev && !G.queue.length && s.by === this.i && this.sent !== s.k; } // 지금 내가 할 일이 있는지
  toss() { if (this.turn && this.game.s.ph === 0) { this.sent = this.game.s.k; this.late = now() + 1300; this.game.send([3, 0]); this.ui(); } }
  move([j, i]) { if (this.turn && this.game.s.ph === 1) { this.sent = this.game.s.k; this.late = now() + 1300; this.game.send([4, j * 10 + i]); this.ui(); } }
  press(e) { // 말판에서 말이나 갈 자리를 바로 누른다
    if (!this.turn || !this.list?.length) return; const { cam, cv } = this.sim, b = cv.getBoundingClientRect(), ray = (this.ray ||= new THREE.Raycaster()); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam);
    const q = ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), -0.12), new V3()); if (!q) return; this.game.board.worldToLocal(q); let low = 0.34, hit; for (const o of this.list) for (const p of [o[2].at(-1), this.game.s.men[this.i % 2][o[1]]]) { const [x, , z] = this.game.spot(this.i % 2, o[1], p), d = hypot(q.x - x, q.z - z); if (d < low) { low = d; hit = o; } } if (hit) this.move(hit);
  }
  word(o) { // 그 수를 단추에 적는 말
    const s = this.game.s, my = s.men[s.team], p = my[o[1]], e = Y.effect(s, o), more = my.some((q) => Y.out(q) && q !== p), name = p === Y.HOME ? '새 말' : !more ? '판 위의 말' : my.every((q) => !Y.out(q) || Y.rest(p) <= Y.rest(q)) ? '앞선 말' : '뒤쪽 말'; return e.foes.length ? `${name}로 잡기!` : e.done ? `${name} 내기!` : e.up.length ? `${name}로 업기` : p === Y.HOME ? '새 말 놓기' : `${name} 옮기기`;
  }
  sign() { const { game: G } = this, s = G.s; return [s.k, !!G.ev, G.queue.length, this.sent, this.j, G.say, this.turn && s.left ? clamp(Math.ceil((G.end - now()) / 1000), 0, 6) : 9].join(); }
  ui() {
    const { game: G, sim } = this, s = G.s, T = this.i % 2, my = this.turn, tm = (t) => [Y.TEAMS[t], `${s.men[t].filter((p) => p === Y.DONE).length}/${Y.DONG}`], who = (by, t) => (by === this.i ? '내 차례' : by >= 0 && s.seat[by] ? nameOf(s.seat[by][1]) : `${Y.TEAMS[t]} 양`), left = Math.ceil((G.end - now()) / 1000), uses = my && s.ph === 1 ? s.q.map((n, j) => [j, Y.CALLS[n]]).filter(([j]) => s.q.indexOf(s.q[j]) === j) : []; this.sig = this.sign();
    if (!uses.some(([j]) => j === this.j)) this.j = uses[0]?.[0] ?? 0; this.list = my && s.ph === 1 ? Y.picks(s).filter((o) => o[0] === this.j) : []; if (this.list.length === 0 && uses.length > 1) { this.j = uses.find(([j]) => j !== this.j)[0]; this.list = Y.picks(s).filter((o) => o[0] === this.j); }
    const main = s.ph === 2 && !G.ev ? (s.team === T ? '우리가 이겼어요!' : `${Y.TEAMS[s.team]}이 이겼어요`) : G.ev?.[0] === 't' ? who(G.ev[2], G.ev[1]) : who(s.by, s.team);
    const tip = G.ev ? '' : s.ph === 2 ? '곧 새 판을 시작해요' : my && s.left && left < 6 ? `${max(1, left)}초 안에 골라 주세요` : my && s.ph === 1 ? '말판을 눌러도 옮길 수 있어요' : this.t < 14 ? '윷을 던져 말 두 개를 먼저 내면 이겨요' : '';
    set({ fun: { yut: true, name: `나는 ${Y.TEAMS[T]}`, main, stats: [tm(0), tm(1)], say: G.say, id: s.k, tip, opts: uses.length > 1 ? [['쓸 윷', uses, this.j]] : [], btns: my && s.ph === 0 ? [['toss', s.ev[0] === 't' && s.ev[1] === s.team ? '한 번 더!' : '윷 던지기', 'beat']] : this.list.map((o) => [`m${o[0]}${o[1]}`, this.word(o)]), b: sim.w < 640 ? 214 : 190, quit: '일어나기' } });
  }
  tick(dt) {
    const { sim } = this, a = sim.actor, o = a.root; this.t += dt; if (this.sent >= 0 && now() > this.late) this.sent = -1; o.position.set(...this.at); o.rotation.set(0, this.r, 0); a.sit(1); if (this.arm >= 0) { this.arm += dt / 0.5; if (this.arm < 1) a.toss(this.arm); else this.arm = -1; } if (this.sig !== this.sign()) this.ui();
  }
  eye(cam) { // 말판, 윷이 떨어지는 자리, 둘러앉은 이웃이 단추에 가리지 않고 모두 들어오는 자리를 셈한다. 가로로 넓은 화면에서는 옆에서 본다
    const { sim, game: G } = this, { w, h, pad: { l = 0, r = 0, t = 0, b = 0 } } = sim, sig = [w, h, l, r, t, b].join(), wide = w > h; if (this.size !== sig) {
      this.size = sig; G.face(wide ? -PI / 2 : PI); const fov = wide ? 38 : 50, bx = 1 - (l + r + 16) / w, by = 1 - (t + b + 12) / h, tv = tan((fov * PI) / 360), th = (tv * w) / h, [ox, oz] = yard(0, 0), [ax, az] = wide ? yard(1, 0) : yard(0, 1), yaw = atan2(ax - ox, oz - az), pitch = wide ? -0.94 : -0.98;
      const F = new V3(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)), X = new V3(cos(yaw), 0, sin(yaw)), Z = new V3().crossVectors(X, F), see = wide ? 2.05 : 1.9; // 가운데는 엔진이 빈자리로 옮겨 주니 여기서는 크기만 맞춘다
      const pts = [[-1.38, 0, 3.97], [1.38, 0, 3.97], [-1.38, 0, 6.72], [1.38, 0, 6.72], [-see, wide ? 1.2 : 1.75, 9.7], [see, wide ? 1.2 : 1.75, 9.7], [-see, 0, 9.2], [see, 0, 9.2]].map(([x, y, z]) => { const [a, c] = yard(x, z); return new V3(a, y, c); }), P = new V3(...((q) => [q[0], 0, q[1]])(yard(0, 6.8))).addScaledVector(F, -9), d = new V3();
      for (let i = 0; i < 24; i++) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9, D = 0; for (const p of pts) { d.subVectors(p, P); const z = d.dot(F), x = d.dot(X) / z / th, y = d.dot(Z) / z / tv; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); D += z / pts.length; } const k = max((x1 - x0) / bx, (y1 - y0) / by) / 2; P.addScaledVector(F, -(k - 1) * D * 0.8).addScaledVector(X, ((x0 + x1) / 2) * D * th).addScaledVector(Z, ((y0 + y1) / 2) * D * tv); }
      this.see = [P, pitch, yaw, fov];
    }
    const [P, pitch, yaw, fov] = this.see; cam.position.copy(P); cam.rotation.set(pitch, -yaw, 0); return fov;
  }
}

export default class YutGame {
  static glyphs = `출발모뒷찌방청홍난말새해윷놀이도개걸백!한번더${Object.values(Y.SAY).flat().join('')}${Y.TEAMS.join('')}`;
  constructor(sim) {
    const root = sim.seol.root, [cx, cz] = yard(0, Y.BOARD), [tx, tz] = yard(0, Y.TOSS), mt = lamp(std({ roughness: 0.62, envMapIntensity: 0.6 })), on = (o, up) => { up.add(o); return o; }; ground(root);
    this.board = on(new THREE.Group(), root); this.board.position.set(cx, 0.026, cz); this.zone = on(new THREE.Group(), root); this.zone.position.set(tx, 0.024, tz); const mat = lamp(new THREE.MeshStandardMaterial({ map: cloth(), roughness: 0.95, envMapIntensity: 0.5 })), rag = on(new THREE.Mesh(new THREE.PlaneGeometry(2.74, 2.74).rotateX(-PI / 2), mat), this.board); rag.receiveShadow = true;
    const geo = TEAM.map(man), sticks = [stick(true), stick(false)]; this.men = geo.map((g) => Array.from({ length: Y.DONG }, () => on(new THREE.Mesh(g, mt), this.board))); this.sticks = [0, 1, 2, 3].map((i) => on(new THREE.Mesh(sticks[+(i > 0)], mt), this.zone)); this.sticks.forEach((o) => { o.rotation.order = 'YXZ'; });
    this.rings = Array.from({ length: Y.DONG }, () => { const o = on(new THREE.Mesh(new THREE.RingGeometry(0.15, 0.2, 36).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#17a673', transparent: true, depthWrite: false, toneMapped: false })), this.board); o.renderOrder = 3; o.visible = false; return o; });
    const c = canvas(640, 256, () => {}); this.ink = c.getContext('2d'); this.pop = on(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c, 1, 1, false), transparent: true, depthTest: false, depthWrite: false, toneMapped: false })), root); this.pop.renderOrder = 10; this.pop.visible = false; this.pop.position.set(tx, 1.15, tz);
    this.shade = feet(8, root, new THREE.Sphere(new V3(cx, 0, cz), 8)); this.talk = [bubble(root), bubble(root)]; const p = yard(0, 7), at = [p[0], 0, p[1]];
    Object.assign(this, { sim, hand: new V3(), me: null, live: false, srv: null, wait: 0, queue: [], ev: null, t: 0, k: 0, say: '', end: 0, words: [null, null], hush: [0, 0], cheer: [9, 9], calm: 0, bits: [1, 0, 1, 0], seed: 1, step: -1, heard: 0, item: [{ p: at, r: 5, low: -3, aim: () => at, text: '윷놀이 하기', act: () => this.join() }] });
    sim.yut = this; sim.seol.play = (dolls, t) => this.hosts(dolls, t); this.face(0); this.local = new Y.Yut((s) => { if (!this.live) this.queue.push(s); }, { demo: true }); this.local.start(now()); this.show(this.queue.pop());
  }
  go = { yut: () => { const { sim } = this; if (!sim.seol.on) sim.setSnow(false); sim.closeUnit(); sim.area = 'site'; sim.place(...aside(Math.random() < 0.5 ? -1 : 1)); } };
  items(area) { return area === 'site' && this.sim.seol.on ? this.item : null; }
  toward(x, z) { const [a, b] = yard(0, Y.TOSS - 0.7); return atan2(a - x, b - z); } // 그 자리에서 윷을 보는 방향
  face(a) { this.board.rotation.y = this.zone.rotation.y = TURN + a; } // 말판과 떨어진 윷을 보는 사람 쪽으로 돌려 놓는다. 저마다 자기 화면에서만 돈다
  at(id) { const i = this.live ? this.s.seat.findIndex((q) => q && q[0] === id) : -1; return i < 0 ? '' : Y.TEAMS[i % 2]; } // 이웃이 앉은 편

  // ── 앉고 일어나기 ──
  get net() { const M = this.sim.meet; return get().net?.st === 'on' && !get().net.hid && M?.ws?.readyState === 1 ? M : null; }
  join() {
    if (this.sim.busy || this.wait) return; const M = this.net; if (M && this.live && this.srv.seat.every(Boolean)) return toast('방석이 다 찼어요. 자리가 나면 앉아 보세요'); this.wait = now() + 2500; if (M) M.ws.send('[1,0]'); else this.alone();
  }
  alone() { this.wait = 0; this.live = false; this.queue.length = 0; this.local.sit(ME, this.sim.meet?.name ?? 0, now()); this.sit(this.local.find(ME), false); }
  sit(i, live) { this.wait = 0; this.sim.begin((this.me = new Seat(this, i, live))); }
  leave(f) { if (this.me === f) this.me = null; if (f.live) { if (!f.gone) this.sim.meet?.ws?.readyState === 1 && this.sim.meet.ws.send('[2,0]'); } else this.local.rise(ME, now()); this.face(0); if (!f.live && this.srv?.seat.some(Boolean)) { this.live = true; this.queue.length = 0; this.show(this.srv); } }
  send(m) { if (this.me?.live) this.net?.ws.send(JSON.stringify(m)); else Y.act(this.local, ME, 0, m, now()); }
  hear(s) { // 서버가 보낸 장면
    this.srv = s; const id = this.sim.meet.id, i = s.seat.findIndex((q) => q && q[0] === id), on = s.seat.some(Boolean); s.end = now() + s.left; if (this.me && !this.me.live) return i >= 0 && this.sim.meet.ws.send('[2,0]');
    if (on && !this.live) { this.live = true; this.queue.length = 0; if (s.ev[0] === 's') this.play(s); else this.show(s); } else if (on) this.queue.push(s); else if (this.live) this.idle();
    if (i >= 0 && !this.me) { if (this.wait) this.sit(i, true); else this.sim.meet.ws.send('[2,0]'); } else if (this.me && this.me.i !== i) { this.me.gone = true; toast('잠시 자리를 비워서 방석에서 일어났어요'); this.sim.setView('walk'); }
  }
  idle() { this.live = false; this.queue.length = 0; this.local.start(now()); } // 사람이 모두 일어나면 다시 양끼리
  cut() { // 연결이 끊기면 두던 판을 그대로 옮겨 와 양과 이어서 둔다
    const { me, s } = this; this.srv = null; if (!this.live) return; if (!me) return this.idle(); const G = this.local, my = s.by === me.i; this.live = me.live = false; this.queue.length = 0; toast('연결이 끊겨서 양과 이어서 둬요'); Object.assign(G, { ...structuredClone({ team: s.team, ph: s.ph, q: s.q, men: s.men }), by: my ? me.i : -1, bonus: 0, seat: G.seat.map((_, i) => (i === me.i ? [ME, this.sim.meet?.name ?? 0] : 0)), miss: [] }); G.put(now(), ['j', me.i]);
  }

  // ── 장면 넘기기 ──
  spot(t, i, p) { const s = t ? -1 : 1; if (p === Y.HOME) return [s * 0.64 * B, 0, (i - (Y.DONG - 1) / 2) * 0.36 * B]; if (p === Y.DONE) return [s * (0.17 + i * 0.27) * B, 0, (0.64 + i * 0.07) * B]; const [x, y] = Y.dot(Y.node(p)); return [x * B, 0, -y * B]; } // 말판에서의 자리(m). 아직 안 나온 말은 양옆, 난 말은 아래쪽에 모은다
  rest(t, i) { const l = this.s.men[t], q = this.spot(t, i, l[i]); if (Y.out(l[i])) q[1] = 0.2 * l.slice(0, i).filter((p) => p === l[i]).length; return q; } // 업힌 말은 위에 얹는다
  show(s) { this.s = s; this.end = s.end || now() + s.left; this.ev = null; this.say = ''; this.men.forEach((l, t) => l.forEach((o, i) => { o.position.set(...this.rest(t, i)); o.rotation.y = 0; })); const e = s.ev; if (e[0] === 't') { this.bits = e[3]; this.seed = s.k; } this.lie(9); } // 곧바로 그 모습으로
  play(s) { // 새 장면을 움직임으로
    const [k, T, by, b] = s.ev, was = this.s; this.s = s; this.end = s.end || now() + s.left; this.t = 0; this.step = -1; this.say = ''; if (k === 's') { this.ev = s.ev; if (was.ph === 2 || this.me) this.noise(() => sound.pluck([0, 2, 4, 5])); return; } if (k === 'm') { this.ev = s.ev; return; } if (k !== 't') return; this.ev = s.ev; this.bits = b; this.seed = s.k; this.land = 0;
    if (by < 0) this.throwing = T; else { this.throwing = -1; const id = s.seat[by]?.[0], q = this.live && this.sim.meet?.peers.get(id); if (this.me?.i === by) this.me.arm = 0; else if (q) q.arm = 0; }
    const from = by < 0 ? Y.CAPS[T] : Y.place(by), [x, z] = yard(from[0] * 0.92, from[1] - 0.32); this.hand = this.zone.worldToLocal(new V3(x, by < 0 ? 0.75 : 1.02, z)); this.noise((v) => air(0.12, 0.3, 0.09 * v, 500, 1700, 0.8));
  }
  noise(fn) { const v = this.me ? 1 : this.sim.area === 'site' ? clamp(1 - this.far / 10, 0, 1) * 0.45 : 0; if (v > 0.04 && ready()) fn(v); } // 옆을 지나갈 때는 작게
  shout(t, word, sec = 2.2) { if (word) { this.words[t] = word; this.hush[t] = sec; } }
  big(text, col) { const g = this.ink, W = 640, H = 256; g.clearRect(0, 0, W, H); g.font = `800 ${text.length > 2 ? 150 : 190}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#ffffff'; g.strokeText(text, W / 2, H / 2 + 8); g.fillStyle = col; g.fillText(text, W / 2, H / 2 + 8); this.pop.material.map.needsUpdate = true; this.popT = 0; }

  // 윷가락: 손에서 떠올라 돌다가 멍석에 떨어져 한 번 튀고 눕는다. 모두가 같은 모양을 보도록 장면 번호로 흩뜨린다
  lie(t) {
    const r = rng(this.seed * 97 + 5); this.sticks.forEach((o, i) => {
      const x = (i - 1.5) * 0.33 + (r() - 0.5) * 0.12, z = (r() - 0.5) * 0.26, yaw = (r() - 0.5) * 0.9, up = this.bits[i], h = 1.45 + r() * 0.5, way = r() < 0.5 ? 1 : -1, q = clamp((t - HAND - i * 0.03) / FLY, 0, 1), w = clamp((t - HAND - i * 0.03 - FLY) / HOP, 0, 1), end = up ? 0 : PI, low = up ? R : 0.004, H = this.hand;
      if (q <= 0) { const e = S(t, 0, HAND * 0.8); o.position.set(H.x + (i - 1.5) * 0.09, H.y + 0.05 * e - (1 - e) * 0.3, H.z); o.rotation.set(0.35, 0.2 * (i - 1.5), i % 2 ? PI : 0); return; } const k = 1 - (1 - q) ** 1.15; o.position.set(H.x + (x - H.x) * k + (1 - w) * 0.05 * way * q, H.y + (low - H.y) * q + 4 * h * q * (1 - q) + 0.15 * 4 * w * (1 - w), H.z + (z - H.z) * k);
      o.rotation.set((1 - q) * sin(q * 9 + i) * 0.7, yaw + (1 - q) * way * (4 + i), end + (1 - q) * way * PI * 2 * (3 + (i % 2)) + way * sin(PI * w) * 0.75 * (1 - w));
    });
  }
  frame(dt, p) {
    const { sim } = this, on = sim.seol.on, ny = !!sim.ny?.loud, up = !on || (ny && !this.ny); this.ny = ny; if (up && this.me) sim.setView('walk'); if (!on) return; if (this.wait && now() > this.wait) this.alone(); // 새해를 세기 시작하면 일어나서 하늘을 보게 한다. 서버가 대답이 없으면 혼자 둔다
    dt = min(dt, 0.1); const [mx, mz] = this.item[0].p.filter((_, i) => i !== 1); this.far = hypot(p.x - mx, p.z - mz); this.near = sim.area === 'site' && this.far < 60; if (!this.live && (this.near || this.me)) this.local.tick(now()); const n = this.live ? this.s.seat.filter(Boolean).length : 0; this.item[0].text = n ? `윷놀이 같이 하기 (${n}명)` : '윷놀이 하기';
    if (this.queue.length > 4) this.show(this.queue.splice(0).pop()); while (!this.ev && this.queue.length) this.play(this.queue.shift()); const e = this.ev; // 화면을 껐다 켜서 많이 밀렸으면 지금 모습으로 바로 넘어간다
    if (e) { this.t += dt * (this.queue.length > 2 ? 4 : 1); this[{ s: 'fresh', t: 'cast', m: 'walk' }[e[0]]](e, this.t); if (this.t * 1000 >= Y.lasts(e)) { this.ev = null; this.say = ''; } }
    // 가만히 있는 말은 제자리로. 고를 수 있는 말은 들썩이고 갈 자리에는 고리가 뜬다
    const busy = new Set(this.moving), list = this.me?.turn ? this.me.list || [] : [], T = this.s.team, k = 1 - Math.exp(-12 * dt); this.moving = null; this.men.forEach((l, t) => l.forEach((o, i) => { if (busy.has(o)) return; const [x, y, z] = this.rest(t, i), hop = list.length && t === T && list.some((q) => q[1] === i || (Y.out(this.s.men[T][i]) && this.s.men[T][q[1]] === this.s.men[T][i])) ? 0.07 * abs(sin(sim.t * 5)) : 0; o.position.x += (x - o.position.x) * k; o.position.z += (z - o.position.z) * k; o.position.y += (y + hop - o.position.y) * k; o.rotation.y *= 1 - k; }));
    this.rings.forEach((o, i) => { const q = list[i]; o.visible = !!q; if (!q) return; const [x, , z] = this.spot(T, q[1], q[2].at(-1)), s = 1 + 0.16 * sin(sim.t * 6); o.position.set(x, 0.012, z); o.scale.set(s, 1, s); });
    const at = new V3(); this.sticks.forEach((o, i) => { o.getWorldPosition(at); const s = clamp(1 - at.y * 0.4, 0.15, 1); this.shade.shade(i, at.x, at.z, 0.34 * s, 0.86 * s, this.zone.rotation.y + o.rotation.y, 0.03); }); this.men.flat().forEach((o, i) => { o.getWorldPosition(at); this.shade.shade(i + 4, at.x, at.z, 0.42, 0.42, 0, 0.032); }); this.shade.dark.instanceMatrix.needsUpdate = true;
    this.popT = (this.popT ?? 9) + dt; const v = this.popT; this.pop.visible = v < 1.25; if (v < 1.25) { const s = (this.me ? 1.7 : 1.3) * (v < 0.14 ? v / 0.14 : 1 + 0.18 * Math.exp(-(v - 0.14) * 14)); this.pop.scale.set(s, s * 0.4, 1); this.pop.material.opacity = 1 - S(v, 1, 1.25); }
  }
  fresh() { this.throwing = -1; }
  cast(e, t) {
    this.lie(t); const n = e[4]; if (t > HAND + FLY && !this.land) { this.land = 1; this.noise((v) => [0, 0.045, 0.1, 0.13, 0.36, 0.41].forEach((s, i) => { const f = [1250, 980, 1420, 1120, 1180, 930][i], a = (i > 3 ? 0.1 : 0.22) * v; tone(f, s, 0.055, a, 'triangle', f * 0.72); tone(f * 2.4, s, 0.025, a * 0.4, 'square', f * 1.9); air(s, 0.03, a * 0.5, 2600, 1500, 1); })); }
    if (t < READ || this.land > 1) return; this.land = 2; const good = n > 3; this.big(`${Y.CALLS[n]}${good ? '!' : ''}`, TEAM[e[1]]); this.shout(e[1], e[5] ? Y.SAY.none : e[2] < 0 || good || n < 0 ? Y.SAY[n] : '', 1.5); if (this.me) this.say = e[1] !== this.me.i % 2 ? (good ? '상대가 한 번 더 던져요' : '') : e[5] ? '움직일 말이 없어요' : good ? '한 번 더 던져요!' : ''; if (good) { this.cheer[e[1]] = 0; this.noise((v) => { sound.pluck(n > 4 ? [2, 4, 5, 6] : [2, 4, 5]); if (v > 0.6) sound.clap(2); }); } else this.noise((v) => tone(n < 0 ? 220 : 392 + n * 66, 0, 0.28, 0.12 * v, 'triangle'));
  }
  walk([, T, go, way, foes, up], t) {
    const n = way.length - 1, u = clamp((t - WAIT) / STEP, 0, n), j = min(n - 1, floor(u)), f = u - j, a = this.spot(T, go[0], way[j]), b = this.spot(T, go[0], way[j + 1]), q = S(f, 0.05, 0.95), end = WAIT + n * STEP, back = clamp((t - end) / 0.75, 0, 1), list = (this.moving = []);
    if (u < n || !back) go.forEach((i, m) => { const o = this.men[T][i]; list.push(o); if (t < WAIT) return; o.position.set(a[0] + (b[0] - a[0]) * q, 0.2 * m + 0.24 * 4 * f * (1 - f) * (u < n ? 1 : 0), a[2] + (b[2] - a[2]) * q); });
    if (foes.length && back < 1) foes.forEach((i, m) => { const o = this.men[1 - T][i], c = this.spot(1 - T, i, way[n]), h = this.spot(1 - T, i, Y.HOME); list.push(o); o.position.set(c[0] + (h[0] - c[0]) * back, 0.2 * m * (1 - back) + 4 * 0.8 * back * (1 - back), c[2] + (h[2] - c[2]) * back); o.rotation.y = back * PI * 4; });
    const at = u >= n ? n : j; if (at > this.step && t > WAIT) { this.step = at; if (at) this.noise((v) => { const k = [523, 587, 659, 784, 880, 1047][min(5, at - 1)]; tone(k, 0, 0.13, 0.13 * v, 'triangle'); tone(k * 2, 0, 0.06, 0.04 * v); }); if (at === n) { const done = way[n] === Y.DONE, won = this.s.ph === 2; this.shout(T, won ? Y.SAY.win : foes.length ? Y.SAY.hit : done ? Y.SAY.done : up ? Y.SAY.up : '', won ? 5 : 2.2); if (this.me) { const my = T === this.me.i % 2; this.say = foes.length ? (!my ? '앗, 잡혔어요!' : this.s.ph === 0 ? '잡았다! 한 번 더!' : '잡았다!') : done && !won ? (my ? '한 동 났어요!' : '상대가 한 동 났어요') : up && my ? '업었어요!' : ''; } if (foes.length || done) this.cheer[T] = 0; if (won) { this.cheer[T] = -5; if (!this.me || T === this.me.i % 2) this.big('이겼다!', TEAM[T]); } this.noise((v) => { if (won) { sound.bells(); if (v > 0.6) sound.clap(5); } else if (foes.length) sound.hit(4); else if (done) sound.pluck([3, 4, 6]); }); } }
  }
  hosts(dolls, t) { // 편마다 앉아 있는 양. 사람이 없는 편은 이 양이 던진다 (seol.js가 장면마다 부른다)
    const dt = min(0.1, t - (this.last ?? t)), { ev, s, sim } = this; this.last = t; this.calm += dt; const idle = !this.me && this.far < 9 && sim.area === 'site' && get().view === 'walk', w = this.calm % 9; dolls.forEach((d, i) => {
      this.cheer[i] += dt; this.hush[i] -= dt; const [x, z] = yard(...Y.CAPS[i]), joy = this.cheer[i] < 1.4, mine = ev?.[0] === 't' && ev[2] < 0 && ev[1] === i, y = bounce(d, t, joy ? 0.16 : 0.012, joy ? 1.9 : 1); for (const l of [d.legL, d.legR]) l.rotation.x = -1.45; d.torso.position.y -= 0.05; if (joy) waveBoth(d, t); else { const u = mine ? S(this.t, 0, HAND * 0.7) * (1 - S(this.t, HAND, HAND + 0.22)) : 0, f = mine ? S(this.t, HAND, HAND + 0.12) * (1 - S(this.t, HAND + 0.3, HAND + 0.7)) : 0; for (const [a, k] of [[d.armL, 1], [d.armR, -1]]) a.rotation.set(-0.7 - 1.9 * u - 0.8 * f, 0, k * 0.2); d.torso.rotation.x = -0.16 * u + 0.3 * f; } d.head.rotation.x += 0.12;
      put(d, x, y + 0.03, z, turn(d, this.toward(x, z), dt)); const q = idle && !ev?.[5] && this.hush[i] <= 0 && w > i * 4.5 + 0.4 && w < i * 4.5 + 3.2 ? Y.SAY.call[(floor(this.calm / 9) * 2 + i) % 4] : null; this.talk[i](this.hush[i] > 0 ? this.words[i] : this.live ? null : q, d, 1.2, dt, sim.cam);
    });
  }
}
