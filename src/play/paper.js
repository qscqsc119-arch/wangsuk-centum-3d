// 우리 집 한 장 정리: 거실 모습과 평면, 고른 유상옵션과 합계를 그림 한 장으로 만든다. 이 기기 안에서만 만들고, 동·호수는 적지 않는다. 화면은 Paper.jsx
import * as THREE from 'three';
import { bill, fitOpt, total, won } from '../data/options.js';
import { get, set, toast } from '../store.js';
import { FONT, canvas } from '../world/kit.js';

const W = 1080, wait = (ms) => new Promise((r) => setTimeout(r, ms));
export default class Paper {
  constructor(sim) { sim.paper = this; this.sim = sim; this.want = null; }
  async open() {
    const S = this.sim; if (S.busy) return; if (!S.inU) await S.go('거실', S.chosen); if (!S.inU || S.busy) return; S.busy = true; set({ fade: true, toast: '' }); await wait(260);
    try { if (get().view !== 'walk') set({ view: 'walk' }); await document.fonts?.ready; const cv = this.draw(this.shot()), blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.92)); this.shut(); const type = S.unit.info.type, name = `왕숙센텀_59${type}_옵션정리.jpg`; this.file = new File([blob], name, { type: 'image/jpeg' }); let can = false; try { can = navigator.canShare?.({ files: [this.file] }); } catch { /* 못 보내는 브라우저 */ } set({ paper: { url: URL.createObjectURL(blob), name, can: !!can && matchMedia('(pointer: coarse)').matches, type }, panel: false }); } catch (e) { console.error(e); toast('그림을 만들지 못했어요. 다시 눌러 주세요'); } finally { S.busy = false; set({ fade: false }); }
  }
  shut() { const q = get().paper; if (q) { URL.revokeObjectURL(q.url); set({ paper: null }); } }
  async send() { try { await navigator.share({ files: [this.file] }); } catch { /* 보내지 않고 닫았다 */ } }
  shot() { // 거실 자리에서 한 번 그려 옮겨 담고, 다음 장면이 그려지기 전에 화면 크기를 되돌린다
    const S = this.sim, { r, unit: u } = S, q = u.spawn('거실'), cam = new THREE.PerspectiveCamera(56, 984 / 560, 0.05, 1200), hid = [S.actor.root, ...(S.pets?.root ? [S.pets.root] : [])], was = hid.map((o) => o.visible); cam.rotation.order = 'YXZ'; cam.position.set(q.x - Math.sin(q.yaw) * 0.9, u.y + 1.45, q.z + Math.cos(q.yaw) * 0.9); cam.rotation.set(-0.09, -q.yaw, 0); cam.updateMatrixWorld();
    for (const o of hid) o.visible = false; r.setPixelRatio(1); r.setSize(984, 560, false); r.render(S.scene, cam); const c = canvas(984, 560, (g) => g.drawImage(S.cv, 0, 0, 984, 560)); hid.forEach((o, i) => (o.visible = was[i])); r.setPixelRatio(S.pr); S.lay(); return c;
  }
  draw(pic) {
    const { type } = this.sim.unit.info, rows = bill(fitOpt(get().opt, type), type), plan = this.sim.plans.unit.cv, n = rows.length, two = n > 11, tall = two ? Math.ceil(n / 2) : n, step = Math.min(54, 640 / Math.max(1, tall)), pw = two ? 0 : 392, H = Math.round(752 + Math.max(tall * step, (pw * plan.height) / plan.width, 60) + 212);
    return canvas(W, H, (g) => {
      const T = (s, x, y, h, c = '#23282b', w = 700, al = 'left', max) => { g.font = `${w} ${h}px ${FONT}`; g.textAlign = al; g.fillStyle = c; while (max && g.measureText(s).width > max && h > 16) g.font = `${w} ${--h}px ${FONT}`; g.fillText(s, x, y); }; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      T(`59${type} 우리 집 옵션`, 48, 74, 52, '#23282b', 800); T('왕숙 한신더휴 센텀 미리 걷기', W - 48, 78, 26, '#5d666a', 600, 'right'); g.drawImage(pic, 48, 130);
      const y0 = 752, wide = two ? 476 : 560; if (!n) T('고른 유상옵션이 없어요. 기본 그대로예요.', 48, y0 + 10, 30, '#5d666a', 600);
      rows.forEach(([a, c], i) => { const k = two && i >= Math.ceil(n / 2), x = k ? 556 : 48, y = y0 + (k ? i - Math.ceil(n / 2) : i) * step, h = Math.min(28, step * 0.58), price = won(c); g.font = `800 ${h}px ${FONT}`; const m = g.measureText(price).width; T(a, x, y, h, '#23282b', 600, 'left', wide - m - 24); T(price, x + wide, y, h, '#23282b', 800, 'right'); g.fillStyle = '#e6e3db'; g.fillRect(x, y + step / 2 - 1, wide, 1.5); });
      if (!two) { g.imageSmoothingQuality = 'high'; g.drawImage(plan, W - 44 - pw, y0 - 22, pw, (pw * plan.height) / plan.width); }
      g.fillStyle = '#e5f0ea'; g.beginPath(); g.roundRect(48, H - 172, W - 96, 92, 18); g.fill(); T(`유상옵션 ${n}개 합계`, 80, H - 125, 32, '#1d4d3f', 700); T(n ? won(total(rows)) : '0원', W - 80, H - 125, 46, '#1d4d3f', 800, 'right'); T('비공식 미리보기 그림이에요. 실제와 다를 수 있으니 계약 전에 공고문을 확인하세요.', 48, H - 42, 23, '#5d666a', 500);
    });
  }
}
