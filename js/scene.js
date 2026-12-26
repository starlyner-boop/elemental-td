// PROTOTYPE - NOT FOR PRODUCTION
// The 3D view of a Sim: worlds, camera, day and night, effects. Reads the simulation, never changes it.
// Map point (x, y) stands at world (x/100, height, y/100); the camera looks from the bottom of the map.
(function (root) {
  const TD = root.TD, M4 = TD.M4, rgb = TD.rgb, PI = Math.PI, U = 0.01, SKY = 0.8, TS = 1.02;
  const mix = (a, b, f) => a + (b - a) * f, mix3 = (a, b, f) => [0, 1, 2].map(i => mix(a[i], b[i], f)), mul3 = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = f => f * f * (3 - 2 * f);
  const turn = (a, b, f) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * f; };
  const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = ease(x - i), g = ease(y - j); return mix(mix(rnd(i, j), rnd(i + 1, j), f), mix(rnd(i, j + 1), rnd(i + 1, j + 1), f), g); };
  TD.FACE = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", Nunito, "Segoe UI", Roboto, system-ui, sans-serif';
  TD.kit = { rnd, noise, ease, clamp, mix };
  const C = {}; const col = h => C[h] || (C[h] = rgb(h));

  // Light by world: sun, sky, ground bounce, haze, sunless dark, lantern colour, clouds
  const AIR = {
    pre: { sun: [0.66, 0.61, 0.46], sky: [0.47, 0.53, 0.62], gnd: [0.36, 0.4, 0.34], fog: '#b4e4c4', lamp: '#ffd070', cloud: 0.8 },
    canyon: { sun: [0.72, 0.56, 0.38], sky: [0.5, 0.48, 0.56], gnd: [0.46, 0.34, 0.28], fog: '#f8d4a0', lamp: '#ffb050', cloud: 0.35 },
    automne: { sun: [0.74, 0.55, 0.34], sky: [0.5, 0.48, 0.56], gnd: [0.44, 0.36, 0.28], fog: '#f4dca4', lamp: '#ffc060', cloud: 0.7 },
    neige: { sun: [0.5, 0.48, 0.44], sky: [0.5, 0.54, 0.64], gnd: [0.42, 0.46, 0.56], fog: '#e0eefa', lamp: '#ffd890', cloud: 0.6 },
    orage: { sun: [0.4, 0.38, 0.5], sky: [0.5, 0.48, 0.66], gnd: [0.34, 0.3, 0.46], fog: '#6c64a0', lamp: '#ffe95c', cloud: 1 },
    volcan: { sun: [0.62, 0.42, 0.34], sky: [0.5, 0.44, 0.54], gnd: [0.56, 0.28, 0.2], fog: '#6a3c40', lamp: '#ff9040', cloud: 0.5 },
  };
  // The hours: multipliers over the thirty waves, morning to deep night
  const HOURS = [
    [0, { sun: [0.98, 0.98, 0.98], sky: [1, 1, 1], fog: [1, 1, 1], tint: [1, 1, 1], az: 0.75, up: 0.95, night: 0 }],
    [0.45, { sun: [1.05, 1, 0.92], sky: [0.98, 0.98, 1], fog: [1, 1, 0.96], tint: [1.01, 1, 0.98], az: 0.2, up: 1.25, night: 0 }],
    [0.66, { sun: [1.2, 0.84, 0.52], sky: [0.92, 0.82, 0.86], fog: [1, 0.8, 0.64], tint: [1.04, 0.98, 0.92], az: -0.5, up: 0.75, night: 0.15 }],
    [0.8, { sun: [0.96, 0.62, 0.6], sky: [0.8, 0.76, 1.0], fog: [0.72, 0.48, 0.6], tint: [1.02, 0.94, 1.02], az: -0.85, up: 0.62, night: 0.65 }],
    [1, { sun: [0.5, 0.6, 0.95], sky: [0.6, 0.66, 1.0], fog: [0.17, 0.2, 0.42], tint: [0.94, 1, 1.12], az: 0.5, up: 0.95, night: 1 }],
  ];
  function hour(f) { let i = 0; while (i < HOURS.length - 2 && f > HOURS[i + 1][0]) i++; const [a, A] = HOURS[i], [b, B] = HOURS[i + 1], k = clamp((f - a) / (b - a)), o = {}; for (const q in A) o[q] = Array.isArray(A[q]) ? mix3(A[q], B[q], k) : mix(A[q], B[q], k); return o; }

  /** One world: its ground, water, scenery, and where its lights stand. Built once, kept. */
  const SHOTC = {}; for (const [k, a] of Object.entries({ lance: ['#48a4ff', '#8cd0ff', '#e8f8ff'], geyser: ['#48a4ff', '#8cd0ff', '#e8f8ff'], cracheur: ['#ff6a24', '#ffa838', '#fff0a8'], mortier: ['#ff6a24', '#ffa838', '#fff0a8'], fronde: ['#c89058', '#ffd890', '#fff4d8'], catapulte: ['#a87848', '#ffd890', '#fff4d8'], arbalete: ['#ff7ac0', '#ffb0dc', '#fff0fa'], bobine: ['#b878ff', '#e0b8ff', '#ffffff'] })) SHOTC[k] = a.map(rgb); // each tower's shot: dark, light, hot

  /** The scenery of a map, from its data. */
  function buildWorld(E, sim) {
    if (sim.map.size) return TD.buildIsland(E, sim);
    const th = sim.map.theme || 'pre', T = TD.THEMES[th], rocks = sim.map.rocks, ponds = rocks.filter(o => o[3] === 'eau'), W = { th, size: [12.8, 7.2], low: -0.05, ground: () => 0, statics: [], lamps: [], glints: [], gates: [], ends: [] };
    const road = (x, z) => Math.min(...sim.roads.map(r => r.dist(x / U, z / U))) * U, pond = (x, z) => { let m = 9; for (const o of ponds) { const a = Math.atan2(z - o[1] * U, x - o[0] * U); m = Math.min(m, Math.hypot(x - o[0] * U, z - o[1] * U) - o[2] * U * (0.94 + 0.07 * Math.sin(a * 3 + o[0]) + 0.04 * Math.sin(a * 5))); } return m; };
    const out = (x, z) => Math.hypot(Math.max(0, -x - 0.4, x - 13.2), Math.max(0, -z - 0.2, z - 7.6));
    const height = (x, z, rd = road(x, z), pd = pond(x, z)) => { const o = out(x, z); let h = o > 0 ? ease(clamp(o / 3)) * (noise(x * 0.42 + 7, z * 0.42) * 1.5 - 0.15) + o * o * 0.012 : 0; h -= 0.06 * (1 - ease(clamp((rd - 0.26) / 0.12))) * (o > 0.6 ? 0 : 1); if (pd < 0.08) h = mix(h, -0.09, ease(clamp((0.08 - pd) / 0.1))); return h; };
    // ground mesh: fine over the map, coarse around
    const axis = (a, b, lo, hi, s) => { const v = []; for (let q = lo; q < a; q += 0.6) v.push(q); for (let q = a; q < b; q += s) v.push(q); for (let q = b; q <= hi; q += 0.6) v.push(q); return v; };
    const X = axis(-0.8, 13.6, -10, 23, 0.13), Z = axis(-0.6, 8, -12, 13, 0.13), nx = X.length, nz = Z.length, pos = new Float32Array(nx * nz * 6), hs = new Float32Array(nx * nz), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) hs[j * nx + i] = height(X[i], Z[j]);
    let n = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, a = i ? k - 1 : k, b = i < nx - 1 ? k + 1 : k, c = j ? k - nx : k, d = j < nz - 1 ? k + nx : k, sx = (hs[b] - hs[a]) / (X[Math.min(nx - 1, i + 1)] - X[Math.max(0, i - 1)]), sz = (hs[d] - hs[c]) / (Z[Math.min(nz - 1, j + 1)] - Z[Math.max(0, j - 1)]), l = Math.hypot(sx, 1, sz); pos.set([X[i], hs[k], Z[j], -sx / l, 1 / l, -sz / l], k * 6); if (i < nx - 1 && j < nz - 1) { idx.set([k, k + nx, k + 1, k + 1, k + nx, k + nx + 1], n); n += 6; } }
    W.land = E.ground(pos, idx);
    // scenery first, so the ground can darken around it
    const feet = [], put = {}, add = (key, x, z, yaw, s, sy = 1, y = height(x, z), foot = 0) => { (put[key] = put[key] || []).push(x, y, z, yaw, s, s * sy, s, 0, 1, 1, 1, 0, 0, 0, 0, 0); if (foot) feet.push([x, z, foot]); };
    for (const [x, z, r, kind] of rocks) {
      const cx = x * U, cz = z * U, R = r * U;
      if (kind === 'arbres') { const m = Math.round(3 + R * 5); for (let i = 0; i < m; i++) { const a = i * 2.4 + x, q = i ? R * (0.45 + 0.35 * rnd(i, x)) : 0, s = (i ? 0.62 : 0.86) + rnd(i, z) * 0.22; add('tree' + (i % 2), cx + Math.cos(a) * q, cz + Math.sin(a) * q, rnd(i, r) * 6, s, 1, undefined, 0.16 * s); } }
      if (kind === 'rocher') { add('rock1', cx, cz, x, R / 0.3, 1.1, undefined, R * 0.8); add('rock0', cx - R * 0.5, cz + R * 0.55, 2, R / 0.62, 1, undefined, R * 0.3); }
    }
    for (const [x, z, k] of sim.map.pads || []) { add('pad' + k, x * U, z * U, 0, 1, 1, 0.005, 0.3); }
    for (const r of sim.roads) {
      const a = r.at(58), b = r.at(70), k = [a.x, a.y].map(Math.round).join(); if (!W.gates.some(g => g.k === k)) { W.gates.push({ k, x: a.x * U, z: a.y * U, yaw: -Math.atan2(b.y - a.y, b.x - a.x) }); add('gate', a.x * U, a.y * U, W.gates[W.gates.length - 1].yaw, 1, 1, -0.05, 0.2); }
      const p = r.pts[r.pts.length - 1]; if (!W.ends.some(q => q[0] === p[0] * U && q[1] === p[1] * U)) { W.ends.push([p[0] * U, p[1] * U]); add('altar', p[0] * U, p[1] * U, 0, 0.9, 1, -0.05, 0.5); }
      for (let d = 190, i = 0; d < r.len - 120; d += 230, i++) { const q = r.at(d), w = r.at(d + 4), l = Math.hypot(w.x - q.x, w.y - q.y) || 1, s = i % 2 ? 1 : -1, x = (q.x - (w.y - q.y) / l * 39 * s) * U, z = (q.y + (w.x - q.x) / l * 39 * s) * U; if (road(x, z) > 0.34 && pond(x, z) > 0.1 && x > 0.2 && x < 12.6 && z > 0.2 && z < 7 && !W.lamps.some(m => Math.hypot(m[0] - x, m[1] - z) < 1)) W.lamps.push([x, z]); }
    }
    const free = (x, z, m) => road(x, z) > m && pond(x, z) > 0.12 && !rocks.some(o => Math.hypot(o[0] * U - x, o[1] * U - z) < o[2] * U * 0.8) && !W.ends.some(q => Math.hypot(q[0] - x, q[1] - z) < 0.6) && !(sim.map.pads || []).some(q => Math.hypot(q[0] * U - x, q[1] * U - z) < 0.45) && !(x < 3.4 && z > 6.25);
    for (let i = 0; i < 900; i++) { const x = rnd(i, 1) * 14.6 - 0.9, z = rnd(i, 2) * 9.4 - 1.1; if (noise(x * 1.3, z * 1.3 + 9) < 0.46 || !free(x, z, 0.38)) continue; add('grass', x, z, rnd(i, 3) * 6, 0.8 + rnd(i, 4) * 0.6); }
    for (let i = 0; i < 130; i++) { const x = rnd(i, 5) * 14.4 - 0.8, z = rnd(i, 6) * 9 - 0.8; if (noise(x + 30, z) > 0.42 && free(x, z, 0.4)) add('bit' + i % 3, x, z, rnd(i, 7) * 6, 0.9 + rnd(i, 8) * 0.5); }
    const mark = { pre: [3.7, -0.75], canyon: [8.6, -0.85], automne: [6.2, -0.95], neige: [10.9, -0.8], orage: [3.6, -0.75], volcan: [5.4, -1.35] }[th]; if (sim.map.landmark) mark.splice(0, 2, ...sim.map.landmark); add('mark', mark[0], mark[1], 0, { pre: 0.72, canyon: 0.52, automne: 0.72, neige: 0.55, orage: 0.62, volcan: 0.42 }[th], 1, height(...mark) - 0.05, 0.6); W.mark = mark;
    for (let i = 0, m = 0; i < 420 && m < 78; i++) { // the woods around
      const x = rnd(i, 11) * 24 - 5.6, z = rnd(i, 12) * 14 - 5.6, o = out(x, z); if (o < 0.32 || z > 9 || (z > 7.5 && o < 0.9) || Math.hypot(x - mark[0], (z - mark[1]) * 0.8) < (th === 'volcan' ? 1.7 : th === 'canyon' ? 1.3 : 1.1) || W.gates.some(g => Math.hypot(g.x - x, g.z - z) < 1.1)) continue;
      m++; const s = 0.85 + rnd(i, 13) * 0.5; if (rnd(i, 14) < 0.2) add('rock' + i % 2, x, z, i, 0.8 + rnd(i, 15) * 1.1, 1, undefined, 0.3); else add('tree' + i % 2, x, z, rnd(i, 16) * 6, s, 1, undefined, 0.2 * s);
    }
    const geo = { gate: ['gate', th], altar: ['crystal'], grass: ['grass', th], mark: ['landmark', th] }; for (const v of [0, 1, 2]) { geo['tree' + v] = ['tree', th, v]; geo['rock' + v] = ['rock', th, v]; geo['bit' + v] = ['bit', th, v]; } for (const k in TD.PADS) geo['pad' + k] = ['pad', TD.PADS[k].c];
    for (const k in put) { const m = E.model(TD.propGeo(...geo[k]), new Float32Array(put[k])); m.small = k === 'grass' || k.startsWith('bit'); W.statics.push(m); }
    // what the ground shader reads: distance to road, pond and scenery
    const R = [-2, -2, 16.8, 11.2], mw = 280, mh = 186, px = new Uint8Array(mw * mh * 4), byte = v => clamp(Math.round(v * 255), 0, 255);
    px.fill(255); // each shape only writes near itself
    const splat = (c, x0, z0, x1, z1, fn) => { const i0 = Math.max(0, Math.floor((x0 - R[0]) / R[2] * mw)), i1 = Math.min(mw - 1, Math.ceil((x1 - R[0]) / R[2] * mw)), j0 = Math.max(0, Math.floor((z0 - R[1]) / R[3] * mh)), j1 = Math.min(mh - 1, Math.ceil((z1 - R[1]) / R[3] * mh)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = (j * mw + i) * 4 + c, v = byte(fn(R[0] + (i + 0.5) / mw * R[2], R[1] + (j + 0.5) / mh * R[3])); if (v < px[k]) px[k] = v; } };
    for (const r of sim.roads) for (let i = 1; i < r.pts.length; i++) { const [ax, ay] = r.pts[i - 1].map(v => v * U), [bx, by] = r.pts[i].map(v => v * U), vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, m = 0.8; splat(0, Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m, (x, z) => { const f = clamp(((x - ax) * vx + (z - ay) * vy) / l); return Math.hypot(x - ax - vx * f, z - ay - vy * f) / 2; }); }
    for (const o of ponds) { const m = o[2] * U + 0.8; splat(1, o[0] * U - m, o[1] * U - m, o[0] * U + m, o[1] * U + m, (x, z) => (pond(x, z) + 0.5) / 2); }
    for (const [fx, fz, fr] of feet) { const m = fr + 0.5; splat(2, fx - m, fz - m, fx + m, fz + m, (x, z) => (Math.hypot(fx - x, fz - z) - fr + 0.3) / 2); }
    W.land.mask = E.rgba(mw, mh, E.gl.LINEAR, px); const flat = a => new Float32Array(a.flatMap(rgb));
    W.land.u = { uRect: R, uG: flat(T.g), uR: flat(T.road), uE: rgb(T.edge), uW: flat(T.water), uLava: th === 'canyon' || th === 'volcan' ? 1 : 0, uSnow: 0, uRel: 0 };
    for (const o of ponds) for (let i = 0; i < o[2] / 5; i++) { const a = rnd(i, o[0]) * 6.28, q = Math.sqrt(rnd(o[1], i)) * o[2] * U * 0.8; W.glints.push([o[0] * U + Math.cos(a) * q, o[1] * U + Math.sin(a) * q, i]); }
    return W;
  }

  class View3D {
    /** glCanvas shows the world; canvas, above it, the bars and words, and takes the touches. */
    constructor(glCanvas, canvas, stage) {
      TD.lod = 1; this.E = new TD.Engine(glCanvas); this.cv = canvas; this.stage = stage; this.g = canvas.getContext('2d'); this.three = true;
      this.models = {}; this.worlds = {}; this.pics = {}; this.t = 0; this.shake = 0; this.level = 0; this.day = 0; this.drama = 0; this.track = new Map(); this.tow = new Map(); this.flown = 1;
      this.env = { lp: new Float32Array(24), lc: new Float32Array(18), time: 0 }; this.clearFx(); this.resize(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { this.dirty = true; }).observe(stage);
      const E = this.E; this.wip = { shard: E.model(TD.propGeo('shard')), boulder: E.model(TD.propGeo('boulder')), arrow: E.model(TD.propGeo('arrow')) };
    }
    clearFx() { this.parts = []; this.rings = []; this.beams = []; this.puffs = []; this.texts = []; this.flashes = []; this.dead = []; this.marks = []; this.red = 0; this.white = 0; }
    get lite() { return this.level > 1; } set lite(v) { this.setLevel(v ? 2 : 0); }
    /** 0 everything, 1 no lens blur and a small shadow map, 2 no shadows, bigger pixels, few sparks. */
    setLevel(n) { const lod = n > 1 ? 0.62 : 1; if (lod !== TD.lod) { TD.lod = lod; for (const k in this.models) this.E.drop(this.models[k]); this.models = {}; this.track.clear(); this.dead = []; } this.level = n; this.E.setShadow(n > 1 ? 0 : n ? 1024 : 1536); this.dirty = true; }
    slower() { if (this.level > 1) return false; this.setLevel(this.level + 1); return true; }

    // ---- Models and their portraits for the interface
    model(key, make) { return this.models[key] || (this.models[key] = this.E.model(make())); }
    tower(k, lvl, spec) { return this.model(`t${k}${lvl}${spec}`, () => TD.towerGeo(k, lvl, spec)); }
    foe(k, st) { return this.model(`e${k}${st || ''}`, () => TD.enemyGeo(k, st)); }
    /** A trimmed picture of a figure. */
    pic(key, m, size, yaw, o = {}) {
      if (this.pics[key]) return this.pics[key];
      const mid = size * 0.42, R = size * 0.75, D = 14, p = 0.62, eye = [0, mid + Math.sin(p) * D, Math.cos(p) * D], N = 208, near = 6, far = 24, cam = { vp: M4.mul(M4.persp(2 * Math.atan(R / D), 1, near, far), M4.look(eye, [0, mid, 0])), eye, near, far, right: [1, 0, 0], up: [0, 1, 0] };
      const env = { sun: [0.42, 0.72, 0.55], sunC: [0.6, 0.57, 0.48], sky: [0.49, 0.53, 0.62], gnd: [0.36, 0.34, 0.42], fog: [0, 0, 0], time: 1, shadow: new Float32Array(16), lp: new Float32Array(24), lc: new Float32Array(18), cloud: 0 };
      const cv = this.E.portrait(m, N, N, cam, env, Object.assign({ yaw, t: 1 }, o)), d = cv.getContext('2d').getImageData(0, 0, N, N).data; let a = N, b = 0, c = N, e = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3]) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); }
      const w = Math.max(1, b - a + 1), h = Math.max(1, e - c + 1), r = document.createElement('canvas'); r.width = w; r.height = h; r.getContext('2d').drawImage(cv, -a, -c); return this.pics[key] = r;
    }
    towerPic(k, lvl = 1, spec = null) { return this.pic(`t${k}${lvl}${spec}`, this.tower(k, lvl, spec), 0.86, 0, { aim: -0.75 }); }
    foePic(k, st) { const d = TD.ENEMIES[k]; st = st || (d.shell ? 'coque' : d.phases ? 'feu' : undefined); const m = this.foe(k, st); return this.pic(`e${k}${st || ''}`, m, d.fly ? (d.boss ? 1.45 : 0.75) : Math.max(m.top * 1.02, 0.55), -0.8, { t: d.fly || d.el === 'vent' ? 0.35 : 1 }); }
    /** A small picture of a whole map. */
    paintGround(sim) {
      const E = this.E, W = this.world(sim), keep = [E.batch, E.np, E.land, E.statics]; E.batch = new Map(); E.np = 0; E.land = W.land; E.statics = W.statics;
      const was = this.w; this.w = W; this.fit = null; const cam = this.lens(16 / 9, 0.95, 0, 1.0, null, 0, { l: 0, t: 0, r: 0, b: 0 }); this.w = was; this.fit = null; const env = this.light(W, 0.1, cam); for (const [x, z] of W.ends) E.add(this.wip.shard, { x, y: 0.22 + (W.island ? W.low : 0), z, s: 0.9 });
      const cv = E.snap(384, 216, cam, env); [E.batch, E.np, E.land, E.statics] = keep; return cv;
    }
    world(sim) { return this.worlds[sim.mapId] || (this.worlds[sim.mapId] = buildWorld(this.E, sim)); }
    setMap(sim) { this.w = this.world(sim); this.E.land = this.w.land; this.E.statics = this.w.statics; this.clearFx(); this.track.clear(); this.tow.clear(); this.bossId = this.bossT = this.drama = this.slow = 0; this.day = this.dayOf(sim); }
    dayOf(sim) { const n = sim.day ? TD.DAY_WAVES : TD.WAVES.length, f = Math.max(0, sim.wave - 1) / (n - 1); return f <= 1 ? f : Math.abs(((f - 1) * 1.5 + 1) % 2 - 1) < 0 ? 0 : 1 - Math.abs(((f - 1) * 1.5) % 2 - 1 + 1 > 1 ? ((f - 1) * 1.5) % 2 - 1 : ((f - 1) * 1.5) % 2); }

    // ---- Camera
    resize() {
      const w = Math.max(80, this.stage.clientWidth), h = Math.max(60, this.stage.clientHeight), dpr = Math.min(4, root.devicePixelRatio || 1); this.sw = w; this.sh = h; this.dirty = false;
      const most = [1080, 860, 620][this.level] || 1080; this.E.aa = this.level > 1 ? 0 : this.level ? 2 : Math.min(4, this.E.gl.getParameter(this.E.gl.MAX_SAMPLES));
      this.E.size(Math.round(w * dpr), Math.round(h * dpr), Math.max(1, h * dpr / most));
      const o = Math.min(2.5, dpr), ow = Math.round(w * o), oh = Math.round(h * o); this.o = o; this.k = Math.max(1, h / 400); if (this.cv.width !== ow || this.cv.height !== oh) { this.cv.width = ow; this.cv.height = oh; }
      this.fit = null;
    }
    /** The part of the stage the interface leaves free, in CSS pixels from each side. */
    inset = { l: 0, t: 0, r: 0, b: 0 };
    get size() { return this.w ? this.w.size : [12.8, 7.2]; }
    /** The slope that makes the map fill the free part of the stage. */
    slope() { const i = this.inset, [w, h] = this.size; return clamp(Math.asin(Math.min(1, w / h / ((this.sw - i.l - i.r) / Math.max(1, this.sh - i.t - i.b)) * 0.97)), 0.8, 1.15); }
    /** A camera that frames the whole map in the free part of the stage. yaw, zoom and the aim point move it for the cinematics. */
    lens(asp, pitch, yaw = 0, zoom = 1, at = null, raise = 0, free = this.show ? null : this.inset) {
      const fov = 0.44, near = 2, far = 70, P = M4.persp(fov, asp, near, far), [w, h] = this.size, i = free || { l: 0, t: 0, r: 0, b: 0 }, key = [asp, pitch, w, h, i.l, i.t, i.r, i.b].join();
      if (!this.fit || this.fit.key !== key) { // distance and aim that hold the map's corners
        const tan = Math.tan(fov / 2), L = -1 + 2 * i.l / this.sw, Rr = 1 - 2 * i.r / this.sw, B = -1 + 2 * i.b / this.sh, T = 1 - 2 * i.t / this.sh, pts = [[-0.1, 0, 0.15], [w + 0.05, 0, 0.15], [0, 0, h], [w, 0, h], [0.6, 0.7, 0.5], [w - 0.6, 0.7, 0.5]];
        let D = 18, tx = w / 2, tz = h / 2; for (let n = 0; n < 40; n++) { const vp = M4.mul(P, M4.look([tx, Math.sin(pitch) * D, tz + Math.cos(pitch) * D], [tx, 0, tz])); let a = 9, b = -9, c = 9, d = -9; for (const p of pts) { const q = M4.apply(vp, p); a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); } D *= mix(1, Math.max((b - a) / (Rr - L), (d - c) / (T - B)), 0.6); tx += ((a + b) - (L + Rr)) / 2 * D * tan * asp * 0.7; tz -= ((c + d) - (B + T)) / 2 * D * tan / Math.sin(pitch) * 0.7; }
        this.fit = { key, D, tx, tz };
      }
      let { D, tx, tz } = this.fit; if (at) { tx = mix(tx, at[0], at[2]); tz = mix(tz, at[1], at[2]); } D *= zoom;
      const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], eye = [tx + dir[0] * D, dir[1] * D + raise, tz + dir[2] * D], view = M4.look(eye, [tx, raise, tz]), vp = M4.mul(P, view);
      return { vp, eye, near, far, right: [view[0], view[4], view[8]], up: [view[1], view[5], view[9]], dir };
    }
    /** Starts the flight that opens a game. */
    fly() { this.flown = 0; }
    pose(ui, dt, sim) {
      const asp = this.sw / this.sh, base = this.slope(), [mw, mh] = this.size;
      if (this.show) { const a = this.t * 0.09; return this.lens(asp, 0.52 + Math.sin(a * 0.7) * 0.05, Math.sin(a) * 0.4, 0.6, [mw / 2 + Math.sin(a * 0.8) * 1.4, mh * 0.5, 0.9], 0.2); }
      if (this.flown < 1) this.flown = Math.min(1, this.flown + dt / (this.still ? 0.01 : 1.9));
      const f = 1 - Math.pow(1 - this.flown, 3), busy = ui.place || ui.spell || ui.sel || this.still;
      const B = this.bossAt && !busy ? this.bossAt : null; this.drama = clamp(this.drama + (B && this.bossT > 0 ? dt * 1.4 : -dt * 1.1)); this.bossT = (this.bossT || 0) - dt; if (B) this.last = [B.x * U, B.y * U];
      const k = ease(this.drama); if (f < 1) return this.lens(asp, mix(0.42, base, f), mix(-0.55, 0, f), mix(0.55, 1, f), [mix(mw * 0.3, mw / 2, f), mh / 2, 1 - f], mix(0.5, 0, f));
      return k > 0 && this.last ? this.lens(asp, mix(base, 0.72, k), 0.16 * k, mix(1, 0.5, k), [this.last[0], this.last[1], 0.92 * k], 0.25 * k) : this.lens(asp, base);
    }
    /** From the ground (map units, height in world units) to a point of the stage in CSS pixels. */
    toScreen(x, y, h = 0) { const q = M4.apply(this.cam.vp, [x * U, h, y * U]); return [(q[0] * 0.5 + 0.5) * this.sw, (0.5 - q[1] * 0.5) * this.sh]; }
    /** The same, seen from the camera's resting place. */
    rest(x, y) { const keep = [this.cam, this.flown, this.drama, this.show]; this.resize(); this.flown = 1; this.drama = 0; this.show = false; this.cam = this.pose({ sel: 1 }, 0, null); const p = this.toScreen(x, y); [this.cam, this.flown, this.drama, this.show] = keep; return p; }
    /** From a point of the stage to the map. */
    toMap(sx, sy) {
      const nx = sx / this.sw * 2 - 1, ny = 1 - sy / this.sh * 2, v = M4.inv(this.cam.vp), a = M4.apply(v, [nx, ny, -1]), b = M4.apply(v, [nx, ny, 1]), f = a[1] / (a[1] - b[1]);
      return { x: (a[0] + (b[0] - a[0]) * f) / U, y: (a[2] + (b[2] - a[2]) * f) / U };
    }

    // ---- Light
    light(W, day, cam) {
      const A = AIR[W.th], h = hour(day), e = this.env, up = h.up * (W.th === 'orage' ? 1.1 : 1); this.night = h.night;
      const s = [Math.sin(h.az) * Math.cos(up), Math.sin(up), Math.cos(h.az) * Math.cos(up) * 0.62], l = Math.hypot(...s); e.sun = s.map(v => v / l);
      const bolt = W.th === 'orage' && this.t % 11 < 0.22 && (this.t % 11 < 0.09 || this.t % 11 > 0.16) ? 0.5 : 0;
      const warm = W.th === 'canyon' || W.th === 'automne' || W.th === 'volcan' ? 0.6 : 0; e.sunC = mul3(A.sun, mix3(h.sun, [1.04, 0.96, 0.84], warm)); e.sky = mul3(A.sky, h.sky).map(v => v + bolt * 0.5); e.gnd = mul3(A.gnd, h.sky); e.fog = mul3(rgb(A.fog), h.fog); e.tint = h.tint; e.cloud = A.cloud * (this.level > 1 ? 0 : 1); e.time = this.t; e.bloom = 0.62 + h.night * 0.32; e.lens = this.level ? 0 : 0.45; e.vig = 0.42 + h.night * 0.25; e.fade = 1; e.flash = [1, 1, 1, 0];
      const [mw, mh] = W.size, c = [mw / 2, 0, mh / 2 - 0.2], eye = c.map((v, i) => v + e.sun[i] * 16), V = M4.look(eye, c), b = [9, -9, 9, -9]; for (const x of [-1.4, mw + 1]) for (const z of [-2.2, mh + 0.7]) for (const y of [0, 1.6]) { const q = M4.apply(V, [x, y, z]); b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[0]); b[2] = Math.min(b[2], q[1]); b[3] = Math.max(b[3], q[1]); }
      e.shadow = M4.mul(M4.ortho(b[0], b[1], b[2], b[3], 2, 34), V); const px = cam.vp, y = z => M4.apply(px, [mw / 2, 0, z])[1] * 0.5 + 0.5; e.edge = [y(mh + 0.5) - 0.02, y(-0.5)]; return e;
    }
    lamp(i, x, y, z, r, c, k) { this.env.lp.set([x, y, z, r], i * 4); this.env.lc.set([c[0] * k, c[1] * k, c[2] * k], i * 3); }

    // ---- Effects
    get room() { return this.level > 1 ? 90 : 420; }
    burst(x, y, z, cols, n, v, life = 0.5, up = 1, shape = 11, size = 0.03, grav = 5) { for (let i = 0; i < n && this.parts.length < this.room; i++) { const a = Math.random() * 6.28, s = v * (0.35 + Math.random() * 0.65), T = life * (0.6 + Math.random() * 0.5); this.parts.push({ x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.4 + Math.random()), t: T, T, c: col(cols[i % cols.length]), s: size * (0.7 + Math.random() * 0.7), k: shape, g: grav, add: shape === 1 || shape === 5 ? 1 : 0 }); } }
    smoke(x, y, z, n, r, c = '#ffffff', v = 0.6, life = 0.55) { for (let i = 0; i < n && this.puffs.length < (this.level > 1 ? 26 : 90); i++) { const a = i / n * 6.28 + Math.random(), T = life * (0.75 + Math.random() * 0.5); this.puffs.push({ x: x + Math.cos(a) * r * 0.4, y, z: z + Math.sin(a) * r * 0.4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.35 + Math.random() * 0.5, r: r * (0.42 + Math.random() * 0.3), t: T, T, c: col(c) }); } }
    ring(x, z, r, c, w = 0.16, T = 0.38) { this.rings.push({ x, z, r, c: col(c), w, t: T, T }); }
    glow(x, y, z, r, c, T = 0.3) { this.flashes.push({ x, y, z, r, c: col(c), t: T, T }); }
    column(x, z, c, w = 0.2, h = 1.7, T = 0.55) { this.beams.push({ a: [x, 0, z], b: [x, h, z], w, c: col(c), t: T, T, col: true }); }
    /** A jagged bolt between two points. */
    bolt(a, b, T = 0.16, w = 0.035, c = '#ffe95c') { const p = [a]; for (let i = 1; i < 7; i++) p.push(a.map((v, k) => mix(v, b[k], i / 7) + (Math.random() - 0.5) * 0.24)); p.push(b); for (let i = 0; i < 7; i++) this.beams.push({ a: p[i], b: p[i + 1], w, c: col(c), t: T, T }); }
    label(s, x, y, h, c, big) { if (this.texts.length < (this.level > 1 ? 10 : 24) && !this.texts.some(q => q.s === s && Math.hypot(q.x - x, q.y - y) < 60)) this.texts.push({ s, x, y, h, c, big, t: big ? 1.1 : 0.75 }); }
    react(ev) {
      const X = ev.x, Y = ev.y, x = X * U, z = Y * U, el = TD.ELEMENTS[ev.el], hz = z + 0.17; // hits come from the enemy's middle
      switch (ev.k) {
        case 'hit': { const p = this.track.get(ev.id), dx = ev.x - ev.fx, dz = ev.y - ev.fy, l = Math.hypot(dx, dz) || 1, HEAVY = { mortier: 1, catapulte: 1.2, geyser: 0.8, cracheur: 0.18, lance: 0.22, fronde: 0.4, arbalete: 0.35, bobine: 0.3 }[ev.by] || 0; if (p && HEAVY) { const k = HEAVY * (p.boss ? 0.15 : p.big ? 0.5 : 1); p.sx = clamp((p.sx || 0) + dx / l * k * 1.5, -1.6, 1.6); p.sz = clamp((p.sz || 0) + dz / l * k * 1.5, -1.6, 1.6); if (HEAVY > 0.7) p.vy = Math.max(p.vy || 0, 2.2 * k); p.kx = dx / l; p.kz = dz / l; }
          const C = SHOTC[ev.by]; if (C && this.t - (p && p.pow || -1) > 0.07) { if (p) p.pow = this.t; const q = 0.13 + Math.min(0.16, HEAVY * 0.13); this.flashes.push({ x, y: 0.34, z: hz, r: q * 1.9, c: C[1].map(v => v * (p && p.boss ? 0.25 : 0.6)), t: 0.09, T: 0.09 }); this.parts.push({ x: x - dx / l * 0.12, y: 0.36, z: hz, vx: 0, vy: 0, vz: 0, t: 0.1, T: 0.1, c: C[2], s: q * 1.5, k: 5, g: 0, add: 1 }); if (this.parts.length < this.room) for (let i = 0; i < (ev.strong ? 4 : 2); i++) this.parts.push({ x, y: 0.34, z: hz, vx: dx / l * 1.4 + (Math.random() - 0.5) * 2.2, vz: dz / l * 1.4 + (Math.random() - 0.5) * 2.2, vy: 1 + Math.random() * 1.6, t: 0.32, T: 0.32, c: C[i % 2 ? 1 : 0], s: 0.045, k: ev.by === 'lance' || ev.by === 'geyser' ? 0 : 11, g: 7, add: 0 }); } }
          if (ev.armor && Math.random() < 0.4) { this.burst(x, 0.4, hz, ['#ffffff', '#c8d4e8'], 2, 1.4, 0.2, 1, 5, 0.06, 2); if (Math.random() < 0.06) this.label('Blindé', X, Y, 0.8, '#c8d4e8'); } else if (ev.strong) { this.burst(x, 0.35, hz, ['#ffffff', '#fff080'], 2, 1.1, 0.22, 1.2, 5, 0.07, 0); if (this.teach && Math.random() < 0.12) this.label('Fort !', X, Y, 0.7, '#fff080'); } else if (Math.random() < 0.35) this.burst(x, 0.3, hz, ['#a0a8b8', '#c8ccd8'], 1, 0.7, 0.25, 0.8); break;
        case 'kill': { const r = ev.r * U; this.burst(x, r, z, [el.c, el.l, '#ffffff'], 8 + ev.r / 4, 1.6, 0.55, 2.4, 11, 0.032 + r * 0.05); this.smoke(x, r * 0.8, z, ev.r > 25 ? 8 : 5, r * 1.1); this.glow(x, r, z, r * 3.4, el.c, 0.22); this.ring(x, z, r * (ev.r > 25 ? 3.6 : 2.7), el.l, 0.2, 0.3); this.parts.push({ x, y: r + 0.1, z: z + 0.1, vx: 0, vy: 0, vz: 0, t: 0.14, T: 0.14, c: [1, 1, 0.9], s: r * 2.2, k: 5, g: 0, add: 1 }); for (let i = 0; i < 2 + ev.r / 14; i++) this.parts.push({ x, y: r, z, vx: (Math.random() - 0.5) * 1.6, vz: (Math.random() - 0.5) * 1.6, vy: 2.6 + Math.random(), t: 0.7, T: 0.7, c: [1, 0.84, 0.24], s: 0.05, k: 0, g: 8, add: 0 }); if (ev.r > 25) { this.shake = Math.max(this.shake, 0.14); this.hold = 0.045; } this.label('+' + ev.gain, X, Y, r * 2, '#ffe95c');
          if (ev.r > 40) { this.shake = 0.6; this.white = 0.28; this.slow = 0.9; this.ring(x, z, 3.5, '#ffffff', 0.12, 0.8); this.ring(x, z, 2.2, el.c, 0.2, 0.6); this.burst(x, 0.7, z, [el.c, el.l, '#ffffff', '#ffe95c'], 90, 4, 1.4, 5.5, 11, 0.05); this.column(x, z, el.l, 0.7, 6, 1.1); this.smoke(x, 0.4, z, 16, 1, '#ffffff', 1.8, 1.1); }
          if (ev.gold) { this.burst(x, 0.3, z, ['#ffe95c', '#ffcc3c', '#fffcd8'], 30, 2, 1, 4.4, 0, 0.045); this.column(x, z, '#ffe95c'); this.label('Doré !', X, Y, 0.9, '#ffe95c', true); } break; }
        case 'blast': { const r = ev.r * U, q = TD.RAMPS[{ lance: 'bleu', geyser: 'bleu', cracheur: 'feu', mortier: 'feu', fronde: 'pierre', catapulte: 'pierre', bobine: 'viol' }[ev.tower] || 'pierre']; this.ring(x, z, r * 1.06, q[3], 0.24, 0.34); this.ring(x, z, r * 0.7, q[4], 0.12, 0.22); this.flashes.push({ x, y: 0.2, z, r: r * 1.3, c: col(q[4]).map(v => v * 0.55), t: 0.1, T: 0.1 }); this.shake = Math.max(this.shake, { mortier: 0.13, catapulte: 0.15, geyser: 0.07 }[ev.tower] || 0);
          if (ev.tower === 'geyser') { this.burst(x, 0.1, z, [q[2], q[3], q[4]], 18, 1.7, 0.6, 3.4, 0, 0.05); this.column(x, z, '#88bcff', 0.22, 1.1, 0.3); } else if (ev.tower === 'mortier' || ev.tower === 'cracheur') { this.glow(x, 0.25, z, r * 1.7, '#ff8a2c', 0.32); this.burst(x, 0.15, z, ['#ffe070', '#ffa03c', '#cc3c1c'], 14, 2, 0.55, 3, 11, 0.05); if (ev.tower === 'mortier') this.smoke(x, 0.2, z, 6, r * 0.7, '#6a5458', 0.7, 0.8); this.scorch(x, z, r * 0.6); }
          else if (ev.tower === 'catapulte') { this.burst(x, 0.1, z, ['#70788c', '#c0ccd8', '#dca868'], 16, 1.8, 0.6, 3.6, 11, 0.055); this.smoke(x, 0.1, z, 7, r * 0.7, '#dcc8a0', 0.9); this.scorch(x, z, r * 0.45); } else { this.glow(x, 0.3, z, r * 1.6, '#b89cf8', 0.2); this.burst(x, 0.3, z, ['#ffe95c', '#ffffff', '#b89cf8'], 10, 1.8, 0.35, 1.6, 5, 0.09, 1); } break; }
        case 'fire': { const t = ev.tower, h = TD.muzzle(t, ev.lvl) * TS, ux = Math.cos(ev.ang), uz = Math.sin(ev.ang), C = SHOTC[t], d = t === 'geyser' || t === 'bobine' ? 0 : 0.3, gx = x + ux * d, gz = z + uz * d, gy = h + (t === 'mortier' ? 0.24 : 0.02);
          if (C && t !== 'catapulte') { const big = ev.lvl * 0.03; this.flashes.push({ x: gx, y: gy, z: gz, r: (t === 'mortier' ? 0.75 : 0.36) + big, c: C[1], t: 0.08, T: 0.08 }); this.parts.push({ x: gx, y: gy, z: gz, vx: ux * 1.2, vy: 0, vz: uz * 1.2, t: 0.09, T: 0.09, c: C[2], s: (t === 'mortier' ? 0.34 : 0.17) + big, k: 5, g: 0, add: 1 }); if (t === 'mortier') this.shake = Math.max(this.shake, 0.045); if (d && t !== 'mortier') for (let i = 0; i < 2; i++) this.parts.push({ x: gx, y: gy, z: gz, vx: ux * 2.4 + (Math.random() - 0.5) * 1.4, vy: 0.4 + Math.random(), vz: uz * 2.4 + (Math.random() - 0.5) * 1.4, t: 0.2, T: 0.2, c: C[i], s: 0.035, k: t === 'lance' ? 0 : 11, g: 5, add: 0 }); }
          if (t === 'mortier') { this.smoke(x + 0.1, h, z, 4, 0.22, '#d8d8d8', 0.3); this.glow(x, h, z, 0.6, '#ffa03c', 0.12); } else if (t === 'geyser') this.burst(x, h, z, ['#dcf0ff', '#88bcff'], 6, 0.8, 0.4, 1.8, 0, 0.035); else if (t === 'catapulte') this.smoke(x, 0.15, z, 2, 0.15, '#dcc8a0', 0.4); else if (t === 'cracheur' && Math.random() < 0.4) this.glow(x, h, z, 0.4, '#ffa03c', 0.1); break; }
        case 'leak': this.shake = 0.45; this.red = 0.5; this.burst(x, 0.7, z, ['#f078b8', '#ffffff', '#f04848'], 26, 2.2, 0.8, 3, 11, 0.045); this.ring(x, z, 1.5, '#ff5060'); this.label('-' + ev.n, X, Y, 1.5, '#ff6060', true); break;
        case 'build': this.smoke(x, 0.06, z, 9, 0.42, '#f8ecc0', 1); this.burst(x, 0.1, z, ['#f8ecc0', '#dcc488'], 12, 1.4, 0.4, 1.4); break;
        case 'upgrade': this.column(x, z, '#fff080', ev.spec == null ? 0.26 : 0.42, ev.spec == null ? 1.7 : 3); this.ring(x, z, 0.8, '#fff080'); this.burst(x, 0.3, z, ['#ffe95c', '#ffffff', '#88bcff'], 22, 1.2, 0.8, 3.4, 5, 0.09, 3); this.label(ev.spec == null ? 'Niveau +' : 'Évolution !', X, Y, 1.05, '#ffffff', true); if (ev.spec != null) { this.white = Math.max(this.white, 0.18); this.ring(x, z, 1.5, '#ffffff', 0.1, 0.55); } break;
        case 'rebirth': this.shake = 0.5; this.white = 0.2; this.glow(x, 0.5, z, 2, '#c06a20', 0.5); this.column(x, z, '#ffb03c', 0.6, 5, 1); this.burst(x, 0.3, z, ['#ffe070', '#f0702a', '#ffffff', '#cc3c1c'], 70, 2.6, 1.1, 4.6, 11, 0.05); this.ring(x, z, 2.2, '#ffa03c'); this.label('Renaissance !', X, Y, 1.4, '#ffe070', true); break;
        case 'phase': this.shake = 0.4; this.glow(x, 0.6, z, 3, el.c, 0.6); this.column(x, z, el.l, 0.55, 5, 0.9); this.burst(x, 0.5, z, [el.c, el.l, '#ffffff'], 55, 2.6, 0.9, 3.6, 11, 0.05); this.ring(x, z, 2.4, el.c); this.label(el.nom + ' !', X, Y, 1.6, el.l, true); break;
        case 'boom': this.shake = 0.6; this.white = 0.4; this.glow(x, 0.4, z, 3.6, '#ffa03c', 0.6); this.ring(x, z, 1.7, '#ffe070', 0.14, 0.6); this.burst(x, 0.2, z, ['#ffe070', '#f0702a', '#ffffff', '#7d4a48'], 70, 3.2, 1, 5, 11, 0.06); this.smoke(x, 0.3, z, 14, 1, '#7a5c5c', 1.6, 1.1); this.scorch(x, z, 0.85); break;
        case 'spell': if (ev.spell !== 'meteore') { this.tintFlash = ev.spell === 'sablier' ? [0.49, 0.78, 0.94] : [1, 0.88, 0.38]; this.white = 0.42; this.ring(this.size[0] / 2, this.size[1] / 2, 8, ev.spell === 'sablier' ? '#7cc8f0' : '#ffe95c', 0.06, 0.8); } break;
        case 'react': { const R = TD.REACTIONS[ev.id]; this.ring(x, hz, ev.r * U, R.c); this.glow(x, 0.35, hz, 1, R.c, 0.3); this.burst(x, 0.35, hz, [R.c, '#ffffff'], 10, 1.5, 0.45, 2, 5, 0.08, 2); if (this.t - (this.said || -1) > 0.35) { this.said = this.t; this.label(R.nom, X, Y, 0.75, R.light = R.light || '#' + rgb(R.c).map(v => Math.round((v + (1 - v) * 0.45) * 255).toString(16).padStart(2, '0')).join(''), true); } if (ev.id === 'braise+eau') this.smoke(x, 0.2, hz, 9, 0.6); break; }
        case 'dodge': this.label('Esquive', X, Y, 0.6, '#dcffe9'); break;
        case 'bare': this.label('Coque brisée !', X, Y, 0.8, el.l, true); break;
        case 'break': this.burst(x, 0.4, hz, ['#b8ecfc', '#ffffff', '#4a90d0'], 24, 2, 0.7, 3, 11, 0.05); this.glow(x, 0.4, hz, 1.2, '#b8ecfc', 0.2); break;
        case 'blink': { const x2 = ev.x2 * U, z2 = ev.y2 * U; this.bolt([x, 0.25, z], [x2, 0.25, z2], 0.2, 0.03, '#d8c0ff'); this.burst(x, 0.25, z, ['#ffe95c', '#b89cf8'], 6, 0.9, 0.3, 1, 5, 0.07); break; }
        case 'heal': this.ring(x, z, ev.r * U, '#a0f0c0', 0.08, 0.6); this.burst(x, 0.3, z, ['#a0f0c0', '#ecfff4'], 14, 1.3, 0.7, 1.4, 5, 0.07, -1); break;
        case 'shock': { const h = ev.y < 0 ? 5 : 0.5; this.bolt([x, h, ev.y < 0 ? ev.y2 * U - 0.4 : hz], [ev.x2 * U, 0.55, ev.y2 * U + 0.2], 0.3, 0.05); this.glow(ev.x2 * U, 0.5, ev.y2 * U + 0.2, 1.1, '#ffe95c', 0.3); break; }
        case 'arc': this.bolt([x, 0.3, z], [ev.x2 * U, 0.3, ev.y2 * U], 0.16); break;
        case 'crit': this.label('×4', X, Y, 0.7, '#ff8a5c'); break;
        case 'sell': this.burst(x, 0.3, z, ['#ffe95c', '#fffcd8'], 16, 1.1, 0.7, 3, 0, 0.045); this.smoke(x, 0.1, z, 6, 0.35); break;
        case 'win': this.won = 0; break;
      }
    }
    scorch(x, z, r) { this.marks.push({ x, z, r, t: 6 }); if (this.marks.length > 14) this.marks.shift(); }

    // ---- The frame
    draw(sim, ui = {}, dt = 1 / 60) {
      if (this.E.lost) return; if (this.dirty || this.frames++ % 40 === 0 && (this.stage.clientWidth !== this.sw || this.stage.clientHeight !== this.sh)) this.resize();
      this.t += dt; const E = this.E, W = this.w, t = this.t, still = this.still, [mw, mh] = W.size; this.teach = sim.wave <= 4; this.shake = Math.max(0, this.shake - dt); const target = this.dayOf(sim); this.day += clamp(target - this.day, -dt * 0.03, dt * 0.03);
      const B = sim.enemies.find(e => e.def.boss); if (B && this.bossId !== B.id && B.d > 95) { this.bossId = B.id; this.bossT = 1.9; } this.bossAt = B;
      const cam = this.cam = this.pose(ui, dt, sim); if (this.shake > 0 && !still) { const a = this.shake * 0.07, o = new Float32Array(cam.vp), sx = Math.sin(t * 71) * a * 0.35, sy = Math.cos(t * 83) * a * 0.35; for (let i = 0; i < 4; i++) { o[i * 4] += sx * cam.vp[i * 4 + 3]; o[i * 4 + 1] += sy * cam.vp[i * 4 + 3]; } cam.vp = o; }
      const env = this.light(W, this.show ? (this.showDay || 0.62) : this.day, cam), night = this.night, A = AIR[W.th]; E.begin(); env.lp.fill(0); env.lc.fill(0);
      const Q = (...a) => E.quad(...a), flatQ = { flat: true }, low = W.island ? W.low : 0;
      // crystal, gates, lamps
      const f = sim.lives / sim.maxLives, weak = f < 0.34; let L = 0;
      for (const [x, z] of W.ends) { const p = weak ? 0.5 + 0.5 * Math.sin(t * 7) : 0, c = weak ? [1, 0.42 + p * 0.3, 0.55] : [1, 1, 1]; E.add(this.wip.shard, { x, y: 0.26 + low + Math.sin(t * 1.6) * 0.05, z, yaw: t * 0.5, s: 1, tint: c, flash: this.red * 0.6 }); this.lamp(L++, x, 1, z, 2.6, weak ? [1, 0.25, 0.3] : [1, 0.45, 0.85], 0.12 + night * 0.8 + p * 0.3); Q(1, x, 0.8, z, 1.25, weak ? [1, 0.2, 0.3] : [1, 0.5, 0.85], 0.1 + night * 0.2); for (let i = 0; i < 4; i++) { const a = t * 1.1 + i * 1.57; Q(5, x + Math.cos(a) * 0.62, 0.7 + Math.sin(t * 2 + i * 2) * 0.35, z + Math.sin(a) * 0.62, 0.075, [1, 0.85, 0.97], 0.9); } if (sim.lives > 0 && sim.lives < sim.maxLives) Q(9, x, 0.03, z, 0.85, [1, 0.6, 0.8], 0.4, 1, { flat: true, rot: t * 0.3 }); }
      for (const g of W.gates) { const s = 0.5 + 0.12 * Math.sin(t * 3); this.lamp(L++, g.x, 0.7, g.z, 1.9, [0.7, 0.35, 1], 0.25 + night * 0.8); Q(1, g.x, 0.6, g.z, 0.85, [0.7, 0.3, 1], 0.35); Q(9, g.x + Math.cos(g.yaw) * 0.06, 0.02, g.z - Math.sin(g.yaw) * 0.06, s, [0.75, 0.4, 1], 0.55, 1, { flat: true, rot: -t }); }
      const lampOn = night > 0.12, lampM = this.model('lamp' + W.th + lampOn, () => W.lampGeo ? W.lampGeo() : TD.propGeo('lamp', W.th, lampOn ? A.lamp : null)); for (const [x, z] of W.lamps) { E.add(lampM, { x, z }); if (lampOn) { const k = night * (0.9 + 0.1 * Math.sin(t * 9 + x * 5)); Q(1, x, 0.46, z + 0.16, 0.36, col(A.lamp), 0.95 * k); Q(1, x, 0.03, z + 0.05, 0.95, col(A.lamp), 0.5 * k, 1, flatQ); } }
      for (const m of this.marks) { m.t -= dt; Q(10, m.x, low + 0.02, m.z, m.r, [0.2, 0.12, 0.08], clamp(m.t / 3) * 0.26, 0, { flat: true, k: 0.8 }); } this.marks = this.marks.filter(m => m.t > 0);
      if (!sim.active && !sim.over && !this.show) for (const r of sim.roads) for (let d = (t * 70) % 130 + 60; d < r.len - 70; d += 130) { const a = r.at(d), b = r.at(d + 5); E.add(this.wip.arrow, { x: a.x * U, y: low + 0.02, z: a.y * U, yaw: -Math.atan2(b.y - a.y, b.x - a.x), s: clamp(Math.min(d - 60, r.len - 70 - d) / 60) }); }
      this.skyway(sim, Q);
      for (const p of sim.pools) { Q(7, p.x * U, 0.02, p.y * U, p.r * U, [1, 0.5, 0.2], clamp(p.left * 2), 0.5, flatQ); if (Math.random() < 0.2) this.burst(p.x * U + (Math.random() - 0.5) * p.r * U, 0.05, p.y * U + (Math.random() - 0.5) * p.r * U, ['#ffd860', '#ff8a2c'], 1, 0.1, 0.7, 0.9, 11, 0.025, -0.4); }
      // towers
      const seenT = this.tow; for (const o of sim.towers) this.drawTower(o, ui, sim, dt, Q);
      if (seenT.size > sim.towers.length) for (const id of [...seenT.keys()]) if (!sim.towers.some(o => o.id === id)) seenT.delete(id);
      if (ui.sel) Q(6, ui.sel.x * U, 0.03, ui.sel.y * U, ui.sel.s.range * U, [1, 1, 1], 0.55, 0.25, { flat: true, k: 40, rot: 0.03 });
      if (ui.ghost) { const { x, y, ok, kind } = ui.ghost, c = ok ? [1, 1, 1] : [1, 0.25, 0.25]; for (const p of sim.map.pads || []) if (!sim.towers.some(o => Math.hypot(o.x - p[0], o.y - p[1]) < 20)) Q(1, p[0] * U, 0.3, p[1] * U, 0.6 + 0.08 * Math.sin(t * 6), col(TD.PADS[p[2]].c), 0.4); Q(6, x * U, 0.03, y * U, TD.TOWERS[kind].range * U * (sim.padAt(x, y) === 'portee' ? 1.3 : 1), c, ok ? 0.65 : 0.75, 0.25, { flat: true, k: 40, rot: 0.03 }); Q(10, x * U, 0.025, y * U, 0.38, ok ? [0.4, 1, 0.5] : [1, 0.2, 0.2], 0.5, 0, flatQ); E.add(this.tower(kind, 1, null), { x: x * U, y: 0.04 + 0.03 * Math.sin(t * 6), z: y * U, s: TS, t, aim: -0.6, tint: ok ? null : [1.1, 0.5, 0.5], flash: ok ? 0.12 : 0 }); }
      if (ui.aim) { Q(9, ui.aim.x * U, 0.03, ui.aim.y * U, TD.SPELLS.meteore.r * U, [1, 0.55, 0.2], 0.95, 0.6, { flat: true, rot: t * 1.5 }); Q(10, ui.aim.x * U, 0.02, ui.aim.y * U, TD.SPELLS.meteore.r * U, [1, 0.4, 0.1], 0.25, 0.3, flatQ); }
      // enemies
      const list = sim.enemies; for (const e of list) this.drawFoe(e, sim, dt, Q);
      if (this.track.size > list.length) { const ids = new Set(list.map(e => e.id)); for (const [id, p] of this.track) if (!ids.has(id)) { this.track.delete(id); if (p.m) this.dead.push(Object.assign(p, { T: p.boss ? 0.8 : 0.42, left: p.boss ? 0.8 : 0.42 })); } }
      for (const p of this.dead) { p.left -= dt; const k = clamp(p.left / p.T), a = 1 - k, fly = p.boss ? 0 : 1, big = a < 0.16 ? 1 + a * 1.6 : 1.26 * (1 - Math.pow((a - 0.16) / 0.84, 2.4)); E.add(p.m, { x: p.x + (p.kx || 0) * a * 0.55 * fly, y: p.y + (fly ? Math.sin(a * PI * 0.8) * 0.5 : a * 0.12), z: p.z + (p.kz || 0) * a * 0.55 * fly, yaw: p.yaw + a * (p.boss ? 5 : 7), pitch: fly * a * 1.2, t: p.t, s: p.s * Math.max(0.01, big), flash: a < 0.2 ? 1 : 0.35 }); } this.dead = this.dead.filter(p => p.left > 0);
      for (const s of sim.shots) if (!s.zone || s.age >= 0) this.drawShot(s, sim, Q);
      for (const m of sim.meteors) { const k = m.t / 0.55, x = m.x * U + k * 2.2, y = 0.3 + k * 6.5, z = m.y * U - k * 0.6; E.add(this.wip.boulder, { x, y, z, yaw: t * 9, pitch: t * 7, s: 3.1, tint: [1.2, 0.55, 0.4] }); Q(1, x, y, z, 1.7, [1, 0.55, 0.15], 0.95); Q(8, x, y, z, 0.42, [1, 0.6, 0.2], 0.8, 1, { to: [x + 1.5, y + 4.2, z - 0.4] }); Q(9, m.x * U, 0.03, m.y * U, m.r * U, [1, 0.5, 0.2], 0.9, 0.6, { flat: true, rot: t * 3 }); this.smoke(x, y, z, 1, 0.5, '#7a5c5c', 0.2, 0.5); L = Math.min(L, 5); this.lamp(L++, x, y, z, 5, [1, 0.55, 0.2], 1.6); }
      if (sim.haste > 0) for (const o of sim.towers) { const q = (t * 1.6 + o.id * 0.37) % 1; for (const s of [-1, 1]) Q(3, o.x * U + s * 0.32, q * 0.9, o.y * U, 0.018, [1, 0.91, 0.36], 1 - q, 1, { to: [o.x * U + s * 0.32, q * 0.9 + 0.22, o.y * U] }); }
      this.effects(sim, dt, Q, L); this.weather(sim, W.th, night, Q);
      if (W.cloud) for (let i = 0; i < 4; i++) { const x = ((i * 5.3 + t * 0.13) % (mw + 9)) - 4.5; E.add(W.cloud, { x, y: 1.5 + i % 2 * 0.4, z: i % 2 ? -3.4 - i * 0.4 : mh + 2.3 + i * 0.3, s: 0.9 + i * 0.12, t }); }
      if (sim.over === 'win') { this.won = (this.won || 0) + dt; if (Math.random() < dt * 6) { const x = Math.random() * mw, z = Math.random() * mh * 0.6, c = [['#ffe95c', '#ffffff', '#f0702a'], ['#88bcff', '#ffffff', '#4c8cec'], ['#90f0a8', '#ffffff', '#48c878'], ['#d0b0ff', '#ffffff', '#a070f0']][Math.floor(Math.random() * 4)], h = 1.5 + Math.random() * 1.5; for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, b = Math.acos(Math.random() * 2 - 1), v = 1.9; this.parts.push({ x, y: h, z, vx: Math.sin(b) * Math.cos(a) * v, vy: Math.cos(b) * v, vz: Math.sin(b) * Math.sin(a) * v, t: 1.1, T: 1.1, c: col(c[i % 3]), s: 0.07, k: 5, g: 1.4, add: 1 }); } this.glow(x, h, z, 2.4, c[0], 0.35); } }
      this.red = Math.max(0, this.red - dt); this.white = Math.max(0, this.white - dt * 1.6); env.flash = this.red > 0 ? [0.95, 0.15, 0.2, this.red * 0.42] : [...(this.tintFlash || [1, 1, 1]), still ? this.white * 0.3 : this.white]; if (!(this.white > 0)) this.tintFlash = null;
      if (this.flown < 1 && !this.show) env.fade = clamp(this.flown * 4); if (sim.over === 'lose') env.tint = [0.72, 0.68, 0.8];
      E.render(cam, env); this.overlay(sim, ui, dt);
    }
    frames = 0;
    drawTower(o, ui, sim, dt, Q) {
      let p = this.tow.get(o.id); if (!p) this.tow.set(o.id, p = { aim: -0.6, pop: this.t < 1 || sim.fx.length === 0 && sim.wave > 0 && !sim.active ? 1 : 0, key: '', tilt: 0 });
      const key = o.lvl + '' + o.spec; if (p.key && p.key !== key) p.pop = 0; p.key = key; p.pop = Math.min(1, p.pop + dt * 2.6);
      const x = o.x * U, z = o.y * U, b = p.pop < 1 ? 1 + Math.sin(p.pop * PI * 3) * (1 - p.pop) * 0.35 : 1, grow = Math.min(1, p.pop * 4), t = this.t, on = o.stun > 0; if (o.kick > 0) p.used = true; p.aim = p.used ? turn(p.aim, -o.ang, Math.min(1, dt * 16)) : p.aim + Math.sin(t * 0.7 + o.id) * dt * 0.25; const k = o.kick > 0 ? o.kick * o.kick : 0;
      const q = o.k === 'catapulte' ? -1.35 * Math.sin(Math.min(1, (o.kick || 0)) * PI * 0.5) : 0, sq = o.def.type === 'zone' && o.k !== 'catapulte' ? k * 0.12 : 0;
      this.E.add(this.tower(o.k, o.lvl || 1, o.spec ?? null), { x, y: this.pad(sim, o) ? 0.05 : 0, z, s: TS, sx: grow * (2 - b) * (1 + sq), sy: grow * b * (1 - sq), sz: grow * (2 - b) * (1 + sq), t: on ? 0 : t * (sim.haste > 0 ? 2 : 1), aim: p.aim, tilt: q, kick: k, flash: p.pop < 0.35 ? 0.8 : ui.sel === o ? 0.14 + 0.1 * Math.sin(t * 6) : 0, tint: on ? [0.62, 0.62, 0.8] : null });
      const c = TD.PADS[sim.padAt(o.x, o.y)]; if (c) Q(9, x, 0.06, z, 0.46, col(c.c), 0.7, 1, { flat: true, rot: t * 0.8 }); if (o.s.guard) Q(6, x, 0.02, z, o.s.guard * U, [0.72, 0.6, 1], 0.4, 0.6, { flat: true, k: 30, rot: 0.02 });
      if (o.spec != null) Q(1, x, 0.05, z, 0.7, col(TD.ELEMENTS[o.def.contre].c), 0.32 + this.night * 0.2, 1, { flat: true }); if (this.night > 0.3) Q(1, x, 0.45, z, 0.5, col(TD.ELEMENTS[o.def.contre].c), 0.16 * this.night);
      if (on && Math.random() < 0.35) this.bolt([x - 0.22, 0.2 + Math.random() * 0.5, z + 0.2], [x + 0.22, 0.2 + Math.random() * 0.5, z + 0.2], 0.07, 0.02);
      if (o.k === 'mortier' && o.spec === 0 && Math.random() < 0.04) this.smoke(x, 1.05, z, 1, 0.16, '#8a7478', 0.1, 0.9); if (o.k === 'bobine' && Math.random() < 0.02 + k * 0.1) this.bolt([x, TD.muzzle(o.k, o.lvl), z], [x + (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 0.5, z + (Math.random() - 0.5) * 0.5], 0.08, 0.016);
    }
    pad(sim, o) { return !!sim.padAt(o.x, o.y); }
    drawFoe(e, sim, dt, Q) {
      const d = e.def, st = d.phases ? e.el : d.shell ? (e.sh > 0 ? 'coque' : 'nu') : undefined, w = sim.way(e), a = w.at(e.d - 6), b = w.at(e.d + 6), yaw = -Math.atan2(b.y - a.y, b.x - a.x); let p = this.track.get(e.id); if (!p) this.track.set(e.id, p = { yaw, x: e.x * U, z: e.y * U, t: e.id });
      const want = turn(yaw, -PI / 2, 0.2); p.yaw = turn(p.yaw, want, Math.min(1, dt * 9)); const f = Math.min(1, dt * 26); p.x = mix(p.x, e.x * U, f); p.z = mix(p.z, e.y * U, f); const fast = e.boost > 0 || (d.rage && e.hp < e.max * d.rage.under), hover = d.boss && d.fly ? SKY + 0.25 : d.fly ? SKY : (d.el === 'vent' && !d.shell) || e.k === 'phenix' ? 0.16 : e.k === 'carabe' && !(e.sh > 0) ? 0.2 : 0;
      if (!(e.stun > 0)) p.t += dt * (d.boss ? 3.4 : d.r > 25 ? 5.5 : 9) * (fast ? 1.7 : 1) * (e.slowT > 0 ? 0.5 : 1) * (d.fly || hover ? 0.75 : 1);
      const low = d.fly ? 0 : this.w.low, s = (d.boss ? (e.k === 'manta' ? 1 : 1.12) : d.fly ? 1.25 : d.r > 25 ? 1.02 : 1.08) * (e.gold ? 1.15 : 1) * (d.fly ? clamp(e.d / 60, 0.05) : clamp((e.d - 38) / 30, 0.01) * clamp((sim.t - e.born) * 4 + 0.3)), hop = d.r < 25 && !hover ? Math.abs(Math.sin(p.t * 0.5)) * 0.07 : 0, y = hover + (hover ? Math.sin(p.t * 0.35) * 0.05 : hop) + low + (p.up || 0), x = p.x + (p.ox || 0), z = p.z + (p.oz || 0);
      p.big = e.r > 25; const h = Math.min(dt, 0.04); p.vy = (p.vy || 0) - 13 * h; p.up = Math.max(0, (p.up || 0) + p.vy * h); if (!p.up) p.vy = 0; p.sx = (p.sx || 0) * Math.exp(-h * 14); p.sz = (p.sz || 0) * Math.exp(-h * 14); p.ox = ((p.ox || 0) + p.sx * h) * Math.exp(-h * 5); p.oz = ((p.oz || 0) + p.sz * h) * Math.exp(-h * 5); // the shove is only drawn: the rules keep the enemy on its road
      const tint = e.gold ? [1.5, 1.2, 0.5] : e.slowT > 0 ? [0.7, 0.9, 1.25] : e.burnT > 0 ? [1.25, 0.85, 0.75] : null, m = this.foe(e.k, st), sq = (e.hit > 0 ? e.hit * 0.16 : 0) - (hop ? (hop - 0.035) * 1.3 : 0);
      this.E.add(m, { x, y, z, yaw: p.yaw, sx: s * (1 + sq), sy: s * (1 - sq), sz: s * (1 + sq), t: p.t, tint, flash: e.hit > 0.55 ? (d.boss ? 0.25 : 0.6) : 0 }); p.m = m; p.y = y; p.s = s; p.boss = d.boss; const H = m.top * s + y; p.h = H;
      if (d.boss) { const c = col(TD.ELEMENTS[e.el].c); Q(9, x, low + 0.03, z, 0.85, c, 0.6, 1, { flat: true, rot: this.t * 0.7 }); Q(1, x, 0.6, z, 1.5, c, 0.2 + this.night * 0.15); if (Math.random() < 0.3) this.burst(x + (Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 0.8, z, [TD.ELEMENTS[e.el].c, TD.ELEMENTS[e.el].l], 1, 0.2, 0.8, 0.8, 1, 0.09, -0.6); }
      else if (this.night > 0.4 && (d.el === 'feu' || d.el === 'foudre')) Q(1, x, y + 0.2, z, 0.5, col(TD.ELEMENTS[e.el].c), 0.25 * this.night);
      if (e.sh > 0 && !d.shell) { const c = [0.72, 0.93, 0.99], k = 0.5 + 0.5 * Math.sin(this.t * 4 + e.id); Q(2, x, y + m.top * s * 0.5, z, m.top * s * 0.72, c, 0.65, 0.5, { k: 0.1 }); Q(1, x, y + m.top * s * 0.5, z, m.top * s * 0.75, c, 0.14 + k * 0.08); }
      if (e.gold && Math.random() < 0.3) this.burst(x, y + 0.2, z, ['#ffe95c', '#fffcd8'], 1, 0.6, 0.5, 0.8, 5, 0.08, 0); if (e.boost > 0 && Math.random() < 0.5) this.smoke(x - Math.cos(p.yaw) * 0.15, low + 0.05, z + Math.sin(p.yaw) * 0.15, 1, 0.14, '#ffffff', 0.15, 0.3);
      if (e.slowT > 0 && Math.random() < 0.12) this.burst(x, y + 0.2, z, ['#e4fbff', '#7cc8f0'], 1, 0.35, 0.5, 0.5, 5, 0.06, 1); if (e.burnT > 0 && Math.random() < 0.35) this.burst(x, y + 0.25, z, ['#88bcff', '#ffb03c', '#ff7a2c'], 1, 0.25, 0.45, 1, 1, 0.1, -1);
      if (e.stun > 0) for (let i = 0; i < 3; i++) { const q = this.t * 6 + i * 2.1; Q(5, x + Math.cos(q) * 0.2, H + 0.06, z + Math.sin(q) * 0.2, 0.08, [1, 0.91, 0.36], 1); }
    }
    drawShot(s, sim, Q) {
      const M = TD.muzzle(s.k, s.t && s.t.lvl) * TS, t = this.t;
      if (s.zone) {
        const f = clamp(s.age / s.fly), x0 = s.x0 * U, z0 = (s.y0 + 4) * U, x1 = s.tx * U, z1 = s.ty * U, x = mix(x0, x1, f), z = mix(z0, z1, f), y = mix(M, 0.1, f) + Math.sin(f * PI) * 1.5;
        if (s.k === 'bobine') { this.bolt([x0, M, z0], [x1, 0.15, z1], 0.06, 0.045, '#d8c0ff'); this.bolt([x0, M, z0], [x1, 0.15, z1], 0.06, 0.02); return; }
        Q(10, x, 0.02, z, 0.13, [0.05, 0.08, 0.1], 0.35, 0, { flat: true }); Q(2, x1, 0.025, z1, s.splash * U * (0.35 + 0.65 * f), s.k === 'geyser' ? [0.55, 0.78, 1] : s.k === 'mortier' ? [1, 0.6, 0.2] : [0.85, 0.75, 0.55], 0.3 * f, 0.4, { flat: true, k: 0.06 });
        if (s.k === 'geyser') { Q(1, x, y, z, 0.32, [0.4, 0.7, 1], 0.5); Q(0, x, y, z, 0.13, [0.36, 0.62, 0.96], 1, 0); if (Math.random() < 0.5) this.burst(x, y, z, ['#88bcff', '#dcf0ff'], 1, 0.3, 0.35, 0, 0, 0.04); }
        else { const lava = s.k === 'mortier', big = s.t.spec === 1 ? 1.5 : 1; this.E.add(this.wip.boulder, { x, y, z, yaw: t * 5, pitch: t * 8, s: big, tint: lava ? [1.3, 0.5, 0.35] : null }); if (lava) { Q(1, x, y, z, 0.42 * big, [1, 0.55, 0.15], 0.85); this.smoke(x, y, z, 1, 0.12 * big, '#7a5c5c', 0.05, 0.35); } }
        return;
      }
      const e = s.e, p = e && this.track.get(e.id), hz = p ? p.y + 0.2 : 0.2; let r = this.start.get(s); const ex = (e ? e.x : s.tx) * U, ez = (e ? e.y : s.ty) * U, sx = s.x * U, sz = s.y * U; // the rules move the shot in the plane; its height follows how far it has gone
      if (!r) this.start.set(s, r = { d: Math.hypot(ex - sx, ez - sz) + 0.01, y: s.left !== undefined && s.seen && s.seen.length > 1 ? 0.3 : M });
      const left = clamp(Math.hypot(ex - sx, ez - 0.17 - sz) / r.d), y = mix(hz, r.y, left), z = sz + mix(0.1, 0.22, left), a = Math.atan2(ez - sz, ex - sx), bx = sx - Math.cos(a) * 0.2, bz = z - Math.sin(a) * 0.2, T = { to: [bx, y + (r.y - hz) * 0.05, bz] };
      if (s.k === 'lance') { Q(8, sx, y, z, 0.05, s.t.spec === 1 ? [0.7, 0.93, 1] : [0.35, 0.62, 1], 0.95, 0.5, T); Q(0, sx, y, z, 0.05, [0.7, 0.88, 1], 1, 0); }
      else if (s.k === 'cracheur') { const c = s.t.spec === 0 ? [0.4, 0.7, 1] : [1, 0.5, 0.14]; Q(1, sx, y, z, 0.2, c, 0.95); Q(1, (sx + bx) / 2, y, (z + bz) / 2, 0.13, c, 0.7); Q(0, sx, y, z, 0.055, s.t.spec === 0 ? [0.8, 0.95, 1] : [1, 0.86, 0.42], 1, 0.6); }
      else if (s.k === 'fronde') { Q(3, sx, y, z, 0.02, [1, 1, 1], 0.4, 0.5, T); Q(0, sx, y, z, s.t.spec === 1 ? 0.075 : 0.055, s.t.spec === 1 ? [0.45, 0.48, 0.6] : [0.78, 0.82, 0.88], 1, 0); }
      else { Q(8, sx, y, z, 0.034, [1, 0.5, 0.82], 1, 0.4, T); Q(0, sx, y, z, 0.04, [1, 0.75, 0.9], 1, 0); }
    }
    start = new WeakMap();
    skyway(sim, Q) {
      if (this.show || sim.over) return; const def = sim.active ? null : sim.waveDef(sim.wave + 1), on = def ? def.some(q => TD.ENEMIES[q[0]].fly) : sim.queue.some(q => TD.ENEMIES[q.k].fly) || sim.enemies.some(e => e.def.fly); if (!on) return;
      for (const r of new Set(sim.air)) for (let d = 40 + (this.t * 40) % 34; d < r.len - 50; d += 34) { const p = r.at(d); Q(0, p.x * U, SKY, p.y * U, 0.034, [1, 1, 1], 0.85, 0.3); Q(10, p.x * U, 0.02, p.y * U, 0.03, [0.05, 0.1, 0.15], 0.3, 0, { flat: true }); }
    }
    effects(sim, dt, Q, L) {
      for (const f of this.flashes) { f.t -= dt; const k = clamp(f.t / f.T); Q(1, f.x, f.y, f.z, f.r * (0.7 + 0.3 * (1 - k)), f.c, k * 0.95); if (L < 6 && f.r > 0.8) this.lamp(L++, f.x, f.y + 0.4, f.z, f.r * 1.8, f.c, k * 1.5); } this.flashes = this.flashes.filter(f => f.t > 0);
      for (const r of this.rings) { r.t -= dt; const k = 1 - clamp(r.t / r.T), R = r.r * (1 - Math.pow(1 - k, 3)); Q(2, r.x, 0.045, r.z, Math.max(0.02, R), r.c, 1 - k * k, 0.6, { flat: true, k: r.w * (1 - k * 0.6) }); } this.rings = this.rings.filter(r => r.t > 0);
      for (const p of this.puffs) { p.t -= dt; const k = 1 - clamp(p.t / p.T), q = 1 - k; p.x += p.vx * dt * q; p.z += p.vz * dt * q; p.y += p.vy * dt; Q(4, p.x, p.y, p.z, p.r * (k < 0.3 ? 0.55 + k * 1.5 : (1 - k) / 0.7), mul3(p.c, this.env.sky.map(v => v * 1.1 + 0.36)), 1, 0); } this.puffs = this.puffs.filter(p => p.t > 0);
      for (const b of this.beams) { b.t -= dt; const k = clamp(b.t / b.T); Q(b.col ? 1 : 8, ...b.a, b.w * (b.col ? 0.4 + k * 0.6 : 1), b.c, k, 1, { to: b.b }); if (b.col) Q(8, ...b.a, b.w * 0.5 * k, b.c, k * 0.8, 1, { to: b.b }); } this.beams = this.beams.filter(b => b.t > 0);
      for (const p of this.parts) { p.t -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02 && p.g > 0) { p.y = 0.02; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } const k = clamp(p.t / p.T); Q(p.k, p.x, p.y, p.z, p.s * (0.35 + 0.65 * k), p.c, p.add ? k : 1, p.add); } this.parts = this.parts.filter(p => p.t > 0);
    }
    weather(sim, th, night, Q) {
      const t = this.t, [mw, mh] = this.w.size, n = this.level > 1 ? 0.35 : 1, wrap = (v, m) => ((v % m) + m) % m;
      for (const [x, z, i] of this.w.glints) { const f = wrap(t * 0.7 + i * 0.37, 1.6), hot = th === 'canyon' || th === 'volcan'; if (hot) { const k = wrap(t * 0.4 + i * 0.17, 1); if (i % 2) Q(1, x + Math.sin(t * 2 + i) * 0.05, k * 1.1, z, 0.09, [1, 0.6, 0.2], (1 - k) * 0.9); } else if (f < 0.6) Q(5, x, this.w.island ? -0.18 : -0.02, z, 0.11 * Math.sin(f / 0.6 * PI), [1, 1, 1], 0.9); }
      if (th === 'pre' || th === 'automne') { for (let i = 0; i < 5 * n && night < 0.5; i++) { const x = 1.2 + i * mw / 5.4 + Math.sin(t * 0.4 + i * 3) * 1.2, z = 2 + (i * 1.7) % 4 + Math.cos(t * 0.5 + i) * 0.9, y = 0.4 + Math.sin(t * 2 + i) * 0.12, w = Math.abs(Math.sin(t * 11 + i)), c = col(['#fff080', '#ff9ad0', '#ffffff', '#88d0ff', '#ffb03c'][i]); for (const s of [-1, 1]) Q(10, x + s * 0.035 * (0.3 + w), y + w * 0.02, z, 0.032, c, 1, 0); }
        if (night > 0.35) for (let i = 0; i < 26 * n; i++) { const k = Math.sin(t * 1.4 + i * 2.7); if (k > 0) Q(1, rnd(i, 1) * mw + Math.sin(t * 0.5 + i) * 0.5, 0.2 + rnd(i, 2) * 0.5 + Math.sin(t + i) * 0.1, rnd(i, 3) * mh + Math.cos(t * 0.4 + i) * 0.4, 0.08, [0.85, 1, 0.45], k * night); } }
      if (th === 'automne') for (let i = 0; i < 46 * n; i++) { const y = 3 - wrap(rnd(i, 7) * 3 + t * (0.25 + i % 4 * 0.07), 3), x = wrap(rnd(i, 8) * 16 + t * 0.35 + Math.sin(t * 1.4 + i) * 0.3, 16) - 1.5; Q(11, x, y, rnd(i, 9) * 9 - 1, 0.045, col(['#e06030', '#f0a030', '#c03828', '#ffd070'][i % 4]), 1, 0, { rot: t * 2 + i }); }
      if (th === 'neige') for (let i = 0; i < 110 * n; i++) { const y = 3.6 - wrap(rnd(i, 3) * 3.6 + t * (0.35 + i % 4 * 0.12), 3.6), x = wrap(rnd(i, 4) * 17 + t * 0.2 + Math.sin(t * 0.9 + i) * 0.25, 17) - 2; Q(i % 5 ? 10 : 5, x, y, rnd(i, 5) * 10 - 1.4, i % 5 ? 0.026 : 0.07, [1, 1, 1], 0.95, i % 5 ? 0 : 1); }
      if (th === 'orage') { for (let i = 0; i < 100 * n; i++) { const y = 3.8 - wrap(rnd(i, 5) * 3.8 + t * (6 + i % 3), 3.8), x = wrap(rnd(i, 6) * 17 - y * 0.2, 17) - 2, z = rnd(i, 7) * 10 - 1.4; Q(3, x, y, z, 0.009, [0.8, 0.84, 1], 0.45, 0.4, { to: [x + 0.06, y + 0.32, z] }); if (i % 4 === 0) { const f = wrap(t * 2.2 + rnd(i, 8), 1); Q(2, rnd(i, Math.floor(t * 2.2 + rnd(i, 8))) * 13, 0.015, rnd(i + 9, Math.floor(t * 2.2 + rnd(i, 8))) * 7.4, 0.04 + f * 0.13, [0.8, 0.84, 1], (1 - f) * 0.5, 0.5, { flat: true, k: 0.25 }); } } const q = t % 11; if (q < 0.03 && !this.struck) { this.struck = true; const x = 1 + Math.random() * 11, z = -1.5 - Math.random() * 1.5; this.bolt([x + 1, 6, z], [x, 0.6, z], 0.22, 0.07, '#e0d8ff'); } else if (q > 1) this.struck = false; }
      if (th === 'volcan') for (let i = 0; i < 60 * n; i++) { const y = wrap(rnd(i, 9) * 3.4 + t * (0.25 + i % 5 * 0.1), 3.4), x = rnd(i, 10) * 15 - 1 + Math.sin(t * 1.2 + i) * 0.25; if (i % 3) Q(1, x, y, rnd(i, 11) * 9 - 1, 0.07, [1, 0.5, 0.15], 0.8 * (1 - y / 3.4)); else Q(10, x, 3.4 - y, rnd(i, 12) * 9 - 1, 0.022, [0.35, 0.3, 0.33], 0.8, 0); }
      if (th === 'canyon') for (let i = 0; i < 34 * n; i++) { const x = wrap(rnd(i, 1) * 17 + t * (0.5 + i % 5 * 0.2), 17) - 2, y = 0.15 + rnd(i, 2) * 0.9 + Math.sin(t + i) * 0.08, z = rnd(i, 3) * 9.4 - 1.2; Q(3, x, y, z, 0.012, [1, 0.93, 0.76], 0.4, 0.3, { to: [x + 0.16, y, z] }); }
      if (th === 'volcan') { const m = this.w.mark; if (Math.random() < 0.12 * n) this.puffs.push({ x: m[0] + (Math.random() - 0.5) * 0.4, y: 1.25, z: m[1], vx: 0.15, vz: 0, vy: 0.45, r: 0.25, t: 2.2, T: 2.2, c: [0.3, 0.24, 0.27] }); Q(1, m[0], 1.25, m[1], 0.9, [1, 0.45, 0.1], 0.7); }
    }

    // ---- Bars and words, drawn flat above the world
    overlay(sim, ui, dt) {
      const g = this.g, o = this.o, k = this.k; g.setTransform(o, 0, 0, o, 0, 0); g.clearRect(0, 0, this.sw, this.sh); if (this.show) return; const at = (x, y, h) => this.toScreen(x, y, h); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const e of sim.enemies) {
        const p = this.track.get(e.id); if (!p) continue; let [x, y] = at(p.x / U, p.z / U, p.h + 0.04); const w = (e.r > 25 ? 34 : 22) * k;
        if (e.hp < e.max && !e.def.boss) { this.bar(x, y - 4 * k, w, e.hp / e.max, null, k); y -= 7 * k; }
        if (e.sh > 0) { this.bar(x, y - 4 * k, w, e.sh / e.shMax, e.def.shell ? TD.ELEMENTS[e.def.shell.el].c : '#7cc8f0', k); y -= 7 * k; }
        if (e.markT > 0) { g.fillStyle = '#1c2540'; g.beginPath(); g.arc(x, y - 5 * k, 4.6 * k, 0, 7); g.fill(); g.fillStyle = TD.FAMILIES[e.mark].c; g.beginPath(); g.arc(x, y - 5 * k, 3.2 * k, 0, 7); g.fill(); y -= 11 * k; }
        if (e.gold) { g.fillStyle = '#ffd23c'; g.strokeStyle = '#7a4a0c'; g.lineWidth = 2 * k; g.beginPath(); [[-7, 0], [-7, -8], [-3, -4], [0, -10], [3, -4], [7, -8], [7, 0]].forEach(([a, b]) => g.lineTo(x + a * k, y + b * k)); g.closePath(); g.stroke(); g.fill(); y -= 11 * k; }
        if (this.symbols) { g.fillStyle = TD.ELEMENTS[e.el].d; g.beginPath(); g.arc(x, y - 9 * k, 9 * k, 0, 7); g.fill(); g.drawImage(TD.elementSprite(e.el), x - 7 * k, y - 16 * k, 14 * k, 14 * k); }
      }
      for (const t of sim.towers) { const up = sim.upgradeCost(t); if (up == null || up > sim.money || sim.over || t === ui.sel) continue; const [X, q] = at(t.x + 25, t.y - 6, 0.3), Y = q + Math.sin(this.t * 4 + t.id) * 1.6 * k, s = 6.5 * k, spec = t.lvl === 3; g.fillStyle = spec ? '#ffb01c' : '#3cc850'; g.strokeStyle = '#ffffff'; g.lineWidth = 2 * k; g.beginPath(); g.arc(X, Y, s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(X, Y - s * 0.62); g.lineTo(X + s * 0.62, Y + s * 0.05); g.lineTo(X + s * 0.24, Y + s * 0.05); g.lineTo(X + s * 0.24, Y + s * 0.6); g.lineTo(X - s * 0.24, Y + s * 0.6); g.lineTo(X - s * 0.24, Y + s * 0.05); g.lineTo(X - s * 0.62, Y + s * 0.05); g.fill(); }
      for (const l of this.texts) { l.t -= dt; l.h += dt * 0.55; const a = l.T0 = l.T0 || l.t, f = 1 - l.t / a, pop = f < 0.18 ? 0.5 + f / 0.18 * 0.75 : f < 0.3 ? 1.25 - (f - 0.18) / 0.12 * 0.25 : 1, [x, y] = at(l.x, l.y, l.h); g.globalAlpha = clamp(l.t / a * 3); g.font = `900 ${Math.round((l.big ? 17 : 13) * k * pop)}px ${TD.FACE}`; g.strokeStyle = '#241c3c'; g.lineWidth = 4 * k; g.strokeText(l.s, x, y); g.fillStyle = l.c; g.fillText(l.s, x, y); } g.globalAlpha = 1; this.texts = this.texts.filter(l => l.t > 0);
    }
    bar(x, y, w, f, c, k) { const g = this.g, h = 4 * k, n = Math.max(h, w * clamp(f)), pill = (a, b, p, q) => { g.beginPath(); g.roundRect(a, b, p, q, q / 2); g.fill(); }; x -= w / 2; g.fillStyle = '#1c2540'; pill(x - 1.5 * k, y - 1.5 * k, w + 3 * k, h + 3 * k); g.fillStyle = c || (f > 0.5 ? '#4cd64c' : f > 0.22 ? '#ffb01c' : '#ff4a38'); pill(x, y, n, h); g.fillStyle = 'rgba(255,255,255,.4)'; pill(x + 1, y + 0.6 * k, Math.max(1, n - 2), h * 0.35); }
  }
  TD.View3D = View3D;
})(globalThis);
