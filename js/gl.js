// PROTOTYPE - NOT FOR PRODUCTION
// A small WebGL2 engine: instanced models with vertex animation, light kept in high range so that it can really
// glare, a wide bloom, a polished floor with mirror and carved channels, shock waves that bend the picture. No library.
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
  // c: colour (or [bottom, top]); p: position; r: rotation, applied z then x then y; s: scale; e: glow 0-1; g: polish 0-1;
  // flat: facets; a: movement [type, size, phase, speed]; v: pivot of the movement; m: also mirrored left to right.
  const MOVE = TD.MOVE = { swing: 1, flap: 2, aim: 3, bob: 4, spin: 5, flame: 6, sway: 7, pulse: 8, roll: 9 };
  const lod = n => TD.lod < 1 ? Math.max(Math.min(n, 5), Math.round(n * TD.lod)) : n; // fewer facets on a slow phone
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
    }    /** A machined plate: a convex outline [x, z] raised to height h, its top edge cut by b (and its bottom edge by b2). o.open: no top. */
    plate(o, pts, h, b = 0, b2 = 0) {
      let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area > 0) pts = [...pts].reverse(); const N = pts.length, t = [], up = [0, 1, 0];
      const inset = d => d ? pts.map((p, i) => { const a = pts[(i + N - 1) % N], c = pts[(i + 1) % N], e = (u, v) => { const x = v[0] - u[0], z = v[1] - u[1], l = Math.hypot(x, z) || 1; return [z / l, -x / l]; }, n = e(a, p), m = e(p, c), k = 1 + n[0] * m[0] + n[1] * m[1]; return [p[0] + (n[0] + m[0]) / k * d, p[1] + (n[1] + m[1]) / k * d]; }) : pts;
      const L = [[b2 ? inset(b2) : pts, 0]]; if (b2) L.push([pts, b2]); L.push([pts, h - b]); if (b) L.push([inset(b), h]);
      for (let k = 1; k < L.length; k++) { const [P, y0] = L[k - 1], [Q, y1] = L[k]; if (y1 - y0 < 1e-5 && P === Q) continue; for (let i = 0; i < N; i++) { const j = (i + 1) % N, A = [P[i][0], y0, P[i][1]], B = [P[j][0], y0, P[j][1]], C = [Q[i][0], y1, Q[i][1]], D = [Q[j][0], y1, Q[j][1]]; t.push([A, up], [B, up], [D, up], [A, up], [D, up], [C, up]); } }
      const T = L[L.length - 1][0]; if (!o.open) for (let i = 1; i < N - 1; i++) t.push([[T[0][0], h, T[0][1]], up], [[T[i][0], h, T[i][1]], up], [[T[i + 1][0], h, T[i + 1][1]], up]);
      return this.put(Object.assign({}, o, { flat: true }), t);
    }
    /** A regular prism with cut edges, one flat side facing +x. */
    prism(o, r, h, n = 6, b = 0.02, b2 = 0) { const a0 = Math.PI / n; return this.plate(o, Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * 6.28318) * r, -Math.sin(a0 + i / n * 6.28318) * r]), h, b, b2); }
    /** A block with cut edges, standing on its base. */
    block(o, w, h, d, b = 0.012, b2 = 0) { return this.plate(o, [[w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2]], h, b, b2); }
    /** A flat band standing up around the y axis, from angle a0 over arc, with real thickness. */
    band(o, r0, r1, h, n = 24, a0 = 0, arc = 6.28318) {
      n = Math.max(3, lod(n)); const t = [], P = (r, y, a) => [r * Math.cos(a), y, -r * Math.sin(a)], full = arc > 6.28;
      for (let i = 0; i < n; i++) { const a = a0 + i / n * arc, b = a0 + (i + 1) / n * arc, na = [Math.cos(a), 0, -Math.sin(a)], nb = [Math.cos(b), 0, -Math.sin(b)], q = (A, B, C, D, n1, n2) => t.push([A, n1], [B, n2], [D, n2], [A, n1], [D, n2], [C, n1]), neg = v => v.map(x => -x), up = [0, 1, 0], dn = [0, -1, 0];
        q(P(r1, 0, a), P(r1, 0, b), P(r1, h, a), P(r1, h, b), na, nb); q(P(r0, 0, b), P(r0, 0, a), P(r0, h, b), P(r0, h, a), neg(nb), neg(na)); q(P(r1, h, a), P(r1, h, b), P(r0, h, a), P(r0, h, b), up, up); q(P(r0, 0, a), P(r0, 0, b), P(r1, 0, a), P(r1, 0, b), dn, dn); }
      if (!full) for (const [a, s] of [[a0, -1], [a0 + arc, 1]]) { const n1 = [-Math.sin(a) * s, 0, -Math.cos(a) * s], A = P(r0, 0, a), B = P(r1, 0, a), C = P(r0, h, a), D = P(r1, h, a); if (s < 0) t.push([A, n1], [B, n1], [D, n1], [A, n1], [D, n1], [C, n1]); else t.push([B, n1], [A, n1], [C, n1], [B, n1], [C, n1], [D, n1]); }
      return this.put(o, t);
    }
    /** A faceted crystal: n sides, belly at height f of h, both ends pointed. */
    shard(o, r, h, n = 5, f = 0.38) { return this.lathe(Object.assign({ flat: true }, o), [[0, 0], [r, h * f], [r * 0.62, h * (f + (1 - f) * 0.55)], [0, h]], n); }
    data() { return new Float32Array(this.f); }
  }
  TD.Geo = Geo;

  // ---- Shaders. Colours come in as on a screen, are lit as real light, and go back at the very end.
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return noise(p)*.5+noise(p*2.03+7.1)*.27+noise(p*4.1+3.7)*.15+noise(p*8.3)*.08; }
vec3 lin(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
`;
  const TONE = `
vec3 curve(vec3 c){ return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.); }
// The film curve, holding on to the hue: strong light stays coloured and only its heart goes white
vec3 tone(vec3 c){ c=max(c,0.); float m=max(max(c.r,c.g),max(c.b,1e-4)); return pow(mix(curve(c),c/m*curve(vec3(m)),.62),vec3(1./2.2)); }
`;
  const NL = 12, LIGHT = `
uniform vec3 uSun, uSunC, uSky, uGnd, uEye, uAcc; uniform float uTime, uShOn; uniform mat4 uSh; uniform highp sampler2DShadow uShT;
uniform vec4 uLp[${NL}]; uniform vec3 uLc[${NL}]; uniform float uLn;
float shade(vec3 w, vec3 n){
  if(uShOn<.5) return 1.; vec4 q=uSh*vec4(w+n*.03,1.); vec3 c=q.xyz/q.w*.5+.5; if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.)))) return 1.;
  float px=1.6/float(textureSize(uShT,0).x), a=hash(gl_FragCoord.xy)*1.57; vec2 r=vec2(cos(a),sin(a))*px, t=vec2(-r.y,r.x); c.z-=.0014; return (texture(uShT,vec3(c.xy+r,c.z))+texture(uShT,vec3(c.xy-r,c.z))+texture(uShT,vec3(c.xy+t,c.z))+texture(uShT,vec3(c.xy-t,c.z)))*.25;
}
// The studio around: dark above, one wide cool panel, a thin line of the world's colour at the horizon
vec3 env(vec3 r){
  float y=r.y; vec3 c=mix(uGnd,uSky,smoothstep(-.3,.9,y)); float p=smoothstep(.72,.93,dot(r,normalize(uSun+vec3(-.55,.1,.25)))); c+=uSunC*p*.85; float q=smoothstep(.86,.97,dot(r,normalize(vec3(.8,.45,-.35)))); c+=uSky*q*3.; c+=uAcc*exp(-pow((y-.04)*9.,2.))*.28; return c;
}
vec3 lit(vec3 alb, vec3 n, vec3 w, float gloss, float wrap){
  vec3 e=normalize(uEye-w); float d=dot(n,uSun), sh=d>-.1||wrap>0.?shade(w,n):0., k=smoothstep(-wrap,1.,d)*sh, nv=max(0.,dot(n,e)), F=.05+.95*pow(1.-nv,5.);
  vec3 l=mix(uGnd,uSky,n.y*.5+.5)*1.5+uSunC*k, s=vec3(0.); float pw=8.+gloss*gloss*160.;
  for(int i=0;i<${NL};i++){ if(float(i)>=uLn) break; vec3 v=uLp[i].xyz-w; float D=length(v), q=max(0.,1.-D/uLp[i].w); if(q<=0.) continue; v/=max(D,.001); q*=q; float nl=dot(n,v); l+=uLc[i]*q*max(0.,nl*.8+.2); if(gloss>.02&&nl>0.) s+=uLc[i]*q*pow(max(0.,dot(n,normalize(v+e))),pw)*gloss*1.6; }
  vec3 c=alb*l; if(gloss>.02){ vec3 m=mix(vec3(.08),alb*2.2+.05,.55); s+=uSunC*sh*pow(max(0.,dot(n,normalize(uSun+e))),pw)*gloss*2.2; c+=s*m*3.+env(reflect(-e,n))*mix(m,vec3(1.),F)*gloss*(.45+.55*sh); }
  return c;
}
`;
  const VS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec3 aPiv; layout(location=4) in vec4 aMov;
layout(location=5) in vec4 iPos; layout(location=6) in vec4 iScl; layout(location=7) in vec4 iTnt; layout(location=8) in vec4 iAni;
uniform mat4 uVP; uniform float uTime; out vec3 vW, vN; out vec4 vC, vT; out float vY;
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
    else if(ty<5.5){ float a=t; if(am>0.){ rX(q,am); rX(n,am); } rY(q,a); rY(n,a); }
    else if(ty<6.5){ float h=max(q.y,0.); q.x+=am*h*sin(t+h*7.); q.z+=am*h*cos(t*.83+h*6.); }
    else if(ty<7.5){ float a=am*sin(t); rY(q,a); rY(n,a); }
    else if(ty<8.5){ q*=1.+am*sin(t); }
    else { float a=t; rZ(q,-a); rZ(n,-a); }
    p=q+aPiv; }
  p*=iScl.xyz; n/=iScl.xyz; vY=p.y; rZ(p,iScl.w); rZ(n,iScl.w); rY(p,iPos.w); rY(n,iPos.w);
  vW=p+iPos.xyz; vN=n; vC=vec4(lin(aCol.rgb),aCol.a); vT=vec4(iTnt.a<-2.5||iTnt.a>1.?lin(iTnt.rgb):iTnt.rgb,iTnt.a); gl_Position=uVP*vec4(vW,1.);
}`;
  // vT.a: 0..1 a white flash; above 1 the model burns away; -1..-2 it is being built, from the ground up; -3 only its light stands there
  const FS = HEAD + LIGHT + TONE + `
in vec3 vW,vN; in vec4 vC,vT; in float vY; out vec4 o; uniform float uClip,uTone;
void main(){
  if(uClip>.5&&vW.y<0.) discard; vec3 n=normalize(vN), e=normalize(uEye-vW), alb=vC.rgb; float em=max(0.,vC.a-.5)*2., gl=vC.a<.5?vC.a*2.:0., fx=vT.a, nv=max(0.,dot(n,e)); vec3 add=vec3(0.), tint=vT.rgb;
  if(fx>1.){ float k=fx-1., q=noise(vW.xy*9.+vW.z*7.)*.6+noise(vW.zy*17.+vW.x*5.)*.4; if(q<k) discard; add=tint*smoothstep(k+.16,k+.02,q)*7.; tint=vec3(1.); }
  else if(fx<-2.5){ if(fract(vW.y*24.-uTime*.9)<.42) discard; o=vec4(tint*(.35+2.2*pow(1.-nv,2.)+em*1.5),1.); return; }
  else if(fx<-1.){ float r=(-fx-1.)*1.25; if(vY>r) discard; add=vec3(.5,.8,1.)*smoothstep(r-.09,r,vY)*6.; }
  alb*=tint; vec3 c=lit(alb,n,vW,gl,.15); c+=(uSky*2.2+uAcc*.5)*pow(1.-nv,4.)*(.12+gl*.5)*max(0.,n.y*.6+.5);
  c=mix(c,alb*4.2,em)+add; c=mix(c,vec3(2.6),clamp(fx,0.,1.)*step(fx,1.)*.85);
  o=vec4(uTone>.5?tone(c*1.15):c,1.);
}`;
  const FSH = HEAD + `in vec4 vT; in float vY; in vec3 vW; out vec4 o; void main(){ if(vT.a<-2.5) discard; if(vT.a<-1.&&vY>(-vT.a-1.)*1.25) discard; if(vT.a>1.3) discard; o=vec4(1.); }`;
  // The floor. uMask, in world units: distance to the middle of the road (r), to the edge of a pit (g), to what stands there (b), way along the road (a)
  const VSG = HEAD + `layout(location=0) in vec3 aPos; uniform mat4 uVP; out vec3 vW; void main(){ vW=aPos; gl_Position=uVP*vec4(aPos,1.); }`;
  const FSG = HEAD + LIGHT + `
in vec3 vW; out vec4 o; uniform sampler2D uMask,uRefl,uCellT; uniform vec4 uRect,uCell,uBoard; uniform mat4 uVP; uniform vec3 uBase,uAcc2,uPitC; uniform vec2 uRes; uniform float uHalf,uDepth,uFlow,uReflOn,uGrid;
vec4 M(vec2 p){ return texture(uMask,(p-uRect.xy)/uRect.zw); }
void main(){
  vec3 rd=normalize(vW-uEye), P=vW, n=vec3(0,1,0); vec2 p=P.xz, bq=abs(p-(uBoard.xy+uBoard.zw)*.5)-(uBoard.zw-uBoard.xy)*.5; float bd=max(max(bq.x,bq.y),(bq.x+bq.y+.42)*.7071); vec4 m=M(p); float px=length(fwidth(p))*.75, d=m.r-uHalf, pit=m.g; bool R=d<0., H=!R&&pit<0.; float wall=0., flatK=1.;
  if(bd>0.) discard; if(R||H){ float D=R?uDepth:.34, L=D/max(.06,-rd.y), h=max(.05,length(rd.xz)), t=0.; vec3 q=P; for(int i=0;i<12;i++){ vec4 k=M(q.xz); float s=R?uHalf-k.r:-k.g; if(s<.003) break; t+=max(s,.006)/h; if(t>=L){ t=L; break; } q=P+rd*t; }
    P=P+rd*t; if(t<L-.001){ wall=1.; vec2 g=vec2(.012,0.); vec2 G=R?vec2(M(P.xz+g.xy).r-M(P.xz-g.xy).r,M(P.xz+g.yx).r-M(P.xz-g.yx).r):vec2(M(P.xz+g.xy).g-M(P.xz-g.xy).g,M(P.xz+g.yx).g-M(P.xz-g.yx).g); G=length(G)>1e-5?normalize(G):vec2(0,1); n=normalize(vec3(-G.x,.12,-G.y)); } m=M(P.xz); }
  float grain=fbm(p*vec2(9.,2.3)), big=noise(p*.55+4.); vec3 alb=uBase*(.72+.4*big+.22*grain), em=vec3(0.); float gl=.52+.18*(grain-.5), rf=1.;
  float flow=.5+.5*cos(m.a*2.1-uTime*(2.2+uFlow*3.4)), pulse=pow(flow,14.);
  if(R){ alb=uBase*.62*(.8+.35*grain); gl=.4; rf=.5; float c=abs(m.r); vec2 u=vec2((m.a-c*.9)/.62-uTime*(.35+uFlow*.5),c); float f=fract(u.x), chev=smoothstep(0.,.05,f)*smoothstep(.17,.1,f)*smoothstep(.2,.14,c)*smoothstep(.02,.03,c); em+=uAcc*chev*(.5-.22*uFlow)*(1.-wall);
    float dp=clamp(-P.y/uDepth,0.,1.); if(wall>.5){ alb*=.7; em+=uAcc*(.9*(1.-dp)+.06); } else em+=uAcc*.10*smoothstep(uHalf*.45,uHalf,m.r); }
  else if(H){ alb=uBase*.35; gl=.8; float w=noise(P.xz*2.6+uTime*vec2(.16,.1))+noise(P.xz*4.3-uTime*vec2(.12,-.14)), ln=1.-smoothstep(0.,.16,abs(w-1.)); if(wall>.5) em+=uPitC*(.1+.9*pow(clamp(1.+P.y/.34,0.,1.),2.)); else { em+=uPitC*(ln*.55+.05); n=normalize(vec3((noise(P.xz*5.+uTime*.3)-.5)*.3,1.,(noise(P.xz*5.+9.-uTime*.3)-.5)*.3)); } rf=.5; }
  else {
    vec2 g=abs(fract(p/uGrid+.5)-.5)*uGrid; float w=.0035+px*.55, ln=max(1.-smoothstep(w,w+px*1.2,g.x),1.-smoothstep(w,w+px*1.2,g.y)), cr=(1.-smoothstep(.05,.06,max(g.x,g.y)))*ln; if(uCell.z<.01) em+=(uSky*.55+uAcc*.05)*ln*.55*min(1.,.012/w)+uAcc*cr*.28;
    float rim=1.-smoothstep(.004,.004+px*1.3,abs(bd+.075)); em+=(uSky*1.4+uAcc*.12)*rim; alb*=1.+.5*step(-.075,bd); float a=abs(d-.026), s=1.-smoothstep(.007,.007+px*1.3,a); em+=uAcc*s*(1.3+3.2*pulse*(.45+uFlow*.55)); em+=uAcc*exp(-max(d,0.)*15.)*(.07+.1*pulse); alb*=1.-.5*s; float a2=abs(pit-.022); em+=uPitC*(1.-smoothstep(.005,.005+px*1.3,a2))*1.1+uPitC*exp(-max(pit,0.)*13.)*.05;
    if(uCell.z>.01){ vec2 q=(p-uCell.xy)/uCell.z, id=floor(q), f=abs(fract(q)-.5)*uCell.z; vec4 k=texelFetch(uCellT,ivec2(id),0); vec2 sz=vec2(textureSize(uCellT,0)); if(all(greaterThanEqual(id,vec2(0.)))&&all(lessThan(id,sz))){ float e=uCell.z*.5-.055-max(f.x,f.y), cv=min(f.x,f.y), o1=(1.-smoothstep(.006,.006+px*1.3,abs(e-.006)));
        vec3 kc=k.rgb*k.rgb*4.; float corner=smoothstep(uCell.z*.5-.19,uCell.z*.5-.17,cv); em+=kc*o1*(.35+corner*1.5)+kc*.035*step(0.,e)*(1.+k.a*7.*(.6+.4*sin(uTime*4.))); alb*=e<0.?.45:1.; } }
  }
  float ao=1.-.6*exp(-max(m.b,0.)*9.); alb*=ao; if(R&&wall<.5) alb*=.55+.45*smoothstep(0.,.13,uHalf-m.r); vec3 c=lit(alb,n,P,gl*ao,0.)+em;
  if(uReflOn>.5&&wall<.5){ vec2 uv=gl_FragCoord.xy/uRes+(vec2(grain,noise(p*21.))-.5)*.004; float nv=max(0.,-rd.y), F=.13+.75*pow(1.-nv,2.6); vec3 r=texture(uRefl,uv).rgb*.4+(texture(uRefl,uv+vec2(.0022,.0014)).rgb+texture(uRefl,uv-vec2(.0022,-.0018)).rgb+texture(uRefl,uv+vec2(-.0008,-.0032)).rgb)*.2; c+=min(r,6.)*F*rf*(.7+.6*grain); }
  o=vec4(c,1.); vec4 z=uVP*vec4(P,1.); gl_FragDepth=clamp(z.z/z.w*.5+.5,0.,1.);
}`;
  const VSQ = HEAD + `out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
  // The void around the board: a breath of the world's colour, far dust
  const FSV = HEAD + `in vec2 vU; out vec4 o; uniform mat4 uInv; uniform vec3 uFogC,uAcc; uniform float uTime,uClip; uniform vec2 uRes;
void main(){ vec2 q=vU*2.-1.; if(uClip>.5){ o=vec4(0.,0.,0.,1.); return; } vec4 a=uInv*vec4(q,-1.,1.), b=uInv*vec4(q,1.,1.); vec3 r=normalize(b.xyz/b.w-a.xyz/a.w); float as=uRes.x/uRes.y; vec2 c=vec2(q.x*as,q.y);
  vec3 k=uFogC*mix(.35,1.25,smoothstep(-1.,.2,r.y)); float f=fbm(r.xz*2.6/(abs(r.y)+.35)+uTime*.012); k+=uFogC*pow(f,3.)*2.2+uAcc*.045*exp(-dot(c,c)*.55)*(.5+f); k+=uAcc*.10*exp(-pow((r.y+.02)*7.,2.));
  vec2 g=r.xz/(abs(r.y)+.2)*26., i=floor(g); float h=hash(i); vec2 w=fract(g)-.5-(vec2(hash(i+3.),hash(i+8.))-.5)*.7; if(h>.9) k+=vec3(.6,.75,1.)*(1.-smoothstep(.0,.07,length(w)))*(h-.9)*2.2*(.6+.4*sin(uTime*(1.+h*2.)+h*40.));
  o=vec4(k,1.); }`;
  const FSD = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D uC; uniform vec2 uPx; uniform float uThr; void main(){ vec3 s=texture(uC,vU).rgb*.2; for(int i=0;i<4;i++){ vec2 d=vec2(i<2?-1.:1.,i%2==0?-1.:1.); s+=min(texture(uC,vU+d*uPx).rgb,vec3(24.))*.2; } if(uThr>0.){ float b=max(s.r,max(s.g,s.b)); s*=max(0.,b-uThr)/max(b,1e-4); } o=vec4(s,1.); }`;
  const FSU = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D uC; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=texture(uC,vU).rgb*.25; s+=(texture(uC,vU+vec2(uPx.x,0.)).rgb+texture(uC,vU-vec2(uPx.x,0.)).rgb+texture(uC,vU+vec2(0.,uPx.y)).rgb+texture(uC,vU-vec2(0.,uPx.y)).rgb)*.125; s+=(texture(uC,vU+uPx).rgb+texture(uC,vU-uPx).rgb+texture(uC,vU+vec2(uPx.x,-uPx.y)).rgb+texture(uC,vU+vec2(-uPx.x,uPx.y)).rgb)*.0625; o=vec4(s*uK,1.); }`;
  const FSF = HEAD + TONE + `in vec2 vU; out vec4 o; uniform sampler2D uC,uB; uniform float uBloom,uVig,uFade,uAsp,uTime,uExp; uniform vec3 uTint; uniform vec4 uFlash,uWv[4];
void main(){ vec2 u=vU; float ca=0.; vec2 dir=vec2(0.);
  for(int i=0;i<4;i++){ vec4 w=uWv[i]; if(w.w<=0.) continue; vec2 q=(vU-w.xy)*vec2(uAsp,1.); float r=length(q), d=(r-w.z)/(.03+w.z*.22), k=exp(-d*d)*w.w; vec2 v=q/max(r,.001)/vec2(uAsp,1.); u-=v*k*.045*(d>0.?1.:.6); ca+=k*.0065; dir+=v*k; }
  vec3 c=texture(uC,u).rgb; if(ca>.0004){ vec2 s=normalize(dir+1e-5)*ca; c.r=texture(uC,u+s).r; c.b=texture(uC,u-s).b; }
  c+=texture(uB,u).rgb*uBloom; vec2 q=vU-.5; c*=1.-dot(q,q)*uVig; c*=uTint*uExp; c+=uFlash.rgb*uFlash.a; c=tone(c); c+=(hash(vU*913.7+fract(uTime))-.5)/170.; o=vec4(c*uFade,1.); }`;
  // Light, smoke, rings and bolts: one instanced quad, its shape chosen per instance. d: add, k, turn, flat
  const VSP = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d; uniform mat4 uVP; uniform vec3 uRt,uUp,uEye; out vec2 vU; out vec4 vC; flat out vec4 vD; flat out float vS; out vec3 vP;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vU=q; vec3 p0=a.xyz,p1=vec3(a.w,b.xy),p; float w=b.z;
  if(d.w>.5) p=p0+vec3(q.x*w,0.,q.y*w); else { vec3 l=p1-p0; float L=length(l); if(L>.0001){ vec3 s=normalize(cross(l,uEye-p0)); p=mix(p0,p1,q.y*.5+.5)+s*q.x*w; } else { float s=sin(d.z),k=cos(d.z); vec2 r=b.w>11.5&&b.w<12.5?q:vec2(q.x*k-q.y*s,q.x*s+q.y*k); p=p0+(uRt*r.x+uUp*r.y)*w; } }
  vP=p; vC=vec4(lin(c.rgb),c.a); vD=d; vS=b.w; gl_Position=uVP*vec4(p,1.); }`;
  const FSP = HEAD + `in vec2 vU; in vec4 vC; flat in vec4 vD; flat in float vS; in vec3 vP; out vec4 o; uniform float uTime;
void main(){ float r=length(vU), a=1., k=vD.y; vec3 c=vC.rgb; int s=int(vS+.5); float aa=fwidth(r)*1.2;
  if(s==0){ a=1.-smoothstep(1.-aa,1.,r); c=c*(1.+1.6*pow(max(0.,1.-r),1.5)); }
  else if(s==1){ a=max(0.,1.-r); a=a*a*(.55+.9*a*a); }
  else if(s==2){ a=smoothstep(1.-k-aa,1.-k*.45,r)*(1.-smoothstep(1.-k*.25,1.,r)); c*=1.+1.4*smoothstep(1.-k*.6,1.-k*.3,r); }
  else if(s==3){ a=1.-smoothstep(.2,1.,abs(vU.x)); a*=a*(1.-smoothstep(.75,1.,abs(vU.y))); }
  else if(s==4){ float q=vD.z, n=fbm(vU*1.7+q*9.+vec2(0.,-k*.9)); a=(1.-smoothstep(.25,1.,r+(.5-n)*.95))*smoothstep(1.,.45,k+(.5-n)*.7); c*=.55+.9*n*(.6-.4*vU.y); }
  else if(s==5){ vec2 q=abs(vU); a=max(0.,1.-r); a=a*a*a*1.6+max(0.,1.-q.y*22.-q.x)*max(0.,1.-q.x)*.9+max(0.,1.-q.x*30.-q.y*1.7)*.35; }
  else if(s==6){ if(r>1.) discard; float an=atan(vU.y,vU.x)*k/6.2832+uTime*.25, e=smoothstep(1.-vD.z-aa,1.-vD.z,r)*(1.-smoothstep(1.-aa,1.,r)), h=smoothstep(.0,.06,fract(an))*(1.-smoothstep(.62,.68,fract(an))); a=e*(.35+.65*h)+.05+.10*pow(r,6.); }
  else if(s==7){ float n=fbm(vP.xz*3.+uTime*vec2(.35,.2)), e=1.-smoothstep(.62,1.,r+(.5-n)*.55); float v=1.-smoothstep(.0,.13,abs(n-.5)); c=c*(.35+v*2.6+2.*pow(max(0.,1.-r),3.)); a=e*(.35+.65*v); }
  else if(s==8){ float q=abs(vU.x); a=pow(1.-smoothstep(0.,1.,q),2.2); c=mix(c,vec3(1.),.85*(1.-smoothstep(.0,.3,q)))*(1.+1.5*(1.-smoothstep(.0,.22,q))); }
  else if(s==9){ float t=vD.z, an=atan(vU.y,vU.x); vec2 q=vec2(vU.x*cos(t)-vU.y*sin(t),vU.x*sin(t)+vU.y*cos(t)); float w=max(.012,aa), e=1.-smoothstep(w*.5,w*1.4,abs(r-.95)), seg=step(.32,abs(fract((an+t)*3./6.2832)-.5)); e=max(e*.5,(1.-smoothstep(w*1.2,w*2.2,abs(r-.86)))*(1.-seg)); float cr=min(abs(q.x),abs(q.y)); e=max(e,(1.-smoothstep(w*.5,w*1.4,cr))*step(.9,r+.26)*step(r,.98)); e=max(e,(1.-smoothstep(w*.5,w*1.4,abs(r-.12)))*.6); a=e+.10*(1.-smoothstep(.2,1.,r)); }
  else if(s==10){ a=1.-smoothstep(max(0.,1.-max(aa,k)),1.,r); }
  else if(s==11){ float q=abs(vU.x)*1.1+abs(vU.y)*.62; a=1.-smoothstep(.55,.6,q); c*=vU.x*.6+vU.y>0.?1.5:.5; }
  else if(s==12){ // a ball of fire: noise eats it from the inside as it ages (k), white heat first, then its colour, then soot
    float q=vD.z, n=fbm(vU*2.1+q*13.+vec2(k*.7,-k*1.6)), f=fbm(vU*4.6-q*7.+k*1.2), e=1.-r+(n-.5)*1.05-k*.62; a=smoothstep(.02,.26,e); float hot=clamp(e*1.9+(f-.5)*.9-k*1.15,0.,1.4); vec3 h=mix(c*.10,c*1.6,smoothstep(.02,.38,hot)); h=mix(h,mix(c,vec3(1.),.72)*5.,smoothstep(.42,1.05,hot)); c=h; a*=1.-smoothstep(.72,1.,k); }
  else if(s==13){ // a shock front: its band stays thin however wide it opens
    float h=clamp(.95*length(dFdx(vU))/max(1e-5,length(dFdx(vP))),.05,1.), n=fbm(vec2(atan(vU.y,vU.x)*2.2,k*3.+vD.z)), e=(r-(1.-(.16+n*.10)*h))/(.13*h); a=exp(-e*e)*(.45+n)+.16*pow(r,5./h)*step(r,.98); a*=1.-smoothstep(.96,1.,r); c*=1.+exp(-e*e*4.)*1.5; }
  else if(s==14){ if(r>1.) discard; vec2 q=vU*5.; q.x*=1.1547; q.y+=mod(floor(q.x),2.)*.5; q=abs(fract(q)-.5); float h=abs(max(q.x*1.5+q.y,q.y*2.)-1.), e=1.-smoothstep(.02,.02+aa*6.,h); float f=pow(r,3.); a=(e*.55*(.25+f)+f*.4+.03)*(1.-smoothstep(.97,1.,r)); }
  else if(s==15){ float n=fbm(vU*3.+vD.z*9.), cr=1.-smoothstep(.0,.05,abs(fbm(vU*5.+vD.z*3.)-.47)); float e=1.-smoothstep(.45,1.,r+(.5-n)*.7); o=vec4(c*cr*e*k*4.*(1.-r),e*vC.a); return; }
  a*=vC.a; if(a<.003) discard; o=vec4(c*a,min(1.,a)*(1.-vD.x)); }`;

  const STR = 17, INS = 16, PAR = 16, MOST = 2600;
  /** The renderer. Throws when the device has no WebGL2. */
  class Engine {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
      this.cv = canvas; this.lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
      const wide = gl.getExtension('EXT_color_buffer_float'), half = wide || gl.getExtension('EXT_color_buffer_half_float'); this.fmt = wide ? [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT] : half ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; this.hdr = !!half;
      this.p = { model: this.prog(VS, FS), shadow: this.prog(VS, FSH), ground: this.prog(VSG, FSG), sky: this.prog(VSQ, FSV), down: this.prog(VSQ, FSD), up: this.prog(VSQ, FSU), final: this.prog(VSQ, FSF), part: this.prog(VSP, FSP) };
      this.ibo = gl.createBuffer(); this.ibuf = new Float32Array(INS * 2048); this.batch = new Map(); this.statics = [];
      this.pbo = gl.createBuffer(); this.pbuf = new Float32Array(PAR * MOST); this.np = 0;
      this.pvao = gl.createVertexArray(); gl.bindVertexArray(this.pvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbo); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, PAR * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
      this.none = gl.createVertexArray(); gl.bindVertexArray(null); this.blank = this.tex(1, 1, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.NEAREST, new Uint8Array(4));
      this.shadowSize = 0; this.setShadow(1024); this.w = this.h = 0; const s = gl.getInternalformatParameter(gl.RENDERBUFFER, this.fmt[0], gl.SAMPLES); this.most = s && s.length ? s[0] : 0; this.aa = Math.min(4, this.most); this.mirror = true;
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
    /** A light picture (high range where the device can). */
    light(w, h) { const gl = this.gl; return this.tex(w, h, this.fmt[1], this.fmt[2], this.fmt[0], gl.LINEAR); }
    /** A table of numbers the floor reads, four a point. */
    field(w, h, data) { const gl = this.gl; return this.tex(w, h, gl.RGBA, gl.FLOAT, gl.RGBA16F, gl.LINEAR, data); }
    refield(t, w, h, data) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data); }
    cells(w, h, data) { const gl = this.gl; return this.tex(w, h, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.NEAREST, data); }
    recells(t, w, h, data) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data); }
    fbo(colors, depth) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f; }
    setShadow(n) {
      if (n === this.shadowSize) return; const gl = this.gl; if (this.shT) { gl.deleteTexture(this.shT); gl.deleteFramebuffer(this.shF); } this.shadowSize = n; const s = n || 4;
      this.shT = this.tex(s, s, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_COMPONENT24, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); this.shF = this.fbo([], this.shT);
    }
    /** Render targets for a picture of w x h: a smooth-edged one, its plain copy, the mirror, and the halo's shrinking copies. */
    targets(w, h, aa = this.aa, plain = false) {
      const gl = this.gl, fm = plain ? gl.RGBA8 : this.fmt[0], n = plain ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES)) : aa, rb = (f, a, W = w, H = h, s = n) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; };
      const f1 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f1); const R = [rb(fm, gl.COLOR_ATTACHMENT0), rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)], c = plain ? this.tex(w, h, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.LINEAR) : this.light(w, h), T = { w, h, R, c, f1, f2: this.fbo([c]), b: [], tx: [c] }; if (plain) return T;
      T.rw = Math.max(2, w >> 1); T.rh = Math.max(2, h >> 1); T.r = this.light(T.rw, T.rh); T.fr = this.fbo([T.r]); R.push(rb(gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT, T.rw, T.rh, 0)); T.tx.push(T.r);
      let bw = w, bh = h; for (let i = 0; i < 6 && Math.min(bw, bh) > 12; i++) { bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1); const t = this.light(bw, bh); T.tx.push(t); T.b.push({ w: bw, h: bh, t, f: this.fbo([t]) }); } return T;
    }
    free(T) { const gl = this.gl; for (const r of T.R) gl.deleteRenderbuffer(r); for (const t of T.tx) gl.deleteTexture(t); for (const f of [T.f1, T.f2, T.fr, ...T.b.map(b => b.f)]) if (f) gl.deleteFramebuffer(f); }
    /** From the smooth-edged buffer to a plain picture. */
    resolve(T) { const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f1); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.f2); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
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
    /** The floor: one flat sheet [x0, z0, x1, z1]; its shader carves the road in it. */
    ground(r) { const gl = this.gl, vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([r[0], 0, r[3], r[2], 0, r[3], r[0], 0, r[1], r[2], 0, r[1]]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); gl.bindVertexArray(null); return { vao, vb }; }

    begin() { this.batch.clear(); this.np = 0; }
    /** One moving model this frame. o: x y z yaw s (or sx sy sz) pitch tint flash t aim tilt kick. flash: see the model shader. */
    add(m, o) {
      let l = this.batch.get(m); if (!l) this.batch.set(m, l = []); const s = o.s == null ? 1 : o.s, c = o.tint;
      l.push(o.x || 0, o.y || 0, o.z || 0, o.yaw || 0, s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1), o.pitch || 0, c ? c[0] : 1, c ? c[1] : 1, c ? c[2] : 1, o.flash || 0, o.t || 0, o.aim || 0, o.tilt || 0, o.kick || 0);
    }
    /** One quad: shape, from p0 (to o.to for a beam), half width, colour, strength (above 1 it glares), and add (1 light, 0 covers). o: k, rot, flat. */
    quad(shape, x, y, z, w, c, a, add = 1, o) {
      if (this.np >= MOST) return; const i = this.np++ * PAR, b = this.pbuf;
      b[i] = x; b[i + 1] = y; b[i + 2] = z; const q = o && o.to; b[i + 3] = q ? q[0] : x; b[i + 4] = q ? q[1] : y; b[i + 5] = q ? q[2] : z; b[i + 6] = w; b[i + 7] = shape;
      b[i + 8] = c[0]; b[i + 9] = c[1]; b[i + 10] = c[2]; b[i + 11] = a; b[i + 12] = add; b[i + 13] = o && o.k || 0; b[i + 14] = o && o.rot || 0; b[i + 15] = o && o.flat ? 1 : 0;
    }
    tri() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

    /** Draws one picture. cam: {vp, eye, right, up}; env: the light and the finish. to: other targets; out: a frame buffer to finish into. solo: the model alone, on nothing. */
    render(cam, env, to, out, solo) {
      const gl = this.gl, T = to || this.T, live = [];
      let n = 0; for (const [m, l] of this.batch) { live.push([m, n, l.length / INS]); n += l.length; }
      if (n > this.ibuf.length) this.ibuf = new Float32Array(n * 2); n = 0; for (const l of this.batch.values()) { this.ibuf.set(l, n); n += l.length; }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ARRAY_BUFFER, this.ibuf.subarray(0, Math.max(n, INS)), gl.DYNAMIC_DRAW); if (this.np) { gl.bindBuffer(gl.ARRAY_BUFFER, this.pbo); gl.bufferData(gl.ARRAY_BUFFER, this.pbuf.subarray(0, this.np * PAR), gl.DYNAMIC_DRAW); }
      const models = pass => { if (!solo) for (const s of this.statics) { if (s.under && pass !== 1) continue; gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.n, s.count); } gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo); for (const [m, o, c] of live) { gl.bindVertexArray(m.vao); this.point(o * 4); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, c); } };
      const L = { uSun: env.sun, uSunC: env.sunC, uSky: env.sky, uGnd: env.gnd, uAcc: env.acc, uTime: env.time, uShOn: 0, uSh: env.shadow, uShT: this.shT, uLp: env.lp, uLc: env.lc, uLn: env.ln || 0, uTone: solo ? 1 : 0, uClip: 0 };
      const parts = (vp, up) => { if (!this.np || solo) return; gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.pvao); this.use(this.p.part, { uVP: vp, uRt: cam.right, uUp: up, uEye: cam.eye, uTime: env.time }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.np); gl.disable(gl.BLEND); gl.depthMask(true); };
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL);
      const sh = !solo && this.shadowSize > 0;
      if (sh) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.viewport(0, 0, this.shadowSize, this.shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.use(this.p.shadow, { uVP: env.shadow, uTime: env.time }); models(0); gl.disable(gl.POLYGON_OFFSET_FILL); }
      const mir = !solo && this.mirror && this.land;
      if (mir) { const vp = new Float32Array(cam.vp); for (let i = 4; i < 8; i++) vp[i] = -vp[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, T.fr); gl.viewport(0, 0, T.rw, T.rh); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]); gl.clear(gl.DEPTH_BUFFER_BIT); gl.frontFace(gl.CW); this.use(this.p.model, Object.assign({}, L, { uVP: vp, uEye: [cam.eye[0], -cam.eye[1], cam.eye[2]], uClip: 1 })); models(2); gl.frontFace(gl.CCW); parts(vp, cam.up); gl.enable(gl.CULL_FACE); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f1); gl.viewport(0, 0, T.w, T.h); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, solo ? 0 : 1]); gl.clear(gl.DEPTH_BUFFER_BIT); L.uVP = cam.vp; L.uEye = cam.eye; L.uShOn = sh ? 1 : 0;
      if (!solo) { gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.none); this.use(this.p.sky, { uInv: M.inv(cam.vp), uFogC: env.fog, uAcc: env.acc, uTime: env.time, uRes: [T.w, T.h], uClip: 0 }); this.tri(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); }
      if (this.land && !solo) { const W = this.land; this.use(this.p.ground, Object.assign({ uMask: W.mask, uRefl: mir ? T.r : this.blank, uCellT: W.cellT || this.blank, uReflOn: mir ? 1 : 0, uRes: [T.w, T.h], uFlow: env.flow || 0 }, L, W.u)); gl.bindVertexArray(W.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      this.use(this.p.model, L); models(1); parts(cam.vp, cam.up);
      gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.none); this.resolve(T); if (solo) return;
      if (env.bloom > 0) { // the halo: ever smaller copies of what glares, then added back from the widest to the finest
        let src = T.c, sw = T.w, shh = T.h; T.b.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); this.use(this.p.down, { uC: src, uPx: [1 / sw, 1 / shh], uThr: i ? 0 : this.hdr ? 0.85 : 0.62 }); this.tri(); src = b.t; sw = b.w; shh = b.h; });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.b.length - 1; i > 0; i--) { const a = T.b[i], b = T.b[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); this.use(this.p.up, { uC: a.t, uPx: [1 / a.w, 1 / a.h], uK: 0.78 }); this.tri(); } gl.disable(gl.BLEND);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, out ? out.w : this.cv.width, out ? out.h : this.cv.height);
      this.use(this.p.final, { uC: T.c, uB: env.bloom > 0 ? T.b[0].t : this.blank, uBloom: env.bloom, uVig: env.vig, uTint: env.tint, uFlash: env.flash, uFade: env.fade, uWv: env.waves, uAsp: T.w / T.h, uTime: env.time, uExp: env.exp || 1 }); this.tri();
    }
    /** A model on a clear background, as a small canvas for the interface. */
    portrait(m, w, h, cam, env, o) {
      const keep = [this.batch, this.np]; this.batch = new Map(); this.np = 0; if (!this.PT || this.PT.w !== w || this.PT.h !== h) { if (this.PT) this.free(this.PT); this.PT = this.targets(w, h, 4, true); }
      for (const [q, p] of Array.isArray(m) ? m : [[m, o]]) this.add(q, p); this.render(cam, env, this.PT, null, true); [this.batch, this.np] = keep; return this.read(this.PT.f2, w, h); }
    /** The whole scene as a small canvas. */
    snap(w, h, cam, env) { const gl = this.gl, T = this.targets(w * 2, h * 2, Math.min(4, this.most)), t = this.tex(w, h, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, gl.LINEAR), f = this.fbo([t]); this.render(cam, env, T, { f, w, h }); const cv = this.read(f, w, h); this.free(T); gl.deleteTexture(t); gl.deleteFramebuffer(f); return cv; }
    read(f, w, h) {
      const gl = this.gl, px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      for (let i = 0; i < px.length; i += 4) { const a = im.data[i + 3]; if (a && a < 255) for (let k = 0; k < 3; k++) im.data[i + k] = Math.min(255, im.data[i + k] * 255 / a); } g.putImageData(im, 0, 0); return cv;
    }
  }
  TD.Engine = Engine;
})(globalThis);
