// PROTOTYPE - NOT FOR PRODUCTION
// The 3D view of a Sim: worlds, camera, day and night, effects. Reads the simulation, never changes it.
// Map point (x, y) stands at world (x/100, height, y/100); the camera looks from the bottom of the map.
(function (root) {
  const TD = root.TD, M4 = TD.M4, rgb = TD.rgb, PI = Math.PI, U = 0.01, SKY = 0.8, TS = 1.02, VIEW = [[0.96, 0.36, 0.08], [1, 0.95, 0.45], [0.2, 0.85, 0.35]];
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
    mer: { sun: [0.44, 0.58, 0.56], sky: [0.4, 0.58, 0.72], gnd: [0.26, 0.44, 0.5], fog: '#1f78b8', lamp: '#8cffe0', cloud: 0.4 },
    volcan: { sun: [0.62, 0.42, 0.34], sky: [0.5, 0.44, 0.54], gnd: [0.56, 0.28, 0.2], fog: '#6a3c40', lamp: '#ff9040', cloud: 0.5 },
  };
  TD.AIR = AIR; TD.HEART = { c: [1, 0.45, 0.85], q: [1, 0.5, 0.85], dust: [1, 0.85, 0.97], hex: '#f078b8', light: '#ffb8ec' }; // a theme may change them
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
  const SHOTC = {}; for (const [k, a] of Object.entries({ lance: ['#48a4ff', '#8cd0ff', '#e8f8ff'], geyser: ['#48a4ff', '#8cd0ff', '#e8f8ff'], cracheur: ['#ff6a24', '#ffa838', '#fff0a8'], mortier: ['#ff6a24', '#ffa838', '#fff0a8'], fronde: ['#c89058', '#ffd890', '#fff4d8'], catapulte: ['#a87848', '#ffd890', '#fff4d8'], arbalete: ['#ff7ac0', '#ffb0dc', '#fff0fa'], bobine: ['#b878ff', '#e0b8ff', '#ffffff'], lilou: ['#48c8f0', '#b0f4ff', '#ffffff'], rocco: ['#a87848', '#ffd890', '#fff4d8'], mira: ['#38b8e8', '#a8ecff', '#ffffff'], ulule: ['#38c89c', '#a8f4dc', '#ffffff'], pepin: ['#48c850', '#c0ff80', '#f4ffe0'] })) SHOTC[k] = a.map(rgb); // each tower's shot: dark, light, hot

  class View3D {
    /** glCanvas shows the world; canvas, above it, the bars and words, and takes the touches. */
    constructor(glCanvas, canvas, stage) {
      TD.lod = 1; this.E = new TD.Engine(glCanvas); this.cv = canvas; this.stage = stage; this.g = canvas.getContext('2d'); this.three = true;
      this.models = {}; this.worlds = {}; this.plans = {}; this.pics = {}; this.t = 0; this.shake = 0; this.level = 0; this.day = 0; this.drama = 0; this.track = new Map(); this.tow = new Map(); this.flown = 1;
      this.env = { lp: new Float32Array(24), lc: new Float32Array(18), time: 0 }; this.clearFx(); this.resize(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { this.dirty = true; }).observe(stage);
      const E = this.E; this.wip = { shard: E.model(TD.propGeo('shard')), boulder: E.model(TD.propGeo('boulder')), arrow: E.model(TD.propGeo('arrow')), flask: E.model(TD.flaskGeo()) };
    }
    clearFx() { this.parts = []; this.rings = []; this.beams = []; this.puffs = []; this.texts = []; this.flashes = []; this.dead = []; this.marks = []; this.red = 0; this.white = 0; }
    get lite() { return this.level > 1; } set lite(v) { this.setLevel(v ? 2 : 0); }
    /** 0 everything, 1 no lens blur and a small shadow map, 2 no shadows, bigger pixels, few sparks. */
    setLevel(n) { const lod = n > 1 ? 0.62 : 1; if (lod !== TD.lod) { TD.lod = lod; for (const k in this.models) this.E.drop(this.models[k]); this.models = {}; this.track.clear(); this.dead = []; } this.level = n; this.E.setShadow(n > 1 ? 0 : n ? 1024 : 1536); this.dirty = true; }
    slower() { if (this.level > 1) return false; this.setLevel(this.level + 1); return true; }

    // ---- Models and their portraits for the interface
    model(key, make) { return this.models[key] || (this.models[key] = this.E.model(make())); }
    tower(k, lvl, spec) { return this.model(TD.HEROES[k] ? 'h' + k + (TD.suit[k] || 0) : `t${k}${lvl}${spec}${TD.look}`, () => TD.towerGeo(k, lvl, spec)); }
    foe(k, st) { return this.model(`e${k}${st || ''}`, () => TD.enemyGeo(k, st)); }
    prop(k) { return this.model('p' + k, () => TD.propGeo(k)); }
    propPic(k) { const m = this.prop(k); return this.pic('p' + k, m, Math.max(m.top * 1.1, 0.5), -0.6); }
    /** A trimmed picture of a figure. */
    pic(key, m, size, yaw, o = {}) {
      if (this.pics[key]) return this.pics[key];
      const mid = size * 0.42, R = size * 0.75, D = 14, p = 0.62, eye = [0, mid + Math.sin(p) * D, Math.cos(p) * D], N = 208, near = 6, far = 24, cam = { vp: M4.mul(M4.persp(2 * Math.atan(R / D), 1, near, far), M4.look(eye, [0, mid, 0])), eye, near, far, right: [1, 0, 0], up: [0, 1, 0] };
      const env = { sun: [0.42, 0.72, 0.55], sunC: [0.6, 0.57, 0.48], sky: [0.49, 0.53, 0.62], gnd: [0.36, 0.34, 0.42], fog: [0, 0, 0], time: 1, shadow: new Float32Array(16), lp: new Float32Array(24), lc: new Float32Array(18), cloud: 0 };
      const cv = this.E.portrait(m, N, N, cam, env, Object.assign({ yaw, t: 1 }, o)), d = cv.getContext('2d').getImageData(0, 0, N, N).data; let a = N, b = 0, c = N, e = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3]) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); }
      const w = Math.max(1, b - a + 1), h = Math.max(1, e - c + 1), r = document.createElement('canvas'); r.width = w; r.height = h; r.getContext('2d').drawImage(cv, -a, -c); return this.pics[key] = r;
    }
    towerPic(k, lvl = 1, spec = null) { if (TD.HEROES[k]) return this.pic('h' + k + (TD.suit[k] || 0), this.tower(k, 1, null), 1.16, -0.95); return this.pic(`t${k}${lvl}${spec}${TD.look}`, this.tower(k, lvl, spec), 0.86, 0, { aim: -0.75 }); }
    foePic(k, st) { const d = TD.ENEMIES[k]; st = st || (d.shell ? 'coque' : d.phases ? 'feu' : undefined); const m = this.foe(k, st); return this.pic(`e${k}${st || ''}`, m, d.fly ? (d.boss ? 1.45 : 0.75) : Math.max(m.top * 1.02, 0.55), -0.8, { t: d.fly || d.el === 'vent' ? 0.35 : 1 }); }
    /** A small picture of a whole map. */
    paintGround(sim) {
      const E = this.E, W = this.world(sim), keep = [E.batch, E.np, E.land, E.statics]; E.batch = new Map(); E.np = 0; E.land = W.land; E.statics = W.statics;
      const was = this.w; this.w = W; this.fit = null; const cam = this.lens(16 / 9, 0.95, 0, 1.0, null, 0, { l: 0, t: 0, r: 0, b: 0 }); this.w = was; this.fit = null; const env = this.light(W, 0.1, cam); for (const [x, z] of W.ends) E.add(this.wip.shard, { x, y: 0.22 + W.low, z, s: 0.9 });
      const cv = E.snap(384, 216, cam, env); [E.batch, E.np, E.land, E.statics] = keep; return cv;
    }
    /** Frees a world that will not be shown again. */
    forget(id) { const W = this.worlds[id]; if (!W) return; for (const m of W.statics) if (m.vao) this.E.drop(m); delete this.worlds[id]; if (this.w === W) this.w = null; }
    world(sim) { while (this.prep(sim, 1e9)); return this.worlds[sim.mapId]; }
    /** Works on a map's world for a few milliseconds. True while there is more to do. */
    prep(sim, ms = 6) {
      const id = sim.mapId; if (this.worlds[id]) return false; const g = this.plans[id] || (this.plans[id] = TD.islandSteps(this.E, sim)), end = performance.now() + ms; let r; do r = g.next(); while (!r.done && performance.now() < end);
      if (r.done) { this.worlds[id] = r.value; delete this.plans[id]; } return !r.done;
    }
    setMap(sim) { this.w = this.world(sim); this.E.land = this.w.land; this.E.statics = this.w.statics; this.clearFx(); this.track.clear(); this.tow.clear(); this.bossId = this.bossT = this.drama = this.slow = 0; this.day = this.dayOf(sim); }
    dayOf(sim) { const n = sim.day ? TD.DAY_WAVES : sim.quick ? sim.total : TD.WAVES.length, f = Math.max(0, sim.wave - 1) / (n - 1); return f <= 1 ? f : Math.abs(((f - 1) * 1.5 + 1) % 2 - 1) < 0 ? 0 : 1 - Math.abs(((f - 1) * 1.5) % 2 - 1 + 1 > 1 ? ((f - 1) * 1.5) % 2 - 1 : ((f - 1) * 1.5) % 2); }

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
    label(s, x, y, h, c, big) { s = TD.tr(s); const word = !/\d/.test(s); if (this.texts.length < (big ? 14 : word ? 6 : 10) && !this.texts.some(q => q.s === s && (word || Math.hypot(q.x - x, q.y - y) < 60))) // a word shows once at a time, so a melee stays readable
      this.texts.push({ s, x, y, h, c, big, t: big ? 1.1 : 0.75 }); }
    react(ev) {
      const X = ev.x, Y = ev.y, x = X * U, z = Y * U, el = TD.ELEMENTS[ev.el], hz = z + 0.17; // hits come from the enemy's middle
      switch (ev.k) {
        case 'hit': { const p = this.track.get(ev.id), dx = ev.x - ev.fx, dz = ev.y - ev.fy, l = Math.hypot(dx, dz) || 1, HEAVY = { mortier: 1, catapulte: 1.2, geyser: 0.8, cracheur: 0.18, lance: 0.22, fronde: 0.4, arbalete: 0.35, bobine: 0.3, rocco: 0.9, lilou: 0.3, mira: 0.35, ulule: 0.5, pepin: 0.7 }[ev.by] || 0; if (p && HEAVY) { const k = HEAVY * (p.boss ? 0.15 : p.big ? 0.5 : 1); p.sx = clamp((p.sx || 0) + dx / l * k * 1.5, -1.6, 1.6); p.sz = clamp((p.sz || 0) + dz / l * k * 1.5, -1.6, 1.6); if (HEAVY > 0.7) p.vy = Math.max(p.vy || 0, 2.2 * k); p.kx = dx / l; p.kz = dz / l; }
          const C = SHOTC[ev.by]; if (C && this.t - (p && p.pow || -1) > 0.07) { if (p) p.pow = this.t; const q = 0.13 + Math.min(0.16, HEAVY * 0.13); this.flashes.push({ x, y: 0.34, z: hz, r: q * 1.9, c: C[1].map(v => v * (p && p.boss ? 0.25 : 0.6)), t: 0.09, T: 0.09 }); this.parts.push({ x: x - dx / l * 0.12, y: 0.36, z: hz, vx: 0, vy: 0, vz: 0, t: 0.1, T: 0.1, c: C[2], s: q * 1.5, k: 5, g: 0, add: 1 }); if (this.parts.length < this.room) for (let i = 0; i < (ev.strong ? 4 : 2); i++) this.parts.push({ x, y: 0.34, z: hz, vx: dx / l * 1.4 + (Math.random() - 0.5) * 2.2, vz: dz / l * 1.4 + (Math.random() - 0.5) * 2.2, vy: 1 + Math.random() * 1.6, t: 0.32, T: 0.32, c: C[i % 2 ? 1 : 0], s: 0.045, k: ev.by === 'lance' || ev.by === 'geyser' ? 0 : 11, g: 7, add: 0 }); } }
          if (ev.armor && Math.random() < 0.4) { this.burst(x, 0.4, hz, ['#ffffff', '#c8d4e8'], 2, 1.4, 0.2, 1, 5, 0.06, 2); if (Math.random() < 0.06) this.label(ev.boss ? 'Résiste' : 'Blindé', X, Y, 0.8, '#c8d4e8'); } else if (ev.strong) { this.burst(x, 0.35, hz, ['#ffffff', '#fff080'], 2, 1.1, 0.22, 1.2, 5, 0.07, 0); if (this.teach && Math.random() < 0.12) this.label('Fort !', X, Y, 0.7, '#fff080'); } else if (Math.random() < 0.35) this.burst(x, 0.3, hz, ['#a0a8b8', '#c8ccd8'], 1, 0.7, 0.25, 0.8); break;
        case 'kill': { const r = ev.r * U; this.burst(x, r, z, [el.c, el.l, '#ffffff'], 8 + ev.r / 4, 1.6, 0.55, 2.4, 11, 0.032 + r * 0.05); this.smoke(x, r * 0.8, z, ev.r > 25 ? 8 : 5, r * 1.1); this.glow(x, r, z, r * 3.4, el.c, 0.22); this.ring(x, z, r * (ev.r > 25 ? 3.6 : 2.7), el.l, 0.2, 0.3); this.parts.push({ x, y: r + 0.1, z: z + 0.1, vx: 0, vy: 0, vz: 0, t: 0.14, T: 0.14, c: [1, 1, 0.9], s: r * 2.2, k: 5, g: 0, add: 1 }); for (let i = 0; i < 2 + ev.r / 14; i++) this.parts.push({ x, y: r, z, vx: (Math.random() - 0.5) * 1.6, vz: (Math.random() - 0.5) * 1.6, vy: 2.6 + Math.random(), t: 0.7, T: 0.7, c: [1, 0.84, 0.24], s: 0.05, k: 0, g: 8, add: 0 }); if (ev.r > 25) { this.shake = Math.max(this.shake, 0.14); this.hold = 0.045; } this.label('+' + ev.gain, X, Y, r * 2, '#ffe95c');
          if (ev.r > 40) { this.shake = 0.6; this.white = 0.28; this.slow = 0.9; this.ring(x, z, 3.5, '#ffffff', 0.12, 0.8); this.ring(x, z, 2.2, el.c, 0.2, 0.6); this.burst(x, 0.7, z, [el.c, el.l, '#ffffff', '#ffe95c'], 90, 4, 1.4, 5.5, 11, 0.05); this.column(x, z, el.l, 0.7, 6, 1.1); this.smoke(x, 0.4, z, 16, 1, '#ffffff', 1.8, 1.1); }
          if (ev.gold) { this.burst(x, 0.3, z, ['#ffe95c', '#ffcc3c', '#fffcd8'], 30, 2, 1, 4.4, 0, 0.045); this.column(x, z, '#ffe95c'); this.label('Doré !', X, Y, 0.9, '#ffe95c', true); } break; }
        case 'blast': { const r = ev.r * U, q = TD.RAMPS[{ lance: 'bleu', geyser: 'bleu', cracheur: 'feu', mortier: 'feu', fronde: 'pierre', catapulte: 'pierre', bobine: 'viol', pepin: 'vent', lilou: 'bleu' }[ev.tower] || 'pierre']; this.ring(x, z, r * 1.06, q[3], 0.24, 0.34); this.ring(x, z, r * 0.7, q[4], 0.12, 0.22); this.flashes.push({ x, y: 0.2, z, r: r * 1.3, c: col(q[4]).map(v => v * 0.55), t: 0.1, T: 0.1 }); this.shake = Math.max(this.shake, { mortier: 0.13, catapulte: 0.15, geyser: 0.07, rocco: 0.09 }[ev.tower] || 0);
          if (ev.tower === 'lilou') for (let i = 0; i < 9; i++) { const a = i * 2.4; this.parts.push({ x: x + Math.cos(a) * r * 0.3, y: 0.25, z: z + Math.sin(a) * r * 0.3, vx: Math.cos(a) * 0.8, vy: 0.5 + (i % 3) * 0.35, vz: Math.sin(a) * 0.8, t: 0.5, T: 0.5, c: i % 2 ? [0.8, 1, 1] : [0.55, 0.9, 1], s: 0.07 + (i % 3) * 0.02, k: 2, g: -1, add: 0 }); } else
          if (ev.tower === 'geyser') { this.burst(x, 0.1, z, [q[2], q[3], q[4]], 18, 1.7, 0.6, 3.4, 0, 0.05); this.column(x, z, '#88bcff', 0.22, 1.1, 0.3); } else if (ev.tower === 'mortier' || ev.tower === 'cracheur') { this.glow(x, 0.25, z, r * 1.7, '#ff8a2c', 0.32); this.burst(x, 0.15, z, ['#ffe070', '#ffa03c', '#cc3c1c'], 14, 2, 0.55, 3, 11, 0.05); if (ev.tower === 'mortier') this.smoke(x, 0.2, z, 6, r * 0.7, '#6a5458', 0.7, 0.8); this.scorch(x, z, r * 0.6); }
          else if (ev.tower === 'pepin') { this.glow(x, 0.25, z, r * 1.7, '#80ff50', 0.28); this.burst(x, 0.15, z, ['#48c850', '#c0ff80', '#ffffff'], 16, 1.7, 0.6, 3, 0, 0.05); this.smoke(x, 0.2, z, 4, r * 0.6, '#c8f4b0', 0.6, 0.6); } else if (ev.tower === 'catapulte' || ev.tower === 'rocco') { this.burst(x, 0.1, z, ['#70788c', '#c0ccd8', '#dca868'], 16, 1.8, 0.6, 3.6, 11, 0.055); this.smoke(x, 0.1, z, 7, r * 0.7, '#dcc8a0', 0.9); this.scorch(x, z, r * 0.45); } else { this.glow(x, 0.3, z, r * 1.6, '#b89cf8', 0.2); this.burst(x, 0.3, z, ['#ffe95c', '#ffffff', '#b89cf8'], 10, 1.8, 0.35, 1.6, 5, 0.09, 1); } break; }
        case 'fire': { const t = ev.tower, h = TD.muzzle(t, ev.lvl) * TS, ux = Math.cos(ev.ang), uz = Math.sin(ev.ang), C = SHOTC[t], d = t === 'geyser' || t === 'bobine' ? 0 : 0.3, gx = x + ux * d, gz = z + uz * d, gy = h + (t === 'mortier' ? 0.24 : 0.02);
          if (C && t !== 'catapulte' && t !== 'rocco' && t !== 'pepin') { const big = ev.lvl * 0.03; this.flashes.push({ x: gx, y: gy, z: gz, r: (t === 'mortier' ? 0.75 : 0.36) + big, c: C[1], t: 0.08, T: 0.08 }); this.parts.push({ x: gx, y: gy, z: gz, vx: ux * 1.2, vy: 0, vz: uz * 1.2, t: 0.09, T: 0.09, c: C[2], s: (t === 'mortier' ? 0.34 : 0.17) + big, k: 5, g: 0, add: 1 }); if (t === 'mortier') this.shake = Math.max(this.shake, 0.045); if (d && t !== 'mortier') for (let i = 0; i < 2; i++) this.parts.push({ x: gx, y: gy, z: gz, vx: ux * 2.4 + (Math.random() - 0.5) * 1.4, vy: 0.4 + Math.random(), vz: uz * 2.4 + (Math.random() - 0.5) * 1.4, t: 0.2, T: 0.2, c: C[i], s: 0.035, k: t === 'lance' ? 0 : 11, g: 5, add: 0 }); }
          if (t === 'mortier') { this.smoke(x + 0.1, h, z, 4, 0.22, '#d8d8d8', 0.3); this.glow(x, h, z, 0.6, '#ffa03c', 0.12); } else if (t === 'geyser') this.burst(x, h, z, ['#dcf0ff', '#88bcff'], 6, 0.8, 0.4, 1.8, 0, 0.035); else if (t === 'catapulte') this.smoke(x, 0.15, z, 2, 0.15, '#dcc8a0', 0.4); else if (t === 'cracheur' && Math.random() < 0.4) this.glow(x, h, z, 0.4, '#ffa03c', 0.1); break; }
        case 'leak': this.shake = 0.45; this.red = 0.5; this.burst(x, 0.7, z, [TD.HEART.hex, '#ffffff', '#f04848'], 26, 2.2, 0.8, 3, 11, 0.045); this.ring(x, z, 1.5, '#ff5060'); this.label('-' + ev.n, X, Y, 1.5, '#ff6060', true); break;
        case 'build': if (ev.hero) { this.column(x, z, '#ffe070', 0.42, 3); this.ring(x, z, 1.3, '#ffe070', 0.1, 0.5); this.burst(x, 0.3, z, ['#ffe95c', '#ffffff', '#ffb01c'], 26, 1.5, 0.8, 3.6, 5, 0.09, 3); this.label(TD.HEROES[ev.tower].nom + ' !', X, Y, 1.25, '#ffe070', true); } this.smoke(x, 0.06, z, 9, 0.42, '#f8ecc0', 1); this.burst(x, 0.1, z, ['#f8ecc0', '#dcc488'], 12, 1.4, 0.4, 1.4); break;
        case 'upgrade': this.column(x, z, '#fff080', ev.spec == null ? 0.26 : 0.42, ev.spec == null ? 1.7 : 3); this.ring(x, z, 0.8, '#fff080'); this.burst(x, 0.3, z, ['#ffe95c', '#ffffff', '#88bcff'], 22, 1.2, 0.8, 3.4, 5, 0.09, 3); this.label(ev.top ? 'Maîtrise !' : ev.spec == null ? 'Niveau +' : 'Évolution !', X, Y, 1.05, '#ffffff', true); if (ev.spec != null) { this.white = Math.max(this.white, 0.18); this.ring(x, z, 1.5, '#ffffff', 0.1, 0.55); } break;
        case 'heroUp': this.column(x, z, '#ffe070', 0.36, 2.6); this.ring(x, z, 1.1, '#ffe070', 0.1, 0.5); this.burst(x, 0.4, z, ['#ffe95c', '#ffffff', '#ffb01c'], 24, 1.3, 0.8, 3.6, 5, 0.09, 3); this.label('Niveau ' + ev.lvl, X, Y, 1.25, '#ffe070', true); break;
        case 'coins': this.burst(x, 0.5, z, ['#ffd23c', '#fff0a0', '#e89c1c'], 16, 1, 0.8, 3.4, 0, 0.05); this.label('+' + ev.n, X, Y, 1.2, '#ffe95c', true); break;
        case 'hero': { const hex = { lilou: '#a8f8ff', rocco: '#ffd890', mira: '#a8ecff', ulule: '#a8f4dc', pepin: '#ffe95c' }[ev.hero]; this.shake = Math.max(this.shake, ev.hero === 'rocco' ? 0.5 : 0.18); this.white = Math.max(this.white, 0.16); this.column(x, z, hex, 0.5, 4, 0.7); this.label(TD.HEROES[ev.hero].power.nom + ' !', X, Y, 1.75, hex, true);
          if (ev.hero === 'rocco') { this.hold = 0.07; for (const [q, w, T] of [[1, 0.3, 0.55], [0.72, 0.2, 0.42], [0.4, 0.14, 0.3]]) this.ring(x, z, ev.r * U * q, q === 1 ? '#fff0c8' : '#dca868', w, T); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, q = 0.6 + (i % 3) * 0.7; this.smoke(x + Math.cos(a) * q, 0.08, z + Math.sin(a) * q, 1, 0.3, '#dcc8a0', 0.9, 0.9); this.burst(x + Math.cos(a) * q, 0.1, z + Math.sin(a) * q, ['#70788c', '#c0ccd8', '#dca868'], 2, 1.2, 0.7, 4.2, 11, 0.06); } this.scorch(x, z, 0.8); }
          else if (ev.hero === 'ulule') { const [w, h] = this.size; this.tintFlash = [0.6, 0.98, 0.84]; this.white = 0.3; for (let i = 0; i < 26; i++) { const a = Math.random() * w, b = Math.random() * h, l = 0.8 + Math.random() * 1.2; this.beams.push({ a: [a, 0.4 + Math.random() * 0.7, b], b: [a - l, 0.4 + Math.random() * 0.7, b + 0.1], w: 0.035, c: [0.8, 1, 0.94], t: 0.35 + Math.random() * 0.35, T: 0.7, col: true }); this.smoke(a, 0.2, b, 1, 0.25, '#e0fff4', 0.4, 0.8); } this.ring(x, z, 6, '#a8f4dc', 0.1, 0.8); }
          else if (ev.hero === 'lilou') { this.tintFlash = [0.6, 0.95, 1]; this.white = 0.25; const [w, h] = this.size; for (let i = 0; i < 46; i++) this.parts.push({ x: Math.random() * w, y: Math.random() * 0.6, z: Math.random() * h, vx: (Math.random() - 0.5) * 0.4, vy: 1.2 + Math.random() * 1.4, vz: 0, t: 1.5, T: 1.5, c: [0.8, 1, 1], s: 0.06 + Math.random() * 0.09, k: 2, g: -0.5, add: 0 }); this.ring(x, z, 3, '#a8f8ff', 0.1, 0.6); }
          else if (ev.hero === 'pepin') { this.tintFlash = [1, 0.9, 0.4]; this.white = 0.3; const [w, h] = this.size; for (let i = 0; i < 40; i++) this.parts.push({ x: Math.random() * w, y: 3 + Math.random() * 2.5, z: Math.random() * h, vx: 0, vy: -1, vz: 0, t: 1.3, T: 1.3, c: i % 3 ? [1, 0.84, 0.24] : [1, 0.96, 0.7], s: 0.07, k: 0, g: 5, add: 0 }); }
          else this.burst(x, 0.8, z, ['#ffffff', '#a8ecff', '#58d0ff'], 30, 1.6, 0.7, 3.4, 5, 0.09, 1); break; }
        case 'rebirth': this.shake = 0.5; this.white = 0.2; this.glow(x, 0.5, z, 2, '#c06a20', 0.5); this.column(x, z, '#ffb03c', 0.6, 5, 1); this.burst(x, 0.3, z, ['#ffe070', '#f0702a', '#ffffff', '#cc3c1c'], 70, 2.6, 1.1, 4.6, 11, 0.05); this.ring(x, z, 2.2, '#ffa03c'); this.label('Renaissance !', X, Y, 1.4, '#ffe070', true); break;
        case 'phase': this.shake = 0.4; this.glow(x, 0.6, z, 3, el.c, 0.6); this.column(x, z, el.l, 0.55, 5, 0.9); this.burst(x, 0.5, z, [el.c, el.l, '#ffffff'], 55, 2.6, 0.9, 3.6, 11, 0.05); this.ring(x, z, 2.4, el.c); this.label(el.nom + ' !', X, Y, 1.6, el.l, true); break;
        case 'boom': this.shake = 0.6; this.white = 0.4; this.glow(x, 0.4, z, 3.6, '#ffa03c', 0.6); this.ring(x, z, 1.7, '#ffe070', 0.14, 0.6); this.burst(x, 0.2, z, ['#ffe070', '#f0702a', '#ffffff', '#7d4a48'], 70, 3.2, 1, 5, 11, 0.06); this.smoke(x, 0.3, z, 14, 1, '#7a5c5c', 1.6, 1.1); this.scorch(x, z, 0.85); break;
        case 'spell': if (ev.spell !== 'meteore') { this.tintFlash = ev.spell === 'sablier' ? [0.49, 0.78, 0.94] : [1, 0.88, 0.38]; this.white = 0.42; this.ring(this.size[0] / 2, this.size[1] / 2, 8, ev.spell === 'sablier' ? '#7cc8f0' : '#ffe95c', 0.06, 0.8); } break;
        case 'react': { const R = TD.REACTIONS[ev.id]; this.ring(x, hz, ev.r * U, R.c); this.glow(x, 0.35, hz, 1, R.c, 0.3); this.burst(x, 0.35, hz, [R.c, '#ffffff'], 10, 1.5, 0.45, 2, 5, 0.08, 2); if (this.t - (this.said || -1) > 0.35) { this.said = this.t; this.label(R.nom, X, Y, 0.75, R.light = R.light || '#' + rgb(R.c).map(v => Math.round((v + (1 - v) * 0.45) * 255).toString(16).padStart(2, '0')).join(''), true); } if (ev.id === 'braise+eau') this.smoke(x, 0.2, hz, 9, 0.6); break; }
        case 'dig': { const p = this.track.get(ev.id), y = this.w.low; if (p && ev.out) p.vy = 3.2; this.burst(x, y + 0.08, z, ['#7a4a34', '#d8a070', '#ffa03c'], ev.out ? 16 : 10, 1.5, 0.6, ev.out ? 3.4 : 2.2, 11, 0.055); this.smoke(x, y + 0.05, z, ev.out ? 6 : 4, 0.3, '#d8b088', 0.6, 0.5); break; }
        case 'cover': this.glow(x, 0.3, z, 0.4, '#c8f4ff', 0.14); this.beams.push({ a: [x, 0.3, z], b: [ev.x2 * U, 0.42, ev.y2 * U], w: 0.03, c: col('#b8ecfc'), t: 0.12, T: 0.12 }); if (this.teach || Math.random() < 0.1) this.label('Protégé', X, Y, 0.6, '#b8ecfc'); break;
        case 'steal': this.shake = 0.2; this.burst(x, 0.5, z, ['#ffd23c', '#fff0a0', '#e89c1c'], 22, 1.6, 0.9, 3.6, 0, 0.055); this.smoke(x, 0.2, z, 8, 0.4, '#c8f4dc', 1, 0.6); this.label('-' + ev.n + ' pièces', X, Y, 1.2, '#ffb01c', true); break;
        case 'down': this.burst(x, 0.3, z, ['#ffe95c', '#b89cf8', '#ffffff'], 12, 1.4, 0.5, 2.4, 11, 0.05); break;
        case 'up': this.ring(x, z, 0.7, '#ffe95c', 0.14, 0.4); this.glow(x, 0.3, z, 0.9, '#ffe95c', 0.3); this.label('Debout !', X, Y, 0.7, '#ffe95c'); break;
        case 'gift': { const q = sim.roads[0].at(sim.roads[0].len), cx = q.x * U, cz = q.y * U, H = TD.HEART.light, C = [H, '#ffffff', '#c48cff', '#ffe95c']; this.white = Math.max(this.white, 0.22); this.column(cx, cz, H, 0.6, 4, 0.9); this.ring(cx, cz, 2.2, H, 0.14, 0.7); this.burst(cx, 0.6, cz, C, 40, 2, 1.1, 4.4, 5, 0.1, 3);
          for (const o of sim.towers) { this.ring(o.x * U, o.y * U, 0.7, H, 0.12, 0.6); this.burst(o.x * U, 0.4, o.y * U, C, 5, 0.6, 0.9, 2.6, 5, 0.08, 1.5); } break; }
        case 'fierce': if (ev.won) { this.tintFlash = [1, 0.86, 0.4]; this.white = 0.25; const [w, h] = this.size; for (let i = 0; i < 36; i++) this.parts.push({ x: Math.random() * w, y: 3 + Math.random() * 2.5, z: Math.random() * h, vx: 0, vy: -1, vz: 0, t: 1.3, T: 1.3, c: i % 3 ? [1, 0.84, 0.24] : [1, 0.96, 0.7], s: 0.07, k: 0, g: 5, add: 0 }); } break;
        case 'bub': this.burst(x, 0.3, z, ['#ffffff', '#a8f8ff'], 8, 1, 0.4, 1.4, 0, 0.05, 1); break;
        case 'pop': this.ring(x, z, ev.r * U, '#a8f8ff', 0.16, 0.35); this.flashes.push({ x, y: 0.5, z, r: 0.8, c: [0.5, 0.85, 1], t: 0.08, T: 0.08 }); this.burst(x, 0.5, z, ['#ffffff', '#a8f8ff', '#58d0ff'], 20, 1.9, 0.5, 2.6, 6, 0.06); this.shake = Math.max(this.shake, 0.08); break;
        case 'pair': this.ring(x, z, 1, '#ffe95c', 0.14, 0.45); this.label('Doublé !', X, Y, 0.9, '#ffe95c', true); break;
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
        case 'evt': this.reactEvent(ev, x, z, X, Y); break;
      }
    }
    /** What the world has just done of its own. */
    reactEvent(ev, x, z, X, Y) {
      const gold = ['#ffe95c', '#ffffff', '#ffb01c'], ice = ['#b8ecfc', '#ffffff', '#58b4f0'];
      switch (ev.what) {
        case 'attrape': this.burst(x, 0.75, z, gold, 26, 1.4, 0.8, 2.4, 5, 0.09, 2.5); this.glow(x, 0.75, z, 1.3, '#ffe070', 0.35); this.label('+' + ev.n, X, Y, 1.1, '#ffe95c', true); break;
        case 'cueille': this.burst(x, 0.3, z, ['#ffa838', '#ffe070', '#8cc04c'], 22, 1.2, 0.8, 3, 0, 0.055); this.smoke(x, 0.1, z, 5, 0.3); this.label('+' + ev.n, X, Y, 0.9, '#ffe95c', true); break;
        case 'pourri': this.smoke(x, 0.15, z, 6, 0.35, '#8c7a50', 0.4, 0.9); this.label('Pourri', X, Y, 0.7, '#c8b080'); break;
        case 'mur': this.burst(x, 0.4, z, gold, 12, 0.8, 0.8, 2, 5, 0.08, 2); break;
        case 'pret': this.smoke(x, 0.1, z, 8, 0.5, '#e8b890', 0.7, 0.7); this.shake = Math.max(this.shake, 0.15); break;
        case 'aspire': this.shake = 0.2; this.ring(x, z, 2.2, '#8cf0ff', 0.12, 0.5); this.burst(x, 0.2, z, ['#ffffff', '#8cf0ff', '#48b0f4'], 26, 2, 0.8, 2.4, 2, 0.06); this.label('Aspirés !', X, Y, 1.2, '#b8f8ff', true); break;
        case 'roule': this.shake = 0.35; this.smoke(x, 0.1, z, 10, 0.55, '#e8b890', 1, 0.8); this.label('Attention dessous !', X, Y, 1.2, '#ffd890', true); break;
        case 'choc': this.shake = Math.max(this.shake, 0.18); this.burst(x, 0.3, z, ['#a85c38', '#ffc898', '#ffffff'], 12, 1.8, 0.6, 3.4, 11, 0.06); this.glow(x, 0.3, z, 0.8, '#ffd890', 0.16); break;
        case 'casse': this.shake = 0.4; this.burst(x, 0.3, z, ['#8c4428', '#f0a878', '#ffc898'], 30, 2.2, 1, 4.4, 11, 0.09); this.smoke(x, 0.15, z, 12, 0.6, '#e8b890', 1.1, 0.9); break;
        case 'gel': this.burst(x, 0.6, z, ice, 24, 1.5, 0.7, 2.6, 5, 0.08, 4); this.ring(x, z, 0.9, '#b8ecfc', 0.12, 0.45); this.white = Math.max(this.white, 0.1); break;
        case 'fele': this.shake = Math.max(this.shake, 0.1); this.burst(x, 0.5, z, ice, 16, 1.9, 0.6, 3, 11, 0.06); this.glow(x, 0.4, z + 0.2, 0.9, '#d8f4ff', 0.15); break;
        case 'libre': this.shake = Math.max(this.shake, 0.18); this.burst(x, 0.5, z, ice, 34, 2.4, 0.8, 3.8, 11, 0.07); this.ring(x, z, 1.1, '#ffffff', 0.14, 0.4); this.label('Libre !', X, Y, 1.1, '#b8ecfc', true); break;
        case 'vise': this.ring(x, z, 0.8, '#ffe95c', 0.1, 0.3); break;
        case 'charge': this.shake = 0.3; this.white = 0.28; for (let i = 0; i < 3; i++) this.bolt([x + (i - 1) * 0.5, 6, z - 0.6], [x, 0.5, z], 0.34, 0.07, i % 2 ? '#ffffff' : '#ffe95c'); this.glow(x, 0.6, z, 2, '#ffe95c', 0.4); this.ring(x, z, 1.3, '#ffe95c', 0.14, 0.5); this.burst(x, 0.5, z, ['#ffe95c', '#ffffff', '#b89cf8'], 26, 2, 0.7, 3, 5, 0.09); this.label('Surchargée !', X, Y, 1.2, '#ffe95c', true); break;
        case 'plein': this.shake = 0.25; this.burst(x, 0.3, z, ['#ffd050', '#ff6a1c'], 20, 1, 0.9, 4, 1, 0.12, 4); break;
        case 'eruption': this.shake = 0.55; this.white = 0.12; this.tintFlash = [1, 0.7, 0.35]; this.column(x, z, '#ff8a2c', 0.55, 6, 0.9); this.burst(x, 0.3, z, ['#ffd050', '#ff6a1c', '#fff0a8'], 44, 1.6, 1.1, 6.5, 1, 0.14, 6); this.smoke(x, 0.4, z, 12, 0.6, '#6a5058', 0.9, 1.3); this.label('Pluie de feu !', X, Y, 1.4, '#ffd050', true); break;
        case 'crache': { const a = ev.x2 * U, b = ev.y2 * U; this.shake = 0.3; this.beams.push({ a: [x, 0.4, z], b: [a, 0.7, b], w: 0.09, c: col('#ff7a2c'), t: 0.4, T: 0.4 }); this.burst(a, 0.5, b, ['#ff6a1c', '#ffd050', '#5a4a54'], 18, 1.6, 0.7, 2.6, 11, 0.06); this.smoke(a, 0.4, b, 6, 0.4, '#5a4a54', 0.5, 1); break; }
      }
    }
    /** The world's event as it stands. */
    drawEvent(sim, dt, Q) {
      const k = sim.evK, v = sim.ev, t = this.t, at = sim.evAt.map(q => [q[0] * U, q[1] * U]), flat = { flat: true }, E = this.E; if (!k) return;
      if (k === 'papillon' && v.fly && v.fly.x != null) { const f = v.fly, x = f.x * U, z = f.y * U, y = 0.75 + Math.sin(t * 5) * 0.07, a = Math.cos(f.t * 1.4 + f.ph) * 0.6; E.add(this.prop('papillon'), { x, y, z, yaw: f.dir > 0 ? -a : PI + a, t, s: 1.5, pitch: 0.12 }); Q(1, x, y, z, 0.75, [1, 0.82, 0.25], 0.55); Q(10, x, 0.02, z, 0.14, [0.05, 0.08, 0.1], 0.35, 0, flat); if (Math.random() < 0.5) this.burst(x, y, z, ['#ffe95c', '#ffffff'], 1, 0.3, 0.8, 0.1, 5, 0.07, 0.8); }
      if (k === 'tourbillon') { const [x, z] = at[0], y = this.w.low + 0.03, on = v.left > 0, r = on ? 0.62 : v.wait ? 0.3 : 0.52 + Math.sin(t * 4) * 0.02, C = [0.7, 1, 1]; Q(10, x, y, z, r, [0.04, 0.3, 0.6], v.wait && !on ? 0.45 : 0.9, 0, { flat: true }); Q(10, x, y + 0.004, z, r * 0.42, [0.01, 0.1, 0.32], 0.9, 0, { flat: true }); for (let i = 0; i < 3; i++) Q(6, x, y + 0.01 + i * 0.006, z, r * (1 - i * 0.27), C, on ? 1 : v.wait ? 0.35 : 0.8, 0.4, { flat: true, k: 3 - i * 0.5, rot: 0.16 });
        if (on) { const R = sim.evD.r * U; for (let i = 0; i < 4; i++) { const f = 1 - ((t * 0.9 + i / 4) % 1); Q(2, x, y, z, 0.3 + R * f, C, (1 - f) * 0.7, 0.6, { flat: true, k: 0.07 }); } for (let i = 0; i < 14; i++) { const f = 1 - ((t * 0.8 + i * 0.37) % 1), a = i * 2.4 + (1 - f) * 5; Q(5, x + Math.cos(a) * R * f, y + 0.12 + (1 - f) * 0.3, z + Math.sin(a) * R * f, 0.07, [0.9, 1, 1], 0.9); } } }
      if (k === 'rocher') { const [x, z] = at[0]; E.add(this.prop('nid'), { x, z }); if (!v.wait) E.add(this.prop('roc'), { x, y: 0.36, z, pitch: sim.active ? Math.sin(t * 7) * 0.05 : 0, flash: sim.active ? 0.1 + 0.08 * Math.sin(t * 5) : 0 });
        if (v.d != null) { const r = sim.roads[0], q = r.at(v.d - 6), x1 = v.x * U, z1 = v.y * U; E.add(this.prop('roc'), { x: x1, y: 0.33 + this.w.low + Math.abs(Math.sin(v.d * 0.045)) * 0.05, z: z1, yaw: -Math.atan2(q.y - v.y, q.x - v.x), pitch: v.d * U / 0.33, s: 1.1 }); this.smoke(x1, 0.05, z1, 1, 0.4, '#e8b890', 0.4, 0.6); if (Math.random() < 0.6) this.burst(x1, 0.08, z1, ['#a85c38', '#ffc898'], 1, 0.9, 0.5, 2.2, 11, 0.045); this.shake = Math.max(this.shake, 0.09); } }
      if (k === 'potiron') v.age.forEach((a, i) => { const [x, z] = at[i], p = this.grown || (this.grown = {}), want = [0, 0.55, 0.85, 1.22][a]; p[i] = mix(p[i] ?? want, want, Math.min(1, dt * 5)); if (!a) E.add(this.prop('pousse'), { x, z, s: 1.2 }); if (p[i] > 0.1 && a) { const w = a === 3 ? Math.sin(t * 5 + i) * 0.03 : 0; E.add(this.prop('potiron'), { x, z, yaw: i * 2, sx: p[i] * (1 - w), sy: p[i] * (1 + w), sz: p[i] * (1 - w), flash: a === 3 ? 0.07 + 0.07 * Math.sin(t * 4) : 0 }); if (a === 3) { Q(1, x, 0.3, z, 0.7, [1, 0.7, 0.2], 0.4); if (Math.random() < 0.08) this.burst(x, 0.4, z, ['#ffe95c', '#ffffff'], 1, 0.5, 0.8, 1, 5, 0.07, 0.5); } } });
      if (k === 'blizzard') for (const o of sim.towers) if (o.ice > 0 && o.stun > 0) { const x = o.x * U, z = o.y * U; E.add(this.prop('glacon'), { x, z, yaw: o.id, s: 0.85 + o.ice * 0.1, flash: o.stun < 1.5 ? 0.2 + 0.2 * Math.sin(t * 14) : 0 }); Q(1, x, 0.4, z, 0.95, [0.5, 0.82, 1], 0.4); if (Math.random() < 0.25) this.burst(x, 0.7, z, ['#ffffff', '#b8ecfc'], 1, 0.5, 0.8, 0.4, 5, 0.06, 0.6); }
      if (k === 'foudre') { const o = v.mark && sim.towers.find(q => q.id === v.mark); if (o) { const x = o.x * U, z = o.y * U, f = clamp(v.left / sim.evD.warn); Q(9, x, 0.05, z, 0.42 + f * 0.24, [1, 0.8, 0.12], 0.9, 0.35, { flat: true, rot: t * 4 }); Q(1, x, 0.5, z, 0.75, [1, 0.8, 0.2], 0.35 + 0.2 * Math.sin(t * 12)); this.puffs.length < 80 && Math.random() < 0.7 && this.puffs.push({ x: x + (Math.random() - 0.5) * 0.7, y: 1.75, z: z - 0.25 + (Math.random() - 0.5) * 0.2, vx: 0, vz: 0, vy: 0.05, r: 0.3, t: 0.5, T: 0.5, c: [0.42, 0.38, 0.62] }); if (Math.random() < 0.2) this.bolt([x + (Math.random() - 0.5) * 0.5, 1.7, z - 0.2], [x + (Math.random() - 0.5) * 0.3, 1.1, z], 0.07, 0.02); }
        for (const q of sim.towers) if (q.over > 0) { const x = q.x * U, z = q.y * U; Q(1, x, 0.45, z, 0.95, [1, 0.88, 0.3], 0.5 * clamp(q.over)); if (Math.random() < 0.4) this.bolt([x + (Math.random() - 0.5) * 0.7, 0.1, z + 0.25], [x + (Math.random() - 0.5) * 0.7, 1, z + 0.1], 0.08, 0.022); if (Math.random() < 0.3) this.burst(x, 0.5, z, ['#ffe95c', '#ffffff'], 1, 0.8, 0.5, 1.4, 5, 0.07); } }
      if (k === 'eruption') { const [x, z] = at[0], full = v.left > 0, f = full ? 1 : v.heat / sim.evD.need; Q(1, x, 0.1, z, 0.5 + f * 0.7, [1, 0.42, 0.1], 0.25 + f * 0.6); if (Math.random() < 0.04 + f * 0.25) this.burst(x, 0.05, z, ['#ffd050', '#ff6a1c'], 1, 0.5, 0.8, 1.4 + f * 1.6, 1, 0.09, 3.5); if (full) { Q(1, x, 0.6, z, 0.5 + 0.12 * Math.sin(t * 9), [1, 0.6, 0.15], 0.9, 1, { to: [x, 1.1, z] }); if (Math.random() < 0.6) this.burst(x, 0.1, z, ['#ffd050', '#ff6a1c', '#fff0a8'], 2, 0.7, 0.9, 3.6, 1, 0.12, 5); if (Math.random() < 0.3) this.smoke(x, 0.5, z, 1, 0.35, '#5a4a54', 0.3, 1.1); } }
    }
    /** Where a finger is wanted: a bouncing arrow over each thing to touch. */
    /** Lights the road a tower at x, y would reach. */
    seen(sim, x, y, R, c, a, low) { for (const L of sim.dots().sol) L.forEach((p, i) => { if (i % 3 === 0 && (p[0] - x) ** 2 + (p[1] - y) ** 2 <= R * R) this.E.quad(10, p[0] * U, low + 0.02, p[1] * U, 0.13, c, a, 0, { flat: true, k: 0.6 }); }); }
    /** Between waves: how good the held place is, and the towers that see too little road. */
    views(sim, ui, at, k) {
      const g = this.g, say = (s, x, y, c, n) => { g.font = `900 ${Math.round(n * k)}px ${TD.FACE}`; g.strokeStyle = '#241c3c'; g.lineWidth = 4 * k; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
      if (ui.ghost && ui.ghost.ok && ui.ghost.mark != null) { const [X, Y] = at(ui.ghost.x, ui.ghost.y, 1.25), s = TD.tr(['Voit peu de chemin', 'Bonne vue', 'Vue excellente'][ui.ghost.mark]); g.font = `900 ${Math.round(14 * k)}px ${TD.FACE}`; const w = g.measureText(s).width / 2 + 6 * k; say(s, clamp(X, w, this.sw - w), Math.max(12 * k, Y), ['#ffb070', '#fff0a0', '#8cff8c'][ui.ghost.mark], 14); }
      if (!sim.active && !sim.over) for (const t of sim.towers) if (t.last && t.last.why === 'loin' && t.poor >= TD.REPORT.twice) { const [X, Y] = at(t.x + 14, t.y, 0.95); say('Zzz', X, Y - 3 * k * Math.sin(this.t * 2 + t.id), '#c8d4ff', 12); }
    }
    hints(sim, at, k) {
      const v = sim.ev, L = []; if (!sim.evK || sim.over) return;
      const [p] = sim.evAt; if (sim.evK === 'rocher' && sim.active && !v.wait && v.d == null) L.push([p[0], p[1], 0.8]); if (sim.evK === 'tourbillon' && sim.active && !v.wait && !(v.left > 0)) L.push([p[0], p[1], 0.35]); if (sim.evK === 'eruption' && v.left > 0) L.push([p[0], p[1], 0.75]); if (sim.evK === 'potiron') v.age.forEach((a, i) => a === 3 && L.push([...sim.evAt[i], 0.55])); if (sim.evK === 'blizzard') for (const o of sim.towers) if (o.ice > 0 && o.stun > 0) L.push([o.x, o.y, 0.95, o.ice]);
      const g = this.g; for (const [x, y, h, n] of L) { const [X, q] = at(x, y, h), Y = q - (4 + 5 * Math.abs(Math.sin(this.t * 5))) * k; g.fillStyle = '#ffd23c'; g.strokeStyle = '#1c2540'; g.lineWidth = 5 * k; g.beginPath(); for (const [a, b] of [[-4, -17], [4, -17], [4, -9], [9, -9], [0, 1], [-9, -9], [-4, -9]]) g.lineTo(X + a * k, Y + b * k); g.closePath(); g.stroke(); g.fill(); if (n) for (let i = 0; i < 3; i++) { g.fillStyle = '#1c2540'; g.beginPath(); g.arc(X + (i - 1) * 9 * k, Y - 24 * k, 4.6 * k, 0, 7); g.fill(); g.fillStyle = i < n ? '#b8ecfc' : '#48547c'; g.beginPath(); g.arc(X + (i - 1) * 9 * k, Y - 24 * k, 2.9 * k, 0, 7); g.fill(); } }
      if (sim.evK === 'eruption') { const [X, Y] = at(p[0], p[1] + 34, 0); this.bar(X, Y + 5 * k, 34 * k, v.left > 0 ? v.left / sim.evD.hold : v.heat / sim.evD.need, v.left > 0 ? '#ff4a38' : '#ffa02c', k); }
    }
    scorch(x, z, r) { this.marks.push({ x, z, r, t: 6 }); if (this.marks.length > 14) this.marks.shift(); }

    // ---- The frame
    draw(sim, ui = {}, dt = 1 / 60) {
      if (this.E.lost) return; if (this.dirty || this.frames++ % 40 === 0 && (this.stage.clientWidth !== this.sw || this.stage.clientHeight !== this.sh)) this.resize();
      this.t += dt; const E = this.E, W = this.w, t = this.t, still = this.still, [mw, mh] = W.size; this.teach = sim.wave <= 4; this.shake = Math.max(0, this.shake - dt); const target = this.dayOf(sim); this.day += clamp(target - this.day, -dt * 0.03, dt * 0.03);
      const B = sim.enemies.find(e => e.def.boss); if (B && this.bossId !== B.id && B.d > 95) { this.bossId = B.id; this.bossT = 1.9; } this.bossAt = B;
      const cam = this.cam = this.pose(ui, dt, sim); if (this.shake > 0 && !still) { const a = this.shake * 0.07, o = new Float32Array(cam.vp), sx = Math.sin(t * 71) * a * 0.35, sy = Math.cos(t * 83) * a * 0.35; for (let i = 0; i < 4; i++) { o[i * 4] += sx * cam.vp[i * 4 + 3]; o[i * 4 + 1] += sy * cam.vp[i * 4 + 3]; } cam.vp = o; }
      const env = this.light(W, this.show ? (this.showDay || 0.62) : this.day, cam), night = this.night, A = AIR[W.th]; E.begin(); env.lp.fill(0); env.lc.fill(0);
      const Q = (...a) => E.quad(...a), flatQ = { flat: true }, low = W.low;
      // crystal, gates, lamps
      const f = sim.lives / sim.maxLives, weak = f < 0.34; let L = 0;
      for (const [x, z] of W.ends) { const p = weak ? 0.5 + 0.5 * Math.sin(t * 7) : 0, c = weak ? [1, 0.42 + p * 0.3, 0.55] : [1, 1, 1]; E.add(this.wip.shard, { x, y: 0.26 + low + Math.sin(t * 1.6) * 0.05, z, yaw: t * 0.5, s: 1, tint: c, flash: this.red * 0.6 }); this.lamp(L++, x, 1, z, 2.6, weak ? [1, 0.25, 0.3] : TD.HEART.c, 0.12 + night * 0.8 + p * 0.3); Q(1, x, 0.8, z, 1.25, weak ? [1, 0.2, 0.3] : TD.HEART.q, 0.1 + night * 0.2); for (let i = 0; i < 4; i++) { const a = t * 1.1 + i * 1.57; Q(5, x + Math.cos(a) * 0.62, 0.7 + Math.sin(t * 2 + i * 2) * 0.35, z + Math.sin(a) * 0.62, 0.075, TD.HEART.dust, 0.9); } if (sim.lives > 0 && sim.lives < sim.maxLives) Q(9, x, 0.03, z, 0.85, [1, 0.6, 0.8], 0.4, 1, { flat: true, rot: t * 0.3 }); }
      for (const g of W.gates) { const s = 0.5 + 0.12 * Math.sin(t * 3); this.lamp(L++, g.x, 0.7, g.z, 1.9, [0.7, 0.35, 1], 0.25 + night * 0.8); Q(1, g.x, 0.6, g.z, 0.85, [0.7, 0.3, 1], 0.35); Q(9, g.x + Math.cos(g.yaw) * 0.06, 0.02, g.z - Math.sin(g.yaw) * 0.06, s, [0.75, 0.4, 1], 0.55, 1, { flat: true, rot: -t }); }
      const lampOn = !!TD.war || night > 0.12, dusk = TD.war ? Math.max(night, 0.42) : night, lampM = this.model('lamp' + W.th + lampOn, () => W.lampGeo()); for (const [x, z] of W.lamps) { E.add(lampM, { x, z, t: TD.war ? t + x : 0 }); if (lampOn) { const k = dusk * (0.9 + 0.1 * Math.sin(t * 9 + x * 5)); Q(1, x, 0.46, z + 0.16, 0.24, col(A.lamp), 0.7 * k); Q(1, x, 0.03, z + 0.05, 0.8, col(A.lamp), 0.3 * k, 1, flatQ); } }
      for (const m of this.marks) { m.t -= dt; Q(10, m.x, low + 0.02, m.z, m.r, [0.2, 0.12, 0.08], clamp(m.t / 3) * 0.26, 0, { flat: true, k: 0.8 }); } this.marks = this.marks.filter(m => m.t > 0);
      if (!sim.active && !sim.over && !this.show) for (const r of sim.roads) for (let d = (t * 70) % 130 + 60; d < r.len - 70; d += 130) { const a = r.at(d), b = r.at(d + 5); E.add(this.wip.arrow, { x: a.x * U, y: low + 0.02, z: a.y * U, yaw: -Math.atan2(b.y - a.y, b.x - a.x), s: clamp(Math.min(d - 60, r.len - 70 - d) / 60) }); }
      this.skyway(sim, Q);
      for (const p of sim.pools) { Q(7, p.x * U, 0.02, p.y * U, p.r * U, [1, 0.5, 0.2], clamp(p.left * 2), 0.5, flatQ); if (Math.random() < 0.2) this.burst(p.x * U + (Math.random() - 0.5) * p.r * U, 0.05, p.y * U + (Math.random() - 0.5) * p.r * U, ['#ffd860', '#ff8a2c'], 1, 0.1, 0.7, 0.9, 11, 0.025, -0.4); }
      this.drawEvent(sim, dt, Q);
      // towers
      const seenT = this.tow; for (const o of sim.towers) this.drawTower(o, ui, sim, dt, Q);
      if (seenT.size > sim.towers.length) for (const id of [...seenT.keys()]) if (!sim.towers.some(o => o.id === id)) seenT.delete(id);
      if (ui.sel) { Q(6, ui.sel.x * U, 0.03, ui.sel.y * U, ui.sel.s.range * U, [1, 1, 1], 0.55, 0.25, { flat: true, k: 40, rot: 0.03 }); this.seen(sim, ui.sel.x, ui.sel.y, ui.sel.s.range, [1, 0.95, 0.7], 0.32, low); }
      if (ui.mark) { const k = (t * 0.9) % 1, [x, y] = ui.mark, c = [1, 0.86, 0.2]; Q(2, x * U, 0.06, y * U, 0.34 + k * 0.5, c, 1 - k, 0.6, { flat: true, k: 0.12 }); Q(1, x * U, 0.3, y * U, 0.62, c, 0.35 + 0.2 * Math.sin(t * 6)); }
      if (ui.ghost) { const { x, y, ok, kind, mark } = ui.ghost, c = ok ? VIEW[mark] || [1, 1, 1] : [1, 0.25, 0.25], far = (TD.TOWERS[kind] || TD.HEROES[kind]).range * (sim.padAt(x, y) === 'portee' ? TD.PADS.portee.range : 1); if (ok) this.seen(sim, x, y, far, c, 0.9, low); for (const p of sim.map.pads || []) if (!sim.towers.some(o => Math.hypot(o.x - p[0], o.y - p[1]) < 20)) Q(1, p[0] * U, 0.3, p[1] * U, 0.6 + 0.08 * Math.sin(t * 6), col(TD.PADS[p[2]].c), 0.4); Q(6, x * U, 0.03, y * U, far * U, c, ok ? 0.65 : 0.75, 0.25, { flat: true, k: 40, rot: 0.03 }); Q(10, x * U, 0.025, y * U, 0.38, ok ? [0.4, 1, 0.5] : [1, 0.2, 0.2], 0.5, 0, flatQ); E.add(this.tower(kind, 1, null), { x: x * U, y: 0.04 + 0.03 * Math.sin(t * 6), z: y * U, s: TS, t, aim: -0.6, tint: ok ? null : [1.1, 0.5, 0.5], flash: ok ? 0.12 : 0 }); }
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
      const key = o.lvl + '' + o.spec + !!o.top; if (p.key && p.key !== key) p.pop = 0; p.key = key; p.pop = Math.min(1, p.pop + dt * 2.6);
      const x = o.x * U, z = o.y * U, b = p.pop < 1 ? 1 + Math.sin(p.pop * PI * 3) * (1 - p.pop) * 0.35 : 1, grow = Math.min(1, p.pop * 4), t = this.t, on = o.stun > 0; if (o.kick > 0) p.used = true; p.aim = p.used ? turn(p.aim, -o.ang, Math.min(1, dt * 16)) : p.aim + Math.sin(t * 0.7 + o.id) * dt * 0.25; const k = o.kick > 0 ? o.kick * o.kick : 0;
      const q = o.k === 'catapulte' ? -1.35 * Math.sin(Math.min(1, (o.kick || 0)) * PI * 0.5) : 0, sq = o.def.type === 'zone' && o.k !== 'catapulte' && !o.def.hero ? k * 0.12 : 0, hero = o.def.hero;
      this.E.add(this.tower(o.k, o.lvl || 1, o.spec ?? null), { x, y: this.pad(sim, o) ? 0.05 : 0, z, s: hero ? 1.26 + (o.lvl - 1) * 0.015 : o.top ? TS * 1.2 : TS, yaw: hero ? p.aim : 0, sx: grow * (2 - b) * (1 + sq), sy: grow * b * (1 - sq), sz: grow * (2 - b) * (1 + sq), t: on ? 0 : t * (sim.haste > 0 || o.over > 0 ? 2 : 1), aim: hero ? 0 : p.aim, tilt: hero ? k * { rocco: 1.7, mira: 0.6, ulule: 0.9, pepin: 1.3 }[o.k] : q, kick: hero ? 0 : k, flash: p.pop < 0.35 ? 0.8 : ui.sel === o ? 0.14 + 0.1 * Math.sin(t * 6) : 0, tint: on ? [0.62, 0.62, 0.8] : o.top ? [1.1, 1.04, 0.9] : null });
      if (o.top) { Q(2, x, 0.03, z, 0.5, [1, 0.8, 0.24], 0.9, 0, { flat: true, k: 0.12 }); }
      const c = TD.PADS[sim.padAt(o.x, o.y)]; if (c) Q(9, x, 0.06, z, 0.46, col(c.c), 0.7, 1, { flat: true, rot: t * 0.8 }); if (o.s.guard) Q(6, x, 0.02, z, o.s.guard * U, [0.72, 0.6, 1], 0.4, 0.6, { flat: true, k: 30, rot: 0.02 });
      if (hero) { Q(1, x, 0.05, z, 0.75, [1, 0.8, 0.3], (sim.heroCd <= 0 && sim.active ? 0.4 + 0.15 * Math.sin(t * 5) : 0.14) + this.night * 0.1, 1, { flat: true }); if (o.def.aura) Q(6, x, 0.02, z, o.def.aura * U, [0.66, 0.96, 0.86], 0.35, 0.6, { flat: true, k: 30, rot: 0.02 }); if (o.lvl > 4) { const n = o.lvl > 9 ? 5 : 3; for (let i = 0; i < n; i++) { const a = t * 1.3 + i / n * PI * 2; Q(5, x + Math.cos(a) * 0.42, 0.5 + Math.sin(t * 2 + i) * 0.08, z + Math.sin(a) * 0.42, 0.05, [1, 0.86, 0.36], 0.9); } } if (on && Math.random() < 0.35) this.bolt([x - 0.22, 0.2 + Math.random() * 0.5, z + 0.2], [x + 0.22, 0.2 + Math.random() * 0.5, z + 0.2], 0.07, 0.02); return; }
      if (o.spec != null) Q(1, x, 0.05, z, 0.7, col(TD.ELEMENTS[o.def.contre].c), 0.3, 1, { flat: true }); if (this.night > 0.3) Q(1, x, 0.45, z, 0.5, col(TD.ELEMENTS[o.def.contre].c), 0.08 * this.night);
      if (on && !(o.ice > 0) && Math.random() < 0.35) this.bolt([x - 0.22, 0.2 + Math.random() * 0.5, z + 0.2], [x + 0.22, 0.2 + Math.random() * 0.5, z + 0.2], 0.07, 0.02);
      if (o.k === 'mortier' && o.spec === 0 && Math.random() < 0.04) this.smoke(x, 1.05, z, 1, 0.16, '#8a7478', 0.1, 0.9); if (o.k === 'bobine' && Math.random() < 0.02 + k * 0.1) this.bolt([x, TD.muzzle(o.k, o.lvl), z], [x + (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 0.5, z + (Math.random() - 0.5) * 0.5], 0.08, 0.016);
    }
    pad(sim, o) { return !!sim.padAt(o.x, o.y); }
    drawFoe(e, sim, dt, Q) {
      const d = e.def, st = d.phases ? e.el : d.shell ? (e.sh > 0 ? 'coque' : 'nu') : e.under > 0 ? 'sous' : undefined, w = sim.way(e), a = w.at(e.d - 6), b = w.at(e.d + 6), yaw = -Math.atan2(b.y - a.y, b.x - a.x); let p = this.track.get(e.id); if (!p) this.track.set(e.id, p = { yaw, x: e.x * U, z: e.y * U, t: e.id });
      const want = turn(yaw, -PI / 2, 0.2); p.yaw = turn(p.yaw, want, Math.min(1, dt * 9)); const f = Math.min(1, dt * 26); p.x = mix(p.x, e.x * U, f); p.z = mix(p.z, e.y * U, f); const fast = e.boost > 0 || (d.rage && e.hp < e.max * d.rage.under), hover = d.boss && d.fly ? SKY + 0.25 : d.fly ? SKY : (d.el === 'vent' && !d.shell) || e.k === 'phenix' ? 0.16 : e.k === 'carabe' && !(e.sh > 0) ? 0.2 : 0;
      if (!(e.stun > 0)) p.t += dt * (d.boss ? 3.4 : d.r > 25 ? 5.5 : 9) * (fast ? 1.7 : 1) * (e.slowT > 0 ? 0.5 : 1) * (d.fly || hover ? 0.75 : 1);
      const low = d.fly ? 0 : this.w.low, s = (d.boss ? (e.k === 'manta' ? 1 : 1.12) : d.fly ? 1.25 : d.r > 25 ? 1.02 : d.twin ? 0.94 : 1.08) * (e.gold ? 1.15 : e.hot ? 1.1 : 1) * (d.fly ? clamp(e.d / 60, 0.05) : clamp((e.d - 38) / 30, 0.01) * clamp((sim.t - e.born) * 4 + 0.3)), hop = d.r < 25 && !hover ? Math.abs(Math.sin(p.t * 0.5)) * 0.07 : 0, y = hover + (hover ? Math.sin(p.t * 0.35) * 0.05 : hop) + low + (p.up || 0) + (p.lift = mix(p.lift || 0, e.bub > 0 ? 0.32 + Math.sin(this.t * 3 + e.id) * 0.05 : 0, Math.min(1, dt * 6))), x = p.x + (p.ox || 0), z = p.z + (p.oz || 0);
      p.big = e.r > 25; const h = Math.min(dt, 0.04); p.vy = (p.vy || 0) - 13 * h; p.up = Math.max(0, (p.up || 0) + p.vy * h); if (!p.up) p.vy = 0; p.sx = (p.sx || 0) * Math.exp(-h * 14); p.sz = (p.sz || 0) * Math.exp(-h * 14); p.ox = ((p.ox || 0) + p.sx * h) * Math.exp(-h * 5); p.oz = ((p.oz || 0) + p.sz * h) * Math.exp(-h * 5); // the shove is only drawn: the rules keep the enemy on its road
      if (e.down > 0) { const q = clamp(e.down / d.twin.for); this.E.add(this.foe(e.k), { x, y: low + 0.12, z, yaw: p.yaw, pitch: 1.45, t: 0, s, tint: [0.6, 0.58, 0.75] }); Q(6, x, low + 0.03, z, 0.18 + 0.32 * q, [1, 0.88, 0.3], 0.95, 0.4, { flat: true, k: 10, rot: 0.2 }); for (let i = 0; i < 3; i++) { const a = this.t * 4 + i * 2.1; Q(5, x + Math.cos(a) * 0.2, 0.42, z + Math.sin(a) * 0.2, 0.08, [1, 0.91, 0.36], 1); } p.m = this.foe(e.k); p.y = low; p.s = s; p.h = 0.4; return; }
      if (e.under > 0 && Math.random() < 0.5) this.burst(x, low + 0.05, z, ['#7a4a34', '#d8a070', '#ffa03c'], 1, 0.7, 0.45, 1.8, 11, 0.04);
      if (e.mate > e.id) { const o = sim.enemies.find(q => q.id === e.mate); if (o && !(o.down > 0) && Math.hypot(o.x - e.x, o.y - e.y) < 260) { const a = [x, 0.34, z], b = [o.x * U, 0.34, o.y * U]; this.bolt(a, b, 0.04, 0.014, '#ffe95c'); Q(1, ...a, 0.05, [0.7, 0.5, 1], 0.6, 1, { to: b }); } }
      if (d.cover) { const R = d.cover.r * U, k = 0.5 + 0.5 * Math.sin(this.t * 2.4 + e.id), c = [0.66, 0.92, 1]; if (!(e.stun > 0)) { Q(2, x, low + 0.03, z, R, c, 0.75, 0.5, { flat: true, k: 0.05 }); Q(2, x, 0.32, z, R * 0.86, c, 0.32 + k * 0.12, 0.6, { k: 0.05 }); Q(10, x, low + 0.02, z, R, c, 0.12, 0.4, { flat: true }); } }
      const tint = e.gold ? [1.5, 1.2, 0.5] : e.slowT > 0 ? [0.7, 0.9, 1.25] : e.burnT > 0 ? [1.25, 0.85, 0.75] : e.hot ? [1.22, 0.9, 0.84] : null, m = this.foe(e.k, st), sq = (e.hit > 0 ? e.hit * 0.16 : 0) - (hop ? (hop - 0.035) * 1.3 : 0);
      this.E.add(m, { x, y, z, yaw: p.yaw, sx: s * (1 + sq), sy: s * (1 - sq), sz: s * (1 + sq), t: p.t, tint, flash: e.hit > 0.55 ? (d.boss ? 0.25 : 0.6) : -this.night }); p.m = m; p.y = y; p.s = s; p.boss = d.boss; const H = m.top * s + y; p.h = H;
      if (d.boss) { const c = col(TD.ELEMENTS[e.el].c); Q(9, x, low + 0.03, z, 0.85, c, 0.6, 1, { flat: true, rot: this.t * 0.7 }); Q(1, x, 0.6, z, 1.5, c, 0.2 + this.night * 0.15); if (Math.random() < 0.3) this.burst(x + (Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 0.8, z, [TD.ELEMENTS[e.el].c, TD.ELEMENTS[e.el].l], 1, 0.2, 0.8, 0.8, 1, 0.09, -0.6); }
      else if (this.night > 0.4 && (d.el === 'feu' || d.el === 'foudre')) Q(1, x, y + 0.2, z, 0.5, col(TD.ELEMENTS[e.el].c), 0.25 * this.night);
      if (e.sh > 0 && !d.shell) { const c = [0.72, 0.93, 0.99], k = 0.5 + 0.5 * Math.sin(this.t * 4 + e.id); Q(2, x, y + m.top * s * 0.5, z, m.top * s * 0.72, c, 0.65, 0.5, { k: 0.1 }); Q(1, x, y + m.top * s * 0.5, z, m.top * s * 0.75, c, 0.14 + k * 0.08); }
      if (e.gold && Math.random() < 0.3) this.burst(x, y + 0.2, z, ['#ffe95c', '#fffcd8'], 1, 0.6, 0.5, 0.8, 5, 0.08, 0); if (e.boost > 0 && Math.random() < 0.5) this.smoke(x - Math.cos(p.yaw) * 0.15, low + 0.05, z + Math.sin(p.yaw) * 0.15, 1, 0.14, '#ffffff', 0.15, 0.3);
      if (e.slowT > 0 && Math.random() < 0.12) this.burst(x, y + 0.2, z, ['#e4fbff', '#7cc8f0'], 1, 0.35, 0.5, 0.5, 5, 0.06, 1); if (e.burnT > 0 && Math.random() < 0.35) this.burst(x, y + 0.25, z, ['#88bcff', '#ffb03c', '#ff7a2c'], 1, 0.25, 0.45, 1, 1, 0.1, -1);
      if (e.hot) { const R = 0.2 + e.r * U * 0.75; Q(10, x, low + 0.025, z, R, [0.86, 0.12, 0.04], 0.6, 0, { flat: true }); Q(6, x, low + 0.035, z, R * 1.12, [1, 0.42, 0.08], 1, 0, { flat: true, k: 8, rot: this.t * 0.35 + e.id }); if (Math.random() < 0.55) this.parts.push({ x: x + (Math.random() - 0.5) * 0.3 * s, y: y + m.top * s * 0.7, z, vx: 0, vy: 0.9, vz: 0, t: 0.4, T: 0.4, c: Math.random() < 0.6 ? [1, 0.36, 0.08] : [1, 0.8, 0.2], s: 0.08 * s, k: 11, g: -1, add: 0 }); }
      if (e.foamT > 0) for (let i = 0; i < 4; i++) { const q = i * 1.7 + e.id, k = (this.t * 0.9 + i * 0.27) % 1, r = 0.035 + i % 2 * 0.018; Q(2, x + Math.cos(q) * 0.17 * s, y + 0.08 + k * m.top * s, z + Math.sin(q) * 0.17 * s, r, [0.85, 1, 1], (1 - k) * 0.95, 0.4, { k: 0.35 }); }
      if (e.bub > 0) { const r = Math.max(0.3, m.top * s * 0.62) * (1 + Math.sin(this.t * 5 + e.id) * 0.03 + (e.bub < 0.4 ? (0.4 - e.bub) * 0.5 : 0)), Y = y + m.top * s * 0.5; Q(10, x, Y, z, r, [0.55, 0.9, 1], 0.2, 0); Q(2, x, Y, z, r, [0.8, 1, 1], 0.95, 0.5, { k: 0.12 }); Q(10, x - r * 0.42, Y + r * 0.45, z + 0.02, r * 0.16, [1, 1, 1], 0.85, 0); Q(10, x - r * 0.2, Y + r * 0.66, z + 0.02, r * 0.07, [1, 1, 1], 0.85, 0); return; }
      if (e.stun > 0) for (let i = 0; i < 3; i++) { const q = this.t * 6 + i * 2.1; Q(5, x + Math.cos(q) * 0.2, H + 0.06, z + Math.sin(q) * 0.2, 0.08, [1, 0.91, 0.36], 1); }
    }
    drawShot(s, sim, Q) {
      const M = TD.muzzle(s.k, s.t && s.t.lvl) * TS, t = this.t;
      if (s.zone) {
        const f = clamp(s.age / s.fly), x0 = s.x0 * U, z0 = (s.y0 + 4) * U, x1 = s.tx * U, z1 = s.ty * U, x = mix(x0, x1, f), z = mix(z0, z1, f), y = mix(M, 0.1, f) + Math.sin(f * PI) * 1.5;
        if (s.k === 'bobine') { this.bolt([x0, M, z0], [x1, 0.15, z1], 0.06, 0.045, '#d8c0ff'); this.bolt([x0, M, z0], [x1, 0.15, z1], 0.06, 0.02); return; }
        Q(10, x, 0.02, z, 0.13, [0.05, 0.08, 0.1], 0.35, 0, { flat: true }); Q(2, x1, 0.025, z1, s.splash * U * (0.35 + 0.65 * f), s.k === 'geyser' ? [0.55, 0.78, 1] : s.k === 'mortier' ? [1, 0.6, 0.2] : [0.85, 0.75, 0.55], 0.3 * f, 0.4, { flat: true, k: 0.06 });
        if (s.k === 'pepin') { Q(1, x, y, z, 0.3, [0.5, 1, 0.35], 0.6); this.E.add(this.wip.flask, { x, y, z, pitch: t * 11, yaw: t * 3 }); if (Math.random() < 0.4) this.burst(x, y, z, ['#c0ff80', '#48c850'], 1, 0.2, 0.35, 0, 0, 0.035); return; }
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
      else if (s.k === 'mira') { Q(1, sx, y, z, 0.16, [0.35, 0.8, 1], 0.7); Q(8, sx, y, z, 0.036, [0.66, 0.93, 1], 1, 0.6, { to: [sx - Math.cos(a) * 0.34, y + (r.y - hz) * 0.08, z - Math.sin(a) * 0.34] }); Q(5, sx, y, z, 0.07, [1, 1, 1], 1); }
      else if (s.k === 'lilou') { const r = 0.13 + Math.sin(t * 12) * 0.01; Q(10, sx, y, z, r, [0.5, 0.88, 1], 0.35, 0); Q(2, sx, y, z, r, [0.85, 1, 1], 1, 0.5, { k: 0.2 }); Q(10, sx - r * 0.4, y + r * 0.4, z, r * 0.2, [1, 1, 1], 0.95, 0); Q(2, sx - Math.cos(a) * 0.2, y - 0.04, z - Math.sin(a) * 0.2, 0.05, [0.85, 1, 1], 0.9, 0.4, { k: 0.35 }); }
      else if (s.k === 'ulule') { Q(1, sx, y, z, 0.24, [0.3, 0.9, 0.7], 0.75); for (let i = 0; i < 3; i++) { const q = t * 14 + i * 2.1; Q(5, sx + Math.cos(q) * 0.08, y + Math.sin(q) * 0.08, z, 0.07, [0.75, 1, 0.92], 0.95); } }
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
      if (th === 'mer') { // bubbles, and small schools of fish that cross above the ground
        for (let i = 0; i < 46 * n; i++) { const k = wrap(rnd(i, 3) + t * (0.1 + i % 4 * 0.03), 1), x = rnd(i, 4) * (mw + 2) - 1 + Math.sin(t * 1.6 + i) * 0.12, z = rnd(i, 5) * (mh + 1.6) - 0.8, r = 0.03 + i % 5 * 0.012; Q(2, x, k * 3.2, z, r, [0.85, 1, 1], 0.75 * Math.min(1, (1 - k) * 4), 0.4, { k: 0.3 }); Q(10, x - r * 0.3, k * 3.2 + r * 0.35, z, r * 0.22, [1, 1, 1], 0.8 * Math.min(1, (1 - k) * 4), 0); }
        for (let s = 0; s < 3; s++) { const dir = s % 2 ? -1 : 1, X = wrap(t * (0.55 + s * 0.12) + s * 7, mw + 8) - 4, bx = dir > 0 ? X : mw - X, bz = 1 + s * 2.1 + Math.sin(t * 0.3 + s) * 0.5, c = [['#ffb03c', '#fff0c0'], ['#ff7ca4', '#ffe0ea'], ['#ffe95c', '#ffffff']][s]; for (let i = 0; i < 7; i++) { const x = bx - dir * (rnd(i, s) * 1.1), z = bz + (rnd(i, s + 9) - 0.5) * 0.8, y = 1 + rnd(i, s + 4) * 0.4 + Math.sin(t * 2 + i) * 0.05, w = Math.sin(t * 13 + i * 2) * 0.02; Q(10, x, y, z, 0.05, col(c[0]), 1, 0); Q(10, x - dir * 0.05, y, z + w * 0.5, 0.04, col(c[0]), 1, 0); Q(11, x - dir * 0.12, y, z + w * 1.5, 0.05, col(c[1]), 1, 0, { rot: dir * PI / 2 + w * 14 }); Q(10, x + dir * 0.02, y + 0.012, z, 0.012, [0.1, 0.06, 0.15], 1, 0); } } }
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
        const y0 = y, sh = e.sh > 0; if (!sh && e.hp < e.max * 0.95 && !e.def.boss) { this.bar(x, y - 4 * k, w, e.hp / e.max, null, k); y -= 7 * k; }
        if (sh) { this.bar(x, y - 4 * k, w, e.sh / e.shMax, e.def.shell ? TD.ELEMENTS[e.def.shell.el].c : '#7cc8f0', k); y -= 7 * k; }
        if (e.markT > 0) { const mx = y < y0 ? x - w / 2 - 2 * k : x, my = y0 - (y < y0 ? 2 : 5) * k; g.fillStyle = '#1c2540'; g.beginPath(); g.arc(mx, my, 4.6 * k, 0, 7); g.fill(); g.fillStyle = TD.FAMILIES[e.mark].c; g.beginPath(); g.arc(mx, my, 3.2 * k, 0, 7); g.fill(); if (y === y0) y -= 11 * k; }
        if (e.gold) { g.fillStyle = '#ffd23c'; g.strokeStyle = '#7a4a0c'; g.lineWidth = 2 * k; g.beginPath(); [[-7, 0], [-7, -8], [-3, -4], [0, -10], [3, -4], [7, -8], [7, 0]].forEach(([a, b]) => g.lineTo(x + a * k, y + b * k)); g.closePath(); g.stroke(); g.fill(); y -= 11 * k; }
        if (this.symbols) { g.fillStyle = TD.ELEMENTS[e.el].d; g.beginPath(); g.arc(x, y - 9 * k, 9 * k, 0, 7); g.fill(); g.drawImage(TD.elementSprite(e.el), x - 7 * k, y - 16 * k, 14 * k, 14 * k); }
      }
      const stars = sim.towers.filter(t => t.spec != null && !t.top).sort((a, b) => b.dealt - a.dealt).slice(0, 2);
      for (const t of sim.towers) { const up = sim.upgradeCost(t); if (up == null || up > sim.money || sim.over || t === ui.sel || (t.spec != null && !stars.includes(t))) continue; const [X, q] = at(t.x + 25, t.y - 6, 0.3), Y = q + Math.sin(this.t * 4 + t.id) * 1.6 * k, s = 6.5 * k, spec = t.lvl === 3; g.fillStyle = spec ? '#ffb01c' : '#3cc850'; g.strokeStyle = '#ffffff'; g.lineWidth = 2 * k; g.beginPath(); g.arc(X, Y, s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(X, Y - s * 0.62); g.lineTo(X + s * 0.62, Y + s * 0.05); g.lineTo(X + s * 0.24, Y + s * 0.05); g.lineTo(X + s * 0.24, Y + s * 0.6); g.lineTo(X - s * 0.24, Y + s * 0.6); g.lineTo(X - s * 0.24, Y + s * 0.05); g.lineTo(X - s * 0.62, Y + s * 0.05); g.fill(); }
      this.hints(sim, at, k); this.views(sim, ui, at, k);
      if (sim.hero && !this.show) { const h = sim.hero, [X, Y] = at(h.x - 24, h.y + 12, 0.1), s = 9 * k; g.fillStyle = '#ffc83c'; g.strokeStyle = '#1c2540'; g.lineWidth = 2.5 * k; g.beginPath(); g.arc(X, Y, s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1c2540'; g.font = `900 ${Math.round(12 * k)}px ${TD.FACE}`; const b = g.textBaseline; g.textBaseline = 'middle'; g.fillText(h.lvl, X, Y + k); g.textBaseline = b; }
      for (const l of this.texts) { l.t -= dt; l.h += dt * 0.55; const a = l.T0 = l.T0 || l.t, f = 1 - l.t / a, pop = f < 0.18 ? 0.5 + f / 0.18 * 0.75 : f < 0.3 ? 1.25 - (f - 0.18) / 0.12 * 0.25 : 1, [x, y] = at(l.x, l.y, l.h); g.globalAlpha = clamp(l.t / a * 3); g.font = `900 ${Math.round((l.big ? 17 : 13) * k * pop)}px ${TD.FACE}`; g.strokeStyle = '#241c3c'; g.lineWidth = 4 * k; g.strokeText(l.s, x, y); g.fillStyle = l.c; g.fillText(l.s, x, y); } g.globalAlpha = 1; this.texts = this.texts.filter(l => l.t > 0);
    }
    bar(x, y, w, f, c, k) { const g = this.g, h = 4 * k, n = Math.max(h, w * clamp(f)), pill = (a, b, p, q) => { g.beginPath(); g.roundRect(a, b, p, q, TD.war ? k : q / 2); g.fill(); }; x -= w / 2; g.fillStyle = '#1c2540'; pill(x - 1.5 * k, y - 1.5 * k, w + 3 * k, h + 3 * k); g.fillStyle = c || (f > 0.5 ? '#4cd64c' : f > 0.22 ? '#ffb01c' : '#ff4a38'); pill(x, y, n, h); g.fillStyle = 'rgba(255,255,255,.4)'; pill(x + 1, y + 0.6 * k, Math.max(1, n - 2), h * 0.35); }
  }
  TD.View3D = View3D;
})(globalThis);
