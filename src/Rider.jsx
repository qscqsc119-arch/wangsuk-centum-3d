// 배달하는 동안의 화면: 위쪽의 할 일, 왼쪽 위 내비, 콜이 오고 결과를 보여 주는 휴대폰, 배달 사진 찍기, 이번 달 배달 순위. 살림은 play/rider.js, 요금과 순위 규칙은 data/rider.js
import { set } from './store.js';
import { nameOf } from './data/meet.js';
import { SHOPS } from './data/shops.js';
import { FEE, cash } from './data/rider.js';
import { hoName } from './data/site.js';
import signs from './assets/signs.webp';
import './rider.css';

const STEPS = [['get', '픽업'], ['give', '배달'], ['shot', '사진']];
const Sign = ({ q }) => { const i = SHOPS.indexOf(q); return <i className="sign" role="img" aria-label={`${q.name} 간판`} style={{ backgroundImage: `url(${signs})`, backgroundPosition: `${(i % 2) * 100}% ${(Math.floor(i / 2) / 8) * 100}%` }} />; };
const ho = (h) => `${h.dong}동 ${hoName(h.floor, h.line)}`;

export default function Order({ r, sim }) { // 지금 할 일. 누르면 휴대폰이 펴진다
  const at = STEPS.findIndex((q) => q[0] === r.ph), tip = Math.round(FEE.tip * r.warm);
  return (<>
    {r.cop > 0 && <i className="siren" aria-hidden="true" />}
    <section className={`order card${r.cop ? ' cop' : ''}`} aria-label="배달 주문">
      <button className="job" aria-label="배달 휴대폰 열기" onClick={() => { sim.rider.phone = 'open'; sim.rider.show(); }}>
        {r.cop > 0 ? <><small>경찰 추격 중</small><b>뒤 {r.cop}m</b></> : r.halt ? <><small>과속 단속</small><b>잠깐 서 있어요</b></> : <><small>{r.t1}</small><b>{r.t2}</b></>}
      </button>
      {at >= 0 && <ol className="steps3" aria-hidden="true">{STEPS.map(([k, n], i) => <li key={k} className={i < at ? 'done' : i === at ? 'now' : ''}>{n}</li>)}</ol>}
      {r.warm >= 0 && <p className="warm" style={{ '--w': r.warm }}><i aria-hidden="true" /><span>{r.hurt ? '음식이 쏟아졌어요' : tip ? `빨리 가면 +${cash(tip)}` : '배달료만 받아요'}</span></p>}
      {r.walkback && <button className="act back" onClick={() => sim.rider.back()}>오토바이로 가기</button>}
    </section>
    {r.word && <p className="paid" role="status" key={r.word.id}><b>{r.word.t}</b>{r.word.sub && <small>{r.word.sub}</small>}</p>}
  </>);
}

// ── 왼쪽 위 내비 ──
const WAY = { go: 'M12 21V5m-6 6 6-6 6 6', left: 'M19 21v-8a3 3 0 0 0-3-3H5m5-5-5 5 5 5', right: 'M5 21v-8a3 3 0 0 1 3-3h11m-5-5 5 5-5 5', back: 'M17 21V9a5 5 0 0 0-10 0v7m-4-4 4 4 4-4', here: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z' };
const TURN = { go: '직진', left: '왼쪽', right: '오른쪽', back: '뒤로 돌기', here: '도착' };
export function Navi({ r, sim }) {
  const soon = r.tk === 'left' || r.tk === 'right';
  return (
    <section className="navi card" aria-label="길 안내">
      <header><svg viewBox="0 0 24 24" aria-hidden="true"><path d={WAY[r.tk]} /></svg><p><b>{TURN[r.tk]}</b>{soon && <small>{r.tm < 10 ? '바로 앞' : `${r.tm}m 앞`}</small>}</p></header>
      <canvas ref={(c) => { if (sim.rider.nav) sim.rider.nav.cv = c; }} width={400} height={300} />
      <footer><b>{r.m}<small>m</small></b><span>{r.bike ? '세워 둔 오토바이' : r.ph === 'get' ? r.shop.name : `${r.home.dong}동 공동현관`}</span>{r.seat && <em className={r.kmh > 30 ? 'hot' : ''}>{r.kmh}<small>km/h</small></em>}</footer>
    </section>
  );
}

// ── 휴대폰: 콜, 지금 주문, 배달 결과 ──
export function Phone({ r, sim, touch }) {
  const R = sim.rider, h = r.home, shut = () => { R.phone = ''; R.show(); }, now = new Date();
  return (
    <section className={`phone ${r.phone}`} aria-label="배달 휴대폰"><div>
      <p className="bar1" aria-hidden="true">{now.getHours()}:{String(now.getMinutes()).padStart(2, 0)}<i /></p>
      {r.phone === 'ring' ? <>
        <h2 role="alert">새 콜이 왔어요<b>{r.left}</b></h2><i className="count" style={{ '--w': r.left / 15 }} aria-hidden="true" />
        <Sign q={r.shop} />
        <dl><div><dt>받는 곳</dt><dd>{r.shop.name}<small>{r.shop.what}</small></dd></div><div><dt>주문한 집</dt><dd>{ho(h)}</dd></div></dl>
        <p className="fee"><span>{Math.round(r.d / 10) * 10}m</span><b>{cash(r.fee)}</b></p>
        <div className="two"><button onClick={() => R.decline()}>거절</button><button className="yes" onClick={() => R.accept()}>수락{!touch && <kbd>E</kbd>}</button></div>
      </> : r.phone === 'done' && r.paid ? <>
        <h2>배달 완료</h2>
        <img src={r.paid.photo} alt="문 앞에 놓은 음식 사진" />
        <p className="won"><b>+{cash(r.paid.sum)}</b><small>{ho(r.paid.to)}</small></p>
        <ul>{[['배달료', r.paid.base], ['빨리 온 덤', r.paid.tip], ['연속 배달', r.paid.more], ['과속 벌금', -r.paid.fine]].filter((q) => q[1]).map(([n, v]) => <li key={n}><span>{n}</span><b>{v < 0 ? '-' : ''}{cash(Math.abs(v))}</b></li>)}{r.paid.hurt && <li><span>쏟아져서 반만</span></li>}</ul>
        <div className="two">{r.walkback ? <><button onClick={shut}>닫기</button><button className="yes" onClick={() => R.back()}>오토바이로</button></> : <button className="yes" onClick={shut}>확인</button>}</div>
      </> : <>
        <h2>{r.t1}</h2>
        {r.ph !== 'idle' && r.shop && <><Sign q={r.shop} /><dl><div><dt>받는 곳</dt><dd>{r.shop.name}<small>{r.shop.what}</small></dd></div><div><dt>주문한 집</dt><dd>{ho(h)}</dd></div><div><dt>배달료</dt><dd>{cash(r.fee)}</dd></div></dl></>}
        <p className="won"><small>이번 달 수입</small><b>{cash(r.won)}</b>{r.rank > 0 && <small>{r.rank}등</small>}</p>
        <div className="two"><button onClick={() => R.quit()}>그만하기</button><button onClick={() => { shut(); set({ recs: '배달' }); }}>순위</button></div><button className="yes" onClick={shut}>닫기</button>
      </>}
    </div></section>
  );
}

// ── 배달 사진 ── 네모 안이 그대로 사진이 된다
export function Snap({ f, sim, touch, pad: { l = 0, r = 0, t = 0, b = 0 } }) {
  return (<>
    <div className={`snap${f.done ? ' done' : ''}`} style={{ inset: `${t}px ${r}px ${b}px ${l}px` }}><i /></div>
    <div className="clickbar"><p className="tip" key={f.id}>{f.done ? '사진을 보냈어요' : f.tip}</p><button className="shutter" disabled={f.done} aria-label="사진 찍기" onClick={() => sim.fun?.shoot?.()}><i /></button>{!touch && <kbd>Space</kbd>}</div>
  </>);
}

// 기록판의 배달 칸: 이번 달에 가장 많이 번 열 명
export function Payday({ s, sim }) {
  const { pay: p, ride } = s, me = p?.me, won = p?.won || 0, list = p?.t || [], long = list[0]?.[1] || 1, play = async () => { set({ recs: '' }); if (ride) return; await sim.go('shops'); };
  return (
    <section className="game payday" aria-label="이번 달 배달왕">
      <header><div><h2>이번 달 배달왕</h2><p>콜을 받아 음식을 집 앞까지 가져다주고 사진을 찍으면 돈을 벌어요. 1등은 금빛 오토바이를 타요.</p></div><button className="act" onClick={play}>{ride ? '이어서 하기' : '배달하러 가기'}</button></header>
      {list.length > 0 ? <ol>{list.map((q, k) => { const mine = me && me[0] === k + 1 && q[1] === me[1]; return <li key={k} className={mine ? 'me' : ''}><i>{k + 1}</i><span>{mine ? '나' : nameOf(q[0])}</span><s style={{ '--w': q[1] / long }} aria-hidden="true" /><b>{cash(q[1])}</b></li>; })}</ol>
        : <p className="none">{p ? '이번 달에는 아직 배달한 사람이 없어요. 첫 배달왕이 되어 보세요!' : '지금은 순위를 불러오지 못했어요.'}</p>}
      <footer><span>{won ? <>내 수입 <b>{cash(won)}</b>{me?.[0] > 0 && ` (${p.n}명 가운데 ${me[0]}등)`}</> : '아직 배달하지 않았어요'}</span><span>{me?.[2] > 0 ? <>한 등수 오르려면 <b>{cash(me[2] + 1)}</b></> : p?.p ? <>지난달 1등 {nameOf(p.p[0])} <b>{cash(p.p[1])}</b></> : '매달 1일에 새로 시작해요'}</span></footer>
    </section>
  );
}
