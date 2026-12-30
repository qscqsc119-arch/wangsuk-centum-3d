// 같이 걷기: 들어오면 바로 연결해서 지금 접속한 이웃의 캐릭터를 모두 보여 주고 인사와 채팅을 나눈다. 연결이 안 되면 아무 일 없이 혼자 걷는다
// 서버(server/worker.js)와 주고받는 것: 캐릭터, 자리, 하는 일, 인사말 번호, 부른 펫의 번호, 배달 오토바이를 탔는지, 직접 쓴 채팅(data/chat.js가 거른다), 게임 기록(records.js). 로비·엘리베이터·세대에 들어가면 빈 목록을 보내 남에게서 사라지고 채팅도 멈춘다
import * as THREE from 'three';
import { get, set, toast } from '../store.js';
import { ready, tone } from '../sound.js';
import { CAST, makeActor } from '../world/actor.js';
import { bubble } from '../world/santa.js';
import { canvas, tex, FONT, LOW } from '../world/kit.js';
import { blocked, push, support } from '../world/physics.js';
import { ACT, ACTS, AREAS, CALL, POSES, SAYS, GLYPHS, fits, nameOf } from '../data/meet.js';
import { hears, pace, tidy } from '../data/chat.js';
import * as P from '../data/playground.js';
import { STAMPS } from '../data/stamps.js';

const [PX, PZ] = P.at(0, 0); // 놀이터 가운데
const { PI, sin, cos, atan2, asin, hypot, abs, min, max } = Math, clamp = (v, a, b) => max(a, min(b, v)), r2 = (v) => Math.round(v * 100) / 100, turn = (a) => atan2(sin(a), cos(a));
const HOST = import.meta.env.VITE_ONLINE_URL, SEND = 0.2, KEEP = 20, LOST = 45, HOLD = 3.2; // 초: 보내는 간격, 가만히 있어도 다시 보내는 간격, 소식이 끊긴 이웃을 지우는 때, 인사말을 띄우는 시간
const TOL = [0, 0, 0.03, 0.03, 0.03, 0.06, 0, 0, 0, 0, 0], NEAR = 8, FAR = 45, BODIES = LOW ? 40 : 100; // 이만큼 달라지면 보낸다. 이름표는 가까운 여덟 명까지, 45m 안에서만. 휴대폰은 가까운 마흔 명까지 몸을 그리고 나머지는 지도에 점으로 보인다
const net = (p) => set({ net: { ...get().net, ...p } });

// 머리 위 이름표. 멀어도 글자가 화면에서 12px보다 작아지지 않는다
const TW = 768, TH = 76;
function tag(root) {
  const c = canvas(TW, TH, () => {}), map = tex(c, 1, 1, false), o = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false })); let was = ''; o.center.set(0.5, 0); o.renderOrder = 8; o.visible = false; root.add(o);
  o.write = (name, act) => {
    if (was === name + act) return; was = name + act; const g = c.getContext('2d'), A = `700 40px ${FONT}`, B = `600 34px ${FONT}`; g.clearRect(0, 0, TW, TH); g.font = A; const a = g.measureText(name).width; g.font = B; const b = act ? g.measureText(act).width + 18 : 0, w = a + b + 52, x = (TW - w) / 2; o.w = w / TH;
    g.fillStyle = 'rgba(28,58,49,.84)'; g.beginPath(); g.roundRect ? g.roundRect(x, 2, w, TH - 4, 36) : g.rect(x, 2, w, TH - 4); g.fill(); g.textBaseline = 'middle'; g.font = A; g.fillStyle = '#fff'; g.fillText(name, x + 26, TH / 2 + 2); g.font = B; g.fillStyle = '#bfe3d4'; if (act) g.fillText(act, x + 26 + a + 18, TH / 2 + 2); map.needsUpdate = true;
  };
  return o;
}

export default class Online {
  static glyphs = HOST ? GLYPHS : '';
  constructor(sim) {
    Object.assign(this, { sim, peers: new Map(), pool: {}, ws: null, name: undefined, sent: null, last: 0, next: 0, tries: 0, e: 0, mute: 0, hush: 0, list: [], w: 0, word: '', said: 0, pace: {}, shut: new Set(), key: 0, peek: 0, ding: 0 }); if (!HOST) return;
    sim.meet = this; this.put(this.make(0)); this.mine = bubble(sim.scene); this.at = new THREE.Vector3(); this.eu = new THREE.Euler(0, 0, 0, 'YXZ'); // 한 명은 미리 만들어 둔다. 재질을 처음 쓸 때 화면이 멈칫하지 않는다
    document.addEventListener('visibilitychange', () => { clearTimeout(this.nap); if (document.hidden) { this.tell([]); this.nap = setTimeout(() => this.close(), 30000); } else { this.sent = null; this.again(); } }); // 화면을 끄거나 다른 앱으로 가면 바로 사라지고, 30초 뒤에는 연결도 끊는다
    addEventListener('pagehide', () => this.close()); addEventListener('online', () => this.again());
    addEventListener('keydown', (e) => { // H 인사, Enter 채팅
      const s = get(); if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || s.screen !== 'play' || s.notice || s.recs || s.pets || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.code === 'KeyH') this.say(1);
      if (e.key === 'Enter' && (s.view === 'walk' || s.fun?.yut) && s.net.st === 'on' && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); set({ talk: true, help: false }); document.querySelector('.meet input')?.focus(); }
    });
  }

  // ── 연결 ──
  again() { this.next = 0; this.tries = 0; }
  open() {
    let ws; this.next = Infinity; if (!this.tries) net({ st: 'wait' }); try { ws = new WebSocket(`${HOST}?n=${this.name ?? ''}`); } catch { return this.lost(); } this.ws = ws; this.sent = null;
    ws.onmessage = (e) => { if (this.ws === ws) this.hear(JSON.parse(e.data)); }; ws.onclose = (e) => { if (this.ws !== ws) return; this.close(); this.lost(e.code); };
  }
  lost(code) { const wait = code === 4001 ? 60 : [2, 5, 12, 30][this.tries++] ?? 60; this.next = performance.now() / 1000 + wait * (0.8 + Math.random() * 0.4); net({ st: code === 4001 ? 'full' : this.tries > 1 ? 'alone' : 'wait', n: 0 }); } // 간격을 늘려 가며 이어질 때까지 계속 다시 한다
  close() { const w = this.ws; this.ws = null; this.sent = null; w?.close(); this.sim.yut?.cut(); for (const q of this.peers.values()) q.gone = true; }
  post(m) { const ok = get().net.st === 'on' && this.ws?.readyState === 1; if (ok) this.ws.send(JSON.stringify(m)); return ok; } // 자리가 아닌 것
  tell(m) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(m)); this.sent = m; this.last = performance.now() / 1000; if (get().net.hid !== !m.length) net({ hid: !m.length }); } }
  hear([k, id, n, ...s]) {
    if (k === 0) { this.id = id; this.name = n; this.tries = 0; net({ st: 'on', name: nameOf(n), chat: !!s[1] }); this.sim.rider.hi(); for (const q of s[0]) this.meet(q[0], q[1], q.slice(2)); }
    else if (k === 1) for (const [i, m, ...a] of id) { if (a.length) { if (i !== this.id) this.meet(i, m, a); } else { const q = this.peers.get(i); if (q) q.gone = true; } } // 움직임은 모아서 온다. 내 것도 섞여 있다
    else if (k === 3) net({ n: id });
    else if (k === 4 && !this.shut.has(n)) { const q = this.peers.get(id), t = performance.now(); if (q) this.speak(q, s[0]); this.log(n, s[0], q); if (ready() && t - this.ding > 1200) { this.ding = t; tone(1319, 0, 0.09, 0.04, 'triangle'); } }
    else if (k === 7) this.sim.yut.hear(id);
    else if (k === 8) this.sim.rec.hear(id, n);
    else if (k === 9) this.sim.rider.hear(id, n);
    else if (k > 4) this.sim.snowball.hear(k, id, [n, ...s]);
  }
  // 이웃 한 사람의 새 소식
  meet(id, n, s) {
    const now = performance.now() / 1000; let q = this.peers.get(id); if (q && q.s[0] !== s[0]) this.free(q); // 캐릭터를 바꿨다
    if (!q) { if (!this.peers.size && now > this.hush && this.sim.area === 'site') { this.hush = now + 90; toast('지금 접속한 이웃이 있어요. 지도에서 주황색 점을 찾아보세요', 4500); }
      const p = [s[2], s[3], s[4]], name = nameOf(n); q = { id, n, name, s: [], p, r: s[5], ph: Math.random() * 6, gait: 0, up: 0, v: 0, at: 0, hi: 0, said: 0, lift: 0, th: 0, f: 0 }; q.item = { p, r: 2.8, low: 3, text: `${name}에게 인사하기`, aim: () => p, act: () => this.say(1) }; this.peers.set(id, q); }
    const far = q.s[1] !== s[1] || hypot(s[2] - q.p[0], s[3] - q.p[1], s[4] - q.p[2]) > 6; q.from = far ? [s[2], s[3], s[4], s[5]] : [...q.p, q.r]; q.len = clamp((now - q.at) * 1.15, 0.24, 0.35); q.k = far ? 1 : 0; q.at = now; q.gone = false; // 걸어서 못 갈 거리면 바로 옮긴다
    if (s[7] && s[7] !== q.s[7] && !(now < q.shush) && !this.shut.has(n)) { q.shush = now + 2.5; q.hi = q.said = HOLD; q.word = SAYS[s[7]]; if (hears(this.sent, s)) this.log(n, q.word, q); if (s[7] === CALL) this.sim.photo.called(q); // 연달아 보내는 장난은 받아 주지 않는다
      if (AREAS[s[1]] === this.sim.area && hypot(s[2] - this.sim.p.x, s[4] - this.sim.p.z) < 12 && ready()) { tone(1047, 0, 0.12, 0.05, 'triangle'); tone(1397, 0.1, 0.18, 0.045, 'triangle'); } } q.s = s;
  }

  // ── 내 모습 ──
  doing() { const { sim } = this, f = sim.fun, v = get().view; return (sim.play ? ACT[sim.play.k] : sim.round ? ACT.golf : f ? !f.stand && ACT[f.act] : v === 'drone' ? ACT.drone : v === 'win' && ACT.scope) || 0; }
  me() {
    const { sim, at, eu } = this, a = AREAS.indexOf(sim.area), o = sim.actor.root; o.updateWorldMatrix(true, false); at.setFromMatrixPosition(o.matrixWorld); if (sim.pets.on || sim.rider.riding) at.set(sim.p.x, sim.vis, sim.p.z); if (!fits(a, at.x, at.y, at.z)) return [];
    return [CAST.indexOf(CAST.find((c) => c.id === sim.actor.c.id)), a, r2(at.x), r2(at.y), r2(at.z), r2(eu.setFromRotationMatrix(o.matrixWorld).y), this.doing(), this.e, +(get().stamps.length === STAMPS.length || !!sim.ox?.won || sim.rec.king), sim.pets.code, sim.rider.code];
  }
  say(e) { const { net: N, fp, view } = get(); if (N?.st !== 'on' || N.hid || this.mute > 0) return false; this.e = e; this.mute = this.said = HOLD; this.word = SAYS[e]; this.last = 0; net({ say: e }); this.log(this.name, this.word, this); if (fp && view === 'walk') toast(`“${SAYS[e]}” 하고 손을 흔들었어요`); if (ready()) { tone(784, 0, 0.1, 0.06, 'triangle'); tone(1175, 0.09, 0.16, 0.05, 'triangle'); } return true; }

  // ── 채팅: 들릴 만큼 가까운 이웃에게만 간다. 주고받은 말은 이 화면에만 서른 줄까지 두고, 새로고침하면 사라진다 ──
  chat(raw) { // 보낼 수 없으면 까닭을 돌려준다
    const { net: N } = get(), { text, why } = tidy(raw); if (why !== undefined) return why; if (N.st !== 'on' || !N.chat || N.hid || this.ws?.readyState !== 1) return '지금은 보낼 수 없어요';
    if (!pace(this.pace, performance.now())) return '조금만 천천히 보내 주세요'; this.ws.send(JSON.stringify([text])); this.speak(this, text); this.log(this.name, text, this); return '';
  }
  speak(q, text) { const k = (q.nth = (q.nth || 0) + 1), on = () => { if (q.nth !== k) return; q.word = text; q.said = 3.5 + text.length * 0.12; }; Promise.race([document.fonts.load(`700 46px ${FONT}`, text), new Promise((r) => setTimeout(r, 900))]).then(on, on); } // 처음 쓰는 글자는 글꼴 조각을 받은 뒤에 말풍선을 그린다. 그 사이 새 글이 오면 앞 글은 버린다
  log(n, text, who) { // 창이 닫혀 있으면 안 읽은 글로 세고, 말한 이웃이 화면에 안 보일 때는 글도 잠깐 띄운다
    const { net: N, talk } = get(), me = who === this, q = { k: ++this.key, n, name: nameOf(n), text, me }, away = !me && !talk, show = away && !this.seen(who); if (show) this.peek = performance.now() / 1000 + 7; net({ log: [...N.log.slice(-29), q], ...(away && { fresh: N.fresh + 1 }), ...(show && { last: q }) });
  }
  seen(q) { const c = this.sim.cam; if (!q?.b || this.at.set(q.p[0], q.p[1] + 1.8, q.p[2]).distanceTo(c.position) > 15) return false; const e = this.at.project(c); return e.z < 1 && abs(e.x) < 0.85 && abs(e.y) < 0.85; }
  shun(n) { this.shut.add(n); for (const q of this.peers.values()) if (q.n === n) q.said = 0; net({ log: get().net.log.filter((q) => q.me || q.n !== n), shut: this.shut.size }); toast(`${nameOf(n)}의 말을 숨겼어요`); }
  unshun() { this.shut.clear(); net({ shut: 0 }); }

  // ── 이웃 곁으로 바로 가기: 같은 구역의 가까운 이웃부터, 바로 옆에 있는 사람은 빼고 ──
  near() { const { p, area } = this.sim, d = (q) => (AREAS[q.s[1]] === area ? 0 : 1000) + hypot(q.p[0] - p.x, q.p[1] - p.y, q.p[2] - p.z); return [...this.peers.values()].filter((q) => !q.gone && d(q) > 4).sort((a, b) => d(a) - d(b))[0]; }
  visit() { set({ talk: false }); if (this.near()) this.sim.go('meet'); else toast([...this.peers.values()].some((q) => !q.gone) ? '이웃이 바로 옆에 있어요' : '지금은 이웃이 모두 건물 안에 있어요'); }
  go = { meet: () => {
    const { sim } = this, q = this.near(); if (!q) throw new Error('이웃이 방금 자리를 떠났어요'); const ar = AREAS[q.s[1]], [x, y, z] = q.p, c = sim.actor.c; if (ar === 'sky') sim.mods.find((m) => m.go?.sky).go.sky(); else { sim.closeUnit(); sim.area = ar; }
    const sp = sim.spaces(); let at = { x, y, z }; // 마주 보는 자리부터 둘레를 돌며, 벽 너머가 아니고 아무것도 없는 곳에 선다
    look: for (const R of [2.2, 1.5]) for (const o of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, PI]) {
      const p = { x: x + sin(q.r + o) * R, z: z + cos(q.r + o) * R }; p.y = support(sp, p.x, p.z, y + 0.3); sim.p.set(p.x, p.y, p.z); if (abs(p.y - y) < 2.3 && sim.areaOf() === ar && !push(sp, { ...p }, c.r + 0.05, c.h) && ![0.2, 0.4, 0.6, 0.8, 1].some((k) => blocked(sp, x + (p.x - x) * k, y + 1.7, z + (p.z - z) * k, 0.02))) { at = p; break look; }
    }
    const w = atan2(x - at.x, at.z - z); sim.place(at.x, at.y, at.z, w + 0.4); sim.face = w; // 몸은 이웃을 보고, 화면은 조금 비껴서 내 등에 가리지 않게
  } };

  // ── 이웃의 몸. 나간 사람의 몸은 두었다가 다음 사람이 쓴다 ──
  make(c) { const a = makeActor(CAST[c].id); a.root.traverse((o) => { o.castShadow = false; }); a.out(true); a.root.visible = false; this.sim.scene.add(a.root); return { a, c, tag: tag(this.sim.scene), talk: bubble(this.sim.scene) }; }
  put(b) { (this.pool[b.c] ||= []).push(b); }
  free(q) { if (q.bike) this.sim.rider.drop(q); if (q.pet) { this.sim.pets.drop(q.pet); q.pet = null; } const b = q.b; if (!b) return; q.b = null; b.a.root.visible = b.tag.visible = false; b.talk(null, b.a, 0, 9, this.sim.cam); this.put(b); }

  frame(dt) {
    const s = get(), { net: N } = s, { sim } = this; if (!N) return; const now = performance.now() / 1000, live = s.screen === 'play';
    if (!live && this.ws) this.close(); if (live && !this.ws && now > this.next && !document.hidden) this.open();
    if (this.mute > 0 && (this.mute -= dt) <= 0) { this.e = 0; net({ say: 0 }); }
    if (N.st === 'on' && now - this.last > SEND && !sim.busy && !document.hidden) { const m = this.me(), w = this.sent; if (!w || m.length !== w.length || now - this.last > KEEP || m.some((v, i) => abs(v - w[i]) > TOL[i])) this.tell(m); }
    if (s.talk) { let ear = 0; for (const q of this.peers.values()) ear += !q.gone && hears(this.sent, q.s); if (ear !== N.ear || N.fresh) net({ ear, fresh: 0, last: null }); } else if (N.last && now > this.peek) net({ last: null });
    const a = sim.actor, on = N.st === 'on' && !N.hid; this.said -= dt; this.w += ((on && this.mute > 0.5 ? 1 : 0) - this.w) * (1 - Math.exp(-9 * dt)); if (this.w > 0.01) a.wave(this.w, sim.t); this.mine(on && this.said > 0 && a.root.visible ? this.word : null, a, a.c.h + (a.crown.visible ? 0.42 : 0.26), dt, sim.cam);
    this.list.length = 0; if (!this.peers.size) return; const doing = this.doing(), px = (2 * Math.tan((sim.cam.fov * PI) / 360)) / sim.h, near = []; let made = false;
    // 몸은 가까운 사람부터 BODIES명까지. 이미 보이던 사람은 6m 봐 줘서, 비슷한 거리의 두 사람이 번갈아 깜빡이지 않는다
    const eye = sim.cam.position, all = [...this.peers.values()]; if (all.length > BODIES) { for (const q of all) q.far = hypot(q.p[0] - eye.x, q.p[2] - eye.z) + (AREAS[q.s[1]] === sim.area ? 0 : 1000) - (q.b ? 6 : 0); all.sort((m, n) => m.far - n.far); }
    for (const [i, q] of all.entries()) {
      q.said -= dt; if (now - q.at > LOST) q.gone = true; const [c, ai, x, y, z, r, k, , crown] = q.s, p = q.p, ox = p[0], oy = p[1], oz = p[2], u = (q.k = min(1, q.k + dt / q.len)), f = q.from, C = CAST[c], ar = AREAS[ai];
      p[0] = f[0] + (x - f[0]) * u; p[1] = f[1] + (y - f[1]) * u; p[2] = f[2] + (z - f[2]) * u; q.r = f[3] + turn(r - f[3]) * u; const real = hypot(p[0] - ox, p[2] - oz) / dt; q.up += ((p[1] - oy) / dt - q.up) * min(1, dt * 14); q.gait += (min(1.5, real / C.walk) - q.gait) * (1 - Math.exp(-11 * dt)); q.ph += (real * dt * 3.4) / Math.sqrt(C.h);
      const here = i < BODIES && (ar === sim.area || (ar === 'site' && sim.showOut && s.view !== 'top')), clash = k && k === doing && hypot(p[0] - sim.p.x, p[2] - sim.p.z) < (k === ACT.swing ? 2 : k < ACT.hi ? 0.8 : 0.3); // 내가 쓰는 기구에 이웃이 겹치면 잠깐 감춘다
      q.v = clamp(q.v + (here && live && !q.gone && !clash ? dt * 4 : -dt * 6), 0, 1); if (!q.v) { this.free(q); if (q.gone) this.peers.delete(q.id); continue; }
      if (!q.b) { if (made) { q.v = 0.001; continue; } made = true; q.b = this.pool[c]?.pop() || this.make(c); q.ar = null; } // 여럿이 한꺼번에 와도 한 장면에 한 명씩 만든다
      const { a: body, tag: name, talk } = q.b, o = body.root; if (q.ar !== ar) { q.ar = ar; body.out(ar === 'site'); } this.pose(q, body, k, dt); if (q.hi > 0) { q.hi -= dt; body.wave(clamp((HOLD - q.hi) * 5, 0, 1) * clamp((q.hi - 0.4) * 5, 0, 1), sim.t); } body.crown.visible = !!crown;
      const d = hypot(o.position.x - sim.cam.position.x, o.position.y + C.h * 0.6 - sim.cam.position.y, o.position.z - sim.cam.position.z), b = 1 - q.v; o.scale.setScalar(max(0.01, 1 - b * b * (2.6 * b - 1.6))); o.visible = d > 0.6; name.visible = false; q.d = d; if (ar === sim.area) this.list.push(q.item);
      const top = C.h + (crown ? 0.26 : 0.1), h = max(0.13, 24 * px * d); if (d < FAR && s.view !== 'top') near.push(q); q.h = h; name.position.set(o.position.x, p[1] + top + (q.pet?.m ? q.pet.lift : q.bike ? 0.3 : 0), o.position.z); talk(q.said > 0 ? q.word : null, body, top + h + 0.05 + q.lift, dt, sim.cam, ar === sim.area);
    }
    // 이름표는 가까운 사람 것부터 놓고, 화면에서 말풍선이나 앞사람 이름표와 겹치는 것은 감춘다
    const rect = (o, who, h = o.scale.y, w = o.scale.x / h) => { const H = h / px / o.position.distanceTo(sim.cam.position) / 2, e = this.at.copy(o.position).project(sim.cam), Y = sim.h / 2; return { who, z: e.z, x: e.x * Y * sim.cam.aspect, y: e.y * Y + H, w: w * H + 3, h: H + 2 }; };
    near.sort((m, n) => m.d - n.d); const says = [this.mine.o, ...(sim.snow.santa?.root.children || []), ...sim.seol.root.children].filter((o) => o.isSprite).map((o) => [o]).concat(near.map((q) => [q.b.talk.o, q])), box = []; for (const [o, q] of says) { // 말풍선끼리 겹치면 뒤쪽 것을 위로 올려 쌓는다. 마주 서서 이야기하면 늘 겹치는 자리다
      if (!o.visible) { if (q) q.lift = 0; continue; } const m = rect(o, q); if (q) { const u = px * o.position.distanceTo(sim.cam.position), y0 = m.y - q.lift / u; let y = y0; for (const n of box) if (n.z < 1 && abs(n.x - m.x) < n.w + m.w && abs(n.y - y) < n.h + m.h) y = n.y + n.h + m.h; q.lift += ((y - y0) * u - q.lift) * min(1, dt * 12); } box.push(m);
    } near.forEach((q, i) => {
      const t = q.b.tag; if (i < NEAR) t.write(q.name, this.sim.yut.at(q.id) || ACTS[q.s[6]]); const m = rect(t, q, q.h, t.w);
      const show = i < NEAR && sim.fun !== sim.photo && q.v > 0.6 && q.d > 0.6 && m.z < 1 && !box.some((n) => n.z < 1 && n.who !== q && abs(n.x - m.x) < n.w + m.w && abs(n.y - m.y) < n.h + m.h); if (show) box.push(m);
      q.f = clamp(q.f + (show ? dt : -dt) * 6, 0, 1); t.material.opacity = q.f; t.scale.set((q.h * TW) / TH, q.h, 1); t.visible = q.f > 0;
    });
  }
  // 자세를 먼저 잡고 자리는 받은 그대로 놓는다(앉거나 네발로 설 때 몸이 옮겨지는 것까지 상대 화면에서 셈해 보냈다)
  pose(q, a, k, dt) {
    const o = a.root, t = this.sim.t + q.ph, l = o.position.set(0, 0, 0); o.rotation.set(0, q.r, 0);
    if (k === ACT.run) a.move((q.ph += dt * 10), 0.8, false, t); else if (k === ACT.lift) a.act('lift', 0.5 - 0.5 * cos(t * 2.4), 1, t); else if (k === ACT.gx) a.act('jack', 0.5 - 0.5 * cos(t * 5), 1, t); else if (k === ACT.aero) a.act('step', abs(sin(t * 2.6)), sin(t * 2.6) > 0 ? 1 : -1, t);
    else if (k >= ACT.hi) a.photo(POSES[k - ACT.hi][0], t, this.sim.photo.hop(q.ph)); else if (k === ACT.sit) a.sit(this.sim.yut.at(q.id) ? 1 : 0.12 + 0.05 * sin(t * 0.9)); else if (k > ACT.sit && hypot(q.p[0] - PX, q.p[2] - PZ) < 9) return this.ride(q, a, k, dt); else if (this.sim.pets.take(q, a, dt) || this.sim.rider.take(q, a, dt)) return; else a.move(q.ph, min(1, q.gait), abs(q.up) > 1.3, t);
    l.set(...q.p);
  }
  // 놀이터: 이웃이 탄 그네와 시소도 함께 움직인다
  ride(q, a, k, dt) {
    const R = (this.rides ||= this.sim.mods.find((m) => m.sway)), o = a.root, l = o.position, [x, y, z] = q.p;
    if (k === ACT.swing) {
      const i = +(x > PX), W = P.SWING, [sx, sz] = P.at(W.x[i], W.z), th = clamp(atan2(z - sz, W.top - y), -1.3, 1.3), w = clamp((th - q.th) / dt, -3, 3); q.th = th; q.w = (q.w || 0) + (w - (q.w || 0)) * min(1, dt * 8); o.rotation.y = 0; a.sit(clamp(0.3 + q.w * 0.35, -0.3, 0.95), [W.rope, null, 0], clamp(-0.16 * q.w, -0.34, a.c.pet ? 0.1 : 0.34));
      const s = th - atan2(l.z, W.L - l.y), len = hypot(W.L - l.y, l.z); o.rotation.x -= s; l.set(sx, W.top - len * cos(th), sz + len * sin(th)); if (R.on !== i) { Object.assign(R.sway[i], { a: s, w: 0 }); R.parts.swings[i].rotation.x = -s; }
    } else if (k === ACT.saw) {
      const S = P.SAW, sz = PZ + S.z, w = z > sz ? 1 : -1; o.rotation.y = w > 0 ? PI : 0; a.sit(0, true, 0.1); const tilt = asin(clamp((y - l.y - S.y) / (S.seat - (S.near[a.c.id] || 0)), -sin(S.tilt), sin(S.tilt))); if (R.on !== 'saw') R.parts.plank.rotation.x = -w * tilt; l.set(x, y, z);
    } else { const S = x - PX < P.SLIDES.long.x + 0.1 ? P.SLIDES.long : P.SLIDES.short, [dx, dz] = S.d, s = P.chute(S, clamp((x - PX - S.x) * dx + (z - PZ - S.z) * dz, 0, S.run + S.out))[1]; o.rotation.y = PI - atan2(dx, -dz); a.sit(0.95, false, a.c.pet ? -s * 0.6 : -s * 0.8 - 0.14); o.rotation.x += s; l.set(x, y, z); }
  }
  items(area) { return this.list.length && !(this.mute > 0) && AREAS.includes(area) ? this.list : null; }
  dots(area) { const o = []; for (const q of this.peers.values()) if (!q.gone && AREAS[q.s[1]] === area && (area !== 'park' || abs(q.p[1] - this.sim.p.y) < 2)) o.push([q.p[0], q.p[2]]); return o; }
}
