// 배달하는 동안의 주문표와 이번 달 배달 순위. 살림은 play/rider.js, 요금과 순위 규칙은 data/rider.js
import { set } from './store.js';
import { nameOf } from './data/meet.js';
import { FEE, cash } from './data/rider.js';
import './rider.css';

export default function Order({ r, sim }) {
  const give = r.ph === 'give', tip = Math.round(FEE.tip * r.warm);
  return (<>
    <section className={`order card${give ? ' give' : ''}`} aria-label="배달 주문">
      <p className="job"><small>{give ? `${r.shop.what} 배달` : '음식 받으러 가기'}</small><b>{give ? r.to : r.shop.name}</b></p><strong className="far">{r.m}<small>m</small></strong>
      {give && <p className="warm" style={{ '--w': r.warm }}><i aria-hidden="true" /><span>{r.hurt ? '음식이 쏟아졌어요. 배달료를 반만 받아요' : tip ? `${r.shop.soon} 가면 +${cash(tip)}` : '늦었어요. 배달료만 받아요'}</span></p>}
      <p className="purse"><span>이번 달 <b>{cash(r.won)}</b></span>{r.rank > 0 && <span>{r.rank === 1 ? '1등!' : `${r.rank}등`}</span>}</p>
      <div className="ends"><button onClick={() => set({ recs: '배달' })}>순위</button><button onClick={() => sim.rider.quit()}>그만하기</button></div>
    </section>
    {r.word && <p className="paid" role="status" key={r.word.id}><b>{r.word.t}</b>{r.word.sub && <small>{r.word.sub}</small>}</p>}
  </>);
}

// 기록판의 배달 칸: 이번 달에 가장 많이 번 열 명
export function Payday({ s, sim }) {
  const { pay: p, ride } = s, me = p?.me, won = p?.won || 0, list = p?.t || [], long = list[0]?.[1] || 1, play = async () => { set({ recs: '' }); if (ride) return; await sim.go('shops'); };
  return (
    <section className="game payday" aria-label="이번 달 배달왕">
      <header><div><h2>이번 달 배달왕</h2><p>상가에서 음식을 받아 우리 단지로 배달하고 돈을 벌어요. 1등은 금빛 오토바이를 타요.</p></div><button className="act" onClick={play}>{ride ? '이어서 하기' : '배달하러 가기'}</button></header>
      {list.length > 0 ? <ol>{list.map((q, k) => { const mine = me && me[0] === k + 1 && q[1] === me[1]; return <li key={k} className={mine ? 'me' : ''}><i>{k + 1}</i><span>{mine ? '나' : nameOf(q[0])}</span><s style={{ '--w': q[1] / long }} aria-hidden="true" /><b>{cash(q[1])}</b></li>; })}</ol>
        : <p className="none">{p ? '이번 달에는 아직 배달한 사람이 없어요. 첫 배달왕이 되어 보세요!' : '지금은 순위를 불러오지 못했어요.'}</p>}
      <footer><span>{won ? <>내 수입 <b>{cash(won)}</b>{me?.[0] > 0 && ` (${p.n}명 가운데 ${me[0]}등)`}</> : '아직 배달하지 않았어요'}</span><span>{me?.[2] > 0 ? <>한 등수 오르려면 <b>{cash(me[2] + 1)}</b></> : p?.p ? <>지난달 1등 {nameOf(p.p[0])} <b>{cash(p.p[1])}</b></> : '매달 1일에 새로 시작해요'}</span></footer>
    </section>
  );
}
