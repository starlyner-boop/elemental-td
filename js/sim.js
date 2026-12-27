// PROTOTYPE - NOT FOR PRODUCTION
// The whole game as a simulation: no DOM, no clock, no Math.random, so tests run it headless.
(function (root) {
  const TD = root.TD = root.TD || {};
  const cfg = k => root.CONFIG[k].value;

  /** A road through right-angle control points, its corners rounded, measured by length. */
  class Road {
    constructor(pts) {
      const out = [pts[0]], R = 44;
      for (let i = 1; i < pts.length - 1; i++) {
        const [p, c, n] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(p[0] - c[0], p[1] - c[1]), lb = Math.hypot(n[0] - c[0], n[1] - c[1]);
        const r = Math.min(R, la / 2, lb / 2), a = [0, 1].map(k => c[k] + (p[k] - c[k]) / la * r), b = [0, 1].map(k => c[k] + (n[k] - c[k]) / lb * r);
        for (let s = 0; s <= 6; s++) { const t = s / 6; out.push([0, 1].map(k => a[k] * (1 - t) * (1 - t) + 2 * c[k] * t * (1 - t) + b[k] * t * t)); }
      }
      out.push(pts[pts.length - 1]);
      this.pts = out; this.cum = [0];
      for (let i = 1; i < out.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
      this.len = this.cum[this.cum.length - 1];
    }
    /** Position at distance d along the road. */
    at(d) {
      d = Math.max(0, Math.min(this.len, d));
      let lo = 0, hi = this.cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; this.cum[m] <= d ? lo = m : hi = m; }
      const f = (d - this.cum[lo]) / (this.cum[hi] - this.cum[lo] || 1), a = this.pts[lo], b = this.pts[hi];
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dx: b[0] - a[0] };
    }
    /** Shortest distance from a point to the road. */
    dist(x, y) {
      let m = 1e9;
      for (let i = 1; i < this.pts.length; i++) {
        const a = this.pts[i - 1], b = this.pts[i], vx = b[0] - a[0], vy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1)));
        m = Math.min(m, Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t));
      }
      return m;
    }
  }
  TD.Road = Road;

  class Sim {
    constructor(opts = {}) {
      this.mapId = opts.map || 'prairie';
      this.map = this.mapFor(opts);
      this.roads = this.map.paths.map(p => new Road(p));
      this.air = this.map.paths.map(p => new Road([p[0], p[p.length - 1]])); // the flyers' way, straight
      const far = this.air.reduce((a, b) => b.len > a.len ? b : a); this.air = this.air.map(r => r.len < cfg('skyMin') ? far : r);
      this.seed = opts.seed || 1;
      this.t = 0; this.id = 1;
      this.diffId = opts.diff || 'normal'; this.diff = TD.DIFFS[this.diffId];
      this.talents = Object.assign({}, opts.talents); this.day = opts.day || null; this.quick = !!opts.quick && !this.day; this.mods = this.day ? this.day.mods : []; if (this.day) this.seed = this.day.seed; this.boltT = 0;
      this.money = cfg('startMoney') + (this.quick ? TD.QUICK.start : 0) + (this.map.money || 0) + this.tal('bourse'); this.lives = Math.round(cfg('startLives') / 60 * this.diff.lives) + this.tal('remparts'); this.lives = this.mod('lives', this.lives);
      this.maxLives = this.lives; this.endless = !!opts.endless;
      this.gifts = []; this.gift = null;
      this.wave = 0;          // waves started
      this.active = false;    // a wave is running
      this.over = null;       // 'win' | 'lose'
      this.enemies = []; this.towers = []; this.shots = []; this.pools = []; this.meteors = []; this.queue = [];
      this.fx = []; this.wantFx = !!opts.fx; // events for the screen and the sound
      this.kills = 0; this.reacts = 0; this.leaks = {}; this.golds = 0; this.cds = {}; for (const k in TD.SPELLS) this.cds[k] = 0; this.haste = 0;
      this.heroK = TD.HEROES[opts.hero] ? opts.hero : null; this.hero = null; this.heroOff = null; this.heroCd = 0; this.rush = 0; // heroOff: what a lifted guardian keeps
      this.rot = this.day ? this.day.rot : this.map.rot || 0; [this.evK, this.evAt] = this.map.event || [null, []]; this.evD = TD.EVENTS[this.evK] || null;
      this.ev = { t: 5, wait: (this.evD && this.evD.first) || 0, age: this.evK === 'potiron' ? [...this.evD.start] : [], heat: 0, fly: null, d: null, mark: 0, left: 0 };
    }
    /** The board this game is played on. */
    mapFor() { return TD.mapOf ? TD.mapOf(this.mapId) : TD.MAPS[this.mapId]; }
    /** The value a daily rule gives to a field, or the usual one. */
    mod(f, usual) { for (const k of this.mods) if (TD.MODS[k][f] != null) return TD.MODS[k][f]; return usual; }
    /** What a lasting upgrade adds: its level times its gain. */
    tal(k) { return (this.talents[k] || 0) * TD.TALENTS[k].v; }
    /** What the gifts kept so far multiply a field by, for a tower or for the whole game. */
    gif(f, t) { let v = 1; for (const k of this.gifts) { const G = TD.GIFTS[k]; if (G[f] && (!t || ((!G.fam || G.fam === t.def.contre) && (!G.type || G.type === t.def.type) && !G.hero === !t.def.hero))) v *= G[f]; } return v; }
    /** After some waves the crystal offers gifts: this.gift holds their names until one is taken. */
    drawGift() {
      if (this.day || this.wave % (this.quick ? TD.QUICK.gift : TD.GIFT.every) || (this.wave >= this.total && !this.endless)) return; const pool = Object.keys(TD.GIFTS).filter(k => !this.gifts.includes(k) && (!TD.GIFTS[k].hero || this.heroK)), g = [];
      while (g.length < TD.GIFT.show && pool.length) g.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]); this.gift = g.length ? g : null;
    }
    /** The coins of a chest opened now. */
    chest(k) { const n = TD.GIFTS[k].now; return n && n.coins ? Math.round(n.coins * Math.max(this.far(this.wave), TD.GIFT.every) / 5) * 5 : 0; }
    /** Keeps one of the gifts offered. */
    take(k) {
      if (!this.gift || !this.gift.includes(k)) return false; const c = this.chest(k), l = (TD.GIFTS[k].now || {}).lives || 0; this.gifts.push(k); this.gift = null; this.money += c; this.lives += l; this.maxLives = Math.max(this.maxLives, this.lives); this.refresh();
      if (!this.active) this.saved = this.snapshot(); else if (this.saved) { const s = this.saved; s.gifts = [...this.gifts]; s.gift = null; s.money += c; s.lives += l; s.max = Math.max(s.max, s.lives); }
      this.emit('gift', { gift: k }); return true;
    }
    /** A tower's price for this player. */
    cost(k) { return Math.round(TD.TOWERS[k].cost * (TD.TOWERS[k].type === 'zone' ? this.mod('zone', 1) : 1) * (1 - this.tal('arsenal')) / 5) * 5; }
    rng() {
      this.seed = (this.seed + 0x6D2B79F5) | 0;
      let t = Math.imul(this.seed ^ (this.seed >>> 15), this.seed | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    emit(k, o) { if (this.wantFx) this.fx.push(Object.assign({ k }, o)); }

    // ---- Waves
    get total() { return this.endless ? Infinity : this.day ? TD.DAY_WAVES : this.quick ? TD.QUICK.waves.length : TD.WAVES.length; }
    /** The wave of the thirty behind wave n: a quick game plays a choice of them. */
    far(n) { return this.quick ? TD.QUICK.waves[Math.max(1, Math.min(n, TD.QUICK.waves.length)) - 1] : n; }
    /** A wave's groups; past the last one, endless mode replays the hardest ten, ever larger. */
    waveDef(n) {
      const W = TD.WAVES; if (n > this.total) return null; n = this.far(n);
      if (n <= W.length) {
        const w = this.rot ? W[n - 1].map(([k, ...q]) => [this.turn(k), ...q]) : W[n - 1], G = TD.DAY_GIANTS; if (!this.day || n < G.from || (n - G.from) % G.every || w.some(g => TD.ENEMIES[g[0]].boss)) return w;
        const el = TD.ENEMIES[w[0][0]].el, big = TD.KINDS.find(k => TD.ENEMIES[k].el === el && TD.ENEMIES[k].armor); return big ? [...w, [big, G.n + Math.floor(n / G.per), G.gap, G.delay]] : w;
      }
      if (!this.endless) return null;
      const x = n - W.length, base = W[W.length - 10 + (x - 1) % 10];
      return base.map(([k, c, gap, delay]) => [this.turn(k), TD.ENEMIES[k].boss ? 1 + Math.floor(x / 20) : Math.round(c * (1 + x * 0.04)), gap / (1 + x * 0.03), delay]);
    }
    /** A world, or the daily challenge, turns the wheel: each base kind becomes the one of another element. */
    turn(k) { const f = TD.FLYERS.indexOf(k); if (f >= 0) return TD.FLYERS[(f + this.rot) % 4]; const s = TD.SPECIALS.indexOf(k); if (s >= 0) return TD.SPECIALS[(s + this.rot) % 4]; const i = TD.KINDS.indexOf(k); return i < 0 ? k : TD.KINDS[(i + this.rot * 2) % 8]; }
    /** After a win: the same defence against waves without end. */
    goEndless() { this.endless = true; this.over = null; }
    hpScale(n) { n = this.far(n); return (this.quick ? TD.QUICK.hp : 1) * cfg('hpMult') * this.diff.hp * (this.map.hp || 1) * (this.day ? cfg('dayHp') : (TD.PEAKS[n] || 1) * (1 + TD.GIFT.hp * Math.min(TD.GIFT.most, Math.floor((n - 1) / TD.GIFT.every)))) * Math.pow(cfg('hpGrowth'), n - 1) * (1 + cfg('hpLate') * (this.quick ? TD.QUICK.late : this.map.late ?? 1) * Math.min(1, Math.max(0, (n - 15) / 15))); }
    /** Whether the next wave can be called while this one still walks: all of it is out, and no boss is left. */
    canCall() { return this.active && !this.hot && !this.over && !this.queue.length && !!this.waveDef(this.wave + 1) && !this.enemies.some(e => e.def.boss); }
    /** The prize of the bet on the next wave, 0 when none is offered. */
    offer() { const n = this.wave + 1; return this.active || this.over || this.day || this.endless || !(this.quick ? TD.QUICK.fierce : TD.FIERCE.waves).includes(n) ? 0 : Math.round((TD.FIERCE.coins[0] + TD.FIERCE.coins[1] * this.far(n)) / 5) * 5; }
    startWave() {
      if (this.over || (this.active && !this.canCall())) return false;
      const def = this.waveDef(this.wave + 1);
      if (!def) return false;
      if (this.active) { this.report(); const bonus = Math.round(this.bonus() * (1 + cfg('earlyBonus'))); this.money += bonus; this.emit('clear', { n: this.wave, bonus, early: true }); this.heroWave(); this.waveEvent(); this.drawGift(); this.saved = this.snapshot(); }
      const prize = this.fierce ? this.offer() : 0; this.fierce = false; this.hot = prize ? { n: this.wave + 1, prize, lives: this.lives } : null;
      this.wave++; this.active = true; this.went = {}; for (const t of this.towers) t.w0 = t.dealt;
      this.queue = [];
      for (const [k, n, gap, delay] of def) for (let i = 0; i < n; i++) this.queue.push({ k, at: this.t + delay + i * gap, road: (TD.ENEMIES[k].twin ? i >> 1 : i) % this.roads.length });
      this.queue.sort((a, b) => a.at - b.at);
      if (this.far(this.wave) >= TD.GOLD.from && !def.some(g => TD.ENEMIES[g[0]].boss)) for (let i = this.mod('gold', 1); i--;) this.queue[Math.floor((0.3 + this.rng() * 0.6) * this.queue.length)].gold = true;
      this.emit('wave', { n: this.wave, hot: !!this.hot });
      return true;
    }
    spawn(k, road, d = 0, wave = this.wave, gold = false) {
      const hot = !!this.hot && this.hot.n === wave, def = TD.ENEMIES[k], hp = Math.round(def.hp * this.hpScale(wave) * (hot ? TD.FIERCE.hp : 1) * (gold ? TD.GOLD.hp : 1));
      const e = { id: this.id++, k, def, el: def.el, hp, max: hp, d, road, x: 0, y: 0, r: def.r, flip: 1, hit: 0, slow: 0, slowT: 0, stun: 0, stunCd: 0, pushCd: 0, burn: 0, burnT: 0, mark: null, markT: 0, foam: 1, foamT: 0, bub: 0, hot, reactCd: 0, born: this.t, wave, gold };
      if (def.shield) e.sh = e.shMax = Math.round(hp * def.shield);
      if (!e.sh && def.r < 25 && this.mod('shield', 0)) e.sh = e.shMax = Math.round(hp * this.mod('shield', 0));
      if (def.shell) { e.sh = e.shMax = Math.round(hp * def.shell.part); e.el = def.shell.el; }
      e.pw = 1 + this.rng() * 1.5; e.boost = 0; e.boostX = 1; if (def.burrow) { e.under = 0; e.dig = 1.5 + this.rng() * 1.5; }
      if (def.twin) { const m = this.lone && this.enemies.find(o => o.id === this.lone && !o.dead); if (m) { m.mate = e.id; e.mate = m.id; this.lone = 0; } else this.lone = e.id; }
      this.place(e); this.enemies.push(e);
      return e;
    }
    /** The way an enemy follows: its road, or straight ahead for a flyer. */
    way(e) { return (e.def.fly ? this.air : this.roads)[e.road]; }
    place(e) { const p = this.way(e).at(e.d); e.x = p.x; e.y = p.y; if (Math.abs(p.dx) > 0.5) e.flip = p.dx < 0 ? -1 : 1; }

    // ---- Spells
    /** Casts a spell; the meteor needs a point. Returns whether it went off. */
    cast(k, x, y) {
      const p = TD.SPELLS[k]; if (this.over || !this.active || this.cds[k] > 0) return false;
      this.cds[k] = this.cdOf(k);
      if (p.aim) this.meteors.push({ x, y, t: 0.55, r: p.r, dmg: p.dmg * this.hpScale(this.wave) });
      if (p.slow) for (const e of this.enemies) { e.slow = Math.max(e.slowT > 0 ? e.slow : 0, p.slow * (e.def.boss ? 0.6 : 1)); e.slowT = p.for; }
      if (p.x) { this.haste = p.for; for (const t of this.towers) t.stun = t.ice = 0; }
      this.emit('spell', { x: x || (this.map.size || [1280])[0] / 2, y: y || (this.map.size || [0, 720])[1] / 2, spell: k });
      return true;
    }
    cdOf(k) { return TD.SPELLS[k].cd * this.mod('cd', 1) * this.gif('cd') * (1 - this.tal('grimoire')); }
    stepSpells(dt) {
      if (this.active) for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
      this.haste = Math.max(0, this.haste - dt); this.rush = Math.max(0, this.rush - dt); if (this.active) this.heroCd = Math.max(0, this.heroCd - dt);
      if (this.active && this.mod('bolt', 0) && (this.boltT += dt) > this.mod('bolt', 0)) { // the storm rule
        this.boltT = 0; const free = this.towers.filter(t => t.stun <= 0 && !t.s.guarded && !t.s.guard), t = free[Math.floor(this.rng() * free.length)];
        if (t) { t.stun = 2.5; this.emit('shock', { x: t.x + 60, y: -20, x2: t.x, y2: t.y - 20 }); }
      }
      for (const m of this.meteors) if ((m.t -= dt) <= 0) {
        for (const e of [...this.enemies]) if (!e.dead && Math.hypot(e.x - m.x, e.y - m.y) < m.r + e.r * 0.5) this.damage(e, m.dmg, null);
        this.emit('blast', { x: m.x, y: m.y, r: m.r, tower: 'mortier' }); this.emit('boom', { x: m.x, y: m.y });
      }
      this.meteors = this.meteors.filter(m => m.t > 0);
    }

    // ---- What the world does of its own
    /** One step of the world's event. */
    stepEvent(dt) {
      const p = this.evD, v = this.ev; if (!p || this.calm) return; const [w, h] = this.map.size, due = () => this.active && this.wave >= (p.from || 1) && (v.t -= dt) <= 0, again = () => { v.t = p.every * (0.8 + this.rng() * 0.4); };
      if (this.evK === 'papillon') {
        if (!v.fly && due()) { v.fly = { t: 0, dir: this.rng() < 0.5 ? 1 : -1, y0: h * (0.3 + this.rng() * 0.4), ph: this.rng() * 6 }; again(); this.emit('evt', { what: 'papillon', x: w / 2, y: h / 2 }); }
        const f = v.fly; if (f) { f.t += dt; f.x = f.dir > 0 ? f.t * p.speed - 30 : w + 30 - f.t * p.speed; f.y = f.y0 + Math.sin(f.t * 1.4 + f.ph) * 62; if (f.t * p.speed > w + 60) v.fly = null; }
      } else if (this.evK === 'tourbillon' && v.left > 0) {
        v.left -= dt; const [cx, cy] = this.evAt[0]; for (const e of this.enemies) { // drags whoever walks near back to the crossing and holds them there
          if (e.dead || e.def.fly || e.def.boss || e.under > 0 || e.down > 0 || e.d < 30 || Math.hypot(e.x - cx, e.y - cy) > p.r) continue;
          const to = this.spinAt(e) + (e.id % 7 - 3) * 9, was = e.d; e.d += Math.max(-p.pull * dt, Math.min(p.pull * dt, to - e.d)); e.stun = Math.max(e.stun, 0.12); const q = this.way(e).at(e.d); if (e.d !== was) { e.x = q.x; e.y = q.y; }
        }
      } else if (this.evK === 'rocher' && v.d != null) {
        v.d -= p.speed * dt; const r = this.roads[0], q = r.at(v.d); v.x = q.x; v.y = q.y;
        for (const e of [...this.enemies]) if (!e.dead && !e.def.fly && !v.hit.includes(e.id) && Math.hypot(e.x - q.x, e.y - q.y) < p.r + e.r * 0.4) { v.hit.push(e.id); if (!e.def.boss) { e.d = Math.max(0, e.d - p.push * (e.r > 25 ? 0.5 : 1)); this.place(e); } this.damage(e, p.dmg * this.hpScale(this.wave), null); this.emit('evt', { what: 'choc', x: e.x, y: e.y }); }
        if (v.d < 70) { v.d = null; this.emit('evt', { what: 'casse', x: q.x, y: q.y }); }
      } else if (this.evK === 'blizzard') {
        if (due()) { again(); const t = this.anyTower(); if (t) { t.stun = p.for; t.ice = p.taps; this.emit('evt', { what: 'gel', x: t.x, y: t.y }); } }
      } else if (this.evK === 'foudre') {
        if (!v.mark && due()) { again(); const t = this.anyTower(); if (t) { v.mark = t.id; v.left = p.warn; this.emit('evt', { what: 'vise', x: t.x, y: t.y }); } }
        else if (v.mark && (v.left -= dt) <= 0) { const t = this.towers.find(o => o.id === v.mark); v.mark = 0; if (t) { t.over = p.for; t.stun = 0; this.emit('evt', { what: 'charge', x: t.x, y: t.y }); } }
      } else if (this.evK === 'eruption' && v.left > 0 && this.active && (v.left -= dt) <= 0) {
        v.heat = 0; const [x, y] = this.evAt[0]; for (let i = 0; i < p.hits; i++) { const t = this.anyTower(); if (t) { t.stun = p.stun; this.emit('evt', { what: 'crache', x, y, x2: t.x, y2: t.y }); } }
      }
    }
    /** A tower at random among those that work, not under a Faraday cage; never the guardian. */
    anyTower() { const L = this.towers.filter(t => !t.def.hero && t.stun <= 0 && !t.s.guarded && !t.s.guard); return L[Math.floor(this.rng() * L.length)] || null; }
    /** Between two waves: the boulder comes back, the pumpkins grow, the ripe ones rot. */
    waveEvent() { const v = this.ev; if (v.wait > 0 && --v.wait === 0) this.emit('evt', { what: 'pret', x: this.evAt[0][0], y: this.evAt[0][1] }); v.age = v.age.map((a, i) => { if (a < this.evD.gain.length - 1) { if (a + 1 === this.evD.gain.length - 1) this.emit('evt', { what: 'mur', x: this.evAt[i][0], y: this.evAt[i][1] }); return a + 1; } this.emit('evt', { what: 'pourri', x: this.evAt[i][0], y: this.evAt[i][1] }); return 0; }); }
    /** Where an enemy's road passes the whirlpool, the pass nearest to it. */
    spinAt(e) {
      const r = this.way(e), [cx, cy] = this.evAt[0]; if (!r.spin) { r.spin = []; let best = null; for (let d = 0; d < r.len; d += 5) { const q = r.at(d), l = Math.hypot(q.x - cx, q.y - cy); if (l < 40) { if (!best || l < best[1]) best = [d, l]; } else if (best) { r.spin.push(best[0]); best = null; } } if (best) r.spin.push(best[0]); }
      return r.spin.reduce((a, d) => Math.abs(d - e.d) < Math.abs(a - e.d) ? d : a, r.spin.length ? r.spin[0] : e.d);
    }
    /** A finger on the map. Returns whether the world's event took it. */
    poke(x, y) {
      const p = this.evD, v = this.ev, near = (q, r) => Math.hypot(q[0] - x, q[1] - y) < r; if (!p || this.over) return false;
      if (this.evK === 'papillon' && v.fly && near([v.fly.x, v.fly.y - 40], p.r)) { const n = Math.round(p.coins + p.step * this.far(this.wave)); this.money += n; this.emit('evt', { what: 'attrape', x: v.fly.x, y: v.fly.y, n }); v.fly = null; return true; }
      if (this.evK === 'tourbillon' && this.active && !v.wait && near(this.evAt[0], 58)) { v.left = p.hold; v.wait = p.rest; this.emit('evt', { what: 'aspire', x: this.evAt[0][0], y: this.evAt[0][1], r: p.r }); return true; }
      if (this.evK === 'rocher' && this.active && !v.wait && v.d == null && near([this.evAt[0][0], this.evAt[0][1] - 12], 50)) { const r = this.roads[0]; let b = 0, m = 1e9; for (let d = 0; d < r.len; d += 8) { const q = r.at(d), l = Math.hypot(q.x - this.evAt[0][0], q.y - this.evAt[0][1]); if (l < m) { m = l; b = d; } } v.d = b; v.hit = []; v.wait = p.rest; const q = r.at(b); v.x = q.x; v.y = q.y; this.emit('evt', { what: 'roule', x: q.x, y: q.y }); return true; }
      if (this.evK === 'potiron') { const i = this.evAt.findIndex((q, j) => v.age[j] > 0 && near([q[0], q[1] - 10], 44)); if (i < 0) return false; const n = p.gain[v.age[i]]; this.money += n; v.age[i] = 0; this.emit('evt', { what: 'cueille', x: this.evAt[i][0], y: this.evAt[i][1], n }); return true; }
      if (this.evK === 'blizzard') { const t = this.towers.find(o => o.ice > 0 && o.stun > 0 && near([o.x, o.y - 20], 52)); if (!t) return false; if (--t.ice <= 0) t.stun = 0; this.emit('evt', { what: t.ice > 0 ? 'fele' : 'libre', x: t.x, y: t.y }); return true; }
      if (this.evK === 'foudre' && v.mark) { let b = null, m = 52; for (const o of this.towers) { const l = Math.hypot(o.x - x, o.y - 20 - y); if (!o.def.hero && l < m) { m = l; b = o; } } if (!b || b.id === v.mark) return false; v.mark = b.id; this.emit('evt', { what: 'vise', x: b.x, y: b.y, moved: true }); return true; }
      if (this.evK === 'eruption' && v.left > 0 && this.active && near([this.evAt[0][0], this.evAt[0][1] - 10], 58)) {
        v.heat = 0; v.left = 0; this.emit('evt', { what: 'eruption', x: this.evAt[0][0], y: this.evAt[0][1] }); const L = this.enemies.filter(e => !e.dead && !e.def.fly && e.d > 0);
        for (let i = 0; i < p.bombs; i++) { const e = L.length ? L[Math.floor(this.rng() * L.length)] : null, r = this.roads[i % this.roads.length], t = 0.6 + i * 0.17, q = e ? this.way(e).at(e.d + this.speedOf(e) * t) : r.at(r.len * (0.2 + this.rng() * 0.6)); this.meteors.push({ x: q.x, y: q.y, t, r: p.r, dmg: p.dmg * this.hpScale(this.wave) }); }
        return true;
      }
      return false;
    }

    // ---- The guardian
    /** Sets the guardian on the map; a lifted one keeps its level. */
    placeHero(x, y) {
      if (!this.heroK || this.hero || this.over || this.canPlace(x, y)) return null;
      const t = Object.assign({ id: this.id++, k: this.heroK, def: TD.HEROES[this.heroK], x, y, cd: 0.2, paid: 0, ang: 0, kick: 0, lvl: 1, xp: 0, spec: null, stun: 0, dealt: 0, kills: 0, mode: 'premier' }, this.heroOff, { x, y });
      this.heroOff = null; this.hero = t; this.towers.push(t); this.refresh(); this.emit('build', { x, y, tower: t.k, hero: true }); return t;
    }
    /** Takes the guardian back in hand, only between two waves. */
    liftHero() {
      const t = this.hero; if (!t || this.active || this.over) return false;
      this.heroOff = { lvl: t.lvl, xp: t.xp, dealt: t.dealt, kills: t.kills, mode: t.mode }; this.hero = null; this.towers.splice(this.towers.indexOf(t), 1); this.refresh(); this.emit('sell', { x: t.x, y: t.y, hero: true }); return true;
    }
    /** Experience still needed in all for a guardian's next level. */
    need(t) { return cfg('heroNeed') + cfg('heroNeedStep') * t.lvl; }
    learn(n) { if (this.quick) n *= TD.QUICK.xp;
      const t = this.hero; if (!t || t.lvl >= cfg('heroMax')) return; let up = false; t.xp += n;
      while (t.lvl < cfg('heroMax') && t.xp >= this.need(t)) { t.xp -= this.need(t); t.lvl++; up = true; }
      if (up) { this.refresh(); this.emit('heroUp', { x: t.x, y: t.y, lvl: t.lvl }); }
    }
    /** The end of a wave for the guardian: what it learnt, and its coins. */
    heroWave() { const t = this.hero; if (!t) return; if (t.def.coins) { const n = t.def.coins[0] + t.def.coins[1] * t.lvl; this.money += n; this.emit('coins', { x: t.x, y: t.y, n }); } this.learn(cfg('heroWaveXp')); }
    /** The guardian's power. Returns whether it went off. */
    heroCast() {
      const t = this.hero, p = t && t.def.power; if (!t || this.over || !this.active || this.heroCd > 0 || t.stun > 0) return false;
      this.heroCd = p.cd * this.mod('cd', 1) * this.gif('cd'); const dmg = t.s.dmg * (p.x || 1); t.kick = 1; this.emit('hero', { x: t.x, y: t.y, hero: t.k, r: p.r || 0 });
      if (p.stun) for (const e of [...this.enemies]) if (!e.dead && !e.def.fly && Math.hypot(e.x - t.x, e.y - t.y) < p.r) { e.stun = Math.max(e.stun, p.stun * (e.def.boss ? 0.3 : 1)); e.stunCd = 2.5; this.damage(e, dmg, t); }
      if (p.n) { const L = this.enemies.filter(e => !e.dead && e.d > 0).sort((a, b) => (this.way(a).len - a.d) - (this.way(b).len - b.d)); for (let i = 0; i < p.n && L.length; i++) { const e = L[i % L.length], a = i / p.n * Math.PI * 2; this.shots.push({ t, e, k: t.k, x: t.x + Math.cos(a) * 30, y: t.y - 40 + Math.sin(a) * 20, tx: e.x, ty: e.y, dmg, left: 0, seen: [e] }); } }
      if (p.push) for (const e of this.enemies) if (!e.dead) { e.d = Math.max(0, e.d - p.push * (e.def.boss ? 0.15 : e.r > 25 ? 0.5 : 1)); e.slow = Math.max(e.slowT > 0 ? e.slow : 0, p.slow * (e.def.boss ? 0.4 : 1)); e.slowT = Math.max(e.slowT, p.for); this.place(e); }
      if (t.def.coins) this.rush = p.for;
      if (p.bub) { // the first ones in line are held in a bubble; a boss is only soaped
        const L = this.enemies.filter(e => !e.dead && e.d > 20 && !(e.under > 0) && !(e.down > 0)).sort((a, b) => (this.way(a).len - a.d) - (this.way(b).len - b.d));
        for (const e of L.filter(q => q.def.boss)) { e.foam = t.s.foam; e.foamT = p.for * 2; }
        for (const e of L.filter(q => !q.def.boss).slice(0, p.bub)) { e.bub = p.for; e.stun = Math.max(e.stun, p.for); e.stunCd = p.for + 2; this.emit('bub', { x: e.x, y: e.y, id: e.id }); }
      }
      return true;
    }

    /** A guardian's bubble bursts, on time or with the enemy inside, and hurts all around. */
    pop(e) {
      const t = this.hero, p = t && t.def.power; e.bub = 0; if (!p || !p.pop) return; this.emit('pop', { x: e.x, y: e.y, r: p.pop });
      for (const o of [...this.enemies]) if (!o.dead && Math.hypot(o.x - e.x, o.y - e.y) < p.pop + o.r * 0.5) this.damage(o, t.s.dmg * p.x, t);
    }

    // ---- Towers
    canPlace(x, y) {
      const R = TD.TOWER_R;
      const [w, h] = this.map.size || [1280, 720];
      if (x < R || y < R + 14 || x > w - R || y > h - R) return 'bord';
      if (this.roads.some(r => r.dist(x, y) < TD.PATH_HALF + R - 4)) return 'chemin';
      if (this.towers.some(t => Math.hypot(t.x - x, t.y - y) < R * 2 - 2)) return 'tour';
      if (this.map.rocks.some(o => Math.hypot(o[0] - x, o[1] - y) < o[2] + R - 6) || this.evAt.some(o => Math.hypot(o[0] - x, o[1] - y) < 20 + R)) return 'obstacle';
      return null;
    }
    /** The nearest place a tower fits, within a finger's width; the point itself when none does. */
    snap(x, y) {
      for (const p of this.map.pads || []) if (Math.hypot(p[0] - x, p[1] - y) < 40 && !this.canPlace(p[0], p[1])) return { x: p[0], y: p[1] };
      if (!this.canPlace(x, y)) return { x, y };
      for (let r = 6; r <= 60; r += 6) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r; if (!this.canPlace(nx, ny)) return { x: nx, y: ny }; }
      return { x, y };
    }
    /** The run between two waves as plain data, and back. */
    snapshot() { return { gifts: [...this.gifts], gift: this.gift, len: Math.round(this.roads[0].len), t: Math.round(this.t), leaks: Object.assign({}, this.leaks), golds: this.golds, reacts: this.reacts, day: this.day, quick: this.quick, talents: this.talents, max: this.maxLives, map: this.mapId, diff: this.diffId, endless: this.endless, seed: this.seed, wave: this.wave, money: this.money, lives: this.lives, kills: this.kills, cds: Object.assign({}, this.cds), ev: [this.ev.wait, [...this.ev.age], this.ev.heat], heroK: this.heroK, heroCd: this.heroCd, hero: this.hero ? [Math.round(this.hero.x), Math.round(this.hero.y), this.hero.lvl, this.hero.xp, Math.round(this.hero.dealt), this.hero.kills, this.hero.mode] : null, heroOff: this.heroOff, towers: this.towers.filter(t => !t.def.hero).map(t => [t.k, Math.round(t.x), Math.round(t.y), t.lvl, t.spec, t.paid, t.mode, Math.round(t.dealt), t.kills, t.top ? 1 : 0]) }; }
    static restore(d, opts = {}) {
      if (!d || !(TD.mapOf ? TD.mapOf(d.map) : TD.MAPS[d.map]) || !TD.DIFFS[d.diff] || !Array.isArray(d.towers)) return null;
      const s = new Sim(Object.assign({ map: d.map, diff: d.diff, seed: d.seed, endless: d.endless, talents: d.talents, day: d.day, quick: d.quick }, opts, d.heroK ? { hero: d.heroK } : {})); s.heroCd = d.heroCd || 0; s.seed = d.seed; s.t = d.t || 0; s.leaks = Object.assign({}, d.leaks); s.golds = d.golds || 0; s.reacts = d.reacts || 0; s.gifts = (d.gifts || []).filter(k => TD.GIFTS[k]); s.gift = (d.gift || []).filter(k => TD.GIFTS[k]); if (!s.gift.length) s.gift = null; s.maxLives = d.max || s.maxLives;
      Object.assign(s, { wave: d.wave, money: d.money, lives: d.lives, kills: d.kills }); Object.assign(s.cds, d.cds); if (d.ev) { s.ev.wait = d.ev[0]; if (d.ev[1].length === s.ev.age.length) s.ev.age = [...d.ev[1]]; s.ev.heat = s.evD && s.evD.need ? Math.min(d.ev[2], s.evD.need - 1) : 0; }
      s.moved = (d.towers.length > 0 || !!d.hero) && (d.len != null ? Math.abs(d.len - s.roads[0].len) > 2 : !!s.map.size); // the road was redrawn since: every tower is paid back whole
      for (const [k, x, y, lvl, spec, paid, mode, dealt, kills, top] of d.towers) if (s.moved) s.money += paid; else if (TD.TOWERS[k]) s.towers.push({ id: s.id++, k, def: TD.TOWERS[k], x, y, cd: 0.2, paid, ang: 0, kick: 0, lvl, spec, top: !!top, stun: 0, dealt, kills, mode });
      if (d.hero) { const [x, y, lvl, xp, dealt, kills, mode] = d.hero; s.heroOff = { lvl, xp, dealt, kills, mode }; if (!s.moved) s.placeHero(x, y); } else if (d.heroOff) s.heroOff = d.heroOff;
      s.fx.length = 0; s.refresh(); return s;
    }
    build(k, x, y) {
      const def = TD.TOWERS[k];
      if (this.over || this.money < this.cost(k) || this.canPlace(x, y)) return null;
      const t = { id: this.id++, k, def, x, y, cd: 0.2, paid: this.cost(k), ang: 0, kick: 0, lvl: 1, spec: null, stun: 0, dealt: 0, kills: 0, mode: 'premier' };
      this.money -= t.paid; this.towers.push(t); this.refresh();
      this.emit('build', { x, y, tower: k });
      return t;
    }
    sellValue(t) { return Math.floor(t.paid * cfg('sellBack')); }
    sell(t) {
      if (t.def.hero) { this.liftHero(); return; }
      const i = this.towers.indexOf(t);
      if (i < 0) return;
      this.money += this.sellValue(t); this.towers.splice(i, 1); this.refresh();
      this.emit('sell', { x: t.x, y: t.y });
    }
    /** Recomputes every tower's live stats after a change. */
    refresh() { for (const t of this.towers) t.s = this.stats(t); }
    /** The kind of stone base under a point, or null. */
    padAt(x, y) { const p = (this.map.pads || []).find(q => Math.hypot(q[0] - x, q[1] - y) < 12); return p ? p[2] : null; }
    stats(t) {
      const b = TD.PADS[this.padAt(t.x, t.y)] || {}, d = t.def, n = t.lvl - 1, p = t.spec == null ? {} : TD.SPECS[t.k][t.spec];
      const s = d.hero ? { dmg: d.dmg * cfg('heroGrow') ** n * (b.dmg || 1), rate: d.rate * 1.02 ** n * (b.rate || 1), range: d.range * 1.015 ** n * (b.range || 1), splash: d.splash || 0, slow: d.slow, slowT: d.slowT, sky: d.sky, foam: d.foam, foamT: d.foamT } : Object.assign({}, p, {
        dmg: d.dmg * cfg('upDmg') ** n * (p.xdmg || 1) * (b.dmg || 1) * (t.top ? cfg('topDmg') : 1), rate: d.rate * cfg('upRate') ** n * (p.xrate || 1) * (b.rate || 1),
        range: d.range * cfg('upRange') ** n * (p.xrange || 1) * (b.range || 1) * (t.top ? cfg('topRange') : 1), splash: p.splash || (d.splash || 0) * (p.xsplash || 1),
      });
      for (const o of this.towers) if (o !== t && o.spec != null && TD.SPECS[o.k][o.spec].guard && Math.hypot(o.x - t.x, o.y - t.y) < TD.SPECS[o.k][o.spec].guard) { if (!s.guarded) s.rate *= TD.GUARD; s.guarded = true; }
      const h = this.hero; if (h && h !== t && h.def.aura && Math.hypot(h.x - t.x, h.y - t.y) < h.def.aura) { s.rate *= h.def.auraX; s.aura = true; }
      for (const f of ['dmg', 'rate', 'range', 'splash']) if (s[f]) s[f] *= this.gif(f, t);
      return s;
    }
    /** All that strengthens a tower besides its own level and evolution: [{ kind, id, nom, n, f, say, left }].
        f: factors; dmg, rate, range and splash multiply into t.s, react and up act elsewhere. say: effects without a factor. left: seconds to go, for what does not last (not counted in t.s). */
    buffs(t) {
      const L = [], b = TD.PADS[this.padAt(t.x, t.y)], h = this.hero, near = (o, r) => Math.hypot(o.x - t.x, o.y - t.y) < r;
      const add = (kind, id, nom, from, o) => { const f = {}; for (const q of ['dmg', 'rate', 'range', 'splash', 'react', 'up']) if (typeof from[q] === 'number' && from[q] !== 1 && (q !== 'splash' || t.s.splash)) f[q] = from[q]; if (Object.keys(f).length || (o && o.say)) L.push(Object.assign({ kind, id, nom, f }, o)); };
      if (b) add('pad', this.padAt(t.x, t.y), b.nom, b);
      const g = this.towers.find(o => o !== t && o.spec != null && TD.SPECS[o.k][o.spec].guard && near(o, TD.SPECS[o.k][o.spec].guard)); if (g) add('guard', g.k + g.spec, TD.SPECS[g.k][g.spec].nom, { rate: TD.GUARD }, { say: 'protégée' });
      if (h && h !== t && h.def.aura && near(h, h.def.aura)) add('aura', h.k, h.def.nom, { rate: h.def.auraX });
      this.perks(t, add);
      if (this.haste > 0) add('spell', 'surcharge', TD.SPELLS.surcharge.nom, { rate: TD.SPELLS.surcharge.x }, { left: this.haste }); if (t.over > 0) add('event', this.evK, 'Surtension', { rate: this.evD.x }, { left: t.over });
      return L;
    }
    /** The part of the buffs that comes from the game itself: gifts, talents, the rules of the day. react: guardians set off no reaction; up: nothing left to pay. */
    perks(t, add) {
      const hero = !!t.def.hero, own = o => ({ dmg: o.dmg, rate: o.rate, range: o.range, splash: o.splash, react: hero ? 1 : o.react, up: this.upgradeCost(t) == null ? 1 : o.up });
      for (const k of this.gifts) { const G = TD.GIFTS[k]; if ((!G.fam || G.fam === t.def.contre) && (!G.type || G.type === t.def.type) && !G.hero === !hero) add('gift', k, G.nom, own(G)); }
      if (this.tal('alchimie')) add('talent', 'alchimie', TD.TALENTS.alchimie.nom, own({ react: 1 + this.tal('alchimie') })); for (const k of this.mods) add('day', k, TD.MODS[k].nom, own({ react: TD.MODS[k].react, up: TD.MODS[k].up }));
    }
    /** Price of the next step: level 2, level 3, a specialisation, then mastery; null when complete. */
    upgradeCost(t) { return t.top || t.def.hero ? null : Math.round(this.cost(t.k) * this.mod('up', 1) * this.gif('up') * cfg(t.spec != null ? 'upCostTop' : ['upCost2', 'upCost3', 'upCostSpec'][t.lvl - 1]) / 5) * 5; }
    /** Raises a level, at level 3 takes specialisation 0 or 1, and after that masters the tower. */
    upgrade(t, spec) {
      const c = this.upgradeCost(t);
      if (c == null || this.money < c || this.over) return false;
      if (t.spec != null) t.top = true; else if (t.lvl === 3) { if (spec !== 0 && spec !== 1) return false; t.spec = spec; } else t.lvl++;
      this.money -= c; t.paid += c; this.refresh(); this.emit('upgrade', { x: t.x, y: t.y, spec: t.spec, top: !!t.top, who: t.k, lvl: t.lvl });
      return true;
    }

    target(t, skip) {
      let best = null, score = -Infinity;
      for (const e of this.enemies) {
        if (e.dead || e.d < 20 || e.under > 0 || e.down > 0 || (e.def.fly && t.def.type !== 'rapide') || (skip && skip.includes(e))) continue;
        const dd = Math.hypot(e.x - t.x, e.y - t.y);
        if (dd > t.s.range + e.r * 0.5) continue;
        const left = this.way(e).len - e.d;
        const v = t.mode === 'fort' ? e.hp : t.mode === 'proche' ? -dd : t.mode === 'dernier' ? left : -left;
        // an enemy the tower counters comes first: the wheel should help, not fight the player
        const s = v + ((!t.def.hero && this.beats(t, e)) || (t.s.sky && e.def.fly) ? 1e6 : 0);
        if (s > score) { score = s; best = e; }
      }
      return best;
    }
    fire(t, e) {
      t.ang = Math.atan2(e.y - t.y, e.x - t.x); t.kick = 1;
      if (t.def.type === 'choc') { this.emit('fire', { x: t.x, y: t.y, tower: t.k, lvl: t.lvl, ang: t.ang }); this.blast(t.x, t.y, t.s.range, t.s.dmg, t); return; }
      const seen = [e]; this.shoot(t, e);
      for (let i = 1; i < (t.s.multi || 1); i++) { const o = this.target(t, seen) || e; seen.push(o); this.shoot(t, o, i); }
      this.emit('fire', { x: t.x, y: t.y, tower: t.k, lvl: t.lvl, ang: t.ang });
    }
    shoot(t, e, i = 0) {
      const d = t.def;
      if (d.type === 'rapide') this.shots.push({ t, e, k: t.k, x: t.x, y: t.y - 22, tx: e.x, ty: e.y, dmg: t.s.dmg, left: t.s.bounce || 0, seen: [e] });
      else {
        const lead = this.way(e).at(e.d + this.speedOf(e) * d.fly);
        this.shots.push({ t, zone: true, k: t.k, x0: t.x, y0: t.y - 26, x: t.x, y: t.y - 26, tx: lead.x, ty: lead.y, age: -i * 0.12, fly: d.fly, dmg: t.s.dmg, splash: t.s.splash });
      }
    }
    speedOf(e) {
      if (e.stun > 0) return 0;
      const r = e.def.rage, u = e.under > 0 ? e.def.burrow.x : 1;
      return e.def.speed * this.mod('speed', 1) * (e.slowT > 0 ? 1 - e.slow : 1) * (r && e.hp < e.max * r.under ? r.x : 1) * (e.boost > 0 ? e.boostX : 1) * (e.def.bare && !(e.sh > 0) ? e.def.bare : 1) * u;
    }
    /** Counts down to an enemy's power and uses it. */
    power(e, dt) {
      const d = e.def, p = d.dash || d.heal || d.blink || d.shock; e.boost -= dt; if (!p || e.stun > 0) return;
      e.pw -= dt; if (e.pw > 0) return; e.pw = p.every;
      if (d.dash) { e.boost = p.for; e.boostX = p.x; }
      if (d.blink) { const x = e.x, y = e.y; e.d = Math.min(this.way(e).len - 5, e.d + p.d); this.place(e); this.emit('blink', { x, y, x2: e.x, y2: e.y }); }
      if (d.heal) { for (const o of this.enemies) if (o !== e && !o.dead && !o.def.boss && Math.hypot(o.x - e.x, o.y - e.y) < p.r) { o.hp = Math.min(o.max, o.hp + o.max * p.part); if (!o.def.heal) { o.boost = p.for; o.boostX = p.x; } } this.emit('heal', { x: e.x, y: e.y, r: p.r }); }
      if (d.shock) {
        const near = this.towers.filter(t => !t.s.guarded && !t.s.guard && t.stun <= 0).map(t => [Math.hypot(t.x - e.x, t.y - e.y), t]).filter(q => q[0] < p.r).sort((a, b) => a[0] - b[0]).slice(0, p.n || 1);
        for (const [, t] of near) { t.stun = p.for; this.emit('shock', { x: e.x, y: e.y - e.r, x2: t.x, y2: t.y - 20 }); }
      }
    }
    /** A shot's hit: damage, then the tower's side effects. */
    impact(e, dmg, t) {
      if (e.dead || e.under > 0 || e.down > 0) return;
      const s = t.s;
      if (s.crit && this.rng() < s.crit) { dmg *= s.critX; this.emit('crit', { x: e.x, y: e.y - e.r }); }
      if (s.heavy && e.r > 25) dmg *= s.heavy; if (s.sky && e.def.fly) dmg *= s.sky;
      if (s.slow && !(e.sh > 0)) { const w = s.slow * (e.def.boss ? 0.4 : 1); e.slow = Math.max(e.slowT > 0 ? e.slow : 0, w); e.slowT = s.slowT; }
      if (s.foam && !(e.sh > 0)) { e.foam = s.foam; e.foamT = s.foamT; }
      if (s.stun && e.stunCd <= 0) { e.stun = s.stun * (e.def.boss ? 0.25 : e.r > 25 ? 0.5 : 1); e.stunCd = 2.5; }
      if (s.push && e.pushCd <= 0 && !(e.sh > 0)) { e.d = Math.max(0, e.d - s.push * (e.def.boss ? 0.15 : e.r > 25 ? 0.4 : 1)); e.pushCd = 3; this.place(e); }
      if (s.burn) { e.burn = Math.max(e.burnT > 0 ? e.burn : 0, dmg * s.burn); e.burnT = s.burnT; e.burnBy = t; e.burnRaw = false; }
      this.mark(e, dmg, t); this.damage(e, dmg, t); if (!e.dead) this.onHit(e, dmg, t);
    }
    /** Leaves the tower's family on the enemy; a second family sets off their reaction. */
    mark(e, dmg, t) {
      const f = TD.FAMILY[t.def.contre]; if (!f) return; // guardians have no family
      if (!(e.markT > 0) || e.mark === f) { e.mark = f; e.markT = 4; e.markDmg = dmg; return; }
      if (e.reactCd > 0) return;
      const id = [e.mark, f].sort().join('+'), R = TD.REACTIONS[id], sum = (dmg + e.markDmg) * cfg('reactDmg') * (t.def.contre === e.el ? 1 : cfg('reactWeak')) * this.mod('react', 1) * this.gif('react') * (1 + this.tal('alchimie')), big = e.def.boss ? 0.2 : e.r > 25 ? 0.6 : 1;
      e.markT = 0; e.reactCd = cfg('reactCd'); this.reacts++;
      this.emit('react', { x: e.x, y: e.y - e.r, id, r: R.r || 45 });
      const around = r => this.enemies.filter(o => !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < r);
      if (R.pierce && e.sh > 0) { e.sh = 0; this.unshell(e); }
      if (R.slow) for (const o of around(R.r)) if (!(o.sh > 0)) { o.slow = Math.max(o.slowT > 0 ? o.slow : 0, R.slow * (o.def.boss ? 0.4 : 1)); o.slowT = Math.max(o.slowT, R.slowT); }
      if (R.burn) { e.burn = Math.max(e.burnT > 0 ? e.burn : 0, sum * R.burn); e.burnT = R.burnT; e.burnBy = t; e.burnRaw = true; }
      if (R.push && !(e.sh > 0)) { e.d = Math.max(0, e.d - R.push * big); this.place(e); }
      if (R.stun) this.jolt(e, R, sum * R.x, big, t);
      else if (R.r && R.x) for (const o of around(R.r)) this.damage(o, sum * R.x, t, true, true);
      else if (R.x) this.damage(e, sum * R.x, t, true, true);
    }
    /** The short circuit: the target and its nearest neighbours. */
    jolt(e, R, dmg, big, t) {
      const seen = [e];
      for (let i = 0; i < R.n; i++) { const o = this.near(e.x, e.y, 130, seen); if (!o) break; seen.push(o); this.emit('arc', { x: e.x, y: e.y, x2: o.x, y2: o.y }); }
      for (const o of seen) { if (o.stunCd <= 0) { o.stun = Math.max(o.stun, R.stun * big); o.stunCd = 2.5; } this.damage(o, dmg, t, true, true); }
    }
    /** What a type of tower gains or loses on an enemy: rapid ones hunt bosses, area ones break crowds. */
    role(t, e) { const R = TD.ROLES[t.def.type]; return !R || t.def.hero ? 1 : R.all * (e.def.boss ? R.boss : 1); }
    /** Whether a tower counters an enemy, and what its shots are worth then, or otherwise. */
    beats(t, e) { return t.def.contre === e.el; }
    wheel(strong) { return cfg(strong ? 'strongMult' : 'weakMult'); }
    /** Places for the rules of another mode: a shot that lands, an enemy that falls, one that reaches the crystal (true: it does no harm), the last life lost (true: not the end). */
    onHit() {} onKill() {} onArrive() { return false; } onLast() { return false; }
    /** raw: the wheel does not apply (reactions). */
    damage(e, dmg, t, quiet, raw) {
      if (e.dead || e.under > 0 || e.down > 0) return; // under the ground or lying down: out of reach
      const strong = !t || t.def.hero || this.beats(t, e), tally = t || { dealt: 0 };
      if (t && !raw) dmg *= (t.def.hero ? 1 : this.wheel(strong)) * (e.def.armor && t.def.type === 'rapide' ? 1 - cfg('armor') : 1) * this.role(t, e);
      if (e.foamT > 0 && t && !t.def.hero) dmg *= e.foam;
      if (e.sh > 0) { const a = Math.min(e.sh, dmg); e.sh -= a; dmg -= a; tally.dealt += a; e.hit = quiet ? e.hit : 0.8; if (e.sh <= 0) this.unshell(e); if (dmg <= 0) return; }
      const real = Math.min(dmg, e.hp);
      e.hp -= dmg; tally.dealt += real;
      if (!quiet) { e.hit = 1; this.emit('hit', { x: e.x, y: e.y - e.r, id: e.id, n: dmg, strong, by: t && t.k, fx: t ? t.x : e.x, fy: t ? t.y : e.y, boss: !!e.def.boss, armor: !!(t && (e.def.armor && t.def.type === 'rapide' || e.def.boss && t.def.type === 'zone')) }); }
      if (e.hp <= 0) this.kill(e, t);
    }
    /** A shield or a shell gives way; a shelled enemy shows its other element. */
    unshell(e) { this.emit('break', { x: e.x, y: e.y - e.r }); if (e.def.shell && e.el !== e.def.el) { e.el = e.def.el; e.burnT = 0; this.emit('bare', { x: e.x, y: e.y - e.r, el: e.el }); } }
    kill(e, t) {
      if (e.mate) { // a pair falls together, or the first gets up again
        const m = this.enemies.find(o => o.id === e.mate && !o.dead); e.burnT = 0;
        if (m && !(m.down > 0)) { e.down = e.def.twin.for; e.hp = 1; this.emit('down', { x: e.x, y: e.y }); return; }
        e.mate = 0; if (m) { m.mate = 0; m.down = 0; this.emit('pair', { x: (m.x + e.x) / 2, y: (m.y + e.y) / 2 }); this.kill(m, t); }
      }
      if (e.def.rebirth && !e.reborn) { e.reborn = true; e.hp = e.max * e.def.rebirth; e.stun = 1.6; e.stunCd = 4; e.burnT = 0; this.emit('rebirth', { x: e.x, y: e.y }); return; }
      e.dead = true; if (e.bub > 0) this.pop(e); this.kills++; if (this.evK === 'eruption' && !(this.ev.left > 0)) { this.ev.heat += e.r > 25 ? 3 : 1; if (this.ev.heat >= this.evD.need) { this.ev.left = this.evD.hold; this.emit('evt', { what: 'plein', x: this.evAt[0][0], y: this.evAt[0][1] }); } } if (e.gold) this.golds++; if (t) t.kills++;
      const gain = Math.max(1, Math.round(e.def.reward * cfg('rewardMult') * (1 + this.tal('butin')) * this.gif('coins') * (e.gold ? TD.GOLD.reward : 1) * (this.quick ? TD.QUICK.reward : 1) * (this.rush > 0 ? 2 : 1))); if (t && t.def.hero) this.learn(e.def.boss ? 12 : e.r > 25 ? 3 : 1);
      this.money += gain;
      if (e.def.split) for (let i = 0; i < e.def.split.n; i++) this.spawn(e.def.split.k, e.road, Math.max(0, e.d - i * 26), e.wave);
      this.emit('kill', { x: e.x, y: e.y, id: e.id, foe: e.k, boss: e.def.boss, gain, el: e.el, r: e.r, gold: e.gold }); this.onKill(e, t);
    }
    blast(x, y, r, dmg, t) {
      for (const e of [...this.enemies]) if (!e.dead && !(e.def.fly && t.def.type !== 'rapide') && Math.hypot(e.x - x, e.y - y) < r + e.r * 0.5) this.impact(e, dmg, t);
      this.emit('blast', { x, y, r, el: t.def.contre, tower: t.k });
    }

    /** One fixed step. */
    step(dt) {
      if (this.over) return;
      this.t += dt;
      while (this.queue.length && this.queue[0].at <= this.t) { const q = this.queue.shift(); this.spawn(q.k, q.road, 0, this.wave, q.gold); }
      for (const e of this.enemies) if (!e.dead) this.moveEnemy(e, dt);
      for (const t of this.towers) {
        if (t.stun > 0) { t.stun -= dt; if (t.stun <= 0) t.ice = 0; continue; }
        if (t.over > 0) t.over -= dt; t.cd -= dt * (this.haste > 0 ? TD.SPELLS.surcharge.x : 1) * (t.over > 0 ? this.evD.x : 1); t.kick = Math.max(0, t.kick - dt * 6);
        if (t.cd <= 0) { const e = this.target(t); if (e) { this.fire(t, e); t.cd = 1 / t.s.rate; } else t.cd = 0.05; }
      }
      this.stepSpells(dt); this.stepEvent(dt); this.moveShots(dt); this.movePools(dt);
      this.enemies = this.enemies.filter(e => !e.dead);
      if (this.lives <= 0 && !this.onLast()) { this.lives = 0; this.over = 'lose'; this.active = false; this.emit('lose', {}); return; }
      if (this.active && !this.queue.length && !this.enemies.length) this.endWave();
    }
    bonus() { return Math.round((this.quick ? TD.QUICK.reward : 1) * (cfg('waveBonus') + cfg('waveBonusStep') * (this.far(this.wave) - 1))); }
    /** Points along every way, ten units apart: [x, y, distance]. */
    dots() { const cut = r => { const L = []; for (let d = 20; d < r.len; d += 10) { const p = r.at(d); L.push([p.x, p.y, d]); } return L; }; return this.cutUp ??= { sol: this.roads.map(cut), air: this.air.map(cut) }; }
    /** Road seen by a tower, as a share of a road passing right by it, and where its view starts on each way it can hit. */
    sees(t) {
      const R = t.s.range, first = {}, D = this.dots(); let n = 0;
      for (const w of t.def.type === 'rapide' ? ['sol', 'air'] : ['sol']) D[w].forEach((L, i) => { for (const [x, y, d] of L) { if ((x - t.x) ** 2 + (y - t.y) ** 2 > R * R) continue; if (w === 'sol') n += 10; first[w + i] ??= d; } });
      return { near: n / (2 * R), first };
    }
    /** Rates a place for a tower not built yet. mark: 0 sees little road, 1 good, 2 among the best places of this map. near: see sees(). */
    view(k, x, y) {
      const def = TD.TOWERS[k], far = this.padAt(x, y) === 'portee' ? TD.PADS.portee.range : 1, at = (x, y, m) => this.sees({ x, y, def, s: { range: def.range * m } }).near * m, V = TD.VIEW;
      const L = (this.rated ??= {})[k] ??= (() => { const v = [], [W, H] = this.map.size || [1280, 720]; for (let i = V.step; i < W; i += V.step) for (let j = V.step; j < H; j += V.step) if (!this.canPlace(i, j) || this.towers.some(t => Math.hypot(t.x - i, t.y - j) < 30)) { const n = at(i, j, 1); if (n > 0) v.push(n); } v.sort((a, b) => a - b); return [V.good, V.great].map(q => v[Math.floor((v.length - 1) * q)] || 0); })();
      const near = at(x, y, far); return { near, mark: near >= L[1] ? 2 : near >= L[0] ? 1 : 0 };
    }
    /**
     * After a wave, what each tower did: t.last = { n, share of the wave's damage, why }. why: null when it served, 'absent' when no enemy
     * it counters could be hit, 'apres' when they all fell before reaching it, 'loin' when it sees too little road, 'peu' otherwise.
     */
    report() {
      const T = this.towers.filter(t => !t.def.hero && t.w0 != null), did = t => t.dealt - t.w0, all = T.reduce((a, t) => a + did(t), 0), went = this.went || {}; if (!(all > 0)) return;
      for (const t of T) {
        const el = t.def.contre, came = Object.keys(went).filter(k => k.endsWith(el) && (t.def.type === 'rapide' || k.startsWith('sol'))), mates = T.filter(o => o.def.contre === el), sum = mates.reduce((a, o) => a + did(o), 0), paid = mates.reduce((a, o) => a + o.paid, 0);
        let why = null; if (!came.length) why = 'absent';
        else if (mates.length > 1 && did(t) / (sum || 1) < TD.REPORT.weak * t.paid / paid) { const s = this.sees(t); why = s.near < TD.REPORT.near ? 'loin' : came.some(k => s.first[k.slice(0, 4)] < went[k]) ? 'peu' : 'apres'; }
        t.last = { n: this.wave, share: did(t) / all, why }; t.poor = why === 'absent' ? t.poor || 0 : why ? (t.poor || 0) + 1 : 0;
      }
    }
    endWave() {
      this.active = false; this.report();
      const bonus = this.bonus(), h = this.hot; this.hot = null;
      if (h) { const won = this.lives >= h.lives; if (won) this.money += h.prize; this.emit('fierce', { won, n: h.prize }); }
      this.money += bonus; this.emit('clear', { n: this.wave, bonus }); this.heroWave(); this.waveEvent(); this.drawGift(); this.saved = this.snapshot();
      if (this.wave >= this.total) { this.over = 'win'; this.emit('win', {}); }
    }
    moveEnemy(e, dt) {
      if (e.down > 0) { if (!this.enemies.some(o => o.id === e.mate && !o.dead)) { e.down = 0; e.mate = 0; this.kill(e, null); return; } if ((e.down -= dt) <= 0) { e.down = 0; e.hp = e.max * e.def.twin.part; this.emit('up', { x: e.x, y: e.y }); } return; }
      if (e.def.burrow && !(e.stun > 0) && (e.dig -= dt) <= 0) {
        const p = e.def.burrow; if (e.under > 0) { e.under = 0; e.dig = p.every; this.emit('dig', { x: e.x, y: e.y, id: e.id, out: true }); }
        else if (e.d > 60 && this.way(e).len - e.d > 240) { e.under = 1; e.dig = p.for; e.burnT = 0; this.emit('dig', { x: e.x, y: e.y, id: e.id }); } else e.dig = 0.4;
      }
      e.hit = Math.max(0, e.hit - dt * 8);
      e.slowT -= dt; e.stun -= dt; e.stunCd -= dt; e.pushCd -= dt; e.markT -= dt; e.reactCd -= dt; e.foamT -= dt; if (e.bub > 0 && (e.bub -= dt) <= 0) { this.pop(e); if (e.dead) return; }
      if (e.burnT > 0) { e.burnT -= dt; this.damage(e, e.burn * dt, e.burnBy, true, e.burnRaw); if (e.dead) return; }
      this.power(e, dt);
      if (e.def.reshield && e.sh <= 0) { e.re = (e.re ?? e.def.reshield) - dt; if (e.re <= 0) { e.re = e.def.reshield; e.sh = e.shMax * 0.6; } }
      if (e.def.phases) { const n = e.def.phases, el = n[Math.min(n.length - 1, Math.floor((1 - e.hp / e.max) * n.length))]; if (el !== e.el) { e.el = el; this.emit('phase', { x: e.x, y: e.y - 20, el }); } }
      e.d += this.speedOf(e) * dt; this.place(e); if (this.went) { const w = (e.def.fly ? 'air' : 'sol') + e.road + e.el; if (!(this.went[w] > e.d)) this.went[w] = e.d; }
      if (e.d >= this.way(e).len && e.def.steal) { e.dead = true; const n = Math.min(this.money, Math.round(e.def.steal * (1 + this.wave * 0.05))); this.money -= n; this.emit('steal', { x: e.x, y: e.y, n }); return; }
      if (e.d >= this.way(e).len) { if (this.onArrive(e)) return; e.dead = true; this.lives -= e.def.lives; this.leaks[e.el] = (this.leaks[e.el] || 0) + e.def.lives; this.emit('leak', { x: e.x, y: e.y, n: e.def.lives }); }
    }
    near(x, y, r, seen) { let b = null, m = r; for (const e of this.enemies) if (!e.dead && !(e.under > 0) && !(e.down > 0) && !seen.includes(e)) { const q = Math.hypot(e.x - x, e.y - y); if (q < m) { m = q; b = e; } } return b; }
    /** The turtle whose bubble takes a rapid shot meant for this small enemy. */
    coverOf(e) { return e.r > 25 || e.def.fly ? null : this.enemies.find(o => o !== e && !o.dead && o.def.cover && !(o.stun > 0) && Math.hypot(o.x - e.x, o.y - e.y) < o.def.cover.r) || null; }
    strike(s) { // a rapid shot arrives
      const g = s.t.s.splash ? null : this.coverOf(s.e); if (g) { this.emit('cover', { x: s.e.x, y: s.e.y - s.e.r, x2: g.x, y2: g.y, r: g.def.cover.r }); s.e = g; s.tx = g.x; s.ty = g.y; }
      if (s.t.s.splash) this.blast(s.tx, s.ty, s.t.s.splash, s.dmg, s.t); else if (s.e.def.dodge && s.e.stun <= 0 && this.rng() < s.e.def.dodge) this.emit('dodge', { x: s.e.x, y: s.e.y - s.e.r }); else this.impact(s.e, s.dmg, s.t);
      if (s.left > 0) { const n = this.near(s.tx, s.ty, 130, s.seen); if (n) this.shots.push({ t: s.t, e: n, k: s.k, x: s.x, y: s.y, tx: n.x, ty: n.y, dmg: s.dmg * 0.8, left: s.left - 1, seen: [...s.seen, n] }); }
    }
    land(s) { // an area shot lands
      this.blast(s.tx, s.ty, s.splash, s.dmg, s.t);
      if (s.t.s.pool) this.pools.push({ x: s.tx, y: s.ty, r: s.splash * 0.85, left: s.t.s.pool, tick: 0, dmg: s.dmg * 0.22, t: s.t });
      if (s.t.s.bounce) { const seen = this.enemies.filter(e => e.def.fly || Math.hypot(e.x - s.tx, e.y - s.ty) < s.splash); let x = s.tx, y = s.ty; for (let i = 0; i < s.t.s.bounce; i++) { const n = this.near(x, y, 170, seen); if (!n) break; seen.push(n); this.emit('arc', { x, y, x2: n.x, y2: n.y }); this.impact(n, s.dmg * 0.75, s.t); x = n.x; y = n.y; } }
    }
    movePools(dt) {
      for (const p of this.pools) { p.left -= dt; p.tick -= dt; if (p.tick <= 0) { p.tick = 0.4; for (const e of this.enemies) if (!e.dead && !e.def.fly && Math.hypot(e.x - p.x, e.y - p.y) < p.r) this.damage(e, p.dmg, p.t); } }
      this.pools = this.pools.filter(p => p.left > 0);
    }
    moveShots(dt) {
      for (const s of this.shots) {
        if (s.zone) {
          s.age += dt; const f = Math.max(0, Math.min(1, s.age / s.fly));
          s.x = s.x0 + (s.tx - s.x0) * f; s.y = s.y0 + (s.ty - s.y0) * f - Math.sin(f * Math.PI) * 110;
          if (f >= 1) { s.dead = true; this.land(s); }
        } else {
          if (!s.e.dead) { s.tx = s.e.x; s.ty = s.e.y - (s.e.def.fly ? TD.SKY : s.e.r * 0.4); }
          const dx = s.tx - s.x, dy = s.ty - s.y, dd = Math.hypot(dx, dy), go = s.t.def.speed * dt;
          if (dd <= go + 4) { s.dead = true; if (!s.e.dead) this.strike(s); }
          else { s.x += dx / dd * go; s.y += dy / dd * go; }
        }
      }
      this.shots = this.shots.filter(s => !s.dead);
    }
  }
  TD.Sim = Sim;
})(globalThis);
