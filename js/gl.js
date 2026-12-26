// PROTOTYPE - NOT FOR PRODUCTION
// A small WebGL2 engine: instanced models with vertex animation, soft light and shadows, smooth edges, glow, and a
// miniature-lens finish. Reads the artists' models of js/meshes.js. No library, works offline.
(function (root) {
  const TD = root.TD;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  TD.rgb = rgb;

  // ---- Matrices, column major
  const M = TD.M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
    ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
    look(e, c, up = [0, 1, 0]) {
      const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
    },
    inv(m) {
      const a = Array.from(m), r = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
      for (let i = 0; i < 4; i++) {
        let p = i; for (let j = i + 1; j < 4; j++) if (Math.abs(a[i * 4 + j]) > Math.abs(a[i * 4 + p])) p = j;
        for (let k = 0; k < 4; k++) { [a[k * 4 + i], a[k * 4 + p]] = [a[k * 4 + p], a[k * 4 + i]]; [r[k * 4 + i], r[k * 4 + p]] = [r[k * 4 + p], r[k * 4 + i]]; }
        const d = a[i * 4 + i]; for (let k = 0; k < 4; k++) { a[k * 4 + i] /= d; r[k * 4 + i] /= d; }
        for (let j = 0; j < 4; j++) if (j !== i) { const f = a[i * 4 + j]; for (let k = 0; k < 4; k++) { a[k * 4 + j] -= f * a[k * 4 + i]; r[k * 4 + j] -= f * r[k * 4 + i]; } }
      }
      return new Float32Array(r);
    },
    apply(m, p) { const o = [0, 1, 2, 3].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); return [o[0] / o[3], o[1] / o[3], o[2] / o[3], o[3]]; },
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // ---- Model building. Forward is +x, up is +y. Options of every shape:
  // c: colour (or [bottom, top]); p: position; r: rotation, applied z then x then y; s: scale; e: glow 0-1;
  // g: gloss 0-1; flat: facets; a: movement [type, size, phase, speed]; v: pivot of the movement; m: also mirrored left to right.
  const MOVE = TD.MOVE = { swing: 1, flap: 2, aim: 3, bob: 4, spin: 5, flame: 6, sway: 7, wind: 8, roll: 9 };
  const lod = n => TD.lod < 1 ? Math.max(Math.min(n, 5), Math.round(n * TD.lod)) : n; // fewer facets on a slow phone
  const ready = {}, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  function unpack(name) {
    if (ready[name]) return ready[name]; const q = TD.MESHES[name]; if (!q) throw new Error('no model ' + name); const b = bytes(q.v), d = new DataView(b.buffer), n = b.length / 12, m = { lo: q.lo, hi: q.hi, parts: q.parts || {}, p: [], n: [], c: [], i: new Uint16Array(bytes(q.i).buffer) };
    for (let k = 0; k < n; k++) { const o = k * 12; m.p.push([0, 1, 2].map(j => q.lo[j] + d.getUint16(o + j * 2, true) / 65535 * q.s)); m.n.push([0, 1, 2].map(j => d.getInt8(o + 6 + j) / 127)); m.c.push([0, 1, 2].map(j => b[o + 9 + j] / 255)); }
    return ready[name] = m;
  }
  TD.unpack = unpack;
  class Geo {
    constructor() { this.f = []; this.top = 0; }
    /** Adds triangles: a list of [position, normal] threes, in the shape's own space. */
    put(o, tris) {
      if (o.m) { const { m, ...one } = o; this.put(one, tris); this.put(Object.assign(one, { flip: true }), tris); return this; }
      const cs = [].concat(o.c || '#ffffff').map(rgb), P = o.p || [0, 0, 0], R = o.r || [0, 0, 0], S = o.s == null ? [1, 1, 1] : [].concat(o.s).length === 1 ? [o.s, o.s, o.s] : o.s;
      const V = o.v || P, a = o.a ? [MOVE[o.a[0]], o.a[1], o.a[2] || 0, o.a[3] || 0] : [0, 0, 0, 0], z = o.flip ? -1 : 1;
      if (o.flip && a[0] === MOVE.swing) a[2] += Math.PI; if (o.flip && (a[0] === MOVE.flap || a[0] === MOVE.sway)) a[1] = -a[1];
      const [sx, cx, sy, cy, sz, cz] = [Math.sin(R[0]), Math.cos(R[0]), Math.sin(R[1]), Math.cos(R[1]), Math.sin(R[2]), Math.cos(R[2])];
      const al = Math.round((o.e ? 0.5 + o.e * 0.5 : Math.min(0.49, (o.g || 0) * 0.49)) * 255) / 255, F = this.f, two = cs.length > 1, C0 = cs[0], C1 = cs[1], vz = V[2] * z;
      let y0 = 1e9, y1 = -1e9; if (two) for (const [q] of tris) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } const dy = y1 - y0 || 1;
      const W = [0, 1, 2].map(() => new Float64Array(6)), turn = (x, y, w, t, k) => { let u = x * cz - y * sz; y = x * sz + y * cz; x = u; u = y * cx - w * sx; w = y * sx + w * cx; t[k] = x * cy + w * sy; t[k + 1] = u; t[k + 2] = -x * sy + w * cy; }; // z, then x, then y
      for (let i = 0; i < tris.length; i += 3) {
        for (let h = 0; h < 3; h++) { const q = tris[i + h][0], n = tris[i + h][1], t = W[h], a = n[0] / S[0], b = n[1] / S[1], c = n[2] / S[2], l = Math.sqrt(a * a + b * b + c * c) || 1; turn(q[0] * S[0], q[1] * S[1], q[2] * S[2], t, 0); t[0] += P[0]; t[1] += P[1]; t[2] = (t[2] + P[2]) * z; turn(a / l, b / l, c / l, t, 3); t[5] *= z; }
        const e0 = z < 0 ? 2 : 0, e2 = 2 - e0; let n = null; if (o.flat) { const a = W[e0], b = W[1], c = W[e2]; n = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]])); }
        for (let h = 0; h < 3; h++) {
          const v = z < 0 ? 2 - h : h, t = W[v], T = tris[i + v], own = T[2]; let r, g, b; if (own) { r = own[0]; g = own[1]; b = own[2]; } else if (two) { const f = (T[0][1] - y0) / dy; r = C0[0] + (C1[0] - C0[0]) * f; g = C0[1] + (C1[1] - C0[1]) * f; b = C0[2] + (C1[2] - C0[2]) * f; } else { r = C0[0]; g = C0[1]; b = C0[2]; }
          F.push(t[0], t[1], t[2], n ? n[0] : t[3], n ? n[1] : t[4], n ? n[2] : t[5], r, g, b, al, V[0], V[1], vz, a[0], a[1], a[2], a[3]); if (t[1] > this.top) this.top = t[1];
        }
      }
      return this;
    }
    /** Triangles of a grid of points; normals from the grid itself. */
    grid(o, nu, nv, fn) {
      const P = [], N = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [q, n] = fn(i / nu, j / nv); P.push(q); N.push(n); }
      const t = [], w = nu + 1;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; for (const k of [a, c, b, b, c, d]) t.push([P[k], N[k]]); }
      return this.put(o, t);
    }
    ball(o, rx, ry = rx, rz = rx, n = 10) {
      n = lod(n);
      return this.grid(o, n, Math.max(5, Math.round(n * 0.6)), (u, v) => { const a = u * 6.2832, b = v * 3.14159, q = [Math.sin(b) * Math.cos(a), Math.cos(b), -Math.sin(b) * Math.sin(a)]; return [[q[0] * rx, q[1] * ry, q[2] * rz], norm([q[0] / rx, q[1] / ry, q[2] / rz])]; });
    }
    /** Turned shape: profile of [radius, height], bottom to top. */
    lathe(o, pr, n = 10) {
      n = lod(n);
      const L = pr.length - 1;
      return this.grid(o, n, L, (u, v) => {
        const i = Math.round((1 - v) * L), a = u * 6.2832, p = pr[i], b = pr[Math.max(0, i - 1)], c = pr[Math.min(L, i + 1)], s = norm([c[1] - b[1], b[0] - c[0], 0]);
        return [[p[0] * Math.cos(a), p[1], -p[0] * Math.sin(a)], [s[0] * Math.cos(a), s[1], -s[0] * Math.sin(a)]];
      });
    }
    /** Cylinder or cone standing on its base, with caps. */
    cyl(o, rb, rt, h, n = 10) {
      n = lod(n);
      const t = [], P = (r, y, i) => { const a = i / n * 6.2832; return [r * Math.cos(a), y, -r * Math.sin(a)]; }, s = Math.atan2(rb - rt, h);
      for (let i = 0; i < n; i++) {
        const N = k => { const a = k / n * 6.2832; return [Math.cos(a) * Math.cos(s), Math.sin(s), -Math.sin(a) * Math.cos(s)]; }, a = P(rb, 0, i), b = P(rb, 0, i + 1), c = P(rt, h, i), d = P(rt, h, i + 1);
        t.push([a, N(i)], [b, N(i + 1)], [d, N(i + 1)]); if (rt) t.push([a, N(i)], [d, N(i + 1)], [c, N(i)]);
        if (rt) t.push([[0, h, 0], [0, 1, 0]], [c, [0, 1, 0]], [d, [0, 1, 0]]); if (rb) t.push([[0, 0, 0], [0, -1, 0]], [b, [0, -1, 0]], [a, [0, -1, 0]]);
      }
      return this.put(o, t);
    }
    box(o, w, h, d) {
      const t = [], f = (n, u, v) => { const c = (a, b) => [0, 1, 2].map(i => (n[i] + u[i] * a + v[i] * b) * [w, h, d][i] / 2); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) t.push([c(a, b), n]); };
      f([1, 0, 0], [0, 0, -1], [0, 1, 0]); f([-1, 0, 0], [0, 0, 1], [0, 1, 0]); f([0, 1, 0], [1, 0, 0], [0, 0, -1]); f([0, -1, 0], [1, 0, 0], [0, 0, 1]); f([0, 0, 1], [1, 0, 0], [0, 1, 0]); f([0, 0, -1], [-1, 0, 0], [0, 1, 0]);
      return this.put(o, t);
    }
    torus(o, R, r, n = 14, m = 6, arc = 6.2832) { n = lod(n); m = Math.min(m, lod(m)); return this.grid(o, n, m, (u, v) => { const a = u * arc, b = -v * 6.2832, q = R + r * Math.cos(b); return [[q * Math.cos(a), r * Math.sin(b), -q * Math.sin(a)], [Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a)]]; }); }
    /** A cut stone: a prism ending in points. */
    gem(o, r, h, n = 6, low = 0.25, hi = 0.65) { return this.lathe(Object.assign({ flat: true }, o), [[0, 0], [r * 0.8, h * low * 0.6], [r, h * low], [r * 0.85, h * hi], [0, h]], n); }
    /** A flat outline in x-y given thickness along z. */
    slab(o, pts, th) {
      let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) pts = [...pts].reverse();
      const t = [], h = th / 2, cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = norm([q[1] - p[1], p[0] - q[0], 0]);
        t.push([[cx, cy, h], [0, 0, 1]], [[p[0], p[1], h], [0, 0, 1]], [[q[0], q[1], h], [0, 0, 1]], [[cx, cy, -h], [0, 0, -1]], [[q[0], q[1], -h], [0, 0, -1]], [[p[0], p[1], -h], [0, 0, -1]]);
        const a = [p[0], p[1], h], b = [p[0], p[1], -h], c = [q[0], q[1], -h], d = [q[0], q[1], h]; t.push([a, n], [b, n], [c, n], [a, n], [c, n], [d, n]); });
      return this.put(o, t);
    }
    /** A rough boulder. */
    rock(o, rx, ry = rx, rz = rx, seed = 1, n = 7) {
      const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
      return this.grid(Object.assign({ flat: true }, o), n, 5, (u, v) => { const i = Math.round(u * n) % n, j = Math.round(v * 5), a = i / n * 6.2832 + (j % 2) * 0.35, b = v * 3.14159, k = j === 0 || j === 5 ? 0.95 : 0.8 + h(i, j) * 0.32; return [[Math.sin(b) * Math.cos(a) * rx * k, Math.cos(b) * ry * k, -Math.sin(b) * Math.sin(a) * rz * k], [0, 1, 0]]; });
    }
    /** An artist's model from TD.MESHES. o.part: one named piece only, o.not: all but these; o.paint(rgb): changes its colours; o.fit: its height. */
    mesh(name, o = {}) {
      const m = unpack(name), { part, not, paint, fit, ...rest } = o, cut = part ? [m.parts[part]] : not ? Object.keys(m.parts).filter(k => !not.includes(k)).map(k => m.parts[k]) : [[0, m.i.length]], t = [];
      for (const [a, n] of cut) for (let k = a; k < a + n; k++) { const i = m.i[k]; t.push([m.p[i], m.n[i], paint ? paint(m.c[i], m.n[i]) : m.c[i]]); }
      if (fit) rest.s = fit / (m.hi[1] - m.lo[1]); return this.put(rest, t);
    }
    data() { return new Float32Array(this.f); }
  }
  TD.Geo = Geo;

  // ---- Shaders
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
  const LIGHT = `
uniform vec3 uSun, uSunC, uSky, uGnd, uFogC, uEye; uniform float uTime, uShOn, uCloud, uFog; uniform mat4 uSh; uniform highp sampler2DShadow uShT;
uniform vec4 uLp[6]; uniform vec3 uLc[6];
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float shade(vec3 w, vec3 n){
  float s=1.; if(uShOn>.5){ vec4 q=uSh*vec4(w+n*.035,1.); vec3 c=q.xyz/q.w*.5+.5; if(all(greaterThan(c,vec3(0.)))&&all(lessThan(c,vec3(1.)))){ s=0.; float px=1.5/float(textureSize(uShT,0).x), a=hash(gl_FragCoord.xy)*1.57; vec2 r=vec2(cos(a),sin(a))*px, t=vec2(-r.y,r.x); c.z-=.0012; s=(texture(uShT,vec3(c.xy+r,c.z))+texture(uShT,vec3(c.xy-r,c.z))+texture(uShT,vec3(c.xy+t,c.z))+texture(uShT,vec3(c.xy-t,c.z)))*.25; } }
  float c=noise(w.xz*.22+uTime*vec2(.07,.03))*.7+noise(w.xz*.55+uTime*vec2(.1,.04))*.3; return s*mix(1.,smoothstep(.3,.55,c)*.3+.7,uCloud);
}
vec3 lit(vec3 alb, vec3 n, vec3 w, float gloss){
  float d=dot(n,uSun), k=smoothstep(-.08,.8,d)*shade(w,n);
  vec3 a=mix(uGnd,uSky,smoothstep(-.7,1.,n.y)), l=a+uSunC*k*1.12;
  for(int i=0;i<6;i++){ vec3 v=uLp[i].xyz-w; float r=uLp[i].w; if(r>0.){ float q=max(0.,1.-length(v)/r); l+=uLc[i]*q*q*(.4+.6*max(0.,dot(n,normalize(v)))); } }
  vec3 c=alb*l; vec3 e=normalize(uEye-w);
  if(gloss>.01){ float s=max(0.,dot(n,normalize(uSun+e))); c+=(uSunC*.7+uSky*.3)*(pow(s,18.+gloss*70.)*gloss*1.1)*(.3+.7*k); }
  return c;
}
vec3 fog(vec3 c, vec3 w){ vec2 q=(w.xz-vec2(6.4,3.4))/vec2(1.5,1.); float f=smoothstep(6.,13.,length(q))*uFog; return mix(c,uFogC,f); }
`;
  const VS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec3 aPiv; layout(location=4) in vec4 aMov;
layout(location=5) in vec4 iPos; layout(location=6) in vec4 iScl; layout(location=7) in vec4 iTnt; layout(location=8) in vec4 iAni;
uniform mat4 uVP; uniform float uTime; out vec3 vW, vN; out vec4 vC, vT; 
void rX(inout vec3 p,float a){ float s=sin(a),c=cos(a); p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); }
void rY(inout vec3 p,float a){ float s=sin(a),c=cos(a); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); }
void rZ(inout vec3 p,float a){ float s=sin(a),c=cos(a); p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
void main(){
  vec3 p=aPos,n=aNor; float ty=aMov.x,am=aMov.y,t=iAni.x*aMov.w+aMov.z;
  if(ty>.5){ vec3 q=p-aPiv;
    if(ty<1.5){ float a=am*sin(t); rZ(q,a); rZ(n,a); }
    else if(ty<2.5){ float a=am*sin(t); rX(q,a); rX(n,a); }
    else if(ty<3.5){ q.x-=iAni.w*am; if(aMov.w>.5){ rZ(q,iAni.z); rZ(n,iAni.z); } rY(q,iAni.y); rY(n,iAni.y); }
    else if(ty<4.5){ q.y+=am*sin(t); }
    else if(ty<5.5){ float a=t; rY(q,a); rY(n,a); }
    else if(ty<6.5){ float h=max(q.y,0.); q.x+=am*h*sin(t+h*7.); q.z+=am*h*cos(t*.83+h*6.); }
    else if(ty<7.5){ float a=am*sin(t); rY(q,a); rY(n,a); }
    else if(ty<8.5){ float h=max(q.y,0.); float a=sin(uTime*1.7+iPos.x*1.3+iPos.z*.9)+.5*sin(uTime*3.9+iPos.x*2.7); q.x+=am*h*a; q.z+=am*h*a*.3; }
    else { float a=t; rZ(q,-a); rZ(n,-a); }
    p=q+aPiv; }
  p*=iScl.xyz; n/=iScl.xyz; rZ(p,iScl.w); rZ(n,iScl.w); rY(p,iPos.w); rY(n,iPos.w);
  vW=p+iPos.xyz; vN=n; vC=aCol; vT=iTnt; gl_Position=uVP*vec4(vW,1.);
}`;
  const FS = HEAD + LIGHT + `
in vec3 vW,vN; in vec4 vC,vT; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  vec3 n=normalize(vN), alb=vC.rgb*vT.rgb; float em=max(0.,vC.a-.5)*2., gl=vC.a<.5?vC.a*2.:0.;
  vec3 c=lit(alb,n,vW,gl); vec3 e=normalize(uEye-vW); float rim=pow(1.-max(0.,dot(n,e)),2.6); c+=(uSky*.55+uSunC*.35)*(alb*.75+.25)*rim*.42*max(0.,n.y*.7+.45);
  c=mix(c,alb*1.15,em); float up=clamp(-vT.a,0.,1.); c=mix(c,alb*1.08,up*.7)+vec3(1.,.9,.66)*pow(1.-max(0.,dot(n,e)),2.3)*up*.6; float fl=clamp(vT.a,0.,1.); c=mix(c,vec3(1.),fl*.8);
  o0=vec4(fog(c,vW),1.); o1=vec4(alb*em*(1.-fl)*.9,1.);
}`;
  const FSH = HEAD + `out vec4 o; void main(){ o=vec4(1.); }`;
  // The ground: uMask holds the distance to the road (r), to the nearest pond (g) and to a stone base (b), in world units / 2
  const VSG = HEAD + `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP; out vec3 vW,vN; void main(){ vW=aPos; vN=aNor; gl_Position=uVP*vec4(aPos,1.); }`;
  const FSG = HEAD + LIGHT + `
in vec3 vW,vN; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D uMask; uniform vec4 uRect; uniform vec3 uG[4],uR[4],uE,uW[4]; uniform float uLava,uSnow,uRel;
void main(){
  vec3 n=normalize(vN); vec2 p=vW.xz, uv=(p-uRect.xy)/uRect.zw; vec4 m=texture(uMask,uv); float rd=m.r*2., pd=m.g*2.-.5, em=0., gl=0.;
  vec2 st=1./vec2(textureSize(uMask,0)); vec2 g=vec2(texture(uMask,uv+vec2(st.x,0)).r-texture(uMask,uv-vec2(st.x,0)).r,texture(uMask,uv+vec2(0,st.y)).r-texture(uMask,uv-vec2(0,st.y)).r); g=length(g)>.0001?normalize(g):vec2(0.);
  float h2=noise(p*1.1), h3=noise(p*3.7), h4=noise(p*17.), wob=.02*sin(p.x*7.+sin(p.y*5.))+.014*sin(p.y*11.+p.x*3.);
  vec3 c=mix(uG[0],uG[1],smoothstep(.35,.65,h2*.7+h3*.3)); c=mix(c,uG[2],smoothstep(.62,.8,noise(p*.8+9.)*.6+h3*.4)*.35); c=mix(c,uG[3],smoothstep(.55,.85,h4*.5+h3*.5)*.28);
  float edge=.34+wob, lip=smoothstep(edge+.12,edge+.015,rd); c=mix(c,uG[3],lip*.65);
  if(uRel>.5){ vec3 en=normalize(vN); float sl=1.-en.y; lip=smoothstep(.45,.33,rd)*smoothstep(.27,.31,rd); c=mix(c,uG[3],lip*.5); vec3 soil=mix(uE,uR[2],.4+.35*sin(vW.y*46.+h3*3.)*.5); soil*=.9+.25*h4; float bank=smoothstep(.375,.36,rd+wob*.25); c=mix(c,soil,max(bank,smoothstep(.22,.42,m.a))); if(rd<.31) edge=.315; else edge=0.; }
  if(rd<edge){ float in_=smoothstep(edge-.02,edge-.09,rd); vec3 f=mix(uR[0],uR[1],smoothstep(.35,.7,h2*.4+h3*.6)); f=mix(f,uR[3],smoothstep(.6,.9,h4*.45+h3*.4)*.5); f=mix(f,uR[2],smoothstep(.16,.0,abs(abs(rd-.13)-.02+wob*.5)*3.)*.18*noise(p*9.));
    vec2 cel=floor(p*3.1), q=fract(p*3.1)-.5; float r=hash(cel+3.); if(r>.72&&rd<edge-.12){ vec2 o=(vec2(hash(cel),hash(cel+7.))-.5)*.6; float d=length((q-o)*vec2(1.,1.25)), z=.07+.1*fract(r*17.); f=mix(f,uR[2]*.86,smoothstep(z+.05,z,length((q-o-vec2(.0,.03))*vec2(1.,1.25)))*.7); f=mix(f,mix(uR[3],vec3(.93,.9,.84),.4),smoothstep(z,z-.035,d)); }
    vec3 wall=mix(uE,uR[2],.55)*(.86+.24*h3); f*=1.-.34*(1.-smoothstep(edge-.24,edge-.08,rd)*0.-smoothstep(edge-.04,edge-.24,rd)); c=mix(wall,f,in_); if(in_<1.) n=normalize(mix(vec3(-g.x,.35,-g.y),vec3(0,1,0),in_)); }
  if(pd<(uRel>.5?.24:.12)&&rd>edge) c=mix(uRel>.5?uW[3]:mix(uR[0],uR[3],.4),c,uRel>.5?smoothstep(.12,.22,pd+wob*1.4):smoothstep(.03,.11,pd+wob));
  if(pd<0.&&rd>edge){ n=vec3(0,1,0); vec2 q=p*3.2; float w=noise(q+vec2(uTime*.3,uTime*.2))+noise(q*1.5-vec2(uTime*.25,-uTime*.2)); float ln=1.-smoothstep(.0,.1,abs(w-1.02));
    c=mix(uW[0],uW[1],smoothstep(-.42,-.02,pd)); c=mix(c,uW[2],smoothstep(.3,.9,ln)*(uLava>.5?.9:.38)); float fo=-pd-.03-.018*sin(uTime*1.6+p.x*9.+p.y*8.); c=mix(uW[2],c,smoothstep(0.,.03,abs(fo))); gl=.9;
    if(uLava>.5) em=.55+smoothstep(.4,.7,ln)*.45; }
  if(uLava<-.5){ vec2 q=p*1.5+wob*4.; float w=noise(q+uTime*vec2(.22,.15))+noise(q*1.55-uTime*vec2(.18,-.13)), k=1.-smoothstep(.0,.12,abs(w-1.)); c+=vec3(.34,.62,.56)*k*k*.3*(1.-smoothstep(.3,.7,m.a)); } // light through the waves
  float ao=1.-.42*(1.-smoothstep(.0,.36,m.b*2.-.3));
  vec3 k=lit(c,n,vW,gl)*mix(ao,1.,em); k=mix(k,c*1.1,em);
  o0=vec4(fog(k,vW),1.); o1=vec4(c*em,1.);
}`;
  const VSQ = HEAD + `out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
  const FSB = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D uC; uniform vec2 uDir; void main(){ vec3 s=texture(uC,vU).rgb*.227; s+=(texture(uC,vU+uDir*1.385).rgb+texture(uC,vU-uDir*1.385).rgb)*.316; s+=(texture(uC,vU+uDir*3.23).rgb+texture(uC,vU-uDir*3.23).rgb)*.07; o=vec4(s,1.); }`;
  const FSF = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D uC,uB,uS; uniform float uLens,uBloom,uVig; uniform vec2 uEdge; uniform vec3 uTint; uniform vec4 uFlash; uniform float uFade;
void main(){ vec3 c=texture(uC,vU).rgb; float l=max(smoothstep(0.,.16,vU.y-uEdge.y),smoothstep(0.,.14,uEdge.x-vU.y))*uLens; c=mix(c,texture(uS,vU).rgb,l);
  c+=texture(uB,vU).rgb*uBloom; vec2 q=vU-.5; c*=1.-dot(q,q)*uVig; float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.14)*uTint; c=c*(1.+c*.12)/(1.+c*.2)*1.04; c=mix(c,uFlash.rgb,uFlash.a); o=vec4(c*uFade,1.); }`;
  // Sparks, smoke, rings and bolts: one instanced quad, its shape chosen per instance
  const VSP = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d; uniform mat4 uVP; uniform vec3 uRt,uUp,uEye; out vec2 vU; out vec4 vC; flat out vec4 vD; flat out float vS; out vec3 vP;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vU=q; vec3 p0=a.xyz,p1=vec3(a.w,b.xy),p; float w=b.z;
  if(d.w>.5) p=p0+vec3(q.x*w,0.,q.y*w); else { vec3 l=p1-p0; float L=length(l); if(L>.0001){ vec3 s=normalize(cross(l,uEye-p0)); p=mix(p0,p1,q.y*.5+.5)+s*q.x*w; } else { float s=sin(d.z),k=cos(d.z); vec2 r=vec2(q.x*k-q.y*s,q.x*s+q.y*k); p=p0+(uRt*r.x+uUp*r.y)*w; } }
  vP=p; vC=c; vD=d; vS=b.w; gl_Position=uVP*vec4(p,1.); }`;
  const FSP = HEAD + `in vec2 vU; in vec4 vC; flat in vec4 vD; flat in float vS; in vec3 vP; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform float uTime;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){ float r=length(vU), a=1.; vec3 c=vC.rgb; float g=1.; int s=int(vS+.5);
  float aa=fwidth(r)*1.2;
  if(s==0){ a=1.-smoothstep(1.-aa,1.,r); c=c*(1.-.4*smoothstep(.45,1.,r)); c=mix(c,vec3(1.),.75*(1.-smoothstep(.15,.42,length(vU-vec2(-.28,.34))))); }
  else if(s==1){ a=max(0.,1.-r); a*=a; }
  else if(s==2){ float w=vD.y; a=smoothstep(1.-w-aa,1.-w*.45,r)*(1.-smoothstep(1.-w*.25,1.,r)); c=mix(c,vec3(1.),smoothstep(1.-w*.6,1.-w*.3,r)*.45); }
  else if(s==3){ a=1.-smoothstep(.6,1.,abs(vU.x)); }
  else if(s==4){ a=(1.-smoothstep(.72,1.,r))*.86; float d=dot(vU,vec2(-.4,.75)); c*=mix(.8,1.12,smoothstep(-.6,.5,d)); g=0.; }
  else if(s==5){ float k=abs(vU.x)*abs(vU.y); a=(1.-smoothstep(.0,.05,k))*(1.-smoothstep(.5,1.,r)); a=max(a,1.-smoothstep(.1,.35,r)); }
  else if(s==6){ if(r>1.) discard; float an=atan(vU.y,vU.x)*vD.y/6.2832+uTime*.6; float e=smoothstep(1.-vD.z-aa,1.-vD.z,r)*(1.-smoothstep(1.-aa,1.,r))*smoothstep(.0,.08,fract(an))*(1.-smoothstep(.55,.63,fract(an))); a=max(e,.13+.1*smoothstep(.75,1.,r)); c=mix(c,vec3(1.),e*.35); g=e*.5; }
  else if(s==7){ float n=noise(vP.xz*6.+uTime*.6)+noise(vP.xz*11.-uTime*.5); if(r>.82+.18*noise(vP.xz*8.)) discard; c=n>1.15?vec3(1.,.86,.38):n>.8?vec3(.96,.5,.17):vec3(.72,.2,.1); if(r>.76) c=vec3(.42,.12,.1); }
  else if(s==8){ float k=abs(vU.x); a=1.-smoothstep(.3,1.,k); c=mix(c,vec3(1.),.8*(1.-smoothstep(.1,.45,k))); }
  else if(s==9){ float an=atan(vU.y,vU.x)+vD.z; float e=max(step(abs(r-.93),.035),step(abs(r-.62),.025)); e=max(e,step(abs(fract(an*8./6.2832)-.5),.05)*step(.62,r)*step(r,.93)); e=max(e,step(abs(max(abs(vU.x*cos(vD.z)-vU.y*sin(vD.z)),abs(vU.x*sin(vD.z)+vU.y*cos(vD.z)))-.42),.025)); a=e; }
  else if(s==10){ a=1.-smoothstep(max(0.,1.-max(aa,vD.y)),1.,r); g=0.; }
  else if(s==11){ float k=abs(vU.x)+abs(vU.y)*.8; a=1.-smoothstep(.85,1.,k); c=vU.x*.6+vU.y>0.?c*1.08:c*.78; g=0.; }
  else if(s==12){ // the war theme's seal: two thin rings, a band of runes, a six-pointed star, a soft halo
    float co=cos(vD.z),si=sin(vD.z); vec2 q=vec2(vU.x*co-vU.y*si,vU.x*si+vU.y*co); float px=fwidth(r), w=max(.009,px*.75), e=0.;
    #define LN(d) (1.-smoothstep(w,w+px*1.3,abs(d)))
    e=max(LN(r-.965),max(LN(r-.79),LN(r-.36)*.8));
    float t1=max(q.y,max(-.5*q.y+.866*q.x,-.5*q.y-.866*q.x)), t2=max(-q.y,max(.5*q.y+.866*q.x,.5*q.y-.866*q.x)); if(r<.79) e=max(e,.85*max(LN(t1-.39),LN(t2-.39)));
    float an=(atan(q.y,q.x)/6.2832+.5)*14., id=floor(an), h=hash(vec2(id,7.)); vec2 m=vec2((fract(an)-.5)*.34,r-.877); float gl=LN(m.x+(h>.5?.035:-.03))*step(abs(m.y),.055);
    gl=max(gl,LN(m.y-(h-.5)*.09-m.x*(h>.4?.9:-.8))*step(abs(m.x),.07)); if(h>.65) gl=max(gl,LN(m.y+.045)*step(abs(m.x),.05)); e=max(e,gl*step(.8,r)*step(r,.955));
    float halo=.3*exp(-abs(r-.88)*13.)+.13*(1.-smoothstep(.2,1.,r)); a=max(e,halo)*(1.-smoothstep(.985,1.,r)); c=mix(c,vec3(1.),e*.16); g=.35+.65*e; }
  a*=vC.a; if(a<.004) discard; o0=vec4(c*a,a*(1.-vD.x)); o1=vec4(c*a*g*vD.x,a*(1.-vD.x)); }`;

  const STR = 17, INS = 16, PAR = 16;
  /** The renderer. Null when the device has no WebGL2. */
  class Engine {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
      this.cv = canvas; this.lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
      this.p = { model: this.prog(VS, FS), shadow: this.prog(VS, FSH), ground: this.prog(VSG, FSG), blur: this.prog(VSQ, FSB), final: this.prog(VSQ, FSF), part: this.prog(VSP, FSP) };
      this.ibo = gl.createBuffer(); this.ibuf = new Float32Array(INS * 2048); this.batch = new Map(); this.statics = [];
      this.pbo = gl.createBuffer(); this.pbuf = new Float32Array(PAR * 1600); this.np = 0; this.under = 0;
      this.pvao = gl.createVertexArray(); gl.bindVertexArray(this.pvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbo); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, PAR * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
      this.none = gl.createVertexArray(); gl.bindVertexArray(null);
      this.shadowSize = 0; this.setShadow(1024); this.w = this.h = 0; this.aa = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    }
    prog(v, f) {
      const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader'); gl.attachShader(p, o); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
      const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size }; }
      return { p, u };
    }
    use(P, vals) {
      const gl = this.gl; gl.useProgram(P.p); let unit = 0;
      for (const k in vals) {
        const u = P.u[k], v = vals[k]; if (!u) continue;
        if (u.t === gl.FLOAT) gl.uniform1f(u.l, v); else if (u.t === gl.FLOAT_VEC2) gl.uniform2fv(u.l, v); else if (u.t === gl.FLOAT_VEC3) gl.uniform3fv(u.l, v); else if (u.t === gl.FLOAT_VEC4) gl.uniform4fv(u.l, v); else if (u.t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.l, false, v);
        else { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, unit++); }
      }
    }
    tex(w, h, fmt, type, inner, filter, data = null) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    rgba(w, h, filter, data) { const gl = this.gl; return this.tex(w, h, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, filter, data); }
    fbo(colors, depth) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f; }
    setShadow(n) {
      if (n === this.shadowSize) return; const gl = this.gl; if (this.shT) { gl.deleteTexture(this.shT); gl.deleteFramebuffer(this.shF); } this.shadowSize = n; const s = n || 4;
      this.shT = this.tex(s, s, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_COMPONENT24, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); this.shF = this.fbo([], this.shT);
    }
    /** Render targets for a picture of w x h. aa: smooth edges. */
    targets(w, h, aa = this.aa) {
      const gl = this.gl, rb = (f, a) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, aa, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; };
      const f1 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f1); const R = [rb(gl.RGBA8, gl.COLOR_ATTACHMENT0), rb(gl.RGBA8, gl.COLOR_ATTACHMENT1), rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)]; gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      const c = this.rgba(w, h, gl.LINEAR), g = this.rgba(w, h, gl.LINEAR), bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2), b = [0, 1, 2, 3].map(() => this.rgba(bw, bh, gl.LINEAR));
      return { w, h, bw, bh, R, c, g, b, f1, f2: this.fbo([c]), f4: this.fbo([g]), fb: b.map(t => this.fbo([t])) };
    }
    free(T) { const gl = this.gl; for (const r of T.R) gl.deleteRenderbuffer(r); for (const t of [T.c, T.g, ...T.b]) gl.deleteTexture(t); for (const f of [T.f1, T.f2, T.f4, ...T.fb]) gl.deleteFramebuffer(f); }
    /** From the smooth-edged buffers to plain pictures. */
    resolve(T) { const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f1); for (const [f, a] of [[T.f2, gl.COLOR_ATTACHMENT0], [T.f4, gl.COLOR_ATTACHMENT1]]) { gl.readBuffer(a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f1); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT]); }
    /** cw, ch: the canvas in device pixels; px: device pixels per picture pixel. */
    size(cw, ch, px) { if (this.cv.width !== cw || this.cv.height !== ch) { this.cv.width = cw; this.cv.height = ch; } const w = Math.max(2, Math.round(cw / px)), h = Math.max(2, Math.round(ch / px)); if (w !== this.w || h !== this.h || this.aa !== this.wasAa) { this.wasAa = this.aa; if (this.T) this.free(this.T); this.T = this.targets(w, h); this.w = w; this.h = h; } }

    /** Uploads a Geo. inst: a fixed Float32Array of instances for scenery. */
    model(geo, inst) {
      const gl = this.gl, src = geo.f, n = src.length / STR, buf = new ArrayBuffer(n * 56), f = new Float32Array(buf), b = new Uint8Array(buf);
      for (let i = 0; i < n; i++) { const s = i * STR, d = i * 14; for (let k = 0; k < 6; k++) f[d + k] = src[s + k]; for (let k = 0; k < 4; k++) b[(d + 6) * 4 + k] = Math.round(src[s + 6 + k] * 255); for (let k = 0; k < 7; k++) f[d + 7 + k] = src[s + 10 + k]; }
      const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
      const at = (i, c, t, nz, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, t, nz, 56, o); }; at(0, 3, gl.FLOAT, false, 0); at(1, 3, gl.FLOAT, false, 12); at(2, 4, gl.UNSIGNED_BYTE, true, 24); at(3, 3, gl.FLOAT, false, 28); at(4, 4, gl.FLOAT, false, 40);
      for (let i = 5; i < 9; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
      const m = { vao, vb, n, top: geo.top };
      if (inst) { m.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW); this.point(0); m.count = inst.length / INS; }
      gl.bindVertexArray(null); return m;
    }
    drop(m) { const gl = this.gl; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); if (m.ib) gl.deleteBuffer(m.ib); }
    point(off) { const gl = this.gl; for (let i = 0; i < 4; i++) gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, INS * 4, off + i * 16); }
    ground(pos, idx) { const gl = this.gl, vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, vb, ib, n: idx.length }; }

    begin() { this.batch.clear(); this.np = 0; this.under = 0; }
    /** One moving model this frame. o: x y z yaw s (or sx sy sz) pitch tint flash t aim tilt kick. A flash below 0 lights the model up at night. */
    add(m, o) {
      let l = this.batch.get(m); if (!l) this.batch.set(m, l = []); const s = o.s == null ? 1 : o.s, c = o.tint;
      l.push(o.x || 0, o.y || 0, o.z || 0, o.yaw || 0, s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1), o.pitch || 0, c ? c[0] : 1, c ? c[1] : 1, c ? c[2] : 1, o.flash || 0, o.t || 0, o.aim || 0, o.tilt || 0, o.kick || 0);
    }
    /** One quad: shape, from p0 (to p1 for a beam), half width, colour, and add (1 glows, 0 covers). */
    quad(shape, x, y, z, w, c, a, add = 1, o) {
      if (this.np >= 1600) return; const i = this.np++ * PAR, b = this.pbuf;
      b[i] = x; b[i + 1] = y; b[i + 2] = z; const q = o && o.to; b[i + 3] = q ? q[0] : x; b[i + 4] = q ? q[1] : y; b[i + 5] = q ? q[2] : z; b[i + 6] = w; b[i + 7] = shape === 9 && TD.war ? 12 : shape;
      b[i + 8] = c[0]; b[i + 9] = c[1]; b[i + 10] = c[2]; b[i + 11] = a; b[i + 12] = add; b[i + 13] = o && o.k || 0; b[i + 14] = o && o.rot || 0; b[i + 15] = o && o.flat ? 1 : 0;
    }

    /** Draws one picture. cam: {vp, eye, right, up, near, far}; env: the light and the finish. */
    render(cam, env, to, full) {
      const gl = this.gl, T = to || this.T, live = [];
      let n = 0; for (const [m, l] of this.batch) { live.push([m, n, l.length / INS]); n += l.length; }
      if (n > this.ibuf.length) this.ibuf = new Float32Array(n * 2); n = 0; for (const l of this.batch.values()) { this.ibuf.set(l, n); n += l.length; }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ARRAY_BUFFER, this.ibuf.subarray(0, Math.max(n, INS)), gl.DYNAMIC_DRAW);
      const solo = to && !full; const models = pass => { if (!solo) for (const s of this.statics) { if (s.small && (this.plain || pass === 0)) continue; gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.n, s.count); } gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo); for (const [m, o, c] of live) { gl.bindVertexArray(m.vao); this.point(o * 4); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, c); } };
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL);
      const sh = !solo && this.shadowSize > 0;
      if (sh) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.viewport(0, 0, this.shadowSize, this.shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.use(this.p.shadow, { uVP: env.shadow, uTime: env.time }); models(0); gl.disable(gl.POLYGON_OFFSET_FILL); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f1); gl.viewport(0, 0, T.w, T.h); gl.clearBufferfv(gl.COLOR, 0, solo ? [0, 0, 0, 0] : [...env.fog, 1]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clear(gl.DEPTH_BUFFER_BIT);
      const L = { uVP: cam.vp, uSun: env.sun, uSunC: env.sunC, uSky: env.sky, uGnd: env.gnd, uFogC: env.fog, uEye: cam.eye, uTime: env.time, uShOn: sh ? 1 : 0, uCloud: solo ? 0 : env.cloud, uFog: solo ? 0 : 1, uSh: env.shadow, uShT: this.shT, uLp: env.lp, uLc: env.lc };
      if (this.land && !solo) { this.use(this.p.ground, Object.assign({ uMask: this.land.mask }, L, this.land.u)); gl.bindVertexArray(this.land.vao); gl.drawElements(gl.TRIANGLES, this.land.n, gl.UNSIGNED_INT, 0); }
      this.use(this.p.model, L); models(1);
      gl.disable(gl.CULL_FACE);
      if (this.np && !to) {
        gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(this.pvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbo); gl.bufferData(gl.ARRAY_BUFFER, this.pbuf.subarray(0, this.np * PAR), gl.DYNAMIC_DRAW);
        this.use(this.p.part, { uVP: cam.vp, uRt: cam.right, uUp: cam.up, uEye: cam.eye, uTime: env.time }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.np); gl.disable(gl.BLEND); gl.depthMask(true);
      }
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.none); this.resolve(T); if (to) return;
      const blur = (src, i, r) => { gl.viewport(0, 0, T.bw, T.bh); let s = src; for (let k = 0; k < r; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb[i]); this.use(this.p.blur, { uC: s, uDir: [(1 + k) / T.bw, 0] }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb[i + 1]); this.use(this.p.blur, { uC: T.b[i], uDir: [0, (1 + k) / T.bh] }); gl.drawArrays(gl.TRIANGLES, 0, 3); s = T.b[i + 1]; } };
      if (env.bloom > 0) blur(T.g, 0, 2); if (env.lens > 0) blur(T.c, 2, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height);
      this.use(this.p.final, { uC: T.c, uB: T.b[1], uS: T.b[3], uLens: env.lens, uEdge: env.edge, uBloom: env.bloom, uVig: env.vig, uTint: env.tint, uFlash: env.flash, uFade: env.fade }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /** A model on a clear background, as a small canvas for the interface. */
    portrait(m, w, h, cam, env, o) {
      const gl = this.gl, keep = [this.batch, this.np]; this.batch = new Map(); this.np = 0; if (!this.PT || this.PT.w !== w || this.PT.h !== h) { if (this.PT) this.free(this.PT); this.PT = this.targets(w, h); }
      this.add(m, o); this.render(cam, env, this.PT); [this.batch, this.np] = keep; return this.read(this.PT); }
    /** The whole scene as a small canvas. */
    snap(w, h, cam, env) { const T = this.targets(w, h); this.render(cam, env, T, true); const cv = this.read(T); this.free(T); return cv; }
    read(T) {
      const gl = this.gl, { w, h } = T, px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, T.f2); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); g.putImageData(im, 0, 0); return cv;
    }
  }
  TD.Engine = Engine;
})(globalThis);
