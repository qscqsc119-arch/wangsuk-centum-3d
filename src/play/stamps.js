// 단지 한 바퀴 도장 모으기. 자리는 data/stamps.js, 모은 것은 이 기기에만 남는다. 다 모으면 캐릭터가 왕관을 쓴다
import { get, set } from '../store.js';
import { ready, tone, sound } from '../sound.js';
import { STAMPS, here } from '../data/stamps.js';
import './stamps.css';

const KEY = 'wangsuk-stamps', ids = STAMPS.map((s) => s.id);
export default class Stamps {
  constructor(sim) { this.sim = sim; this.t = 0; let got = []; try { got = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* 저장을 막아 둔 브라우저 */ } this.keep(ids.filter((k) => got.includes(k))); }
  keep(stamps) { set({ stamps }); try { localStorage.setItem(KEY, JSON.stringify(stamps)); } catch { /* 이번에만 기억한다 */ } }
  again() { this.keep([]); set({ stamp: null }); }
  marks() { const s = get().stamps; return STAMPS.filter((q) => q.c && !s.includes(q.id)).map((q) => q.c); } // 미니맵에 그릴, 아직 안 찍은 단지 안 자리(동 이름을 가리지 않게 로비는 뺀다)
  frame(dt, p) {
    const s = get(), S = this.sim, all = s.stamps.length === ids.length; S.actor.crown.visible = (all || !!S.ox?.won || S.rec.king) && !(S.thin < 0.5);
    if ((this.t += dt) < 0.25 || all || s.screen !== 'play' || s.view !== 'walk' || s.fade || s.ox?.on || s.ny?.big) return; this.t = 0;
    const id = here({ area: S.area, x: p.x, z: p.z, dong: S.core.dong, floor: S.core.f }).find((k) => !s.stamps.includes(k)); if (!id) return;
    const n = s.stamps.length + 1, end = n === ids.length; this.keep(ids.filter((k) => k === id || s.stamps.includes(k))); set({ stamp: { id, name: STAMPS.find((q) => q.id === id).name, n, end } });
    if (ready()) { tone(150, 0, 0.12, 0.4, 'sine', 60); [784, 1047, 1319].forEach((f, i) => tone(f, 0.12 + i * 0.09, 0.3, 0.1, 'triangle')); } if (end) sound.clap(2); navigator.vibrate?.(end ? [20, 60, 20, 60, 40] : 18);
    clearTimeout(this.off); this.off = setTimeout(() => set({ stamp: null }), end ? 6500 : 2600);
  }
}
