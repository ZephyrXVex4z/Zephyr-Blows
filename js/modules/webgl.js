// 08 — Advanced: raw WebGL shaders, refraction, liquid distortion, water sim,
// CSS 3D, multilayer depth, page transitions and scroll-scrubbed timeline.
import { $, $$, num, registerDemo, clamp, lerp, fitCanvas, whenNear, toHex, hexToRgb } from '../core/utils.js';
import { addTask } from '../core/loop.js';
import { settings, env, cssVar } from '../core/state.js';

export function initWebGL() {
  shaderPlayground(); refraction(); liquid(); water(); css3d(); layers(); pageTransitions(); scrub();
  const three = $('#three-canvas');
  whenNear(three, () => import('./three-scene.js').then((m) => m.initThree()).catch((err) => {
    console.warn('[three]', err); $('#three-status').textContent = 'No se pudo cargar Three.js';
  }), '600px');
}

/* ---------------- minimal WebGL helper ---------------- */
const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
function glStage(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
  if (!gl) {
    const s = canvas.parentElement; const p = document.createElement('p'); p.className = 'stage-fallback';
    p.textContent = 'WebGL no está disponible en este navegador. Esta demo requiere aceleración gráfica.'; s.appendChild(p);
    return null;
  }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const programs = new Map();
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const program = (key, frag) => {
    if (programs.has(key)) return programs.get(key);
    const pr = gl.createProgram();
    gl.attachShader(pr, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, 'precision highp float;\n' + frag));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    const u = new Proxy({}, { get: (c, n) => (n in c ? c[n] : (c[n] = gl.getUniformLocation(pr, n))) });
    const o = { pr, u }; programs.set(key, o); return o;
  };
  const use = (o) => { gl.useProgram(o.pr); const loc = gl.getAttribLocation(o.pr, 'p'); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); };
  const view = fitCanvas(canvas, { context: null, onResize: () => gl.viewport(0, 0, canvas.width, canvas.height) });
  gl.viewport(0, 0, canvas.width, canvas.height);
  const texture = (source) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); return t;
  };
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  return { gl, program, use, view, texture, get lost() { return lost; }, draw() { gl.drawArrays(gl.TRIANGLES, 0, 6); } };
}

/** Smoothed pointer in UV space (0..1, y up) with idle autopilot. */
function pointerUV(canvas, auto = (t) => [0.5 + Math.cos(t * 0.7) * 0.25, 0.5 + Math.sin(t * 0.9) * 0.2]) {
  const s = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, active: false, down: false, vx: 0, vy: 0 };
  const set = (e) => { const r = canvas.getBoundingClientRect(); s.tx = (e.clientX - r.left) / r.width; s.ty = 1 - (e.clientY - r.top) / r.height; s.active = true; };
  canvas.addEventListener('pointermove', set);
  canvas.addEventListener('pointerdown', (e) => { s.down = true; canvas.setPointerCapture(e.pointerId); set(e); });
  canvas.addEventListener('pointerup', (e) => { s.down = false; if (e.pointerType !== 'mouse') s.active = false; });
  canvas.addEventListener('pointerleave', () => { if (!s.down) s.active = false; });
  s.update = (t, k = 0.15) => {
    if (!s.active) [s.tx, s.ty] = auto(t);
    const px = s.x, py = s.y; s.x = lerp(s.x, s.tx, k); s.y = lerp(s.y, s.ty, k); s.vx = s.x - px; s.vy = s.y - py;
  };
  return s;
}
const accentVec = () => { const { r, g, b } = hexToRgb(toHex(cssVar('--accent'))); return [r / 255, g / 255, b / 255]; };

/* ---------------- 3D·02 Shader playground ---------------- */
const COMMON = `uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uScale; uniform vec3 uAccent; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.02; a*=.5; } return v; }
vec3 pal(float t){ return .5+.5*cos(6.2832*(vec3(0.,.33,.67)+t)); }
vec2 uvc(){ vec2 p=(vUv-.5)*vec2(uRes.x/uRes.y,1.); return p/uScale; }
vec2 mc(){ return (uMouse-.5)*vec2(uRes.x/uRes.y,1.)/uScale; }
`;
const SHADERS = {
  plasma: `void main(){ vec2 p=uvc()*3.; vec2 m=mc()*3.; float t=uTime;
    float v=sin(p.x+t)+sin(p.y*1.3-t*.7)+sin(length(p-m)*3.-t*2.)+sin((p.x+p.y)*.7+t*.5);
    vec3 c=mix(pal(v*.15+t*.05), uAccent, .35+.25*sin(v)); c*=.75+.25*sin(v*3.);
    gl_FragColor=vec4(c,1.); }`,
  warp: `void main(){ vec2 p=uvc()*2.2; float t=uTime*.25; vec2 m=mc();
    vec2 q=vec2(fbm(p+t), fbm(p+vec2(5.2,1.3)-t));
    vec2 r=vec2(fbm(p+4.*q+vec2(1.7,9.2)+m), fbm(p+4.*q+vec2(8.3,2.8)));
    float f=fbm(p+4.*r);
    vec3 c=mix(vec3(.02,.03,.05), uAccent, clamp(f*f*2.,0.,1.));
    c=mix(c, vec3(.25,.8,1.), clamp(length(q)*.6,0.,1.)*.6); c=mix(c, vec3(1.,.42,.29), clamp(r.x*r.x,0.,1.)*.5);
    gl_FragColor=vec4(c*(.6+f),1.); }`,
  voronoi: `void main(){ vec2 p=uvc()*5.; float t=uTime*.6; vec2 m=mc()*5.;
    vec2 i=floor(p), f=fract(p); float d1=8., d2=8.; vec2 cell;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(hash(i+g), hash(i+g+19.)); o=.5+.45*sin(t+6.28*o);
      vec2 r=g+o-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; cell=i+g; } else if(d<d2) d2=d; }
    float e=sqrt(d2)-sqrt(d1); float glow=exp(-length(p-m)*.6);
    vec3 c=pal(hash(cell)*.6+.1)*.35 + uAccent*smoothstep(.06,.0,e)*(1.+glow*2.) + uAccent*glow*.25;
    gl_FragColor=vec4(c,1.); }`,
  tunnel: `void main(){ vec2 p=uvc()-mc()*.4; float a=atan(p.y,p.x); float r=length(p); float t=uTime;
    vec2 uv=vec2(a/3.1416, .4/r + t*.6);
    float g=smoothstep(.04,.0,abs(fract(uv.x*6.)-.5)-.44)+smoothstep(.06,.0,abs(fract(uv.y*2.)-.5)-.42);
    vec3 c=mix(vec3(.02), uAccent, g)*(r*1.8); c+=pal(uv.y*.1)*.15*r;
    gl_FragColor=vec4(c,1.); }`,
  julia: `void main(){ vec2 z=uvc()*1.6; vec2 c=vec2(-.75,.11)+ (mc())*.5 + .05*vec2(cos(uTime*.3),sin(uTime*.4));
    float n=0.; for(int i=0;i<90;i++){ z=vec2(z.x*z.x-z.y*z.y, 2.*z.x*z.y)+c; if(dot(z,z)>16.) break; n+=1.; }
    float s=n-log2(log2(max(dot(z,z),1.0001)))+4.; float k=s/90.;
    vec3 col=n>89.? vec3(0.) : mix(pal(k*1.5+uTime*.03), uAccent, .4)*sqrt(k)*1.4;
    gl_FragColor=vec4(col,1.); }`,
};
function shaderPlayground() {
  const canvas = $('#shader-canvas'), preset = $('#shader-preset'), scale = $('#shader-scale');
  const S = glStage(canvas); if (!S) return;
  const m = pointerUV(canvas);
  let acc = accentVec(); settings.subscribe(() => requestAnimationFrame(() => (acc = accentVec())));
  let prog;
  const pick = () => { try { prog = S.program(preset.value, COMMON + SHADERS[preset.value]); } catch (e) { console.error(e); } };
  preset.addEventListener('change', pick); pick();
  addTask('shader', (dt, t) => {
    if (S.lost || !prog) return; m.update(t);
    const { gl } = S; S.use(prog);
    gl.uniform2f(prog.u.uRes, canvas.width, canvas.height); gl.uniform1f(prog.u.uTime, t); gl.uniform2f(prog.u.uMouse, m.x, m.y);
    gl.uniform1f(prog.u.uScale, num(scale)); gl.uniform3fv(prog.u.uAccent, acc); S.draw();
  }, { el: canvas });
  registerDemo('demo-shader', { reset: pick });
}

/* ---------------- text texture shared by refraction + liquid ---------------- */
function makeTexture(kind) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d');
  const acc = toHex(cssVar('--accent')), a3 = toHex(cssVar('--accent-3')), a2 = toHex(cssVar('--accent-2'));
  if (kind === 'refract') {
    x.fillStyle = '#0b0d10'; x.fillRect(0, 0, 1024, 640);
    x.strokeStyle = 'rgba(255,255,255,.09)'; x.lineWidth = 2; for (let i = 0; i <= 1024; i += 48) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 640); x.stroke(); } for (let j = 0; j <= 640; j += 48) { x.beginPath(); x.moveTo(0, j); x.lineTo(1024, j); x.stroke(); }
    x.fillStyle = acc; x.font = '700 190px "Clash Display", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ZEPHYR', 512, 240);
    x.fillStyle = '#ffffff'; x.fillText('BLOWS', 512, 420);
    x.fillStyle = a3; x.font = '500 28px "JetBrains Mono", monospace'; x.fillText('refract(I, N, 1.0 / ior)', 512, 560);
  } else {
    const g = x.createLinearGradient(0, 0, 1024, 640); g.addColorStop(0, '#0a0c10'); g.addColorStop(1, '#14171d'); x.fillStyle = g; x.fillRect(0, 0, 1024, 640);
    for (let i = 0; i < 14; i++) { x.fillStyle = [acc, a3, a2][i % 3]; x.globalAlpha = 0.9; x.fillRect(i * 80 - 20, 0, 28, 640); }
    x.globalAlpha = 1; x.fillStyle = '#ffffff'; x.font = '700 150px "Clash Display", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 30; x.fillText('LÍQUIDO', 512, 320);
  }
  return c;
}

/* ---------------- 3D·03 Refraction lens ---------------- */
const REFRACT = `uniform sampler2D uTex; uniform vec2 uRes; uniform vec2 uMouse; uniform float uIor; uniform float uCA; uniform float uR; uniform float uTime; varying vec2 vUv;
vec2 cover(vec2 uv){ float ar=uRes.x/uRes.y, ta=1024./640.; vec2 s = ar>ta? vec2(1., ta/ar) : vec2(ar/ta, 1.); return (uv-.5)*s+.5; }
void main(){
  vec2 asp=vec2(uRes.x/uRes.y,1.); vec2 d=(vUv-uMouse)*asp; float r=length(d)/uR;
  vec2 uv=vUv; vec3 col;
  if(r<1.){
    float z=sqrt(1.-r*r); vec3 n=normalize(vec3(d/uR, z));
    vec3 I=vec3(0.,0.,-1.);
    vec3 tR=refract(I,n,1./(uIor)), tG=refract(I,n,1./(uIor+uCA*4.)), tB=refract(I,n,1./(uIor+uCA*8.));
    float th=z*uR*.9;
    col.r=texture2D(uTex, cover(uv+tR.xy*th/asp)).r; col.g=texture2D(uTex, cover(uv+tG.xy*th/asp)).g; col.b=texture2D(uTex, cover(uv+tB.xy*th/asp)).b;
    float fres=pow(1.-z,3.); col+=fres*.35; vec3 L=normalize(vec3(-.5,.6,.8)); col+=pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.),40.)*.9;
    col*=.92+.08*z; col=mix(col, col*1.1, smoothstep(.96,1.,r));
  } else { col=texture2D(uTex, cover(uv)).rgb*.9; float sh=smoothstep(1.25,1.,r)*.35; col*=1.-sh; }
  gl_FragColor=vec4(col,1.);
}`;
function refraction() {
  const canvas = $('#refract-canvas'), ior = $('#refract-ior'), ca = $('#refract-ca'), R = $('#refract-r');
  const S = glStage(canvas); if (!S) return;
  let prog; try { prog = S.program('refract', REFRACT); } catch (e) { console.error(e); return; }
  let tex = null; const build = () => { tex = S.texture(makeTexture('refract')); };
  build(); document.fonts && document.fonts.ready.then(build);
  settings.subscribe((c) => { if ('accent' in c || 'theme' in c) requestAnimationFrame(build); });
  const m = pointerUV(canvas, (t) => [0.5 + Math.cos(t * 0.5) * 0.3, 0.5 + Math.sin(t * 0.8) * 0.22]);
  addTask('refract', (dt, t) => {
    if (S.lost) return; m.update(t, 0.12); const { gl } = S; S.use(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(prog.u.uTex, 0);
    gl.uniform2f(prog.u.uRes, canvas.width, canvas.height); gl.uniform2f(prog.u.uMouse, m.x, m.y);
    gl.uniform1f(prog.u.uIor, num(ior)); gl.uniform1f(prog.u.uCA, num(ca)); gl.uniform1f(prog.u.uR, num(R)); gl.uniform1f(prog.u.uTime, t); S.draw();
  }, { el: canvas });
  registerDemo('demo-refract', { reset() {} });
}

/* ---------------- 3D·05 Liquid distortion ---------------- */
const N_TRAIL = 24;
const LIQUID = `uniform sampler2D uTex; uniform vec2 uRes; uniform vec4 uP[${N_TRAIL}]; uniform float uK; uniform float uTime; varying vec2 vUv;
vec2 cover(vec2 uv){ float ar=uRes.x/uRes.y, ta=1024./640.; vec2 s = ar>ta? vec2(1., ta/ar) : vec2(ar/ta, 1.); return (uv-.5)*s+.5; }
void main(){ vec2 asp=vec2(uRes.x/uRes.y,1.); vec2 off=vec2(0.); float energy=0.;
  for(int i=0;i<${N_TRAIL};i++){ vec4 p=uP[i]; vec2 d=(vUv-p.xy)*asp; float f=exp(-dot(d,d)*90.)*p.w; off+= d*f*-.5 + vec2(sin(d.y*40.+uTime*4.), cos(d.x*40.-uTime*4.))*f*.012; energy+=f; }
  off*=uK; vec2 uv=vUv+off;
  vec3 c=vec3(texture2D(uTex,cover(uv+off*.3)).r, texture2D(uTex,cover(uv)).g, texture2D(uTex,cover(uv-off*.3)).b);
  c+=energy*.08*uK; gl_FragColor=vec4(c,1.); }`;
function liquid() {
  const canvas = $('#liquid-canvas'), K = $('#liquid-k'), decay = $('#liquid-decay');
  const S = glStage(canvas); if (!S) return;
  let prog; try { prog = S.program('liquid', LIQUID); } catch (e) { console.error(e); return; }
  let tex; const build = () => { tex = S.texture(makeTexture('liquid')); }; build(); document.fonts && document.fonts.ready.then(build);
  settings.subscribe((c) => { if ('accent' in c || 'theme' in c) requestAnimationFrame(build); });
  const trail = Array.from({ length: N_TRAIL }, () => [0, 0, 0, 0]); let head = 0;
  const arr = new Float32Array(N_TRAIL * 4);
  const m = pointerUV(canvas, (t) => [0.5 + Math.sin(t * 1.1) * 0.35, 0.5 + Math.sin(t * 1.7) * 0.25]);
  let acc = 0;
  addTask('liquid', (dt, t) => {
    if (S.lost) return; m.update(t, 0.3);
    const speed = Math.hypot(m.vx, m.vy); acc += dt;
    if (acc > 1 / 60) { acc = 0; trail[head] = [m.x, m.y, 0, clamp(speed * 40, 0, 1.2) * (m.active ? 1 : 0.6)]; head = (head + 1) % N_TRAIL; }
    const dk = num(decay); trail.forEach((p, i) => { p[3] *= dk; arr.set(p, i * 4); });
    const { gl } = S; S.use(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(prog.u.uTex, 0);
    gl.uniform2f(prog.u.uRes, canvas.width, canvas.height); gl.uniform4fv(prog.u['uP[0]'], arr); gl.uniform1f(prog.u.uK, num(K) * settings.get('intensity')); gl.uniform1f(prog.u.uTime, t); S.draw();
  }, { el: canvas });
  registerDemo('demo-liquid', { reset() { trail.forEach((p) => (p[3] = 0)); } });
}

/* ---------------- 3D·04 Water heightfield (CPU, 2D canvas) ---------------- */
function water() {
  const canvas = $('#water-canvas'), damp = $('#water-damp'), rain = $('#water-rain');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, a, b, img, off, octx;
  const build = () => {
    const r = canvas.getBoundingClientRect(); const cell = env.coarse || settings.get('lowPower') ? 4 : 3;
    W = Math.max(40, Math.round(r.width / cell)); H = Math.max(30, Math.round(r.height / cell));
    a = new Float32Array(W * H); b = new Float32Array(W * H);
    off = document.createElement('canvas'); off.width = W; off.height = H; octx = off.getContext('2d'); img = octx.createImageData(W, H);
    canvas.width = Math.round(r.width * Math.min(env.dpr, 1.5)); canvas.height = Math.round(r.height * Math.min(env.dpr, 1.5));
  };
  new ResizeObserver(build).observe(canvas); build();
  const drop = (x, y, s = 1, rad = 3) => {
    const cx = Math.round(x * W), cy = Math.round(y * H);
    for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) {
      const X = cx + i, Y = cy + j; if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) continue;
      const d = Math.hypot(i, j) / rad; if (d <= 1) a[Y * W + X] += (1 - d * d) * 160 * s;
    }
  };
  let down = false;
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  canvas.addEventListener('pointerdown', (e) => { down = true; canvas.setPointerCapture(e.pointerId); const [x, y] = pos(e); drop(x, y, 2.2, 5); });
  canvas.addEventListener('pointermove', (e) => { const [x, y] = pos(e); if (down) drop(x, y, 0.7, 3); else if (e.pointerType === 'mouse') drop(x, y, 0.18, 2); });
  canvas.addEventListener('pointerup', () => (down = false)); canvas.addEventListener('pointercancel', () => (down = false));
  let accRGB = hexToRgb(toHex(cssVar('--accent-3'))); settings.subscribe(() => requestAnimationFrame(() => (accRGB = hexToRgb(toHex(cssVar('--accent-3'))))));
  let rainT = 0;
  addTask('water', (dt) => {
    rainT += dt; if (rain.checked && rainT > 0.18) { rainT = 0; drop(Math.random(), Math.random(), 0.8 + Math.random(), 2); }
    const dk = num(damp);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; b[i] = ((a[i - 1] + a[i + 1] + a[i - W] + a[i + W]) / 2 - b[i]) * dk;
    }
    [a, b] = [b, a];
    const d = img.data, { r: R, g: G, b: B } = accRGB;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; const nx = a[i - 1] - a[i + 1], ny = a[i - W] - a[i + W];
      const light = clamp((nx - ny) * 0.012, -1, 1); const h = clamp(a[i] * 0.01, -1, 1); const p = i * 4;
      const base = 0.18 + h * 0.12;
      d[p] = clamp(4 + R * base + light * 220, 0, 255); d[p + 1] = clamp(18 + G * base + light * 220, 0, 255); d[p + 2] = clamp(26 + B * base + light * 230, 0, 255); d[p + 3] = 255;
    }
    octx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }, { el: canvas });
  registerDemo('demo-water', { reset() { a.fill(0); b.fill(0); } });
}

/* ---------------- 3D·06 CSS 3D ---------------- */
function css3d() {
  const stage = $('#c3d-stage'), scene = $('#c3d-scene'), obj = $('#c3d-obj'), mode = $('#c3d-mode');
  $$('.c3d-f', obj).forEach((f, i) => f.style.setProperty('--k', i));
  let rx = -20, ry = 30, vx = 0, vy = 0.25, drag = null;
  stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; stage.setPointerCapture(e.pointerId); vx = vy = 0; });
  stage.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; ry += dx * 0.5; rx -= dy * 0.5; vy = dx * 0.5; vx = -dy * 0.5; });
  const end = () => (drag = null); stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.tabIndex = 0; stage.setAttribute('role', 'img'); stage.setAttribute('aria-label', 'Objeto 3D en CSS; usa las flechas para rotar');
  stage.addEventListener('keydown', (e) => { const m = { ArrowLeft: [0, -10], ArrowRight: [0, 10], ArrowUp: [10, 0], ArrowDown: [-10, 0] }[e.key]; if (m) { e.preventDefault(); rx += m[0]; ry += m[1]; vx = vy = 0; } });
  mode.addEventListener('change', () => (scene.dataset.mode = mode.value));
  const fit = () => { const w = stage.clientWidth; scene.style.scale = scene.dataset.mode === 'ring' ? Math.min(1, w / 440) : Math.min(1, w / 300); };
  new ResizeObserver(fit).observe(stage); mode.addEventListener('change', fit);
  addTask('css3d', (dt) => {
    if (!drag) { ry += vy; rx += vx; vx *= 0.95; vy = lerp(vy, 0.25 * settings.get('speed'), 0.02); }
    obj.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  }, { el: stage, respectReduced: false });
  registerDemo('demo-css3d', { reset() { rx = -20; ry = 30; vx = 0; vy = 0.25; scene.dataset.mode = 'cube'; fit(); } });
}

/* ---------------- 3D·07 Multilayer depth ---------------- */
function layers() {
  const st = $('#layers-stage'), lys = $$('.ly', st), depth = $('#ly-depth'), dof = $('#ly-dof');
  let tx = 0, ty = 0, x = 0, y = 0, on = false;
  const pt = (e) => { const r = st.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width) * 2 - 1; ty = ((e.clientY - r.top) / r.height) * 2 - 1; on = true; };
  st.addEventListener('pointermove', pt); st.addEventListener('pointerdown', (e) => { st.setPointerCapture(e.pointerId); pt(e); });
  st.addEventListener('pointerleave', () => (on = false)); st.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') on = false; });
  const applyDof = () => lys.forEach((l) => { const z = +l.dataset.z; l.style.filter = dof.checked ? `blur(${Math.abs(z - 3) * 0.9}px)` : 'none'; });
  dof.addEventListener('change', applyDof); applyDof();
  addTask('layers', (dt, t) => {
    if (!on) { tx = Math.sin(t * 0.5) * 0.5; ty = Math.cos(t * 0.4) * 0.3; }
    x = lerp(x, tx, 0.08); y = lerp(y, ty, 0.08); const k = num(depth) * settings.get('intensity');
    lys.forEach((l) => { const z = +l.dataset.z; l.style.transform = `translate3d(${-x * z * 6 * k}px, ${-y * z * 3 * k}px, 0) scale(${1 + z * 0.01})`; });
  }, { el: st });
  registerDemo('demo-layers', { reset() { applyDof(); } });
}

/* ---------------- 3D·08 Page transitions ---------------- */
const THUMBS = ['linear-gradient(135deg,#c6ff4a,#1c2a06)', 'linear-gradient(135deg,#3fd5ff,#082233)', 'linear-gradient(135deg,#ff6b4a,#2b0d07)', 'linear-gradient(135deg,#b88aff,#1a0f33)', 'linear-gradient(135deg,#f5d76e,#2c2206)', 'linear-gradient(135deg,#ff9de2,#2d0a22)'];
function pageTransitions() {
  const app = $('#mini-app'), view = $('#mini-view'), nav = $$('.mini-nav button', app), type = $('#pt-type'), sup = $('#vt-support');
  const hasVT = typeof document.startViewTransition === 'function';
  sup.textContent = hasVT ? 'View Transitions API ✓' : 'Respaldo: Web Animations';
  let page = 0, sel = 0;
  const render = () => {
    if (page === 0) view.innerHTML = `<div class="mv-gallery">${THUMBS.map((b, i) => `<button type="button" class="mv-thumb" style="--tb:${b}" data-i="${i}" aria-label="Abrir elemento ${i + 1}"></button>`).join('')}</div>`;
    else if (page === 1) view.innerHTML = `<div class="mv-hero" style="--tb:${THUMBS[sel]}"></div><h4>Elemento ${sel + 1}</h4><p>El bloque de color se transforma desde la miniatura gracias al elemento compartido.</p>`;
    else view.innerHTML = `<div class="mv-settings"><span>Tema oscuro</span><span>Animaciones reducidas</span><span>Calidad: alta</span></div>`;
    nav.forEach((b, i) => (i === page ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    $$('.mv-thumb', view).forEach((t) => t.addEventListener('click', () => go(1, +t.dataset.i)));
  };
  const name = (on) => {
    // shared-element naming for the morph transition
    $$('[style*="view-transition-name"]', view).forEach((e) => (e.style.viewTransitionName = ''));
    if (!on) return;
    const el = page === 0 ? $(`.mv-thumb[data-i="${sel}"]`, view) : $('.mv-hero', view);
    if (el) el.style.viewTransitionName = 'mv-shared';
  };
  const go = (p, s = sel) => {
    if (p === page && s === sel) return;
    const dir = p >= page ? 1 : -1; const t = type.value;
    const swap = () => { page = p; sel = s; render(); if (t === 'morph') name(true); };
    if (!settings.get('reducedMotion') && hasVT && t === 'morph') {
      name(true); app.dataset.vt = 'morph';
      const vt = document.startViewTransition(swap);
      vt.finished.finally(() => { name(false); delete app.dataset.vt; });
      return;
    }
    if (settings.get('reducedMotion')) { swap(); return; }
    const frames = { slide: [[{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 40}%)`, opacity: 0 }], [{ transform: `translateX(${dir * 40}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }]], zoom: [[{ transform: 'none', opacity: 1 }, { transform: 'scale(1.15)', opacity: 0 }], [{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }]], fade: [[{ opacity: 1 }, { opacity: 0 }], [{ opacity: 0 }, { opacity: 1 }]], morph: [[{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(8px)' }], [{ opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'blur(0)' }]] }[t];
    const d = 260 / settings.get('speed');
    view.animate(frames[0], { duration: d, easing: 'cubic-bezier(.7,0,.84,0)' }).onfinish = () => { swap(); view.animate(frames[1], { duration: d * 1.3, easing: 'cubic-bezier(.16,1,.3,1)' }); };
  };
  nav.forEach((b, i) => b.addEventListener('click', () => go(i)));
  render();
  registerDemo('demo-pagetrans', { reset() { page = 0; sel = 0; render(); } });
}

/* ---------------- 3D·09 Scroll-scrubbed timeline ---------------- */
function scrub() {
  const track = $('#scrub-track'), path = $('#scrub-path'), card = $('#scrub-card'), numEl = $('#scrub-num'), words = $('#scrub-words'), smooth = $('#scrub-smooth'), rot = $('#scrub-rot');
  words.innerHTML = words.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
  const ws = $$('.w', words);
  let p = 0, last = -1;
  addTask('scrub', () => {
    const r = track.getBoundingClientRect(); const total = r.height - innerHeight * 0.8;
    const target = clamp((-r.top + 80) / Math.max(1, total), 0, 1);
    p = lerp(p, target, num(smooth)); if (Math.abs(p - target) < 0.0005) p = target;
    if (Math.abs(p - last) < 0.0001) return; last = p;
    path.style.strokeDashoffset = String(1 - p);
    const R = num(rot);
    card.style.transform = `rotateY(${p * R}deg) rotateX(${Math.sin(p * Math.PI) * 18}deg) scale(${0.85 + Math.sin(p * Math.PI) * 0.25})`;
    numEl.textContent = Math.round(p * 100) + '%';
    const n = Math.round(p * ws.length); ws.forEach((w, i) => w.classList.toggle('is-on', i < n));
  }, { el: track, ignoreSpeed: true, respectReduced: false });
  registerDemo('demo-scrub', { reset() { last = -1; } });
}
