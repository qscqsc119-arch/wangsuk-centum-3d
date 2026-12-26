// 같이 걷기 서버(Cloudflare Workers + Durable Object). 지금 접속한 사람은 모두 한곳에 있고, 받은 자리와 채팅을 서로에게 바로 전할 뿐 저장도 기록도 하지 않는다
//   앱 → 서버  [캐릭터, 구역, x, y, z, 방향, 하는 일, 인사말, 왕관], 안 보일 때 [], 채팅 ["할 말"], 눈 던짐 [x, y, z, 빠르기 셋], 눈에 맞음 [던진 사람 번호]
//   서버 → 앱  [0, 번호, 이름, 먼저 온 사람들, 채팅이 되는지] 들어옴 / [1, 움직임들] 하나하나는 [번호, 이름, …자리], 안 보이게 되면 [번호] / [3, 인원] 모두 몇 명 / [4, 번호, 이름, 할 말] 들릴 만큼 가까운 사람의 채팅 / [5, 번호, 던진 눈] / [6, 맞은 사람, 던진 사람]
import { DurableObject } from 'cloudflare:workers';
import { IDLE, MAX, RATE, clean, pick, word } from './rules.js';
import { hears, pace } from '../src/data/chat.js';
import { near, seen, snow } from '../src/data/snowball.js';

export default {
  fetch(req, env) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('왕숙 한신더휴 센텀 미리 걷기의 같이 걷기 서버예요.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const from = req.headers.get('Origin') || ''; if (!env.ORIGINS.split(' ').includes(from) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(from)) return new Response(null, { status: 403 }); // 다른 사이트가 끌어다 쓰지 못하게
    return env.ROOM.get(env.ROOM.idFromName('1'), { locationHint: 'apac' }).fetch(req);
  },
};

const open = (w) => w.readyState === 1, send = (w, t) => { try { w.send(t); } catch { /* 막 끊긴 사람 */ } };
export class Room extends DurableObject {
  rate = new WeakMap(); threw = new Map(); chat = this.env.CHAT !== '0'; news = new Map(); timer = 0;
  fetch(req) {
    const [mine, ws] = Object.values(new WebSocketPair()), all = this.ctx.getWebSockets().filter(open).map((w) => w.deserializeAttachment()).filter(Boolean);
    if (all.length >= MAX) { ws.accept(); ws.close(4001, 'full'); return new Response(null, { status: 101, webSocket: mine }); }
    const n = pick(new Set(all.map((q) => q.n)), parseInt(new URL(req.url).searchParams.get('n'), 10)), id = crypto.getRandomValues(new Uint32Array(1))[0];
    this.ctx.acceptWebSocket(ws); ws.serializeAttachment({ id, n, s: [], t: Date.now() }); // 잠들었다 깨도 남는 것은 지금 접속한 사람의 마지막 자리뿐
    send(ws, JSON.stringify([0, id, n, all.filter((q) => q.s.length).map((q) => [q.id, q.n, ...q.s]), +this.chat])); this.sweep(); this.count();
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, raw) {
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 }; if (now - r.t >= 1000) { r.t = now; r.n = 0; } this.rate.set(ws, r); if (++r.n > RATE) { if (r.n > RATE * 5) ws.close(4002, 'too fast'); return; } // 마구 보내는 접속은 버리고, 심하면 끊는다
    const me = ws.deserializeAttachment(), say = word(raw); if (!me) return; if (say) { if (this.chat && me.s.length && pace((r.say ||= {}), now, 2000)) this.tell([4, me.id, me.n, say], ws, (q) => hears(me.s, q.s)); return; } // 앱보다 조금 너그럽게 센다. 앱이 보내 준 글이 통신이 몰려 버려지지 않게
    const b = snow(raw); if (b) return this.fight(ws, me, r, b, now);
    const s = clean(raw); if (!s) return; const was = me.s.length; me.s = s; me.t = now; ws.serializeAttachment(me); if (now - (this.swept || 0) > 30000) this.sweep(now);
    if (s.length || was) this.moved(me);
  }
  // 눈싸움: 던진 눈과 맞았다는 소식을 가까운 바깥 사람들에게만 전한다. 맞았다는 말은 그 사람이 방금 던졌을 때만 믿는다
  fight(ws, me, r, b, now) {
    if (b.length > 1 ? !near(me.s, b) || now - (this.threw.get(me.id) || 0) < 400 : !seen(me.s, me.s) || now - (r.hit || 0) < 1500 || now - (this.threw.get(b[0]) || 0) > 5000) return;
    if (b.length > 1) this.threw.set(me.id, now); else r.hit = now; this.tell(b.length > 1 ? [5, me.id, ...b] : [6, me.id, b[0]], ws, (q) => seen(me.s, q.s));
  }
  sweep(now = Date.now()) { this.swept = now; for (const w of this.ctx.getWebSockets()) { const q = w.deserializeAttachment(); if (q && now - q.t > IDLE) this.bye(w); } } // 휴대폰이 꺼지거나 통신이 끊겨 인사 없이 사라진 사람
  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  bye(ws) { const me = ws.deserializeAttachment(); try { ws.close(); } catch { /* 이미 닫힘 */ } if (!me) return; ws.serializeAttachment(null); this.threw.delete(me.id); me.s = []; this.moved(me); this.count(ws); }
  moved(q) { this.news.set(q.id, q.s.length ? [q.id, q.n, ...q.s] : [q.id]); this.timer ||= setTimeout(() => { this.timer = 0; const m = [1, [...this.news.values()]]; this.news.clear(); this.tell(m); }, 50); } // 0.05초 동안 모인 움직임을 한 번에 보낸다. 한 명이 움직일 때마다 모두에게 보내면 60명부터 서버가 밀린다
  tell(m, not, who) { const t = JSON.stringify(m); for (const w of this.ctx.getWebSockets()) if (w !== not && open(w) && (!who || who(w.deserializeAttachment() || {}))) send(w, t); }
  count(not) { const all = this.ctx.getWebSockets().filter((w) => w !== not && open(w)), t = JSON.stringify([3, all.length]); for (const w of all) send(w, t); }
}
