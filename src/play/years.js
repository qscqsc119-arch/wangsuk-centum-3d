// 연도별로 보기: 드론뷰에서 해를 고르면 그해까지 생기는 것만 땅에서 올라온다. 해마다의 내용은 data/years.js에 있다
import { MathUtils } from 'three';
import { YEARS, nowAt } from '../data/years.js';
import { get, set } from '../store.js';
import { buildWorks } from '../world/works.js';

const { clamp } = MathUtils;

const FULL = { tower: 1, school: 1, station: 1, rest: 1 }, TALL = 92, HOLD = 3.4; // TALL 땅속으로 내려 두는 깊이(m), HOLD 이어 보기에서 한 해를 보여 주는 시간(초)
export default class Years {
  constructor(sim) { this.sim = sim; sim.years = this; this.v = { ...FULL }; this.to = FULL; this.next = 0; this.busy = false; }
  get whole() { return this.v.tower > 0.985; } // 우리 단지가 다 지어진 모습인지
  async open() {
    this.sim.sunny.close(); this.sim.care.close(); const S = this.sim, tall = S.cam.aspect < 0.9, [W, H] = [innerWidth - (innerHeight <= 560 ? 350 : S.pad.r || 0), innerHeight]; if (get().view !== 'drone' || get().eye) await S.setView('drone'); if (!this.works) { this.works = buildWorks(); S.out.add(this.works.root); }
    S.orb.to = tall ? { x: -175, y: 0, z: 205, d: 514 / (1 - 290 / H), az: -0.74, el: 0.78 } : { x: -200, y: 0, z: 212, d: clamp((1160 * H) / W, 620, 900), az: 0.74, el: 0.6 }; S.around.show(true); if (S.calm) this.pick(nowAt()); else { this.set(0); this.next = S.t + HOLD + 1; set({ tour: true }); } // 단지와 역이 함께 보이는 자리. 세로 화면은 역이 앞, 가로 화면은 역이 왼쪽
  }
  run() { const { year, tour } = get(); if (tour) return set({ tour: false }); this.set((year + 1) % YEARS.length); this.next = this.sim.t + HOLD; set({ tour: true }); } // 다음 해부터 이어 보기. 도는 중에 부르면 멈춘다
  pick(i) { set({ tour: false }); this.set(i); }
  set(i) { set({ year: i }); this.to = YEARS[i]; }
  close() { // 다 지어진 모습으로 되돌린다
    const S = this.sim; if (get().year === null) return; set({ year: null, tour: false }); this.to = FULL; Object.assign(this.v, FULL); this.busy = false; this.apply(); S.around.show(get().opt.around); S.sky.cast(); S.orb.to = { x: 0, y: 27, z: 0, d: 250, az: S.orb.az, el: 0.4 };
  }
  apply() { const S = this.sim, { v } = this; S.towers.root.position.y = (v.tower - 1) * TALL; S.towers.root.visible = v.tower > 0.005; S.around.stage(v.school, v.rest, v.station); S.station.rise(v.station); this.works?.show(v.tower, TALL); for (const t of S.tags.children) t.position.y = t.top * v.tower + 15; }
  frame(dt) {
    const { year, tour } = get(), { v, to } = this; if (year === null) return; let on = false; this.works.tick(dt);
    for (const k in FULL) { const d = (to[k] || 0) - v[k]; if (Math.abs(d) > 0.002) { v[k] += Math.sign(d) * Math.min(Math.abs(d), dt * (0.12 + Math.abs(d)) * 1.5); on = true; } else v[k] += d; }
    if (on) { this.apply(); this.next = Math.max(this.next, this.sim.t + 1.8); } else if (this.busy) this.sim.sky.cast(-170, 175, 470); this.busy = on; // 다 올라온 뒤에 그림자를 다시 그린다
    if (tour && !this.sim.still() && this.sim.t > this.next && !on) { if (year < YEARS.length - 1) { this.set(year + 1); this.next = this.sim.t + HOLD; } else set({ tour: false }); }
  }
}
