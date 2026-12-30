// 단지 곳곳의 놀이. 파일 하나가 놀이 하나이고, 엔진(engine.js)은 아래 이름만 부른다
//   static glyphs     3D 글자판에 쓰는 글자(글꼴 조각을 미리 받는다)
//   new Mod(sim)      단지를 다 지은 뒤 한 번 만든다
//   items(area)       이 구역에서 할 수 있는 행동 [{ p, r, text, act, aim }]. 장면마다 부르니 배열은 미리 만들어 둔다
//   frame(dt, p)      놀고 있지 않을 때도 장면마다
//   marks() / dots(구역) 미니맵에 그릴 남은 도장 자리와 이웃
//   go: { 이름(sel) }  메뉴의 빠른 이동으로 들어가는 곳
// 놀이 한 판은 sim.begin(판)으로 시작하고 sim.setView('walk')로 끝난다
//   start() / stop() / out() → [x, y, z, yaw, pitch] 끝내고 설 자리
//   tick(dt) 캐릭터 움직이기 / eye(cam, dt, fit) 카메라를 놓고 세로 시야각을 돌려준다
//   snap() 장면이 다 놓인 뒤, 화면을 그리기 직전에 (단체 사진) / draw() 화면을 직접 그린다 (전후 비교)
//   key(code) → true면 처리 끝 / press(event) 화면 누르기 / drag(dx, dy) / wheel(d) / tap(단추 이름, event) / title() 위쪽 장소 이름
// 화면의 글과 단추는 set({ fun: { name, main, stats, say, id, tip, btns, opts, note, b } })로 채운다 (App.jsx의 Fun)
import Rides from './rides.js';
import Lounge from './lounge.js';
import Cafe from './cafe.js';
import Range from './range.js';
import Stamps from './stamps.js';
import Carol from './carol.js';
import Ox from './ox.js';
import NewYear from './newyear.js';
import Photo from './photo.js';
import Online from './online.js';
import Snowball from './snowball.js';
import Mine from './mine.js';
import Compare from './compare.js';
import Yut from './yut.js';
import Years from './years.js';
import Records from './records.js';
import Pets from './pets.js';
import Sun from './sun.js';
import Care from './care.js';
import Crash from './crash.js';
import Rider from './rider.js';

export const MODS = [Records, Rides, Lounge, Cafe, Range, Stamps, Carol, Ox, NewYear, Photo, Pets, Rider, Online, Snowball, Yut, Mine, Compare, Years, Sun, Care, Crash]; // Pets와 Rider는 캐릭터를 등이나 안장에 앉히니 손을 흔들거나 눈을 던지는 팔보다 먼저다. Online은 다른 놀이가 움직인 뒤의 모습을 봐야 하고, Snowball은 이웃의 몸까지 놓인 뒤에 던지는 팔을 덧댄다
