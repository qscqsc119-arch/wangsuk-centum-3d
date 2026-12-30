// 배달 놀이: 휴대폰에 온 콜을 받아 가게에서 음식을 받고, 주문한 집 문 앞에 놓은 뒤 사진을 찍으면 돈을 번다. 이번 달에 가장 많이 번 사람을 서버가 가린다
// 순서: idle 콜 기다리기 → ring 콜 → get 가게로 → give 집으로 → shot 문 앞에 놓고 사진 → done. 가게 안은 world/counter.js, 길 안내는 nav.js, 사진은 shot.js, 경찰은 police.js, 화면은 Rider.jsx, 요금은 data/rider.js
// 달리는 것은 engine.js의 walk가 맡고, 여기서는 빠르기와 주문, 타고 내리기, 이웃의 오토바이를 맡는다. 주문한 집은 난수로 뽑고 기기에도 서버에도 남기지 않는다
import * as THREE from 'three';
import { get, set, toast } from '../store.js';
import { air, ready, sound, tone } from '../sound.js';
import { FONT, Geo, LOW, U, canvas } from '../world/kit.js';
import { part } from '../world/actor.js';
import { support } from '../world/physics.js';
import { scooter, SEAT, GRIP } from '../world/scooter.js';
import { entry } from '../world/core.js';
import { Counter, parcel } from '../world/counter.js';
import { bubble } from '../world/santa.js';
import { SHOPS, frontOf } from '../data/shops.js';
import { pickHome } from '../data/drop.js';
import { FAST, FINE, RIDE, WAIT, cash, month, pay, time, fee } from '../data/rider.js';
import * as D from '../data/site.js';
import Nav from './nav.js';
import Police from './police.js';
import Shot from './shot.js';

const { sin, cos, abs, hypot, min, max, exp, atan2, floor, random, PI } = Math, turn = (a) => atan2(sin(a), cos(a)), KEY = 'wangsuk-rider', V = new THREE.Vector3(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 저장을 막아 둔 브라우저 */ } };
const COLORS = ['#e9803a', '#4f9d6b', '#d8503f', '#5b7fb5'], GOLD = '#e2ad2c', PALS = LOW ? 8 : 16, RING = 15; // RING: 콜을 받을 수 있는 시간(초)
const TALK = { hi: '어서 오세요!', pack: '금방 챙겨 드릴게요', give: '음식 나왔어요. 받아 주세요!', bye: '조심히 다녀오세요!' };
const bikeOf = (col) => { const o = part((g) => g.at(0, 0, 0, -PI / 2, () => scooter(g, 'a', col, LOW ? 1 : 2))), h = new THREE.Group(); h.add(o); h.body = o; return h; };

export default class Rider {
  static glyphs = `${Object.values(TALK).join('')}km/h경찰`;
  constructor(sim) {
    const m = month(), s = read(); Object.assign(this, { sim, on: false, seat: false, hold: false, o: null, at: null, room: null, bag: null, phone: '', combo: 0, v: 0, k: 0, gas: false, halt: 0, fine: 0, pool: [], last: -1e9, hum: 0, tilt: 0, hot: [] }); sim.rider = this; sim.sp.shop = new (sim.sp.site.constructor)(2);
    this.mine = s.m === m ? s : { m, k: floor(random() * 4e9), won: 0, n: 0, due: [] }; // m 달, k 순위표에서 내 줄을 찾는 임의의 번호, won 번 돈, n 배달 횟수, due 아직 못 알린 배달
    this.root = new THREE.Group(); sim.scene.add(this.root); this.bike = this.own = bikeOf(COLORS[floor(random() * COLORS.length)]); this.gold = false; this.root.add(this.bike); this.bike.visible = false; this.build(); this.say3 = bubble(sim.scene); this.lens = new Shot(this); this.cop = new Police(this); this.dash = this.cockpit();
    const it = (r, text, act, o) => ({ p: [0, 0, 0], r, text, act, ...o }), at = (q, x, y, z) => { q.p[0] = x; q.p[1] = y; q.p[2] = z; return q; }; this.put3 = at;
    this.can = { in: it(4.8, () => `${this.o.shop.name}에 들어가기`, () => this.enter()), take: it(1.7, '음식 받기', () => this.got()), out: it(9, '나가서 오토바이 타기', () => this.leave()), ride: it(2.4, '오토바이 타기', () => this.mount()), door: it(5.2, () => `${this.o.home.dong}동 공동현관으로 들어가기`, () => this.arrive()), put: it(1.7, '문 앞에 음식 놓기', () => this.drop1(), { low: -3 }), shot: it(2.2, '배달 사진 찍기', () => this.shoot(), { low: -3 }) };
  }
  get code() { return this.riding ? (this.boss ? 2 : 1) : 0; } // 이웃에게 보내는 번호. 2는 이번 달 1등의 금빛 오토바이
  get boss() { return this.me?.[0] === 1 && this.me[1] > 0; }
  get riding() { return this.on && this.seat && this.k > 0.5; }
  get lift() { return this.riding ? 0.3 : 0; }
  get boost() { const k = this.sim.keys; return this.riding && !this.halt && (this.gas || k.has('ShiftLeft') || k.has('ShiftRight')); }
  get speed() { return this.boost ? FAST : RIDE; }
  steer(dt, x, y, fp) { // 타는 동안의 조이스틱. 1인칭에서는 좌우가 핸들이고 뒤는 브레이크와 천천히 뒤로 가기다 (engine.js의 walk가 부른다)
    const S = this.sim; if (this.halt > 0) return [0, 0]; if (!fp) return [x, y]; S.yaw = turn(S.yaw + x * dt * 1.75 * min(1, (this.v + 0.5) / 3)); return [0, y < 0 ? y * 0.26 : y];
  }
  get dest() { return this.on && /give|shot/.test(this.o.ph) ? this.o.home : null; } // 층 버튼판과 엘리베이터 안내가 가리킬 집
  get inside() { return !!this.room && this.inn; } // 가게 안에 있는지
  gate(h) { const c = D.unitInfo(h.dong, h.line).core; return (d) => entry(h.dong, c.id, 1, d); }

  // ── 시작과 끝 ──
  start(shop) { // 가게 앞에서 시작하면 그 가게의 콜이 먼저 온다
    const { sim: S } = this; if (this.on) return; sound.unlock(); if (S.pets.me) { S.pets.leave(); set({ pet: '' }); } Object.assign(this, { on: true, k: 0, combo: 0, phone: '' }); this.nav ||= new Nav(S); this.at = { x: S.p.x, z: S.p.z, face: S.face }; this.seat = true; this.hi(); S.setPov(S.pov.ride); this.rest(1.4, shop); toast('곧 콜이 와요. 휴대폰에서 수락해 주세요', 4200);
  }
  quit(why) { if (!this.on) return; this.out(); this.clear(); this.cop.clear(); if (this.seat) this.sim.setPov(this.sim.pov.out); Object.assign(this, { on: false, seat: false, k: 0, at: null, word: null, phone: '', o: null }); this.shutRoom(); set({ ride: null }); this.bike.visible = this.pin.visible = this.way.visible = false; toast(why || `오늘도 수고했어요! 이번 달 수입은 ${cash(this.mine.won)}이에요`, 4200); }
  out() { if (this.inside) { const F = this.room.F, [x, z] = F.at(F.d, 1.7); this.sim.place(x, 0, z, this.away(F)); this.inn = false; } } // 가게를 치우기 전에 밖으로 내보낸다
  away(F) { const [a, b] = F.at(0, 0), [c, d] = F.at(0, 1); return atan2(c - a, b - d); } // 가게에서 길을 보는 쪽
  rest(t, shop) { this.o = { ph: 'idle', t, shop }; } // 다음 콜까지 t초
  clear() { this.hold = false; if (this.bag) { this.bag.removeFromParent(); this.bag = null; } }
  pick() { return pickHome(); }

  // ── 콜 ──
  ring() {
    const L = SHOPS.filter((q) => q !== this.prev), shop = this.o.shop || L[floor(random() * L.length)], home = this.pick(), e = this.gate(home)(2.1), d = this.nav.gap(shop.door, [e.x, e.z]); this.prev = shop; this.o = { ph: 'ring', shop, home, d, left: RING, beep: 0 }; this.phone = ''; navigator.vibrate?.([180, 90, 180]);
  }
  accept() { const { o } = this; if (o?.ph !== 'ring') return; o.ph = 'get'; if (ready()) [660, 880, 1175].forEach((f, i) => tone(f, i * 0.07, 0.12, 0.09, 'triangle')); }
  decline(miss) { if (this.o?.ph !== 'ring') return; this.rest(3 + random() * 2); if (miss) this.say('콜을 놓쳤어요', '금방 다시 와요'); }

  // ── 타고 내리기 ──
  park(x = this.sim.p.x, z = this.sim.p.z, face = this.sim.face) { this.seat = false; this.k = 0; this.gas = false; this.at = { x, z, face }; if (!this.sim.inU) this.sim.setPov(this.sim.pov.out); }
  mount() { const { sim: S, at } = this; if (!at || this.seat) return; this.auto = null; S.goal = null; this.seat = true; this.k = 0; this.fw = undefined; this.tilt = 0; S.setPov(S.pov.ride); S.place(at.x, 0, at.z, at.face, S.pitch); if (ready()) { tone(90, 0, 0.12, 0.1, 'sawtooth', 60); tone(70, 0.12, 0.2, 0.12, 'sawtooth', 130); } }
  async hop(fn) { const S = this.sim; if (S.busy) return false; S.busy = true; S.goal = null; set({ fade: true }); await wait(210); try { if (this.on) fn(); } finally { S.busy = false; set({ fade: false }); } return this.on; }
  async enter() { // 가게 앞에 세우고 문으로 들어가 계산대까지 걷는다
    const { sim: S, room: R } = this; if (!R) return; const { F } = R, yaw = turn(this.away(F) + PI), go = () => { const P = (x, z) => R.spot(x, z); S.stroll([P(F.d, 0.8), P(F.d, -0.9), P(R.stand[0] + 0.3, -2.4), P(...R.stand)], P(R.m + 0.1, -5.4)); }; if (!this.seat) { if (hypot(S.p.x - F.at(F.d, 1.4)[0], S.p.z - F.at(F.d, 1.4)[1]) < 2.6) return go(); } if (await this.hop(() => { if (this.seat) { const [a, b] = F.at(F.d - 2.1, 3.7); this.park(a, b, turn(this.away(F) + PI / 2)); } const [x, z] = F.at(F.d, 1.5); S.place(x, 0, z, yaw); })) go();
  }
  leave() { const { sim: S, room: R, at } = this, F = R.F; this.auto = 'ride'; S.stroll([R.spot(F.d, -0.9), R.spot(F.d, 1.3), ...(at ? [[at.x + (F.at(F.d, 1.3)[0] - at.x) * 0.25, 0, at.z + (F.at(F.d, 1.3)[1] - at.z) * 0.25]] : [])]); }
  async arrive() { // 공동현관 앞에 세우고 로비로 들어간다
    const { sim: S } = this, g = this.gate(this.o.home), c = D.unitInfo(this.o.home.dong, this.o.home.line).core, e = g(1.5), go = () => { const a = g(0.5), b = g(-1.5), C = S.core, f = C.front(1), m = c.id === 1 ? [b.x + (f[0] - b.x) * 0.34, 0, b.z + (f[2] - b.z) * 0.34] : (() => { const [x, z] = D.toWorld(C.w, C.c.u + (C.c.flip ? -0.1 : 0.1), -8.35); return [x, 0, z]; })(); S.stroll([[a.x, 0, a.z], [b.x, 0, b.z], m, f], C.front(-1)); };
    if (await this.hop(() => { if (this.seat) { const a = g(3.4), s = e.yaw + PI / 2; this.park(a.x + sin(s) * 1.5, a.z - cos(s) * 1.5, s); } S.place(e.x, 0, e.z, e.yaw); })) go();
  }

  // ── 음식 받기, 놓기, 사진 ──
  got() { // 음식을 받았다. 지금부터 시간을 잰다. 엘리베이터를 타는 시간은 층마다 넉넉히 더한다
    const { o, room: R } = this; if (o.ph !== 'get') return; o.all = time(o.d) + 38 + o.home.floor * 0.4; Object.assign(o, { ph: 'give', t: o.all, hurt: false }); R.go('bye'); this.clear(); this.bag = parcel(o.shop); this.root.add(this.bag); this.hold = true; if (ready()) [784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.16, 0.08, 'triangle')); this.say(`${o.shop.what} 받았어요!`, `${o.home.dong}동 ${D.hoName(o.home.floor, o.home.line)}로 가져다주세요`);
  }
  get porch() { const { dest: h, sim: S } = this, c = S.core; return h && S.area === 'hall' && c.dong === h.dong && c.f === h.floor ? c.doors.find((d) => d.line === h.line) : null; } // 배달할 집 문 앞 홀에 서 있으면 그 문
  drop1() { const q = this.porch, { o, bag } = this; if (!q || o.ph !== 'give') return; const [x, y, z] = [0, 1, 2].map((i) => q.p[i] + (q.out[i] - q.p[i]) * 0.42); this.hold = false; bag.visible = true; bag.scale.setScalar(1); bag.position.set(x, y + 0.012, z); bag.rotation.set(0, atan2(q.out[0] - q.p[0], q.out[2] - q.p[2]), 0); Object.assign(o, { ph: 'shot', door: q }); if (ready()) { tone(160, 0, 0.09, 0.16, 'sine', 80); air(0, 0.08, 0.08, 1800, 700); } setTimeout(() => this.o === o && this.shoot(), 420); }
  shoot() { const { sim: S } = this; if (this.o?.ph === 'shot' && !S.busy && !S.fun) S.begin(this.lens); }
  gave(photo) { // 사진까지 찍었다
    const { o, mine } = this, q = pay({ d: o.d, left: o.t / o.all, combo: this.combo, hurt: o.hurt, fine: this.fine }); this.fine = 0; this.combo = o.hurt ? 0 : this.combo + 1; this.fresh(); mine.won += q.sum; mine.n++; (mine.due ||= []).push(q.sum); save(mine); if (ready()) { [988, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.07, 0.22, 0.08, 'triangle')); air(0.05, 0.12, 0.05, 5200, 7600, 1.4); }
    this.paid = { ...q, photo, to: o.home, hurt: o.hurt, what: o.shop.what }; this.phone = 'done'; this.left = this.sim.core.key; this.rest(9); this.post();
  }
  booked() { this.say(`과속 벌금 -${cash(FINE)}`, '다음 배달료에서 빼요'); } // 경찰에 잡혔다 (police.js가 부른다)
  back() { this.phone = ''; this.sim.go('bike'); } // 세워 둔 오토바이로 돌아간다
  lose(why) { this.combo = 0; this.clear(); this.rest(4); this.say('배달 실패', why); }
  say(t, sub = '') { this.word = { t, sub, id: (this.word?.id || 0) + 1 }; this.wt = 2.6; }
  warp(where) { // 빠른 이동을 쓰면 싣고 가던 것은 없던 일이 된다 (engine.js의 go가 부른다)
    if (!this.on) return; this.auto = null; this.inn = false; this.cop.clear(); if (where === 'bike') return; if (this.dest) this.lose('빠른 이동을 하면 배달이 취소돼요'); if (this.seat && !(D.SPOTS[where] || where === 'shops')) this.park();
  }
  fall(k) { if (!this.on) return; this.cop.clear(); if (k > 1) { if (this.dest) this.lose('사고가 나서 음식을 잃어버렸어요'); this.combo = 0; } else if (this.o.ph === 'give') this.o.hurt = true; } // crash.js가 부른다

  // ── 이번 달 순위 ──
  fresh() { const m = month(); if (this.mine.m !== m) { this.mine = { m, k: floor(random() * 4e9), won: 0, n: 0, due: [] }; this.me = null; save(this.mine); } }
  hi() { this.fresh(); this.sim.meet?.post(['p', 0, this.mine.k]); }
  post() { const t = performance.now(), { due, k } = this.mine; if (!due?.length || t - this.last < WAIT + 600 || !this.sim.meet?.post(['p', due[0], k])) return; this.last = t; due.shift(); save(this.mine); } // 서버는 한 사람의 배달을 9초에 하나씩만 받는다
  // 서버의 순위표 { m 달, t [[이름, 돈]…], p 지난달 1등 [이름, 돈], n 이번 달 배달한 사람 수 }, 내 자리 [등수, 서버가 센 내 돈, 바로 위와의 차이]. 남이 벌어서 온 순위표에는 내 자리가 없으니 열 명 안이면 여기서 다시 센다
  hear(b, me) { if (me) { const [r, won] = me, { mine } = this, owe = (mine.due || []).reduce((s, v) => s + v, 0); if (won) { mine.won = won + owe; save(mine); } this.me = won ? me : null; void r; } else if (this.me && b.m === this.mine.m) { const up = b.t.filter((q) => q[1] > this.me[1]); if (up.length < b.t.length) this.me = [up.length + 1, this.me[1], up.length ? up[up.length - 1][1] - this.me[1] : 0]; } set({ pay: { ...b, me: this.me || null, won: this.mine.won, cnt: this.mine.n } }); }

  // ── 보이는 것: 길 안내 화살표, 갈 곳의 표시 ──
  build() {
    const g = new Geo(), c = '#fff'; g.quad('a', [-0.72, 0, 0.3], [0, 0, -0.5], [0, 0, 0.12], [-0.72, 0, 0.92], [0, 1, 0], c); g.quad('a', [0, 0, -0.5], [0.72, 0, 0.3], [0.72, 0, 0.92], [0, 0, 0.12], [0, 1, 0], c); const mt = new THREE.MeshBasicMaterial({ color: '#ff7a2f', transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 });
    this.way = new THREE.InstancedMesh(g.geo('a'), mt, 16); this.way.frustumCulled = false; this.way.renderOrder = 5; const P = new THREE.Group(); this.pin = P; const lit = (o) => new THREE.MeshBasicMaterial({ color: '#ff7a2f', transparent: true, depthWrite: false, toneMapped: false, ...o });
    P.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 40).rotateX(-PI / 2), lit({ opacity: 0.85 })); P.ring.position.y = 0.12; P.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 7, 32, 1, true), lit({ opacity: 0.16, side: THREE.DoubleSide })); P.beam.position.y = 3.5; P.mark = part((q) => { q.add('a', new THREE.ConeGeometry(0.34, 0.8, 20), 0, 0.4, 0, '#ff7a2f', { rx: PI }); q.ball('a', 0, 0.86, 0, 0.42, 0.42, 0.42, '#ff7a2f'); q.ball('a', 0, 0.88, 0, 0.2, 0.2, 0.44, '#ffffff'); }); P.add(P.ring, P.beam, P.mark); this.root.add(this.way, P); P.visible = this.way.visible = false; this.m4 = new THREE.Matrix4();
  }
  target() { // 지금 갈 곳 [x, z]
    const { o, sim: S, at, seat } = this, p = S.p, far = (q) => hypot(q[0] - p.x, q[1] - p.z), bike = at && [at.x, at.z]; if (S.area !== 'site') return null; const to = o.ph === 'get' ? o.shop.door : o.ph === 'give' ? ((e) => [e.x, e.z])(this.gate(o.home)(2.1)) : null;
    if (this.inside) return null; if (!seat && bike && far(bike) > 2 && (!to || far(to) > 16)) return bike; return to;
  }
  cockpit() { // 1인칭에서 보이는 것: 장갑 낀 두 손과 소매, 거울, 속도계
    const o = new THREE.Group(), c = canvas(128, 64, () => {}), t = new THREE.CanvasTexture(c), n = LOW ? 12 : 20; t.colorSpace = THREE.SRGBColorSpace; const tube = (g, a, b, r0, r1, col) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), q = new THREE.CylinderGeometry(r1, r0, l, n, 1); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.add('a', q, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, col); };
    o.add(part((g) => g.at(0, 0, 0, -PI / 2, () => { for (const s of [-1, 1]) { g.ball('a', 0.31, 1.005, s * 0.29, 0.058, 0.046, 0.06, '#30373a', { d: 2 }); g.ball('a', 0.27, 0.992, s * 0.3, 0.05, 0.044, 0.05, '#30373a', { d: 2 }); tube(g, [0.25, 0.985, s * 0.305], [0.17, 0.965, s * 0.325], 0.042, 0.047, '#23292b'); tube(g, [0.18, 0.967, s * 0.322], [-0.36, 0.84, s * 0.44], 0.048, 0.07, '#3f5564'); g.box('a', 0.34, 1.02, s * 0.25 - 0.008, 0.36, 1.2, s * 0.25 + 0.008, '#2b2f31'); g.rbox('a', 0.312, 1.155, s * 0.3 - 0.078, 0.35, 1.265, s * 0.3 + 0.078, 0.02, '#23282b', 2); } g.rbox('a', 0.3, 1.02, -0.11, 0.38, 1.13, 0.11, 0.02, '#23282b', 2); })));
    this.glass = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.086), new THREE.MeshBasicMaterial({ color: '#a9bfcb', toneMapped: false })); m.position.set(-s * 0.3, 1.21, 0.3105); m.rotation.y = PI; o.add(m); return m; });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.095), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(0, 1.082, 0.292); m.rotation.set(-0.42, PI, 0, 'YXZ'); o.add(m); o.show = (v, hot) => { const k = `${v}${hot}`; if (k === o.k) return; o.k = k; const g = c.getContext('2d'); g.fillStyle = '#15191b'; g.fillRect(0, 0, 128, 64); g.fillStyle = hot ? '#ff8a6b' : '#f4f7f5'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 40px ${FONT}`; g.fillText(v, 50, 34); g.font = `600 15px ${FONT}`; g.fillText('km/h', 102, 42); t.needsUpdate = true; }; o.visible = false; this.root.add(o); return o;
  }
  gauge(B) { const o = this.dash; o.visible = true; o.position.copy(B.position); o.rotation.copy(B.rotation); o.show(this.kmh, this.kmh > 30); const { cop: C, glass: G } = this, f = C.on && (this.sim.t * 5) % 2 < 1; G.forEach((m, i) => m.material.color.set(!C.on ? (U.night.value > 0.5 ? '#2b3a4c' : '#a9bfcb') : f === !i ? '#ff4a3d' : '#3f74ff')); }
  get kmh() { return Math.round(this.v * 3.6); }
  guide(dt, to) {
    const { sim: S, pin: P, nav: N } = this, p = S.p, t = S.t, q = this.porch, R = this.inside && this.room, spot = to ? [to[0], 0, to[1]] : R ? (this.o.ph === 'get' ? R.spot(...R.stand) : R.spot(R.F.d, -0.5)) : q && this.o.ph === 'give' ? [q.p[0] + (q.out[0] - q.p[0]) * 0.6, q.p[1], q.p[2] + (q.out[2] - q.p[2]) * 0.6] : null, tiny = !to; P.visible = !!spot; if (!spot) { this.way.visible = false; return; }
    const near = hypot(spot[0] - p.x, spot[2] - p.z); P.position.set(...spot); P.ring.scale.setScalar((tiny ? 0.26 : 1) * (1 + 0.08 * sin(t * 4))); P.ring.position.y = tiny ? 0.03 : 0.12; P.mark.visible = !R && hypot(spot[0] - S.cam.position.x, spot[2] - S.cam.position.z) > (tiny ? 1.9 : 0); P.mark.scale.setScalar(tiny ? 0.42 : 1); P.mark.position.y = (tiny ? 1.75 : 2.3) + 0.12 * sin(t * 3); P.mark.rotation.y = t * 1.6; P.beam.visible = !tiny; P.beam.material.opacity = 0.16 * min(1, near / 8);
    const L = (to && N.line) || [], n = 13, e = (t * 3.2) % 2.6; let k = 0; for (let i = 0; i < n; i++) { const s = 1.8 + i * 2.6 + e, a = floor(s), A = L[a], B = L[min(L.length - 1, a + 3)], Z = L[max(0, a - 2)]; if (!A || !B || (B === A && B === Z)) break; const f = s - a, nx = L[min(L.length - 1, a + 1)], x = A[0] + (nx[0] - A[0]) * f, z = A[1] + (nx[1] - A[1]) * f, size = min(1, i ? 1 : e / 2.6) * min(1, (n - i) / 5); this.m4.makeRotationY(atan2(-(B[0] - Z[0]), -(B[1] - Z[1]))).scale(V.set(size, 1, size)).setPosition(x, 0.13, z); this.way.setMatrixAt(k++, this.m4); } this.way.count = k; this.way.visible = k > 0; this.way.instanceMatrix.needsUpdate = true;
  }

  // ── 가게 ──
  shutRoom() { this.room?.dispose(); this.room = null; this.inn = false; this.say3(null, this.sim.actor, 0, 9, this.sim.cam); }
  shop(dt) { // 받으러 갈 가게에 가까이 가면 안을 짓고, 떠나면 치운다
    const { o, sim: S } = this, p = S.p; let { room: R } = this; const near = (q) => hypot(q.door[0] - p.x, q.door[1] - p.z); this.inn = !!R && S.area === 'site' && R.contains(p);
    if (R && !this.inn && (o.ph === 'get' ? R.q !== o.shop : near(R.q) > 14)) { this.shutRoom(); R = null; } if (!R && o.ph === 'get' && this.nav.ready && S.area === 'site' && near(o.shop) < 26) R = this.room = new Counter(o.shop, { scene: S.scene, street: S.street, space: S.sp.shop, edge: S.sp.site }); if (!R) return;
    R.tick(dt, p, this.seat); if (this.inn && o.ph === 'get') { const [x, z] = R.local(p.x, p.z), d = hypot(x - R.stand[0], z - R.stand[1]); if (R.ph === 'wait') R.go('hi'); else if (R.ph === 'hi' && d < 1.5 && R.pt > 0.7) R.go('pack'); else if (R.ph === 'pack' && R.pt > 3) R.go('give'); } else if (R.ph === 'bye' && R.pt > 2.4) R.go('gone');
    const h = R.man.c.h + 0.12; this.say3((this.inn && TALK[R.ph]) || null, R.man, h, dt, S.cam);
  }

  // ── 장면마다 ──
  honk() { if (!ready() || this.sim.t - (this.beep || 0) < 0.5) return; this.beep = this.sim.t; for (const t of [0, 0.16]) for (const f of [660, 830]) tone(f, t, 0.12, 0.05, 'square'); }
  engine(dt) { if (!ready()) return; this.hum -= dt; if (this.hum > 0) return; const v = min(1, this.v / RIDE); this.hum = 0.085 - 0.035 * v; tone(62 + 46 * v, 0, 0.07, 0.03 + 0.035 * v, 'sawtooth', 48 + 40 * v); } // 통통거리는 엔진 소리
  flow(dt, s) { // 주문의 흐름
    const { o, sim: S } = this, calm = s.view === 'walk' && !S.busy && !s.fade && !s.panel && !s.recs && !s.notice && !s.fit && !s.paper && !S.crash.down; if (o.ph === 'idle') { if (calm && !this.inside && (o.t -= dt) <= 0 && this.nav.ready) this.ring(); } else if (o.ph === 'ring') { if (!calm) return; S.crash.safe = max(S.crash.safe, 0.4); // 콜 화면을 보는 동안에는 차에 치이지 않는다
      o.left -= dt; if ((o.beep -= dt) <= 0) { o.beep = 1.5; if (ready()) [[988, 0], [1319, 0.1], [988, 0.2], [1319, 0.3]].forEach(([f, t]) => tone(f, t, 0.09, 0.08, 'triangle')); } if (o.left <= 0) this.decline(true); } else if (o.ph === 'give' && s.view === 'walk') o.t = max(0, o.t - dt);
  }
  frame(dt) {
    const { sim: S, mine } = this, s = get(), p = S.p, play = s.screen === 'play'; if (play && mine.due?.length) this.post(); this.friends(); if (!this.on || !play) return; this.nav.survive();
    const gold = this.boss; if (gold !== this.gold) { this.gold = gold; this.root.remove(this.bike); this.bike = gold ? (this.crown ||= bikeOf(GOLD)) : this.own; this.root.add(this.bike); } const B = this.bike, walk = s.view === 'walk', site = S.area === 'site'; if ((this.wt = (this.wt || 0) - dt) <= 0) this.word = null;
    if (this.seat && walk && !site && !S.busy) this.park(this.was?.[0], this.was?.[1], this.was?.[2]); if (this.seat && site) this.was = [p.x, p.z, S.face]; this.flow(dt, s); this.shop(dt); const to = walk ? this.target() : null; this.nav.name = this.o.shop?.name; this.nav.tick(dt, p, to); if (walk) this.guide(dt, to); else this.pin.visible = this.way.visible = false; if ((this.dc = (this.dc || 0) + 1) % 3 === 0) this.nav.draw();
    if (this.bag && !this.dest && S.core.key !== this.left) this.clear(); if (this.auto && !S.goal && !S.busy) { if (!this.seat && !this.inside && this.at && hypot(p.x - this.at.x, p.z - this.at.z) < 2.4) this.mount(); this.auto = null; }
    this.carry(s); this.halt = max(0, this.halt - dt); const on = this.seat && site && walk; this.dash.visible = false; this.cop.tick(dt, this.v, on && !S.crash.down && !S.busy); if (!on) { this.k = 0; this.fw = undefined; this.v = 0; B.visible = !!this.at && !this.seat; if (B.visible) { B.position.set(this.at.x, max(0, support([S.sp.site], this.at.x, this.at.z, 0.3)), this.at.z); B.rotation.set(0, PI - this.at.face, 0.07, 'YXZ'); } this.show(s); return; }
    this.k = min(1, this.k + dt * 4); this.v += (hypot(S.v.x, S.v.y) - this.v) * (1 - exp(-10 * dt));
    if (S.crash.down) { B.visible = true; B.rotation.z += (1.45 - B.rotation.z) * (1 - exp(-7 * dt)); B.position.y += (0.12 - B.position.y) * (1 - exp(-7 * dt)); this.show(s); return; } this.engine(dt);
    if (!s.fp && !S.pts.size && this.v > 1.2) { const e = turn(S.face - S.yaw); if (abs(e) < 2.3) S.yaw = turn(S.yaw + e * (1 - exp(-1.5 * dt))); } // 달리는 쪽을 화면이 따라간다. 손으로 둘러보는 동안에는 가만히 둔다
    this.sit(dt, S.actor, B, p.x, S.vis, p.z, S.face, this.v, this); B.visible = true; if (S.fpk > 0.6) this.gauge(B); this.show(s);
  }
  carry(s) { // 걸을 때는 손에 들고, 탈 때는 배달통에 넣는다
    const { bag, sim: S } = this; if (!bag || !this.hold) return; const c = S.actor.c, p = S.p, fp = s.fp && s.view === 'walk' && !S.crash.down, yaw = fp ? S.yaw : S.face; bag.visible = !this.seat && s.view === 'walk' && !S.crash.down; if (!bag.visible) return; const k = c.pet ? 0.55 : min(1, c.h / 1.55), h = bag.userData.h * k; bag.scale.setScalar(k);
    if (fp) bag.position.set(p.x + sin(yaw) * 0.52 + cos(yaw) * 0.3, S.vis + c.eye - 0.62 + 0.012 * sin(S.ph), p.z - cos(yaw) * 0.52 + sin(yaw) * 0.3); else if (c.pet) bag.position.set(p.x, S.vis + c.h * 0.6, p.z); else { S.actor.hand(0, V); bag.position.set(V.x, V.y - h, V.z); } bag.rotation.set(0, PI - yaw, 0);
  }
  sit(dt, a, B, x, y, z, face, v, q) { // 사람을 안장에 앉힌다. q: 기울기를 기억하는 곳
    const w = turn(face - (q.fw ?? face)) / max(dt, 0.004); q.fw = face; q.tilt = (q.tilt || 0) + (max(-0.42, min(0.42, w * 0.13 * min(1, v / 4))) - (q.tilt || 0)) * (1 - exp(-7 * dt)); const ry = PI - face, bob = 0.012 * sin(this.sim.t * 26) * min(1, v / 3), r = a.root, small = a.c.pet ? 0.1 : 0; B.position.set(x, y + bob, z); B.rotation.set(0, ry, q.tilt, 'YXZ');
    const [sx, sy] = SEAT, f = sx + small, [g, h, l] = GRIP; r.position.set(x + sin(face) * f, y + sy + bob, z - cos(face) * f); r.rotation.set(0, ry, 0); a.sit(0.05, a.c.pet ? true : [g, h, l], 0.1); r.rotation.z += q.tilt; r.position.x -= cos(ry) * sin(q.tilt) * sy; r.position.z += sin(ry) * sin(q.tilt) * sy;
  }
  task() { // 지금 할 일 [짧은 말, 자세한 말]
    const { o, sim: S } = this, h = o.home, ho = h && D.hoName(h.floor, h.line), hall = S.area === 'hall' || S.area === 'car'; if (o.ph === 'get') return this.inside ? ['음식 받기', this.room.ph === 'give' ? '계산대에서 받아 주세요' : '직원이 챙기는 중이에요'] : ['음식 받으러 가기', o.shop.name]; if (o.ph === 'shot') return ['배달 사진 찍기', `${h.dong}동 ${ho}`];
    if (o.ph === 'give') return this.inside ? ['오토바이로 돌아가기', `${h.dong}동 ${ho}`] : !hall ? ['배달하러 가기', `${h.dong}동 ${ho}`] : S.core.f !== h.floor || S.area === 'car' ? [`엘리베이터로 ${h.floor}층까지`, `${h.dong}동 ${ho}`] : ['문 앞에 놓기', `${h.dong}동 ${ho}`]; return o.ph === 'ring' ? ['새 콜이 왔어요', '휴대폰에서 수락해 주세요'] : ['콜 기다리는 중', this.seat || S.area === 'site' ? '곧 새 콜이 와요' : '오토바이로 돌아가 볼까요?'];
  }
  show(s = get()) {
    const { o, nav: N, me: r, at, sim: S } = this, [t1, t2] = this.task(), nav = N.key && N.turn, far = !this.seat && at ? hypot(at.x - S.p.x, at.z - S.p.z) : 0;
    const c = { ph: o.ph, shop: o.shop, home: o.home, d: o.d || 0, t1, t2, tk: nav ? (N.dist < 9 ? 'here' : nav.k) : '', tm: nav ? Math.round(nav.m / 10) * 10 : 0, m: nav ? Math.round(N.dist / 5) * 5 : 0, bike: !!nav && !this.seat && N.to[0] === at?.x, walkback: !this.seat && !this.dest && o.ph !== 'ring' && !this.inside && (S.area !== 'site' || far > 14), left: o.ph === 'ring' ? Math.ceil(o.left) : 0, warm: o.ph === 'give' || o.ph === 'shot' ? Math.ceil((o.t / o.all) * 40) / 40 : -1, fee: o.d ? fee(o.d) : 0, hurt: !!o.hurt, combo: this.combo, won: this.mine.won, rank: r?.[0] || 0, up: r?.[2] || 0, word: this.word, seat: this.seat, kmh: this.seat ? Math.round(this.kmh / 3) * 3 : 0, cop: this.cop.on ? max(5, Math.round(this.cop.gap / 5) * 5) : 0, halt: this.halt > 0, phone: o.ph === 'ring' ? 'ring' : this.phone, paid: this.paid, idle: s.view !== 'walk' }, w = get().ride;
    if (!w || Object.keys(c).some((k) => c[k] !== w[k])) set({ ride: c });
  }

  // ── 이웃의 오토바이 ──
  friends() { const M = this.sim.meet; if (!M) return; let n = 0; for (const q of M.peers.values()) { const g = q.s[10], want = q.b && g > 0 && q.s[1] === 0 && !q.s[6] && n < PALS; if (want) n++; if (q.bike && (!want || q.bike.g !== g)) this.drop(q); if (want && !q.bike) { const i = this.pool.findIndex((b) => b.g === g); q.bike = i < 0 ? bikeOf(g > 1 ? GOLD : COLORS[q.n % COLORS.length]) : this.pool.splice(i, 1)[0]; q.bike.g = g; this.root.add(q.bike); q.fw = undefined; } if (q.bike) q.bike.visible = q.b.a.root.visible; } }
  drop(q) { q.bike.visible = false; this.pool.push(q.bike); q.bike = null; } // 나간 이웃의 오토바이는 두었다가 다음 이웃이 탄다
  take(n, a, dt) { if (!n.bike || !(n.s[10] > 0)) return false; const v = n.gait * a.c.walk; this.sit(dt, a, n.bike, ...n.p, PI - n.r, v, n); return true; } // 이웃의 몸을 안장에 앉힌다 (online.js가 부른다)

  items(area) {
    const { hot, can: C, put3, o, sim: S } = this; if (get().fade) return null; if (!this.on) return area === 'site' ? (this.list ||= SHOPS.map((q) => ({ q, p: [q.door[0], 0, q.door[1]], r: 2.6, text: `${q.name}에서 배달 시작하기`, act: () => this.start(q) }))) : null; hot.length = 0; const R = this.room, p = S.p;
    if (area === 'site') {
      if (this.inside) { if (o.ph === 'get' && R.ph === 'give') hot.push(put3(C.take, ...R.spot(...R.stand))); else if (o.ph !== 'get') hot.push(put3(C.out, p.x, p.y, p.z)); return hot; }
      if (o.ph === 'get' && R) hot.push(put3(C.in, o.shop.door[0], 0, o.shop.door[1])); if (o.ph === 'give') { const e = this.gate(o.home)(1.6); hot.push(put3(C.door, e.x, 0, e.z)); } if (!this.seat && this.at) hot.push(put3(C.ride, this.at.x, 0, this.at.z));
    } else if (area === 'hall') { const q = this.porch; if (q) hot.push(put3(o.ph === 'shot' ? C.shot : C.put, ...q.out)); } return hot;
  }
  marks() { if (!this.on || this.sim.away) return []; const t = this.target(); return t ? [t] : []; }
  go = {
    shops: () => { const { sim: S } = this; S.closeUnit(); S.area = 'site'; const q = SHOPS[1 + floor(random() * 4)]; S.place(q.door[0] - 1.6, 0, q.door[1] + 0.6, PI / 2 - 0.3); },
    bike: () => { const { sim: S, at } = this; S.closeUnit(); S.area = 'site'; const q = at || { x: SHOPS[1].door[0], z: SHOPS[1].door[1], face: 0 }; S.place(q.x, 0, q.z, q.face); this.seat = true; this.k = 0; this.fw = undefined; S.setPov(S.pov.ride); },
  };
}
