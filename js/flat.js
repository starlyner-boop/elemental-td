// PROTOTYPE - NOT FOR PRODUCTION
// The plan view: the same game drawn flat with a pen of light, for a device without WebGL2 or by choice. Reads the simulation, never changes it.
(function (root) {
  const TD = root.TD, PI2 = Math.PI * 2, W = 1280, H = 720, R = Math.random, made = {};
  const poly = (g, n, x, y, r, a = -Math.PI / 2, in_ = 0) => { g.beginPath(); const m = in_ ? n * 2 : n; for (let i = 0; i < m; i++) { const q = in_ && i % 2 ? r * in_ : r; g.lineTo(x + Math.cos(a + i / m * PI2) * q, y + Math.sin(a + i / m * PI2) * q); } g.closePath(); };
  const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.lineJoin = 'round'; g.translate(w / 2, h / 2); fn(g); return c; };
  const once = (key, w, h, fn) => made[key] || (made[key] = canvas(w, h, fn));
  const plate = (g, c, r, n = 6) => { g.shadowColor = c; g.shadowBlur = 10; poly(g, n, 0, 0, r, Math.PI / 6); g.fillStyle = '#10141d'; g.fill(); g.lineWidth = 3; g.strokeStyle = c; g.stroke(); g.shadowBlur = 0; };

  /** A tower: a six-sided plate in the light of its family; arrows for the rapid ones, rings for the area ones; a mark a level. */
  TD.towerSprite = (k, f = 0, lvl = 1, spec = null) => {
    if (TD.HEROES[k]) { const c = TD.heroC(k); return once('h' + k, 84, 84, g => { plate(g, c, 34, 8); poly(g, 5, 0, 0, 22, -Math.PI / 2, 0.5); g.fillStyle = c; g.fill(); }); }
    const d = TD.TOWERS[k], [c, l] = TD.famC(d.contre); return once(`t${k}${lvl}${spec}`, 84, 84, g => {
      plate(g, c, 33); g.strokeStyle = l; g.lineWidth = 5; const n = Math.min(3, lvl);
      if (d.type === 'rapide') for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 11 - 4; g.beginPath(); g.moveTo(x, -11); g.lineTo(x + 10, 0); g.lineTo(x, 11); g.stroke(); } else for (let i = 0; i < n; i++) { g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 5 + i * 7, 0, PI2); g.stroke(); }
      if (spec != null) { g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; poly(g, spec ? 4 : 3, 0, 0, 40, -Math.PI / 2); g.stroke(); }
    });
  };
  const SIDES = { feu: [3, 0], glace: [6, 0], vent: [4, 0], foudre: [4, 0.45] };
  /** An enemy: a shape by element, filled when armoured, wings for a flyer, a crown of points for a boss. */
  TD.enemySprite = (k, f = 0, white = false, st = null) => {
    const d = TD.ENEMIES[k], el = st === 'coque' ? d.shell.el : TD.ELEMENTS[st] ? st : d.el, E = TD.ELEMENTS[el], r = d.r, [n, q] = SIDES[el], s = Math.ceil(r * 3.2) + 12;
    return once(`e${k}${white}${el}${st}`, s, s, g => { g.shadowColor = E.c; g.shadowBlur = 8; if (d.boss) { poly(g, 12, 0, 0, r * 1.35, 0, 0.86); g.strokeStyle = E.l; g.lineWidth = 2; g.stroke(); } if (d.fly) { g.beginPath(); g.moveTo(-r * 1.4, r * 0.5); g.lineTo(0, -r * 0.8); g.lineTo(r * 1.4, r * 0.5); g.lineTo(0, r * 0.1); g.closePath(); } else poly(g, n, 0, 0, r, -Math.PI / 2, q); g.fillStyle = white ? '#ffffff' : d.armor || d.boss || st === 'coque' ? E.c : '#141926'; g.fill(); g.lineWidth = 3; g.strokeStyle = white ? '#ffffff' : E.c; g.stroke(); g.shadowBlur = 0; if (d.special) { g.beginPath(); g.arc(0, 0, r * 0.28, 0, PI2); g.fillStyle = E.l; g.fill(); } });
  };
  TD.elementSprite = e => TD.emblem(e);

  class View {
    constructor(cv) { this.cv = cv; cv.width = W; cv.height = H; this.g = cv.getContext('2d', { alpha: false }); this.t = 0; this.shake = 0; this.clear(); }
    clear() { this.parts = []; this.rings = []; this.lines = []; this.texts = []; this.red = 0; this.white = 0; }
    setMap(sim) { const [w, h] = sim.map.size || [W, H], n = Math.max(H, h, Math.ceil(w * H / W)); if (this.cv.height !== n) { this.cv.height = n; this.cv.width = Math.round(n * W / H); } this.ground = this.paintGround(sim); this.gridKey = this.keyOf(sim); this.clear(); }
    keyOf(sim) { return sim.cells ? sim.cells.length + ',' + (sim.map.pads || []).length : ''; }
    /** The board, once: the slab, its grid, the road and its lit edges. */
    paintGround(sim) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), m = sim.map, L = TD.LIGHTS[m.theme || 'pre'], [w, h] = m.size || [W, H]; c.width = this.cv.width; c.height = this.cv.height; g.fillStyle = '#07090e'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#121721'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(150,180,230,.09)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= w; x += 80) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y <= h; y += 80) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
      for (const [x, y, r, kind] of m.rocks || []) { if (kind === 'eau') { g.beginPath(); g.arc(x, y, r, 0, PI2); g.fillStyle = '#05070b'; g.fill(); g.strokeStyle = L.pit; g.lineWidth = 3; g.stroke(); } else { poly(g, kind === 'arbres' ? 5 : 6, x, y, r * 0.8, x); g.fillStyle = '#232a38'; g.fill(); g.strokeStyle = '#3a4458'; g.lineWidth = 2; g.stroke(); } }
      g.lineJoin = 'round'; for (const [lw, col] of [[64, L.acc], [58, '#080a10']]) for (const r of sim.roads) { g.beginPath(); r.pts.forEach(([x, y]) => g.lineTo(x, y)); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); }
      g.setLineDash([3, 22]); for (const r of sim.roads) { g.beginPath(); r.pts.forEach(([x, y]) => g.lineTo(x, y)); g.strokeStyle = L.acc; g.globalAlpha = 0.55; g.lineWidth = 5; g.stroke(); } g.globalAlpha = 1; g.setLineDash([]);
      for (const [x, y, k] of m.pads || []) { g.beginPath(); g.arc(x, y, 31, 0, PI2); g.strokeStyle = TD.PADS[k].c; g.lineWidth = 3; g.stroke(); } return c;
    }
    ring(x, y, r, c, T = 0.35, w = 3) { this.rings.push({ x, y, r, c, t: T, T, w }); }
    burst(x, y, c, n, v = 160, T = 0.45) { if (this.lite) n >>= 1; for (let i = 0; i < n && this.parts.length < 400; i++) { const a = R() * PI2, s = v * (0.3 + R() * 0.7); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: T, T, c }); } }
    say(s, x, y, c, big) { if (this.texts.length < 14) this.texts.push({ s: TD.tr(s), x, y, c, t: big ? 1.1 : 0.7, big }); }
    react(ev) {
      const { x, y } = ev, E = TD.ELEMENTS[ev.el];
      switch (ev.k) {
        case 'kill': this.ring(x, y, ev.r * (ev.boss ? 5 : 1.9), E.c, ev.boss ? 0.8 : 0.3); this.burst(x, y, E.l, ev.boss ? 70 : ev.r > 25 ? 20 : 9); this.say('+' + ev.gain, x, y - ev.r, '#ffd98c'); if (ev.boss) { this.white = 0.5; this.shake = 0.6; } break;
        case 'blast': { const c = TD.TOWERS[ev.tower] ? TD.famC(TD.TOWERS[ev.tower].contre)[0] : '#ffffff'; this.ring(x, y, ev.r, c); this.burst(x, y, c, 10, 220); break; }
        case 'boom': this.ring(x, y, 200, '#ff9a5a', 0.6, 8); this.burst(x, y, '#ffc89a', 50, 380, 0.7); this.shake = 0.5; break;
        case 'leak': this.red = 0.5; this.shake = 0.3; this.say('-' + ev.n, x, y - 40, '#ff6a6a', true); break;
        case 'react': { const Q = TD.REACTIONS[ev.id]; this.ring(x, y, ev.r, Q.c); this.say(Q.nom, x, y - 24, '#ffffff', true); break; }
        case 'arc': case 'shock': case 'cover': case 'blink': this.lines.push({ x, y, x2: ev.x2, y2: ev.y2, t: 0.16, c: ev.k === 'cover' ? '#9fe4ff' : '#c9a8ff' }); break;
        case 'build': case 'upgrade': this.ring(x, y, 60, '#ffffff'); break; case 'sell': this.ring(x, y, 44, '#ffcf4a'); break;
        case 'heroUp': case 'grow': this.ring(x, y, 80, '#6cf0ff', 0.6, 4); break; case 'hero': this.ring(x, y, ev.r || 300, '#ffffff', 0.6, 6); this.shake = 0.2; break;
        case 'crit': this.say('×4', x, y, '#ffce7a', true); break; case 'dodge': this.say('Esquive', x, y, '#b8ffe0'); break; case 'phase': this.ring(x, y, 150, E.c, 0.7, 6); this.say(E.nom, x, y - 50, E.l, true); break; case 'rebirth': this.ring(x, y, 180, '#ff8a3a', 0.8, 7); break;
        case 'evt': if (x != null) this.ring(x, y, 70, '#ffffff', 0.5); break; case 'chain': this.ring(x, y, ev.r, '#ffb48a', 0.3, 4); this.burst(x, y, '#ffb48a', 8, 220); break;
      }
    }
    draw(sim, ui = {}, dt = 1 / 60) {
      const g = this.g, t = this.t += dt, spin = (e, f) => { g.save(); g.translate(e.x, e.y); f(); g.restore(); }; if (this.keyOf(sim) !== this.gridKey) { this.ground = this.paintGround(sim); this.gridKey = this.keyOf(sim); }
      this.shake = Math.max(0, this.shake - dt); g.setTransform(1, 0, 0, 1, this.shake > 0 && !this.still ? Math.sin(t * 70) * 5 * this.shake : 0, 0); g.drawImage(this.ground, 0, 0); g.font = '700 20px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
      const say = (s, x, y, c, px = 20) => { g.font = `700 ${px}px system-ui, sans-serif`; g.strokeStyle = 'rgba(5,7,12,.85)'; g.lineWidth = 5; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }, circle = (x, y, r, c, w = 2, fill) => { g.beginPath(); g.arc(x, y, r, 0, PI2); if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
      if (sim.cells) this.grid(sim, ui, say);
      for (const r of sim.roads) { const p = r.pts[r.pts.length - 1], q = r.at(sim.cells ? 0 : 40), f = Math.max(0, sim.lives / sim.maxLives); g.save(); g.translate(p[0], p[1]); poly(g, 4, 0, 0, 26); g.fillStyle = f < 0.34 ? '#ff5a5a' : '#8fdcff'; g.shadowColor = g.fillStyle; g.shadowBlur = 22; g.fill(); g.restore(); g.beginPath(); g.arc(p[0], p[1], 40, -Math.PI / 2, -Math.PI / 2 + PI2 * f); g.strokeStyle = f < 0.34 ? '#ff5a5a' : '#8fdcff'; g.lineWidth = 4; g.stroke(); circle(q.x, q.y, 24 + Math.sin(t * 4) * 2, TD.LIGHTS[sim.map.theme || 'pre'].acc, 4, '#05070b'); }
      for (const p of sim.pools) circle(p.x, p.y, p.r, '#ff6a2c', 2, 'rgba(255,90,30,.3)'); this.event(sim, circle, say);
      if (ui.sel) circle(ui.sel.x, ui.sel.y, ui.sel.s.range, '#ffffff', 2, 'rgba(255,255,255,.06)');
      if (ui.mark) circle(ui.mark[0], ui.mark[1], 40 + Math.sin(t * 6) * 5, '#ffffff', 4);
      for (const o of sim.towers) spin(o, () => { const s = TD.towerSprite(o.k, 0, o.lvl, o.spec); if (o.stun > 0) g.globalAlpha = 0.4; if (!o.def.hero && o.def.type === 'rapide') g.rotate(o.ang); const k = 1 - (o.kick || 0) * 0.1; g.scale(k, k); g.drawImage(s, -s.width / 2, -s.height / 2); g.globalAlpha = 1; });
      for (const o of sim.towers) if (o.top) circle(o.x, o.y, 40, '#ffcf4a', 3);
      for (const e of sim.enemies) spin(e, () => { const d = e.def, s = TD.enemySprite(e.k, 0, e.hit > 0.6, d.shell ? (e.sh > 0 ? 'coque' : 'nu') : d.phases ? e.el : null); if (e.under > 0) g.globalAlpha = 0.25; if (e.down > 0) g.globalAlpha = 0.5; g.drawImage(s, -s.width / 2, -s.height / 2 - (d.fly ? 14 : 0)); g.globalAlpha = 1; if (e.sh > 0 && !d.shell) circle(0, 0, e.r + 6, '#9fe4ff', 3); if (e.gold) circle(0, 0, e.r + 5, '#ffcf4a', 4); if (e.slowT > 0) circle(0, 0, e.r + 2, '#62d8ff', 2); if (e.hp < e.max || d.boss) { const w = e.r * 1.6; g.fillStyle = 'rgba(5,7,12,.8)'; g.fillRect(-w / 2 - 1, -e.r - 15, w + 2, 6); g.fillStyle = TD.ELEMENTS[e.el].c; g.fillRect(-w / 2, -e.r - 14, w * Math.max(0, e.hp / e.max), 4); } if (this.symbols) g.drawImage(TD.elementSprite(e.el), -11, -e.r - 38, 22, 22); });
      for (const s of sim.shots) if (!s.zone || s.age >= 0) { const c = TD.TOWERS[s.k] ? TD.famC(TD.TOWERS[s.k].contre)[1] : '#ffffff', y = s.y + (s.zone ? 0 : 14); g.shadowColor = c; g.shadowBlur = 8; g.fillStyle = c; g.beginPath(); g.arc(s.x, y, s.zone ? 8 : 4, 0, PI2); g.fill(); g.shadowBlur = 0; }
      for (const m of sim.meteors) { circle(m.x, m.y, m.r, '#ff8a3c', 4); g.strokeStyle = '#ffb870'; g.lineWidth = 14; g.beginPath(); g.moveTo(m.x + m.t * 260, m.y - m.t * 620); g.lineTo(m.x + m.t * 330, m.y - m.t * 760); g.stroke(); }
      for (const r of this.rings) { r.t -= dt; const f = 1 - Math.max(0, r.t) / r.T; g.globalAlpha = 1 - f; circle(r.x, r.y, r.r * (0.25 + 0.75 * f), r.c, r.w); } this.rings = this.rings.filter(r => r.t > 0); g.globalAlpha = 1;
      for (const l of this.lines) { l.t -= dt; g.strokeStyle = l.c; g.lineWidth = 3; g.beginPath(); g.moveTo(l.x, l.y); for (let i = 1; i < 5; i++) g.lineTo(l.x + (l.x2 - l.x) * i / 5 + (R() - 0.5) * 18, l.y + (l.y2 - l.y) * i / 5 + (R() - 0.5) * 18); g.lineTo(l.x2, l.y2); g.stroke(); } this.lines = this.lines.filter(l => l.t > 0);
      for (const p of this.parts) { p.t -= dt; g.globalAlpha = Math.max(0, p.t / p.T); g.strokeStyle = p.c; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x, p.y); p.x += p.vx * dt; p.y += p.vy * dt; g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke(); } this.parts = this.parts.filter(p => p.t > 0); g.globalAlpha = 1;
      if (sim.haste > 0) for (const o of sim.towers) circle(o.x, o.y, 36 + (t * 30 + o.id * 7) % 12, '#ffd24a', 2);
      if (ui.aim) circle(ui.aim.x, ui.aim.y, TD.SPELLS.meteore.r, '#ff8a3c', 4, 'rgba(255,120,40,.2)');
      if (ui.pad) { circle(ui.pad.x, ui.pad.y, 38 + Math.sin(t * 6) * 3, TD.PADS[ui.pad.k].c, 4); say(TD.tr(TD.PADS[ui.pad.k].txt), ui.pad.x, Math.max(24, ui.pad.y - 54), '#ffffff', 24); }
      if (ui.ghost) { const { x, y, ok, kind, mark, pad } = ui.ghost, d = TD.TOWERS[kind] || TD.HEROES[kind], c = ok ? ['#ff9c6a', '#ffe08a', '#7dffb0'][mark] || '#ffffff' : '#ff4a4a'; circle(x, y, d.range, c, 3, ok ? 'rgba(255,255,255,.06)' : 'rgba(255,60,60,.12)'); g.globalAlpha = ok ? 0.95 : 0.5; const s = TD.towerSprite(kind, 0, 1); g.drawImage(s, x - s.width / 2, y - s.height / 2); g.globalAlpha = 1; if (ok && mark != null) say(TD.tr(['Voit peu de chemin', 'Bonne vue', 'Vue excellente'][mark]), x, y - 52, c, 22); if (pad) say(TD.tr(TD.PADS[pad].txt), x, y - (mark != null ? 80 : 52), '#ffffff', 24); }
      for (const l of this.texts) { l.t -= dt; l.y -= dt * 34; say(l.s, l.x, l.y, l.c, l.big ? 26 : 18); } this.texts = this.texts.filter(l => l.t > 0);
      this.red = Math.max(0, this.red - dt); this.white = Math.max(0, this.white - dt); if (this.red > 0 || this.white > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = this.red > 0 ? `rgba(255,40,50,${(this.red * 0.4).toFixed(2)})` : `rgba(255,255,255,${(this.white * 0.6).toFixed(2)})`; g.fillRect(0, 0, this.cv.width, this.cv.height); }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    /** What the world does of its own. */
    event(sim, circle, say) {
      const k = sim.evK, v = sim.ev, at = sim.evAt, p = Math.sin(this.t * 5) * 4; if (!k) return;
      if (k === 'papillon' && v.fly && v.fly.x != null) circle(v.fly.x, v.fly.y - 30, 16 + p, '#ffcf4a', 4, 'rgba(255,207,74,.5)');
      if (k === 'tourbillon') circle(at[0][0], at[0][1], v.left > 0 ? sim.evD.r * ((this.t * 1.2) % 1) : v.wait ? 14 : 30 + p, '#48e8cc', 4, '#05070b');
      if (k === 'rocher') { if (!v.wait) circle(at[0][0], at[0][1], 26 + (sim.active ? p : 0), '#ff8a4a', 4, '#2a1a16'); if (v.d != null) circle(v.x, v.y, 32, '#ff8a4a', 6, '#4a2a20'); }
      if (k === 'potiron') v.age.forEach((a, i) => circle(at[i][0], at[i][1], 8 + a * 8 + (a === 3 ? p : 0), '#ffb84a', 3, a === 3 ? '#ffb84a' : '#2a2214'));
      if (k === 'blizzard') for (const o of sim.towers) if (o.ice > 0 && o.stun > 0) { circle(o.x, o.y, 42 + p, '#9fe4ff', 6, 'rgba(120,210,255,.4)'); say(String(o.ice), o.x, o.y + 8, '#ffffff', 26); }
      if (k === 'foudre') for (const o of sim.towers) if (o.id === v.mark || o.over > 0) circle(o.x, o.y, 42 + p, '#b48cff', 5);
      if (k === 'eruption') circle(at[0][0], at[0][1], 40 + (v.left > 0 ? p * 2 : 0), '#ff6a3a', 3 + (v.left > 0 ? 6 : v.heat / sim.evD.need * 5));
    }
    /** The drawn grid of Rogue Evolution: cells to build on, and those the circuit may take next. */
    grid(sim, ui, say) {
      const g = this.g, S = sim.G.cell; for (let i = 0; i < sim.G.cols * sim.G.rows; i++) { const [x, y] = sim.at(i), why = sim.busy(i), n = sim.grow && sim.grow.find(q => q.cell === i); if (why && !n) continue; const c = n ? TD.ROGUE.nodes[n.kind].c : ui.place ? sim.keeps(i) ? '#7dffb0' : '#ff5a5a' : '#6f86ad'; g.globalAlpha = n ? 0.75 + 0.25 * Math.sin(this.t * 5) : ui.place ? 0.8 : 0.4; g.strokeStyle = c; g.lineWidth = n ? 4 : 2; g.strokeRect(x - S / 2 + 6, y - S / 2 + 6, S - 12, S - 12); g.globalAlpha = 1; if (n) { g.drawImage(TD.nodeIcon(n), x - 19, y - 26, 38, 38); say(TD.tr(sim.nodeName(n)), x, y + 30, c, 16); } }
    }
  }
  TD.View = View;
})(globalThis);
