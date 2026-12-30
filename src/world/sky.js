// 하늘, 해, 구름, 시간대
import * as THREE from 'three';
import { rng, U, materials, LOW } from './kit.js';

export const TIMES = {
  morning: { name: '아침', az: 112, el: 24, sun: '#ffdcb0', si: 2.9, sky: '#d6e4f2', gnd: '#c4baa8', hi: 2.5, top: '#5f9ad0', hor: '#f0e9dc', cloud: '#fff6ea', cs: '#cdd6de', cover: 0.5, fog: '#dfe6e8', day: [0.9, 0.87, 0.83], lamp: 0, exp: 0.98 },
  day: { name: '낮', az: 178, el: 47, sun: '#fff5e6', si: 3.1, sky: '#e4edf6', gnd: '#d8d1c4', hi: 3.15, top: '#3f86cf', hor: '#dcebf4', cloud: '#ffffff', cs: '#cfdae4', cover: 0.47, fog: '#d9e6ee', day: [0.965, 0.955, 0.93], lamp: 0, exp: 0.95 },
  sunset: { name: '노을', az: 252, el: 11, sun: '#ffb070', si: 3.1, sky: '#ddd4e2', gnd: '#bfa692', hi: 1.9, top: '#6d8fc0', hor: '#fbc999', cloud: '#ffd9b8', cs: '#b79aa6', cover: 0.52, fog: '#ecd3bd', day: [0.7, 0.6, 0.53], lamp: 0.35, exp: 0.98 },
  night: { name: '밤', az: 150, el: 46, sun: '#aebfe0', si: 0.7, sky: '#7388b0', gnd: '#53565f', hi: 1.7, top: '#0d1a30', hor: '#2c4160', cloud: '#2d3c56', cs: '#1c293f', cover: 0.5, fog: '#24344d', day: [0.09, 0.11, 0.16], lamp: 1, exp: 1.08 },
};
// 눈 오는 날: 구름이 두껍고 해가 약하고, 쌓인 눈이 아래에서 빛을 되비춘다 [연출]
export const SNOWY = {
  morning: { top: '#a7bacb', hor: '#ebe9e6', cloud: '#f4f3f1', cs: '#c3ccd5', cover: 0.3, fog: '#e4e7ea', near: 110, far: 780, si: 1.5, sun: '#ffe4c8', hi: 2.6, sky: '#dfe7f0', gnd: '#ccd0d6', day: [0.86, 0.86, 0.86] },
  day: { top: '#9db4c9', hor: '#e6ebef', cloud: '#f5f7f8', cs: '#c9d2da', cover: 0.3, fog: '#e2e8ed', near: 110, far: 780, si: 1.35, sun: '#fdf6ea', hi: 2.95, sky: '#e2eaf2', gnd: '#d9dee4', day: [0.91, 0.925, 0.94] },
  sunset: { top: '#8593b2', hor: '#f3ccae', cloud: '#f2d2bf', cs: '#a89bb2', cover: 0.36, fog: '#e6d3cb', near: 110, far: 780, si: 1.9, hi: 1.9, gnd: '#cbbabb', day: [0.66, 0.6, 0.58] },
  night: { top: '#16233b', hor: '#3a4c69', cloud: '#36455f', cs: '#26334b', cover: 0.34, fog: '#33435d', near: 70, far: 620, si: 0.75, hi: 2.1, gnd: '#77819a', day: [0.11, 0.13, 0.18] },
};
function noiseTex(n = 256) {
  const d = new Uint8Array(n * n * 4), lay = [4, 8, 16, 32, 64].map((k, i) => { const r = rng(77 + i); return { k, a: 1 / 2 ** i, g: Float32Array.from({ length: k * k }, r) }; });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, s = 0; for (const { k, a, g } of lay) { const fx = (x / n) * k, fy = (y / n) * k, ix = fx | 0, iy = fy | 0; let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty); const at = (i, j) => g[((iy + j) % k) * k + ((ix + i) % k)]; v += a * ((at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty); s += a; }
    const o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = (v / s) * 255; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const noise = noiseTex(); U.noise.value = noise;
const col = (c) => new THREE.Color(c);

export class Sky {
  constructor(scene, renderer, solo) { // solo: 스크린골프 화면 속 하늘처럼 앱 전체의 빛과 밝기는 건드리지 않는 하늘
    this.scene = scene; this.r = renderer; this.solo = solo;
    const u = (this.u = { uTop: { value: col('#fff') }, uHor: { value: col('#fff') }, uLow: { value: col('#fff') }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: col('#fff') }, uCl: { value: col('#fff') }, uCs: { value: col('#fff') }, uCover: { value: 0.5 }, uT: U.time, uNight: { value: 0 }, uN: { value: noise }, uK: { value: 1 } });
    const mt = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 vD; uniform vec3 uTop,uHor,uLow,uSun,uSunC,uCl,uCs; uniform float uCover,uT,uNight,uK; uniform sampler2D uN;
      float cl(vec2 p){ return texture2D(uN,p).r*.6+texture2D(uN,p*2.7+.3).r*.27+texture2D(uN,p*7.1+.7).r*.13; }
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.8,h),.6)); float s=max(dot(d,uSun),0.);
        c+=uSunC*(pow(s,1400.)*7.+pow(s,90.)*.22+pow(s,7.)*.13);
        if(uNight>.5&&d.y>.05){ vec2 g=vec2(atan(d.x,d.z)*70.,d.y*90.); vec2 f=fract(g)-.5,i=floor(g); float r=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5); c+=vec3(.75,.82,1.)*step(.985,r)*smoothstep(.12,.0,length(f))*.8; }
        if(d.y>0.){ vec2 p=d.xz/(d.y+.14)*.105+vec2(uT*.0007,uT*.00025); float n=cl(p),m=smoothstep(uCover,uCover+.2,n)*smoothstep(.015,.2,d.y); float n2=cl(p+uSun.xz*.022); vec3 k=mix(uCl,uCs,clamp((n2-uCover)*2.4,0.,1.)); c=mix(c,k,m*.9); }
        c=mix(uLow,c,smoothstep(-.05,.015,d.y)); gl_FragColor=vec4(c*uK,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mt); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10; scene.add(this.mesh);
    this.hemi = new THREE.HemisphereLight('#fff', '#fff', 1); this.sun = new THREE.DirectionalLight('#fff', 1); this.sun2 = new THREE.DirectionalLight('#fff', 1); scene.add(this.hemi, this.sun, this.sun2, this.sun.target, this.sun2.target);
    for (const [l, n, nb, rad] of [[this.sun, LOW ? 2048 : 4096, 0.08, 1.6], [this.sun2, LOW ? 1024 : 2048, 0.02, 1.8]]) { const s = l.shadow; l.castShadow = true; s.autoUpdate = false; s.mapSize.set(n, n); s.bias = -0.0005; s.normalBias = nb; s.radius = rad; }
    this.pm = new THREE.PMREMGenerator(renderer); this.env = new THREE.Scene(); this.env.add(this.mesh.clone()); const g = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#888' })); g.position.y = -3; this.env.add(g); this.gnd = g.material;
    scene.fog = new THREE.Fog('#fff', 180, 900); this.zone = [0, 20, 2, 112];
  }
  set(k, o) { // o: 해 방향처럼 따로 바꿀 값
    const t = { ...TIMES[k], ...o }, a = (t.az * Math.PI) / 180, e = (t.el * Math.PI) / 180; this.key = k; this.t = t;
    const d = this.dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    const u = this.u; u.uTop.value.set(t.top); u.uHor.value.set(t.hor); u.uLow.value.set(t.fog); u.uSun.value.copy(d); u.uSunC.value.set(t.sun).multiplyScalar(k === 'night' ? 0.16 : 1); u.uCl.value.set(t.cloud); u.uCs.value.set(t.cs); u.uCover.value = t.cover; u.uNight.value = k === 'night' ? 1 : 0;
    this.hemi.color.set(t.sky); this.hemi.groundColor.set(t.gnd); this.hemi.intensity = t.hi; this.sun.color.set(t.sun); this.sun2.color.set(t.sun); this.sun.intensity = this.sun2.intensity = t.si;
    this.scene.fog.color.set(t.fog); this.scene.fog.near = t.near || (k === 'night' ? 120 : 200); this.scene.fog.far = t.far || 900;
    if (!this.solo) { this.r.toneMappingExposure = t.exp; U.day.value.setRGB(...t.day); U.night.value = t.lamp; }
    this.gnd.color.set(t.gnd).multiplyScalar(0.55); this.rt?.dispose(); this.rt = this.pm.fromScene(this.env, 0.01, 0.1, 100); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = k === 'night' ? 0.5 : 0.55;
    if (this.solo) return; const { O } = materials(); O.lampGlow.color.setScalar(t.lamp > 0.3 ? 1.6 : 0.72); O.shop.emissiveIntensity = t.lamp * 0.75; O.glow.color.setScalar(1);
    this.frame(this.sun, ...this.zone); if (this.at) this.near(...this.at);
  }
  aim(az, el) { this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); this.u.uSun.value.copy(this.dir); this.frame(this.sun, ...this.zone); if (this.at) this.near(...this.at); } // 색은 그대로 두고 해만 옮긴다(라디안). 하늘을 다시 비추지 않아 가볍다
  cast(x = 0, z = 2, r = 112) { this.zone = [x, 20, z, r]; this.sun.shadow.normalBias = 0.08 * (r / 112); this.frame(this.sun, ...this.zone); } // 해 그림자를 그리는 자리와 반폭. 처음은 단지 한가운데
  near(x, y, z, r) { this.at = [x, y, z, r]; this.frame(this.sun2, x, y, z, r); } // 세대·홀 둘레
  frame(s, x, y, z, span) {
    const cam = s.shadow.camera, d = this.dir; s.target.position.set(x, y, z); const k = Math.max(1, span / 112); s.position.copy(s.target.position).addScaledVector(d, 220 * k);
    cam.left = -span; cam.right = span; cam.top = span; cam.bottom = -span; cam.near = 20; cam.far = 420 * k; cam.updateProjectionMatrix(); s.target.updateMatrixWorld(); s.shadow.needsUpdate = true; this.r.shadowMap.needsUpdate = true;
  }
}
