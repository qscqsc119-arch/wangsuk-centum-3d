// 해 드는 시간 카드. 드론뷰에서는 집과 날짜, 시각을 모두 고르고, 집 안(room)에서는 날짜와 시각만 남긴다 (움직임은 play/sun.js, 계산은 data/sun.js)
import './aid.css';
import { DONG_IDS, DONGS, unitInfo } from './data/site.js';
import { DAYS, STEP, clock, dayOf, eyeY, lasts, risen, spans, spell } from './data/sun.js';

const why = (v, dong) => (v.on ? '거실에 해가 들어요' : v.by === 'night' ? '해가 지평선에 걸려 있어요' : v.by === 'back' ? '해가 집 뒤쪽에 있어요' : v.by === dong ? '같은 동 건물에 가려요' : `${v.by}동에 가려요`);
export default function Sun({ s, sim, room }) {
  const M = sim.sunny, q = M.home(); if (!q.line) return null;
  const { d, t, run } = s.sun, n = dayOf(d), u = unitInfo(q.dong, q.line), day = M.day(q, n), [a, b] = risen(n), y = eyeY(q.dong, q.floor), v = M.live(), when = spans(day, y), at = (m) => `${((m - a) / (b - a)) * 100}%`;
  const floors = Array.from({ length: u.hi - u.lo + 1 }, (_, i) => u.lo + i), full = lasts(day, 1e9) || 1, sum = lasts(day, y);
  return (
    <section className={`aid card${room ? ' room' : ''}`} aria-label="해 드는 시간">
      <header><p><small>{room ? `${q.floor}층 거실, 하루에` : `${q.dong}동 ${q.floor}층 거실에 해 드는 시간`}</small><b>{sum ? spell(sum) : '해가 들지 않아요'}</b></p>{room ? <button onClick={() => M.out()}>밖에서 보기</button> : <button className="go" onClick={() => M.room()}>거실에서 보기</button>}<button onClick={() => M.close()}>닫기</button></header>
      {!room && <>
        <div className="homes">
          <select aria-label="동" value={q.dong} onChange={(e) => M.choose({ dong: e.target.value })}>{DONG_IDS.map((k) => <option key={k} value={k}>{k}동</option>)}</select>
          <select aria-label="호 라인" value={q.line} onChange={(e) => M.choose({ line: +e.target.value })}>{Object.keys(DONGS[q.dong].units).map((l) => <option key={l} value={l}>{l}호 라인 59{unitInfo(q.dong, l).type}</option>)}</select>
        </div>
        <div className="cols" style={{ '--n': floors.length }}>
          <div aria-hidden="true">{floors.map((f) => <i key={f} className={f === q.floor ? 'on' : ''} style={{ '--h': lasts(day, eyeY(q.dong, f)) / full }} />)}</div>
          <input type="range" aria-label="층" min={u.lo} max={u.hi} value={q.floor} aria-valuetext={`${q.floor}층, ${spell(sum)}`} onChange={(e) => M.choose({ floor: +e.target.value })} />
          <p aria-hidden="true"><span>{u.lo}층</span><span>{u.hi}층</span></p>
        </div>
      </>}
      <div className="seg" style={{ '--n': 4 }} role="group" aria-label="날짜">{[...DAYS, ['now', '오늘']].map(([k, name]) => <button key={k} aria-pressed={d === k} onClick={() => M.put({ d: k })}>{name}</button>)}</div>
      <div className="clock">
        <button className="run" aria-label={run ? '멈추기' : '하루 돌려 보기'} onClick={() => M.play()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={run ? 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z' : 'M8 4.8v14.4L19.4 12z'} /></svg></button>
        <div>
          <p><b>{clock(t)}</b><span className={v.on ? 'on' : ''}>{why(v, q.dong)}</span></p>
          <div className="strip">{when.map(([f, e]) => <i key={f} style={{ left: at(Math.max(f, a)), right: `calc(100% - ${at(Math.min(e, b))})` }} />)}<input type="range" aria-label="시각" min={a} max={b} step={STEP} value={t} aria-valuetext={`${clock(t)}, ${why(v, q.dong)}`} onChange={(e) => M.put({ t: +e.target.value, run: false })} /></div>
          <p className="ends"><span>해 뜸 {clock(a)}</span><span>해 짐 {clock(b)}</span></p>
        </div>
      </div>
    </section>
  );
}
