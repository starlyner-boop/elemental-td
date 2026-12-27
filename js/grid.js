// PROTOTYPE - NOT FOR PRODUCTION
// Rogue Evolution in 3D: the drawn grid, the circuit that grows out of its gate, the cells it may take next. Adds to the board and to the view.
(function (root) {
  const TD = root.TD, U = 0.01, rgb = TD.rgb, PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, V = TD.View3D.prototype, GROW = 0.9, C = {}, col = h => C[h] || (C[h] = rgb(h));
  /** Writes the stretch of a road between two distances into the floor's table; the way is counted back from the crystal, so what is there never slides. */
  function feed(F, r, d0, d1) { let a = r.at(d0); for (let i = 1; i < r.pts.length && r.cum[i - 1] < d1; i++) { if (r.cum[i] <= d0) continue; const e = Math.min(d1, r.cum[i]), b = r.at(e); F.seg(a.x * U, a.y * U, b.x * U, b.y * U, (Math.max(d0, r.cum[i - 1]) - r.len) * U); a = b; } }
  /** The circuit while its new cell comes out: f from 0 to 1. */
  function part(sim, f) { if (f >= 1) return sim.roads[0]; const [a, b] = [sim.at(sim.cells[0]), sim.at(sim.cells[1])], P = sim.line(); P[0] = [mix(b[0], a[0], f), mix(b[1], a[1], f)]; if (P[1][0] === P[0][0] && P[1][1] === P[0][1]) P.shift(); return new TD.Road(P); }

  TD.boardGrid = (E, sim, W, F, add) => {
    const G = sim.G, r = sim.roads[0], [x, y] = sim.at(sim.cells[sim.cells.length - 1]); feed(F, r, 0, r.len); W.ends.push([x * U, y * U]); add('altar', x * U, y * U, 0, 1, 1, W.low); F.disc(2, x * U, y * U, 0.42, 0.5);
    W.grid = { n: sim.cells.length, t: 1, base: null, px: new Uint8Array(G.cols * G.rows * 4), key: '', in: 0 }; W.cellT = E.cells(G.cols, G.rows, W.grid.px); W.cellU = { uCell: [0, 0, G.cell * U, 1], uGrid: G.cell * U }; W.gates.push(gateAt(r));
  };
  const gateAt = r => { const a = r.at(0), b = r.at(14); return { x: a.x * U, z: a.y * U, yaw: -Math.atan2(b.y - a.y, b.x - a.x) }; };

  V.drawGrid = function (sim, ui, dt, Q) {
    const W = this.w, S = W.grid, E = this.E, F = W.field, t = this.t; if (!S || !sim.cells) return; const G = sim.G, U1 = G.cell * U; S.in = Math.min(1, S.in + dt * 0.6);
    // the new cell comes out of the gate
    if (S.n !== sim.cells.length) { S.n = sim.cells.length; S.t = 0; const r = sim.roads[0], keep = 170; F.clear2(); feed(F, r, Math.min(keep, r.len), r.len); const [x, y] = sim.at(sim.cells[sim.cells.length - 1]); F.disc(2, x * U, y * U, 0.42, 0.5); for (const o of sim.map.rocks) F.disc(2, o[0] * U, o[1] * U, o[2] * U * 0.7, 0.5); S.base = F.d.slice(); S.left = r.len - keep; }
    if (S.t < 1 && S.base) { S.t = this.still ? 1 : Math.min(1, S.t + dt / GROW); const f = S.t * S.t * (3 - 2 * S.t), r = part(sim, f); F.d.set(S.base); feed(F, r, 0, Math.max(1, r.len - S.left)); E.refield(W.land.mask, F.w, F.h, F.d); W.gates[0] = gateAt(r); const g = W.gates[0]; this.lamp(g.x, 0.4, g.z, 2.6, [0.5, 0.95, 1], 8 * (1 - S.t) + 2); this.burst(g.x, 0.05, g.z, ['#6cf0ff', '#ffffff'], 3, 1.6, 0.4, 1.8, 3, 0.012, 5, 5); if (S.t >= 1) { this.front(g.x, g.z, 1.2, '#6cf0ff', 0.45, 2.4); this.wave(g.x, 0.1, g.z, 0.5, 0.2, 0.35); this.jolt(0.16); } }
    const g = W.gates[0]; E.add(this.model('pgate' + (sim.elite ? 'elite' : 'evo'), () => TD.propGeo('gate', sim.elite ? '#ff5a4a' : TD.LIGHTS.evo.acc)), { x: g.x, y: 0, z: g.z, yaw: g.yaw, s: 0.86, t });
    for (const [x, y, k] of sim.map.pads) { E.add(this.model('ppad' + k, () => TD.propGeo('pad', TD.PADS[k].c, k)), { x: x * U, y: 0, z: y * U, s: 0.92, t }); }
    // the light of each cell
    const hand = ui.place && !sim.grow, key = [sim.towers.length, sim.cells.length, sim.map.pads.length, hand ? ui.place : '', !!sim.grow, S.in < 1 ? Math.floor(S.in * 30) : 0, ui.sel ? ui.sel.id : 0].join();
    if (key !== S.key) { S.key = key; const n = G.cols * G.rows; for (let i = 0; i < n; i++) { let c = [50, 66, 94], a = 0; const why = sim.busy(i), [x, y] = sim.at(i), pad = sim.padAt(x, y), node = sim.grow && sim.grow.find(o => o.cell === i), v = h => col(h).map(q => q * 255);
        if (why === 'chemin' || why === 'obstacle') c = [0, 0, 0]; else if (why === 'tour') { const o = sim.towers.find(q => sim.cellAt(q.x, q.y) === i); c = v(TD.TOWERS[o.k] ? TD.famC(o.def.contre)[0] : TD.heroC(o.k)).map(q => q * 0.6); } else if (pad) c = v(TD.PADS[pad].c);
        if (node) { c = v(TD.ROGUE.nodes[node.kind].c); a = 255; } else if (hand && !why) { if (!sim.keeps(i)) c = [120, 26, 34]; else { const m = TD.TOWERS[ui.place] ? sim.view(ui.place, x, y).mark : 1; c = [[130, 120, 110], [150, 235, 190], [90, 255, 170]][m]; a = m === 2 ? 110 : 40; } } else if (sim.grow && !why) c = c.map(q => q * 0.55);
        const born = clamp(S.in * 2.4 - (Math.abs(i % G.cols - G.cols / 2) + Math.abs((i / G.cols | 0) - G.rows / 2)) * 0.13); S.px.set([c[0] * born, c[1] * born, c[2] * born, a], i * 4); } E.recells(W.cellT, G.cols, G.rows, S.px); }
    // where the circuit may go next
    if (sim.grow && S.t >= 1) for (const o of sim.grow) { const [x, y] = sim.at(o.cell).map(q => q * U), c = col(TD.ROGUE.nodes[o.kind].c), p = 0.5 + 0.5 * Math.sin(t * 4 + o.cell), h = 1.3; Q(8, x, h * 0.5, y, 0.05, c, 0.9 + p * 0.5, 1, { to: [x, 0.05, y] }); Q(1, x, 0.1, y, U1 * 0.75, c, 0.55 + p * 0.3, 1, { flat: true }); Q(9, x, 0.04, y, U1 * 0.36, c, 1.6, 1, { flat: true, rot: t * 0.8 }); this.lamp(x, 0.5, y, 1.7, c, 2.4 + p * 1.6); for (let i = 0; i < 4; i++) { const f = (t * 0.5 + i / 4) % 1; Q(1, x + Math.cos(i * 1.6 + t) * 0.24, f * h, y + Math.sin(i * 1.6 + t) * 0.24, 0.04, c, 2.4 * Math.sin(f * PI)); }
      const [x0, y0] = [W.gates[0].x, W.gates[0].z], f = (t * 1.2) % 1; Q(10, mix(x0, x, f), 0.03, mix(y0, y, f), 0.07, c, 2.4 * Math.sin(f * PI), 1, { flat: true, k: 0.4 }); }
  };
  V.gridWords = function (sim, ui, at, k) {
    if (!sim.grow || this.w.grid && this.w.grid.t < 1) return; const g = this.g; g.textAlign = 'center';
    for (const o of sim.grow) { const [x, y] = sim.at(o.cell), c = TD.ROGUE.nodes[o.kind].c, [X, Y0] = at(x, y, 0.78), Y = Y0 + Math.sin(this.t * 2.4 + o.cell) * 2 * k, r = 14 * k; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(X + Math.cos(i * PI / 3 + PI / 6) * r, Y + Math.sin(i * PI / 3 + PI / 6) * r); g.closePath(); g.fillStyle = 'rgba(7,10,16,.86)'; g.fill(); g.strokeStyle = c; g.lineWidth = 1.6 * k; g.stroke(); g.drawImage(TD.nodeIcon(o), X - 9 * k, Y - 9 * k, 18 * k, 18 * k); this.say(TD.tr(sim.nodeName(o)), X, Y + 25 * k, c, 11.5, k); }
  };
  V.reactMore = function (ev, x, z) {
    const X = ev.x, Y = ev.y;
    switch (ev.k) {
      case 'grow': { const c = TD.ROGUE.nodes[ev.node].c; this.column(x, z, c, 0.36, 4, 0.8, 4.5); this.lit(x, 0.8, z, 4, c, 12, 0.6); this.burst(x, 0.3, z, [c, '#ffffff'], 26, 1.8, 0.8, 3.6, 3, 0.014, 4, 6); break; }
      case 'mend': { const [a, b] = this.w.ends[0]; this.column(a, b, '#8fdcff', 0.4, 4, 0.9, 4); this.lit(a, 0.8, b, 4, '#8fdcff', 10, 0.6); this.label(`+${ev.n} vies`, X, Y, 1.2, '#bfe9ff', true); break; }
      case 'pad': { const c = TD.PADS[ev.pad].c; this.column(x, z, c, 0.3, 3, 0.8, 4); this.front(x, z, 0.9, c, 0.5, 2.6); this.lit(x, 0.6, z, 2.6, c, 8, 0.5); break; }
      case 'pick': { const sim = this.sim, c = { relique: '#ff8ad0', module: '#7dffb0', plan: '#6cf0ff', mutation: '#ff4a4a', garde: '#ffffff', kit: '#6cf0ff' }[ev.what] || '#ffffff', [w, h] = this.size, [a, b] = this.w.ends[0]; this.tintFlash = rgb(c); this.white = 0.2; this.front(a, b, 9, c, 1.1, 2.4); this.column(a, b, c, 0.5, 6, 1, 5); this.wave(a, 0.3, b, 1.3, 0.3, 0.9); if (ev.what === 'module' && sim) for (const o of sim.towers) if (o.k === ev.id.split(' ')[0]) { this.column(o.x * U, o.y * U, c, 0.16, 2, 0.8, 3); this.front(o.x * U, o.y * U, 0.8, c, 0.5, 2.4); } if (ev.what === 'mutation') this.jolt(0.35); break; }
      case 'chain': this.explode(x, 0.2, z, ev.r * U * 0.62, TD.ELEMENTS[ev.el].c, TD.ELEMENTS[ev.el].l, 0.5); break;
      case 'cold': this.chunks(x, 0.2, z, 5, 1, 0.05, '#9fe4ff', 0.5, 2, true); this.flare(x, 0.25, z, 0.4, '#e6f8ff', 0.1, 4); break;
      case 'end': this.flare(x, 0.3, z, 0.8, '#ffffff', 0.12, 6); this.beams.push({ a: [x - 0.5, 0.65, z], b: [x + 0.5, 0.1, z], w: 0.02, c: [1, 1, 1], t: 0.16, T: 0.16, k: 6 }); break;
      case 'pull': case 'loop': { const x2 = ev.x2 * U, z2 = ev.y2 * U; this.wave(x, 0.1, z, -1, 0.4, 0.6); this.front(x, z, 0.9, '#c08cff', 0.35, 3); this.bolt([x, 0.3, z], [x2, 0.3, z2], 0.3, 0.03, '#c08cff', 5, 0.3); this.lit(x2, 0.5, z2, 3, '#c08cff', 9, 0.4); this.label(ev.k === 'loop' ? 'Boucle' : 'Singularité', X, Y, 1, '#e2ccff', true); break; }
      case 'again': this.white = 0.6; this.hold = 0.12; this.slow = 1; this.jolt(1); this.wave(x, 0.4, z, 2.6, 0.5, 1.2); this.explode(x, 0.4, z, 2.4, '#8fdcff', '#ffffff', 3); this.column(x, z, '#8fdcff', 0.8, 8, 1.4, 6); this.front(x, z, 11, '#8fdcff', 1.3, 4); this.label('Seconde chance', X, Y, 1.6, '#ffffff', true); break;
      case 'tier': { const [w, h] = this.size; this.white = 0.45; this.tintFlash = [0.55, 0.9, 1]; this.jolt(0.5); this.column(x, z, '#6cf0ff', 0.7, 8, 1.5, 6); this.front(x, z, Math.hypot(w, h) * 0.7, '#6cf0ff', 1.5, 3.4); this.wave(x, 0.4, z, 2, 0.45, 1.1); this.lit(x, 1, z, 6, '#6cf0ff', 16, 0.9); for (const c of this.sim.cells) { const [a, b] = this.sim.at(c); this.burst(a * U, 0.05, b * U, ['#6cf0ff', '#ffffff'], 3, 0.6, 0.9, 2.6, 3, 0.013, 3, 5); } break; }
      case 'full': break;
    }
  };
})(globalThis);
