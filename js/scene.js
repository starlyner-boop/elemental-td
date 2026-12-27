// PROTOTYPE - NOT FOR PRODUCTION
// The 3D view of a Sim: boards, camera, light, explosions. Reads the simulation, never changes it.
// Map point (x, y) stands at world (x/100, height, y/100); the camera looks from the bottom of the map.
(function (root) {
  const TD = root.TD, M4 = TD.M4, rgb = TD.rgb, PI = Math.PI, U = 0.01, SKY = 0.8, TS = 1.02, VIEW = [[1, 0.36, 0.2], [1, 0.8, 0.35], [0.3, 1, 0.6]];
  const mix = (a, b, f) => a + (b - a) * f, mix3 = (a, b, f) => [0, 1, 2].map(i => mix(a[i], b[i], f)), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = f => f * f * (3 - 2 * f), R = Math.random, spread = n => (R() - 0.5) * n;
  const turn = (a, b, f) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * f; };
  TD.FACE = 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const C = {}, col = h => C[h] || (C[h] = rgb(h)), L3 = {}, lin = h => L3[h] || (L3[h] = TD.kit.lin(h)), flat = { flat: true };
  const FAM = Object.fromEntries(['feu', 'glace', 'vent', 'foudre'].map(e => [e, TD.famC(e).map(rgb)]));
  /** The light of a tower's or a guardian's shot: main, pale. */
  const shotC = k => TD.TOWERS[k] ? FAM[TD.TOWERS[k].contre] : TD.HEROES[k] ? [col(TD.heroC(k)), [1, 1, 1]] : [[1, 1, 1], [1, 1, 1]];

  class View3D {
    /** glCanvas shows the world; canvas, above it, the bars and words, and takes the touches. */
    constructor(glCanvas, canvas, stage) {
      TD.lod = 1; this.E = new TD.Engine(glCanvas); this.cv = canvas; this.stage = stage; this.g = canvas.getContext('2d'); this.three = true;
      this.models = {}; this.worlds = {}; this.plans = {}; this.pics = {}; this.t = 0; this.shake = 0; this.level = 0; this.day = 0; this.drama = 0; this.track = new Map(); this.tow = new Map(); this.flown = 1; this.flow = 0; this.accNow = [0.2, 0.4, 1];
      this.env = { lp: new Float32Array(48), lc: new Float32Array(36), waves: new Float32Array(16), time: 0, ln: 0 }; this.clearFx(); this.resize(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { this.dirty = true; }).observe(stage);
      const E = this.E, G = () => new TD.Geo(); this.wip = { shard: E.model(TD.propGeo('shard')), boulder: E.model(TD.propGeo('boulder')), cube: E.model(TD.flaskGeo()), frag: E.model(G().rock({ c: '#ffffff', e: 1 }, 0.5, 0.34, 0.42, 4, 5)), ice: E.model(G().shard({ c: '#ffffff', e: 1, p: [0, -0.5, 0] }, 0.2, 1, 4)) };
    }
    clearFx() { this.parts = []; this.rings = []; this.beams = []; this.puffs = []; this.balls = []; this.bits = []; this.texts = []; this.flashes = []; this.lights = []; this.dead = []; this.marks = []; this.waves = []; this.red = 0; this.white = 0; }
    get lite() { return this.level > 1; } set lite(v) { this.setLevel(v ? 2 : 0); }
    /** 0 everything, 1 a smaller picture and shadow, 2 no shadows, no mirror, few sparks. */
    setLevel(n) { const lod = n > 1 ? 0.62 : 1; if (lod !== TD.lod) { TD.lod = lod; for (const k in this.models) this.E.drop(this.models[k]); this.models = {}; this.track.clear(); this.dead = []; } this.level = n; this.E.setShadow(n > 1 ? 0 : n ? 1024 : 2048); this.E.mirror = n < 2; this.dirty = true; }
    slower() { if (this.level > 1) return false; this.setLevel(this.level + 1); return true; }

    // ---- Models and their portraits for the interface
    model(key, make) { return this.models[key] || (this.models[key] = this.E.model(make())); }
    tower(k, lvl, spec) { return this.model(TD.HEROES[k] ? 'h' + k + (TD.suit[k] || 0) : `t${k}${lvl}${spec}${TD.look}`, () => TD.towerGeo(k, lvl, spec)); }
    foe(k, st) { return this.model(`e${k}${st || ''}`, () => TD.enemyGeo(k, st)); }
    prop(k) { return this.model('p' + k, () => TD.propGeo(k)); }
    propPic(k) { const m = this.prop(k); return this.pic('p' + k, m, Math.max(m.top * 1.2, 0.5), -0.6); }
    /** A trimmed picture of a figure. */
    pic(key, m, size, yaw, o = {}) {
      if (this.pics[key]) return this.pics[key];
      const mid = size * 0.42, Q = size * 0.78, D = 14, p = 0.58, eye = [0, mid + Math.sin(p) * D, Math.cos(p) * D], N = 224, near = 6, far = 24, cam = { vp: M4.mul(M4.persp(2 * Math.atan(Q / D), 1, near, far), M4.look(eye, [0, mid, 0])), eye, right: [1, 0, 0], up: [0, 1, 0] };
      const env = { sun: [0.5, 0.68, 0.53], sunC: [3.6, 3.8, 4.2], sky: [0.42, 0.5, 0.68], gnd: [0.10, 0.11, 0.15], acc: [0.5, 0.7, 1], time: 1, shadow: new Float32Array(16), lp: new Float32Array(48), lc: new Float32Array(36), ln: 1 }; env.lp.set([-1.2, 1.4, -1.5, 5]); env.lc.set([1.6, 2.2, 3.4]);
      const cv = this.E.portrait(m, N, N, cam, env, Object.assign({ yaw, t: 1 }, o)), d = cv.getContext('2d').getImageData(0, 0, N, N).data; let a = N, b = 0, c = N, e = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3]) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); }
      const w = Math.max(1, b - a + 1), h = Math.max(1, e - c + 1), r = document.createElement('canvas'); r.width = w; r.height = h; r.getContext('2d').drawImage(cv, -a, -c); return this.pics[key] = r;
    }
    towerPic(k, lvl = 1, spec = null) { if (TD.HEROES[k]) return this.pic('h' + k + (TD.suit[k] || 0), this.tower(k, 1, null), 1.0, -0.8); return this.pic(`t${k}${lvl}${spec}${TD.look}`, this.tower(k, lvl, spec), 0.8, 0, { aim: -0.7 }); }
    foePic(k, st) { const d = TD.ENEMIES[k]; st = st || (d.shell ? 'coque' : d.phases ? 'feu' : undefined); const m = this.foe(k, st); return this.pic(`e${k}${st || ''}`, m, d.fly ? (d.boss ? 1.5 : 0.75) : Math.max(m.top * 1.05, 0.5), -0.75, { t: d.fly || d.el === 'vent' ? 0.35 : 1 }); }
    /** A small picture of a whole map. */
    paintGround(sim) {
      const E = this.E, W = this.world(sim), keep = [E.batch, E.np, E.land, E.statics]; E.batch = new Map(); E.np = 0; E.land = W.land; E.statics = W.statics;
      const was = this.w; this.w = W; this.fit = null; const cam = this.lens(16 / 9, 0.98, 0, 0.98, null, 0, { l: 0, t: 0, r: 0, b: 0 }); this.w = was; this.fit = null; const env = this.light(W, 0.05, cam); env.exp = 1.35; for (const [x, z] of W.ends) E.add(this.wip.shard, { x, y: 0.26 + W.low, z, s: 0.95 });
      const cv = E.snap(384, 216, cam, env); [E.batch, E.np, E.land, E.statics] = keep; return cv;
    }
    /** Frees a world that will not be shown again. */
    forget(id) { const W = this.worlds[id]; if (!W) return; const gl = this.E.gl; for (const m of W.statics) if (m.vao) this.E.drop(m); gl.deleteTexture(W.land.mask); if (W.land.cellT) gl.deleteTexture(W.land.cellT); delete this.worlds[id]; if (this.w === W) this.w = null; }
    world(sim) { while (this.prep(sim, 1e9)); return this.worlds[sim.mapId]; }
    /** Works on a map's world for a few milliseconds. True while there is more to do. */
    prep(sim, ms = 6) {
      const id = sim.mapId; if (this.worlds[id]) return false; const g = this.plans[id] || (this.plans[id] = TD.boardSteps(this.E, sim)), end = performance.now() + ms; let r; do r = g.next(); while (!r.done && performance.now() < end);
      if (r.done) { this.worlds[id] = r.value; delete this.plans[id]; } return !r.done;
    }
    setMap(sim) { if (sim.map.grid && this.worlds[sim.mapId]) this.forget(sim.mapId); this.w = this.world(sim); this.E.land = this.w.land; this.E.statics = this.w.statics; this.clearFx(); this.area = null; this.home(true); this.track.clear(); this.tow.clear(); this.bossId = this.bossT = this.drama = this.slow = 0; this.day = this.dayOf(sim); }
    /** How far the game has gone, 0 to 1: the light of the board follows it. */
    dayOf(sim) { if (sim.rogue) return clamp(sim.held / 40); return clamp(Math.max(0, sim.wave - 1) / Math.max(1, (sim.day ? TD.DAY_WAVES : sim.total || TD.WAVES.length) - 1)); }

    // ---- Camera
    resize() {
      const w = Math.max(80, this.stage.clientWidth), h = Math.max(60, this.stage.clientHeight), dpr = Math.min(4, root.devicePixelRatio || 1); this.sw = w; this.sh = h; this.dirty = false;
      const most = [1080, 820, 600][this.level] || 1080; this.E.aa = this.level > 1 ? 0 : this.level ? Math.min(2, this.E.most) : Math.min(4, this.E.most);
      this.E.size(Math.round(w * dpr), Math.round(h * dpr), Math.max(1, h * dpr / most));
      const o = Math.min(2.5, dpr), ow = Math.round(w * o), oh = Math.round(h * o); this.o = o; this.k = Math.max(1, h / 400); if (this.cv.width !== ow || this.cv.height !== oh) { this.cv.width = ow; this.cv.height = oh; }
      this.fit = null;
    }
    /** The part of the stage the interface leaves free, in CSS pixels from each side. */
    inset = { l: 0, t: 0, r: 0, b: 0 };
    get size() { return this.w ? this.w.size : [12.8, 7.2]; }
    /** The slope that makes the map fill the free part of the stage. */
    slope() { const i = this.inset, [x0, z0, x1, z1] = this.frame, w = x1 - x0, h = z1 - z0; return clamp(Math.asin(Math.min(1, w / h / ((this.sw - i.l - i.r) / Math.max(1, this.sh - i.t - i.b)) * 0.97)), 0.8, 1.15); }
    /** A camera that frames the map (see frame) in the free part of the stage. yaw, zoom and the aim point move it for the cinematics; own: where the player moved it (js/camera.js). */
    lens(asp, pitch, yaw = 0, zoom = 1, at = null, raise = 0, free = this.show ? null : this.inset, own = null) {
      const fov = 0.44, near = 2, far = 70, P = M4.persp(fov, asp, near, far), [x0, z0, x1, z1] = this.frame, i = free || { l: 0, t: 0, r: 0, b: 0 }, key = [asp, pitch, x0, z0, x1, z1, i.l, i.t, i.r, i.b].join();
      if (!this.fit || this.fit.key !== key) { // distance and aim that hold the map's corners
        const tan = Math.tan(fov / 2), L = -1 + 2 * i.l / this.sw, Rr = 1 - 2 * i.r / this.sw, B = -1 + 2 * i.b / this.sh, T = 1 - 2 * i.t / this.sh, pts = [[x0 - 0.1, 0, z0 + 0.15], [x1 + 0.05, 0, z0 + 0.15], [x0, 0, z1], [x1, 0, z1], [x0 + 0.6, 0.7, z0 + 0.5], [x1 - 0.6, 0.7, z0 + 0.5]];
        let D = 18, tx = (x0 + x1) / 2, tz = (z0 + z1) / 2; for (let n = 0; n < 40; n++) { const vp = M4.mul(P, M4.look([tx, Math.sin(pitch) * D, tz + Math.cos(pitch) * D], [tx, 0, tz])); let a = 9, b = -9, c = 9, d = -9; for (const p of pts) { const q = M4.apply(vp, p); a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); } D *= mix(1, Math.max((b - a) / (Rr - L), (d - c) / (T - B)), 0.6); tx += ((a + b) - (L + Rr)) / 2 * D * tan * asp * 0.7; tz -= ((c + d) - (B + T)) / 2 * D * tan / Math.sin(pitch) * 0.7; }
        this.fit = { key, D, tx, tz };
      }
      let { D, tx, tz } = this.fit; if (at) { tx = mix(tx, at[0], at[2]); tz = mix(tz, at[1], at[2]); } D *= zoom; if (own) { tx += own.x; tz += own.z; pitch += own.tilt; yaw += own.yaw; D /= own.zoom; }
      const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], eye = [tx + dir[0] * D, dir[1] * D + raise, tz + dir[2] * D], view = M4.look(eye, [tx, raise, tz]), vp = M4.mul(P, view);
      return { vp, eye, near, far, right: [view[0], view[4], view[8]], up: [view[1], view[5], view[9]], dir };
    }
    /** Starts the flight that opens a game. */
    fly() { this.flown = 0; }
    pose(ui, dt, sim) {
      const asp = this.sw / this.sh, base = this.slope(), [mw, mh] = this.size;
      if (this.show) { const a = this.t * 0.09; return this.lens(asp, 0.52 + Math.sin(a * 0.7) * 0.05, Math.sin(a) * 0.4, 0.6, [mw / 2 + Math.sin(a * 0.8) * 1.4, mh * 0.5, 0.9], 0.2); }
      if (this.flown < 1) this.flown = Math.min(1, this.flown + dt / (this.still ? 0.01 : 1.9));
      const f = 1 - Math.pow(1 - this.flown, 3), busy = ui.place || ui.spell || ui.sel || this.still || this.free;
      const B = this.bossAt && !busy ? this.bossAt : null; this.drama = clamp(this.drama + (B && this.bossT > 0 ? dt * 1.4 : -dt * 1.1)); this.bossT = (this.bossT || 0) - dt; if (B) this.last = [B.x * U, B.y * U];
      const k = ease(this.drama); if (f < 1) return this.lens(asp, mix(0.42, base, f), mix(-0.55, 0, f), mix(0.55, 1, f), [mix(mw * 0.3, mw / 2, f), mh / 2, 1 - f], mix(0.5, 0, f), this.inset, this.free);
      return k > 0 && this.last ? this.lens(asp, mix(base, 0.72, k), 0.16 * k, mix(1, 0.5, k), [this.last[0], this.last[1], 0.92 * k], 0.25 * k) : this.lens(asp, base, 0, 1, null, 0, this.inset, this.free);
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
    /** The studio of a board. The colour of the road drifts as the game goes, the key light sinks a little. */
    light(W, day, cam) {
      const K = TD.LIGHTS[W.th], e = this.env, up = 0.98 - day * 0.18, az = 0.75 - day * 1.2, s = [Math.sin(az) * Math.cos(up), Math.sin(up), Math.cos(az) * Math.cos(up) * 0.62 - 0.12], l = Math.hypot(...s); e.sun = s.map(v => v / l);
      const flash = W.th === 'orage' && this.t % 9 < 0.2 && (this.t % 9 < 0.08 || this.t % 9 > 0.14) ? 1 : 0; e.sunC = lin(K.sun).map(v => v * (2.35 - day * 0.6) + flash * 1.6); e.sky = lin(K.sky).map(v => v * (0.95 - day * 0.2) + flash * 0.25); e.gnd = lin(K.fog).map(v => v * 1.1 + 0.012); e.fog = lin(K.fog).map(v => v * 0.62); e.acc = mix3(lin(K.acc), lin(K.acc2), ease(clamp((day - 0.25) / 0.7))); this.accNow = e.acc.map(v => Math.pow(v, 1 / 2.2));
      e.tint = [1, 1, 1]; e.time = this.t; e.bloom = this.level > 1 ? 0.5 : 0.42; e.vig = 0.75; e.fade = 1; e.exp = 1.15; e.flash = [1, 1, 1, 0]; e.waves.fill(0); e.ln = 0; e.flow = this.flow;
      const [mw, mh] = W.size, c = [mw / 2, 0, mh / 2 - 0.1], eye = c.map((v, i) => v + e.sun[i] * 16), V = M4.look(eye, c), b = [9, -9, 9, -9]; for (const x of [-0.5, mw + 0.5]) for (const z of [-0.6, mh + 0.5]) for (const y of [0, 1.4]) { const q = M4.apply(V, [x, y, z]); b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[0]); b[2] = Math.min(b[2], q[1]); b[3] = Math.max(b[3], q[1]); }
      e.shadow = M4.mul(M4.ortho(b[0], b[1], b[2], b[3], 2, 34), V); return e;
    }
    lamp(x, y, z, r, c, k) { const e = this.env, i = e.ln; if (i >= (this.level > 1 ? 5 : 12)) return; e.ln++; e.lp.set([x, y, z, r], i * 4); e.lc.set([Math.pow(c[0], 2.2) * k, Math.pow(c[1], 2.2) * k, Math.pow(c[2], 2.2) * k], i * 3); }

    // ---- Effects
    get room() { return this.level > 1 ? 110 : 560; }
    /** Things thrown out. shape 3 and 8 draw as stretched sparks; add 1 shines (a: how much), 0 covers. */
    burst(x, y, z, cols, n, v, life = 0.5, up = 1, shape = 3, size = 0.02, grav = 5, a = 3) { for (let i = 0; i < n && this.parts.length < this.room; i++) { const q = R() * 6.28, s = v * (0.35 + R() * 0.65), T = life * (0.6 + R() * 0.5); this.parts.push({ x, y, z, vx: Math.cos(q) * s, vz: Math.sin(q) * s, vy: up * (0.4 + R()), t: T, T, c: col(cols[i % cols.length]), s: size * (0.7 + R() * 0.7), k: shape, g: grav, add: shape === 11 || shape === 10 ? 0 : 1, a }); } }
    /** Smoke: soft, dark, slow. */
    smoke(x, y, z, n, r, c = '#5c6270', v = 0.5, life = 1.1, a = 0.42) { for (let i = 0; i < n && this.puffs.length < (this.level > 1 ? 16 : 80); i++) { const q = i / n * 6.28 + R(), T = life * (0.75 + R() * 0.5); this.puffs.push({ x: x + Math.cos(q) * r * 0.35, y, z: z + Math.sin(q) * r * 0.35, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: 0.25 + R() * 0.45, r: r * (0.7 + R() * 0.5), t: T, T, c: col(c), a, q: R() * 9 }); } }
    /** Balls of fire, white then their colour then black. */
    fire(x, y, z, n, r, c, life = 0.6, v = 0.6) { for (let i = 0; i < n && this.balls.length < (this.level > 1 ? 14 : 70); i++) { const q = R() * 6.28, T = life * (0.7 + R() * 0.6), d = i ? r * (0.3 + R() * 0.45) : 0; this.balls.push({ x: x + Math.cos(q) * d, y: y + (i ? R() * r * 0.5 : 0), z: z + Math.sin(q) * d, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: 0.3 + R() * 0.7, r: r * (i ? 0.45 + R() * 0.4 : 0.95), t: T, T, c: col(c), q: R() * 9 }); } }
    /** Solid pieces that glow, then cool as they roll. */
    chunks(x, y, z, n, v, s, c, life = 0.9, up = 3, ice) { for (let i = 0; i < n && this.bits.length < (this.level > 1 ? 14 : 90); i++) { const q = R() * 6.28, w = v * (0.4 + R() * 0.7), T = life * (0.7 + R() * 0.6); this.bits.push({ x, y, z, vx: Math.cos(q) * w, vz: Math.sin(q) * w, vy: up * (0.5 + R() * 0.8), t: T, T, s: s * (0.6 + R() * 0.8), c: col(c), a: R() * 6, b: R() * 6, w: 6 + R() * 10, ice }); } }
    ring(x, z, r, c, w = 0.16, T = 0.42, a = 2, y = 0.03) { this.rings.push({ x, z, y, r, c: col(c), w, t: T, T, a }); }
    /** The front of a blast running on the ground. */
    front(x, z, r, c, T = 0.4, a = 2.6) { this.rings.push({ x, z, y: 0.035, r, c: col(c), t: T, T, a: a * 0.66, front: true, q: R() * 9 }); }
    glow(x, y, z, r, c, T = 0.3, a = 2.2) { this.flashes.push({ x, y, z, r, c: col(c), t: T, T, a }); }
    flare(x, y, z, r, c, T = 0.12, a = 5) { this.flashes.push({ x, y, z, r, c: col(c), t: T, T, a, star: true }); }
    /** Real light on everything around, for a moment. */
    lit(x, y, z, r, c, k, T = 0.35) { this.lights.push({ x, y, z, r, c: col(c), k, t: T, T }); if (this.lights.length > 20) this.lights.shift(); }
    /** A wave that bends the picture. s: how much. */
    wave(x, y, z, s = 1, r = 0.35, T = 0.5) { if (this.still || this.level > 1) return; this.waves.push({ x, y, z, s, r, t: T, T }); if (this.waves.length > 4) this.waves.shift(); }
    column(x, z, c, w = 0.2, h = 1.7, T = 0.55, a = 2.4) { this.beams.push({ a: [x, 0, z], b: [x, h, z], w, c: col(c), t: T, T, col: true, k: a }); }
    /** A jagged bolt between two points, with smaller ones leaving it. */
    bolt(a, b, T = 0.16, w = 0.03, c = '#c9a8ff', k = 4, fork = 0) { const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), n = clamp(Math.round(L * 5), 4, 12), j = Math.min(0.26, L * 0.16), p = [a]; for (let i = 1; i < n; i++) p.push(a.map((v, q) => mix(v, b[q], i / n) + spread(j))); p.push(b); for (let i = 0; i < n; i++) { this.beams.push({ a: p[i], b: p[i + 1], w, c: col(c), t: T, T, k }); if (fork && R() < fork) this.beams.push({ a: p[i], b: [p[i][0] + spread(0.7), p[i][1] + spread(0.6) - 0.1, p[i][2] + spread(0.7)], w: w * 0.5, c: col(c), t: T * 0.7, T: T * 0.7, k: k * 0.7 }); } }
    /** Words over the board: only what matters, and only one of a kind at a time. */
    label(s, x, y, h, c, big) { s = TD.tr(s); const word = !/\d/.test(s); if (this.texts.length < (big ? 12 : word ? 4 : 9) && !this.texts.some(q => q.s === s && (word || Math.hypot(q.x - x, q.y - y) < 60))) this.texts.push({ s, x, y, h, c, big, t: big ? 1.2 : 0.8 }); }
    scorch(x, z, r, c = '#ff6a1a') { this.marks.push({ x, z, r, t: 7, T: 7, c: col(c), q: R() * 9 }); if (this.marks.length > (this.level > 1 ? 6 : 18)) this.marks.shift(); }
    jolt(k) { this.shake = Math.max(this.shake, k); }
    /** A whole explosion. r: its reach; c, l: its colour and the paler one; p: how hard (1 is a mortar). */
    explode(x, y, z, r, c, l, p = 1, soot = '#33343c') {
      this.flare(x, y + 0.1, z, r * 1.5, l, 0.13, 5 + p * 2); this.glow(x, y + 0.1, z, r * 1.9, c, 0.34, 2.2); this.lit(x, y + 0.45, z, r * 4.2 + 1, c, 7 + p * 4, 0.45);
      this.fire(x, y + 0.08, z, Math.round(3 + p * 3), r * 0.62, c, 0.55 + p * 0.12, 0.5 + p * 0.25); this.front(x, z, r * 1.25, l, 0.36 + p * 0.08); this.ring(x, z, r * 0.9, c, 0.1, 0.24, 1.6);
      this.burst(x, y + 0.1, z, [l, c, l], Math.round(9 + p * 10), 2.4 + p * 1.1, 0.5 + p * 0.1, 2.6 + p, 3, 0.016, 6.5, 6); this.chunks(x, y + 0.1, z, Math.round(3 + p * 4), 1.5 + p * 0.5, 0.06 + p * 0.012, c, 0.9 + p * 0.2, 2.8 + p * 0.5); this.smoke(x, y + 0.15, z, Math.round(2 + p * 3), r * 0.7, soot, 0.35, 1.2 + p * 0.3, 0.5);
      this.scorch(x, z, r * 0.75, c); if (p >= 0.8) this.wave(x, y + 0.1, z, clamp(p * 0.55, 0.3, 1.6), r * 0.3, 0.38 + p * 0.06); this.jolt(p * 0.14);
    }
    /** What a blow of each kind of light leaves where it lands. */
    splash(k, x, y, z, r, big) {
      const [c, l] = shotC(k), hx = v => '#' + v.map(q => Math.round(q * 255).toString(16).padStart(2, '0')).join(''), H = hx(c), P = hx(l);
      if (k === 'mortier') { this.explode(x, y, z, r, H, '#ffd0a0', big ? 1.7 : 1); return; }
      if (k === 'cracheur') { this.fire(x, 0.18, z, 4, r * 0.6, H, 0.42, 0.7); this.front(x, z, r, H, 0.26, 1.6); this.lit(x, 0.5, z, r * 3, H, 4, 0.25); return; }
      if (k === 'geyser') { this.flare(x, 0.15, z, r * 1.2, P, 0.12, 5); this.lit(x, 0.5, z, r * 4, H, 8, 0.4); this.front(x, z, r * 1.2, H, 0.42, 3.2); this.ring(x, z, r * 0.8, P, 0.08, 0.28, 2.4); this.column(x, z, H, r * 0.3, 1.3, 0.34, 2); this.burst(x, 0.1, z, [P, H], 20, 1.6, 0.65, 4.4, 3, 0.017, 8, 5); this.smoke(x, 0.12, z, 4, r * 0.7, '#6f93c8', 0.6, 0.8, 0.28); this.wave(x, 0.1, z, 0.5, r * 0.3, 0.4); this.jolt(0.08); return; }
      if (k === 'catapulte' || k === 'rocco') { this.flare(x, 0.1, z, r * 0.9, P, 0.1, 4); this.lit(x, 0.45, z, r * 3.6, H, 6, 0.35); this.front(x, z, r * 1.2, H, 0.4, 2.6); this.ring(x, z, r * 0.66, P, 0.12, 0.3, 1.4); this.chunks(x, 0.1, z, 9, 1.5, 0.075, H, 0.9, 3.6); this.burst(x, 0.08, z, [H, P], 12, 2.4, 0.45, 2, 3, 0.015, 6, 4); this.smoke(x, 0.1, z, 6, r * 0.62, '#6e6456', 0.95, 0.9, 0.4); this.scorch(x, z, r * 0.6, H); this.wave(x, 0.05, z, 0.55, r * 0.3, 0.4); this.jolt(0.13); return; }
      if (k === 'bobine') { this.flare(x, 0.2, z, r * 1.2, P, 0.12, 6); this.lit(x, 0.5, z, r * 4, H, 8, 0.3); this.front(x, z, r * 1.1, H, 0.3, 3); for (let i = 0; i < 5; i++) { const a = i * 1.257 + R(), q = r * (0.6 + R() * 0.5); this.bolt([x, 0.12, z], [x + Math.cos(a) * q, 0.05, z + Math.sin(a) * q], 0.2, 0.014, H, 4); } this.burst(x, 0.2, z, [P, H], 10, 2.4, 0.3, 1.8, 3, 0.014, 3, 6); this.scorch(x, z, r * 0.4, H); return; }
      this.flare(x, 0.2, z, r, P, 0.1, 4); this.front(x, z, r, H, 0.32, 2.2); this.lit(x, 0.4, z, r * 3, H, 4.5, 0.28); this.burst(x, 0.2, z, [P, H], 12, 1.8, 0.45, 2.4, 3, 0.015, 5, 4);
    }
    /** An enemy ends: each kind its own way. b: 1 small, 2 big, 3 boss. */
    end(ev, x, z, b) {
      const E = TD.ELEMENTS[ev.el], r = ev.r * U, y = r + 0.04, k = b > 1 ? 1 : 0.55;
      this.flare(x, y, z, r * (b > 1 ? 4 : 3), E.l, 0.12, 5); this.lit(x, y + 0.3, z, 1 + r * 5, E.c, 3 + b * 3, 0.32); this.front(x, z, r * (b > 1 ? 4.4 : 3), E.c, 0.34, 2.2);
      if (ev.el === 'feu') { this.fire(x, y, z, b > 1 ? 7 : 3, r * 1.25, E.c, 0.5 + b * 0.1, 0.8); this.chunks(x, y, z, 3 + b * 4, 1.7, 0.05 + r * 0.1, E.c, 0.9, 3); this.smoke(x, y, z, 1 + b * 2, r * 1.3, '#2c2a30', 0.4, 1.1); if (b > 1) this.scorch(x, z, r * 1.6, E.c); }
      else if (ev.el === 'glace') { this.chunks(x, y, z, 6 + b * 6, 2, 0.09 + r * 0.16, E.c, 0.85, 3, true); this.smoke(x, y * 0.6, z, 2 + b * 2, r * 1.5, '#86b4d0', 0.7, 0.9, 0.26); this.burst(x, y, z, [E.l, '#ffffff'], 6 + b * 6, 1.9, 0.45, 2.2, 3, 0.012, 5, 5); }
      else if (ev.el === 'vent') { for (let i = 0; i < 5 + b * 5; i++) { const a = R() * 6.28, q = r * (0.8 + R()), T = 0.4 + R() * 0.3; this.parts.push({ x: x + Math.cos(a) * q, y: y * (0.4 + R()), z: z + Math.sin(a) * q, vx: -Math.sin(a) * 3.2, vz: Math.cos(a) * 3.2, vy: 0.6 + R(), t: T, T, c: col(i % 2 ? E.c : E.l), s: 0.018, k: 3, g: -0.5, add: 1, a: 4, long: 1.8 }); } this.ring(x, z, r * 2.6, E.l, 0.05, 0.4, 2, y); this.smoke(x, y, z, 2, r, '#5f9c86', 0.9, 0.6, 0.2); }
      else { for (let i = 0; i < 2 + b * 2; i++) { const a = R() * 6.28, q = r * 3 + 0.2; this.bolt([x, y, z], [x + Math.cos(a) * q, y * R() * 2, z + Math.sin(a) * q], 0.17, 0.016, E.c, 5); } this.burst(x, y, z, [E.l, E.c], 6 + b * 6, 2.8, 0.35, 2.2, 3, 0.013, 4, 6); }
      if (b > 1) { this.wave(x, y, z, 0.6 * k + 0.2, r, 0.45); this.jolt(0.14); this.hold = 0.04; }
      if (b > 2) { this.hold = 0.09; this.slow = 0.95; this.white = 0.5; this.jolt(0.75); this.wave(x, y, z, 2.2, 0.5, 0.95); this.explode(x, 0.45, z, 1.5, E.c, E.l, 2.6); this.column(x, z, E.l, 0.5, 7, 1.1, 5); this.front(x, z, 4.6, E.l, 0.9, 3.4); for (let i = 0; i < 6; i++) setTimeout(() => { if (this.w) { const a = R() * 6.28, q = 0.3 + R() * 0.7; this.explode(x + Math.cos(a) * q, 0.2 + R() * 0.5, z + Math.sin(a) * q, 0.55, E.c, E.l, 0.9); } }, 110 + i * 120); }
    }
    react(ev) {
      const X = ev.x, Y = ev.y, x = X * U, z = Y * U, el = TD.ELEMENTS[ev.el], hz = z + 0.05;
      switch (ev.k) {
        case 'hit': { const p = this.track.get(ev.id), dx = ev.x - ev.fx, dz = ev.y - ev.fy, l = Math.hypot(dx, dz) || 1, HEAVY = { mortier: 1, catapulte: 1.2, geyser: 0.8, cracheur: 0.18, lance: 0.22, fronde: 0.4, arbalete: 0.35, bobine: 0.3, rocco: 0.9, lilou: 0.3, mira: 0.35, ulule: 0.5, pepin: 0.7 }[ev.by] || 0; if (p && HEAVY) { const k = HEAVY * (p.boss ? 0.15 : p.big ? 0.5 : 1); p.sx = clamp((p.sx || 0) + dx / l * k * 1.5, -1.6, 1.6); p.sz = clamp((p.sz || 0) + dz / l * k * 1.5, -1.6, 1.6); if (HEAVY > 0.7) p.vy = Math.max(p.vy || 0, 2.2 * k); p.kx = dx / l; p.kz = dz / l; }
          if (this.t - (p && p.pow || -1) > 0.06) { if (p) p.pow = this.t; const [c, w] = shotC(ev.by), q = 0.11 + Math.min(0.14, HEAVY * 0.12), hy = p && p.h ? Math.min(p.h * 0.55, 0.6) : 0.28; this.flashes.push({ x: x - dx / l * 0.1, y: hy, z: hz, r: q * (ev.strong ? 2.6 : 1.7), c, t: 0.1, T: 0.1, a: ev.strong ? 4 : 2.2, star: ev.strong }); if (this.parts.length < this.room) for (let i = 0; i < (ev.strong ? 5 : 2); i++) this.parts.push({ x: x - dx / l * 0.08, y: hy, z: hz, vx: -dx / l * 1.2 + spread(2.6), vz: -dz / l * 1.2 + spread(2.6), vy: 0.6 + R() * 1.8, t: 0.26, T: 0.26, c: i % 2 ? w : c, s: 0.012, k: 3, g: 6, add: 1, a: 4 }); }
          if (ev.armor && R() < 0.3) { this.burst(x, 0.4, hz, ['#c8d4e8'], 2, 1.6, 0.2, 1, 3, 0.012, 2, 3); if (R() < 0.05) this.label(ev.boss ? 'Résiste' : 'Blindé', X, Y, 0.8, '#aab6cc'); } break; }
        case 'kill': { const b = ev.r > 40 ? 3 : ev.r > 25 ? 2 : 1; this.end(ev, x, z, b); this.label('+' + ev.gain, X, Y, ev.r * U * 2, '#ffd98c'); if (ev.gold) { this.burst(x, 0.3, z, ['#ffcf4a', '#fff0b8'], 34, 2.4, 1, 5, 3, 0.018, 6, 6); this.column(x, z, '#ffcf4a', 0.22, 2.4, 0.7, 4); this.label('Doré', X, Y, 0.9, '#ffd98c', true); } break; }
        case 'blast': this.splash(ev.tower, x, 0.06, z, ev.r * U, ev.r > 85); break;
        case 'fire': { const t = ev.tower, h = TD.muzzle(t, ev.lvl) * TS, ux = Math.cos(ev.ang), uz = Math.sin(ev.ang), [c, w] = shotC(t), d = { geyser: 0.2, bobine: 0, mortier: 0.16, catapulte: -9, rocco: -9, pepin: 0 }[t] ?? 0.3; if (d < -1) break; const gx = x + ux * d, gz = z + uz * d, gy = h, big = t === 'mortier' ? 2 : t === 'geyser' ? 1.5 : 1;
          this.flashes.push({ x: gx, y: gy, z: gz, r: 0.2 * big + (ev.lvl || 1) * 0.02, c, t: 0.09, T: 0.09, a: 4.5, star: true }); this.lights.push({ x: gx, y: gy + 0.1, z: gz, r: 1.1 * big, c, k: 2.2 * big, t: 0.1, T: 0.1 }); if (this.lights.length > 20) this.lights.shift(); for (let i = 0; i < 2 * big; i++) if (this.parts.length < this.room) this.parts.push({ x: gx, y: gy, z: gz, vx: ux * 2.8 + spread(1.6), vy: 0.3 + R(), vz: uz * 2.8 + spread(1.6), t: 0.16, T: 0.16, c: i % 2 ? w : c, s: 0.011, k: 3, g: 4, add: 1, a: 4 });
          if (t === 'mortier') { this.smoke(gx, gy, gz, 3, 0.2, '#4c4a52', 0.3, 0.8, 0.4); this.jolt(0.04); } break; }
        case 'leak': this.jolt(0.55); this.red = 0.6; this.wave(x, 0.6, z, 1.1, 0.3, 0.5); this.burst(x, 0.6, z, ['#ff5a5a', '#ffffff'], 26, 2.8, 0.7, 3, 3, 0.018, 5, 6); this.front(x, z, 1.7, '#ff4a4a', 0.5, 3); this.lit(x, 0.8, z, 3.5, '#ff3030', 9, 0.5); this.label('-' + ev.n, X, Y, 1.4, '#ff6a6a', true); break;
        case 'build': { const c = ev.hero ? TD.heroC(ev.tower) : TD.famC(TD.TOWERS[ev.tower].contre)[0]; this.front(x, z, 0.8, c, 0.4, 2.4); this.lit(x, 0.4, z, 2, c, 6, 0.4); this.burst(x, 0.05, z, [c, '#ffffff'], 14, 1.2, 0.45, 1.8, 3, 0.012, 3, 4); this.smoke(x, 0.05, z, 4, 0.28, '#6b7280', 0.8, 0.6, 0.25); if (ev.hero) { this.column(x, z, c, 0.34, 3.4, 0.7, 3.4); this.wave(x, 0.4, z, 0.7, 0.2, 0.5); this.label(TD.HEROES[ev.tower].nom, X, Y, 1.25, '#ffffff', true); } break; }
        case 'upgrade': { const c = TD.famC(TD.TOWERS[ev.who].contre)[0], s = ev.spec != null; this.column(x, z, c, s ? 0.34 : 0.2, s ? 3.6 : 1.9, 0.6, s ? 4.5 : 3); this.front(x, z, s ? 1.4 : 0.8, c, 0.45, 2.6); this.lit(x, 0.6, z, s ? 3 : 2, c, s ? 12 : 7, 0.5); this.burst(x, 0.2, z, [c, '#ffffff'], s ? 26 : 14, 1.4, 0.7, 3.6, 3, 0.014, 3, 5); this.label(ev.top ? 'Maîtrise' : s ? 'Évolution' : 'Niveau ' + ev.lvl, X, Y, 1.0, '#ffffff', true); if (s) this.wave(x, 0.3, z, 0.8, 0.2, 0.5); break; }
        case 'heroUp': { const c = TD.heroC(this.sim.hero.k); this.column(x, z, c, 0.24, 2.4, 0.6, 3); this.front(x, z, 1, c, 0.4, 2.2); this.label('Niveau ' + ev.lvl, X, Y, 1.2, '#ffffff', true); break; }
        case 'coins': this.burst(x, 0.5, z, ['#ffcf4a', '#fff0b8'], 16, 1, 0.8, 3.6, 3, 0.014, 5, 5); this.label('+' + ev.n, X, Y, 1.2, '#ffd98c', true); break;
        case 'hero': { const c = TD.heroC(ev.hero), [w, h] = this.size; this.jolt(ev.hero === 'rocco' ? 0.55 : 0.2); this.column(x, z, c, 0.42, 4.6, 0.8, 5); this.lit(x, 1, z, 5, c, 14, 0.7); this.wave(x, 0.3, z, 1.6, 0.3, 0.9); this.label(TD.HEROES[ev.hero].power.nom, X, Y, 1.6, '#ffffff', true);
          if (ev.hero === 'rocco') { this.hold = 0.07; for (const [q, T, a] of [[1, 0.6, 3.4], [0.72, 0.44, 2.6], [0.42, 0.3, 2]]) this.front(x, z, ev.r * U * q, c, T, a); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, q = 0.6 + (i % 3) * 0.7, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; this.smoke(X, 0.06, Z, 1, 0.34, '#6e6456', 0.8, 0.9); this.chunks(X, 0.08, Z, 2, 1.1, 0.07, c, 0.8, 3.6); } this.scorch(x, z, 1, c); }
          else if (ev.hero === 'ulule') { this.tintFlash = rgb(c); this.white = 0.22; for (let i = 0; i < 34; i++) { const a = R() * w, b = R() * h, l = 0.9 + R() * 1.6; this.beams.push({ a: [a, 0.3 + R() * 0.7, b], b: [a - l, 0.3 + R() * 0.7, b + 0.1], w: 0.014, c: col(c), t: 0.3 + R() * 0.4, T: 0.7, k: 3 }); } this.front(x, z, 7, c, 0.9, 2); }
          else if (ev.hero === 'lilou') { this.tintFlash = rgb(c); this.white = 0.2; for (const q of [2, 3.6, 5.4]) this.ring(x, z, q, c, 0.05, 0.5 + q * 0.1, 3); }
          else if (ev.hero === 'pepin') { this.tintFlash = rgb(c); this.white = 0.2; for (let i = 0; i < 46; i++) this.parts.push({ x: R() * w, y: 2.6 + R() * 2.4, z: R() * h, vx: 0, vy: -1.5, vz: 0, t: 1.2, T: 1.2, c: col(i % 3 ? '#ffcf4a' : '#fff0b8'), s: 0.014, k: 3, g: 5, add: 1, a: 4 }); }
          else this.burst(x, 0.8, z, ['#ffffff', c], 30, 2.6, 0.5, 3, 3, 0.016, 1, 6); break; }
        case 'rebirth': this.jolt(0.5); this.white = 0.2; this.explode(x, 0.4, z, 1, '#ff6a1a', '#ffd9a0', 2); this.column(x, z, '#ff8a3a', 0.5, 6, 1.1, 5); this.label('Renaissance', X, Y, 1.4, '#ffb882', true); break;
        case 'phase': this.jolt(0.4); this.explode(x, 0.5, z, 0.9, el.c, el.l, 1.6); this.column(x, z, el.l, 0.5, 6, 0.9, 5); this.front(x, z, 3, el.c, 0.7, 3); this.label(el.nom, X, Y, 1.6, el.l, true); break;
        case 'boom': this.white = 0.32; this.explode(x, 0.1, z, 1.15, '#ff6a24', '#ffe0b8', 2.6); this.wave(x, 0.2, z, 2, 0.4, 0.8); this.front(x, z, 2.6, '#ffb070', 0.7, 3.4); this.jolt(0.8); break;
        case 'spell': if (ev.spell !== 'meteore') { const c = ev.spell === 'sablier' ? '#8fdcff' : '#ffd24a', [w, h] = this.size; this.tintFlash = rgb(c); this.white = 0.26; this.front(w / 2, h / 2, 8, c, 0.9, 2.6); this.wave(w / 2, 0, h / 2, 1.6, 0.6, 1); } break;
        case 'react': { const Q = TD.REACTIONS[ev.id]; this.front(x, z, ev.r * U * 1.1, Q.c, 0.34, 2.6); this.flare(x, 0.3, hz, 0.7, Q.c, 0.14, 4); this.lit(x, 0.5, hz, 2.2, Q.c, 6, 0.3); this.burst(x, 0.3, hz, [Q.c, '#ffffff'], 9, 2, 0.4, 2, 3, 0.013, 4, 5); if (ev.id === 'braise+eau') { this.smoke(x, 0.2, hz, 6, 0.5, '#a8b4c4', 0.8, 0.9, 0.35); this.wave(x, 0.2, z, 0.5, 0.2, 0.35); } if (this.t - (this.said || -1) > 0.5) { this.said = this.t; this.label(Q.nom, X, Y, 0.75, '#ffffff', true); } break; }
        case 'dig': { const p = this.track.get(ev.id); if (p && ev.out) p.vy = 3.2; this.chunks(x, 0, z, ev.out ? 8 : 4, 1.2, 0.05, '#ff6a1a', 0.6, 2.8); this.smoke(x, 0, z, ev.out ? 5 : 3, 0.28, '#4c4448', 0.6, 0.7); this.front(x, z, 0.5, '#ff6a1a', 0.3, 1.8); break; }
        case 'cover': this.flashes.push({ x, y: 0.3, z, r: 0.3, c: col('#9fe4ff'), t: 0.12, T: 0.12, a: 2 }); this.beams.push({ a: [x, 0.3, z], b: [ev.x2 * U, 0.4, ev.y2 * U], w: 0.012, c: col('#9fe4ff'), t: 0.12, T: 0.12, k: 3 }); break;
        case 'steal': this.jolt(0.2); this.burst(x, 0.4, z, ['#ffcf4a', '#fff0b8'], 22, 1.8, 0.8, 3.6, 3, 0.015, 5, 5); this.label('-' + ev.n + ' pièces', X, Y, 1.2, '#ffb84a', true); break;
        case 'down': this.burst(x, 0.3, z, ['#dcc6ff', '#9a62ff'], 12, 1.8, 0.4, 2.2, 3, 0.013, 4, 5); break;
        case 'up': this.front(x, z, 0.8, '#b48cff', 0.4, 2.6); this.label('Relevé', X, Y, 0.7, '#dcc6ff'); break;
        case 'gift': { const sim = this.sim, q = sim.roads[0].at(sim.roads[0].len), cx = q.x * U, cz = q.y * U, H = '#a8dcff'; this.column(cx, cz, H, 0.5, 5, 1, 5); this.front(cx, cz, 3, H, 0.8, 3); this.lit(cx, 1, cz, 5, H, 14, 0.7); this.wave(cx, 0.6, cz, 1.4, 0.3, 0.9); for (const o of sim.towers) { this.front(o.x * U, o.y * U, 0.7, H, 0.6, 2); this.column(o.x * U, o.y * U, H, 0.1, 1.5, 0.7, 2.4); } break; }
        case 'fierce': if (ev.won) { this.tintFlash = [1, 0.8, 0.35]; this.white = 0.2; const [w, h] = this.size; for (let i = 0; i < 40; i++) this.parts.push({ x: R() * w, y: 2.6 + R() * 2.4, z: R() * h, vx: 0, vy: -1.5, vz: 0, t: 1.2, T: 1.2, c: col('#ffcf4a'), s: 0.014, k: 3, g: 5, add: 1, a: 4 }); } break;
        case 'bub': this.ring(x, z, 0.4, '#45f0e0', 0.1, 0.3, 2, 0.3); break;
        case 'pop': this.front(x, z, ev.r * U, '#45f0e0', 0.35, 2.8); this.flare(x, 0.4, z, 0.6, '#c8fff8', 0.1, 4); this.lit(x, 0.5, z, 2.4, '#45f0e0', 7, 0.3); this.burst(x, 0.4, z, ['#ffffff', '#45f0e0'], 16, 2.4, 0.4, 2, 3, 0.013, 4, 5); this.wave(x, 0.3, z, 0.4, 0.15, 0.35); break;
        case 'pair': this.front(x, z, 1.2, '#b48cff', 0.45, 3); this.label('Doublé', X, Y, 0.9, '#dcc6ff', true); break;
        case 'dodge': if (R() < 0.4) this.label('Esquive', X, Y, 0.6, '#b8ffe0'); break;
        case 'bare': this.label('Coque brisée', X, Y, 0.8, '#ffffff', true); this.chunks(x, 0.3, z, 12, 2, 0.12, el.c, 0.9, 3, true); this.wave(x, 0.3, z, 0.5, 0.2, 0.4); break;
        case 'break': this.chunks(x, 0.35, hz, 14, 2.2, 0.1, '#9fe4ff', 0.8, 3, true); this.flare(x, 0.35, hz, 0.9, '#e6f8ff', 0.12, 4); this.front(x, z, 1, '#9fe4ff', 0.35, 2.4); break;
        case 'blink': { const x2 = ev.x2 * U, z2 = ev.y2 * U; this.bolt([x, 0.2, z], [x2, 0.2, z2], 0.22, 0.02, '#9a62ff', 5); this.flare(x2, 0.2, z2, 0.4, '#dcc6ff', 0.12, 4); this.burst(x, 0.2, z, ['#dcc6ff', '#9a62ff'], 5, 1.4, 0.25, 1, 3, 0.012, 2, 4); break; }
        case 'heal': this.ring(x, z, ev.r * U, '#36f0a0', 0.05, 0.7, 2.4); this.burst(x, 0.2, z, ['#36f0a0', '#c4ffe4'], 12, 1.3, 0.7, 1.4, 1, 0.05, -1, 1.6); break;
        case 'shock': { const h = ev.y < 0 ? 6 : 0.5; this.bolt([x, h, ev.y < 0 ? ev.y2 * U - 0.4 : z], [ev.x2 * U, 0.5, ev.y2 * U], 0.3, 0.04, '#b48cff', 6, 0.4); this.flare(ev.x2 * U, 0.5, ev.y2 * U, 0.9, '#dcc6ff', 0.2, 5); this.lit(ev.x2 * U, 0.8, ev.y2 * U, 3, '#9a62ff', 9, 0.35); break; }
        case 'arc': this.bolt([x, 0.25, z], [ev.x2 * U, 0.25, ev.y2 * U], 0.16, 0.018, '#ff7ac0', 5, 0.2); break;
        case 'crit': this.label('×4', X, Y, 0.7, '#ffce7a', true); this.flare(x, 0.3, z, 0.6, '#ffe0a0', 0.12, 5); break;
        case 'sell': this.burst(x, 0.3, z, ['#ffcf4a', '#fff0b8'], 14, 1.1, 0.6, 3, 3, 0.013, 4, 4); this.front(x, z, 0.6, '#ffcf4a', 0.35, 1.8); this.smoke(x, 0.1, z, 4, 0.3); break;
        case 'win': this.won = 0; break;
        case 'evt': this.reactEvent(ev, x, z, X, Y); break;
        default: if (this.reactMore) this.reactMore(ev, x, z);
      }
    }
    /** What the world has just done of its own. */
    reactEvent(ev, x, z, X, Y) {
      const gold = ['#ffcf4a', '#fff0b8'], ice = ['#9fe4ff', '#ffffff'];
      switch (ev.what) {
        case 'attrape': this.burst(x, 0.7, z, gold, 26, 2, 0.7, 2.4, 3, 0.015, 3, 6); this.flare(x, 0.7, z, 0.9, '#fff0b8', 0.2, 5); this.lit(x, 0.8, z, 3, '#ffcf4a', 7, 0.4); this.label('+' + ev.n, X, Y, 1.1, '#ffd98c', true); break;
        case 'cueille': this.chunks(x, 0.3, z, 14, 1.6, 0.1, '#ffb84a', 0.8, 3, true); this.flare(x, 0.3, z, 0.8, '#ffe8b0', 0.16, 5); this.lit(x, 0.5, z, 2.6, '#ffb84a', 7, 0.4); this.label('+' + ev.n, X, Y, 0.9, '#ffd98c', true); break;
        case 'pourri': this.smoke(x, 0.15, z, 5, 0.32, '#4a4a50', 0.4, 0.9); this.label('Éteint', X, Y, 0.7, '#8c94a4'); break;
        case 'mur': this.front(x, z, 0.7, '#ffcf4a', 0.5, 2.2); break;
        case 'pret': this.front(x, z, 0.9, '#ff9a5a', 0.5, 2.4); this.jolt(0.1); break;
        case 'aspire': this.jolt(0.25); this.wave(x, 0, z, -1.2, 0.5, 0.9); this.front(x, z, 2.4, '#48e8cc', 0.6, 3); this.lit(x, 0.5, z, 4, '#48e8cc', 9, 0.6); this.label('Singularité', X, Y, 1.2, '#c8fff6', true); break;
        case 'roule': this.jolt(0.35); this.front(x, z, 1.4, '#ff8a4a', 0.5, 3); this.smoke(x, 0.1, z, 6, 0.5, '#6e6058', 1, 0.8); break;
        case 'choc': this.jolt(0.2); this.flare(x, 0.3, z, 0.7, '#ffc89a', 0.12, 4); this.chunks(x, 0.25, z, 6, 2, 0.07, '#ff8a4a', 0.7, 3); break;
        case 'casse': this.explode(x, 0.2, z, 0.8, '#ff8a4a', '#ffe0c0', 1.6); break;
        case 'gel': this.chunks(x, 0.6, z, 10, 1.4, 0.09, '#9fe4ff', 0.7, 2, true); this.front(x, z, 1, '#9fe4ff', 0.45, 3); this.lit(x, 0.6, z, 2.6, '#62d8ff', 8, 0.4); break;
        case 'fele': this.jolt(0.1); this.chunks(x, 0.5, z, 8, 2, 0.08, '#9fe4ff', 0.6, 2.6, true); this.flare(x, 0.45, z + 0.2, 0.6, '#ffffff', 0.12, 4); break;
        case 'libre': this.jolt(0.2); this.chunks(x, 0.5, z, 20, 2.6, 0.11, '#9fe4ff', 0.9, 3.4, true); this.front(x, z, 1.3, '#e6f8ff', 0.45, 3); this.wave(x, 0.4, z, 0.6, 0.2, 0.4); this.label('Libre', X, Y, 1.1, '#d4f6ff', true); break;
        case 'vise': this.ring(x, z, 0.9, '#b48cff', 0.06, 0.4, 3); break;
        case 'charge': this.jolt(0.35); this.white = 0.22; for (let i = 0; i < 3; i++) this.bolt([x + (i - 1) * 0.5, 7, z - 0.6], [x, 0.5, z], 0.36, 0.05, i % 2 ? '#ffffff' : '#b48cff', 7, 0.5); this.flare(x, 0.5, z, 1.6, '#ffffff', 0.25, 7); this.lit(x, 1, z, 5, '#a88cff', 14, 0.5); this.front(x, z, 1.6, '#b48cff', 0.5, 3.4); this.wave(x, 0.4, z, 1, 0.3, 0.5); this.label('Surtension', X, Y, 1.2, '#dcc6ff', true); break;
        case 'plein': this.jolt(0.25); this.front(x, z, 1.2, '#ff5a24', 0.6, 3); this.burst(x, 0.2, z, ['#ffb48a', '#ff5a24'], 18, 1, 0.9, 4, 3, 0.016, 5, 6); break;
        case 'eruption': this.explode(x, 0.1, z, 0.9, '#ff5a24', '#ffd9b0', 2.2); this.column(x, z, '#ff6a2c', 0.45, 7, 1, 6); this.label('Pluie de feu', X, Y, 1.4, '#ffb48a', true); break;
        case 'crache': { const a = ev.x2 * U, b = ev.y2 * U; this.beams.push({ a: [x, 0.3, z], b: [a, 0.6, b], w: 0.05, c: col('#ff6a2c'), t: 0.4, T: 0.4, k: 5 }); this.explode(a, 0.35, b, 0.5, '#ff5a24', '#ffd9b0', 0.9); break; }
      }
    }
    // ---- What the world does of its own
    drawEvent(sim, dt, Q) {
      const k = sim.evK, v = sim.ev, t = this.t, at = sim.evAt.map(q => [q[0] * U, q[1] * U]), E = this.E; if (!k) return;
      if (k === 'papillon' && v.fly && v.fly.x != null) { const f = v.fly, x = f.x * U, z = f.y * U, y = 0.75 + Math.sin(t * 5) * 0.07; E.add(this.prop('papillon'), { x, y, z, t, s: 1.5 }); Q(1, x, y, z, 0.7, [1, 0.8, 0.3], 1.4); Q(5, x, y, z, 0.5, [1, 0.94, 0.7], 1.6); this.lamp(x, y, z, 2, [1, 0.8, 0.3], 1.6); if (R() < 0.6) this.parts.push({ x, y, z, vx: spread(0.3), vy: -0.2, vz: spread(0.3), t: 0.8, T: 0.8, c: [1, 0.85, 0.4], s: 0.05, k: 1, g: 0, add: 1, a: 1.6 }); }
      if (k === 'tourbillon') { const [x, z] = at[0], y = this.w.low + 0.09, on = v.left > 0, sleep = v.wait && !on, r = on ? 0.8 : sleep ? 0.34 : 0.56 + Math.sin(t * 3) * 0.02, c = [0.28, 0.91, 0.8], a = sleep ? 0.5 : 1.6; Q(10, x, y, z, r * 0.7, [0.01, 0.02, 0.03], 0.92, 0, { flat: true, k: 0.35 }); for (let i = 0; i < 3; i++) Q(2, x, y + 0.01 + i * 0.02, z, r * (1 - i * 0.22), c, a * (1 - i * 0.2), 1, { flat: true, k: 0.05 }); if (!sleep) { this.lamp(x, 0.5, z, on ? 4 : 1.8, c, on ? 5 : 1.4); if (!on) E.add(this.prop('perle'), { x, y: Math.sin(t * 2) * 0.03, z, t }); }
        if (on) { const G = sim.evD.r * U; E.add(this.prop('perle'), { x, y: 0.1, z, t: t * 3, s: 1.5 }); for (let i = 0; i < 4; i++) { const f = 1 - ((t * 0.9 + i / 4) % 1); Q(2, x, y, z, 0.3 + G * f, c, (1 - f) * 1.6, 1, { flat: true, k: 0.03 }); } for (let i = 0; i < 26; i++) { const f = 1 - ((t * 0.8 + i * 0.37) % 1), q = i * 2.4 + (1 - f) * 5, q2 = q + 0.16; Q(8, x + Math.cos(q) * G * f, y + 0.12 + (1 - f) * 0.4, z + Math.sin(q) * G * f, 0.014, c, 1.8 * (1 - f), 1, { to: [x + Math.cos(q2) * G * f * 0.94, y + 0.12 + (1 - f) * 0.4, z + Math.sin(q2) * G * f * 0.94] }); } } }
      if (k === 'rocher') { const [x, z] = at[0]; E.add(this.prop('nid'), { x, z }); if (!v.wait) { const p = sim.active ? 0.5 + 0.5 * Math.sin(t * 6) : 0; E.add(this.prop('roc'), { x, y: 0.46 + Math.sin(t * 1.4) * 0.02, z, yaw: t * 0.4, flash: p * 0.12 }); this.lamp(x, 0.6, z, 1.8, [1, 0.5, 0.25], 1 + p * 2); }
        if (v.d != null) { const r = sim.roads[0], q = r.at(v.d - 6), x1 = v.x * U, z1 = v.y * U; E.add(this.prop('roc'), { x: x1, y: 0.33 + this.w.low + Math.abs(Math.sin(v.d * 0.045)) * 0.05, z: z1, yaw: -Math.atan2(q.y - v.y, q.x - v.x), pitch: v.d * U / 0.33, s: 1.1 }); this.lamp(x1, 0.6, z1, 2.6, [1, 0.5, 0.25], 5); if (R() < 0.4) this.smoke(x1, 0.05, z1, 1, 0.4, '#6e6058', 0.4, 0.6); if (R() < 0.8) this.burst(x1, 0.06, z1, ['#ff8a4a', '#ffe0c0'], 1, 1.4, 0.4, 2, 3, 0.012, 6, 5); this.shake = Math.max(this.shake, 0.09); } }
      if (k === 'potiron') v.age.forEach((a, i) => { const [x, z] = at[i], p = this.grown || (this.grown = {}), want = [0, 0.55, 0.85, 1.2][a]; p[i] = mix(p[i] ?? want, want, Math.min(1, dt * 5)); if (!a) E.add(this.prop('pousse'), { x, z, s: 1.2 }); if (p[i] > 0.1 && a) { const w = a === 3 ? 0.5 + 0.5 * Math.sin(t * 4 + i) : 0; E.add(this.prop('potiron'), { x, z, yaw: i * 2, s: p[i], flash: w * 0.12 }); if (a === 3) { Q(1, x, 0.3, z, 0.65, [1, 0.7, 0.25], 0.8 + w * 0.5); this.lamp(x, 0.5, z, 1.7, [1, 0.7, 0.3], 1.6 + w); } } });
      if (k === 'blizzard') for (const o of sim.towers) if (o.ice > 0 && o.stun > 0) { const x = o.x * U, z = o.y * U; E.add(this.prop('glacon'), { x, z, yaw: o.id, s: 0.85 + o.ice * 0.1, flash: o.stun < 1.5 ? 0.2 + 0.2 * Math.sin(t * 14) : 0 }); this.lamp(x, 0.6, z, 1.6, [0.4, 0.85, 1], 2); }
      if (k === 'foudre') { const o = v.mark && sim.towers.find(q => q.id === v.mark); if (o) { const x = o.x * U, z = o.y * U, f = clamp(v.left / sim.evD.warn); Q(9, x, 0.05, z, 0.46 + f * 0.3, [0.7, 0.5, 1], 1.8, 1, { flat: true, rot: t * 3 }); this.lamp(x, 1, z, 2, [0.65, 0.45, 1], 2 + 2 * Math.sin(t * 12)); if (R() < 0.35) this.bolt([x + spread(0.6), 2.4, z - 0.2], [x + spread(0.3), 0.6, z], 0.07, 0.014, '#b48cff', 4); }
        for (const q of sim.towers) if (q.over > 0) { const x = q.x * U, z = q.y * U; this.lamp(x, 0.7, z, 1.8, [0.75, 0.55, 1], 3 * clamp(q.over)); if (R() < 0.5) this.bolt([x + spread(0.7), 0.1, z + 0.25], [x + spread(0.7), 0.9, z + 0.1], 0.08, 0.014, '#b48cff', 5); } }
      if (k === 'eruption') { const [x, z] = at[0], full = v.left > 0, f = full ? 1 : v.heat / sim.evD.need; Q(7, x, 0.02, z, 0.42 + f * 0.3, [1, 0.35, 0.1], 0.5 + f, 1, { flat: true }); Q(2, x, 0.03, z, 0.5, [1, 0.45, 0.15], 0.6 + f, 1, { flat: true, k: 0.06 }); this.lamp(x, 0.4, z, 1.5 + f * 1.5, [1, 0.4, 0.12], 0.6 + f * 4); if (R() < 0.05 + f * 0.4) this.burst(x, 0.05, z, ['#ffb048', '#ff5a24'], 1, 0.5, 0.8, 1.4 + f * 2.4, 3, 0.012, 3.5, 5); if (full) { Q(8, x, 0, z, 0.1 + 0.02 * Math.sin(t * 9), [1, 0.5, 0.18], 1.6, 1, { to: [x, 1.5, z] }); if (R() < 0.3) this.fire(x, 0.1, z, 1, 0.24, '#ff5a24', 0.6, 0.2); } }
    }
    /** Lights the road a tower at x, y would reach. */
    seen(sim, x, y, R, c, a, low) { for (const L of sim.dots().sol) L.forEach((p, i) => { if (i % 3 === 0 && (p[0] - x) ** 2 + (p[1] - y) ** 2 <= R * R) this.E.quad(10, p[0] * U, low + 0.02, p[1] * U, 0.1, c, a, 1, { flat: true, k: 0.9 }); }); }

    // ---- Words, in the interface's own hand
    say(s, x, y, c, size, k, w = 700) { const g = this.g; g.font = `${w} ${Math.round(size * k)}px ${TD.FACE}`; g.strokeStyle = 'rgba(6,8,13,.72)'; g.lineWidth = 3 * k; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
    /** Between waves: how good the held place is, and the towers that see too little road. */
    views(sim, ui, at, k) {
      const g = this.g, G = ui.ghost && ui.ghost.ok ? ui.ghost : null, put = (s, X, Y, c, px, b) => { s = TD.tr(s); g.font = `${b} ${Math.round(px * k)}px ${TD.FACE}`; const w = g.measureText(s).width / 2 + 6 * k; this.say(s, clamp(X, w, this.sw - w), Y, c, px, k, b); };
      if (G && (G.mark != null || G.pad)) { const [X, Y0] = at(G.x, G.y, 1.1), Y = Math.max((G.pad ? 30 : 12) * k, Y0); if (G.mark != null) put(['Voit peu de chemin', 'Bonne vue', 'Vue excellente'][G.mark], X, Y, ['#ff9c6a', '#ffe08a', '#7dffb0'][G.mark], 13, 700); if (G.pad) put(TD.PADS[G.pad].txt, X, Y - (G.mark != null ? 17 * k : 0), '#ffffff', 15, 800); }
      if (ui.pad) { const [X, Y] = at(ui.pad.x, ui.pad.y, 0.85); g.globalAlpha = clamp(ui.pad.t * 3); put(TD.PADS[ui.pad.k].txt, X, Math.max(14 * k, Y), '#ffffff', 15, 800); g.globalAlpha = 1; }
      if (!sim.active && !sim.over) for (const t of sim.towers) if (t.last && t.last.why === 'loin' && t.poor >= TD.REPORT.twice) { const [X, Y] = at(t.x + 16, t.y, 0.85); g.strokeStyle = '#ff9c6a'; g.lineWidth = 1.6 * k; g.beginPath(); g.arc(X, Y, 6 * k, 0, 7); g.moveTo(X - 4.2 * k, Y + 4.2 * k); g.lineTo(X + 4.2 * k, Y - 4.2 * k); g.stroke(); }
    }
    /** A thin mark over each thing to touch. */
    hints(sim, at, k) {
      const v = sim.ev, L = []; if (!sim.evK || sim.over) return;
      const [p] = sim.evAt; if (sim.evK === 'rocher' && sim.active && !v.wait && v.d == null) L.push([p[0], p[1], 0.9]); if (sim.evK === 'tourbillon' && sim.active && !v.wait && !(v.left > 0)) L.push([p[0], p[1], 0.6]); if (sim.evK === 'eruption' && v.left > 0) L.push([p[0], p[1], 0.75]); if (sim.evK === 'potiron') v.age.forEach((a, i) => a === 3 && L.push([...sim.evAt[i], 0.7])); if (sim.evK === 'blizzard') for (const o of sim.towers) if (o.ice > 0 && o.stun > 0) L.push([o.x, o.y, 0.95, o.ice]);
      const g = this.g; g.lineCap = 'round'; for (const [x, y, h, n] of L) { const [X, q] = at(x, y, h), Y = q - (3 + 5 * Math.abs(Math.sin(this.t * 4))) * k; for (const [w, c] of [[5, 'rgba(6,8,13,.7)'], [2.4, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(X - 7 * k, Y - 13 * k); g.lineTo(X, Y - 6 * k); g.lineTo(X + 7 * k, Y - 13 * k); g.moveTo(X - 7 * k, Y - 5 * k); g.lineTo(X, Y + 2 * k); g.lineTo(X + 7 * k, Y - 5 * k); g.stroke(); } if (n) for (let i = 0; i < 3; i++) { g.fillStyle = i < n ? '#9fe4ff' : 'rgba(159,228,255,.25)'; g.fillRect(X + (i - 1.5) * 9 * k + 1.5 * k, Y - 21 * k, 6 * k, 3 * k); } }
      if (sim.evK === 'eruption') { const [X, Y] = at(p[0], p[1] + 34, 0); this.bar(X, Y + 5 * k, 34 * k, v.left > 0 ? v.left / sim.evD.hold : v.heat / sim.evD.need, '#ff6a3a', k); }
    }

    // ---- The frame
    draw(sim, ui = {}, dt = 1 / 60) {
      if (this.E.lost) return; if (this.dirty || this.frames++ % 40 === 0 && (this.stage.clientWidth !== this.sw || this.stage.clientHeight !== this.sh)) this.resize();
      this.sim = sim; this.t += dt; const E = this.E, W = this.w, t = this.t, still = this.still, [mw, mh] = W.size; this.teach = sim.wave <= 4; this.shake = Math.max(0, this.shake - dt); const target = this.dayOf(sim); this.day += clamp(target - this.day, -dt * 0.03, dt * 0.03); this.flow = mix(this.flow, sim.active ? 1 : 0.22, Math.min(1, dt * 2));
      const B = sim.enemies.find(e => e.def.boss); if (B && this.bossId !== B.id && B.d > 95) { this.bossId = B.id; this.bossT = 1.9; } this.bossAt = B;
      if (this.gridTick) this.gridTick(sim, dt);
      this.camUi = ui; this.camTick(sim, dt, ui); const cam = this.cam = this.pose(ui, dt, sim); if (this.shake > 0 && !still) { const a = Math.min(1, this.shake) * 0.08, o = new Float32Array(cam.vp), sx = (Math.sin(t * 71) + Math.sin(t * 47)) * a * 0.18, sy = (Math.cos(t * 83) + Math.sin(t * 59)) * a * 0.18; for (let i = 0; i < 4; i++) { o[i * 4] += sx * cam.vp[i * 4 + 3]; o[i * 4 + 1] += sy * cam.vp[i * 4 + 3]; } cam.vp = o; }
      const env = this.light(W, this.show ? (this.showDay || 0.5) : this.day, cam); E.begin();
      const Q = (...a) => E.quad(...a), low = W.low, acc = this.accNow;
      // the crystal and the gates
      const f = sim.lives / sim.maxLives, weak = f < 0.34 && !this.show, H = weak ? [1, 0.25, 0.28] : [0.5, 0.78, 1], pulse = weak ? 0.5 + 0.5 * Math.sin(t * 7) : 0.5 + 0.5 * Math.sin(t * 1.6);
      for (const [x, z] of W.ends) { E.add(this.wip.shard, { x, y: 0.26 + low + Math.sin(t * 1.6) * 0.04, z, yaw: t * 0.5, t, tint: weak ? [1.5, 0.45, 0.5] : null, flash: this.red * 0.6 }); this.lamp(x, 0.75, z, 3, H, 2.6 + pulse * 0.8); Q(1, x, 0.62, z, 1.15, H, 0.42 + pulse * 0.14); Q(8, x, 0.7, z, 0.05, H, 0.35, 1, { to: [x, 2.7, z] }); for (let i = 0; i < 5; i++) { const q = (t * 0.22 + i * 0.2) % 1, a = i * 2.4 + t * 0.6; Q(1, x + Math.cos(a) * 0.4, q * 1.7, z + Math.sin(a) * 0.4, 0.035, H, 2 * Math.sin(q * PI)); }
        if (!this.show && sim.lives < sim.maxLives) { const n = 24, on = Math.ceil(clamp(f) * n); for (let i = 0; i < n; i++) { const a = -PI / 2 + i / n * PI * 2; Q(10, x + Math.cos(a) * 0.62, 0.03, z + Math.sin(a) * 0.62, 0.026, i < on ? H : [0.2, 0.22, 0.28], i < on ? 1.8 : 0.5, 1, { flat: true, k: 0.3 }); } } }
      for (const g of W.gates) { const n = sim.active ? 1 : 0.45, c = acc; this.lamp(g.x, 0.6, g.z, 2.4, c, 1.6 + n * 2); Q(1, g.x, 0.36, g.z, 0.95, c, 0.25 + n * 0.3); for (let i = 0; i < 7; i++) { const q = (t * (0.35 + n * 0.5) + i / 7) % 1, a = i * 2.4 + t, r = 0.36 * (1 - q); Q(1, g.x + Math.sin(g.yaw) * Math.cos(a) * r, 0.36 + Math.sin(a) * r, g.z + Math.cos(g.yaw) * Math.cos(a) * r, 0.05, c, q * 2.4 * n); } }
      for (const p of W.pits.slice(0, this.level > 1 ? 0 : 3)) this.lamp(p[0], 0.12, p[1], p[2] * 1.8, W.pitC || (W.pitC = rgb(TD.LIGHTS[W.th].pit)), 1.1 + 0.25 * Math.sin(t + p[0]));
      for (const m of this.marks) { m.t -= dt; const k = clamp(m.t / m.T); Q(15, m.x, 0.014, m.z, m.r, m.c, clamp(m.t / 2) * 0.62, 0, { flat: true, k: Math.pow(k, 3), rot: m.q }); } this.marks = this.marks.filter(m => m.t > 0);
      this.skyway(sim, Q);
      for (const p of sim.pools) { const a = clamp(p.left * 2); Q(7, p.x * U, 0.03, p.y * U, p.r * U, [1, 0.35, 0.1], 1.2 * a, 1, { flat: true }); this.lamp(p.x * U, 0.3, p.y * U, p.r * U * 2.4, [1, 0.42, 0.12], 2.2 * a); if (R() < 0.2) this.burst(p.x * U + spread(p.r * U), 0.05, p.y * U + spread(p.r * U), ['#ffb048', '#ff5a24'], 1, 0.2, 0.7, 1.4, 1, 0.03, -0.4, 3); }
      this.drawEvent(sim, dt, Q); if (this.drawGrid) this.drawGrid(sim, ui, dt, Q);
      // towers
      const seenT = this.tow; for (const o of sim.towers) this.drawTower(o, ui, sim, dt, Q);
      if (seenT.size > sim.towers.length) for (const id of [...seenT.keys()]) if (!sim.towers.some(o => o.id === id)) seenT.delete(id);
      if (ui.sel) { const c = shotC(ui.sel.k)[0]; Q(6, ui.sel.x * U, 0.03, ui.sel.y * U, ui.sel.s.range * U, c, 1.1, 1, { flat: true, k: 60, rot: 0.016 }); this.seen(sim, ui.sel.x, ui.sel.y, ui.sel.s.range, c, 0.7, low); Q(2, ui.sel.x * U, 0.03, ui.sel.y * U, 0.5 + 0.02 * Math.sin(t * 5), [1, 1, 1], 1, 1, { flat: true, k: 0.05 }); }
      if (ui.pad) Q(1, ui.pad.x * U, 0.06, ui.pad.y * U, 0.62 + 0.06 * Math.sin(t * 6), col(TD.PADS[ui.pad.k].c), 1.2, 1, { flat: true });
      if (ui.mark) { const [x, y] = ui.mark; for (let i = 0; i < 2; i++) { const k = (t * 0.8 + i * 0.5) % 1; Q(2, x * U, 0.05, y * U, 0.3 + k * 0.5, [1, 1, 1], (1 - k) * 1.6, 1, { flat: true, k: 0.05 }); } Q(9, x * U, 0.05, y * U, 0.42, [1, 1, 1], 1.2, 1, { flat: true, rot: t }); }
      if (ui.ghost) { const { x, y, ok, kind, mark } = ui.ghost, c = ok ? VIEW[mark] || [0.6, 0.85, 1] : [1, 0.22, 0.25], far = (TD.TOWERS[kind] || TD.HEROES[kind]).range * (sim.padAt(x, y) === 'portee' ? TD.PADS.portee.range : 1); if (ok) this.seen(sim, x, y, far, c, 1.3, low); for (const p of sim.map.pads || []) if (!sim.towers.some(o => Math.hypot(o.x - p[0], o.y - p[1]) < 20)) Q(1, p[0] * U, 0.2, p[1] * U, 0.6 + 0.08 * Math.sin(t * 6), col(TD.PADS[p[2]].c), 1); Q(6, x * U, 0.03, y * U, far * U, c, 1.2, 1, { flat: true, k: 60, rot: 0.016 }); Q(9, x * U, 0.03, y * U, 0.46, c, 1.3, 1, { flat: true, rot: t }); this.lamp(x * U, 0.5, y * U, 1.5, c, 2); E.add(this.tower(kind, 1, null), { x: x * U, y: 0.04 + 0.02 * Math.sin(t * 5), z: y * U, s: TS * (TD.HEROES[kind] ? 1.1 : 1), t, aim: -0.6, tint: c, flash: -3 }); }
      if (ui.aim) { const r = TD.SPELLS.meteore.r * U; Q(9, ui.aim.x * U, 0.03, ui.aim.y * U, r, [1, 0.5, 0.2], 2, 1, { flat: true, rot: t * 1.5 }); Q(10, ui.aim.x * U, 0.02, ui.aim.y * U, r, [1, 0.35, 0.1], 0.3, 1, { flat: true, k: 0.9 }); }
      // enemies
      const list = sim.enemies; for (const e of list) this.drawFoe(e, sim, dt, Q);
      if (this.track.size > list.length) { const ids = new Set(list.map(e => e.id)); for (const [id, p] of this.track) if (!ids.has(id)) { this.track.delete(id); if (p.m) this.dead.push(Object.assign(p, { T: p.boss ? 1.3 : p.big ? 0.6 : 0.42, left: p.boss ? 1.3 : p.big ? 0.6 : 0.42 })); } }
      for (const p of this.dead) { p.left -= dt; const a = 1 - clamp(p.left / p.T); E.add(p.m, { x: p.x + (p.kx || 0) * a * 0.3, y: p.y + a * (p.boss ? 0.35 : 0.14), z: p.z + (p.kz || 0) * a * 0.3, yaw: p.yaw + a * 0.7, t: p.t, s: p.s * (1 + a * 0.12), tint: p.c, flash: 1.02 + a * 0.97 }); } this.dead = this.dead.filter(p => p.left > 0);
      for (const s of sim.shots) if (!s.zone || s.age >= 0) this.drawShot(s, sim, Q);
      for (const m of sim.meteors) { const k = m.t / 0.55, x = m.x * U + k * 2.2, y = 0.3 + k * 6.5, z = m.y * U - k * 0.6; E.add(this.wip.boulder, { x, y, z, yaw: t * 9, pitch: t * 7, s: 3.4, tint: [1.4, 0.4, 0.2], flash: 0.15 }); Q(1, x, y, z, 1.6, [1, 0.5, 0.15], 2.4); Q(5, x, y, z, 1.6, [1, 0.8, 0.5], 2); Q(8, x, y, z, 0.3, [1, 0.45, 0.14], 2.6, 1, { to: [x + 1.5, y + 4.2, z - 0.4] }); Q(9, m.x * U, 0.03, m.y * U, m.r * U, [1, 0.45, 0.2], 2, 1, { flat: true, rot: t * 3 }); this.fire(x, y, z, 1, 0.42, '#ff5a1c', 0.35, 0.2); this.lamp(x, y, z, 6, [1, 0.5, 0.2], 14); }
      if (sim.haste > 0) for (const o of sim.towers) { const q = (t * 1.6 + o.id * 0.37) % 1; Q(2, o.x * U, 0.05 + q * 0.8, o.y * U, 0.34 - q * 0.1, [1, 0.82, 0.3], (1 - q) * 1.8, 1, { flat: true, k: 0.05 }); }
      this.effects(sim, dt, Q); this.weather(W, Q);
      if (sim.over === 'win') { this.won = (this.won || 0) + dt; if (R() < dt * 5) { const x = R() * mw, z = R() * mh * 0.6, E1 = TD.ELEMENTS[['feu', 'glace', 'vent', 'foudre'][Math.floor(R() * 4)]], h = 1.4 + R() * 1.4; for (let i = 0; i < 44; i++) { const a = R() * 6.28, b = Math.acos(R() * 2 - 1), v = 2.4; this.parts.push({ x, y: h, z, vx: Math.sin(b) * Math.cos(a) * v, vy: Math.cos(b) * v, vz: Math.sin(b) * Math.sin(a) * v, t: 1.1, T: 1.1, c: col(i % 3 ? E1.c : '#ffffff'), s: 0.016, k: 3, g: 1.6, add: 1, a: 5 }); } this.flare(x, h, z, 2, E1.l, 0.25, 5); this.lit(x, h, z, 5, E1.c, 9, 0.5); this.wave(x, h, z, 0.5, 0.2, 0.5); } }
      this.red = Math.max(0, this.red - dt); this.white = Math.max(0, this.white - dt * 1.6); env.flash = this.red > 0 ? [0.95, 0.12, 0.16, this.red * 0.4] : [...(this.tintFlash || [1, 1, 1]), still ? this.white * 0.3 : this.white]; if (!(this.white > 0)) this.tintFlash = null;
      if (this.flown < 1 && !this.show) env.fade = clamp(this.flown * 4); if (sim.over === 'lose') env.tint = [0.78, 0.7, 0.78];
      E.render(cam, env); this.overlay(sim, ui, dt);
    }
    frames = 0;
    drawTower(o, ui, sim, dt, Q) {
      const hero = o.def.hero; let p = this.tow.get(o.id); if (!p) this.tow.set(o.id, p = { aim: -0.6, pop: this.t < 1 || sim.fx.length === 0 && sim.wave > 0 && !sim.active ? 1 : 0, up: 0, key: '', tilt: 0 });
      const key = o.lvl + '' + o.spec + !!o.top; if (p.key && p.key !== key) p.up = 1; p.key = key; p.pop = Math.min(1, p.pop + dt * 1.9); p.up = Math.max(0, p.up - dt * 2.4);
      const x = o.x * U, z = o.y * U, t = this.t, on = o.stun > 0, [c, l] = shotC(o.k); if (o.kick > 0) p.used = true; p.aim = p.used ? turn(p.aim, -o.ang, Math.min(1, dt * 16)) : p.aim + Math.sin(t * 0.7 + o.id) * dt * 0.25; const k = o.kick > 0 ? o.kick * o.kick : 0;
      const q = o.k === 'catapulte' ? -1.35 * Math.sin(Math.min(1, (o.kick || 0)) * PI * 0.5) : 0, y = this.pad(sim, o) ? 0.035 : 0, grow = 1 + p.up * 0.12;
      this.E.add(this.tower(o.k, o.lvl || 1, o.spec ?? null), { x, y, z, s: (hero ? 1.12 + (o.lvl - 1) * 0.012 : o.top ? TS * 1.16 : TS) * grow, yaw: hero ? p.aim : 0, t: on ? 0 : t * (sim.haste > 0 || o.over > 0 ? 2 : 1), aim: hero ? 0 : p.aim, tilt: q, kick: hero ? 0 : k, flash: p.pop < 1 ? -1 - p.pop * 0.98 : p.up > 0 ? p.up * 0.9 : hero && k > 0.3 ? k * 0.25 : 0, tint: on ? [0.4, 0.42, 0.55] : p.pop < 1 ? c : null });
      if (p.pop < 1) { Q(2, x, p.pop * TD.muzzle(o.k, o.lvl) * 1.7 + 0.02, z, 0.36, c, 3 * (1 - p.pop), 1, { flat: true, k: 0.08 }); this.lamp(x, 0.4, z, 1.8, c, 6 * (1 - p.pop)); }
      if (this.level < 2 && !on) Q(1, x, 0.02, z, 0.62, c, 0.16 + (o.spec != null ? 0.12 : 0) + k * 0.3, 1, { flat: true });
      if (o.top) { Q(2, x, 0.03, z, 0.5, c, 1.6, 1, { flat: true, k: 0.06 }); for (let i = 0; i < 3; i++) { const a = t * 1.1 + i * 2.094, r = 0.47; Q(1, x + Math.cos(a) * r, 0.16 + Math.sin(t * 2 + i) * 0.05, z + Math.sin(a) * r, 0.07, l, 2.4); } }
      const pd = TD.PADS[sim.padAt(o.x, o.y)]; if (pd) Q(1, x, 0.03, z, 0.62, col(pd.c), 0.5 + 0.12 * Math.sin(t * 2), 1, { flat: true }); if (o.s.guard) Q(6, x, 0.02, z, o.s.guard * U, [0.72, 0.6, 1], 0.6, 1, { flat: true, k: 40, rot: 0.012 });
      if (hero) { const ready = sim.heroCd <= 0 && sim.active; Q(1, x, 0.03, z, 0.8, c, ready ? 0.9 + 0.25 * Math.sin(t * 5) : 0.35, 1, { flat: true }); this.lamp(x, 0.6, z, 1.7, c, (ready ? 2.4 : 1.1) + k * 3); if (ready) { const f = (t * 0.7) % 1; Q(2, x, 0.03, z, 0.4 + f * 0.5, c, (1 - f) * 1.6, 1, { flat: true, k: 0.05 }); } if (o.def.aura) Q(6, x, 0.02, z, o.def.aura * U, c, 0.6, 1, { flat: true, k: 40, rot: 0.012 }); if (o.lvl > 4) { const n = o.lvl > 9 ? 5 : 3; for (let i = 0; i < n; i++) { const a = t * 1.3 + i / n * PI * 2; Q(1, x + Math.cos(a) * 0.44, 0.5 + Math.sin(t * 2 + i) * 0.08, z + Math.sin(a) * 0.44, 0.06, c, 2.6); } } }
      if (on && !(o.ice > 0) && R() < 0.35) this.bolt([x - 0.22, 0.1 + R() * 0.4, z + 0.2], [x + 0.22, 0.1 + R() * 0.4, z + 0.2], 0.07, 0.012, '#b48cff', 4);
      if (o.k === 'mortier' && o.spec === 0 && R() < 0.05) this.smoke(x, 0.7, z, 1, 0.13, '#5a5058', 0.1, 0.9, 0.3); if (o.k === 'bobine' && R() < 0.03 + k * 0.12) this.bolt([x, TD.muzzle(o.k, o.lvl), z], [x + spread(0.7), 0.1 + R() * 0.4, z + spread(0.6)], 0.08, 0.01, '#ff7ac0', 4);
    }
    pad(sim, o) { return !!sim.padAt(o.x, o.y); }
    drawFoe(e, sim, dt, Q) {
      const d = e.def, st = d.phases ? e.el : d.shell ? (e.sh > 0 ? 'coque' : 'nu') : e.under > 0 ? 'sous' : undefined, w = sim.way(e), a = w.at(e.d - 6), b = w.at(e.d + 6), yaw = -Math.atan2(b.y - a.y, b.x - a.x); let p = this.track.get(e.id); if (!p) this.track.set(e.id, p = { yaw, x: e.x * U, z: e.y * U, t: e.id });
      const c = col(TD.ELEMENTS[e.el].c), l = col(TD.ELEMENTS[e.el].l); p.c = c; p.yaw = turn(p.yaw, yaw, Math.min(1, dt * 9)); const f = Math.min(1, dt * 26); p.x = mix(p.x, e.x * U, f); p.z = mix(p.z, e.y * U, f); const fast = e.boost > 0 || (d.rage && e.hp < e.max * d.rage.under), hover = d.boss && d.fly ? SKY + 0.25 : d.fly ? SKY : (d.el === 'vent' && !d.shell) || e.k === 'phenix' || e.k === 'avatar' ? 0.14 : e.k === 'carabe' ? 0.1 : e.k === 'etincelle' || e.k === 'givrelin' ? 0.07 : 0;
      if (!(e.stun > 0)) p.t += dt * (d.boss ? 3.4 : d.r > 25 ? 5.5 : 9) * (fast ? 1.7 : 1) * (e.slowT > 0 ? 0.5 : 1) * (d.fly || hover ? 0.75 : 1);
      const low = d.fly ? 0 : this.w.low, s = (d.boss ? (e.k === 'manta' ? 1 : 1.15) : d.fly ? 1.3 : d.r > 25 ? 1.12 : d.twin ? 1.12 : 1.22) * (e.gold ? 1.15 : e.hot ? 1.1 : 1) * (d.fly ? clamp(e.d / 60, 0.05) : clamp((e.d - 38) / 30, 0.01) * clamp((sim.t - e.born) * 4 + 0.3)), y = hover + (hover ? Math.sin(p.t * 0.35) * 0.04 : 0) + low + (p.up || 0) + (p.lift = mix(p.lift || 0, e.bub > 0 ? 0.32 + Math.sin(this.t * 3 + e.id) * 0.05 : 0, Math.min(1, dt * 6))), x = p.x + (p.ox || 0), z = p.z + (p.oz || 0);
      p.big = e.r > 25; const h = Math.min(dt, 0.04); p.vy = (p.vy || 0) - 13 * h; p.up = Math.max(0, (p.up || 0) + p.vy * h); if (!p.up) p.vy = 0; p.sx = (p.sx || 0) * Math.exp(-h * 14); p.sz = (p.sz || 0) * Math.exp(-h * 14); p.ox = ((p.ox || 0) + p.sx * h) * Math.exp(-h * 5); p.oz = ((p.oz || 0) + p.sz * h) * Math.exp(-h * 5); // the shove is only drawn: the rules keep the enemy on its road
      if (e.down > 0) { const q = clamp(e.down / d.twin.for); this.E.add(this.foe(e.k), { x, y: low, z, yaw: p.yaw, pitch: 1.2, t: 0, s, tint: [0.35, 0.32, 0.5] }); Q(6, x, low + 0.1, z, 0.18 + 0.32 * q, [0.7, 0.5, 1], 1.8, 1, { flat: true, k: 12, rot: 0.1 }); p.m = this.foe(e.k); p.y = low; p.s = s; p.h = 0.4; return; }
      if (e.under > 0 && R() < 0.4) this.burst(x, low + 0.05, z, ['#ff6a1a', '#ffc080'], 1, 0.8, 0.45, 1.8, 3, 0.012, 5, 4);
      if (e.mate > e.id) { const o = sim.enemies.find(q => q.id === e.mate); if (o && !(o.down > 0) && Math.hypot(o.x - e.x, o.y - e.y) < 260) this.bolt([x, 0.24, z], [o.x * U, 0.24, o.y * U], 0.04, 0.01, '#b48cff', 3); }
      if (d.cover && !(e.stun > 0)) { const G = d.cover.r * U, k = 0.5 + 0.5 * Math.sin(this.t * 2.4 + e.id); Q(14, x, low + 0.2, z, G * 0.9, [0.45, 0.85, 1], 1.1 + k * 0.4, 1); Q(2, x, low + 0.09, z, G, [0.45, 0.85, 1], 1, 1, { flat: true, k: 0.03 }); }
      const tint = e.gold ? [2, 1.45, 0.4] : e.slowT > 0 ? [0.6, 0.9, 1.5] : e.burnT > 0 ? [1.4, 0.8, 0.6] : e.hot ? [1.35, 0.8, 0.75] : null, m = this.foe(e.k, st), sq = e.hit > 0 ? e.hit * 0.12 : 0;
      this.E.add(m, { x, y, z, yaw: p.yaw, sx: s * (1 + sq), sy: s * (1 - sq), sz: s * (1 + sq), t: p.t, tint, flash: e.hit > 0.55 ? (d.boss ? 0.16 : 0.42) : 0 }); p.m = m; p.y = y; p.s = s; p.boss = d.boss; const top = m.top * s + y; p.h = top;
      if (this.level < 2) Q(1, x, low + 0.095, z, 0.22 + e.r * U * 0.8, c, d.fly ? 0.22 : 0.4, 1, { flat: true }); if (d.fly) Q(10, x, 0.015, z, 0.16 * s, [0, 0, 0], 0.4, 0, { flat: true, k: 0.9 });
      if (d.boss) { Q(9, x, low + 0.1, z, 0.95, c, 1.3, 1, { flat: true, rot: this.t * 0.7 }); Q(1, x, y + 0.5, z, 1.5, c, 0.45); this.lamp(x, y + 0.7, z, 3.6, c, 4 + Math.sin(this.t * 5)); if (R() < 0.35) this.parts.push({ x: x + spread(0.9), y: 0.1 + R() * 0.9, z: z + spread(0.6), vx: 0, vy: 0.5 + R() * 0.5, vz: 0, t: 0.9, T: 0.9, c: R() < 0.5 ? c : l, s: 0.05, k: 1, g: -0.4, add: 1, a: 2.2 }); }
      else if (p.big && this.env.ln < 9) this.lamp(x, y + 0.4, z, 1.5, c, 1.6);
      if (e.sh > 0 && !d.shell) { const k = 0.5 + 0.5 * Math.sin(this.t * 4 + e.id), r = m.top * s * 0.72; Q(14, x, y + m.top * s * 0.5, z, r, [0.5, 0.88, 1], 1.4 + k * 0.5, 1); }
      if (e.gold) { this.lamp(x, y + 0.4, z, 1.8, [1, 0.75, 0.25], 3); if (R() < 0.4) this.parts.push({ x: x + spread(0.3), y: y + 0.2, z: z + spread(0.3), vx: 0, vy: 0.6, vz: 0, t: 0.6, T: 0.6, c: [1, 0.8, 0.3], s: 0.05, k: 5, g: 0, add: 1, a: 2 }); } if (e.boost > 0) Q(8, x, y + 0.16, z, 0.05, l, 0.8, 1, { to: [x - Math.cos(p.yaw) * 0.55, y + 0.16, z + Math.sin(p.yaw) * 0.55] });
      if (e.slowT > 0 && R() < 0.12) this.burst(x, y + 0.2, z, ['#e4fbff', '#7cc8f0'], 1, 0.35, 0.5, 0.5, 1, 0.04, 1, 2); if (e.burnT > 0 && R() < 0.4) this.parts.push({ x: x + spread(0.2), y: y + 0.2, z, vx: 0, vy: 0.9, vz: 0, t: 0.4, T: 0.4, c: R() < 0.5 ? [1, 0.4, 0.12] : [1, 0.7, 0.3], s: 0.09, k: 1, g: -1, add: 1, a: 2 });
      if (e.hot) { const G = 0.2 + e.r * U * 0.75; Q(2, x, low + 0.1, z, G, [1, 0.15, 0.1], 2.4, 1, { flat: true, k: 0.08 }); Q(6, x, low + 0.11, z, G * 1.25, [1, 0.2, 0.12], 1.8, 1, { flat: true, k: 6, rot: 0.1 }); if (R() < 0.4) this.parts.push({ x: x + spread(0.3), y: y + m.top * s * 0.6, z, vx: 0, vy: 0.9, vz: 0, t: 0.45, T: 0.45, c: [1, 0.2, 0.12], s: 0.07, k: 1, g: -1, add: 1, a: 2 }); }
      if (e.foamT > 0) for (let i = 0; i < 2; i++) { const k = (this.t * 0.9 + i * 0.5) % 1; Q(2, x, y + k * m.top * s, z, 0.2 * s, [0.27, 0.94, 0.88], (1 - k) * 1.6, 1, { flat: true, k: 0.08 }); }
      if (e.bub > 0) { const r = Math.max(0.3, m.top * s * 0.62) * (1 + (e.bub < 0.4 ? (0.4 - e.bub) * 0.5 : 0)); Q(14, x, y + m.top * s * 0.5, z, r, [0.27, 0.94, 0.88], 2.4, 1); return; }
      if (e.stun > 0) Q(9, x, top + 0.03, z, 0.17, [1, 0.9, 0.5], 2, 1, { flat: true, rot: this.t * 5 });
    }
    drawShot(s, sim, Q) {
      const M = TD.muzzle(s.k, s.t && s.t.lvl) * TS, t = this.t, [c, l] = shotC(s.k);
      if (s.zone) {
        const f = clamp(s.age / s.fly), x0 = s.x0 * U, z0 = (s.y0 + 4) * U, x1 = s.tx * U, z1 = s.ty * U, x = mix(x0, x1, f), z = mix(z0, z1, f), arc = s.k === 'geyser' ? 1.1 : 1.6, h = q => mix(M, 0.1, q) + Math.sin(q * PI) * arc, y = h(f), g = Math.max(0, f - 0.1), T = { to: [mix(x0, x1, g), h(g), mix(z0, z1, g)] };
        if (s.k === 'bobine') { this.bolt([x0, M, z0], [x1, 0.15, z1], 0.06, 0.03, '#ff7ac0', 5, 0.15); return; }
        Q(2, x1, 0.03, z1, s.splash * U * (1.15 - 0.15 * f), c, 0.9 * f, 1, { flat: true, k: 0.03 }); Q(1, x1, 0.03, z1, s.splash * U, c, 0.25 * f, 1, { flat: true });
        if (s.k === 'pepin') { this.E.add(this.wip.cube, { x, y, z, pitch: t * 11, yaw: t * 3 }); Q(1, x, y, z, 0.32, c, 1.6); Q(3, x, y, z, 0.05, c, 1.2, 1, T); return; }
        const big = (s.t && s.t.spec === 1 ? 1.4 : 1);
        if (s.k === 'geyser') { Q(8, x, y, z, 0.09, c, 1.8, 1, T); Q(0, x, y, z, 0.085, l, 2, 1); Q(1, x, y, z, 0.4, c, 1.2); }
        else { const lava = s.k === 'mortier'; this.E.add(this.wip.boulder, { x, y, z, yaw: t * 5, pitch: t * 8, s: big * (lava ? 0.9 : 1.05), tint: lava ? [1.6, 0.42, 0.25] : [1, 0.85, 0.6], flash: lava ? 0.12 : 0 }); Q(8, x, y, z, 0.075 * big, c, lava ? 2 : 1.1, 1, T); Q(1, x, y, z, 0.42 * big, c, lava ? 1.8 : 0.9); if (lava) { if (this.env.ln < 9) this.lamp(x, y, z, 2.2, c, 3); if (R() < 0.5) this.smoke(x, y, z, 1, 0.12 * big, '#4c4a52', 0.05, 0.5, 0.35); } }
        return;
      }
      const e = s.e, p = e && this.track.get(e.id), hz = p ? p.y + 0.2 : 0.2; let r = this.start.get(s); const ex = (e ? e.x : s.tx) * U, ez = (e ? e.y : s.ty) * U, sx = s.x * U, sz = s.y * U; // the rules move the shot in the plane; its height follows how far it has gone
      if (!r) this.start.set(s, r = { d: Math.hypot(ex - sx, ez - sz) + 0.01, y: s.left !== undefined && s.seen && s.seen.length > 1 ? 0.3 : M });
      const left = clamp(Math.hypot(ex - sx, ez - sz) / r.d), y = mix(hz, r.y, left), z = sz, a = Math.atan2(ez - sz, ex - sx), tail = n => ({ to: [sx - Math.cos(a) * n, y + (r.y - hz) * n * 0.25, z - Math.sin(a) * n] });
      if (s.k === 'lance') { Q(8, sx, y, z, 0.034, s.t.spec === 1 ? [0.6, 0.9, 1] : c, 2.2, 1, tail(0.3)); Q(1, sx, y, z, 0.13, c, 1.6); }
      else if (s.k === 'cracheur') { const q = s.t.spec === 0 ? [0.35, 0.65, 1] : c; Q(12, sx, y, z, 0.15, q, 1, 0.6, { k: 0.12, rot: (r.d * 7) % 5 }); Q(1, sx, y, z, 0.26, q, 1.6); Q(3, sx, y, z, 0.06, q, 1.6, 1, tail(0.26)); }
      else if (s.k === 'fronde') { Q(8, sx, y, z, s.t.spec === 1 ? 0.034 : 0.022, c, 2.4, 1, tail(0.42)); Q(1, sx, y, z, 0.12, l, 1.6); }
      else if (s.k === 'mira') { Q(8, sx, y, z, 0.026, c, 3, 1, tail(0.8)); Q(5, sx, y, z, 0.24, l, 2); }
      else if (s.k === 'lilou') { Q(2, sx, y, z, 0.13 + Math.sin(t * 12) * 0.01, c, 2.4, 1, { k: 0.12 }); Q(1, sx, y, z, 0.22, c, 1.4); }
      else if (s.k === 'ulule') { Q(1, sx, y, z, 0.24, c, 1.8); for (let i = 0; i < 3; i++) { const q = t * 14 + i * 2.1; Q(3, sx + Math.cos(q) * 0.09, y + Math.sin(q) * 0.09, z, 0.02, l, 2.4, 1, tail(0.22)); } }
      else { Q(8, sx, y, z, 0.022, c, 2.6, 1, tail(0.4)); Q(1, sx, y, z, 0.13, c, 1.6); }
    }
    start = new WeakMap();
    /** The way flyers will take. */
    skyway(sim, Q) {
      if (this.show || sim.over || sim.map.grid) return; const def = sim.active ? null : sim.waveDef(sim.wave + 1), on = def ? def.some(q => TD.ENEMIES[q[0]].fly) : sim.queue.some(q => TD.ENEMIES[q.k].fly) || sim.enemies.some(e => e.def.fly); if (!on) return;
      for (const r of new Set(sim.air)) for (let d = 40 + (this.t * 40) % 34; d < r.len - 50; d += 34) { const p = r.at(d), q = r.at(d + 12); Q(3, p.x * U, SKY, p.y * U, 0.012, [0.8, 0.9, 1], 1.1, 1, { to: [q.x * U, SKY, q.y * U] }); Q(10, p.x * U, 0.02, p.y * U, 0.03, [0, 0, 0], 0.3, 0, { flat: true, k: 0.9 }); }
    }
    effects(sim, dt, Q) {
      const E = this.E, env = this.env, end = (L, f) => { let n = 0; for (const p of L) { p.t -= dt; if (p.t > 0) { f(p, clamp(p.t / p.T)); L[n++] = p; } } L.length = n; };
      // smoke first: what shines is drawn over it
      end(this.puffs, (p, q) => { const k = 1 - q; p.x += p.vx * dt * q; p.z += p.vz * dt * q; p.y += p.vy * dt; Q(4, p.x, p.y, p.z, p.r * (0.55 + k * 0.9), p.c, p.a, 0, { k, rot: p.q }); });
      end(this.balls, (p, q) => { const k = 1 - q; p.x += p.vx * dt * q; p.z += p.vz * dt * q; p.y += p.vy * dt; Q(12, p.x, p.y, p.z, p.r * (0.6 + Math.sqrt(k) * 0.75), p.c, 1, 0.55, { k, rot: p.q }); });
      end(this.bits, (p, q) => { p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03) { p.y = 0.03; p.vy *= -0.38; p.vx *= 0.65; p.vz *= 0.65; p.w *= 0.6; } p.a += p.w * dt; p.b += p.w * 0.7 * dt; const h = p.ice ? 1 : q * q, g = 0.1; E.add(p.ice ? this.wip.ice : this.wip.frag, { x: p.x, y: p.y, z: p.z, yaw: p.a, pitch: p.b, s: p.s * (p.ice ? 1.5 : 1) * Math.min(1, q * 3), tint: p.ice ? p.c.map(v => v * 0.4) : [mix(g * 0.25, p.c[0], h), mix(g * 0.25, p.c[1], h), mix(g * 0.28, p.c[2], h)] }); });
      end(this.flashes, (f, k) => { if (f.star) { Q(5, f.x, f.y, f.z, f.r * (1.15 - k * 0.3), f.c, f.a * k); Q(1, f.x, f.y, f.z, f.r * 0.7, [1, 1, 1], f.a * k * k * 0.7); } else Q(1, f.x, f.y, f.z, f.r * (0.7 + 0.3 * (1 - k)), f.c, k * k * f.a); });
      end(this.rings, (r, q) => { const k = 1 - q, w = r.r * (1 - Math.pow(1 - k, 3)); if (r.front) Q(13, r.x, r.y, r.z, Math.max(0.03, w), r.c, r.a * q, 1, { flat: true, k, rot: r.q }); else Q(2, r.x, r.y, r.z, Math.max(0.02, w), r.c, r.a * (1 - k * k), 1, { flat: true, k: r.w * (1 - k * 0.6) }); });
      end(this.beams, (b, k) => { if (b.col) { Q(3, ...b.a, b.w * (0.5 + k * 0.6), b.c, k * b.k * 0.6, 1, { to: b.b }); Q(8, ...b.a, b.w * 0.34 * k, b.c, k * b.k, 1, { to: b.b }); } else Q(8, ...b.a, b.w * (0.6 + 0.4 * k), b.c, k * (b.k || 2), 1, { to: b.b }); });
      end(this.parts, (p, k) => { p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02 && p.g > 0) { p.y = 0.02; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } if (p.k === 3) { const n = 0.05 * (p.long || 1); Q(3, p.x, p.y, p.z, p.s * (0.5 + 0.5 * k), p.c, k * p.a, 1, { to: [p.x - p.vx * n, p.y - p.vy * n, p.z - p.vz * n] }); } else Q(p.k, p.x, p.y, p.z, p.s * (0.35 + 0.65 * k), p.c, p.add ? k * p.a : 1, p.add); });
      this.lights.sort((a, b) => b.k * b.t / b.T - a.k * a.t / a.T); for (const l of this.lights) { l.t -= dt; const k = clamp(l.t / l.T); this.lamp(l.x, l.y, l.z, l.r, l.c, l.k * k * k); } this.lights = this.lights.filter(l => l.t > 0);
      this.waves.forEach((w, i) => { w.t -= dt; const k = 1 - clamp(w.t / w.T), q = M4.apply(this.cam.vp, [w.x, w.y, w.z]); env.waves.set([q[0] * 0.5 + 0.5, q[1] * 0.5 + 0.5, 0.02 + (0.12 + Math.abs(w.s) * 0.22) * Math.sqrt(k), w.s * (1 - k)], i * 4); }); this.waves = this.waves.filter(w => w.t > 0);
    }
    /** Dust in the void, and a hint of each world's own weather. */
    weather(W, Q) {
      const t = this.t, th = W.th, [mw, mh] = W.size, n = this.level > 1 ? 0.35 : 1, c = this.accNow, wrap = (v, m) => ((v % m) + m) % m, M = W.motes;
      for (let i = 0; i < M.length * n; i++) { const [a, b, z, s] = M[i]; if (th === 'neige') { Q(1, wrap(a + t * 0.15, mw + 3) - 1.5, 3.4 * (1 - wrap(b + t * (0.07 + s * 0.05), 1)), z, 0.022 + s * 0.02, [0.8, 0.94, 1], 1.2); continue; }
        if (th === 'orage') { const y = 3.6 * (1 - wrap(b + t * (1.5 + s), 1)); Q(3, a, y, z, 0.006, [0.72, 0.7, 1], 0.55, 1, { to: [a + 0.05, y + 0.36, z] }); continue; }
        const y = wrap(b * 3 + t * (th === 'volcan' || th === 'canyon' ? 0.25 + s * 0.25 : 0.05 + s * 0.05), 3), k = Math.sin(y / 3 * PI) * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 2)); if (k > 0.03) Q(1, a + Math.sin(t * 0.3 + i) * 0.25, y, z, 0.02 + s * 0.025, c, k * 1.4); }
      if (th === 'orage') { const q = t % 9; if (q < 0.05 && !this.struck) { this.struck = true; const x = R() * mw, z = -1.2 - R() * 1.6; this.bolt([x + spread(2), 5, z], [x, -1.4, z], 0.26, 0.04, '#c8b8ff', 7, 0.5); } else if (q > 1) this.struck = false; }
    }

    // ---- Bars and words, drawn flat above the world
    overlay(sim, ui, dt) {
      const g = this.g, o = this.o, k = this.k; g.setTransform(o, 0, 0, o, 0, 0); g.clearRect(0, 0, this.sw, this.sh); if (this.show) return; const at = (x, y, h) => this.toScreen(x, y, h); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const e of sim.enemies) {
        const p = this.track.get(e.id); if (!p) continue; let [x, y] = at(p.x / U, p.z / U, p.h + 0.06); const w = (e.r > 25 ? 32 : 20) * k, y0 = y, sh = e.sh > 0;
        if (!sh && e.hp < e.max * 0.95 && !e.def.boss) { this.bar(x, y - 3 * k, w, e.hp / e.max, null, k); y -= 6 * k; } if (sh) { this.bar(x, y - 3 * k, w, e.sh / e.shMax, e.def.shell ? TD.ELEMENTS[e.def.shell.el].c : '#8fdcff', k); y -= 6 * k; }
        if (e.markT > 0) { const X = y < y0 ? x - w / 2 - 5 * k : x, Y = y0 - 2 * k, s = 3.4 * k; g.fillStyle = 'rgba(6,8,13,.8)'; g.beginPath(); g.moveTo(X, Y - s * 1.5); g.lineTo(X + s * 1.5, Y); g.lineTo(X, Y + s * 1.5); g.lineTo(X - s * 1.5, Y); g.fill(); g.fillStyle = TD.FAMILIES[e.mark].c; g.beginPath(); g.moveTo(X, Y - s); g.lineTo(X + s, Y); g.lineTo(X, Y + s); g.lineTo(X - s, Y); g.fill(); if (y === y0) y -= 9 * k; }
        if (e.gold) { g.fillStyle = '#ffcf4a'; g.beginPath(); [[-6, 0], [-6, -7], [-2.6, -3.6], [0, -8.5], [2.6, -3.6], [6, -7], [6, 0]].forEach(([a, b]) => g.lineTo(x + a * k, y - 2 * k + b * k)); g.closePath(); g.fill(); y -= 11 * k; }
        if (this.symbols) { g.fillStyle = 'rgba(6,8,13,.82)'; g.beginPath(); g.arc(x, y - 9 * k, 9 * k, 0, 7); g.fill(); g.drawImage(TD.elementSprite(e.el), x - 7 * k, y - 16 * k, 14 * k, 14 * k); }
      }
      const stars = sim.towers.filter(t => t.spec != null && !t.top).sort((a, b) => b.dealt - a.dealt).slice(0, 2);
      for (const t of sim.towers) { const up = sim.upgradeCost(t); if (up == null || up > sim.money || sim.over || t === ui.sel || (t.spec != null && !stars.includes(t))) continue; const [X, q] = at(t.x + 25, t.y - 4, 0.3), Y = q + Math.sin(this.t * 3 + t.id) * 1.2 * k, s = 4.6 * k, c = t.lvl === 3 ? '#ffcf4a' : '#ffffff'; for (const [w, f] of [[4.4, 'rgba(6,8,13,.75)'], [1.9, c]]) { g.strokeStyle = f; g.lineWidth = w * k; g.beginPath(); for (const d of [0, 4.2 * k]) { g.moveTo(X - s, Y + d); g.lineTo(X, Y - s * 0.9 + d); g.lineTo(X + s, Y + d); } g.stroke(); } }
      this.hints(sim, at, k); this.views(sim, ui, at, k); if (this.gridWords) this.gridWords(sim, ui, at, k);
      if (sim.hero) { const h = sim.hero, [X, Y] = at(h.x - 26, h.y + 10, 0.1); this.say(h.lvl, X, Y, TD.heroC(h.k), 13, k, 800); }
      for (const l of this.texts) { l.t -= dt; l.h += dt * 0.45; const a = l.T0 = l.T0 || l.t, f = 1 - l.t / a, pop = f < 0.12 ? 0.7 + f / 0.12 * 0.3 : 1, [x, y] = at(l.x, l.y, l.h); g.globalAlpha = clamp(l.t / a * 3); this.say(l.s, x, y, l.c, (l.big ? 15 : 11.5) * pop, k, l.big ? 800 : 700); } g.globalAlpha = 1; this.texts = this.texts.filter(l => l.t > 0);
    }
    bar(x, y, w, f, c, k) { const g = this.g, h = 2.6 * k; x -= w / 2; g.fillStyle = 'rgba(6,8,13,.78)'; g.fillRect(x - k, y - k, w + 2 * k, h + 2 * k); g.fillStyle = c || (f > 0.5 ? '#e8eef8' : f > 0.22 ? '#ffc04a' : '#ff5a4a'); g.fillRect(x, y, Math.max(k, w * clamp(f)), h); }
  }
  TD.View3D = View3D; TD.shotC = shotC;
})(globalThis);
