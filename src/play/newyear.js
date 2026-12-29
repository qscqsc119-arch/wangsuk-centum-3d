// 새해 카운트다운: 12월 31일 밤 11시부터 알리고, 마지막 10초를 크게 세고, 0시에 단지 위로 불꽃을 터뜨린다. 때와 순서는 data/newyear.js, 불꽃은 world/firework.js, 화면은 NewYear.jsx
// 주소 끝에 ?ny를 붙여 열면 그 화면에서만 40초 뒤가 0시가 되어 미리 볼 수 있다
import { get, set } from '../store.js';
import { sound } from '../sound.js';
import { AREAS } from '../data/meet.js';
import { LAWN } from '../data/site.js';
import { at } from '../data/tree.js';
import { HI, LAST, RISE, SHELLS, SHOW, SKY, ZERO, near, when } from '../data/newyear.js';
import { buildFire } from '../world/firework.js';

const { abs, exp, atan2, sin, cos, hypot, min, ceil, random } = Math, turn = (a) => atan2(sin(a), cos(a)), DAY = 864e5;
export default class NewYear {
  constructor(sim) { const try_ = new URLSearchParams(location.search).has('ny'); Object.assign(this, { sim, at: try_ ? Date.now() + 40000 : ZERO, timed: try_, last: '', off: false, dark: 0, gaze: 0, hop: 0, was: null }); sim.ny = this; }
  now() { return this.sim.ox.now(); } // 시계 맞추기는 OX 퀴즈의 것을 함께 쓴다
  get loud() { return this.t > -LAST && this.t < SHOW; } // 이때는 캐럴을 멈춘다
  go = { ny: () => { const S = this.sim, [x, z] = at(17.6 + random() * 5, random() * 5.5 - 0.7); S.closeUnit(); S.area = 'site'; S.place(x, 0, z, atan2(LAWN.c[0] - x, z - LAWN.c[1]), 0.33); } };
  // 왼쪽(옆 -0.7 아래)에는 가로등이 있어 뒤 카메라와 불꽃 글자를 가린다
  close() { this.off = true; }
  look() { this.gaze = 3; } // 불꽃이 터지는 하늘을 올려다본다
  hello() { this.sim.meet?.say(8); }

  frame(dt, p) {
    const s = get(), S = this.sim, now = this.now(), f = when(now, this.at); if (!this.timed && abs(this.at - now) < DAY) { this.timed = true; S.ox.clock(); }
    if (!f || s.screen !== 'play') { if (s.ny) set({ ny: null }); if (this.lit) this.end(); this.t = undefined; this.was = null; return; } const t = (this.t = f.t), site = S.area === 'site', on = site && s.view === 'walk' && near(p.x, p.z);
    if (this.dark < (f.ph === 'wait' ? 1 : 2)) { this.dark = f.ph === 'wait' ? 1 : 2; if (s.time !== 'night') S.setTime('night'); } // 알리기 시작할 때와 마지막 10초에 한 번씩 밤으로 바꾼다. 그 사이에는 고른 시간대를 그대로 둔다
    const sec = ceil(f.left), big = f.ph !== 'wait' && t < HI, fresh = this.was !== null && t > this.was && t - this.was < 1; // fresh: 이어서 보고 있는지. 방금 들어왔으면 지나간 소리는 내지 않는다
    if (f.ph === 'last' && sec !== this.sec) sound.count(sec); this.sec = sec;
    if (fresh && this.was < 0 && t >= 0) { sound.gong(); sound.bells(); sound.clap(3); this.hop = 3; this.look(); }
    if (this.hop > 0 && S.ground && s.view === 'walk') { this.hop--; S.jump(); }
    if (t >= 0 && /win|drone/.test(s.view) && this.view !== s.view) this.look(); this.view = s.view; // 불꽃놀이 중에 창가에 서거나 드론뷰를 열면 하늘 쪽을 보여 준다
    if (t > -20) this.burn(t, fresh); // 첫 불꽃보다 미리 만들어 둬야 0시에 화면이 멈칫하지 않는다
    if (this.gaze > 0) this.tilt(dt, s.view);
    let here = +on; for (const q of S.meet?.peers.values() || []) here += !q.gone && AREAS[q.s[1]] === 'site' && near(q.s[2], q.s[4]); if (on) this.off = false;
    const key = [f.ph, f.ph === 'show' ? big : sec, on, here, this.off].join(); if (key !== this.last || !s.ny) { this.last = key; set({ ny: { ph: f.ph, left: sec, big, on, here, off: this.off } }); } this.was = t;
  }
  // 불꽃과 그 빛, 소리. 소리는 빛보다 먼 만큼 늦게 온다
  burn(t, fresh) {
    const S = this.sim, { cam, sky } = S, px = (S.h * S.pr) / (2 * Math.tan((cam.fov * Math.PI) / 360)), F = (this.fire ||= buildFire()); if (!this.lit) { this.lit = F.root; S.out.add(F.root); } const c = F.tick(t, cam, S.w * S.pr, S.h * S.pr, px), k = S.calm ? 0 : 0.8, m = min(1, 1.5 / (0.001 + c.r + c.g + c.b)); // 여러 개가 겹쳐도 눈부시게 번쩍이지 않게 막는다
    sky.hemi.color.set(sky.t.sky); sky.hemi.color.r += c.r * k * m; sky.hemi.color.g += c.g * k * m; sky.hemi.color.b += c.b * k * m;
    if (!fresh) return; const inn = /unit|sky|hall|car/.test(S.area) ? 0.4 : S.area === 'site' ? 1 : 0.12; for (const q of SHELLS) { if (q.t - RISE > t) break; const far = hypot(q.p[0] - cam.position.x, q.p[1] - cam.position.y, q.p[2] - cam.position.z), v = inn * min(1, 110 / far), hit = (d) => this.was < q.t + d && t >= q.t + d; if (q.k !== 7 && hit(-RISE)) sound.rise(v * 0.5); if (hit(0)) sound.boom(v * (q.k === 7 ? 0.35 : q.k === 1 ? 1 : 0.75), far / 340, q.k === 1 || q.k === 7); }
  }
  tilt(dt, view) { // 화면을 만지거나 걸으면 멈춘다
    const S = this.sim, e = 1 - exp(-2.4 * dt); this.gaze -= dt; if (S.pts.size || S.axes().some(Boolean)) { this.gaze = 0; return; }
    if (view === 'walk' && S.area === 'site') { S.yaw = turn(S.yaw + turn(atan2(SKY[0] - S.p.x, S.p.z - SKY[1]) - S.yaw) * e); S.pitch += (1 - S.pitch) * e; }
    else if (S.area === 'unit' && (view === 'win' || view === 'walk')) S.pitch += (0.32 - S.pitch) * e;
    else if (view === 'drone') { S.orb.t.y += (88 - S.orb.t.y) * e; S.orb.el += (0.14 - S.orb.el) * e; S.orb.d += (300 - S.orb.d) * e; }
  }
  end() { const { sky } = this.sim; this.lit.removeFromParent(); this.lit = null; sky.hemi.color.set(sky.t.sky); }
}
