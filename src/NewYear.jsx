// 새해 카운트다운의 안내 띠, 마지막 10초의 큰 숫자, 0시의 새해 인사, 불꽃놀이 동안의 단추. 진행은 play/newyear.js가 맡는다
import { WHEN, YEAR, ZERO } from './data/newyear.js';
import './ox.css';
import './newyear.css';

const span = (n) => (n >= 60 ? `${Math.floor(n / 60)}분 ${n % 60}초` : `${n}초`);
// 시작 화면의 한 줄. 새해가 되면 사라진다
export const News = () => Date.now() < ZERO && <p className="news"><b>{WHEN}, 새해 카운트다운</b>중앙 광장에 모여 같이 세요. 0시에 불꽃놀이가 시작돼요!</p>;

// 화면 가운데 위의 큰 글씨: 어디에 있든 보인다
export const Big = ({ q }) => q.big && (q.ph === 'last' ? <p className="ny count" key={q.left} role="status">{q.left}</p> : <p className="ny hi" role="status"><b>{YEAR}</b>새해 복 많이 받으세요!</p>);

// 불꽃놀이 동안 광장에서 쓰는 단추
export const Cheer = ({ sim, net }) => <>{net?.st === 'on' && !net.hid && <button className="act" disabled={!!net.say} onClick={() => sim.ny.hello()}>새해 인사하기</button>}<button className="act sub" onClick={() => sim.ny.look()}>하늘 보기</button></>;

export function NewYear({ q, sim }) {
  const show = q.ph === 'show';
  return !q.off && !q.big && !(show && q.on) && (
    <section className="ox call card" aria-label="새해 카운트다운 안내">
      {show ? <p><b>새해 불꽃놀이 중!</b><span>단지 위 하늘을 보세요</span></p> : q.on ? <p><b>새해까지 {span(q.left)}</b><span>모인 사람 {q.here}명 · 0시에 불꽃놀이!</span></p> : <p><b>새해 카운트다운</b><span>밤 12시 <i>{span(q.left)} 남음</i></span></p>}
      {!q.on && <div><button className="main" onClick={() => sim.go('ny')}>광장으로 가기</button><button onClick={() => sim.ny.close()}>닫기</button></div>}
    </section>
  );
}
