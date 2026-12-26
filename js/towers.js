// PROTOTYPE - NOT FOR PRODUCTION
// The towers: stonework and engines by Kenney (Tower Defense Kit, CC0) painted in four families, and a few parts of our own.
// Round ones shoot fast, square ones hit an area. They grow a storey a level.
(function (root) {
  const TD = root.TD, rgb = TD.rgb, PI = Math.PI, H = PI / 2, Geo = TD.Geo, T = {};
  const FAM = { feu: ['#2f7df0', '#1c4fae', '#a8d8ff'], glace: ['#f0502c', '#a82c1c', '#ffc46c'], vent: ['#d89a3c', '#8c5a24', '#ffe2a0'], foudre: ['#f060ac', '#a8327c', '#ffc8e6'] };
  const gold = '#ffc83c', mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f), lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  /** Repaints the kit: its red and purple become the family colour, its greys a warm stone. */
  const dye = (main, stone = '#e9e4da') => { const m = rgb(main), s = rgb(stone); return c => { const hi = Math.max(...c), lo = Math.min(...c), v = lum(c); if (hi - lo > 0.25) { const f = v / lum(m); return m.map(q => Math.min(1, q * (0.45 + 0.55 * Math.min(1.5, v / 0.5)) )); } return s.map(q => Math.min(1, q * (0.2 + v * 0.92))); }; };
  const wood = c => { const hi = Math.max(...c), lo = Math.min(...c), v = lum(c); return hi - lo > 0.25 ? [0.72, 0.44, 0.22].map(q => q * (0.55 + v * 0.95)) : [0.8, 0.83, 0.92].map(q => Math.min(1, q * (0.25 + v * 0.95))); };
  const W = 0.54, TOP = [0, 0.27, 0.43, 0.56], piece = (g, name, y, h, w, paint) => { const q = TD.unpack(name); g.mesh(name, { p: [0, y, 0], s: [w, h / (q.hi[1] - q.lo[1]), w], paint }); };
  /** Height of a tower's platform at a level. */
  TD.deck = lvl => TOP[lvl || 1];
  function base(g, k, lvl, spec) {
    const def = TD.TOWERS[k], [c, d, l] = FAM[def.contre], sq = def.type === 'zone', n = sq ? 'k-tower-square-' : 'k-tower-round-', look = TD.LOOKS[TD.look] || TD.LOOKS.pierre, trim = look.trim || gold, p = dye(c, look.stone), up = spec != null;
    piece(g, n + 'bottom-' + (sq ? 'a' : 'c'), 0, 0.27, W * (sq ? 0.96 : 1.06), p); if (lvl > 1) piece(g, n + 'middle-' + (sq ? 'a' : 'a'), 0.25, 0.18, W * 0.94, p); if (lvl > 2) piece(g, n + 'top-' + (sq ? 'b' : 'c'), 0.41, 0.2, W * (sq ? 0.98 : 1.04), p);
    const ring = (y, r, col, w = 0.022, e = 0) => sq ? [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => g.box({ c: col, p: [a * r, y, b * r], g: 0.8, e }, a ? w * 1.6 : r * 2 + w, w * 1.6, b ? w * 1.6 : r * 2 + w)) : g.torus({ c: col, p: [0, y, 0], g: 0.8, e }, r, w, 20, 6);
    if (lvl > 1) ring(0.25, sq ? 0.25 : 0.275, lvl > 2 ? trim : d); if (up) { ring(0.42, sq ? 0.25 : 0.275, trim); for (let i = 0; i < 4; i++) { const a = i * H + PI / 4, r = sq ? 0.34 : 0.29; g.gem({ c: [TD.ELEMENTS[def.contre].c, '#ffffff'], e: 0.6, p: [Math.cos(a) * r, 0, Math.sin(a) * r] }, 0.05, 0.24, 6); } }
    if (TD.forge.war) TD.forge.war(g, TOP[lvl], sq, { k, lvl, up, c, d, l, trim }); if (DRESS[TD.look]) DRESS[TD.look](g, TOP[lvl], sq, trim);
  }
  // What a look adds around the stonework. y: the height of the platform. Everything stays low or thin: the engine must read first.
  const STAR = [...Array(10)].map((_, i) => { const a = i * PI / 5 + H, r = i % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }), round = (n, r, fn, o = 0) => { for (let i = 0; i < n; i++) { const a = o + i / n * PI * 2; fn(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
  const DRESS = {
    jardin: (g, y, sq) => {
      const R = sq ? 0.33 : 0.3; round(9, R, (x, z, a, i) => { g.ball({ c: i % 2 ? '#4c9c34' : '#74c044', p: [x, 0.045, z] }, 0.075, 0.06, 0.075, 7); if (i % 3 < 2) g.ball({ c: ['#ff8ab8', '#fff4c8', '#ffd23c'][i % 3 + (i > 5 ? 1 : 0)], e: 0.2, p: [x * 1.12, 0.105, z * 1.12] }, 0.036, 0.026, 0.036, 6); });
      for (const a of [0.5, 2.5, 4.4]) for (let i = 0; i < 5; i++) { const h = 0.09 + i * (y - 0.06) / 5, b = a + Math.sin(i * 1.7) * 0.24, r = sq ? 0.27 : 0.285; g.ball({ c: i % 2 ? '#3f8c30' : '#68b83e', p: [Math.cos(b) * r, h, Math.sin(b) * r] }, 0.04, 0.038, 0.04, 6); }
    },
    fete: (g, y, sq) => {
      const R = sq ? 0.29 : 0.285, C = ['#ffe14c', '#5cd0ff', '#ff6ca4', '#8ce86c']; round(sq ? 8 : 10, R, (x, z, a, i) => g.ball({ c: C[i % 4], e: 0.75, p: [x, y - 0.045 - (i % 2) * 0.03, z], g: 0.6 }, 0.034, 0.04, 0.034, 7));
      for (const [x, z, c] of [[-0.2, -0.26, 0], [0.2, -0.26, 1]]) { g.cyl({ c: '#ffffff', p: [x, 0, z] }, 0.016, 0.014, y + 0.36, 6).ball({ c: '#ffc83c', p: [x, y + 0.37, z], g: 0.9 }, 0.026, 0.026, 0.026, 7); g.slab({ c: ['#ff6ca4', '#5cb8ff'][c], e: 0.15, p: [x, y + 0.3, z], r: [0, x < 0 ? PI : 0, 0], a: ['wind', 0.5] }, [[0, 0.055], [0.19, 0], [0, -0.055]], 0.012); }
    },
    nuit: (g, y) => {
      const spin = { a: ['spin', 0, 0, 0.55], v: [0, y, 0] }; round(5, 0.36, (x, z, a, i) => g.slab(Object.assign({ c: i ? '#ffe96a' : '#ffffff', e: 0.9, p: [x, y * 0.55 + Math.sin(i * 2.4) * 0.06, z], r: [-1.25, 0, 0], s: i ? 0.056 : 0.074 }, spin), STAR, 0.4));
      round(8, 0.29, (x, z, a, i) => { if (i % 2) g.ball({ c: '#ffffff', e: 0.8, p: [x, 0.1 + (i % 3) * 0.07, z] }, 0.014, 0.014, 0.014, 5); });
    },
    volcan: (g, y, sq) => {
      round(7, sq ? 0.33 : 0.31, (x, z, a, i) => { g.rock({ c: ['#33262e', '#6c5460'], p: [x, 0.03, z] }, 0.07 + (i % 2) * 0.02, 0.06, 0.07, i, 6); if (i % 2) g.gem({ c: ['#ff5a1c', '#ffe07a'], e: 0.9, p: [x * 0.96, 0.03, z * 0.96], r: [z * 0.8, 0, -x * 0.8] }, 0.034, 0.15, 5); });
      round(5, sq ? 0.268 : 0.282, (x, z, a, i) => g.box({ c: '#ff8a2c', e: 1, p: [x, 0.13 + (i % 2) * 0.05, z], r: [0, -a, 0.3 * (i % 2 ? 1 : -1)] }, 0.014, 0.13, 0.022), 0.4);
    },
    royal: (g, y, sq) => {
      const R = (y < 0.3 ? 0.215 : 0.245) + (sq ? 0.012 : 0); round(8, R, (x, z, a, i) => g.cyl({ c: ['#e8a01c', '#fff6b0'], p: [x, y - 0.05, z], g: 0.9 }, 0.036, 0.006, i % 2 ? 0.1 : 0.15, 6).ball({ c: i % 2 ? '#ffffff' : '#ff4c6c', e: 0.35, g: 1, p: [x * 1.06, y - 0.06, z * 1.06] }, 0.026, 0.026, 0.026, 7));
      g.torus({ c: '#d8344c', p: [0, 0.035, 0] }, sq ? 0.34 : 0.32, 0.03, 20, 6);
    },
  };
  const AIM = (y, kick = 0.08, tilt = 1) => ({ a: ['aim', kick, 0, tilt], v: [0, y, 0] });
  const B = (c, x, y, z, rx, ry = rx, rz = rx, o = {}) => Object.assign({ b: 1, c: rgb(c), p: [x, y, z], q: [rx, ry, rz], k: 0.04, R: Math.max(rx, ry, rz) }, o), L = (c, x, y, z, X, Y, Z, ra, rb = ra, o = {}) => Object.assign({ c: rgb(c), p: [x, y, z], e: [X - x, Y - y, Z - z], ra, rb, k: 0.04 }, o);
  // Each engine stands at height y, faces +x; q moves it with the aim, z is its size
  T.lance = (g, y, q, l, sp) => {
    const o = x => Object.assign({}, q, x), [c, d, w] = FAM.feu, ice = sp === 1, m = ice ? '#8fdcff' : c;
    g.lathe(o({ c: ['#c8d4e4', '#ffffff'], p: [0, y, 0], g: 0.6 }), [[0.17, 0], [0.17, 0.03], [0.1, 0.05], [0.09, 0.1], [0, 0.1]], 16);
    const body = [B(m, -0.03, y + 0.2, 0, 0.17, 0.13, 0.135), L(m, 0.05, y + 0.21, 0, 0.2, y + 0.21, 0, 0.09, 0.075)]; if (sp === 0) body.push(L(m, 0, y + 0.21, 0.11, 0.18, y + 0.21, 0.11, 0.075, 0.06, { m: 1 })); g.sculpt(o({ g: 0.8 }), 0.04, body);
    for (const z of sp === 0 ? [-0.11, 0.11] : [0]) g.lathe(o({ c: ['#ffffff', '#c8d8ec'], p: [0.18, y + 0.21, z], r: [0, 0, -H], g: 0.8 }), [[0.055, 0], [0.05, 0.1], [0.075, 0.13], [0.08, 0.18], [0.055, 0.18], [0.045, 0.12]], 14).torus(o({ c: gold, p: [0.2, y + 0.21, z], r: [0, 0, H], g: 0.9 }), 0.065, 0.018, 14, 6);
    g.ball(o({ c: ['#4ab0ff', '#d8f4ff'], e: 0.25, g: 1, p: [-0.09, y + 0.36, 0] }), 0.105 + l * 0.008, 0.1 + l * 0.008, 0.105 + l * 0.008, 14).torus(o({ c: gold, p: [-0.09, y + 0.3, 0], g: 0.9 }), 0.085, 0.02, 14, 6);
    if (ice) for (const [x, z, h, a] of [[0.05, 0.08, 0.17, 0.5], [0.05, -0.08, 0.17, -0.5], [-0.18, 0, 0.2, 0]]) g.gem(o({ c: ['#8fd8ff', '#ffffff'], e: 0.35, p: [x, y + 0.27, z], r: [a, 0, x < 0 ? 0.7 : 0] }), 0.045, h, 6);
  };
  T.geyser = (g, y, q, l, sp) => {
    const [c, d, w] = FAM.feu, z = 1 + l * 0.05, o = x => Object.assign({}, q, x);
    g.lathe({ c: ['#c8d4e4', '#ffffff'], p: [0, y, 0], g: 0.5 }, [[0.2, 0], [0.24, 0.05], [0.24, 0.1], [0.2, 0.1], [0.18, 0.05]], 18).cyl({ c: '#58b8ff', e: 0.45, g: 1, p: [0, y + 0.05, 0] }, 0.19, 0.19, 0.03, 18);
    if (sp === 1) { g.sculpt(o({ g: 0.9 }), 0.045, [L('#2f7df0', -0.1, y + 0.08, 0, -0.1, y + 0.34, 0, 0.16, 0.13), L('#4a9cff', -0.1, y + 0.36, 0, 0.06, y + 0.5, 0, 0.13, 0.1), L('#d8f2ff', 0.08, y + 0.5, 0, 0.22, y + 0.38, 0, 0.085, 0.045), B('#ffffff', 0.02, y + 0.58, 0.05, 0.09, 0.06, 0.08, { m: 1 }), B('#ffffff', 0.2, y + 0.4, 0.05, 0.06, 0.06, 0.05, { m: 1 })]); return; }
    const pipe = (x, zz, s, t) => { g.lathe(o({ c: [d, c], p: [x, y + 0.05, zz], r: [t, 0, -0.18], s, g: 0.8 }), [[0.13, 0], [0.12, 0.16], [0.11, 0.24], [0.15, 0.27], [0.16, 0.35], [0.12, 0.36], [0.1, 0.3]], 16).torus(o({ c: gold, p: [x + 0.03 * s, y + 0.05 + 0.17 * s, zz], r: [t, 0, -0.18], g: 0.9, s }), 0.122, 0.02, 16, 6).ball(o({ c: ['#58b8ff', '#e8f8ff'], e: 0.45, g: 1, p: [x + 0.065 * s, y + 0.05 + 0.35 * s, zz + Math.sin(t) * 0.35 * s] }), 0.1 * s, 0.075 * s, 0.1 * s, 12); };
    if (sp === 0) { pipe(0.05, 0, 0.82, 0); pipe(-0.09, 0.11, 0.7, 0.25); pipe(-0.09, -0.11, 0.7, -0.25); } else pipe(0, 0, z, 0);
  };
  T.cracheur = (g, y, q, l, sp) => {
    const o = x => Object.assign({}, q, x), blue = sp === 0, c = blue ? '#3c58c8' : '#ee4a2c', d = blue ? '#24348c' : '#a82c1c', be = '#ffdca0', wide = sp === 1 ? 1.22 : 1;
    g.sculpt({}, 0.045, [L(c, 0, y, 0, -0.04, y + 0.2, 0, 0.135, 0.105), B(be, 0.1, y + 0.08, 0, 0.09, 0.16, 0.09, { tint: 1 })]);
    g.sculpt(o({ g: 0.35, s: [1, 1, wide] }), 0.04, [B(c, -0.02, y + 0.3, 0, 0.17, 0.145, 0.155), B(c, 0.16, y + 0.3, 0, 0.13, 0.075, 0.115, { k: 0.07 }), B(d, 0.12, y + 0.17, 0, 0.14, 0.045, 0.1, { k: 0.02 }), B(d, 0.26, y + 0.355, 0.045, 0.03, 0.025, 0.025, { m: 1, tint: 1 }), L('#ffe2a0', -0.08, y + 0.4, 0.09, -0.24, y + 0.5 + l * 0.02, 0.15, 0.05, 0.012, { m: 1, k: 0.02 }), L(d, -0.1, y + 0.28, 0.13, -0.2, y + 0.26, 0.24, 0.05, 0.012, { m: 1 })]);
    g.ball(o({ c: blue ? '#8ce0ff' : '#ffc03c', e: 1, p: [0.17, y + 0.225, 0] }), 0.11, 0.03, 0.085 * wide, 12); for (const x of [0.17, 0.25]) g.cyl(o({ c: '#ffffff', p: [x, y + 0.265, 0.075 * wide], r: [PI, 0, 0], m: true }), 0.02, 0.002, 0.06, 6);
    g.ball(o({ c: '#ffffff', p: [0.095, y + 0.375, 0.1 * wide], r: [0, -0.7, 0], m: true, g: 0.6 }), 0.026, 0.05, 0.046, 10).ball(o({ c: '#1c0c18', p: [0.115, y + 0.375, 0.108 * wide], r: [0, -0.7, 0], m: true, g: 0.9 }), 0.02, 0.036, 0.022, 8).ball(o({ c: d, p: [0.075, y + 0.425, 0.095 * wide], r: [0.45, -0.6, -0.15], m: true }), 0.045, 0.022, 0.065, 8);
    for (let i = 0; i < l + (sp == null ? 0 : 1); i++) g.sculpt(o({ e: 0.65, even: 1, p: [-0.02 - i * 0.075, y + 0.42 - i * i * 0.012, 0], r: [0, 0, 0.35 + i * 0.35] }), 0.034, [L(blue ? '#58b8ff' : '#ff9a2c', 0, 0, 0, 0, 0.07, 0, 0.042, 0.032), L(blue ? '#e8faff' : '#ffe05c', 0, 0.07, 0, 0, 0.17, 0, 0.032, 0.006)]);
  };
  T.mortier = (g, y, q, l, sp) => {
    const o = x => Object.assign({}, q, x), tz = -0.62, big = sp === 1 ? 1.22 : 0.92 + l * 0.05, at = d => [-0.04 + d * Math.sin(-tz) * big, y + 0.13 + d * Math.cos(tz) * big, 0];
    if (sp === 0) { g.sculpt({ flat: true }, 0.06, [L('#5e4550', 0, y + 0.02, 0, 0, y + 0.36, 0, 0.24, 0.12), L('#ffb040', 0.09, y + 0.4, 0.06, 0.2, y + 0.06, 0.12, 0.05, 0.05, { tint: 1 }), L('#ffb040', -0.02, y + 0.4, 0.1, -0.06, y + 0.12, 0.2, 0.05, 0.04, { tint: 1 })]).cyl({ c: '#ffc040', e: 1, p: [0, y + 0.45, 0] }, 0.11, 0.09, 0.025, 12).torus({ c: '#7a5b62', p: [0, y + 0.45, 0], flat: true }, 0.115, 0.035, 10, 6); return; }
    g.mesh('k-weapon-cannon', o({ part: 'weapon-cannon', p: [0, y, 0], r: [0, H, 0], s: 0.62, paint: dye('#f0502c', '#fff2e0') }));
    g.lathe(o({ c: ['#343848', '#6a7088'], p: at(0), r: [0, 0, tz], s: big, g: 0.75 }), [[0, -0.13], [0.09, -0.11], [0.135, -0.03], [0.14, 0.08], [0.115, 0.24], [0.115, 0.28], [0.15, 0.3], [0.155, 0.36], [0.11, 0.37], [0.09, 0.3]], 18).cyl(o({ c: '#ff9030', e: 1, p: at(0.33), r: [0, 0, tz], s: big }), 0.105, 0.105, 0.012, 14);
    for (let i = 0; i < l; i++) g.torus(o({ c: gold, p: at(0.02 + i * 0.1), r: [0, 0, tz], g: 0.9, s: big }), 0.142 - i * 0.009, 0.02, 16, 6);
    if (sp === 1) { const p = at(0.43); g.rock(o({ c: ['#5e4550', '#a8707a'], p }), 0.13, 0.13, 0.13, 3).ball(o({ c: '#ff9030', e: 1, p }), 0.118, 0.118, 0.118, 10); }
  };
  T.fronde = (g, y, q, l, sp) => {
    const o = x => Object.assign({}, q, x), iron = sp === 1, w = iron ? '#9aa2ba' : '#b8742c', t = iron ? gold : '#ffe2a0', pull = { a: ['aim', 0.6, 0, 1], v: q.v };
    g.lathe({ c: ['#8c5a24', '#d89a3c'], p: [0, y, 0] }, [[0.15, 0], [0.13, 0.04], [0.07, 0.07], [0, 0.07]], 14);
    const fork = (x0, z0, s) => { const P = (x, h, z) => [x0 + x * s, y + h * s, z0 + z * s]; g.sculpt(o({ g: iron ? 0.8 : 0.2 }), 0.038, [L(w, ...P(0, 0.03, 0), ...P(0.02, 0.2, 0), 0.055 * s, 0.05 * s), L(w, ...P(0.02, 0.2, 0), ...P(0.03, 0.32, 0.14), 0.05 * s, 0.042 * s), L(w, ...P(0.02, 0.2, 0), ...P(0.03, 0.32, -0.14), 0.05 * s, 0.042 * s), L(w, ...P(0.03, 0.32, 0.14), ...P(0.03, 0.46, 0.16), 0.042 * s, 0.04 * s), L(w, ...P(0.03, 0.32, -0.14), ...P(0.03, 0.46, -0.16), 0.042 * s, 0.04 * s)]);
      for (const m of [1, -1]) { const p = P(0.03, 0.44, 0.16 * m), e = P(-0.17, 0.4, 0.03 * m); g.torus(o({ c: t, p, g: 0.7 }), 0.05 * s, 0.018, 12, 5).box(Object.assign({ c: '#e8506c', p: p.map((v, i) => (v + e[i]) / 2), r: [0, -Math.atan2(e[2] - p[2], e[0] - p[0]), 0.2 * 1] }, pull), Math.hypot(e[0] - p[0], e[2] - p[2]), 0.035, 0.02); }
      g.ball(Object.assign({ c: '#7a3c24', p: P(-0.19, 0.4, 0) }, pull), 0.035, 0.06, 0.07, 10).rock(Object.assign({ c: iron ? ['#50566c', '#c8d0e4'] : ['#8c8478', '#f4eee0'], p: P(-0.15, 0.4, 0) }, { a: ['aim', -0.8, 0, 1], v: q.v }), (0.065 + l * 0.008) * s, undefined, undefined, 5); };
    if (sp === 0) { fork(0.02, 0, 1); fork(-0.04, 0.2, 0.72); fork(-0.04, -0.2, 0.72); } else fork(0, 0, 0.95 + l * 0.07);
    if (l > 2) g.gem(o({ c: ['#ffd23c', '#fffbd0'], e: 0.5, p: [0.075, y + 0.16, 0] }), 0.045, 0.12, 6);
  };
  T.catapulte = (g, y, q, l, sp) => {
    const z = 0.66 + l * 0.04, still = Object.assign({}, AIM(y, 0, 0)), h = y + 0.2 * z, arm = { a: ['aim', 0, 0, 1], v: [0, h, 0] }, n = sp === 1 ? 1.35 : 1;
    g.mesh('k-weapon-catapult', Object.assign({ part: 'weapon-catapult', p: [0, y, 0], r: [0, H, 0], s: z, paint: wood }, still));
    g.sculpt(arm, 0.036, [L('#c8843c', 0.05, h - 0.02, 0, -0.27, h + 0.2, 0, 0.035, 0.03), B('#8c5a24', -0.29, h + 0.24, 0, 0.11 * n, 0.06 * n, 0.11 * n, { k: 0.03 })]).rock(Object.assign({ c: ['#8c8478', '#f4eee0'], p: [-0.29, h + 0.31 * (0.8 + n * 0.2), 0] }, arm), 0.09 * n + l * 0.006, undefined, undefined, 2);
    if (sp === 1) for (const [x, w, r] of [[-0.2, 0.09, 0.07], [-0.36, -0.08, 0.075], [-0.34, 0.08, 0.06]]) g.rock(Object.assign({ c: ['#8c8478', '#e8e0d0'], p: [x, h + 0.35, w] }, arm), r, undefined, undefined, Math.round(r * 100));
    if (l > 1) for (const m of [1, -1]) g.torus(Object.assign({ c: gold, p: [0.02, h, 0.13 * m], r: [H, 0, 0], g: 0.9 }, still), 0.05, 0.02, 12, 5); if (sp === 0) g.cyl(Object.assign({ c: ['#c88820', '#fff080'], p: [0.23, y, 0], g: 0.8 }, still), 0.09, 0.075, 0.14, 12).cyl(Object.assign({ c: '#ff8a2c', e: 0.9, p: [0.23, y + 0.14, 0] }, still), 0.06, 0.06, 0.015, 12);
  };
  T.arbalete = (g, y, q, l, sp) => {
    const z = (sp === 1 ? 0.95 : 0.76) + l * 0.03, pk = dye('#f060ac', '#fff0f8'), two = sp === 0;
    for (const [dy, s] of two ? [[0, z], [0.14, z * 0.8]] : [[0, z]]) g.mesh('k-weapon-ballista', Object.assign({ p: [0, y + dy, 0], r: [0, H, 0], s, paint: pk }, q));
    g.ball(Object.assign({ c: gold, g: 0.9, p: [0, y + 0.07, 0] }, q), 0.07, 0.07, 0.07, 10); if (sp === 1) g.cyl(Object.assign({ c: ['#50566c', '#d8def0'], p: [-0.12, y + 0.42, 0], r: [0, 0, -H], g: 0.8 }, q), 0.045, 0.045, 0.24, 12).cyl(Object.assign({ c: '#ff5080', e: 0.9, p: [0.12, y + 0.42, 0], r: [0, 0, -H] }, q), 0.04, 0.04, 0.01, 12).box(Object.assign({ c: '#50566c', p: [0, y + 0.36, 0] }, q), 0.05, 0.08, 0.04);
  };
  T.bobine = (g, y, q, l, sp) => {
    const t = 0.24 + l * 0.05; g.lathe({ c: ['#a8327c', '#f060ac'], p: [0, y, 0], g: 0.7 }, [[0.2, 0], [0.19, 0.04], [0.11, 0.07], [0.09, t], [0.13, t + 0.03], [0, t + 0.03]], 18); for (let i = 0; i < 2 + l; i++) g.torus({ c: gold, p: [0, y + 0.09 + i * (t - 0.08) / (1 + l), 0], g: 0.95 }, 0.125 - i * 0.006, 0.024, 18, 7);
    g.ball({ c: ['#a878ff', '#fff4ff'], p: [0, y + t + 0.13, 0], e: 0.55, g: 1 }, 0.12 + l * 0.006, 0.12 + l * 0.006, 0.12 + l * 0.006, 16); if (l > 1) g.torus({ c: '#ffe95c', e: 0.8, p: [0, y + t + 0.13, 0], r: [0.35, 0, 0], a: ['spin', 0, 0, 3] }, 0.2, 0.016, 20, 5);
    if (sp === 0) for (let i = 0; i < 3; i++) g.torus({ c: '#e8ecfa', p: [0, y + 0.24, 0], r: [H, i * PI / 3, 0], g: 0.9 }, 0.29, 0.016, 24, 5); if (sp === 1) for (let i = 0; i < 4; i++) { const a = i * H + PI / 4, x = Math.cos(a) * 0.21, z = Math.sin(a) * 0.21; g.cyl({ c: ['#50566c', '#c8d0e4'], p: [x, y, z], g: 0.6 }, 0.035, 0.022, 0.32, 8).ball({ c: '#ffe95c', e: 0.95, p: [x, y + 0.36, z] }, 0.055, 0.055, 0.055, 10); }
  };
  TD.forge = { FAM, T, piece, dye, wood, gold, war: null }; // what a theme may repaint or replace
  const REACH = { lance: 0.22, geyser: 0.42, cracheur: 0.24, mortier: 0.38, fronde: 0.4, catapulte: 0.5, arbalete: 0.24, bobine: 0.45 };
  /** Where shots leave a tower, above the ground. */
  TD.muzzle = (k, lvl) => TOP[lvl || 1] + REACH[k];
  TD.towerGeo = (k, lvl = 1, spec = null) => { const g = new Geo(), y = TOP[lvl]; base(g, k, lvl, spec); T[k](g, y, AIM(y + 0.2, k === 'mortier' || k === 'geyser' ? 0.05 : 0.09), lvl, spec); return g; };
})(globalThis);
