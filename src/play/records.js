// 게임 기록판의 살림: 한 판이 끝나면 이번 주 기록으로 보내고, 서버가 준 순위를 화면에 넘긴다. 게임과 순위 규칙은 data/records.js, 화면은 Records.jsx
import { GAME, GAMES, TOP, beats, rank } from '../data/records.js';
import { josa, nameOf } from '../data/meet.js';
import { get, set, toast } from '../store.js';
import { sound } from '../sound.js';

const KEY = 'wangsuk-week', read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 저장을 막아 둔 브라우저 */ } };

export default class Records {
  constructor(sim) { sim.rec = this; this.sim = sim; this.mine = read(KEY); this.due = {}; this.king = false; } // mine: { w: 주, 게임: 이번 주에 보낸 내 줄 [이름, 기록, 번호] }, due: 연결이 안 돼 아직 못 보낸 기록, king: 지금 1등인 게임이 있어 왕관을 쓰는지
  // 서버의 순위표 { w: 주, t: { 게임: [[이름, 기록], …] }, p: { 게임: 지난주 1등 } }. news: 방금 1등이 바뀌었으면 [게임, 이름, 기록, 접속 번호]
  hear(b, news) {
    if (b.w !== this.mine.w) save((this.mine = { w: b.w })); this.show(b); const { sim } = this, late = Object.entries(this.due); this.due = {}; for (const [id, v] of late) this.send(id, v);
    if (news && news[3] !== sim.meet.id && get().screen === 'play' && !sim.play && !sim.round && !sim.fun) toast(`${josa(nameOf(news[1]), '이', '가')} ${GAME[news[0]].name} 1등! ${GAME[news[0]].say(news[2])}`, 4200); // 게임을 하는 사람에게는 띄우지 않는다
  }
  frame() { const S = this.sim; S.actor.crown.visible = (!!S.ox?.won || this.king) && !(S.thin < 0.5); } // 퀴즈 우승자와 기록판 1등은 왕관을 쓴다
  show(b = get().rec) { if (!b) return; this.king = GAMES.some((g) => b.t[g.id]?.length && this.own(b.t[g.id][0], g.id)); set({ rec: { ...b, me: { ...this.mine } } }); }
  own(q, id) { const m = this.mine[id]; return !!m && q[0] === m[0] && q[1] === m[1]; } // 순위표의 이 줄이 나인지
  best(id) { const [k, n] = GAME[id].keep, v = read(`wangsuk-${k}`)[n]; return Number.isFinite(v) && v > 0 ? v : 0; } // 이 기기의 최고 기록. 없으면 0
  top(id) { return get().rec?.t[id]?.[0]?.[1] || 0; } // 이번 주 1등 기록
  // 한 판의 기록을 낸다. 결과 화면에 적을 { r: 몇 등, up: 이번 주 내 기록이 나아졌는지, say }를 돌려주고, 순위를 모르거나 너무 적은 기록이면 null
  log(id, v) {
    const g = GAME[id], b = get().rec; if (!(v >= g.range[0] && v <= g.range[1])) return null; const old = this.mine[id]?.[1], list = (b?.t[id] || []).filter((q) => !this.own(q, id)), r = rank(g, list, v), up = !old || beats(g, v, old); if (up) this.send(id, v); if (!b) return null;
    if (up && r <= TOP) sound.chime(true); return { r, up, say: !up ? `이번 주 내 기록은 ${g.say(old)}` : r === 1 ? '이번 주 단지 1등!' : r <= TOP ? `이번 주 단지 ${r}등!` : `이번 주 ${TOP}등은 ${g.say(list[TOP - 1][1])}` };
  }
  send(id, v) {
    const g = GAME[id], was = this.mine[id], { meet } = this.sim; if (was && !beats(g, v, was[1])) return; const k = was?.[2] ?? Math.floor(Math.random() * 4e9);
    if (!meet?.post(['r', id, v, k])) { if (!this.due[id] || beats(g, v, this.due[id])) this.due[id] = v; return; } this.mine[id] = [meet.name, v, k]; save(this.mine); this.show();
  }
  // 놀이 도중에 다음으로 넘을 기록 [이름표, 값]. 내 최고와 단지 1등 가운데 가까운 것
  next(id, n, old) { return [['내 최고', old], ['단지 1등', this.top(id)]].filter((q) => q[1] > n).sort((a, b) => a[1] - b[1])[0] || ['최고', Math.max(n, old)]; }
  passed(id, n) { const l = get().rec?.t[id]; return !!l?.length && n === l[0][1] + 1 && !this.own(l[0], id); } // 방금 남의 1등 기록을 넘었는지
  // 기록판의 도전하기: 그 자리로 가서 바로 시작한다
  async play(id) {
    const { sim } = this, [where, text] = GAME[id].go; set({ recs: '' }); if (sim.busy) return; sound.unlock(); await sim.go(where);
    const it = [...sim.club.items, ...sim.mods.flatMap((m) => m.items?.(sim.area) || [])].find((q) => q.text === text); if (it && get().view === 'walk' && !get().recs) await it.act();
  }
}
