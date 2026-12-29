// 방 안을 한가운데에서 둘러본 모습을 여섯 면으로 담아 매끈한 면(마루, 텔레비전, 조리대, 밤의 창유리)에 비춘다. 비추는 셈은 kit.js의 indoor()가 한다.
// 방이 바뀌거나 시간대·옵션이 바뀌면 한 프레임에 한 면씩 뒤쪽 장에 새로 담고, 다 담으면 앞쪽 장과 바꿔 낀다. 그래서 걸을 때 멈칫하지 않는다.
import * as THREE from 'three';
import * as D from '../data/site.js';
import { U, ROOM_PX } from './kit.js';

// 막대 안 좌표의 네모 q를 비출 방으로 바꾼다
export const roomBox = (w, [a, b, c, d], y, h, key) => { const [x, z] = D.toWorld(w, (a + c) / 2, (b + d) / 2); return { key, x, z, hx: (c - a) / 2, hz: (d - b) / 2, y, h, r: w.r }; };

export class RoomLook {
  constructor(r, scene, sky) {
    Object.assign(this, { r, scene, sky, key: '', next: null, k: 0, face: 0 });
    // 화면에 낼 색 그대로 담게 표시한다(isXRRenderTarget). 그러면 재질마다 셰이더를 한 벌 더 만들지 않아서 방에 처음 들어갈 때 멈칫하지 않는다
    this.rt = [0, 1].map(() => { const t = new THREE.WebGLCubeRenderTarget(ROOM_PX, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.isXRRenderTarget = true; return t; });
    this.cam = new THREE.CubeCamera(0.05, 1200, this.rt[0]); this.cam.coordinateSystem = r.coordinateSystem; this.cam.updateCoordinateSystem();
  }
  // b: 지금 방의 네모(roomBox). 없으면(밖, 위에서 볼 때) 비추지 않는다. hide: 담는 동안 숨길 것
  tick(dt, b, hide) {
    if (b && b.key !== (this.next || this).key) { this.next = b; this.face = 0; }
    if (!b) this.next = null;
    const n = this.next, full = n && this.face > 5; if (n && !full) this.shoot(n, hide);
    this.k = Math.min(1, Math.max(0, this.k + (b && !full && this.key ? dt : -dt) / 0.16));
    if (full && !this.k) { this.rt.reverse(); U.room.value = this.rt[1].texture; U.roomA.value.set(n.x, n.z, Math.cos(n.r), Math.sin(n.r)); U.roomB.value.set(n.hx, n.hz, n.y, n.h); U.roomE.value = 1 / n.e; this.key = n.key; this.next = null; }
    U.roomK.value = this.k;
  }
  shoot(b, hide) {
    const { r, sky: s, scene, cam } = this, t = this.rt[0], vis = hide.map((o) => o.visible), out = 4.2 - 2.6 * U.night.value, keep = [s.hemi.intensity, s.sun.intensity, scene.environmentIntensity, r.toneMappingExposure];
    // 창밖은 방 안보다 훨씬 밝다. 담을 때만 그만큼 밝혀야 마루에 창이 비친다. 밝은 곳이 하얗게 뭉개지지 않게 노출은 1/4로 줄여 담고, 읽을 때 되돌린다
    U.roomK.value = 0; s.u.uK.value = out; s.hemi.intensity *= out; s.sun.intensity *= out; scene.environmentIntensity *= out; b.e = r.toneMappingExposure *= 0.25; hide.forEach((o) => (o.visible = false));
    cam.position.set(b.x, b.y + EYE, b.z); cam.rotation.y = -b.r; cam.updateMatrixWorld(); t.texture.generateMipmaps = this.face === 5; r.setRenderTarget(t, this.face); r.render(scene, cam.children[this.face]); r.setRenderTarget(null); this.face++;
    hide.forEach((o, i) => (o.visible = vis[i])); s.u.uK.value = 1; [s.hemi.intensity, s.sun.intensity, scene.environmentIntensity, r.toneMappingExposure] = keep;
  }
}
const EYE = 1.25; // 담는 눈높이. kit.js의 inRoom·look에도 같은 값이 있다
