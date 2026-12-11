// 3D·01 — Three.js scene, lazy-loaded when the section approaches the viewport.
import * as THREE from '../../vendor/three.module.min.js';
import { $, num, registerDemo, clamp, lerp, toHex } from '../core/utils.js';
import { addTask } from '../core/loop.js';
import { settings, env, cssVar } from '../core/state.js';

const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;} vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){ const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx); vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy; i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y); vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.)); vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3))); }`;

export function initThree() {
  const canvas = $('#three-canvas'), status = $('#three-status');
  const dist = $('#three-dist'), freq = $('#three-freq'), count = $('#three-count'), wire = $('#three-wire'), glass = $('#three-glass');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !env.coarse, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { status.textContent = 'WebGL no disponible: escena 3D desactivada'; return; }
  renderer.setPixelRatio(env.dpr);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100); camera.position.set(0, 0, 6.2);
  const accent = () => new THREE.Color(toHex(cssVar('--accent')));
  const a3 = () => new THREE.Color(toHex(cssVar('--accent-3')));

  // --- deforming core ---
  const uniforms = { uTime: { value: 0 }, uDist: { value: num(dist) }, uFreq: { value: num(freq) }, uA: { value: accent() }, uB: { value: a3() }, uMouse: { value: new THREE.Vector2() } };
  const coreMat = new THREE.ShaderMaterial({
    uniforms, wireframe: wire.checked,
    vertexShader: NOISE + `
      uniform float uTime, uDist, uFreq; uniform vec2 uMouse; varying float vN; varying vec3 vNormal; varying vec3 vView;
      void main(){ vec3 p=position; float n=snoise(normal*uFreq + vec3(uTime*.35, uTime*.2, 0.) + vec3(uMouse, 0.)*.6);
        vN=n; p+=normal*n*uDist*.5; vec4 mv=modelViewMatrix*vec4(p,1.); vView=-mv.xyz; vNormal=normalMatrix*normal; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uA, uB; varying float vN; varying vec3 vNormal; varying vec3 vView;
      void main(){ vec3 n=normalize(vNormal); float fr=pow(1.-max(dot(n,normalize(vView)),0.),2.2);
        vec3 c=mix(vec3(.03,.035,.045), mix(uB,uA,smoothstep(-.4,.6,vN)), .55+.45*vN) + fr*uA*.9;
        gl_FragColor=vec4(c,1.); }`,
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, env.coarse ? 48 : 80), coreMat);
  scene.add(core);

  // --- glass shell ---
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.95, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.08, transmission: 1, thickness: 0.6, ior: 1.4, transparent: true, opacity: 0.25, clearcoat: 1, side: THREE.FrontSide }));
  shell.visible = glass.checked; scene.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: accent(), transparent: true, opacity: 0.7 }));
  rim.rotation.x = Math.PI / 2.4; scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(3, 4, 5); scene.add(dl);

  // --- particle ring ---
  let points;
  const buildPoints = () => {
    if (points) { scene.remove(points); points.geometry.dispose(); points.material.dispose(); }
    const n = env.budget(num(count)); const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 2.3 + Math.random() * 1.4 * Math.random(), y = (Math.random() - 0.5) * 0.35 * (r - 2); pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uA: uniforms.uA, uPx: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float seed; uniform float uTime, uPx; varying float vS; void main(){ vS=seed; vec3 p=position; float a=uTime*(.12+seed*.15); p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; p.y+=sin(uTime+seed*20.)*.05;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=(1.5+seed*2.5)*uPx*(6./-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uA; varying float vS; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(mix(vec3(1.),uA,vS), (1.-d*2.)*.9); }`,
    });
    points = new THREE.Points(g, m); points.rotation.x = rim.rotation.x - Math.PI / 2; scene.add(points);
  };
  buildPoints();

  // --- controls ---
  dist.addEventListener('input', () => (uniforms.uDist.value = num(dist)));
  freq.addEventListener('input', () => (uniforms.uFreq.value = num(freq)));
  let rebuildT; count.addEventListener('input', () => { clearTimeout(rebuildT); rebuildT = setTimeout(buildPoints, 120); });
  wire.addEventListener('change', () => (coreMat.wireframe = wire.checked));
  glass.addEventListener('change', () => (shell.visible = glass.checked));
  settings.subscribe((c) => { if ('accent' in c || 'theme' in c) requestAnimationFrame(() => { uniforms.uA.value = accent(); uniforms.uB.value = a3(); rim.material.color = accent(); }); });

  // --- orbit by drag with inertia ---
  const group = new THREE.Group(); scene.remove(core, shell, rim); group.add(core, shell, rim); scene.add(group);
  let rx = 0.25, ry = 0, vx = 0, vy = 0.004, drag = null, mouse = { x: 0, y: 0 };
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(); mouse = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 };
    if (!drag) return; vy = (e.clientX - drag.x) * 0.005; vx = (e.clientY - drag.y) * 0.005; drag = { x: e.clientX, y: e.clientY }; ry += vy; rx += vx;
  });
  const end = () => (drag = null); canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); camera.position.z = clamp(camera.position.z + e.deltaY * 0.005, 4, 10); }, { passive: false });

  const resize = () => { const r = canvas.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.position.z = r.width < 480 ? 8 : 6.2; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(canvas); resize();

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); status.textContent = 'Contexto WebGL perdido'; });
  status.textContent = `Three.js r${THREE.REVISION} · arrastra para orbitar`;

  addTask('three', (dt, t) => {
    if (!drag) { ry += vy; rx += vx; vx *= 0.95; vy = lerp(vy, 0.004, 0.02); rx = lerp(rx, 0.25, 0.01); }
    group.rotation.set(rx, ry, 0); if (points) points.rotation.y = ry * 0.5;
    uniforms.uTime.value = t; uniforms.uMouse.value.set(lerp(uniforms.uMouse.value.x, mouse.x, 0.05), lerp(uniforms.uMouse.value.y, mouse.y, 0.05));
    rim.rotation.z = t * 0.2;
    renderer.render(scene, camera);
  }, { el: canvas });

  registerDemo('demo-three', { reset() { rx = 0.25; ry = 0; vx = 0; vy = 0.004; uniforms.uDist.value = num(dist); uniforms.uFreq.value = num(freq); coreMat.wireframe = wire.checked; shell.visible = glass.checked; buildPoints(); } });
}
