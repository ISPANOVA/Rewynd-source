/* A planet made of screens, all showing the same clip. Who may see it decides how many of them light up. */
const VS = `#version 300 es
precision highp float;uniform mat4 VP;uniform float Ro,T,Wv,On,Gr;uniform vec3 C;uniform vec2 Me;
layout(location=0)in vec4 a;/* lat, lon, rank, hash */
out vec2 q;out float li,ph,fr,ed,nk;
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
void main(){
  q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);float gs=a.z<=0.?Gr:1.;/* few clips: their screens are large and stand off the planet */vec2 p=(q-.5)*vec2(.208,.117)*gs;
  float lo=a.y+Ro;vec3 n=vec3(cos(a.x)*sin(lo),sin(a.x),cos(a.x)*cos(lo));
  vec3 e=vec3(cos(lo),0.,-sin(lo)),u=cross(n,e);
  vec3 f=normalize(vec3(0.,.56,.83));float d=acos(clamp(dot(n,f),-1.,1.));
  // the light travels outwards from the clip in the middle
  float arr=Wv-d*1.05;float ok=max(step(a.z,On),step(distance(a.xy,Me),.001));li=ok*smoothstep(0.,.12,arr);fr=ok*smoothstep(0.,.05,arr)*smoothstep(.55,.08,arr);nk=(1.-ok)*smoothstep(0.,.04,arr)*smoothstep(.16,.05,arr);/* the dark ones only catch a little white as it passes */
  float up=1.+(fr+nk*.35)*.035+li*.006+(gs-1.)*.022;
  vec3 w=(n*up+e*p.x*(1.+fr*.12)+u*p.y*(1.+fr*.12));
  ph=a.w;vec3 v=normalize(C-w);ed=max(dot(n,v),0.);
  gl_Position=VP*vec4(w,1.);if(ed<=0.02)gl_Position=vec4(2,2,2,1);
}`;
const FS = `#version 300 es
precision highp float;in vec2 q;in float li,ph,fr,ed,nk;out vec4 o;uniform sampler2D A;uniform float T,Fr,Bd;uniform vec2 Gd;
const vec3 Y=vec3(1.,.788,.235);
void main(){
  vec2 p=(q-.5)*vec2(16.,9.);vec2 r=abs(p)-vec2(8.,4.5)+vec2(1.15);if(p.x>0.&&p.y<0.)r=abs(p)-vec2(8.,4.5)+vec2(.35);float rad=(p.x>0.&&p.y<0.)?.35:1.15;
  float d=length(max(r,0.))+min(max(r.x,r.y),0.)-rad;float w=fwidth(d);float m=smoothstep(w*.5,-w*.5,d);if(m<=0.)discard;
  float f=Fr>0.?floor(ph*Fr):floor(mod(T*11.+ph*48.,48.));vec2 c=vec2(mod(f,Gd.x),floor(f/Gd.x));vec2 uv=(c+vec2(q.x,1.-q.y)*vec2(.984,.972)+vec2(.008,.014))/Gd;
  vec3 t=texture(A,uv).rgb;
  float g=smoothstep(.02,.55,ed);
  vec3 off=vec3(.050,.050,.056)+vec3(.030)*smoothstep(-.5,-.05,d)*1.;
  vec3 col=mix(off,t*1.06+vec3(.012),li);col=mix(col,Y,clamp(fr*.9,0.,1.)*(.4+.6*li)+fr*(1.-li)*.5);col=mix(col,vec3(.96,.96,.98),nk*.16);col=mix(col,Y,Bd*li*smoothstep(-.46-w,-.46+w,d));
  o=vec4(col*g,1.)*m;
}`;
const FS2 = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform vec4 B;uniform float Gl;void main(){vec2 p=(u*2.-1.)*vec2(B.w,1.);float d=length(p-B.xy)-B.z;
  float a=exp(-max(d,0.)*9.)*.55*step(0.,d)+exp(-max(d,0.)*42.)*.8*step(0.,d);float core=smoothstep(.004,-.004,d);float top=smoothstep(-.2,1.,(p.y-B.y)/B.z);
  o=vec4(vec3(1.,.788,.235)*a*Gl*top,a*Gl*top*.0+core);}`;
const VS2 = `#version 300 es
out vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
export async function globe(cv, img, o = {}) {
  const gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return null;
  const P = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x) } gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n) } return { p, u } };
  const a = P(VS, FS), b = P(VS2, FS2);
  // ---- rings of screens, every second one shifted like bricks
  const L = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = -9; r <= 9; r++) { const la = r * .138; const n = Math.max(3, Math.floor(Math.PI * 2 * Math.cos(la) / .232)); for (let i = 0; i < n; i++) L.push(la, (i + (r & 1) * .5) / n * Math.PI * 2, rnd(), rnd()) }
  // few clips: as many screens are lit as there are clips, large and gathered where you look; the rest of the planet waits in the dark
  const foc = [0, .6, .8], GR = !o.lit ? 1 : o.lit === 1 ? 2.5 : o.lit < 4 ? 1.8 : o.lit < 9 ? 1.3 : 1, lits = []; let RO = .4;
  if (o.lit) {
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), far = (i, j) => Math.abs(L[i * 4] - L[j * 4]) > .13 * GR || Math.abs(wrap(L[i * 4 + 1] - L[j * 4 + 1])) * Math.cos(L[i * 4]) > .226 * GR;
    const at = [...Array(L.length / 4).keys()].map(i => { const la = L[i * 4], lo = L[i * 4 + 1] + RO; return [i, -Math.pow(wrap(lo) * Math.cos(la), 2) - Math.pow((la - .6) * 1.9, 2)] }).sort((a, b) => b[1] - a[1]), on = [];
    for (const [i] of at) if (on.length < o.lit && on.every(j => far(i, j))) on.push(i);
    const l0 = L[on[0] * 4 + 1]; RO = -l0 - on.reduce((s, i) => s + wrap(L[i * 4 + 1] - l0), 0) / on.length;
    // their places go to the end of the list: what is drawn last lies on top
    const big = on.map((i, k) => [L[i * 4], L[i * 4 + 1], 0, (k + .5) / o.cells]), rest = []; for (let i = 0; i < L.length / 4; i++) if (!on.includes(i)) rest.push(L[i * 4], L[i * 4 + 1], 1, L[i * 4 + 3]);
    L.length = 0; L.push(...rest, ...big.flat()); for (let k = 0; k < big.length; k++) lits.push(rest.length / 4 + k);
  }
  const n = L.length / 4, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(L), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  // the screen that stands nearest to the middle right now: yours
  const dir = (i, r) => { const la = L[i * 4], lo = L[i * 4 + 1] + r; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)] };
  const nearest = (v) => { let b = 0, d = -2; for (let i = 0; i < n; i++) { const q = dir(i, ro), c = q[0] * v[0] + q[1] * v[1] + q[2] * v[2]; if (c > d) { d = c; b = i } } return b };
  let W = 1, H = 1, me = [9, 9], calm = false, still = !!o.still, glowTo = 1, last_ = null, ro = RO, v = o.still ? 0 : .05, drag = null, on = 1, wave = 9, raf = 0, last = 0, vis = false, T = 0, glow = 1;
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5) * Math.min(1, Math.sqrt(1.9e6 / Math.max(1, r.width * r.height * 2.25)) * 1.5); W = Math.max(2, Math.round(r.width * Math.min(d, 1.5))); H = Math.max(2, Math.round(r.height * Math.min(d, 1.5))); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H } };
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s } return o };
  const draw = () => {
    const as = W / H, fov = .62, D = o.dist ? o.dist(as) : 3.1, lift = o.lift ? o.lift(as) : .72, pit = .30, c = Math.cos(pit), s = Math.sin(pit), tt = 1 / Math.tan(fov / 2);
    const C = [0, D * s, D * c]; last_ = { as, tt, lift, D, c, s, C }; const view = [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, -D, 1]; const pj = [tt / as, 0, 0, 0, 0, tt, 0, 0, 0, lift, -(D + 2) / (D + 2 - .1) , -1, 0, 0, -2 * .1 * (D + 2) / (D + 2 - .1) * .5, 0];
    const VP = mul(pj, view);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const R = tt / Math.sqrt(D * D - 1); gl.bindVertexArray(null); gl.useProgram(b.p); gl.uniform4f(b.u.B, 0, -lift, R, as); gl.uniform1f(b.u.Gl, glow); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(a.p); gl.uniformMatrix4fv(a.u.VP, false, VP); gl.uniform1f(a.u.Ro, ro); gl.uniform1f(a.u.T, T); gl.uniform2fv(a.u.Me, me); gl.uniform1f(a.u.Fr, o.cells || 0); gl.uniform1f(a.u.Bd, o.lit ? 1 : 0); gl.uniform1f(a.u.Gr, GR); gl.uniform2fv(a.u.Gd, o.grid || [8, 6]); gl.uniform1f(a.u.Wv, wave); gl.uniform1f(a.u.On, on); gl.uniform3fv(a.u.C, C); gl.uniform1i(a.u.A, 0); gl.bindTexture(gl.TEXTURE_2D, t); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
  };
  const frame = (now) => { raf = 0; if (!vis || document.hidden) { last = 0; return } const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; T += dt; glow += (glowTo - glow) * Math.min(1, dt * 2.4); if (!drag) { const to = o.lit ? (RO + (still ? 0 : .11 * Math.sin(T * .35)) - ro) * .9 : calm || still ? 0 : .05; v += (to - v) * Math.min(1, dt * (o.lit ? 2.2 : 1.4)); ro += v * dt } wave = Math.min(9, wave + dt * 1.25); draw(); raf = requestAnimationFrame(frame) };
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, t: performance.now() }; v = 0; cv.setPointerCapture && cv.setPointerCapture(e.pointerId) }); cv.addEventListener('pointermove', (e) => { if (!drag) return; const n = performance.now(), dx = (e.clientX - drag.x) / cv.clientHeight * 1.5; ro += dx; v = .6 * v + .4 * dx / Math.max(.008, (n - drag.t) / 1000); drag = { x: e.clientX, t: n } });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { drag = null; v = Math.max(-3, Math.min(3, v)) });
  const ray = (e) => { // which screen is under the pointer
    const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2, { as, tt, lift, D, c, s, C } = last_; const vx = x * as / tt, vy = (y + lift) / tt, d = [vx, vy * c - s, -vy * s - c], l = Math.hypot(...d), u = d.map(a => a / l), b = C[0] * u[0] + C[1] * u[1] + C[2] * u[2], q = b * b - (D * D - 1); if (q < 0) return -1;
    const k = -b - Math.sqrt(q), h = [C[0] + u[0] * k, C[1] + u[1] * k, C[2] + u[2] * k];
    if (o.lit) { for (const i of lits) { const m = dir(i, ro), e = Math.hypot(m[0], m[2]), ex = [m[2] / e, 0, -m[0] / e], uy = [m[1] * ex[2], m[2] * ex[0] - m[0] * ex[2], -m[1] * ex[0]], w = h.map((a, j) => a - m[j]); if (Math.abs(w[0] * ex[0] + w[2] * ex[2]) < .104 * GR && Math.abs(w[0] * uy[0] + w[1] * uy[1] + w[2] * uy[2]) < .06 * GR) return i } return -1 }
    const i = nearest(h), m = dir(i, ro); return m[0] * h[0] + m[1] * h[1] + m[2] * h[2] > .9925 ? i : -1;
  };
  if (o.pick) { let p0 = null; cv.addEventListener('pointerdown', e => { p0 = [e.clientX, e.clientY] }); cv.addEventListener('click', e => { if (!p0 || Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) > 7) return; const i = ray(e); if (i >= 0) o.pick(Math.floor(L[i * 4 + 3] * o.cells)) }); cv.addEventListener('pointermove', e => { if (drag || e.pointerType === 'touch') return; const i = ray(e); cv.style.cursor = i >= 0 ? 'pointer' : 'grab'; o.over && o.over(i < 0 ? -1 : Math.floor(L[i * 4 + 3] * o.cells)) }); cv.addEventListener('pointerleave', () => o.over && o.over(-1)) }
  new ResizeObserver(() => { size(); if (!raf) draw() }).observe(cv); size();
  return { calm(x) { still = x }, set(k) { on = k; wave = 0; calm = k <= 0; glowTo = .3 + .7 * Math.pow(Math.max(0, k), .35); if (!o.lit) { const i = nearest(foc); me = [L[i * 4], L[i * 4 + 1]] } }, show(x) { vis = x; if (x && !raf) { last = 0; raf = requestAnimationFrame(frame) } }, still(wv, k, r) { wave = wv; on = k; if (r != null) ro = r; draw() }, draw, n };
}
