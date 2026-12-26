// PROTOTYPE - NOT FOR PRODUCTION
// Draws a Sim at 512 x 288 pixels: tiles, figures, shots, effects. Reads the simulation, never changes it.
(function (root) {
  const TD = root.TD, K = 0.4, W = 512, H = 288; // K: pixels per world unit
  const rnd = (x, y) => { let n = Math.imul(x * 374761 + y * 668265 | 0, 1274126177); n ^= n >>> 13; return ((Math.imul(n, 1103515245) ^ n >>> 16) >>> 0) / 4294967296; };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  TD.THEMES = { // g: ground tiles, road: sand, light and dark specks, border
    pre: { g: ['#8cd67c', '#7ccb70', '#5cae5c', '#a8e494'], road: ['#ecd8a0', '#dcc488', '#b8965c', '#f8ecc0'], edge: '#4c9450', flower: ['#f07070', '#ffffff', '#f8d048'], tree: 0, water: ['#3c7cc0', '#68b0f0', '#c8ecff', '#e8d8a0'] },
    canyon: { g: ['#e8b478', '#e0a86c', '#c08850', '#f4cc98'], road: ['#c88c60', '#b87c54', '#8c5438', '#dca880'], edge: '#a86c40', flower: null, tree: 1, water: ['#c03818', '#f07830', '#ffd860', '#a86c40'] },
    neige: { g: ['#e4f0f8', '#d8e8f4', '#b0cce0', '#ffffff'], road: ['#b4c4dc', '#a4b4d0', '#7888b0', '#ccd8ec'], edge: '#98b4d0', flower: null, tree: 2, water: ['#4880b8', '#88c8f0', '#e4fbff', '#ffffff'] },
    orage: { g: ['#8c88b8', '#827eb0', '#645e94', '#a4a0cc'], road: ['#c8bcc8', '#b8a8bc', '#786884', '#dcd4dc'], edge: '#544c80', flower: null, tree: 3, water: ['#443c78', '#6c5cb0', '#c8b0ff', '#645e94'] },
  };

  Object.assign(TD.THEMES, {
    automne: { g: ['#dcc470', '#d0b864', '#b09444', '#ecd890'], road: ['#c8a078', '#b88c64', '#8c6444', '#dcb890'], edge: '#947c3c', flower: ['#e06030', '#f0a030', '#c03828'], tree: 4, water: ['#3c7cc0', '#68b0f0', '#c8ecff', '#c8a078'] },
    mer: { g: ['#6cc4b8', '#60b8b0', '#409890', '#98e0cc'], road: ['#f0e0b0', '#e0cc98', '#b09868', '#fcf0cc'], edge: '#2c7484', flower: ['#ff7ca4', '#ffb03c', '#f0f8ff'], tree: 3, water: ['#103c78', '#1c6cb0', '#8cf0ff', '#409890'] },
    volcan: { g: ['#6c5862', '#64505a', '#4c3c48', '#80707a'], road: ['#b09c98', '#a08c88', '#705c5a', '#c8b4ac'], edge: '#443440', flower: null, tree: 5, water: ['#c03818', '#f07830', '#ffd860', '#443440'] },
  });

  class View {
    constructor(canvas) {
      this.cv = canvas; canvas.width = W; canvas.height = H;
      this.g = canvas.getContext('2d', { alpha: false }); this.g.imageSmoothingEnabled = false;
      this.parts = []; this.texts = []; this.rings = []; this.arcs = []; this.poofs = []; this.glints = []; this.shake = 0; this.t = 0;
    }
    setMap(sim) { if (this.mapId !== sim.mapId) { this.mapId = sim.mapId; this.ground = this.paintGround(sim); } this.parts = []; this.texts = []; this.rings = []; this.arcs = []; this.poofs = []; }

    /** Paints the map once: grass tiles, the sand road and its border, water, trees and rocks. */
    paintGround(sim) {
      if (!sim.roads) return null;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
      const th = TD.THEMES[sim.map.theme || 'pre'], im = g.createImageData(W, H), C = {};
      const put = (i, h) => { const c = C[h] || (C[h] = hex(h)); im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255; };
      const near = new Float32Array(W * H).fill(1e6), half = TD.PATH_HALF * K; // distance to the road, near it only
      for (const r of sim.roads) for (let d = 0; d <= r.len; d += 2) {
        const p = r.at(d), cx = p.x * K, cy = p.y * K, m = half + 6;
        for (let y = Math.max(0, cy - m | 0); y < Math.min(H, cy + m); y++) for (let x = Math.max(0, cx - m | 0); x < Math.min(W, cx + m); x++) { const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), i = y * W + x; if (q < near[i]) near[i] = q; }
      }
      const ponds = sim.map.rocks.filter(o => o[3] === 'eau');
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, tx = x >> 4, ty = y >> 4, ix = x & 15, iy = y & 15, v = rnd(tx, ty), n = near[i];
        let c = (tx + ty) & 1 ? th.g[0] : th.g[1];
        if (v < 0.4) { const a = ix - 4, b = iy - 6; if ((b === 0 && (a === 0 || a === 4)) || (b === 1 && (a === 1 || a === 3)) || (b === 2 && a === 2)) c = th.g[2]; else if (b === 1 && (a === 0 || a === 4)) c = th.g[3]; }
        else if (v > 0.9 && th.flower) { const a = Math.abs(ix - 7), b = Math.abs(iy - 8), f = th.flower[(v * 1000 | 0) % 3]; if (a + b === 1) c = f; else if (a + b === 0) c = '#f8d048'; else if (a + b === 2 && iy > 8) c = th.g[2]; }
        for (const o of ponds) {
          const q = Math.hypot(x - o[0] * K, (y - o[1] * K) * 1.1) - o[2] * K;
          if (q < 0) c = q > -1.6 ? th.water[0] : (iy === 5 && ix > 3 && ix < 9) || (iy === 12 && ix > 8 && ix < 13) ? th.water[2] : th.water[1]; else if (q < 2) c = th.water[3];
        }
        if (n < half) {
          const w = rnd(x, y); c = w < 0.03 ? th.road[1] : w > 0.985 ? th.road[3] : th.road[0];
          if (v > 0.8 && (ix === 6 || ix === 7) && iy === 9) c = th.road[2];
          if (n > half - 1.4) c = th.road[2]; else if (n > half - 3) c = th.road[1];
        } else if (n < half + 1.3) c = th.edge; else if (n < half + 2.6) c = th.g[2];
        put(i, c);
      }
      g.putImageData(im, 0, 0);
      this.glints = []; // where the water glitters
      for (const o of ponds) for (let i = 0; i < o[2] / 6; i++) { const a = rnd(i, o[0]) * 6.28, q = Math.sqrt(rnd(o[1], i)) * (o[2] * K - 5); this.glints.push([o[0] * K + Math.cos(a) * q, o[1] * K + Math.sin(a) * q * 0.85, i]); }
      for (const [px, py, kind] of sim.map.pads || []) { // stone bases, a gem of the bonus in the middle
        const x = Math.round(px * K), y = Math.round(py * K) + 2, c = TD.PADS[kind].c;
        for (const [r, q] of [[17, '#383c48'], [16, '#98a4b4'], [13, '#70788c'], [12, '#c0ccd8'], [6, '#70788c'], [5, c]]) { g.fillStyle = q; for (let j = -Math.floor(r * 0.62); j <= r * 0.62; j++) { const w = Math.round(r * Math.sqrt(Math.max(0, 1 - (j / (r * 0.64)) ** 2))); g.fillRect(x - w, y + j, w * 2, 1); } }
        g.fillStyle = c; for (let i = 0; i < 8; i++) { const a = i * 0.785; g.fillRect(Math.round(x + Math.cos(a) * 9) - 1, Math.round(y + Math.sin(a) * 5.6) - 1, 2, 2); } g.fillStyle = '#ffffff'; g.fillRect(x - 2, y - 2, 2, 1);
      }
      const props = [], theme = sim.map.theme || 'pre';
      for (let ty = 1; ty < 17; ty++) for (let tx = 0; tx < 32; tx++) { // decoration, clear of the road, and the water
        const v = rnd(tx * 7 + 3, ty * 13 + 5), x = tx * 16 + 8 + Math.round(rnd(ty, tx) * 6 - 3), y = ty * 16 + 14; if (v > 0.1 || y > 280 || near[Math.min(H - 1, y - 6) * W + x] < half + 14) continue;
        if ((sim.map.pads || []).some(o => Math.hypot(x - o[0] * K, y - o[1] * K) < 26)) continue;
        if (sim.map.rocks.some(o => Math.hypot(x - o[0] * K, y - o[1] * K) < o[2] * K + 12)) continue;
        const n = v < 0.05 ? 0 : v < 0.075 ? 1 : 2; g.drawImage(TD.decorSprite(theme, n), x - 9, y - 14); if (n === 0 && theme === 'pre') { g.drawImage(TD.decorSprite(theme, 0), x - 1, y - 11); }
      }
      for (const o of sim.map.rocks) {
        const x = o[0] * K, y = o[1] * K, r = o[2] * K;
        if (o[3] === 'arbres') { const n = r > 20 ? 5 : 3; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + 0.5; props.push([TD.treeSprite((i + (th.tree || 0)) % 4 === 1 ? 1 : 0, th.tree), x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.45 + 12]); } }
        if (o[3] === 'rocher') props.push([TD.rockSprite(), x, y + 10]);
      }
      for (const [s, x, y] of props.sort((a, b) => a[2] - b[2])) { this.shadow(g, x, y - 1, s.width * 0.42, 4); g.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height + 1)); }
      return cv;
    }
    /** What the world does of its own, in plain shapes. */
    event(sim, g) {
      const k = sim.evK, v = sim.ev, t = this.t, at = sim.evAt.map(q => [q[0] * K, q[1] * K]), arrow = (x, y) => { y -= Math.abs(Math.sin(t * 5)) * 3; for (let i = 0; i < 5; i++) { g.fillStyle = '#ffd23c'; g.fillRect(Math.round(x - 4 + i), Math.round(y + i), 9 - i * 2, 1); } g.fillRect(Math.round(x - 1), Math.round(y - 4), 3, 4); }; if (!k) return;
      if (k === 'papillon' && v.fly && v.fly.x != null) { const x = v.fly.x * K, y = v.fly.y * K - 16, w = 2 + Math.abs(Math.sin(t * 14)) * 5; this.disc(x - w, y, 4, '#ffb01c'); this.disc(x + w, y, 4, '#ffd23c'); g.fillStyle = '#7a4a0c'; g.fillRect(Math.round(x), Math.round(y - 4), 1, 9); }
      if (k === 'tourbillon') { const [x, y] = at[0], r = v.left > 0 ? 20 : v.wait ? 7 : 13; this.ring(x, y, r + Math.sin(t * 6) * 2, '#8cf0ff', 'rgba(16,60,120,.45)'); if (!v.wait && sim.active) arrow(x, y - 20); }
      if (k === 'rocher') { const rock = (x, y) => { this.disc(x, y, 12, '#5a2c1c'); this.disc(x, y, 11, '#a85c38'); this.disc(x - 3, y - 4, 5, '#d08858'); }; if (!v.wait) { rock(at[0][0], at[0][1] - 5); if (sim.active) arrow(at[0][0], at[0][1] - 26); } if (v.d != null) rock(v.x * K, v.y * K - 5); }
      if (k === 'potiron') v.age.forEach((a, i) => { const [x, y] = at[i], r = 2 + a * 2.6; this.disc(x, y, r + 1, '#7a3408'); this.disc(x, y, r, a ? '#f0842c' : '#58a03c'); if (a) { g.fillStyle = '#58a03c'; g.fillRect(Math.round(x - 1), Math.round(y - r - 3), 3, 3); } if (a === 3) arrow(x, y - 22); });
      for (const o of sim.towers) { const x = o.x * K, y = o.y * K; if (o.ice > 0 && o.stun > 0) { g.globalAlpha = 0.6; g.fillStyle = '#b8ecfc'; g.fillRect(Math.round(x - 11), Math.round(y - 22), 22, 26); g.globalAlpha = 1; for (let i = 0; i < o.ice; i++) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(x - 7 + i * 5), Math.round(y - 28), 3, 3); } arrow(x, y - 38); } if (o.over > 0 || o.id === v.mark) this.ring(x, y, o.over > 0 ? 13 : 11 + v.left * 5, '#ffe95c', 'rgba(255,233,92,.18)'); }
      if (k === 'eruption') { const [x, y] = at[0], f = v.left > 0 ? v.left / sim.evD.hold : v.heat / sim.evD.need; g.fillStyle = '#1c2540'; g.fillRect(Math.round(x - 14), Math.round(y + 12), 28, 5); g.fillStyle = v.left > 0 ? '#ff4a38' : '#ffa02c'; g.fillRect(Math.round(x - 13), Math.round(y + 13), Math.round(26 * Math.min(1, f)), 3); if (v.left > 0) { this.disc(x, y, 9 + Math.sin(t * 9) * 2, '#ffb03c'); arrow(x, y - 22); } }
    }
    disc(x, y, r, c) { const g = this.g; g.fillStyle = c; x = Math.round(x); y = Math.round(y); for (let j = -Math.floor(r); j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); if (w) g.fillRect(x - w, y + j, w * 2, 1); } }
    /** Weather and small life, a pure function of time. */
    ambient(sim) {
      const g = this.g, t = this.t, th = sim.map.theme || 'pre', put = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
      if (th === 'pre') {
        for (let i = 0; i < 2; i++) { const x = (t * 7 + i * 330) % 720 - 100, y = 60 + i * 130; for (const [a, b, r] of [[0, 0, 26], [28, -6, 32], [60, 2, 22]]) this.disc(x + a, y + b * 0.6, r, 'rgba(20,60,60,.07)'); }
        for (let i = 0; i < 4; i++) { const x = 60 + i * 130 + Math.sin(t * 0.6 + i * 2) * 40, y = 70 + (i * 83) % 180 + Math.sin(t * 1.1 + i) * 16, o = Math.floor(t * 8 + i) % 2, c = ['#ffffff', '#f8d048', '#f8a0c8', '#a0d8ff'][i]; put(c, x - 2, y - o, 2, 2); put(c, x + 1, y - o, 2, 2); put('#403048', x, y, 1, 2); }
      }
      if (th === 'automne') for (let i = 0; i < 22; i++) { const y = (rnd(i, 7) * 310 + t * (13 + i % 4 * 5)) % 310 - 10, x = (rnd(i, 8) * 540 + t * 9 + Math.sin(t * 1.4 + i) * 14) % 540 - 14, w = Math.floor(t * 4 + i) % 3; put(['#e06030', '#f0a030', '#c03828', '#ffd070'][i % 4], x, y, w === 1 ? 1 : 3, w === 1 ? 3 : 2); }
      if (th === 'volcan') for (let i = 0; i < 34; i++) { const y = 296 - (rnd(i, 9) * 310 + t * (16 + i % 5 * 8)) % 310, x = (rnd(i, 10) * 540 + Math.sin(t * 1.2 + i) * 12) % 520; put(['#ff8a2c', '#ffd860', '#cc3c1c'][i % 3], x, y, 1, 1 + i % 2); }
      if (th === 'canyon' || th === 'volcan') {
        if (th === 'canyon') for (let i = 0; i < 26; i++) { const x = (rnd(i, 1) * 560 + t * (22 + i % 5 * 9)) % 560 - 20, y = rnd(i, 2) * H + Math.sin(t + i) * 5; put(i % 3 ? 'rgba(255,232,190,.5)' : 'rgba(168,108,64,.5)', x, y, 2 + i % 3, 1); }
        for (const [x, y, i] of this.glints) { const f = (t * 0.5 + i * 0.17) % 1; put(f < 0.5 ? '#ffd860' : '#f07830', x + Math.sin(t * 2 + i) * 4, y - f * 34, 1, 1 + (f < 0.4)); }
      }
      if (th === 'neige') for (let i = 0; i < 60; i++) { const s = 14 + i % 4 * 8, y = (rnd(i, 3) * 300 + t * s) % 300 - 6, x = (rnd(i, 4) * 540 + t * 6 + Math.sin(t * 0.9 + i) * 9) % 540 - 14; put(i % 4 ? '#ffffff' : '#a8c8e4', x, y, i % 4 === 3 ? 2 : 1, i % 4 === 3 ? 2 : 1); }
      if (th === 'orage') {
        for (let i = 0; i < 70; i++) { const y = (rnd(i, 5) * 320 + t * (260 + i % 3 * 50)) % 320 - 16, x = (rnd(i, 6) * 560 - y * 0.22 + 60) % 560; put('rgba(216,224,255,.42)', x, y, 1, 5); put('rgba(216,224,255,.42)', x - 1, y + 5, 1, 4); if (i % 5 === 0) put('rgba(232,238,255,.6)', rnd(i, Math.floor(t * 3)) * W, rnd(Math.floor(t * 3), i) * H, 3, 1); }
        const f = t % 11; if (f < 0.09 || (f > 0.16 && f < 0.22)) { g.fillStyle = 'rgba(232,224,255,.16)'; g.fillRect(0, 0, W, H); }
      }
    }
    /** Between waves, arrows run along the road to show the way in. */
    arrows(sim) {
      const g = this.g;
      for (const r of sim.roads) for (let d = (this.t * 60) % 120; d < r.len - 60; d += 120) {
        const a = r.at(d), b = r.at(d + 6), x = Math.round(a.x * K), y = Math.round(a.y * K), h = Math.abs(b.x - a.x) > Math.abs(b.y - a.y), s = (h ? b.x - a.x : b.y - a.y) > 0 ? 1 : -1;
        for (let i = -3; i <= 3; i++) { const q = (3 - Math.abs(i)) * s; g.fillStyle = 'rgba(255,255,255,.62)'; h ? g.fillRect(x + q, y + i, 2, 1) : g.fillRect(x + i, y + q, 1, 2); }
      }
    }
    /** The flyers' way: a dotted line with wings, shown while some are coming. */
    skyway(sim) {
      const def = sim.active ? null : sim.waveDef(sim.wave + 1), on = def ? def.some(q => TD.ENEMIES[q[0]].fly) : sim.queue.some(q => TD.ENEMIES[q.k].fly) || sim.enemies.some(e => e.def.fly);
      if (!on || sim.over) return; const g = this.g;
      for (const r of new Set(sim.air)) {
        for (let d = (this.t * 26) % 26; d < r.len - 50; d += 26) { const p = r.at(d); g.fillStyle = 'rgba(32,48,80,.45)'; g.fillRect(Math.round(p.x * K) - 1, Math.round(p.y * K), 4, 2); g.fillStyle = '#ffffff'; g.fillRect(Math.round(p.x * K) - 1, Math.round(p.y * K) - 1, 4, 2); }
        for (let d = 160 + (this.t * 26) % 312; d < r.len - 80; d += 312) { const p = r.at(d), x = Math.round(p.x * K), y = Math.round(p.y * K) - 1; for (const [a, b, w] of [[-7, -4, 4], [-4, -2, 3], [-1, 0, 3], [2, -2, 3], [4, -4, 4]]) { g.fillStyle = '#203050'; g.fillRect(x + a - 1, y + b - 1, w + 2, 4); } for (const [a, b, w] of [[-7, -4, 4], [-4, -2, 3], [-1, 0, 3], [2, -2, 3], [4, -4, 4]]) { g.fillStyle = '#ffffff'; g.fillRect(x + a, y + b, w, 2); } }
      }
    }
    shadow(g, x, y, rx, ry) {
      g.fillStyle = 'rgba(24,48,40,.3)';
      for (let j = -Math.floor(ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2))); g.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1); }
    }
    /** A crisp dotted ring with a light fill, for ranges. */
    ring(x, y, r, col, fill) {
      const g = this.g; x = Math.round(x); y = Math.round(y);
      if (fill) { g.fillStyle = fill; for (let j = -Math.floor(r); j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(x - w, y + j, w * 2, 1); } }
      g.fillStyle = col; const n = Math.max(12, Math.round(r * 2.2)), o = (this.t * 0.4) % 1;
      for (let i = 0; i < n; i++) if (i % 4 < 2) { const a = (i + o * 4) / n * Math.PI * 2; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1); }
    }
    burst(x, y, cols, n, v, life = 0.4, up = 0) { for (let i = 0; i < n && this.parts.length < (this.lite ? 80 : 260); i++) { const a = Math.random() * 6.28, s = v * (0.4 + Math.random() * 0.6); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - up, t: life * (0.6 + Math.random() * 0.4), c: cols[i % cols.length], s: Math.random() < 0.4 ? 2 : 1 }); } }
    label(s, x, y, c, big) { s = TD.tr(s); if (this.texts.length < (this.lite ? 10 : 24) && !this.texts.some(q => q.s === s && Math.abs(q.x - x) < 26 && Math.abs(q.y - y) < 14)) this.texts.push({ s, x, y, c, t: big ? 1.1 : 0.7 }); }

    /** Turns the simulation's events into effects. */
    react(ev) {
      const x = ev.x * K, y = ev.y * K, el = TD.ELEMENTS[ev.el];
      if (ev.k === 'hit' && ev.strong) this.burst(x, y + 4, ['#ffffff', '#fff080'], 2, 30, 0.2);
      if (ev.k === 'hit' && ev.strong && this.teach && Math.random() < 0.12) this.label('Fort !', x, y - 6, '#fff080');
      if (ev.k === 'hit' && !ev.strong && Math.random() < 0.35) this.burst(x, y + 4, ['#a0a8b8', '#c8ccd8'], 1, 18, 0.18);
      if (ev.k === 'kill') { this.burst(x, y - 5, [el.c, el.l, '#ffffff'], 7 + ev.r / 4, 55, 0.45, 20); this.poofs.push({ x, y: y - 4, r: ev.r * K * 0.8, t: 0.36, big: ev.r > 40 }); this.label('+' + ev.gain, x, y - 14, '#ffe95c'); }
      if (ev.k === 'blast') { const q = { lance: 'bleu', geyser: 'bleu', cracheur: 'feu', mortier: 'feu', fronde: 'pierre', catapulte: 'pierre', bobine: 'viol' }[ev.tower] || 'pierre'; const r = TD.RAMPS[q]; this.rings.push({ x, y, r: ev.r * K, t: 0.28, c: r[3], d: r[2] }); this.burst(x, y, [r[2], r[3], r[4]], 9, 70, 0.4, 25); }
      if (ev.k === 'fire' && ['geyser', 'mortier', 'catapulte'].includes(ev.tower)) this.burst(x, y - 24, ev.tower === 'geyser' ? ['#dcf0ff', '#88bcff'] : ['#d8d8d8', '#a0a0a8'], 5, 26, 0.35, 14);
      if (ev.k === 'leak') { this.shake = 0.3; this.burst(x, y - 12, ['#f078b8', '#ffffff', '#f04848'], 14, 70, 0.6, 20); this.label('-' + ev.n, x, y - 40, '#ff6060', true); }
      if (ev.k === 'build') { this.burst(x, y + 3, ['#f8ecc0', '#dcc488'], 12, 45, 0.35); }
      if (ev.k === 'upgrade') { this.burst(x, y - 14, ['#ffe95c', '#ffffff', '#88bcff'], 18, 60, 0.6, 30); this.rings.push({ x, y, r: 22, t: 0.28, c: '#fff080', d: '#ffe95c' }); this.label(ev.spec == null ? 'Niveau +' : 'Évolution !', x, y - 44, '#ffffff', true); }
      if (ev.k === 'rebirth') { this.shake = 0.4; this.burst(x, y - 12, ['#ffe070', '#f0702a', '#ffffff', '#cc3c1c'], 50, 120, 0.9, 40); this.label('Renaissance !', x, y - 50, '#ffe070', true); }
      if (ev.k === 'phase') { this.shake = 0.3; this.burst(x, y, [el.c, el.l, '#ffffff'], 40, 110, 0.7, 20); this.label(el.nom + ' !', x, y - 45, el.l, true); }
      if (ev.k === 'boom') { this.shake = 0.35; this.burst(x, y, ['#ffe070', '#f0702a', '#ffffff', '#7d4a48'], 45, 130, 0.7, 50); }
      if (ev.k === 'spell' && ev.spell !== 'meteore') { this.flash = { t: 0.35, c: ev.spell === 'sablier' ? '124,200,240' : '255,224,96' }; }
      if (ev.k === 'react') { const R = TD.REACTIONS[ev.id]; this.rings.push({ x, y: y + 6, r: ev.r * K, t: 0.28, c: R.c, d: R.c }); this.burst(x, y + 4, [R.c, '#ffffff'], 8, 60, 0.35, 15); if (this.t - (this.said || 0) > 0.35) { this.said = this.t; this.label(R.nom, x, y - 12, R.c, true); } if (ev.id === 'braise+eau') this.poofs.push({ x, y: y + 4, r: 20, t: 0.36, big: true }); }
      if (ev.k === 'dodge') this.label('Esquive', x, y - 6, '#dcffe9');
      if (ev.k === 'kill' && ev.gold) { this.burst(x, y - 6, ['#ffe95c', '#ffcc3c', '#fffcd8'], 34, 110, 0.8, 60); this.label('Doré !', x, y - 26, '#ffe95c', true); }
      if (ev.k === 'bare') this.label('Coque brisée !', x, y - 12, el.l, true);
      if (ev.k === 'break') this.burst(x, y, ['#b8ecfc', '#ffffff', '#4a90d0'], 16, 80, 0.5, 20);
      if (ev.k === 'blink') { this.burst(x, y - 5, ['#ffe95c', '#b89cf8'], 6, 30, 0.3); this.burst(ev.x2 * K, ev.y2 * K - 5, ['#ffe95c', '#ffffff'], 6, 40, 0.3); }
      if (ev.k === 'heal') this.rings.push({ x, y, r: ev.r * K, t: 0.28, c: '#a0f0c0', d: '#5ccf98' });
      if (ev.k === 'shock') this.arcs.push({ x, y, x2: ev.x2 * K, y2: ev.y2 * K, t: 0.25 });
      if (ev.k === 'crit') this.label('×4', x, y - 8, '#ff8a5c');
      if (ev.k === 'arc') this.arcs.push({ x, y, x2: ev.x2 * K, y2: ev.y2 * K, t: 0.12 });
      if (ev.k === 'sell') { this.burst(x, y - 6, ['#ffe95c', '#fffcd8'], 12, 50, 0.5, 30); }
    }

    draw(sim, ui = {}, dt = 1 / 60) {
      const g = this.g; this.t += dt; this.shake = Math.max(0, this.shake - dt);
      g.setTransform(1, 0, 0, 1, this.shake > 0 && !this.still ? Math.round(Math.sin(this.t * 70) * 2) : 0, 0);
      this.teach = sim.wave <= 4; // the first waves say aloud when a tower counters
      g.drawImage(this.ground, 0, 0);
      for (const [x, y, i] of this.glints) { const f = (this.t * 0.7 + i * 0.37) % 1.6; if (f < 0.6 && sim.map.theme !== 'canyon' && sim.map.theme !== 'volcan') { g.fillStyle = '#ffffff'; const w = f < 0.2 || f > 0.4 ? 2 : 4; g.fillRect(Math.round(x - w / 2), Math.round(y), w, 1); } }
      if (!sim.active && !sim.over) this.arrows(sim);
      this.skyway(sim);
      const list = [];
      for (const r of new Set(sim.roads.map(r => r.pts[r.pts.length - 1].join()))) { const [x, y] = r.split(',').map(Number); list.push({ y: y + 20, d: () => this.crystal(x * K, y * K, sim) }); }
      for (const t of sim.towers) list.push({ y: t.y, d: () => this.tower(t, ui.sel === t, sim) });
      for (const e of sim.enemies) list.push({ y: e.y + (e.def.fly ? 1000 : 0), d: () => this.enemy(e, sim) });
      for (const p of sim.pools) { const R = p.r * K, a = Math.min(1, p.left); for (let j = -Math.floor(R * 0.75); j <= R * 0.75; j++) { const w = Math.round(R * Math.sqrt(1 - (j / (R * 0.78)) ** 2)); g.globalAlpha = 0.75 * a; g.fillStyle = Math.abs(j) > R * 0.6 ? '#cc3c1c' : (j + Math.floor(this.t * 6)) % 5 ? '#f0702a' : '#ffa03c'; g.fillRect(Math.round(p.x * K) - w, Math.round(p.y * K) + j, w * 2, 1); } g.globalAlpha = 1; }
      if (this.under) this.under(sim, ui);
      if (ui.sel) this.ring(ui.sel.x * K, ui.sel.y * K, ui.sel.s.range * K, '#ffffff', 'rgba(255,255,255,.16)');
      list.sort((a, b) => a.y - b.y); for (const o of list) o.d();
      for (const s of sim.shots) if (!s.zone || s.age >= 0) this.shot(s);
      for (const a of this.arcs) { a.t -= dt; this.bolt(a.x, a.y - 6, a.x2, a.y2 - 6); } this.arcs = this.arcs.filter(a => a.t > 0);
      for (const r of this.rings) { r.t -= dt; const f = 1 - Math.max(0, r.t) / 0.28, R = r.r * (0.4 + 0.6 * f); g.fillStyle = r.c; const n = Math.round(R * 4); for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.fillRect(Math.round(r.x + Math.cos(a) * R), Math.round(r.y + Math.sin(a) * R * 0.8), f < 0.6 ? 2 : 1, f < 0.6 ? 2 : 1); } }
      this.rings = this.rings.filter(r => r.t > 0);
      for (const p of this.poofs) { p.t -= dt; const f = 1 - Math.max(0, p.t) / 0.36, n = p.big ? 7 : 5; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + p.x, q = p.r * (0.35 + f * 0.8), r = p.r * 0.42 * (1 - f * 0.75); if (r > 0.6) { this.disc(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q * 0.7 + 1, r + 1, '#8898a8'); this.disc(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q * 0.7, r, f < 0.35 ? '#ffffff' : '#e4ecf0'); } } }
      this.poofs = this.poofs.filter(p => p.t > 0);
      for (const p of this.parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
      this.parts = this.parts.filter(p => p.t > 0);
      for (const l of this.texts) { l.t -= dt; l.y -= dt * 16; TD.text(g, l.s, l.x, l.y, l.c, 0.5, '#302840'); }
      this.texts = this.texts.filter(l => l.t > 0);
      if (!this.lite) this.ambient(sim);
      if (sim.over === 'win' && !this.lite && Math.random() < dt * 5) this.burst(30 + Math.random() * 450, 20 + Math.random() * 90, [['#ffe95c', '#ffffff', '#f0702a'], ['#88bcff', '#ffffff', '#4c8cec'], ['#90f0a8', '#ffffff', '#48c878'], ['#d0b0ff', '#ffffff', '#a070f0']][Math.floor(Math.random() * 4)], 26, 80, 1, 20);
      for (const m of sim.meteors) { const f = m.t / 0.55, x = m.x * K + f * 60, y = m.y * K - f * 190; this.ring(m.x * K, m.y * K, m.r * K, '#ff8a2c', 'rgba(60,20,10,.25)'); for (let i = 0; i < 6; i++) { g.fillStyle = ['#ffe070', '#ffa03c', '#f0702a', '#cc3c1c', '#7d4a48', '#5a3438'][i]; g.fillRect(Math.round(x + i * 3 - 6), Math.round(y - i * 8 - 6), 12 - i, 12 - i); } g.fillStyle = '#2e1a1c'; g.fillRect(Math.round(x - 8), Math.round(y - 6), 14, 14); g.fillStyle = '#7d4a48'; g.fillRect(Math.round(x - 7), Math.round(y - 5), 12, 12); g.fillStyle = '#ffa03c'; g.fillRect(Math.round(x - 4), Math.round(y - 2), 5, 3); }
      this.event(sim, g);
      if (sim.haste > 0) for (const t of sim.towers) { g.fillStyle = '#ffe95c'; const q = (this.t * 30 + t.id * 7) % 20; g.fillRect(Math.round(t.x * K - 13), Math.round(t.y * K - q), 1, 4); g.fillRect(Math.round(t.x * K + 13), Math.round(t.y * K - (q + 10) % 20), 1, 4); }
      if (this.flash && this.flash.t > 0) { this.flash.t -= dt; g.fillStyle = `rgba(${this.flash.c},${Math.max(0, this.flash.t).toFixed(2)})`; g.fillRect(0, 0, W, H); }
      if (ui.aim) this.ring(ui.aim.x * K, ui.aim.y * K, TD.SPELLS.meteore.r * K, '#ff8a2c', 'rgba(255,138,44,.3)');
      if (ui.ghost) {
        const { x, y, ok, kind } = ui.ghost, d = TD.TOWERS[kind] || TD.HEROES[kind], s = TD.towerSprite(kind, 0, 1);
        this.ring(x * K, y * K, d.range * K, ok ? '#ffffff' : '#ff5050', ok ? 'rgba(255,255,255,.2)' : 'rgba(240,60,60,.28)');
        g.globalAlpha = ok ? 0.95 : 0.55; g.drawImage(s, Math.round(x * K - s.width / 2 + 1), Math.round(y * K - 38)); g.globalAlpha = 1;
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    crystal(x, y, sim) { const max = this.maxLives = sim.maxLives, f = sim.lives / max, s = TD.crystalSprite(Math.floor(this.t * 3) % 4, f < 0.34 ? 2 : f < 0.8 ? 1 : 0); if (f < 0.34) this.ring(x, y - 16, 24 + Math.sin(this.t * 5) * 3, '#ff5060'); else for (let i = 0; i < 3; i++) { const a = this.t * 1.4 + i * 2.1; this.g.fillStyle = '#ffe0f0'; this.g.fillRect(Math.round(x + Math.cos(a) * 19), Math.round(y - 18 + Math.sin(a) * 7), 1, 2); } this.shadow(this.g, x, y + 4, 15, 5); this.g.drawImage(s, Math.round(x - 20), Math.round(y - 44)); }
    tower(t, sel, sim) {
      const g = this.g, x = t.x * K, y = t.y * K, s = TD.towerSprite(t.k, t.kick > 0.35 ? 1 : 0, t.lvl || 1, t.spec ?? null), left = Math.cos(t.ang) < -0.05;
      this.shadow(g, x + 2, y + 5, 16, 5);
      g.save(); g.translate(Math.round(x), Math.round(y - 38)); if (left) g.scale(-1, 1); g.drawImage(s, -20, 0); g.restore();
      const up = sim.upgradeCost(t); if (up != null && up <= sim.money) { const X = Math.round(x) + 13, Y = Math.round(y) - 3 - Math.floor(this.t * 3 + t.id) % 2, spec = t.lvl === 3; g.fillStyle = spec ? '#7a4a0c' : '#1c4c20'; for (const [a, h, w] of [[-1, -1, 2], [-2, 0, 4], [-3, 1, 6], [-4, 2, 8], [-5, 3, 10], [-3, 4, 6], [-3, 5, 6], [-3, 6, 6], [-3, 7, 6]]) g.fillRect(X + a, Y + h, w, 1); g.fillStyle = spec ? '#ffe95c' : '#a0f060'; for (const [a, h, w] of [[-1, 0, 2], [-2, 1, 4], [-3, 2, 6], [-2, 3, 4], [-2, 4, 4], [-2, 5, 4], [-2, 6, 4]]) g.fillRect(X + a, Y + h, w, 1); }
      if (t.stun > 0) for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#ffe95c' : '#b89cf8'; g.fillRect(Math.round(x - 12 + (Math.random() * 24)), Math.round(y - 28 + Math.random() * 28), 3, 1); }
    }
    enemy(e, sim) {
      if (e.under > 0) { const x = e.x * K, y = e.y * K; this.disc(x, y, 7, '#5a2c1c'); this.disc(x - 1, y - 2, 5, '#a87040'); return; }
      const g = this.g, def = e.def, fast = def.speed > 60 ? 9 : 5, s = TD.enemySprite(e.k, Math.floor((sim.t - e.born) * fast) % 4, e.hit > 0.55 && !def.boss, def.phases ? e.el : def.shell ? (e.sh > 0 ? 'coque' : 'nu') : undefined);
      const fly = def.fly ? 14 + Math.round(Math.sin((sim.t - e.born) * 3) * 2) : (def.el === 'vent' && !(e.sh > 0 && def.shell)) || e.k === 'phenix' ? 6 + Math.round(Math.sin((sim.t - e.born) * 5) * 1.5) : 0, x = Math.round(e.x * K), y = Math.round(e.y * K) + 5;
      this.shadow(g, x, y - 1, s.width * (fly ? 0.26 : 0.36), s.width > 30 ? 4 : 2);
      g.save(); g.translate(x, y - fly); if (e.flip < 0) g.scale(-1, 1); if (e.down > 0) { g.globalAlpha = 0.5; g.translate(0, -6); g.rotate(1.4); } g.drawImage(s, -(s.width >> 1), -s.height); g.restore();
      if (this.enemyExtra) this.enemyExtra(e, x, y - fly, s, sim);
      if (e.gold) { const q = Math.floor(this.t * 6 + e.id); for (let i = 0; i < 4; i++) { const a = (q * 1.7 + i * 1.571) % 6.283; g.fillStyle = (q + i) % 2 ? '#fffcd8' : '#ffe95c'; g.fillRect(Math.round(x + Math.cos(a) * s.width * 0.55), Math.round(y - fly - s.height * 0.5 + Math.sin(a) * s.height * 0.5), 2, 2); } const cy = y - fly - s.height - 5; g.fillStyle = '#7a4a0c'; g.fillRect(x - 6, cy, 12, 6); g.fillStyle = '#ffcc3c'; g.fillRect(x - 5, cy + 3, 10, 2); for (const c of [-5, -1, 3]) g.fillRect(x + c, cy + 1, 2, 2); }
      if (e.sh > 0 && def.shell) { this.bar(x, y - s.height - fly - 8, 20, e.sh / e.shMax, TD.ELEMENTS[def.shell.el].c); }
      else if (e.sh > 0) { const w = s.width * 0.5, h = s.height * 0.55, n = 40; for (let i = 0; i < n; i++) if ((i + Math.floor(this.t * 8)) % 5) { const a = i / n * 6.283; g.fillStyle = i % 3 ? '#b8ecfc' : '#ffffff'; g.fillRect(Math.round(x + Math.cos(a) * w), Math.round(y - s.height * 0.45 + Math.sin(a) * h), 1, 1); } g.fillStyle = '#303848'; g.fillRect(x - 14, y - s.height - fly - 9, 28, 4); g.fillStyle = '#7cc8f0'; g.fillRect(x - 13, y - s.height - fly - 8, Math.round(26 * e.sh / e.shMax), 2); }
      if (e.markT > 0) { g.fillStyle = '#303848'; g.fillRect(x - 3, y + 1, 6, 4); g.fillStyle = TD.FAMILIES[e.mark].c; g.fillRect(x - 2, y + 2, 4, 2); }
      if (e.boost > 0) for (let i = 0; i < 3; i++) { g.fillStyle = '#ffffff'; g.fillRect(x - e.flip * (s.width / 2 + 2 + i * 3), y - 3 - i * 4, 4, 1); }
      if (e.slowT > 0) for (let i = 0; i < 3; i++) { g.fillStyle = i ? '#e4fbff' : '#7cc8f0'; g.fillRect(x - 7 + i * 6, y - fly - ((this.t * 14 + i * 5) % 9 | 0), 2, 2); }
      if (e.burnT > 0) for (let i = 0; i < 3; i++) { g.fillStyle = i % 2 ? '#88bcff' : '#4c8cec'; g.fillRect(x - 6 + i * 5, y - fly - s.height * 0.4 - ((this.t * 22 + i * 4) % 9 | 0), 2, 3); }
      if (e.hot) for (let i = 0; i < 3; i++) { g.fillStyle = i ? '#ffa03c' : '#ff5a24'; g.fillRect(x - 6 + i * 5, y - fly - s.height - ((this.t * 20 + i * 4) % 6 | 0), 3, 4); }
      if (e.foamT > 0) for (let i = 0; i < 3; i++) { g.fillStyle = '#ffffff'; g.fillRect(x - 8 + i * 7, y - fly - ((this.t * 12 + i * 7) % s.height | 0), 3, 3); }
      if (e.bub > 0) { g.strokeStyle = '#a8f8ff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - fly - s.height * 0.45, s.height * 0.68, 0, 7); g.stroke(); }
      if (e.stun > 0) for (let i = 0; i < 3; i++) { const a = this.t * 6 + i * 2.1; g.fillStyle = '#ffe95c'; g.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y - fly - s.height + Math.sin(a) * 3), 2, 2); }
      if (this.symbols) { const m = TD.elementSprite(e.el), q = y - s.height - fly - 13 - (e.gold ? 6 : 0); g.fillStyle = 'rgba(32,40,64,.75)'; g.fillRect(x - 6, q - 1, 12, 12); g.drawImage(m, x - 5, q, 10, 10); }
      if (e.hp < e.max && !def.boss) this.bar(x, y - s.height - fly - 4, e.r > 25 ? 26 : 14, e.hp / e.max);
    }
    bar(x, y, w, f, col) { const g = this.g; g.fillStyle = '#303848'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 4); g.fillStyle = '#f8f8e8'; g.fillRect(x - w / 2, y, w, 2); g.fillStyle = col || (f > 0.5 ? '#48c050' : f > 0.22 ? '#f0b020' : '#e84830'); g.fillRect(x - w / 2, y, Math.max(1, Math.round(w * f)), 2); }
    bolt(x0, y0, x1, y1) {
      const g = this.g; let px = x0, py = y0;
      for (let i = 1; i <= 8; i++) { const f = i / 8, nx = x0 + (x1 - x0) * f + (i < 8 ? (Math.random() - 0.5) * 12 : 0), ny = y0 + (y1 - y0) * f + (i < 8 ? (Math.random() - 0.5) * 12 : 0); for (let q = 0; q < 8; q++) { g.fillStyle = q % 3 ? '#fff080' : '#ffffff'; g.fillRect(Math.round(px + (nx - px) * q / 8), Math.round(py + (ny - py) * q / 8), 2, 2); } px = nx; py = ny; }
    }
    shot(s) {
      const g = this.g, x = Math.round(s.x * K), y = Math.round(s.y * K), b = (c, a, d, w, h) => { g.fillStyle = c; g.fillRect(x + a, y + d, w, h); };
      if (s.zone && s.k !== 'bobine') this.shadow(g, (s.x0 + (s.tx - s.x0) * s.age / s.fly) * K, (s.y0 + (s.ty - s.y0) * s.age / s.fly) * K + 8, 4, 2);
      if (s.k === 'bobine') { // a bolt from the ball to the mark
        this.bolt(s.x0 * K, s.y0 * K - 18, s.tx * K, s.ty * K);
        return;
      }
      if (s.k === 'lance') { b('#2c5cc0', -2, -2, 5, 5); b('#88bcff', -1, -1, 3, 3); b('#fff', -1, -1, 1, 1); }
      if (s.k === 'geyser') { b('#142c70', -5, -4, 10, 8); b('#142c70', -4, -5, 8, 10); b('#4c8cec', -4, -4, 8, 8); b('#dcf0ff', -3, -3, 3, 3); }
      if (s.k === 'cracheur') { b('#cc3c1c', -3, -2, 6, 5); b('#ffa03c', -2, -2, 4, 4); b('#ffe070', -1, -1, 2, 2); if (Math.random() < 0.3) this.burst(x, y, ['#ffa03c', '#cc3c1c'], 1, 12, 0.2); }
      if (s.k === 'mortier') { b('#6b1d12', -5, -4, 10, 8); b('#6b1d12', -4, -5, 8, 10); b('#f0702a', -4, -4, 8, 8); b('#ffe070', -3, -3, 4, 3); if (Math.random() < 0.5) this.burst(x, y, ['#ffa03c', '#7d4a48'], 1, 14, 0.35); }
      if (s.k === 'fronde') { b('#383c48', -2, -2, 5, 5); b('#c0ccd8', -1, -1, 3, 3); }
      if (s.k === 'catapulte') { b('#383c48', -6, -4, 12, 9); b('#383c48', -4, -6, 8, 12); b('#98a4b4', -5, -4, 10, 8); b('#ecf4f8', -3, -4, 4, 3); }
      if (s.k === 'arbalete') { const a = Math.atan2(s.ty - s.y, s.tx - s.x); for (let i = -5; i < 4; i++) { g.fillStyle = i > 1 ? '#6c1c50' : '#f078b8'; g.fillRect(Math.round(x + Math.cos(a) * i), Math.round(y + Math.sin(a) * i), 2, 2); } }
    }
  }
  TD.View = View; TD.K = K;
})(globalThis);
