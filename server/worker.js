// 같이 걷기 서버(Cloudflare Workers + Durable Object). 받은 자리를 같은 무리 사람들에게 바로 전할 뿐, 저장도 기록도 하지 않는다
//   앱 → 서버  [캐릭터, 구역, x, y, z, 방향, 하는 일, 인사말, 왕관], 안 보일 때 []
//   서버 → 앱  [0, 번호, 이름, 먼저 온 사람들] 들어옴 / [1, 번호, 이름, …자리] 움직임 / [2, 번호] 안 보임 / [3, 인원] 모두 몇 명
import { DurableObject } from 'cloudflare:workers';
import { IDLE, MAX, RATE, clean, group, pick } from './rules.js';

export default {
  fetch(req, env) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('왕숙 한신더휴 센텀 미리 걷기의 같이 걷기 서버예요.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const from = req.headers.get('Origin') || ''; if (!env.ORIGINS.split(' ').includes(from) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(from)) return new Response(null, { status: 403 }); // 다른 사이트가 끌어다 쓰지 못하게
    return env.ROOM.get(env.ROOM.idFromName('1'), { locationHint: 'apac' }).fetch(req);
  },
};

const open = (w) => w.readyState === 1, send = (w, t) => { try { w.send(t); } catch { /* 막 끊긴 사람 */ } };
export class Room extends DurableObject {
  rate = new WeakMap();
  fetch(req) {
    const [mine, ws] = Object.values(new WebSocketPair()), all = this.ctx.getWebSockets().filter(open), info = all.map((w) => w.deserializeAttachment()).filter(Boolean);
    if (all.length >= MAX) { ws.accept(); ws.close(4001, 'full'); return new Response(null, { status: 101, webSocket: mine }); }
    const sizes = []; for (const q of info) sizes[q.g] = (sizes[q.g] || 0) + 1; const g = group(sizes), mates = info.filter((q) => q.g === g);
    const n = pick(new Set(mates.map((q) => q.n)), parseInt(new URL(req.url).searchParams.get('n'), 10)), id = crypto.getRandomValues(new Uint32Array(1))[0];
    this.ctx.acceptWebSocket(ws, [`g${g}`]); ws.serializeAttachment({ id, n, g, s: [], t: Date.now() }); // 잠들었다 깨도 남는 것은 지금 접속한 사람의 마지막 자리뿐
    send(ws, JSON.stringify([0, id, n, mates.filter((q) => q.s.length).map((q) => [q.id, q.n, ...q.s])])); this.sweep(); this.count();
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, raw) {
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 }; if (now - r.t >= 1000) { r.t = now; r.n = 0; } this.rate.set(ws, r); if (++r.n > RATE) { if (r.n > RATE * 5) ws.close(4002, 'too fast'); return; } // 마구 보내는 접속은 버리고, 심하면 끊는다
    const s = clean(raw), me = ws.deserializeAttachment(); if (!s || !me) return; const was = me.s.length; me.s = s; me.t = now; ws.serializeAttachment(me); if (now - (this.swept || 0) > 30000) this.sweep(now);
    if (s.length || was) this.tell(me.g, s.length ? [1, me.id, me.n, ...s] : [2, me.id], ws);
  }
  sweep(now = Date.now()) { this.swept = now; for (const w of this.ctx.getWebSockets()) { const q = w.deserializeAttachment(); if (q && now - q.t > IDLE) this.bye(w); } } // 휴대폰이 꺼지거나 통신이 끊겨 인사 없이 사라진 사람
  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  bye(ws) { const me = ws.deserializeAttachment(); try { ws.close(); } catch { /* 이미 닫힘 */ } if (!me) return; ws.serializeAttachment(null); this.tell(me.g, [2, me.id], ws); this.count(ws); }
  tell(g, m, not) { const t = JSON.stringify(m); for (const w of this.ctx.getWebSockets(`g${g}`)) if (w !== not && open(w)) send(w, t); }
  count(not) { const all = this.ctx.getWebSockets().filter((w) => w !== not && open(w)), t = JSON.stringify([3, all.length]); for (const w of all) send(w, t); }
}
