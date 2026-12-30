// 3D 엔진: 화면 그리기, 조작, 충돌, 카메라, 구역 전환
import * as THREE from 'three';
import * as D from './data/site.js';
import { B1, B2 } from './data/site.js';
import { INNER } from './data/parking.js';
import * as CLUB from './data/club.js';
import { fresh, flow, press, gap, STEP, LIVES, cue, part, spot, pulse, sway } from './beat.js';
import { Round } from './round.js';
import { get, keepOpt, set, toast } from './store.js';
import { sound } from './sound.js';
import { count } from './tally.js';
import { vote } from './picks.js';
import { PLAIN } from './data/options.js';
import { chip } from './data/tally.js';
import { U, LOW, materials, label, FONT } from './world/kit.js';
import { Space, support, push, headroom, blocked } from './world/physics.js';
import { Sky, TIMES, SNOWY } from './world/sky.js';
import { buildTowers } from './world/towers.js';
import { buildSite } from './world/site.js';
import { buildAround } from './world/around.js';
import { buildSnow } from './world/snow.js';
import { buildSeol } from './world/seol.js';
import { buildStation, WORDS } from './world/station.js';
import { buildRoad } from './world/road.js';
import { buildStreet } from './world/street.js';
import { GLYPHS as SHOP_WORDS } from './data/shops.js';
import { VIEW } from './data/station.js';
import { SCHOOLS } from './data/school.js';
import { PLAZA } from './data/tree.js';
import { YARD } from './data/seol.js';
import { vacant } from './data/mine.js';
import { buildParking } from './world/parking.js';
import { buildClub } from './world/club.js';
import { buildShells, CoreView, entry, floorsOf, heading } from './world/core.js';
import { UnitView } from './world/unit.js'; import { LoungeView } from './world/lounge.js'; import { RoomLook } from './world/room.js';
import { sitePlan, wayPlan, parkPlan, corePlan, unitPlan, clubPlan, loungePlan, text } from './world/plan.js';
import { makeActor, CAST, actorLight } from './world/actor.js';
import { makePet } from './world/pets.js';
import { PETS } from './data/pets.js';
import { MODS } from './play/index.js';
import { lightMap, useLight, flatLight } from './world/light.js';

const rad = Math.PI / 180, wait = (ms) => new Promise((r) => setTimeout(r, ms)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const inEllipse = (x, z, c, a, b) => ((x - c[0]) / a) ** 2 + ((z - c[1]) / b) ** 2 < 1;
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const R = D.RAMP, along = (x, z) => [(x - R.x) * Math.cos(R.r) + (z - R.z) * Math.sin(R.r), -(x - R.x) * Math.sin(R.r) + (z - R.z) * Math.cos(R.r)];
const K = D.SUNKEN, inSunken = (x, z) => { const dx = x - K.c[0], dz = z - K.c[1], c = Math.cos(K.r), s = Math.sin(K.r); return Math.abs(dx * c + dz * s) < K.w / 2 + 0.4 && Math.abs(-dx * s + dz * c) < K.d / 2 + 0.4; };
const EYES = Object.fromEntries([...SCHOOLS.map((q) => [q.id, { name: q.name, view: q.view, text: `${q.name} · ${q.open}, 지상 ${q.max}층 이하, ${q.classes}학급` }]), ['station', { name: '왕숙역(예정)', view: VIEW, text: '왕숙역(예정) · GTX-B와 9호선 연장은 2031년 개통이 목표예요' }]]);
const MIDB = (B1 + B2) / 2, GLYPHS = '자족업화등합수변능천춘준없년월개~초중학교유치원용지예정최고이하높미확도건물예시근단독택남서참실제다를있음㎡왕숙한신더휴센텀0123456789동호층지하주차장클럽더휴민공시설경비실근린생활키즈테이션어린이집그로잉육아방관리무소니로당게트우커카페재용품보외부계단엘베터연결차전입구라운내배치미개타문·()출일반장애인기무인택배상안방거침욕드레다용도팬트복현룸스사뮤티승강센중앙광놀유정선큰북쪽동행헬GX러토프브독셜←→골크연습장퍼팅존타석앞에서면칠수있어요' + WORDS + SHOP_WORDS + MODS.map((M) => M.glyphs || '').join('');
const MOVES = [['jack', '팔벌려뛰기'], ['kick', '무릎 들기'], ['squat', '앉았다 일어서기']], records = () => { try { return JSON.parse(localStorage.getItem('wangsuk-gym')) || {}; } catch { return {}; } }; // 체조 동작, 이 기기에만 남는 최고 기록

// 3D를 그릴 화면을 얻는다. 안 되면 가벼운 설정으로 낮춰 다시 달라고 하고, 그래도 안 되면 까닭(why)을 붙여 알린다
const WHY = [['many', /too many|oldest/i], ['lost', /context loss|not allowed/i], ['mem', /memory/i], ['off', /disabled|blocklist|0xffff|BindToCurrentSequence|sandbox/i]];
function lens(cv) {
  let said = '', bad; const hear = (e) => { said ||= e.statusMessage || ''; }; cv.addEventListener('webglcontextcreationerror', hear);
  for (const o of [{ antialias: true, powerPreference: 'high-performance' }, { antialias: false }, { antialias: false, powerPreference: 'low-power' }]) try { return new THREE.WebGLRenderer({ canvas: cv, ...o }); } catch (e) { bad ||= e; } finally { cv.removeEventListener('webglcontextcreationerror', hear); }
  bad.why = self.WebGL2RenderingContext ? WHY.find(([, r]) => r.test(said))?.[0] || 'none' : 'old'; throw bad;
}
export class Sim {
  constructor(cv) {
    this.cv = cv; this.rings = {}; const r = (this.r = lens(cv));
    { const gl = r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = chip(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }
    this.pr = Math.min(devicePixelRatio || 1, LOW ? 1.5 : 2); r.setPixelRatio(this.pr); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NeutralToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1800); this.cam.rotation.order = 'YXZ';
    this.sp = { site: new Space(5), park: new Space(5), hall: new Space(3), unit: new Space(2), car: new Space(2), club: new Space(2) };
    this.p = new THREE.Vector3(); this.eye1 = new THREE.Vector3(); this.v = new THREE.Vector2(); this.vy = 0; this.vis = 0; this.ground = true; this.yaw = 0; this.pitch = -0.12; this.face = 0; this.ph = 0; this.gait = 0; this.zoom = 1; this.dist = 4; this.inCarCam = 0;
    this.keys = new Set(); this.joy = { x: 0, y: 0 }; this.orb = { az: 0.45, el: 0.4, d: 250, t: new THREE.Vector3(0, 27, 0) }; this.top = { zoom: 1, x: 0, y: 0, k: 0.01 }; this.area = 'site'; this.t = 0; this.slow = 0; this.unit = null; this.busy = false; this.pad = {}; this.off = [0, 0]; this.mods = []; this.fun = null; this.pov = { unit: true, out: false, ride: false }; this.fpk = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.lay = this.lay.bind(this); this.loop = this.loop.bind(this); this.bind();
  }
  async init() {
    const step = async (load, loadText) => { set({ load, loadText }); await wait(0); };
    await step(0.05, '글꼴을 불러오는 중');
    try { await Promise.race([Promise.all(['600', '700', '800'].map((w) => document.fonts.load(`${w} 40px ${FONT}`, GLYPHS))), wait(4000)]); } catch { /* 글꼴이 없어도 기본 글꼴로 계속 */ }
    materials(); useLight(flatLight(), 0);
    await step(0.12, '하늘을 그리는 중'); this.sky = new Sky(this.scene, this.r); this.room = new RoomLook(this.r, this.scene, this.sky);
    await step(0.2, '4개 동을 세우는 중'); this.out = new THREE.Group(); this.scene.add(this.out); this.towers = buildTowers(this.sp.site); this.shell = buildShells(this.sp.site); this.out.add(this.towers.root);
    await step(0.45, '나무를 심고 길을 까는 중'); this.site = buildSite(this.sp.site); this.around = buildAround(); this.snow = buildSnow(this.sp.site, this.site.pines, () => this.setTime(get().time)); this.seol = buildSeol(this.sp.site); this.station = buildStation(this.sp.site, () => this.go('gate')); this.road = buildRoad(this.sp.site); this.street = buildStreet(this.sp.site); this.hills = this.site.root.getObjectByName('hills'); this.near = new THREE.Group(); this.near.add(this.shell.root, this.site.yard); this.out.add(this.site.root, this.around.root, this.near, this.snow.root, this.seol.root, this.station.root, this.road.root, this.street.root); this.around.show(get().opt.around); // near: 단지 안 바닥에 선 것들
    await step(0.7, '지하주차장을 만드는 중'); this.park = buildParking(this.sp.park); this.scene.add(this.park.root);
    await step(0.78, '헬스장 기구를 놓는 중'); this.club = buildClub(this.sp.club, { start: (...q) => this.exercise(...q), mirror: () => { const a = this.actor, v = a.root.visible, o = this.out.visible; a.fade(1); a.root.visible = true; this.out.visible = false; return () => { a.fade(this.thin); a.root.visible = v; this.out.visible = o; }; } }); this.scene.add(this.club.root); this.near.add(this.club.cover);
    await step(0.82, '엘리베이터를 점검하는 중'); this.doors = D.DONG_IDS.flatMap((d) => D.DONGS[d].cores.map((c) => ({ dong: d, id: c.id, ...entry(d, c.id, 1, 0) })));
    this.core = new CoreView(this.scene, this.sp, { changed: () => this.hallChanged(), openUnit: (d, l, f) => this.openUnit(d, l, f), leave: () => this.closeUnit(), walk: (pts) => this.stroll(pts), arrive: () => this.arrive() });
    await step(0.9, '캐릭터를 준비하는 중'); this.plans = { site: sitePlan(this.site.map) }; set({ thumbs: this.thumbs() }); this.setChar(get().char);
    this.marks(); this.mods = MODS.map((M) => new M(this)); const near = this.nearest(D.SPOTS.gate[1], D.SPOTS.gate[2]); this.core.show(near.dong, near.id, 1); this.setSnow(get().snow); this.lay(); addEventListener('resize', this.lay); new ResizeObserver(this.lay).observe(this.cv.parentElement);
    await step(0.96, '빛을 맞추는 중'); this.spot('gate'); set({ view: 'drone' }); this.r.compile(this.scene, this.cam); this.clock = performance.now(); this.loop();
    set({ load: 1, ready: true });
  }
  // ── 준비 ──
  thumbs() {
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.05, 20), o = {}; s.background = new THREE.Color('#e9f0ed'); s.add(new THREE.HemisphereLight('#ffffff', '#d8d2c6', 2.6)); const l = new THREE.DirectionalLight('#fff4e4', 2.2); l.position.set(1.5, 3, 3); s.add(l);
    this.r.setPixelRatio(1); this.r.setSize(256, 256, false); this.r.toneMapping = THREE.NoToneMapping;
    for (const k of CAST) { const a = makeActor(k.id); a.root.rotation.y = 0.42; s.add(a.root); const h = k.pet ? k.h * 1.15 : k.h, d = k.pet ? h * 3.6 : h * 2.75; c.position.set(0, h * 0.62, d); c.lookAt(0, h * 0.5, 0); a.move(0, 0, false, 0); this.r.render(s, c); o[k.id] = this.cv.toDataURL('image/png'); a.root.removeFromParent(); }
    for (const k of PETS) { const a = makePet(k.id), h = a.h; a.root.rotation.y = 0.36; s.add(a.root); c.position.set(0, h * 0.7, h * 3.1); c.lookAt(0, h * 0.5, 0); a.pose(0, 0, 1, 0, 0, 0, 0); this.r.render(s, c); o[k.id] = this.cv.toDataURL('image/png'); a.root.removeFromParent(); }
    this.r.setPixelRatio(this.pr); this.r.toneMapping = THREE.NeutralToneMapping; return o;
  }
  marks() { // 드론뷰 동 이름표
    this.tags = new THREE.Group(); for (const d of D.DONG_IDS) { const w = D.DONGS[d].wings[0], c = D.DONGS[d].cores[0], [x, z] = D.toWorld(w, c.u, -8), l = label(`${d}동`, 10, 3.6, { bg: '#ffffff', fg: '#23282b', size: 0.56, weight: 800, radius: 0.5, px: 384 }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: l.material.map, depthTest: false, transparent: true, toneMapped: false, fog: false })); s.scale.set(15, 5.4, 1); s.position.set(x, D.floorY(d, c.top) + 15, z); s.renderOrder = 20; s.top = s.position.y - 15; this.tags.add(s); }
    this.scene.add(this.tags);
  }
  lay() { const b = this.cv.parentElement; if (!b) return; const w = (this.w = b.clientWidth || 1), h = (this.h = b.clientHeight || 1); this.r.setSize(w, h, false); this.cam.setViewOffset(w, h, ...this.off, w, h); if (get().view === 'win' && this.win) this.wide(this.wf); }
  setChar(id) { this.actor?.root.removeFromParent(); this.actor = makeActor(id); this.scene.add(this.actor.root); set({ char: id }); }
  // ── 빛 ──
  // 매끈한 면에 비출 방: 세대, 라운지, 동 안의 홀
  gleam(dt) { const s = get(), a = this.area, u = s.view === 'top' || this.cut ? null : a === 'unit' || a === 'sky' ? this.unit?.box() : a === 'hall' && this.core.root ? this.core.box() : null; this.room.tick(dt, u ? { ...u, key: `${u.key}|${s.time}|${s.snow}` } : null, [this.actor.root, this.tags, this.pets.root, this.rider.pin]); U.glass.value = s.view === 'win' ? 0.45 : 1; }
  setSnow(on) { set({ snow: on }); this.snow.show(on); this.seol.show(!on); this.setTime(get().time); } // 눈이 없는 날에는 설날 광장이 선다
  setTime(k) { this.sky.set(k, { ...(get().snow && SNOWY[k]), ...this.sunny?.at }); if (this.area === 'car') this.sky.sun2.intensity = 0; const n = TIMES[k].lamp; U.lamp.value.setRGB(0.98, 0.87, 0.71).multiplyScalar(n * 0.96); this.site.night(n > 0.3); this.around.night(n > 0.3, n); this.station.night(n > 0.3, n); this.street.night(n > 0.3, n); set({ time: k }); this.cove(); this.shade(); }
  cove() { U.cove.value.setRGB(1, 0.94, 0.84).multiplyScalar(0.1 + TIMES[get().time].lamp * 0.03); } // 조명특화의 상하향등·픽쳐레일. 고르지 않으면 빛 지도에 자리가 없어 켜지지 않는다
  shade() { if (!this.sky.t || !this.core?.root) return; const c = this.core, [hx, hz] = D.toWorld(c.w, c.c.u + 1, -11), u = this.unit?.bounds(); u ? this.sky.near((hx + u.x) / 2, c.y + 1, (hz + u.z) / 2, 16) : this.sky.near(hx, c.y + 1, hz, 9); }
  bake(u) { // 홀과 세대의 빛 지도를 한 장으로 계산
    const c = this.core, a = c.light(), b = u?.light(), m = {}; for (const k of ['walls', 'soft', 'day', 'lamp', 'cove', 'open']) m[k] = b ? [...a[k], ...b[k]] : a[k];
    const xs = m.walls.flatMap((q) => [q[0], q[2]]), zs = m.walls.flatMap((q) => [q[1], q[3]]), mid = (v) => (Math.min(...v) + Math.max(...v)) / 2; return lightMap(c.w, mid(xs) - 15, mid(zs) - 15, m);
  }
  relight() { this.lm?.t.dispose(); this.lm = this.bake(this.unit); this.tone(); }
  tone(l = this.lm) { const c = this.core; useLight(l, c.y, this.area === 'unit' ? 2.3 : this.area === 'sky' ? 2.5 : c.H); const src = this.area === 'park' ? this.park.light : this.area === 'club' ? this.club.light : U; for (const k in actorLight) actorLight[k].value = src[k].value; }
  // ── 홀·세대 전환 ──
  nearest(x, z) { let b = null, bd = 1e9; for (const d of this.doors) { const q = Math.hypot(d.x - x, d.z - z); if (q < bd) { bd = q; b = d; } } return { ...b, d: bd }; }
  hallChanged() {
    const c = this.core, u = this.unit; if (u && !(u.info.dong === c.dong && u.floor === c.f && u.info.core.id === c.id)) this.dropUnit(); this.glassOpen(); this.relight(); this.shade(); this.shell.active(c.f === 1 ? `${c.dong}-${c.id}` : ''); for (const f of [-1, -2]) this.park.shells[f].active(c.f === f ? `${c.dong}-${c.id}` : ''); this.plans.core = null; if (c.dong === '1702' && c.f === 29) this.openUnit(c.dong, 2, 29); // 29층은 홀에 닿을 때 라운지를 함께 펼친다. 홀 벽 틈으로 바깥 유리가 보이지 않는다
  }
  glassOpen() { const c = this.core, u = this.unit, k = []; if (c.f > 1) k.push(`${c.dong}-c${c.id}-${c.f}`); if (u) k.push(`${u.info.dong}-${u.info.line}-${u.floor}`); this.towers.open(k); this.towers.solid(u ? u.keys || `${u.info.dong}-${u.info.line}` : null); }
  openUnit(dong, line, f) { const sky = String(dong) === '1702' && f === 29 && line <= 2; if (sky) line = 2; const u = this.unit; if (u && u.info.dong === String(dong) && u.info.line === line && u.floor === f) return; this.dropUnit(); this.unit = sky ? new LoungeView(this.scene, this.sp.unit) : new UnitView(this.scene, this.sp.unit, String(dong), line, f, get().opt); this.plans.unit = sky ? loungePlan(this.unit) : unitPlan(this.unit); this.glassOpen(); this.relight(); this.shade(); if (!sky) set({ inUnit: { dong: String(dong), line, floor: f, type: this.unit.info.type } }); }
  dropUnit() { this.unit?.dispose(); this.unit = null; this.plans.unit = null; if (get().inUnit) set({ inUnit: null }); }
  closeUnit() { if (this.unit) { this.dropUnit(); this.glassOpen(); } }
  setOpt(k, v) { // k에 묶음을 주면 여러 옵션을 한 번에 바꾼다
    const q = typeof k === 'string' ? { [k]: v } : k; set({ opt: { ...get().opt, ...q } }); keepOpt(); if (Object.keys(q).some((o) => o in PLAIN)) vote(); if ('around' in q) this.around.show(q.around); this.refit(get().opt, Object.keys(q));
  }
  refit(opt, keys = Object.keys(opt)) { // 지금 세대를 이 옵션으로 다시 짓는다. 저장한 옵션은 건드리지 않는다
    const u = this.unit; if (u?.set(opt, keys)) { this.relight(); this.plans.unit = unitPlan(u); this.shade(); if (get().view !== 'win') this.dodge(); }
  }
  // ── 조작 ──
  bind() {
    const typing = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !(e.target.type === 'range' && !e.code.startsWith('Arrow'));
    addEventListener('keydown', (e) => {
      if (get().screen !== 'play' || get().notice || get().recs || get().pets || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const btn = e.target.tagName === 'BUTTON' && !e.target.matches('.beat, .swing') && (e.code === 'Space' || e.code === 'Enter'); if (btn) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (this.own?.key(e)) return; if (e.repeat) return; this.keys.add(e.code); if (this.round?.key(e.code) || this.fun?.key?.(e.code)) return;
      if (this.play) { const w = e.code === 'Space' && e.target.dataset?.way ? +e.target.dataset.way : { ArrowLeft: -1, KeyA: -1, ArrowUp: 0, KeyW: 0, Space: 0, KeyE: 0, ArrowRight: 1, KeyD: 1 }[e.code], one = e.code === 'Space' || e.code === 'KeyE'; if (this.play.k === 'aero' ? w !== undefined : one) return this.beat(w); } if (e.code === 'Space') this.jump(); if (e.code === 'KeyE') this.act(); if (e.code === 'KeyV') this.togglePov(); if (e.code === 'Escape') { if (get().help) set({ help: false }); else this.shut?.(); }
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'Space' && e.target.matches?.('.beat, .swing')) e.preventDefault(); }); addEventListener('blur', () => this.keys.clear());
    const pts = new Map(), cv = this.cv; let pinch = 0, tap = null; this.pts = pts;
    cv.addEventListener('pointerdown', (e) => { if (get().screen !== 'play') return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); tap = pts.size === 1 && document.activeElement?.type !== 'text' ? [e.clientX, e.clientY] : null; pinch = 0; document.activeElement?.blur?.(); if (this.play) this.beat(Math.sign(Math.round((e.clientX / innerWidth - 0.5) * 3))); if (this.round && this.round.ph !== 'aim') this.round.press(e.timeStamp); this.fun?.press?.(e); if (pts.size === 1) this.own?.press(e); else this.own?.up(); });
    cv.addEventListener('pointermove', (e) => {
      const o = pts.get(e.pointerId); if (!o) { cv.style.cursor = get().view === 'drone' && get().screen === 'play' && this.tagAt(e.clientX, e.clientY) ? 'pointer' : ''; return; } if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 7) tap = null; const dx = e.clientX - o[0], dy = e.clientY - o[1], view = get().view; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.wheel((pinch - d) * 2.4); pinch = d; return; }
      // t 둘러보기: 손가락도 마우스도 끄는 쪽을 본다. k 돌려 보기(드론, 커피 기계): 끄는 대로 돈다. 손가락 값이 큰 것은 화면이 좁아서다(끝에서 끝까지 밀면 도는 각도는 비슷하다)
      const hand = e.pointerType === 'touch', f = this.cam.fov / 60, k = (hand ? 0.0058 : 0.003) * f, t = (hand ? 0.0058 : 0.002) * f; if (view === 'fun' && this.fun?.drag) this.fun.drag(-dx * k, dy * k); else if (view === 'walk' || view === 'win' || view === 'fun') { this.yaw = turn(this.yaw + dx * t); this.pitch = clamp(this.pitch - dy * t, -1.35, 1.35); } else if (view === 'golf') this.round?.spin(dx * t * (this.round.putt ? 0.3 : 0.55)); else if (view === 'drone') { this.orb.az -= dx * k; this.orb.el = clamp(this.orb.el + dy * k, 0.08, 1.5); } else if (view === 'top' && !this.own.move(e)) { this.top.x = clamp(this.top.x - dx * this.top.k, -6, 6); this.top.y = clamp(this.top.y - dy * this.top.k, -6, 6); }
    });
    const up = (e) => { pts.delete(e.pointerId); pinch = 0; this.own?.up(); }; cv.addEventListener('pointerup', (e) => { up(e); if (tap) this.tap(...tap); tap = null; }); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => { e.preventDefault(); if (get().screen === 'play') this.wheel(e.deltaY * (e.deltaMode ? 30 : 1)); }, { passive: false });
    // 카톡 같은 다른 앱에 오래 다녀오면 휴대폰이 그래픽을 거둬 갔다가 돌아올 때 돌려준다. 보고 있는데 8초가 지나도 안 돌려주면 멈춘 것으로 센다
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); set({ lost: true }); let n = 0; const id = setInterval(() => { if (!get().lost) clearInterval(id); else if (!document.hidden && ++n === 8) { clearInterval(id); count(`lost:${this.gpu}`); } }, 1000); });
    cv.addEventListener('webglcontextrestored', () => { const go = () => (get().ready ? this.revive() : setTimeout(go, 300)); go(); });
    document.addEventListener('pointerup', (e) => { const b = e.target.closest?.('button'); if (b && e.pointerType === 'mouse') b.blur(); });
  }
  revive() { this.room.key = ''; this.room.next = null; this.room.k = 0; this.setTime(get().time); this.r.compile(this.scene, this.cam); requestAnimationFrame(() => requestAnimationFrame(() => set({ lost: false }))); } // 그래픽카드에만 있던 하늘빛·그림자·방 비침을 다시 만든다. 나머지는 그릴 때 저절로 다시 올라간다
  wheel(d) {
    const s = get(), room = this.inU; if (s.view === 'drone') { this.orb.to = null; this.orb.d = clamp(this.orb.d * Math.exp(d * 0.0011), 30, s.year === null ? 330 : 900); return; } if (s.view === 'top') { this.top.zoom = clamp(this.top.zoom * Math.exp(d * 0.0011), 0.35, s.fit ? 5 : 1.4); return; } if (s.view === 'win') return this.wide(this.wf * Math.exp(d * 0.0011)); if (s.view === 'fun') return this.fun?.wheel?.(d); if (s.view === 'gym' || s.view === 'golf') return;
    if (s.fp) { if (d > 0) { this.zoom = room ? 0.72 : 0.45; this.setPov(false); } return; }
    this.zoom *= Math.exp(d * 0.0012); if (this.zoom < (room ? 0.45 : 0.3)) { this.zoom = room ? 1 : 0.45; this.setPov(true); } this.zoom = Math.min(this.zoom, 2.4);
  }
  jump() { if (this.rider.riding) return this.rider.honk(); if (this.ground && !this.crash.down && get().view === 'walk') { this.vy = 4.3; this.ground = false; } }
  setPov(fp) { this.pov[this.inU ? 'unit' : this.rider?.seat ? 'ride' : 'out'] = fp; set({ fp }); } // 세대 안과 밖, 오토바이의 시점을 따로 기억한다
  togglePov() {
    if (get().view !== 'walk') return; this.setPov(!get().fp); if (!get().fp && this.inU) setTimeout(() => { if (!get().fp && this.inU && !this.actor.root.visible) toast('바로 뒤가 벽이라 캐릭터가 안 보여요. 조금 걸으면 나타나요'); }, 900);
  }
  act() { if (this.rider.o?.ph === 'ring' && get().view === 'walk') return this.rider.accept(); if (get().view === 'walk' && this.hot && !this.busy) this.hot.act(this.p); }
  tap(x, y) { if (get().fit) return this.own.tap(x, y); if (get().talk && this.loose) set({ talk: false }); if (get().panel && this.loose) return set({ panel: false }); if (get().view === 'walk' && this.pets.hit(x - this.cv.getBoundingClientRect().left, y)) return; if (get().view !== 'drone' || this.sunny.tap(x, y) || this.care.tap(x, y)) return; const d = this.tagAt(x, y); if (d) this.pickDong?.(d); } // 화면을 살짝 누르면 떠 있는 메뉴를 닫고(채팅을 쓰던 중이면 자판만 닫는다), 드론뷰에서는 동 이름표를 고른다
  tagAt(x, y) { const b = this.cv.getBoundingClientRect(), ray = (this.ray ||= new THREE.Raycaster()); ray.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.cam); const h = ray.intersectObjects(this.tags.children)[0]; return h ? D.DONG_IDS[this.tags.children.indexOf(h.object)] : null; }
  stroll(pts, face) { this.goal = { pts, face, t: 0 }; } // 버튼 한 번으로 타고 내리기: 정해 둔 자리까지 스스로 걷고, face가 있으면 그쪽을 바라본다
  // ── 이동 ──
  place(x, y, z, yaw, pitch = -0.1) { this.p.set(x, y, z); this.yaw = yaw; const g = support(this.spaces(), x, z, y + 0.2); if (g > -50) this.p.y = g; this.vis = this.p.y; this.vy = 0; this.v.set(0, 0); this.face = yaw; this.pitch = pitch; this.dist = 1; this.ground = true; this.locate(true); }
  spot(k) { const s = (k === 'plaza' && ((get().snow && PLAZA) || (this.seol.on && YARD))) || D.SPOTS[k], n = get().net?.on ? 2.6 : 0, r = () => (Math.random() - 0.5) * n; this.place(s[1] + r(), 0, s[2] + r(), s[3] * rad, s[4]); if (k === 'plaza') this.snow.santa?.reset(); }
  spaces() { return this.area === 'car' && this.core.lift.st === 'moving' ? [this.sp.car] : Object.values(this.sp); }
  axes() { const k = this.keys, on = (a, b) => (k.has(a) || k.has(b) ? 1 : 0); return [this.joy.x + on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), this.joy.y + on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown')]; }
  walk(dt) {
    const k = this.keys, a = this.actor.c; let [x, y] = this.axes(); if (this.busy || this.hold || this.crash.down) x = y = 0;
    const G = this.goal; if (G) { const [gx, , gz] = G.pts[0] || G.face || [], dx = gx - this.p.x, dz = gz - this.p.z, m = Math.hypot(dx, dz), si = Math.sin(this.yaw), co = Math.cos(this.yaw), q = Math.min(1, m * 3) / m; if (x || y || this.busy || (G.t += dt) > 8 || !(m > 0)) this.goal = null; else if (G.pts.length) { if (m < 0.14) G.pts.shift(); else { x = (dx * co + dz * si) * q; y = (dx * si - dz * co) * q; } } else { const r = turn(Math.atan2(dx, -dz) - this.yaw), e = 1 - Math.exp(-4 * dt); this.yaw = turn(this.yaw + r * e); this.face = turn(this.face + turn(this.yaw - this.face) * e * 2); if (Math.abs(r) < 0.03 || this.pts.size) this.goal = null; } }
    const one = this.rider.riding && get().fp; if (this.rider.riding) [x, y] = this.rider.steer(dt, x, y, one); let l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; l = 1; } const run = k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(this.joy.x, this.joy.y) > 0.94, out = this.area === 'site' || this.area === 'park', fast = this.pets.speed(), moto = this.rider.riding, body = moto ? 0.42 : a.r, sp = (moto ? this.rider.speed : (run ? a.run * (out ? 1 : 0.8) : a.walk) * (out ? 1.4 : 1) * fast) * this.crash.pace(), si = Math.sin(this.yaw), co = Math.cos(this.yaw), e = 1 - Math.exp((moto ? (l > 0.05 ? -2.6 : -4) : -11) * dt);
    this.v.x += ((x * co + y * si) * sp - this.v.x) * e; this.v.y += ((x * si - y * co) * sp - this.v.y) * e; const away = this.core.shove(this.p, a.r); if (away) [this.v.x, this.v.y] = away; const spd = this.v.length(), S = this.spaces(), p = this.p, n = Math.max(1, Math.ceil((spd * dt) / 0.08)), ox = p.x, oz = p.z;
    for (let i = 0; i < n; i++) { p.x += (this.v.x * dt) / n; p.z += (this.v.y * dt) / n; push(S, p, body, a.h); }
    const g = support(S, p.x, p.z, p.y); this.vy -= 13 * dt; let ny = p.y + this.vy * dt; const c = Math.min(headroom(S, p.x, p.z, p.y, a.h), this.area === 'park' ? (p.y > MIDB ? -1.72 : 9) : 1e9); if (ny + a.h > c) { ny = Math.min(ny, Math.max(p.y, c - a.h)); this.vy = Math.min(0, this.vy); }
    if (ny <= g) { ny = g; this.vy = 0; this.ground = true; } else if (this.ground && this.vy <= 0 && p.y - g < 0.4) { ny = g; this.vy = 0; } else this.ground = false;
    p.y = ny; if (p.y < -14 || !Number.isFinite(p.y)) { p.copy(this.safe || new THREE.Vector3(9.5, 0, 60.5)); this.vy = 0; } else if (this.ground) (this.safe ||= new THREE.Vector3()).copy(p);
    this.vis += (p.y - this.vis) * (this.ground ? 1 - Math.exp(-16 * dt) : 1); const real = Math.hypot(p.x - ox, p.z - oz) / dt;
    if (one) this.face = this.yaw; else if (l > 0.05) { const t = Math.atan2(this.v.x, -this.v.y); this.face += turn(t - this.face) * (1 - Math.exp((moto ? -6 : -12) * dt)); } this.gait += (clamp(real / a.walk, 0, 1.5) - this.gait) * e; this.ph += ((real * dt) / fast) * (3.4 / Math.sqrt(a.h));
    this.pose(!this.ground && p.y - g > 0.05);
  }
  pose(air) { const o = this.actor.root; o.position.set(this.p.x, this.vis, this.p.z); o.rotation.set(0, Math.PI - this.face, 0); this.actor.move(this.ph, Math.min(1, this.gait), air, this.t); }
  camera(dt) {
    { const o = this.actor.root.scale, k = this.area === 'unit' && !this.actor.c.pet ? 0.78 : 1; o.setScalar(Math.abs(o.x - k) < 0.004 ? k : o.x + (k - o.x) * (1 - Math.exp(-9 * dt))); } // 집 안에서는 카메라가 가까워 사람이 커 보이니 작게 그린다. 1인칭 눈높이는 그대로다
    const s = get(), c = this.cam, up2 = this.pets.lift || this.rider.lift, a = up2 ? { ...this.actor.c, h: this.actor.c.h + up2, eye: this.actor.c.eye + up2 + 0.12, pet: 0 } : this.actor.c, { l = 0, r = 0, t: pt = 0, b: pb = 0 } = this.pad, vw = 1 - (l + r) / this.w, vh = 1 - (pt + pb) / this.h, fit = (v, cap = 88) => { const h = 2 * Math.atan(Math.tan((v * rad) / 2)) / rad, need = (2 * Math.atan(Math.tan((v * 0.86 * rad) / 2) / c.aspect)) / rad; return c.aspect < 1 ? Math.min(cap, Math.max(h, need)) : v; }; let near = 0.12, fov, thin = 1;
    this.cut = false; materials().I.clear.visible = s.view !== 'win'; U.veil.value = 0; U.cut.value = s.view === 'drone' ? 110 : 0; if (s.view === 'drone') {
      const o = this.orb; if (s.screen !== 'play') o.az += this.calm ? 0 : dt * 0.035; else { const [mx, my] = this.axes(), v = o.d * 0.5 * dt, G = o.to, far = s.year !== null || s.eye; if (G) { const e = this.calm ? 1 : 1 - Math.exp(-2.4 * dt); for (const k of ['x', 'y', 'z']) o.t[k] += (G[k] - o.t[k]) * e; o.d += (G.d - o.d) * e; o.az += turn(G.az - o.az) * e; o.el += (G.el - o.el) * e; if (mx || my || this.pts.size || Math.abs(G.d - o.d) + Math.abs(G.y - o.t.y) + Math.hypot(G.x - o.t.x, G.z - o.t.z) < 1) o.to = null; } else { o.t.x = clamp(o.t.x + (mx * Math.cos(o.az) - my * Math.sin(o.az)) * v, far ? -480 : -95, far ? 220 : 95); o.t.z = clamp(o.t.z + (-mx * Math.sin(o.az) - my * Math.cos(o.az)) * v, -70, far ? 460 : 70); } } // to: 연도별로 보기가 보여 줄 자리로 천천히 옮겨 간다
      c.position.set(o.t.x + Math.sin(o.az) * Math.cos(o.el) * o.d, Math.max(3, o.t.y + Math.sin(o.el) * o.d), o.t.z + Math.cos(o.az) * Math.cos(o.el) * o.d); c.up.set(0, 1, 0); c.lookAt(o.t); near = 2; fov = fit(42);
    } else if (s.view === 'win' && this.unit) {
      const w = this.win, [mx, my] = this.axes(), e = this.calm ? 1 : 1 - Math.exp(-6 * dt); if (mx || my || this.pts.size) { this.aim = null; if (w.tele && w.n) { w.n = ''; this.wide(this.wf); } } if (this.aim != null) { this.yaw += turn(this.aim - this.yaw) * e; if (w.tele) this.pitch += (this.tip - this.pitch) * e; }
      this.yaw = w.yaw + clamp(turn(this.yaw + mx * dt - w.yaw), -1.4, 1.4); this.pitch = clamp(this.pitch + my * dt * 0.7, -1.2, 0.8); this.wv += (this.wf - this.wv) * e; // 몸은 창가에 붙어 있으니 창 정면에서 좌우 80도까지만 돌아본다
      c.up.set(0, 1, 0); c.position.set(...w.eye); c.rotation.set(this.pitch, -this.yaw, 0); near = 0.08; fov = (2 * Math.atan(Math.tan((this.wv * rad) / 2) / c.aspect)) / rad;
    } else if (s.view === 'gym' && this.play) { // 운동하는 온몸이 메뉴에 가리지 않고 다 들어오는 거리까지 물러난다. 벽에 닿으면 대신 넓게 본다
      const { k, P } = this.play, b = a.pet ? a.h * (k === 'run' ? 1.3 : 1.7) : a.h, tall = Math.max(b * { run: 1.2, lift: 1.42, gx: 1.4, aero: 1.42 }[k], k === 'run' ? 1.15 : 0), broad = { run: Math.max(1.25, b * 0.9), lift: 2 * (a.pet ? a.h * 0.8 : a.h / 1.76), gx: b * 1.25, aero: b * 1.3 }[k], [du, dv, dy] = k === 'aero' ? P.see[this.play.cam] : (b < 1.3 && P.low) || P.see, n = Math.hypot(du, dv, dy), [dx, dz] = D.toWorld({ x: 0, z: 0, r: CLUB.W.r }, du / n, dv / n), base = Math.tan(((c.aspect < 0.8 ? 56 : 44) * rad) / 2), need = Math.max(tall / 2 / (base * vh), broad / 2 / (base * c.aspect * vw)), d = Math.min(need, P.far);
      c.up.set(0, 1, 0); const [mx, mz] = D.toWorld({ x: 0, z: 0, r: CLUB.W.r }, this.play.mid, 0), X = this.p.x + mx, Yc = this.vis + tall * 0.5 - 0.04, Z = this.p.z + mz; c.position.set(X - dx * d, Math.min(CLUB.Y + CLUB.H - 0.15, Yc - (dy / n) * d), Z - dz * d); c.lookAt(X, Yc, Z); near = 0.08; fov = (2 * Math.atan((base * need) / d)) / rad; this.actor.root.visible = true;
    } else if (s.view === 'golf' && this.round) { fov = this.round.eye(c, dt); near = 0.08; this.actor.root.visible = true;
    } else if (s.view === 'fun' && this.fun) { near = 0.08; this.actor.root.visible = true; c.up.set(0, 1, 0); fov = this.fun.eye(c, dt, fit); near = this.fun.near || near;
    } else if (s.view === 'top' && this.unit) {
      const u = this.unit, b = u.bounds(), q = this.top, half = Math.tan((s.fit ? 5 : 13) * rad), m = 0.75, d = (Math.max(((q.d || b.d) / 2 + m) / (half * vh), ((q.w || b.w) / 2 + m) / (half * c.aspect * vw)) + 2.3) * q.zoom, [ux, uz] = u.up(), rx = -uz, rz = ux; c.position.set(b.x + rx * q.x + ux * -q.y, u.y + d, b.z + rz * q.x + uz * -q.y); c.up.set(ux, 0, uz); c.lookAt(c.position.x, u.y, c.position.z); near = Math.max(1, d - 8); fov = s.fit ? 10 : 26; q.k = (2 * half * d) / this.h; u.tagSize(this.h / (2 * half * (d - 2.3))); // 가구를 놓을 때는 멀리서 좁게 봐서 키 큰 가구가 옆으로 누워 보이지 않게 한다. q.w·q.d 화면에 채울 방의 크기, q.k 화면 1px의 길이(m)
    } else {
      const fp = s.fp && !this.crash.down, k1 = (this.fpk = this.calm || Math.abs(fp - this.fpk) < 0.004 ? +fp : this.fpk + (fp - this.fpk) * (1 - Math.exp(-9 * dt))), home = this.area === 'unit', dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)), inn = this.area !== 'site' || this.rider.inside, moto = this.rider.riding, eye = (this.area === 'hall' || this.rider.inside) && !a.pet ? a.h * 0.88 : a.h * 1.02 + (home ? 0.04 : 0.08), px = this.p.x, py = this.vis + eye, pz = this.p.z, S = this.spaces(), lim = this.clampY(), level = (y) => (home ? clamp(y, ...lim) : y); // 세대 안에서는 천장에 닿아도 뒤로 물러난 거리를 지킨다
      let d = 0, sx = 0, sz = 0; if (k1 < 1) {
        const tight = inn && this.area !== 'park', low = !inn && this.p.y < -0.3, want = (tight ? 2.7 : up2 ? 5.7 : 4.9) * this.zoom * (a.pet ? 0.72 : 1), rx = Math.cos(this.yaw), rz = Math.sin(this.yaw);
        const reach = (o) => { let q = 0.1; for (; q < want; q += 0.12) { const x = px + rx * o - dir.x * q, y = level(py - dir.y * q), z = pz + rz * o - dir.z * q; if (y < lim[0] || y > lim[1] || blocked(S, x, y, z, 0.13) || (low && support(S, x, z, y) > y - 0.25)) { q -= 0.14; break; } } return clamp(q, 0.02, want); }, aside = (k) => { let o = 0; for (; o < 0.42 && !blocked(S, px + k * rx * (o + 0.06), py, pz + k * rz * (o + 0.06), 0.13); o += 0.06); return k * o; };
        const room = (k) => { const o = aside(k), r = Math.min(1.5, reach(o)); let w = 0; for (; w < 1.6 && !blocked(S, px - dir.x * r + k * rx * w, py - dir.y * r, pz - dir.z * r + k * rz * w, 0.13); w += 0.2); return reach(o) + w * 0.8; };
        let o = 0; if (tight && this.area !== 'car') { this.sg ||= 1; if ((this.fc || 0) % 10 === 0 && room(-this.sg) > room(this.sg) + 0.7) this.sg *= -1; o = aside(this.sg); } // 어깨 너머로 본다. 벽에 막히면 트인 쪽 어깨로 옮긴다
        this.side = (this.side || 0) + (o - (this.side || 0)) * (1 - Math.exp(-6 * dt)); sx = rx * this.side; sz = rz * this.side; d = reach(this.side); this.dist = d < this.dist ? d : this.dist + (d - this.dist) * (1 - Math.exp(-5 * dt)); d = this.dist;
      }
      // 벽에 몰리면 뒤통수가 앞을 가리니 머리 위로 올라가 넘겨다보고, 그래도 너무 붙으면 캐릭터를 숨긴다
      const X = px + sx - dir.x * d, Y = level(py - dir.y * d), Z = pz + sz - dir.z * d, up = fp || a.pet || !inn || home || this.area === 'car' ? 0 : 0.6 * (1 - THREE.MathUtils.smoothstep(d, 0.9, 1.9)), lid = lim[1]; let u = 0; while (u < 0.6 && Y + u + 0.1 < lid && !blocked(S, X, Y + u + 0.1, Z, 0.1)) u += 0.1;
      this.rise = Math.min(u, (this.rise || 0) + (up - (this.rise || 0)) * (1 - Math.exp(-6 * dt)));
      c.up.set(0, 1, 0); c.position.set(X, Y + this.rise, Z).lerp(moto ? this.eye1.set(px - Math.sin(this.yaw) * 0.42, this.vis + 1.44, pz + Math.cos(this.yaw) * 0.42) : this.eye1.set(px, this.vis + a.eye, pz), k1); c.rotation.set(this.pitch, -this.yaw, moto ? -this.rider.tilt * 0.45 * k1 : 0);
      const gap = d * (1 - k1), t0 = a.pet ? 0.45 : home ? 1.2 : inn ? 0.9 - this.rise * 0.5 : 0.6; thin = THREE.MathUtils.smoothstep(gap, t0, t0 + (home && !a.pet ? 0.7 : 0.25)); this.actor.root.visible = thin > 0.03; near = inn || moto ? 0.05 : 0.1; U.veil.value = fp || inn ? 0 : d * 0.92;
      const f3 = home ? 74 : this.area === 'hall' || this.area === 'club' || this.area === 'sky' || this.rider.inside ? 66 : this.rider.boost ? 68 : 60, f1 = home ? 76 : this.rider.boost ? 78 : 68, wide = home ? (2 * Math.atan(1.48 / c.aspect)) / rad : 180, to = Math.min(fit(f3 + (f1 - f3) * k1, home ? 98 : 88), wide); fov = this.fv = this.fv ? this.fv + (to - this.fv) * (1 - Math.exp(-8 * dt)) : to; // 세대 안은 넓게 잡고, 아주 넓은 화면에서는 가장자리가 늘어나지 않게 막는다
      // 엘리베이터 안: 좁으니 구석 위에서 넓게 잡는다. 세로 화면은 옆이 좁아 머리만 크게 보이니, 문을 볼 때는 뒷벽 밖으로 물러나 뒷벽을 잘라 내고 본다
      const want = this.area === 'car' && !fp ? 1 : 0; this.inCarCam += (want - this.inCarCam) * (1 - Math.exp(-7 * dt)); if (this.inCarCam > 0.01) {
        const k = this.inCarCam, C = this.core, tall = c.aspect < 0.8, g = Math.abs(turn(heading(C.w, ...C.lp.n) - this.yaw)), m = tall ? 1 - THREE.MathUtils.smoothstep(g, 0.3, 0.75) : 0, hx = Math.sin(this.yaw), hz = -Math.cos(this.yaw), V = (x, y, z) => new THREE.Vector3(x, y, z);
        const v = V(...C.eye(px, py, pz, dir, a)).lerp(V(px - hx * 2.3, this.vis + 1 + a.h * 0.17, pz - hz * 2.3), m), look = V(px + dir.x * 0.75, this.vis + a.h * (a.pet ? 1.2 : 0.78) + dir.y * 0.4, pz + dir.z * 0.75).lerp(V(px + hx * 0.75, this.vis + 0.6 + a.h * 0.26 + dir.y * 0.3, pz + hz * 0.75), m);
        c.position.lerp(v, k); const t = new THREE.Quaternion().copy(c.quaternion); c.lookAt(look); c.quaternion.copy(t.slerp(c.quaternion, k)); if (want) { this.actor.root.visible = !tall || m > 0.4 || k < 0.5; thin = 1; } fov += (fit(82) + (Math.min(64, (2 * Math.atan(0.4 / c.aspect)) / rad) - fit(82)) * m - fov) * k; const out = C.behind(c.position); this.cut = out > 0; if (this.cut) near = Math.max(near, Math.min(out * (1.1 + g * 0.6), (c.position.y - this.vis) * 1.2)); // 사람 등과 발밑 바닥은 잘리지 않게
      }
    }
    if (s.view !== 'walk') this.fv = 0; this.actor.fade((this.thin = thin)); const o = this.off, ex = (r - l) / 2 - o[0], ey = (pb - pt) / 2 - o[1], e = 1 - Math.exp(-10 * dt), slid = Math.abs(ex) + Math.abs(ey) > 0.3; if (slid) { o[0] += ex * e; o[1] += ey * e; } // 메뉴가 가리는 만큼 화면 가운데를 옮긴다
    if (slid || Math.abs(c.fov - fov) > 0.05 || c.near !== near) { c.fov = fov; c.near = near; c.setViewOffset(this.w, this.h, ...o, this.w, this.h); }
  }
  clampY() {
    const y = this.p.y, a = this.area; if (this.rider.inside) return [y + 0.14, 2.93]; if (a === 'site') return [y > -0.5 ? 0.18 : y + 0.18, 1e9]; if (a === 'park') { const ramp = this.p.x > INNER.x0 - 1 && this.p.x < INNER.x1 + 1 && Math.abs(this.p.z - INNER.z) < INNER.w / 2; return [y + 0.16, y > MIDB || ramp ? -1.95 : -5.75]; }
    if (a === 'club') return [CLUB.Y + 0.12, CLUB.Y + CLUB.H - 0.12]; return [y + 0.12, a === 'unit' ? this.unit.y + 2.18 : a === 'sky' ? this.unit.y + 2.38 : this.core.y + this.core.H - 0.12];
  }
  // ── 지금 있는 곳 ──
  siteName(x, z) {
    if (this.rider.inside) return this.rider.room.q.name;
    if (get().ox?.on) return '중앙 광장 OX 퀴즈';
    if (get().ny?.on || inEllipse(x, z, D.LAWN.c, D.LAWN.rx + (get().snow || this.seol.on ? 6 : 2), D.LAWN.rz + (get().snow || this.seol.on ? 6 : 2))) return '중앙 광장(센트럴가든)'; if (inEllipse(x, z, D.PLAY.c, D.PLAY.rx + 1, D.PLAY.rz + 1)) return '어린이 놀이터'; if (inEllipse(x, z, D.TODDLER.c, 6.5, 6.5)) return '유아놀이터';
    if (this.p.y < -0.4 && !inSunken(x, z)) return '지하주차장 진입로'; if (x > -4 && x < 34 && z > 42 && z < 64) return '정문(주출입구)'; if (inPoly(x, z, D.GYM)) return '주민운동시설'; if (Math.hypot(x - K.c[0], z - K.c[1]) < 10) return '클럽더휴 선큰'; if (Math.hypot(x - D.CAFE.c[0], z - D.CAFE.c[1]) < 7) return '그린카페';
    if (!inPoly(x, z, D.BOUNDARY)) { const t = this.station.title(x, this.p.y, z); return this.street.on(x, z) ? (t ? t.replace('왕숙역 가는 길 ·', '상가 거리 · 왕숙역까지').replace(' 남음', '') : '상가 거리') : t || '단지 바깥길'; } let best = 24, n = ''; for (const d of D.DONG_IDS) for (const l of Object.keys(D.DONGS[d].units)) { const u = D.unitInfo(d, l), [a, b] = D.unitToWing(u.place, 6.5, u.type === 'A' ? -4.5 : 4.5), [wx, wz] = D.toWorld(u.wing, a, b), m = Math.hypot(x - wx, z - wz); if (m < best) { best = m; n = m < 5.5 && this.p.y < 1 ? `${d}동 1층 필로티${(d === '1703' && l === '1') || (d === '1704' && l === '2') ? ' 유아놀이·휴게시설' : ''}` : `${d}동 앞`; } }
    return n || '단지 보행로';
  }
  areaOf() {
    const { x, y, z } = this.p, c = this.core; if (c.inCar(this.p)) return 'car'; if (this.unit?.contains(this.p)) return this.unit.sky ? 'sky' : 'unit'; if (c.contains(this.p)) return 'hall'; if (y < -3 && y > MIDB && CLUB.inside(...CLUB.toLocal(x, z))) return 'club'; if (y > 1.4 && c.f > 1 && this.area !== 'site' && this.area !== 'park') return this.area;
    if (y < -0.9 && !inSunken(x, z)) { const [u, v] = along(x, z); return Math.abs(v) < R.w / 2 + 0.2 && u < R.hole + 0.5 && y > B1 - 0.5 ? 'site' : 'park'; } return 'site';
  }
  locate(force) {
    const { x, y, z } = this.p, c = this.core, a = this.areaOf(), was = this.area, s = get();
    if (a !== was || force) {
      this.area = a; U.inside.value = a === 'site' ? 0 : 1; U.near.value = a === 'site' || a === 'park' || a === 'club' ? 0 : 1; if (!!s.sky !== (a === 'sky')) set({ sky: a === 'sky' }); if (s.club !== (a === 'club')) { set({ club: a === 'club' }); if (a === 'club' && !this.met) { this.met = true; toast('러닝머신과 역기 앞, GX룸, 골프 타석과 퍼팅존에 서면 운동할 수 있어요', 6000); } } if (this.sky.t) this.sky.sun2.intensity = a === 'car' ? 0 : this.sky.t.si; if (this.lm) this.tone();
      if ((a === 'unit') !== !!this.inU) { this.inU = a === 'unit'; set({ fp: this.pov[this.inU ? 'unit' : 'out'], home: this.inU }); if (this.inU && this.pov.unit && !this.told && s.view !== 'win') { this.told = true; toast(`세대 안에서는 1인칭으로 보여 드려요. ${this.loose ? '3인칭 보기 버튼' : 'V 키'}로 바꿀 수 있어요`, 6000); } } // 좁은 실내에서 캐릭터가 화면을 가리지 않게
      if (force) { this.fpk = +get().fp; this.fv = 0; }
      if (a === 'car' && was !== 'car' && c.lift.st !== 'moving') this.floors(); if (a !== 'car' && s.lift.in) set({ lift: { ...s.lift, in: false, open: false } });
    }
    if (a === 'site' || a === 'park') { const f = y < MIDB ? -2 : y < -1.9 && !inSunken(x, z) ? -1 : 1, n = this.nearest(x, z), cur = c.root && this.doors.find((d) => d.dong === c.dong && d.id === c.id), cd = cur ? Math.hypot(cur.x - x, cur.z - z) : 1e9; if (c.f !== f || (n.d < cd - 4 && (n.dong !== c.dong || n.id !== c.id))) { if (c.lift.st === 'idle' || cd > 9 || c.f !== f) c.show(n.dong, n.id, f); } }
    if (force || a === 'car' || (this.lt = (this.lt || 0) + 1) % 8 === 0) { const w = this.title(a); if (w !== s.where) set({ where: w }); }
    // 보이지 않는 구역은 그리지 않는다
    const drone = s.view === 'drone' || s.screen !== 'play', deep = !drone && (a === 'park' || ((a === 'hall' || a === 'car') && c.f < 0)), [u, v] = along(x, z), nearRamp = u > -30 && u < R.len + 40 && Math.abs(v) < 34, topv = s.view === 'top' && this.unit, ride = a === 'car' && c.lift.st === 'moving'; // 움직이는 칸에서는 밖이 안 보이니, 지나가는 층의 벽과 바닥이 칸 안으로 뚫고 들어오지 않게 모두 숨긴다
    this.showOut = topv || ride ? false : !deep || (nearRamp && y > MIDB) || inSunken(x, z); this.club.show(!drone && !topv && (a === 'club' || (a === 'site' && Math.hypot(x - K.c[0], z - K.c[1]) < 26))); this.club.reflect(a === 'club' && CLUB.toLocal(x, z)[0] < 5.6); this.park.show(this.p, !drone && !topv && !ride && (deep || (a === 'site' && nearRamp && u > -26 && Math.abs(v) < 24)));
  }
  title(a) {
    const s = get(), c = this.core, { x, y, z } = this.p, f = this.fun?.title?.(); if (f) return f; if (s.view === 'drone') return s.sun ? '해 드는 시간' : s.care ? '동별 유의사항' : s.eye ? `${EYES[s.eye].name} 미리 보기` : s.year === null ? '단지 조감 드론뷰' : '왕숙지구 연도별 모습';
    if (a === 'car') return c.lift.st === 'moving' ? `엘리베이터 이동 중 ${D.floorName(c.lift.shown)}` : `${c.dong}동 엘리베이터 ${D.floorName(c.f)}`;
    if (s.fit) return `59${s.fit.type} ${s.fit.mode ? '방 치수와 줄자' : '내 가구 놓아 보기'}`;
    if (a === 'unit') return `${c.dong}동 ${this.unit.floor}층 59${this.unit.info.type} ${s.view === 'top' ? '위에서 보기' : s.view === 'win' ? `${this.win.n} 창밖 · ${['북', '북동', '동', '남동', '남', '남서', '서', '북서'][(Math.round(this.yaw / (Math.PI / 4)) + 16) % 8]}쪽` : this.unit.room(this.p)}`;
    if (a === 'sky') return `1702동 29층 스카이라운지${s.view === 'win' ? ` 망원경 · ${['북', '북동', '동', '남동', '남', '남서', '서', '북서'][(Math.round(this.yaw / (Math.PI / 4)) + 16) % 8]}쪽` : ''}`; if (a === 'club') return this.club.title(x, z) + (this.play ? ` · ${this.play.P.name}` : this.round ? ` · ${this.round.name}` : '');
    if (a === 'hall') return c.f === 1 ? `${c.dong}동 1층 공동현관 로비` : c.f < 0 ? `${c.dong}동 ${D.floorName(c.f)} 엘리베이터 홀` : `${c.dong}동 ${c.f}층 엘리베이터 홀`;
    if (a === 'park') { const n = this.nearest(x, z); return `지하 ${y < MIDB ? 2 : 1}층 주차장${n.d < 13 ? ` · ${n.dong}동 출입구 앞` : ''}`; } return this.siteName(x, z);
  }
  get items() {
    const c = this.core, o = this.area === 'car' ? [] : [...c.items]; if (this.unit) o.push(...this.unit.items); if (this.area === 'club') o.push(...this.club.items); if (this.area === 'site') { if (get().snow) o.push(...this.snow.items); if (this.seol.on) o.push(...this.seol.items); if (this.away) o.push(...this.station.items); } for (const m of this.mods) { const q = m.items?.(this.area); if (q) o.push(...q); }
    if (this.area === 'car' && c.lift.st !== 'moving' && !get().lift.open) o.push({ p: [this.p.x, this.p.y, this.p.z], r: 2, text: `${D.floorName(c.f)}에 내리기`, act: () => { const h = this.home(); if (c.lift.st !== 'open') c.call(); this.stroll([c.front(-0.4), c.front(1)], this.along((h ? c.doors.find((d) => d.line === h.line) : c.f <= 1 && c.main)?.p)); } }); return o;
  }
  along(p) { if (!p) return; const [x, y, z] = this.core.front(1), [a, , b] = this.core.front(2), u = a - x, v = b - z, s = (p[2] - z) * u - (p[0] - x) * v; return Math.abs(s) < 0.8 ? p : [x - v * Math.sign(s) * 3, y, z + u * Math.sign(s) * 3]; } // 내려서 볼 자리: 문이 있는 쪽으로 홀을 따라 본다. 문을 바로 보면 뒤에 물러날 곳이 없어 머리가 화면을 가린다
  home() { const q = this.rider.dest || get().sel, c = this.core; return q.line && q.dong === c.dong && q.floor === c.f && c.c.lines.includes(q.line) ? q : null; } // 지금 있는 층에 고른 세대가 있으면
  floors() { const c = this.core; set({ lift: { in: true, open: true, moving: false, target: null, floors: floorsOf(c.c), lines: c.c.lines, here: c.f, dong: c.dong } }); } // 층 버튼판 펴기
  arrive() { // 고른 세대가 있는 층에 닿으면 내려서 어느 쪽인지 알려 준다
    const c = this.core, q = this.home(), ho = q && D.hoName(q.floor, q.line), side = !ho ? '' : c.way?.l.includes(ho) ? '왼쪽' : c.way?.r.includes(ho) ? '오른쪽' : ''; set({ lift: { ...get().lift, here: c.f, target: null, open: false } }); if (side) toast(`${this.rider.dest ? '배달할 집' : '고른 세대'} ${ho}는 내려서 ${side}이에요`, 7000);
  }
  hint() {
    let b = null, bd = 1e9; if (get().view === 'walk' && !this.busy) for (const i of this.items) { const aim = i.aim?.(), [tx, , tz] = aim || i.p, dx = tx - this.p.x, dz = tz - this.p.z, l = Math.hypot(dx, dz), d = Math.hypot(i.p[0] - this.p.x, i.p[2] - this.p.z); if (d > (i.r || 1.7) || Math.abs(i.p[1] - this.p.y) > 1.6) continue; const f = l < 0.4 ? 1 : (dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw)) / l, q = d - f * 0.9 + (i.low || 0); if (f > (aim ? 0.2 : d < 1 ? -2 : -0.35) && q < bd) { bd = q; b = i; } } // aim: 그쪽을 바라볼 때만 안내한다, low: 다른 할 일이 없을 때만 안내한다
    const t = b ? (typeof b.text === 'function' ? b.text(this.p) : b.text) : null, still = !!b?.wait?.(); this.hot = still ? null : b; if (t !== get().hint || still !== get().still) set({ hint: t, still }); // still: 기다리는 중이라 누를 것이 없다
  }
  // ── 미니맵 ──
  minimap() {
    const cv = this.map; this.boxes = [cv?.parentElement, document.querySelector('.low')].filter(Boolean).map((e) => { const B = e.getBoundingClientRect(); return [B.x + B.width / 2, B.y + B.height / 2, B.width, B.height]; }); if (!cv) return; const a = this.area, c = this.core, P = this.plans, out = /drone|win/.test(get().view); let pl;
    if (out || a === 'site') pl = !out && get().where.startsWith('왕숙역') ? (P.way ||= wayPlan()) : P.site; else if (a === 'park') pl = this.p.y < MIDB ? (P.b2 ||= parkPlan(-2)) : (P.b1 ||= parkPlan(-1)); else if (a === 'club') pl = P.club ||= clubPlan(); else if (this.unit && (a === 'unit' || a === 'sky' || get().view === 'top')) pl = P.unit; else if (a === 'car' && c.lift.st === 'moving') pl = P.core || P.site; else pl = P.core ||= corePlan(c);
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = W / (cv.clientWidth || 230), m = pl.fit ? 14 : 0, s = Math.min((W - m) / pl.cv.width, (H - m) / pl.cv.height), ox = (W - pl.cv.width * s) / 2, oy = (H - pl.cv.height * s) / 2, [x, y, r] = pl.at(this.p.x, this.p.z, this.yaw); this.chart = { pl, ox, oy, s, k };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(pl.cv, ox, oy, pl.cv.width * s, pl.cv.height * s); const px = ox + x * s, py = oy + y * s, q = pl === P.core && this.home(), mine = q && D.hoName(q.floor, q.line); for (const [t, nx, ny, small, al] of pl.names) if (!small || k < 2.6) { const tx = ox + nx * s, ty = oy + ny * s, hit = !al && Math.abs(tx - px) < 21 * k && Math.abs(ty - py) < 11 * k; text(g, t, tx, hit ? py + (ty > py ? 14 : -14) * k : ty, (small ? 8.6 : 10.4) * k, t === mine ? '#1f6a55' : undefined, al); } if (pl === P.site && get().snow) { const [u, v] = pl.at(...D.LAWN.c, 0), a = ox + u * s, b = oy + v * s; g.fillStyle = '#1d6844'; g.beginPath(); g.moveTo(a, b - 9 * k); g.lineTo(a + 6 * k, b + 5 * k); g.lineTo(a - 6 * k, b + 5 * k); g.fill(); g.fillStyle = '#f2b632'; g.beginPath(); g.arc(a, b - 9 * k, 2.4 * k, 0, 7); g.fill(); } if (pl === P.site) for (const m of this.mods) for (const [mx, mz] of m.marks?.() || []) { const [u, v] = pl.at(mx, mz, 0); g.beginPath(); g.arc(ox + u * s, oy + v * s, 3.6 * k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.7 * k; g.strokeStyle = '#2f9a78'; g.stroke(); } for (const m of this.mods) for (const [mx, mz] of m.dots?.(pl === P.site ? 'site' : a) || []) { const [u, v] = pl.at(mx, mz, 0); g.beginPath(); g.arc(ox + u * s, oy + v * s, 3.5 * k, 0, 7); g.fillStyle = '#e2674a'; g.fill(); g.lineWidth = 1.4 * k; g.strokeStyle = '#fff'; g.stroke(); } this.dot(g, px, py, r, k); // 점에 가려지는 글자는 위나 아래로 비킨다
    if (pl.name !== get().mapName) set({ mapName: pl.name });
  }
  // 미니맵을 누르면: 세대 평면도에서는 그 방으로, 단지 배치도에서는 가장 가까운 공동현관이나 광장으로 간다
  tapMap(e) {
    const C = this.chart, s = get(), B = e.target.getBoundingClientRect(), P = this.plans; if (!C || this.busy || this.hold || s.fade || s.ox?.on || !/walk|drone/.test(s.view)) return; const u = (e.clientX - B.x) * C.k, v = (e.clientY - B.y) * C.k, far = (x, z) => { const [a, b] = C.pl.at(x, z, 0); return Math.hypot(C.ox + a * C.s - u, C.oy + b * C.s - v); }, first = (l) => l.sort((a, b) => a[1] - b[1])[0][0];
    if (C.pl === P.unit && this.area === 'unit') { const n = first(['현관', '거실', '주방', '안방', '침실1', '침실2'].map((q) => { const o = this.unit.spawn(q); return [q, far(o.x, o.z)]; })); this.goal = null; this.sit(n); }
    else if (C.pl === P.site) { const q = first([...['gate', 'plaza', 'play'].map((n) => [n, far(D.SPOTS[n][1], D.SPOTS[n][2])]), ...this.doors.map((d) => [d, far(d.x, d.z)])]); if (typeof q === 'string') return this.go(q); this.from = q; this.go('out'); }
  }
  dot(g, x, y, a, k) { g.save(); g.translate(x, y); g.rotate(a); const q = g.createRadialGradient(0, 0, 2 * k, 0, 0, 30 * k); q.addColorStop(0, 'rgba(47,111,94,.62)'); q.addColorStop(1, 'rgba(47,111,94,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 30 * k, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); g.fill(); g.beginPath(); g.arc(0, 0, 5.4 * k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(0, 0, 3.9 * k, 0, 7); g.fillStyle = '#2f6f5e'; g.fill(); g.restore(); }
  // ── 반복 ──
  loop() {
    requestAnimationFrame(this.loop); const t = performance.now(), dt = Math.min(0.05, Math.max(0.001, (t - this.clock) / 1000)); this.clock = t; this.t += dt; U.time.value = this.t; this.frame(dt);
    this.slow = this.slow * 0.97 + dt * 0.03; if (this.t > 6 && this.slow > 0.03 && this.pr > (LOW ? 0.8 : 1)) { const min = LOW ? 0.8 : 1; this.pr = Math.max(min, this.pr - 0.25); this.r.setPixelRatio(this.pr); this.lay(); this.slow = 0.016; if (this.pr === min) count(`slow:${this.gpu}`); }
  }
  frame(dt) {
    const s = get(), play = s.screen === 'play', c = this.core, rode = c.tick(dt, this.p); if (rode) { this.p.y += rode; this.vis += rode; if (this.safe) this.safe.y += rode; }
    if (this.area === 'car' && (c.lift.st === 'moving' || s.lift.open)) { if (c.lift.st === 'moving') U.fy.value = c.lift.y; if (!this.pts.size && !this.keys.size && !this.joy.x && !this.joy.y) { const h = heading(c.w, ...c.lp.n), q = 1 - Math.exp(-1.6 * dt); this.yaw = turn(this.yaw + turn(h - this.yaw) * q); this.face = turn(this.face + turn(h - this.face) * q); } }
    if (this.play) this.train(dt); else if (this.round) this.round.tick(dt); else if (this.fun) this.fun.tick(dt); else if (play && s.view === 'walk') this.walk(dt); else this.pose(false); this.unit?.tick(dt, this.p); this.club.tick(dt, this.p, this.play); for (const m of this.mods) m.frame?.(dt, this.p); this.locate(); this.camera(dt); this.hint(); { const v = this.area === 'site' ? (this.away ? this.station : this.site).shine(this.p.x, this.p.z) : 0; this.rider.inside ? U.glow.value.setRGB(0.62, 0.57, 0.5) : U.glow.value.setRGB(0.24 + 0.72 * v, 0.21 + 0.54 * v, 0.17 + 0.33 * v).multiplyScalar(U.night.value); } const px = (U.px.value = (this.h * this.pr) / (2 * Math.tan((this.cam.fov * rad) / 2))), near = play && this.area === 'site' && (s.view === 'walk' || (s.view === 'fun' && this.fun !== this.photo)); this.snow.tick(dt, this.cam, px, s.view === 'drone', this.p, near); this.seol.tick(dt, this.p, near, this.cam); if (this.seol.nod && s.view === 'walk' && !this.pets.on) this.actor.bow(this.seol.nod); // 단체 사진을 찍는 동안에는 산타가 말을 걸지 않고 카메라를 본다
    { const { x, z } = this.p, Z = this.sky.zone, out = play && s.view === 'walk' && this.area === 'site' && (z > (this.away ? 78 : 86) || x < -119); this.away = out; { const k = s.view === 'walk' ? THREE.MathUtils.smoothstep(z, 84, 260) : 0; this.hills.position.set(x * k, 0, z * k); } { const far = out && z > 300, q = far || s.year !== null || s.eye === 'station'; this.near.visible = this.years.whole && !far; this.snow.far(q); this.seol.far(q); this.snow.flakes.visible = !(out && this.station.under(x, z)); } if (s.year !== null || s.eye === 'station') { this.hills.position.set(-170, 0, 175); this.hills.scale.setScalar(1.7); } else this.hills.scale.setScalar(1); if (s.year === null && !s.eye && (out ? Math.hypot(x - Z[0], z - Z[2]) > 42 : Z[0] || Z[2] !== 2)) out ? this.sky.cast(x, z) : this.sky.cast(); this.station.tick(dt, this.p, /drone|win/.test(s.view) || /unit|sky|hall/.test(this.area)); this.road.life.visible = s.year === null; { const o = this.street.root, k = this.around.rest; o.visible = k > 0.01 && (s.opt.around || (this.area === 'site' && s.view === 'walk')); o.position.y = (k - 1) * 20; } this.road.tick(dt, play && s.view === 'walk' && this.area === 'site' ? this.p : null, this.showOut && !this.cut, this.crash); } // away: 단지를 벗어나 왕숙역 쪽을 걷는 중. 해 그림자와 먼 산이 따라온다
    const drone = s.view === 'drone', win = s.view === 'win', topv = s.view === 'top' && !!this.unit, sh = this.r.shadowMap.needsUpdate; this.around.names(this.cam, this.w, this.h, play && ((drone && !s.sun && !s.care) || win), { hide: s.eye && EYES[s.eye].name, year: s.year !== null, top: 60, b: (this.pad.b || 90) + 12, r: this.pad.r || 0, boxes: this.boxes || [] }, drone ? this.tags.children : [], win ? this.win : null); if (win) this.actor.root.visible = false; this.tags.visible = drone && !(s.care?.at >= 0); if (drone) this.actor.root.visible = play && this.area === 'site'; if (topv) { this.actor.root.visible = !s.fit; for (const l of this.unit.tags) l.visible = !s.fit; }
    this.unit?.lid(!topv); c.root && (c.root.visible = !topv && this.years.whole); this.sky.mesh.visible = !topv && !this.cut; this.scene.background = topv || this.cut ? (this.plain ||= new THREE.Color('#eceeea')) : null; c.cut(this.cut); if (this.cut) this.park.root.visible = false; if (this.unit) this.unit.root.visible = !this.cut && !(this.unit.sky && drone) && this.years.whole; this.towers.lounge(!this.unit?.sky || drone); // 뒷벽 밖에서 볼 때는 칸 뒤에 있는 것들이 끼어들지 않게 모두 숨긴다
    if (this.round?.paint()) return; // 스크린골프 화면 속에 들어가 있으면 코스만 그린다
    this.fun?.snap?.();
    const showOut = this.showOut && !this.cut; this.out.visible = sh || showOut; if (sh) this.r.shadowMap.needsUpdate = true;
    const F = this.scene.fog, far = topv ? 1e4 : drone ? Math.max(0, this.orb.d - 250) * 1.3 : 0; F.near += far; F.far += far; this.fun?.draw ? this.fun.draw() : this.r.render(this.scene, this.cam); if (sh && !showOut) { this.out.visible = false; this.r.render(this.scene, this.cam); } F.near -= far; F.far -= far; if (s.fit) this.own.draw(); // 위에서는 멀리 떨어져 보니 안개를 걷는다
    this.gleam(dt); if (((this.fc = (this.fc || 0) + 1) & 3) === 0) this.minimap();
  }
  // ── 화면에서 부르는 동작 ──
  // 설계 공모 당선작을 보고 그린 건물을 당선작 그림과 비슷한 쪽에서 본다
  async eye(k) { this.sunny.close(); this.care.close(); const { view: q, text } = EYES[k]; await this.setView('drone'); set({ eye: k }); this.around.show(true); this.sky.cast(q.x, q.z, 110); this.orb.to = { ...q, d: q.d * (this.cam.aspect < 0.9 ? 1.45 : 1), az: this.orb.az + turn(q.az - this.orb.az) }; toast(text, 8000); }
  async setView(v) { this.years.close(); if (get().eye) { set({ eye: null }); this.around.show(get().opt.around); this.sky.cast(); } if (this.fun) { const o = this.fun.out?.(); this.drop(); set({ view: 'walk' }); if (o) this.place(...o); if (v === 'walk') return; } if (this.round) { const [at, to] = this.round.out, [x, z] = CLUB.toWorld(...at); this.drop(); set({ view: 'walk' }); this.place(x, CLUB.Y, z, heading(CLUB.W, ...to)); if (v === 'walk') return; } if (this.play) { const { out, P } = this.play, [x, z] = CLUB.toWorld(...out); this.drop(); set({ view: 'walk' }); this.place(x, CLUB.Y, z, heading(CLUB.W, 0, P.dir)); if (v === 'walk') return; } if (v === 'win') return this.look(); if (v === 'top' && (!this.unit || this.unit.sky)) await this.go('거실'); if (v === 'top' && (!this.unit || this.unit.sky)) return; if (v === 'drone') { this.orb.t.set(0, 27, 0); this.orb.d = Math.min(this.orb.d, 330); this.orb.to = null; } if (v === 'top') Object.assign(this.top, { zoom: 1, x: 0, y: 0, w: 0, d: 0 }); set({ view: v }); this.locate(true); if (v === 'walk') this.dodge(); }
  // 창밖 보기. 이름이 없으면 지금 있는 방의 창, sel이 없으면 지금 있는 세대(밖에 있으면 고른 세대)
  async look(n, sel) {
    if (n && this.win?.tele && get().view === 'win') return this.spy(n);
    const u = this.unit, here = this.inU && u && (!sel || (u.info.dong === sel.dong && u.info.line === sel.line && u.floor === sel.floor)), at = n || (here && u.room(this.p) === '안방' ? '안방' : '거실');
    if (!here) return this.go('거실', sel || this.chosen, at); if (this.busy) return; if (get().view === 'win') return this.stand(at); this.busy = true; this.goal = null; set({ fade: true }); await wait(240); try { this.stand(at); } finally { this.busy = false; set({ fade: false }); }
  }
  // 옵션 보러 가기: 세대 안이면 그 자리에서, 밖이면 고른 세대로 들어가 옵션이 잘 보이는 곳에 선다
  async see(id) {
    if (id === 'around') return this.look(); if (!this.inU || !this.unit) return this.go(id, this.chosen); if (this.busy) return; this.busy = true; this.goal = null; set({ fade: true }); await wait(240); try { set({ view: 'walk' }); this.sit(id); } finally { this.busy = false; set({ fade: false }); }
  }
  get chosen() { return { ...get().sel, ...get().inUnit }; } // 들어가 있거나 문을 열어 둔 세대, 없으면 고른 세대
  dodge() { // 새로 놓인 가구 속에 서 있으면 그 방의 가장 가까운 빈자리로 비켜선다. 밀어내기만 하면 벽 너머로 나갈 수 있다
    const { p, unit: u } = this, { r, h } = this.actor.c, S = this.spaces(), hit = (x, z) => push(S, { x, y: p.y, z }, r, h); if (this.area !== 'unit' || !hit(p.x, p.z)) return;
    const q = vacant(u.env().rooms, u.room(p), ...u.local(p.x, p.z), r, (a, b) => hit(...u.world(a, b))); if (q) [p.x, p.z] = u.world(q[0], q[1]);
  }
  widest(a) { // 내 가구가 코앞을 가리면 가장 트인 쪽을 본다
    const { x, y, z } = this.p, S = this.spaces(), ray = (b) => { let d = 0.2; while (d < 3 && !blocked(S, x + Math.sin(b) * d, y + 1.4, z - Math.cos(b) * d, 0.05)) d += 0.1; return d; }, far = (b) => ray(b - 0.4) + ray(b) + ray(b + 0.4); if (far(a) > 4) return a;
    return [...Array(16).keys()].map((i) => a + (i * Math.PI) / 8).reduce((m, b) => (far(b) > far(m) + 0.3 ? b : m), a);
  }
  sit(n) { const q = this.unit.spawn(n); this.place(q.x, q.y, q.z, q.yaw, q.pitch); this.dodge(); if (q.pitch == null && this.unit.own.length) this.yaw = this.face = this.widest(q.yaw); if (q.pitch != null) { set({ fp: true }); this.locate(true); } }
  stand(n) { // 창가에 선다. 창만 바꿀 때는 보던 높이와 시야각을 그대로 둔다
    const keep = get().view === 'win', w = (this.win = this.unit.view(n)), tilt = keep ? this.pitch : clamp(-w.eye[1] * 0.0026, -0.2, -0.03); set({ view: 'win' }); this.place(w.x, this.unit.y, w.z, w.yaw); this.pitch = tilt; this.aim = null; if (!keep) this.wv = this.wf = Math.min(76, this.wmax() * 0.92); if (w.tele) { this.wv = this.wf = get().snow ? 34 : 30; this.spy(w.aims[0][0]); this.yaw = this.aim; this.pitch = this.tip; } this.wide(this.wf);
  }
  wmax() { return Math.min(100, (2 * Math.atan(this.cam.aspect * 1.035)) / rad); } // 가로 시야각 상한: 세로가 92도를 넘으면 위아래가 늘어나 보인다
  spy(n) { const w = this.win, q = w.aims.find((k) => k[0] === n); w.n = n; this.aim = q[1]; this.tip = q[2]; this.wide(this.wf); } // 망원경으로 고른 곳을 겨냥한다
  wide(v) { const T = this.win.tele, min = T ? 6 : 24, max = T ? 34 : Math.round(this.wmax()), q = get().win, n = this.win.n, list = T ? this.win.aims.map((k) => k[0]) : this.unit.views().map((k) => k.n), fov = Math.round((this.wf = clamp(v, min, max))); if (q?.n !== n || q.fov !== fov || q.max !== max || q.list.join() !== list.join()) set({ win: { n, list, fov, max, min, tele: T } }); }
  turnTo(k) { this.aim = this.win.yaw + k * clamp(Math.abs(this.win.lim[+(k > 0)]) - (this.wf * rad) / 2, 0.5, 1.1); } // -1 왼쪽, 0 정면, 1 오른쪽. 화면 끝이 창틀에 닿는 데까지 돌린다
  // where: 단지 지점(gate·plaza·play) / gym / golf / b1 / b2 / lobby / 세대 방 이름
  async go(where, sel = get().sel, win) { // win: 창 이름을 주면 그 창가에 서서 바깥을 본다
    if (this.busy) return; this.busy = true; this.goal = null; set({ fade: true, tour: false, sel, lift: { ...get().lift, in: false, open: false, moving: false, target: null } }); await wait(260);
    try {
      this.drop(); this.rider.warp(where); this.years.close(); this.core.reset(); sound.hum(0); const id = sel.line ? D.unitInfo(sel.dong, sel.line).core.id : 1;
      if (D.SPOTS[where]) { this.closeUnit(); this.area = 'site'; this.spot(where); }
      else if (where === 'out') { const { x, z } = this.from || this.p, q = this.doors.map((d) => [Math.hypot(d.x - x, d.z - z), d]).sort((a, b) => a[0] - b[0])[0][1], e = entry(q.dong, q.id, 1, 2.6); this.from = null; this.closeUnit(); this.area = 'site'; this.core.show(q.dong, q.id, 1); this.place(e.x, 0, e.z, e.yaw + Math.PI); } // 지금 있는 건물의 공동현관 앞으로
      else if (where === 'gym' || where === 'golf') { const [at, to] = where === 'gym' ? [CLUB.START, CLUB.START_DIR] : [CLUB.BACK, [0, 1]], [x, z] = CLUB.toWorld(...at); this.closeUnit(); this.area = 'club'; this.place(x, CLUB.Y, z, heading(CLUB.W, ...to)); }
      else if (where === 'b1' || where === 'b2') { const f = where === 'b1' ? -1 : -2, e = entry(sel.dong, id, f, id === 1 ? 4.6 : 3.4); this.closeUnit(); this.area = 'park'; this.core.show(sel.dong, id, f); this.place(e.x, e.y, e.z, e.yaw); }
      else if (where === 'lobby') { const e = entry(sel.dong, id, 1, -1.55); this.closeUnit(); this.area = 'hall'; this.core.show(sel.dong, id, 1); const [lx, , lz] = this.core.front(1.0), [x, z] = id === 1 ? [e.x + (lx - e.x) * 0.34, e.z + (lz - e.z) * 0.34] : D.toWorld(this.core.w, this.core.c.u + (this.core.c.flip ? -0.1 : 0.1), -8.35); this.place(x, e.y, z, Math.atan2(lx - x, -(lz - z))); }
      else if (this.mods.some((m) => m.go?.[where])) await this.mods.find((m) => m.go?.[where]).go[where](sel);
      else { if (!sel.line) throw new Error('이 층에는 고른 타입의 세대가 없어요'); this.core.show(sel.dong, id, sel.floor); this.openUnit(sel.dong, sel.line, sel.floor); this.area = 'unit'; win ? this.stand(win) : this.sit(where); }
      if (!win) set({ view: 'walk' }); this.locate(true); await wait(60);
    } catch (e) { console.error(e); toast(e.message); } finally { this.busy = false; set({ fade: false }); }
  }
  pickFloor(f) { this.core.pick(f); }
  // ── 헬스장 박자 놀이 (규칙은 beat.js, 자리는 data/club.js) ──
  async exercise(k, at = CLUB.PLAY[k]?.at, out = CLUB.PLAY[k]?.out) {
    if (this.busy) return; if (k === 'golf') return this.golf(); this.busy = true; this.goal = null; set({ fade: true }); await wait(240);
    try { const P = CLUB.PLAY[k], [x, z] = CLUB.toWorld(...at); this.play = { k, at, out, P }; this.p.set(x, CLUB.Y, z); this.yaw = this.face = heading(CLUB.W, 0, P.dir); this.vis = CLUB.Y + P.up; set({ view: 'gym', toast: '', help: false }); this.again(); this.locate(true); } finally { this.busy = false; set({ fade: false }); }
  }
  async golf(G) { // 스크린골프. 골프연습장과 퍼팅존은 자기 판(G)을 넘긴다. 한 번 만들면 계속 쓴다
    this.busy = true; this.goal = null; set({ fade: true, toast: '', help: false }); await wait(260); try { this.round = G || (this.links ||= new Round(this)); set({ view: 'golf' }); this.round.start(); this.locate(true); await wait(80); } catch (e) { console.error(e); this.drop(); set({ view: 'walk' }); toast('지금은 열 수 없어요'); } finally { this.busy = false; set({ fade: false }); }
  }
  again() { const G = this.play; Object.assign(G, { old: records()[G.k] || 0, q: fresh(G.k === 'aero'), v: 0, f: 1, move: MOVES[0][0], ok: false, end: false, wob: 0, sp: 0, ph: 0, x: 0, tx: 0, te: 9, way: 0, kind: 'jack', set: null, cam: 0, sg: 1, mid: 0 }); set({ gym: { k: G.k, n: 0, miss: 0, end: false, first: false, best: G.old, goal: this.rec.next(G.k, 0, G.old), rank: null, say: '준비!', id: 0, cue: cue(0) } }); }
  // 놀이 한 판을 연다. f의 모양은 play/index.js에 적었다
  async begin(f) {
    if (this.busy) return; this.busy = true; this.goal = null; set({ fade: true, toast: '', help: false }); await wait(240);
    try { this.fun = f; set({ view: 'fun' }); await f.start?.(); this.locate(true); } catch (e) { console.error(e); this.drop(); set({ view: 'walk' }); toast('지금은 열 수 없어요'); } finally { this.busy = false; set({ fade: false }); }
  }
  drop() { if (this.fun) { const f = this.fun; this.fun = null; f.stop?.(); set({ fun: null }); } if (this.round) { this.round.stop(); this.round = null; set({ golf: null }); } if (this.play) { if (!this.play.end) this.rec.log(this.play.k, this.play.q.n); this.play = null; this.club.rest(); this.actor.band.visible = false; set({ gym: null }); } }
  still() { const s = get(); return this.busy || s.notice || !!s.recs || !!s.paper || s.pets || s.pop || (this.loose && s.panel); } // 메뉴나 안내가 화면을 덮으면 박자를 멈춘다
  beat(way = 0) { const G = this.play; if (!G || G.end || this.still()) return; const off = Math.abs(G.q.left), ok = press(G.q, way); if (ok !== undefined) this.judge(ok, off < 0.07, way); } // way: 에어로빅에서 누른 쪽
  judge(ok, sharp, way) {
    const G = this.play, { n, miss } = G.q, c = n + miss, aero = G.k === 'aero', wrong = aero && way !== undefined && way !== cue(c - 1), up = aero ? c % 8 === 0 : ok && n % STEP === 0, end = miss >= LIVES, first = end && n > G.old; G.ok = ok; G.end = end; if (ok) { sound.hit(n, G.k === 'lift'); navigator.vibrate?.(12); } else { sound.miss(); G.wob = 1; }
    if (aero && way !== undefined) Object.assign(G, { way, te: 0, kind: way ? part(c - 1)[1] : 'jack', tx: wrong ? spot(c - 1) + way : spot(c) }); // 다른 쪽을 누르면 나 혼자 그쪽으로 간다
    if (ok && n > G.old) try { localStorage.setItem('wangsuk-gym', JSON.stringify({ ...records(), [G.k]: n })); } catch { /* 저장을 막아 둔 브라우저 */ } // 도중에 끝내도 최고 기록은 남는다
    const top = ok && this.rec.passed(G.k, n), mine = ok && G.old > 4 && n === G.old + 1; if (top || mine) sound.chime(true);
    set({ gym: { ...get().gym, n, miss, end, first, best: Math.max(n, G.old), goal: this.rec.next(G.k, n, G.old), rank: end ? this.rec.log(G.k, n) : null, id: c, cue: cue(c), say: end ? '' : top ? '단지 1등을 넘었어요!' : mine ? '내 기록을 깼어요!' : wrong ? '방향이 달라요' : !ok ? '놓쳤어요' : aero && up ? `${part(c)[0]}!` : aero && c % 8 === 4 ? '반대로!' : up ? (G.k === 'gx' ? `${MOVES[(n / STEP) % 3][1]}!` : G.k === 'lift' && n <= STEP * 3 ? '원판 추가!' : gap(n) < gap(n - 1) ? '빨라져요!' : '대단해요!') : sharp ? '딱!' : '좋아요' } });
  }
  // 에어로빅: 음악과 강사·회원은 정해진 박자로 가고, 나는 버튼을 누를 때 움직인다
  dance(dt) {
    const G = this.play, q = G.q, a = this.actor, o = a.root, ease = (k) => 1 - Math.exp(-k * dt), go = !G.end && !this.still(); if (go && flow(q, dt) === false) this.judge(false);
    const [i, to] = pulse(q), near = to < 0.1; if (go && to < q.len / 2 && G.set !== i) { G.set = i; sound.groove(i, Math.max(0, to), q.len); }
    if (!G.end) { G.cam = this.calm ? 0 : (Math.max(0, to < q.len * 0.6 ? i : i - 1) >> 3) & 1; G.sg = G.P.see[G.cam][1] < 0 ? 1 : -1; Object.assign(G, { i: near ? i : i - 1, e: near ? 0.1 - to : 0.1 + q.len - to, len: q.len }); } else G.e = 9; G.b = 0.5 + 0.5 * Math.cos((go ? to / q.len : this.t * 0.9) * 4 * Math.PI); // 화면에서 왼쪽을 누르면 늘 화면 왼쪽으로 가게, 카메라가 앞으로 돌면 좌우를 뒤집는다
    const step = CLUB.PACE * G.sg, [k] = sway((G.te += dt) + 0.04, q.len), all = G.i < 0 ? 0 : spot(G.i) + cue(G.i) * sway(G.e, q.len)[1]; G.x += (G.tx - G.x) * ease(12); G.mid += (all * step * 0.6 - G.mid) * ease(9);
    const [dx, dz] = D.toWorld({ x: 0, z: 0, r: CLUB.W.r }, G.x * step, 0); o.position.set(this.p.x + dx, this.vis, this.p.z + dz); o.rotation.set(0, Math.PI - this.face, (G.wob *= 1 - ease(5)) * Math.sin(this.t * 34) * 0.07); a.band.visible = true; a.act(G.kind, k, G.way * G.sg * G.P.dir, this.t, G.b);
    this.rim(cue(q.n + q.miss), 1.1);
  }
  rim(on, big) { const G = this.play, t = G.q.left / G.q.len, p = clamp(t, 0, 1); for (const w in this.rings) if (this.rings[w]) { this.rings[w].style.transform = `scale(${1 + big * p})`; this.rings[w].style.opacity = G.end || t > 1 || +w !== on ? 0 : 1 - 0.7 * p; } } // 줄어드는 고리
  train(dt) {
    if (this.play.k === 'aero') return this.dance(dt); const G = this.play, q = G.q, a = this.actor, o = a.root, was = q.left, S = THREE.MathUtils.smoothstep, ease = (k) => 1 - Math.exp(-k * dt);
    if (!G.end && !this.still()) { const r = flow(q, dt); if (was > 0 && q.left <= 0) sound.tick(true); else if (was > q.len / 2 && q.left <= q.len / 2) sound.tick(false); if (r === false) this.judge(false); }
    const c = q.n + q.miss, lv = Math.floor(q.n / STEP), t = q.left / q.len, p = clamp(t, 0, 1), up = G.end ? 0 : Math.max(S(1 - p, 0.5, 1), c && G.ok ? S(p, 0.55, 0.95) : 0); G.v += (up - G.v) * ease(22); if (p < 0.6) { G.f = c % 2 ? 1 : -1; G.move = MOVES[lv % 3][0]; } // 동작과 좌우는 준비 자세를 지날 때 바꾼다
    o.position.set(this.p.x, this.vis, this.p.z); o.rotation.set(0, Math.PI - this.face, (G.wob *= 1 - ease(5)) * Math.sin(this.t * 34) * 0.07);
    if (G.k === 'run') { const w = (2 * Math.PI) / q.len, on = G.end ? 0 : 1; G.sp += (on - G.sp) * ease(3); const h = Math.floor(G.ph / Math.PI); G.ph += dt * w * G.sp + (on && c ? turn(Math.PI / 2 - t * 2 * Math.PI - G.ph) * ease(5) : 0); if (Math.floor(G.ph / Math.PI) > h && G.sp > 0.3) sound.step(); a.move(G.ph, G.sp * clamp(0.55 + 0.36 * (1.4 / q.len - 1), 0, 1), false, this.t); this.club.belt(G.at[0], dt * w * G.sp * 0.5); } // 발이 박자에 맞게 닿는다
    else { a.act(G.k === 'lift' ? 'lift' : G.move, G.v, G.f, this.t); if (G.k === 'lift') this.club.hold(a, lv + 1); }
    this.rim(0, 1.5);
  }
  closeDoor() { this.core.close(); }
}
