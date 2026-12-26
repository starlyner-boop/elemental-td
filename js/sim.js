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
      this.map = TD.MAPS[this.mapId];
      this.roads = this.map.paths.map(p => new Road(p));
      this.air = this.map.paths.map(p => new Road([p[0], p[p.length - 1]])); // the flyers' way, straight
      const far = this.air.reduce((a, b) => b.len > a.len ? b : a); this.air = this.air.map(r => r.len < cfg('skyMin') ? far : r);
      this.seed = opts.seed || 1;
      this.t = 0; this.id = 1;
      this.diffId = opts.diff || 'normal'; this.diff = TD.DIFFS[this.diffId];
      this.talents = Object.assign({}, opts.talents); this.day = opts.day || null; this.mods = this.day ? this.day.mods : []; if (this.day) this.seed = this.day.seed; this.boltT = 0;
      this.money = cfg('startMoney') + (this.map.money || 0) + this.tal('bourse'); this.lives = Math.round(cfg('startLives') / 60 * this.diff.lives) + this.tal('remparts'); this.lives = this.mod('lives', this.lives);
      this.maxLives = this.lives; this.endless = !!opts.endless;
      this.wave = 0;          // waves started
      this.active = false;    // a wave is running
      this.over = null;       // 'win' | 'lose'
      this.enemies = []; this.towers = []; this.shots = []; this.pools = []; this.meteors = []; this.queue = [];
      this.fx = []; this.wantFx = !!opts.fx; // events for the screen and the sound
      this.kills = 0; this.reacts = 0; this.leaks = {}; this.golds = 0; this.cds = {}; for (const k in TD.SPELLS) this.cds[k] = 0; this.haste = 0;
    }
    /** The value a daily rule gives to a field, or the usual one. */
    mod(f, usual) { for (const k of this.mods) if (TD.MODS[k][f] != null) return TD.MODS[k][f]; return usual; }
    /** What a lasting upgrade adds: its level times its gain. */
    tal(k) { return (this.talents[k] || 0) * TD.TALENTS[k].v; }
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
    get total() { return this.endless ? Infinity : this.day ? TD.DAY_WAVES : TD.WAVES.length; }
    /** A wave's groups; past the last one, endless mode replays the hardest ten, ever larger. */
    waveDef(n) {
      const W = TD.WAVES; if (n > this.total) return null;
      if (n <= W.length) return this.day && this.day.rot ? W[n - 1].map(([k, ...q]) => [this.turn(k), ...q]) : W[n - 1];
      if (!this.endless) return null;
      const x = n - W.length, base = W[W.length - 10 + (x - 1) % 10];
      return base.map(([k, c, gap, delay]) => [k, TD.ENEMIES[k].boss ? 1 + Math.floor(x / 20) : Math.round(c * (1 + x * 0.04)), gap / (1 + x * 0.03), delay]);
    }
    /** The daily challenge turns the wheel: each base kind becomes the one of another element. */
    turn(k) { const f = TD.FLYERS.indexOf(k); if (f >= 0) return TD.FLYERS[(f + this.day.rot) % 4]; const i = TD.KINDS.indexOf(k); return i < 0 ? k : TD.KINDS[(i + this.day.rot * 2) % 8]; }
    /** After a win: the same defence against waves without end. */
    goEndless() { this.endless = true; this.over = null; }
    hpScale(n) { return cfg('hpMult') * this.diff.hp * (this.map.hp || 1) * (this.day ? cfg('dayHp') : 1) * Math.pow(cfg('hpGrowth'), n - 1); }
    /** Whether the next wave can be called while this one still walks: all of it is out, and no boss is left. */
    canCall() { return this.active && !this.over && !this.queue.length && !!this.waveDef(this.wave + 1) && !this.enemies.some(e => e.def.boss); }
    startWave() {
      if (this.over || (this.active && !this.canCall())) return false;
      const def = this.waveDef(this.wave + 1);
      if (!def) return false;
      if (this.active) { const bonus = Math.round(this.bonus() * (1 + cfg('earlyBonus'))); this.money += bonus; this.emit('clear', { n: this.wave, bonus, early: true }); this.saved = this.snapshot(); }
      this.wave++; this.active = true;
      this.queue = [];
      for (const [k, n, gap, delay] of def) for (let i = 0; i < n; i++) this.queue.push({ k, at: this.t + delay + i * gap, road: i % this.roads.length });
      this.queue.sort((a, b) => a.at - b.at);
      if (this.wave >= TD.GOLD.from && !def.some(g => TD.ENEMIES[g[0]].boss)) for (let i = this.mod('gold', 1); i--;) this.queue[Math.floor((0.3 + this.rng() * 0.6) * this.queue.length)].gold = true;
      this.emit('wave', { n: this.wave });
      return true;
    }
    spawn(k, road, d = 0, wave = this.wave, gold = false) {
      const def = TD.ENEMIES[k], hp = Math.round(def.hp * this.hpScale(wave) * (gold ? TD.GOLD.hp : 1));
      const e = { id: this.id++, k, def, el: def.el, hp, max: hp, d, road, x: 0, y: 0, r: def.r, flip: 1, hit: 0, slow: 0, slowT: 0, stun: 0, stunCd: 0, pushCd: 0, burn: 0, burnT: 0, mark: null, markT: 0, reactCd: 0, born: this.t, wave, gold };
      if (def.shield) e.sh = e.shMax = Math.round(hp * def.shield);
      if (!e.sh && def.r < 25 && this.mod('shield', 0)) e.sh = e.shMax = Math.round(hp * this.mod('shield', 0));
      if (def.shell) { e.sh = e.shMax = Math.round(hp * def.shell.part); e.el = def.shell.el; }
      e.pw = 1 + this.rng() * 1.5; e.boost = 0; e.boostX = 1;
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
      if (p.x) { this.haste = p.for; for (const t of this.towers) t.stun = 0; }
      this.emit('spell', { x: x || (this.map.size || [1280])[0] / 2, y: y || (this.map.size || [0, 720])[1] / 2, spell: k });
      return true;
    }
    cdOf(k) { return TD.SPELLS[k].cd * this.mod('cd', 1) * (1 - this.tal('grimoire')); }
    stepSpells(dt) {
      if (this.active) for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
      this.haste = Math.max(0, this.haste - dt);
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

    // ---- Towers
    canPlace(x, y) {
      const R = TD.TOWER_R;
      const [w, h] = this.map.size || [1280, 720];
      if (x < R || y < R + 14 || x > w - R || y > h - R) return 'bord';
      if (this.roads.some(r => r.dist(x, y) < TD.PATH_HALF + R - 4)) return 'chemin';
      if (this.towers.some(t => Math.hypot(t.x - x, t.y - y) < R * 2 - 2)) return 'tour';
      if (this.map.rocks.some(o => Math.hypot(o[0] - x, o[1] - y) < o[2] + R - 6)) return 'obstacle';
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
    snapshot() { return { len: Math.round(this.roads[0].len), t: Math.round(this.t), leaks: Object.assign({}, this.leaks), golds: this.golds, reacts: this.reacts, day: this.day, talents: this.talents, max: this.maxLives, map: this.mapId, diff: this.diffId, endless: this.endless, seed: this.seed, wave: this.wave, money: this.money, lives: this.lives, kills: this.kills, cds: Object.assign({}, this.cds), towers: this.towers.map(t => [t.k, Math.round(t.x), Math.round(t.y), t.lvl, t.spec, t.paid, t.mode, Math.round(t.dealt), t.kills]) }; }
    static restore(d, opts = {}) {
      if (!d || !TD.MAPS[d.map] || !TD.DIFFS[d.diff] || !Array.isArray(d.towers)) return null;
      const s = new Sim(Object.assign({ map: d.map, diff: d.diff, seed: d.seed, endless: d.endless, talents: d.talents, day: d.day }, opts)); s.seed = d.seed; s.t = d.t || 0; s.leaks = Object.assign({}, d.leaks); s.golds = d.golds || 0; s.reacts = d.reacts || 0; s.maxLives = d.max || s.maxLives;
      Object.assign(s, { wave: d.wave, money: d.money, lives: d.lives, kills: d.kills }); Object.assign(s.cds, d.cds);
      s.moved = d.towers.length > 0 && (d.len != null ? Math.abs(d.len - s.roads[0].len) > 2 : !!s.map.size); // the road was redrawn since: every tower is paid back whole
      for (const [k, x, y, lvl, spec, paid, mode, dealt, kills] of d.towers) if (s.moved) s.money += paid; else if (TD.TOWERS[k]) s.towers.push({ id: s.id++, k, def: TD.TOWERS[k], x, y, cd: 0.2, paid, ang: 0, kick: 0, lvl, spec, stun: 0, dealt, kills, mode });
      s.refresh(); return s;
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
      const s = Object.assign({}, p, {
        dmg: d.dmg * cfg('upDmg') ** n * (p.xdmg || 1) * (b.dmg || 1), rate: d.rate * cfg('upRate') ** n * (p.xrate || 1) * (b.rate || 1),
        range: d.range * cfg('upRange') ** n * (p.xrange || 1) * (b.range || 1), splash: p.splash || (d.splash || 0) * (p.xsplash || 1),
      });
      for (const o of this.towers) if (o !== t && o.spec != null && TD.SPECS[o.k][o.spec].guard && Math.hypot(o.x - t.x, o.y - t.y) < TD.SPECS[o.k][o.spec].guard) { if (!s.guarded) s.rate *= 1.15; s.guarded = true; }
      return s;
    }
    /** Price of the next step: level 2, level 3, then a specialisation; null when complete. */
    upgradeCost(t) { return t.spec != null ? null : Math.round(this.cost(t.k) * this.mod('up', 1) * cfg(['upCost2', 'upCost3', 'upCostSpec'][t.lvl - 1]) / 5) * 5; }
    /** Raises a level, or at level 3 takes specialisation 0 or 1. */
    upgrade(t, spec) {
      const c = this.upgradeCost(t);
      if (c == null || this.money < c || this.over) return false;
      if (t.lvl === 3) { if (spec !== 0 && spec !== 1) return false; t.spec = spec; } else t.lvl++;
      this.money -= c; t.paid += c; this.refresh(); this.emit('upgrade', { x: t.x, y: t.y, spec: t.spec });
      return true;
    }

    target(t, skip) {
      let best = null, score = -Infinity;
      for (const e of this.enemies) {
        if (e.dead || e.d < 20 || (e.def.fly && t.def.type === 'zone') || (skip && skip.includes(e))) continue;
        const dd = Math.hypot(e.x - t.x, e.y - t.y);
        if (dd > t.s.range + e.r * 0.5) continue;
        const left = this.way(e).len - e.d;
        const v = t.mode === 'fort' ? e.hp : t.mode === 'proche' ? -dd : t.mode === 'dernier' ? left : -left;
        // an enemy the tower counters comes first: the wheel should help, not fight the player
        const s = v + (e.el === t.def.contre ? 1e6 : 0);
        if (s > score) { score = s; best = e; }
      }
      return best;
    }
    fire(t, e) {
      t.ang = Math.atan2(e.y - t.y, e.x - t.x); t.kick = 1;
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
      const r = e.def.rage;
      return e.def.speed * this.mod('speed', 1) * (e.slowT > 0 ? 1 - e.slow : 1) * (r && e.hp < e.max * r.under ? r.x : 1) * (e.boost > 0 ? e.boostX : 1) * (e.def.bare && !(e.sh > 0) ? e.def.bare : 1);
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
      if (e.dead) return;
      const s = t.s;
      if (s.crit && this.rng() < s.crit) { dmg *= s.critX; this.emit('crit', { x: e.x, y: e.y - e.r }); }
      if (s.heavy && e.r > 25) dmg *= s.heavy;
      if (s.slow && !(e.sh > 0)) { const w = s.slow * (e.def.boss ? 0.4 : 1); e.slow = Math.max(e.slowT > 0 ? e.slow : 0, w); e.slowT = s.slowT; }
      if (s.stun && e.stunCd <= 0) { e.stun = s.stun * (e.def.boss ? 0.25 : e.r > 25 ? 0.5 : 1); e.stunCd = 2.5; }
      if (s.push && e.pushCd <= 0 && !(e.sh > 0)) { e.d = Math.max(0, e.d - s.push * (e.def.boss ? 0.15 : e.r > 25 ? 0.4 : 1)); e.pushCd = 3; this.place(e); }
      if (s.burn) { e.burn = Math.max(e.burnT > 0 ? e.burn : 0, dmg * s.burn); e.burnT = s.burnT; e.burnBy = t; e.burnRaw = false; }
      this.mark(e, dmg, t); this.damage(e, dmg, t);
    }
    /** Leaves the tower's family on the enemy; a second family sets off their reaction. */
    mark(e, dmg, t) {
      const f = TD.FAMILY[t.def.contre];
      if (!(e.markT > 0) || e.mark === f) { e.mark = f; e.markT = 4; e.markDmg = dmg; return; }
      if (e.reactCd > 0) return;
      const id = [e.mark, f].sort().join('+'), R = TD.REACTIONS[id], sum = (dmg + e.markDmg) * cfg('reactDmg') * (t.def.contre === e.el ? 1 : cfg('reactWeak')) * this.mod('react', 1) * (1 + this.tal('alchimie')), big = e.def.boss ? 0.2 : e.r > 25 ? 0.6 : 1;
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
    /** raw: the wheel does not apply (reactions). */
    damage(e, dmg, t, quiet, raw) {
      if (e.dead) return;
      const strong = !t || t.def.contre === e.el, tally = t || { dealt: 0 };
      if (t && !raw) dmg *= (strong ? cfg('strongMult') : cfg('weakMult')) * (e.def.armor && t.def.type === 'rapide' ? 1 - cfg('armor') : 1);
      if (e.sh > 0) { const a = Math.min(e.sh, dmg); e.sh -= a; dmg -= a; tally.dealt += a; e.hit = quiet ? e.hit : 0.8; if (e.sh <= 0) this.unshell(e); if (dmg <= 0) return; }
      const real = Math.min(dmg, e.hp);
      e.hp -= dmg; tally.dealt += real;
      if (!quiet) { e.hit = 1; this.emit('hit', { x: e.x, y: e.y - e.r, id: e.id, n: dmg, strong, by: t && t.k, fx: t ? t.x : e.x, fy: t ? t.y : e.y, armor: !!(t && e.def.armor && t.def.type === 'rapide') }); }
      if (e.hp <= 0) this.kill(e, t);
    }
    /** A shield or a shell gives way; a shelled enemy shows its other element. */
    unshell(e) { this.emit('break', { x: e.x, y: e.y - e.r }); if (e.def.shell && e.el !== e.def.el) { e.el = e.def.el; e.burnT = 0; this.emit('bare', { x: e.x, y: e.y - e.r, el: e.el }); } }
    kill(e, t) {
      if (e.def.rebirth && !e.reborn) { e.reborn = true; e.hp = e.max * e.def.rebirth; e.stun = 1.6; e.stunCd = 4; e.burnT = 0; this.emit('rebirth', { x: e.x, y: e.y }); return; }
      e.dead = true; this.kills++; if (e.gold) this.golds++; if (t) t.kills++;
      const gain = Math.max(1, Math.round(e.def.reward * cfg('rewardMult') * (1 + this.tal('butin')) * (e.gold ? TD.GOLD.reward : 1)));
      this.money += gain;
      if (e.def.split) for (let i = 0; i < e.def.split.n; i++) this.spawn(e.def.split.k, e.road, Math.max(0, e.d - i * 26), e.wave);
      this.emit('kill', { x: e.x, y: e.y, id: e.id, gain, el: e.el, r: e.r, gold: e.gold });
    }
    blast(x, y, r, dmg, t) {
      for (const e of [...this.enemies]) if (!e.dead && !(e.def.fly && t.def.type === 'zone') && Math.hypot(e.x - x, e.y - y) < r + e.r * 0.5) this.impact(e, dmg, t);
      this.emit('blast', { x, y, r, el: t.def.contre, tower: t.k });
    }

    /** One fixed step. */
    step(dt) {
      if (this.over) return;
      this.t += dt;
      while (this.queue.length && this.queue[0].at <= this.t) { const q = this.queue.shift(); this.spawn(q.k, q.road, 0, this.wave, q.gold); }
      for (const e of this.enemies) if (!e.dead) this.moveEnemy(e, dt);
      for (const t of this.towers) {
        if (t.stun > 0) { t.stun -= dt; continue; }
        t.cd -= dt * (this.haste > 0 ? TD.SPELLS.surcharge.x : 1); t.kick = Math.max(0, t.kick - dt * 6);
        if (t.cd <= 0) { const e = this.target(t); if (e) { this.fire(t, e); t.cd = 1 / t.s.rate; } else t.cd = 0.05; }
      }
      this.stepSpells(dt); this.moveShots(dt); this.movePools(dt);
      this.enemies = this.enemies.filter(e => !e.dead);
      if (this.lives <= 0) { this.lives = 0; this.over = 'lose'; this.active = false; this.emit('lose', {}); return; }
      if (this.active && !this.queue.length && !this.enemies.length) this.endWave();
    }
    bonus() { return cfg('waveBonus') + cfg('waveBonusStep') * (this.wave - 1); }
    endWave() {
      this.active = false;
      const bonus = this.bonus();
      this.money += bonus; this.emit('clear', { n: this.wave, bonus }); this.saved = this.snapshot();
      if (this.wave >= this.total) { this.over = 'win'; this.emit('win', {}); }
    }
    moveEnemy(e, dt) {
      e.hit = Math.max(0, e.hit - dt * 8);
      e.slowT -= dt; e.stun -= dt; e.stunCd -= dt; e.pushCd -= dt; e.markT -= dt; e.reactCd -= dt;
      if (e.burnT > 0) { e.burnT -= dt; this.damage(e, e.burn * dt, e.burnBy, true, e.burnRaw); if (e.dead) return; }
      this.power(e, dt);
      if (e.def.reshield && e.sh <= 0) { e.re = (e.re ?? e.def.reshield) - dt; if (e.re <= 0) { e.re = e.def.reshield; e.sh = e.shMax * 0.6; } }
      if (e.def.phases) { const n = e.def.phases, el = n[Math.min(n.length - 1, Math.floor((1 - e.hp / e.max) * n.length))]; if (el !== e.el) { e.el = el; this.emit('phase', { x: e.x, y: e.y - 20, el }); } }
      e.d += this.speedOf(e) * dt; this.place(e);
      if (e.d >= this.way(e).len) { e.dead = true; this.lives -= e.def.lives; this.leaks[e.el] = (this.leaks[e.el] || 0) + e.def.lives; this.emit('leak', { x: e.x, y: e.y, n: e.def.lives }); }
    }
    near(x, y, r, seen) { let b = null, m = r; for (const e of this.enemies) if (!e.dead && !seen.includes(e)) { const q = Math.hypot(e.x - x, e.y - y); if (q < m) { m = q; b = e; } } return b; }
    strike(s) { // a rapid shot arrives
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
