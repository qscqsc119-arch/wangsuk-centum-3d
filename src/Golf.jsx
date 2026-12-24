// 스크린골프 화면. 게이지, 지도, 바람 화살표, 날아간 거리는 round.js가 매 장면 바로 바꾼다
import { useEffect, useRef } from 'react';
import { HOLES, named, signed } from './golf.js';

const NAMES = { aim: '스윙', up: '세기', down: '임팩트' };
export default function Golf({ g, sim, touch }) {
  const r = sim.round, more = useRef(null), out = () => sim.setView('walk'), ui = (k) => (e) => { (sim.ui ||= {})[k] = e; };
  useEffect(() => { if (g.end) more.current?.focus(); }, [g.end]);
  if (!r) return null;
  if (g.end) return (
    <section className="result golf card" aria-label="스크린골프 결과">
      <p role="status"><small>스크린골프 {HOLES.length}홀</small><b>{g.sum}타</b><span className={g.first ? 'new' : ''}>{signed(g.total)}{g.first ? ', 새 기록이에요!' : `, 내 최저 기록 ${g.best}타`}</span></p>
      <ul>{g.card.map((n, i) => <li key={i}><small>{i + 1}번 홀 파{HOLES[i].par}</small><b>{n}타</b><small>{named(n, HOLES[i].par)}</small></li>)}</ul>
      {g.far > 0 && <p className="mini">가장 멀리 간 티샷 {g.far}m{g.long && ', 새 기록이에요!'}</p>}
      <div className="acts c2"><button onClick={out}>끝내기</button><button ref={more} className="act" onClick={() => r.again()}>다시 치기</button></div>
    </section>
  );
  const now = NAMES[g.ph], at = (v) => `${(g.putt ? v : (v + 0.2) / 1.2) * 100}%`, hold = (s) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); r.aim(s); }, onPointerUp: () => r.aim(0), onPointerCancel: () => r.aim(0), onClick: (e) => { if (e.detail === 0) { r.aim(s); r.aim(0); } } });
  return (<>
    <section className="score golf card" aria-label="점수">
      <p><small>{g.hole}번 홀</small><b>파{g.par}</b></p>
      <p><small>이번 홀</small><b>{g.n}타{now && '째'}</b></p>
      <p><small>합계</small><b>{signed(g.total)}</b></p>
      <button onClick={out}>끝내기</button>
    </section>
    <canvas className="hole card" ref={ui('map')} width={168} height={296} role="img" aria-label="홀 지도" />
    {now ? (
      <div className="tee">
        {g.tip && g.ph === 'aim' && <p className="tip">{g.putt ? <>두 번 눌러요. 스윙, 그리고 세기<br />흐르는 점 쪽이 내리막이라 그쪽으로 휘어요</> : <>세 번 눌러요. 스윙, 세기, 그리고<br />움직이는 막대가 초록 칸에 올 때 임팩트</>}</p>}
        <section className="card" aria-label="치기">
          <p className="lie"><span>홀까지 <b>{g.left < 10 ? g.left.toFixed(1) : Math.round(g.left)}m</b></span><span>{g.lie}</span><span>바람 <i className="wind" ref={ui('wind')} aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 1v12M2.5 5.5 7 1l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></i> {g.wind.toFixed(1)}m/s</span></p>
          <div className="club">
            <button aria-label="왼쪽으로 겨누기" disabled={g.ph !== 'aim'} {...hold(-1)}>◀</button>
            <div><button aria-label="더 멀리 가는 클럽" disabled={!g.more[0] || g.ph !== 'aim'} onClick={() => r.pick(-1)}>−</button><p aria-live="polite"><b>{g.club}</b><small>최대 {Math.round(g.full)}m</small></p><button aria-label="더 짧게 가는 클럽" disabled={!g.more[1] || g.ph !== 'aim'} onClick={() => r.pick(1)}>+</button></div>
            <button aria-label="오른쪽으로 겨누기" disabled={g.ph !== 'aim'} {...hold(1)}>▶</button>
          </div>
          <div className={`gauge${g.putt ? ' putt' : ''}`} aria-hidden="true"><i className="fill" ref={ui('fill')} />{!g.putt && <i className="zone" ref={ui('zone')} />}{[0.5, 1].map((v) => <small key={v} style={{ left: at(v) }}>{Math.round(g.full * v)}m</small>)}{g.pin < 1.005 && <i className="flag" style={{ left: at(Math.min(1, g.pin)) }} />}<i className="mark" ref={ui('mark')} /></div>
          <button className="main swing" onPointerDown={(e) => r.press(e.timeStamp)} onClick={(e) => e.detail === 0 && r.press()}>{g.putt && g.ph === 'aim' ? '퍼팅' : now}{!touch && <kbd>Space</kbd>}</button>
        </section>
      </div>
    ) : (g.ph === 'fly' || g.ph === 'stop') && (
      <div className="shot" role="status">
        {g.ph === 'fly' && !g.putt && <b ref={ui('live')} />}
        {g.say && <p key={g.say} className={`say${g.bad ? ' bad' : ''}`}>{g.say}</p>}
        {g.sub && <p className="tip">{g.sub}</p>}
      </div>
    )}
  </>);
}
