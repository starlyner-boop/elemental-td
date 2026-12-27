// PROTOTYPE - NOT FOR PRODUCTION
// The boards: a dark polished slab in the void, the road carved in it. Everything the floor's shader needs is a table of
// distances (road, pits, things standing there). Built in small steps, so that no menu ever stutters.
(function (root) {
  const TD = root.TD, U = 0.01, rgb = TD.rgb, lin = h => rgb(h).map(v => Math.pow(v, 2.2)), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  TD.kit = { rnd, clamp, lin };
  // acc: the light of the road, first waves then last ones; base: the slab; pit: what glows in the hollows; fog: the void; sun, sky: the two studio lights
  TD.LIGHTS = {
    pre: { acc: '#7fb0ff', acc2: '#c08cff', base: '#30363f', pit: '#3f8cff', fog: '#101a2c', sun: '#dfe8ff', sky: '#5d74a0' },
    canyon: { acc: '#ff8f5c', acc2: '#ff4f5e', base: '#383030', pit: '#ff5a24', fog: '#24120f', sun: '#ffe6d2', sky: '#8a6a68' },
    automne: { acc: '#ffc45e', acc2: '#ff7a4a', base: '#36322b', pit: '#ffb03a', fog: '#21170c', sun: '#fff0d4', sky: '#85745a' },
    neige: { acc: '#9fe4ff', acc2: '#7f94ff', base: '#37404a', pit: '#58c8ff', fog: '#0e2030', sun: '#e8f6ff', sky: '#6c90ac' },
    orage: { acc: '#a88cff', acc2: '#ff78d8', base: '#2f2d3a', pit: '#8a5cff', fog: '#17112a', sun: '#e2dcff', sky: '#6a60a0' },
    mer: { acc: '#48e8cc', acc2: '#58a0ff', base: '#29363a', pit: '#20d0c0', fog: '#08222a', sun: '#d8fff6', sky: '#4c8894' },
    volcan: { acc: '#ff5c3a', acc2: '#ffb648', base: '#302a2a', pit: '#ff4a14', fog: '#260c0a', sun: '#ffdccc', sky: '#86585a' },
    evo: { acc: '#6cf0ff', acc2: '#ff5ca8', base: '#2a2f39', pit: '#6cf0ff', fog: '#0d1524', sun: '#e4ecff', sky: '#5f6f98' },
  };

  /** The table the floor reads. r: distance to the road, g: to the edge of a pit, b: to the foot of a thing, a: way along the road. */
  class Field {
    constructor(rect, w) { this.R = rect; this.w = w; this.h = Math.round(w * rect[3] / rect[2]); this.d = new Float32Array(this.w * this.h * 4); this.clear(); }
    clear() { for (let i = 0; i < this.d.length; i += 4) { this.d[i] = this.d[i + 1] = this.d[i + 2] = 4; this.d[i + 3] = 0; } }
    /** Forgets the road and the things standing there; the pits stay. */
    clear2() { for (let i = 0; i < this.d.length; i += 4) { this.d[i] = this.d[i + 2] = 4; this.d[i + 3] = 0; } }
    box(x0, z0, x1, z1, fn) { const { R, w, h } = this, i0 = Math.max(0, Math.floor((x0 - R[0]) / R[2] * w)), i1 = Math.min(w - 1, Math.ceil((x1 - R[0]) / R[2] * w)), j0 = Math.max(0, Math.floor((z0 - R[1]) / R[3] * h)), j1 = Math.min(h - 1, Math.ceil((z1 - R[1]) / R[3] * h)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn((j * w + i) * 4, R[0] + (i + 0.5) / w * R[2], R[1] + (j + 0.5) / h * R[3]); }
    /** A stretch of road, s: way already gone at its start. */
    seg(ax, az, bx, bz, s, m = 1.1) { const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1e-9, L = Math.sqrt(l2), D = this.d; this.box(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m, (k, x, z) => { const q = clamp(((x - ax) * vx + (z - az) * vz) / l2), e = Math.hypot(x - ax - vx * q, z - az - vz * q); if (e < D[k] - 1e-4) { D[k] = e; D[k + 3] = s + q * L; } }); }
    disc(c, x0, z0, r, m = 1) { const D = this.d; this.box(x0 - r - m, z0 - r - m, x0 + r + m, z0 + r + m, (k, x, z) => { D[k + c] = Math.min(D[k + c], Math.hypot(x - x0, z - z0) - r); }); }
    /** A pit with an uneven edge. */
    pool(x0, z0, r, seed) { const D = this.d; this.box(x0 - r - 1, z0 - r - 1, x0 + r + 1, z0 + r + 1, (k, x, z) => { const a = Math.atan2(z - z0, x - x0), q = r * (0.93 + 0.07 * Math.sin(a * 3 + seed) + 0.04 * Math.sin(a * 5 + seed * 2)); D[k + 1] = Math.min(D[k + 1], Math.hypot(x - x0, z - z0) - q); }); }
    road(r) { let s = 0; for (let i = 1; i < r.pts.length; i++) { const [ax, ay] = r.pts[i - 1], [bx, by] = r.pts[i]; this.seg(ax * U, ay * U, bx * U, by * U, s); s += Math.hypot(bx - ax, by - ay) * U; } }
  }
  TD.Field = Field;

  /** Builds one board, a piece at a time: the last value is the world the view shows. */
  TD.boardSteps = function* (E, sim) {
    const map = sim.map, th = map.theme || 'pre', K = TD.LIGHTS[th], [w, h] = (map.size || [1280, 720]).map(v => v * U), W = { th, size: [w, h], low: -0.075, statics: [], ends: [], gates: [], pits: [], motes: [] };
    const B = [-0.32, -0.3, w + 0.3, h + 0.3], F = new Field([B[0] - 0.1, B[1] - 0.1, B[2] - B[0] + 0.2, B[3] - B[1] + 0.2], 560), put = {}, add = (k, x, z, yaw = 0, s = 1, sy = s, y = 0) => (put[k] = put[k] || []).push(x, y, z, yaw, s, sy, s, 0, 1, 1, 1, 0, x * 3, 0, 0, 0); W.field = F; yield;
    if (!map.grid) { for (const r of sim.roads) { F.road(r); yield; } }
    for (const [x, y, r, kind] of map.rocks || []) { const cx = x * U, cz = y * U, R = r * U;
      if (kind === 'eau') { F.pool(cx, cz, R, x); W.pits.push([cx, cz, R]); }
      else if (kind === 'arbres') { const n = Math.round(4 + R * 12); for (let i = 0; i < n; i++) { const a = i * 2.4 + x, q = i ? R * 0.86 * Math.sqrt(i / n) : 0, px = cx + Math.cos(a) * q, pz = cz + Math.sin(a) * q * 0.9; add('pilier', px, pz, rnd(i, x), 0.85 + rnd(i, y) * 0.4, (0.62 - q * 0.9) * (0.55 + rnd(i, r) * 0.7) + 0.08); F.disc(2, px, pz, 0.1, 0.4); } }
      else { add('bloc', cx, cz, x, R * 1.5, 0.5 + R * 0.9); F.disc(2, cx, cz, R * 0.7, 0.5); } }
    yield;
    if (!map.grid) for (const [x, y, k] of map.pads || []) { add('pad' + k, x * U, y * U); F.disc(2, x * U, y * U, 0.38, 0.4); }
    if (map.grid) TD.boardGrid(E, sim, W, F, add);
    else for (const r of sim.roads) { const a = r.at(48), b = r.at(60), p = r.pts[r.pts.length - 1], g = { x: a.x * U, z: a.y * U, yaw: -Math.atan2(b.y - a.y, b.x - a.x) }; W.gates.push(g); add('gate', g.x, g.z, g.yaw, 0.92); if (!W.ends.some(q => Math.hypot(q[0] - p[0] * U, q[1] - p[1] * U) < 0.1)) { W.ends.push([p[0] * U, p[1] * U]); add('altar', p[0] * U, p[1] * U, 0, 1, 1, W.low); F.disc(2, p[0] * U, p[1] * U, 0.45, 0.5); } }
    yield;
    for (const [k, x, z, s, y] of [['debris', -1.9, 1.1, 0.7, -0.9], ['debris', w + 1.8, 0.4, 0.95, -1.4], ['debris', w + 1.5, h - 0.4, 0.6, -0.8], ['debris', -1.6, h + 0.2, 0.9, -1.6], ['debris', w * 0.28, -1.6, 1.1, -1.8], ['debris', w * 0.74, -1.3, 0.7, -1], ['debris', w * 0.46, h + 1.7, 0.85, -1.5]]) add(k, x, z, x * 2.3 + z, s, s, y);
    // the slab itself: a lip, a lit seam, a tapering body
    const out = (d, c = 0.42) => [[B[0] - d, B[1] + c], [B[0] + c, B[1] - d], [B[2] - c, B[1] - d], [B[2] + d, B[1] + c], [B[2] + d, B[3] - c], [B[2] - c, B[3] + d], [B[0] + c, B[3] + d], [B[0] - d, B[3] - c]], g = new TD.Geo();
    g.plate({ c: '#2a303c', g: 0.9, open: true, p: [0, -0.13, 0] }, out(0), 0.13, 0, 0.02); g.plate({ c: '#0a0c10', g: 0.5, open: true, p: [0, -0.2, 0] }, out(-0.05), 0.08); g.plate({ c: K.acc, e: 0.8, open: true, p: [0, -0.17, 0] }, out(-0.045), 0.014); g.plate({ c: ['#050608', '#2c323d'], g: 0.8, p: [0, -0.62, 0] }, out(-0.02), 0.42, 0.03, 0.34);
    { const m = E.model(g, new Float32Array([0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0])); m.under = true; W.statics.push(m); }
    for (const k in put) { yield; const pad = k.startsWith('pad'), m = E.model(pad ? TD.propGeo('pad', TD.PADS[k.slice(3)].c, k.slice(3)) : TD.propGeo(k, K.acc), new Float32Array(put[k])); m.under = k === 'debris'; W.statics.push(m); }
    yield; W.land = E.ground(B); W.land.mask = E.field(F.w, F.h, F.d);
    W.land.u = Object.assign({ uRect: F.R, uBoard: B, uBase: lin(K.base).map(v => v * 0.4), uPitC: lin(K.pit), uHalf: TD.PATH_HALF * U * 0.94, uDepth: -W.low, uGrid: 0.8, uCell: [0, 0, 0, 0] }, W.cellU || {}); if (W.cellT) W.land.cellT = W.cellT;
    for (let i = 0; i < 90; i++) W.motes.push([rnd(i, 1) * (w + 3) - 1.5, rnd(i, 2), rnd(i, 3) * (h + 3) - 1.5, rnd(i, 4)]);
    return W;
  };
})(globalThis);
