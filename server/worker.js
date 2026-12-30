// 같이 걷기 서버(Cloudflare Workers + Durable Object). 지금 접속한 사람은 모두 한곳에 있고, 받은 자리와 채팅은 서로에게 바로 전할 뿐 저장도 기록도 하지 않는다
// 남기는 것은 네 가지다. 옵션마다 몇 명이 골랐는지 세는 숫자(src/data/picks.js, /picks), 날마다 몇 기기가 들어왔고 어떤 오류가 몇 번 났는지 세는 숫자(src/data/tally.js, /count로 받아 /stats에서 보여 준다), 게임마다 이번 주 다섯 등까지의 기록(src/data/records.js), 배달 놀이로 이번 달에 번 돈(src/data/rider.js)
//   앱 → 서버  [캐릭터, 구역, x, y, z, 방향, 하는 일, 인사말, 왕관], 안 보일 때 [], 채팅 ["할 말"], 눈 던짐 [x, y, z, 빠르기 셋], 눈에 맞음 [던진 사람 번호], 윷놀이 [하는 일, 값], 게임 기록 ["r", 게임, 기록, 번호], 배달로 번 돈 ["p", 돈, 번호]
//   서버 → 앱  [0, 번호, 이름, 먼저 온 사람들, 채팅이 되는지] 들어옴 / [1, 움직임들] 하나하나는 [번호, 이름, …자리], 안 보이게 되면 [번호] / [3, 인원] 모두 몇 명 / [4, 번호, 이름, 할 말] 들릴 만큼 가까운 사람의 채팅 / [5, 번호, 던진 눈] / [6, 맞은 사람, 던진 사람] / [7, 윷판의 장면(src/data/yut.js)] / [8, 게임 순위표, 1등이 바뀌었으면 [게임, 이름, 기록, 번호]] / [9, 이번 달 배달 순위표, 물어본 사람에게만 [등수, 번 돈, 위와의 차이]]
import { DurableObject } from 'cloudflare:workers';
import { IDLE, MAX, RATE, clean, pick, word } from './rules.js';
import { hears, pace } from '../src/data/chat.js';
import { near, seen, snow } from '../src/data/snowball.js';
import { kst, marks } from '../src/data/tally.js';
import { enter, feat, week } from '../src/data/records.js';
import { CROWD, SHOW, WAIT, earn, month } from '../src/data/rider.js';
import { face, swap } from '../src/data/picks.js';
import { Yut, act, call } from '../src/data/yut.js';
import { page } from './stats.js';

export default {
  async fetch(req, env) {
    const walk = req.headers.get('Upgrade') === 'websocket', { pathname } = new URL(req.url), room = env.ROOM.get(env.ROOM.idFromName('1'), { locationHint: 'apac' });
    if (!walk && pathname === '/stats') return new Response(page(await room.report()), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } });
    const poll = !walk && pathname === '/picks'; if (!walk && !poll && !(req.method === 'POST' && pathname === '/count')) return new Response('왕숙 한신더휴 센텀 미리 걷기의 같이 걷기 서버예요.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const from = req.headers.get('Origin') || ''; if (!env.ORIGINS.split(' ').includes(from) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(from)) return new Response(null, { status: 403 }); // 다른 사이트가 끌어다 쓰지 못하게
    if (poll) { const size = +req.headers.get('content-length'), m = req.method === 'POST' && size > 0 && size < 500 ? swap(await req.text()) : []; return Response.json(face(await room.poll(m)), { headers: { 'access-control-allow-origin': from, vary: 'Origin', 'cache-control': 'no-store' } }); }
    if (walk) return room.fetch(req); const size = +req.headers.get('content-length'), names = size > 0 && size < 500 ? marks(await req.text()) : []; if (names.length) await room.tally(names); return new Response(null, { status: 204 });
  },
};

const { max } = Math, open = (w) => w.readyState === 1, send = (w, t) => { try { w.send(t); } catch { /* 막 끊긴 사람 */ } };
export class Room extends DurableObject {
  rate = new WeakMap(); threw = new Map(); chat = this.env.CHAT !== '0'; news = new Map(); timer = 0; cap = {};
  yut = new Yut((s) => { this.tell([7, s]); clearTimeout(this.bell); if (this.yut.due < Infinity) this.bell = setTimeout(() => this.yut.tick(Date.now()), max(0, this.yut.due - Date.now())); }); // 윷판은 광장에 하나. 앉은 사람이 있는 동안만 돌고 저장하지 않는다
  // 세기: 날짜와 이름마다 숫자 하나. top을 주면 더하지 않고 그날 가장 큰 값을 남긴다. 세다가 문제가 생겨도 같이 걷기는 멈추지 않는다
  put(name, top) {
    const day = kst(), { cap } = this; if (cap.day !== day) this.cap = { day, n: 0, e: 0 }; if (this.cap.n++ > 40000) return; // 누가 마구 보내도 무료 한도(하루 10만 줄)를 다 쓰지 않게 막는다
    try { const q = this.table(); q.exec(`INSERT INTO tally VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET n = ${top ? 'max(n, ?3)' : 'n + 1'}`, day, name.includes(':') && this.cap.e++ > 500 ? 'e::그 밖의 오류' : name, top || 1); } catch (e) { console.log(e.message); }
  }
  table() { const q = this.ctx.storage.sql; if (!this.made) { q.exec('CREATE TABLE IF NOT EXISTS tally (day TEXT, name TEXT, n INTEGER, PRIMARY KEY (day, name)) WITHOUT ROWID'); this.made = true; } return q; }
  tally(names) { for (const k of names) this.put(k); }
  report() { const q = this.table(); return { rows: q.exec('SELECT day, name, n FROM tally WHERE day > ?', kst(Date.now() - 14 * 864e5)).toArray(), ...q.exec("SELECT min(day) AS since, coalesce(sum(CASE name WHEN 'new' THEN n END), 0) AS [all] FROM tally").one() }; }
  // 인기 옵션: 이름(타입, 타입:옵션:값)마다 숫자 하나. 바뀐 것만 더하고 빼니 누가 골랐는지는 남지 않는다
  // ponytail: 앱이 보낸 "전에 센 것"을 그대로 믿는다. 꾸며 보내는 사람이 생기면 기기 표를 만들어 막는다
  poll(m) {
    const q = this.ctx.storage.sql; q.exec('CREATE TABLE IF NOT EXISTS picks (name TEXT PRIMARY KEY, n INTEGER) WITHOUT ROWID'); if (this.cap.day !== kst()) this.cap = { day: kst(), n: 0, e: 0 };
    if (this.cap.n < 40000) for (const [k, d] of m) { this.cap.n++; q.exec('INSERT INTO picks VALUES (?1, max(0, ?2)) ON CONFLICT DO UPDATE SET n = max(0, n + ?2)', k, d); } return Object.fromEntries(q.exec('SELECT name, n FROM picks').toArray().map((r) => [r.name, r.n]));
  }
  // 게임 순위: 게임과 주마다 한 줄에 다섯 명까지. 지난주 것은 1등만 남기고 그 앞은 지운다
  board() {
    const w = week(); if (this.rec?.w === w) return this.rec; const b = { w, t: {}, p: {} };
    try { const q = this.ctx.storage.sql; q.exec('CREATE TABLE IF NOT EXISTS board (week TEXT, game TEXT, list TEXT, PRIMARY KEY (week, game)) WITHOUT ROWID'); q.exec('DELETE FROM board WHERE week < ?', week(Date.now() - 7 * 864e5));
      for (const r of q.exec('SELECT * FROM board').toArray()) { const l = JSON.parse(r.list); if (r.week === w) b.t[r.game] = l; else { b.p[r.game] = l[0]; if (l.length > 1) q.exec('UPDATE board SET list = ? WHERE week = ? AND game = ?', JSON.stringify(l.slice(0, 1)), r.week, r.game); } } } catch (e) { console.log(e.message); }
    return (this.rec = b);
  }
  face() { const b = this.board(), cut = ([n, v]) => [n, v], of = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)])); return { w: b.w, t: of(b.t, (l) => l.map(cut)), p: of(b.p, cut) }; } // 남에게 보내는 순위표. 줄을 찾는 번호는 뺀다
  mark(me, { g, v, k }) {
    const b = this.board(), old = b.t[g.id] || [], l = enter(g, old, [me.n, v, k]); if (!l || this.cap.n > 40000) return; this.cap.n++; b.t[g.id] = l;
    try { this.ctx.storage.sql.exec('INSERT OR REPLACE INTO board VALUES (?, ?, ?)', b.w, g.id, JSON.stringify(l)); } catch (e) { console.log(e.message); } this.tell([8, this.face(), ...(l[0][2] === k && old[0]?.[2] !== k ? [[g.id, me.n, v, me.id]] : [])]);
  }
  // 이번 달 배달 순위: 임의의 번호마다 이름 번호와 번 돈, 배달 횟수. 지난달 것은 1등만 남긴다
  rides() {
    const m = month(); if (this.pay?.m === m) return this.pay; const b = { m, all: new Map(), p: null };
    try { const q = this.ctx.storage.sql; q.exec('CREATE TABLE IF NOT EXISTS rides (month TEXT, k INTEGER, name INTEGER, v INTEGER, n INTEGER, PRIMARY KEY (month, k)) WITHOUT ROWID');
      const old = q.exec('SELECT * FROM rides WHERE month < ? ORDER BY month DESC, v DESC LIMIT 1', m).toArray()[0]; if (old) { b.p = [old.name, old.v]; q.exec('DELETE FROM rides WHERE month < ? AND NOT (month = ? AND k = ?)', m, old.month, old.k); }
      for (const r of q.exec('SELECT * FROM rides WHERE month = ?', m).toArray()) b.all.set(r.k, [r.name, r.v, r.n]); } catch (e) { console.log(e.message); }
    return (this.pay = b);
  }
  chart() { const b = this.rides(); return { m: b.m, t: [...b.all.values()].sort((x, y) => y[1] - x[1]).slice(0, SHOW).map(([n, v]) => [n, v]), p: b.p, n: b.all.size }; } // 남에게 보내는 순위표. 줄을 찾는 번호는 뺀다
  // 돈은 한 사람이 9초에 한 번만 더한다. 더하지 못했어도 서버가 센 돈을 돌려줘서 앱의 숫자를 맞춘다
  // ponytail: 배달을 정말 했는지는 확인하지 못한다. 꾸며 보내는 사람이 생기면 주문을 서버에서 내준다
  earn(ws, me, r, { v, k }, now) {
    const b = this.rides(), q = b.all.get(k); if (v && (q || b.all.size < CROWD) && !(now - (r.pay || 0) < WAIT) && this.cap.n <= 40000) {
      r.pay = now; this.cap.n++; const row = [me.n, (q?.[1] || 0) + v, (q?.[2] || 0) + 1]; b.all.set(k, row); try { this.ctx.storage.sql.exec('INSERT OR REPLACE INTO rides VALUES (?, ?, ?, ?, ?)', b.m, k, ...row); } catch (e) { console.log(e.message); }
      this.shout ||= setTimeout(() => { this.shout = 0; this.tell([9, this.chart()]); }, 3000); // 여럿이 한꺼번에 벌어도 순위표는 3초에 한 번만 모두에게 보낸다
    }
    const own = b.all.get(k)?.[1] || 0, up = own ? [...b.all.values()].map((o) => o[1]).filter((o) => o > own) : []; send(ws, JSON.stringify([9, this.chart(), [own ? up.length + 1 : 0, own, up.length ? Math.min(...up) - own : 0]]));
  }
  fetch(req) {
    const [mine, ws] = Object.values(new WebSocketPair()), all = this.ctx.getWebSockets().filter(open).map((w) => w.deserializeAttachment()).filter(Boolean);
    if (all.length >= MAX) { ws.accept(); ws.close(4001, 'full'); return new Response(null, { status: 101, webSocket: mine }); }
    const n = pick(new Set(all.map((q) => q.n)), parseInt(new URL(req.url).searchParams.get('n'), 10)), id = crypto.getRandomValues(new Uint32Array(1))[0];
    this.ctx.acceptWebSocket(ws); ws.serializeAttachment({ id, n, s: [], t: Date.now() }); // 잠들었다 깨도 남는 것은 지금 접속한 사람의 마지막 자리뿐
    send(ws, JSON.stringify([0, id, n, all.filter((q) => q.s.length).map((q) => [q.id, q.n, ...q.s]), +this.chat])); if (this.yut.people) send(ws, JSON.stringify([7, this.yut.view(Date.now())])); send(ws, JSON.stringify([8, this.face()])); this.sweep(); this.count();
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, raw) {
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 }; if (now - r.t >= 1000) { r.t = now; r.n = 0; } this.rate.set(ws, r); if (++r.n > RATE) { if (r.n > RATE * 5) ws.close(4002, 'too fast'); return; } // 마구 보내는 접속은 버리고, 심하면 끊는다
    const me = ws.deserializeAttachment(), say = word(raw); if (!me) return; const f = feat(raw); if (f) return this.mark(me, f); const won = earn(raw); if (won) return this.earn(ws, me, r, won, now); if (say) { if (this.chat && me.s.length && pace((r.say ||= {}), now, 2000)) this.tell([4, me.id, me.n, say], ws, (q) => hears(me.s, q.s)); return; } // 앱보다 조금 너그럽게 센다. 앱이 보내 준 글이 통신이 몰려 버려지지 않게
    const y = call(raw); if (y) { if (y[0] === 2 || me.s[1] === 0) act(this.yut, me.id, me.n, y, now); return; } // 바깥에 있는 사람만 앉는다
    const b = snow(raw); if (b) return this.fight(ws, me, r, b, now);
    const s = clean(raw); if (!s) return; const was = me.s.length; me.s = s; me.t = now; ws.serializeAttachment(me); if (now - (this.swept || 0) > 30000) this.sweep(now);
    if (s.length || was) this.moved(me);
  }
  // 눈싸움: 던진 눈과 맞았다는 소식을 가까운 바깥 사람들에게만 전한다. 맞았다는 말은 그 사람이 방금 던졌을 때만 믿는다
  fight(ws, me, r, b, now) {
    if (b.length > 1 ? !near(me.s, b) || now - (this.threw.get(me.id) || 0) < 400 : !seen(me.s, me.s) || now - (r.hit || 0) < 1500 || now - (this.threw.get(b[0]) || 0) > 5000) return;
    if (b.length > 1) this.threw.set(me.id, now); else r.hit = now; this.tell(b.length > 1 ? [5, me.id, ...b] : [6, me.id, b[0]], ws, (q) => seen(me.s, q.s));
  }
  sweep(now = Date.now()) { this.swept = now; const w = this.rec?.w; if (w && this.board().w !== w) this.tell([8, this.face()]); for (const w of this.ctx.getWebSockets()) { const q = w.deserializeAttachment(); if (q && now - q.t > IDLE) this.bye(w); } } // 휴대폰이 꺼지거나 통신이 끊겨 인사 없이 사라진 사람
  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  bye(ws) { const me = ws.deserializeAttachment(); try { ws.close(); } catch { /* 이미 닫힘 */ } if (!me) return; ws.serializeAttachment(null); this.threw.delete(me.id); this.yut.rise(me.id, Date.now()); me.s = []; this.moved(me); this.count(ws); }
  moved(q) { this.news.set(q.id, q.s.length ? [q.id, q.n, ...q.s] : [q.id]); this.timer ||= setTimeout(() => { this.timer = 0; const m = [1, [...this.news.values()]]; this.news.clear(); this.tell(m); }, 50); } // 0.05초 동안 모인 움직임을 한 번에 보낸다. 한 명이 움직일 때마다 모두에게 보내면 60명부터 서버가 밀린다
  tell(m, not, who) { const t = JSON.stringify(m); for (const w of this.ctx.getWebSockets()) if (w !== not && open(w) && (!who || who(w.deserializeAttachment() || {}))) send(w, t); }
  count(not) { const all = this.ctx.getWebSockets().filter((w) => w !== not && open(w)), t = JSON.stringify([3, all.length]); for (const w of all) send(w, t); if (all.length > (this.cap.day === kst() ? this.cap.top || 0 : 0)) { this.put('peak', all.length); this.cap.top = all.length; } }
}
