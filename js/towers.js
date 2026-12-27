// PROTOTYPE - NOT FOR PRODUCTION
// The towers: dark machined metal around a core of light. The light's colour is the family's: it says what a tower beats.
// Six-sided ones fire fast, four-sided ones hit an area. A lit bar on the foot for each level.
(function (root) {
  const TD = root.TD, PI = Math.PI, H = PI / 2, Geo = TD.Geo, T = {};
  const FAM = { feu: ['#2f86ff', '#9cc8ff'], glace: ['#ff3d2a', '#ffb09c'], vent: ['#ffae2a', '#ffe0a0'], foudre: ['#ff48a4', '#ffb4dc'] };
  TD.famC = el => FAM[el];
  const DECK = [0, 0.24, 0.33, 0.42];
  /** Height of a tower's platform at a level. */
  TD.deck = lvl => DECK[lvl || 1];
  /** What every tower is made of: body, edge, dark parts. */
  const metal = () => { const L = TD.LOOKS[TD.look] || TD.LOOKS.pierre; return { body: L.stone || '#39414f', trim: L.trim || '#97a3b8', dark: '#12151b' }; };

  function base(g, k, lvl, spec) {
    const def = TD.TOWERS[k], [c] = FAM[def.contre], M = metal(), sq = def.type === 'zone', y = DECK[lvl], up = spec != null;
    if (sq) {
      g.block({ c: M.dark, g: 0.7 }, 0.6, 0.05, 0.6, 0.02); g.block({ c: M.body, g: 0.85, p: [0, 0.05, 0] }, 0.5, 0.05, 0.5, 0.022);
      for (let i = 0; i < 4; i++) { const a = i * H; g.block({ c, e: 0.9, p: [Math.cos(a) * 0.262, 0.045, -Math.sin(a) * 0.262], r: [0, a, 0] }, 0.012, 0.012, 0.36, 0.002); g.block({ c: M.trim, g: 0.95, p: [Math.cos(a + PI / 4) * 0.37, 0, -Math.sin(a + PI / 4) * 0.37], r: [0, a + PI / 4, 0] }, 0.05, 0.075 + lvl * 0.012, 0.09, 0.012); }
      g.lathe({ c: M.dark, g: 0.6, flat: true, r: [0, PI / 4, 0] }, [[0.3, 0.09], [0.25, 0.13], [0.23, y - 0.05], [0.27, y - 0.02], [0.27, y], [0, y]], 4);
      for (let i = 0; i < 4; i++) { const a = i * H; g.block({ c: M.body, g: 0.85, p: [Math.cos(a) * 0.172, 0.1, -Math.sin(a) * 0.172], r: [0, a, 0] }, 0.03, y - 0.13, 0.2, 0.012); for (let n = 0; n < lvl; n++) g.block({ c, e: 1, p: [Math.cos(a) * 0.19 + Math.sin(a) * (n - (lvl - 1) / 2) * 0.055, 0.125, -Math.sin(a) * 0.19 + Math.cos(a) * (n - (lvl - 1) / 2) * 0.055], r: [0, a, 0] }, 0.008, 0.05, 0.026, 0.001); }
    } else {
      g.prism({ c: M.dark, g: 0.7 }, 0.32, 0.045, 6, 0.018); g.prism({ c: M.body, g: 0.85, p: [0, 0.045, 0] }, 0.265, 0.045, 6, 0.018); g.band({ c, e: 0.9, p: [0, 0.042, 0], r: [0, PI / 6, 0] }, 0.262, 0.283, 0.012, 6);
      g.lathe({ c: M.dark, g: 0.6, flat: true, r: [0, PI / 6, 0] }, [[0.2, 0.08], [0.135, 0.12], [0.115, y - 0.06], [0.17, y - 0.02], [0.17, y], [0, y]], 6);
      for (let i = 0; i < 3; i++) { const a = PI / 2 + i * PI * 2 / 3 + PI; g.block({ c: M.body, g: 0.9, p: [Math.cos(a) * 0.15, 0.085, -Math.sin(a) * 0.15], r: [0, a, 0] }, 0.05, y - 0.13, 0.08, 0.014); for (let n = 0; n < lvl; n++) g.block({ c, e: 1, p: [Math.cos(a) * 0.178, 0.11 + n * 0.032, -Math.sin(a) * 0.178], r: [0, a, 0] }, 0.006, 0.018, 0.05, 0.001); }
    }
    if (up) { const n = sq ? 4 : 6; for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + (sq ? PI / 4 : 0); g.shard({ c, e: 0.85, p: [Math.cos(a) * (sq ? 0.37 : 0.3), 0.075 + (sq ? 0.03 : -0.03), -Math.sin(a) * (sq ? 0.37 : 0.3)], a: ['bob', 0.012, i * 1.1, 2] }, 0.018, 0.1, 4); } }
    return y;
  }

  /** The turning head: every part follows the aim. kick: how far it recoils. tilt: it also lifts. */
  function head(g, y, c, lvl, spec) {
    const M = metal(), on = (o, kick = 0.4, tilt = 0) => Object.assign(o, { a: ['aim', kick * 0.1, 0, tilt], v: [0, y, 0] }), X = { r: [0, 0, -H] };
    return { M, c, on,
      /** A tube along +x from x0, at height h above the deck. */
      tube: (x0, h, z, r0, r1, len, col = M.trim, k = 1, n = 10) => g.cyl(on({ c: col, g: 0.95, p: [x0, y + h, z], ...X }, k), r0, r1, len, n),
      ring: (x, h, z, r, w, k = 1, t = 0.014) => g.band(on({ c, e: 1, p: [x, y + h, z], ...X }, k), r, r + w, t, 14),
      box: (x, h, z, w, hh, d, col = M.body, k = 0.4, b = 0.014) => g.block(on({ c: col, g: 0.85, p: [x, y + h, z] }, k), w, hh, d, b),
      lit: (x, h, z, w, hh, d, k = 0.4) => g.block(on({ c, e: 1, p: [x, y + h, z] }, k), w, hh, d, 0.001),
      orb: (x, h, z, r, k = 0.4) => g.ball(on({ c: FAM_L(c), e: 1, p: [x, y + h, z] }, k), r, r, r, 12) };
  }
  const FAM_L = c => Object.values(FAM).find(f => f[0] === c)[1];

  // A long nozzle over a clear tank
  T.lance = (g, y, c, lvl, spec) => { const Q = head(g, y, c, lvl), twin = lvl > 2, w = twin ? 0.055 : 0;
    Q.box(-0.03, 0.02, 0, 0.2, 0.09, 0.14 + lvl * 0.012); Q.box(-0.14, 0.035, 0, 0.05, 0.07, 0.1, Q.M.dark); Q.lit(-0.03, 0.111, 0, 0.13, 0.006, 0.02);
    for (const z of twin ? [-w, w] : [0]) { Q.tube(0.05, 0.07, z, 0.034, 0.026, 0.2 + lvl * 0.02); Q.tube(0.13, 0.07, z, 0.042, 0.042, 0.03, Q.M.dark); Q.ring(0.25 + lvl * 0.02, 0.07, z, 0.018, 0.018); }
    g.ball(Q.on({ c, e: 0.95, p: [-0.09, y + 0.15, 0] }), 0.045, 0.045, 0.045, 12); g.band(Q.on({ c: Q.M.trim, g: 0.95, p: [-0.09, y + 0.143, 0] }), 0.055, 0.068, 0.014, 16);
    if (lvl > 1) for (const s of [-1, 1]) Q.box(-0.05, 0.03, s * (0.1 + lvl * 0.004), 0.13, 0.05, 0.02, Q.M.trim); if (spec === 0) for (const z of [-0.055, 0.055]) Q.ring(0.18, 0.07, z, 0.03, 0.014); if (spec === 1) for (let i = 0; i < 5; i++) g.shard(Q.on({ c: '#bfeeff', e: 0.5, p: [0.3 - i * 0.045, y + 0.09, (i % 2 ? 1 : -1) * 0.085], r: [i % 2 ? 0.7 : -0.7, 0, 0] }), 0.016, 0.08, 4); };
  // Three short barrels under a pressure dome
  T.geyser = (g, y, c, lvl, spec) => { const Q = head(g, y, c, lvl), n = spec === 0 ? 3 : lvl > 1 ? 2 : 1, R = 0.055 + lvl * 0.005 + (spec === 1 ? 0.025 : 0);
    g.lathe(Q.on({ c: Q.M.body, g: 0.9 }), [[0.19, y], [0.19, y + 0.05], [0.15, y + 0.12], [0.06, y + 0.15], [0, y + 0.15]], 16); g.band(Q.on({ c, e: 1, p: [0, y + 0.05, 0] }), 0.188, 0.197, 0.014, 20);
    for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 0.115; g.cyl(Q.on({ c: Q.M.trim, g: 0.95, p: [0.02, y + 0.08, z], r: [0, 0, -H + 0.62] }, 1), R, R * 0.92, 0.23, 12); g.band(Q.on({ c, e: 1, p: [0.02 + Math.cos(0.62) * 0.23, y + 0.08 + Math.sin(0.62) * 0.23, z], r: [0, 0, -H + 0.62] }, 1), R * 0.55, R * 0.9, 0.006, 14); }
    g.ball(Q.on({ c, e: 0.9, p: [-0.07, y + 0.17, 0] }), 0.05, 0.05, 0.05, 12); };
  // An open furnace with three vents
  T.cracheur = (g, y, c, lvl, spec) => { const Q = head(g, y, c, lvl), f = spec === 0 ? '#5aa8ff' : c;
    Q.box(-0.04, 0.02, 0, 0.2, 0.1, 0.17); g.ball(Q.on({ c: f, e: 1, p: [-0.04, y + 0.12, 0] }), 0.062, 0.05, 0.062, 12); for (const s of [-1, 1]) Q.box(-0.04, 0.06, s * 0.085, 0.16, 0.1, 0.022, Q.M.trim);
    const n = lvl > 1 ? 2 : 1; for (let i = 0; i < n; i++) { const z = n > 1 ? (i ? 0.045 : -0.045) : 0; g.lathe(Q.on({ c: Q.M.dark, g: 0.8, p: [0.05, y + 0.075, z], r: [0, 0, -H] }, 1), [[0.03, 0], [0.03, 0.08], [0.042 + (spec === 1 ? 0.03 : 0), 0.15], [0.03, 0.15]], 10); g.ball(Q.on({ c: f, e: 1, p: [0.185, y + 0.075, z] }, 1), 0.026, 0.026, 0.026, 8); Q.tube(0.07, 0.075, z, 0.037, 0.037, 0.018, Q.M.trim); }
    if (lvl > 2) for (const s of [-1, 1]) g.block(Q.on({ c: Q.M.trim, g: 0.9, p: [-0.13, y + 0.05, s * 0.06], r: [0, 0, 0.35] }), 0.024, 0.17, 0.024, 0.006); };
  // One huge tilted barrel
  T.mortier = (g, y, c, lvl, spec) => { const Q = head(g, y, c, lvl), R = 0.085 + lvl * 0.008 + (spec === 1 ? 0.025 : 0), t = -H + 0.95, L = 0.3 + lvl * 0.015, at = d => [-0.05 + Math.cos(0.95) * d, y + 0.05 + Math.sin(0.95) * d, 0];
    for (const s of [-1, 1]) Q.box(-0.02, 0, s * (R + 0.035), 0.16, 0.13, 0.035); g.cyl(Q.on({ c: Q.M.body, g: 0.9, p: at(0), r: [0, 0, t] }, 1.2), R * 1.08, R * 0.92, L, 14); for (const d of [0.09, 0.19]) g.band(Q.on({ c: Q.M.trim, g: 0.95, p: at(d), r: [0, 0, t] }, 1.2), R * 0.9, R * 1.12, 0.026, 16);
    g.band(Q.on({ c, e: 0.8, p: at(0.135), r: [0, 0, t] }, 1.2), R * 0.9, R * 1.09, 0.03, 16); g.band(Q.on({ c: Q.M.dark, g: 0.9, p: at(L), r: [0, 0, t] }, 1.2), R * 0.62, R * 0.98, 0.02, 16); g.ball(Q.on({ c, e: 1, p: at(L - 0.01) }, 1.2), R * 0.55, R * 0.55, R * 0.55, 10);
    if (spec === 0) for (let i = 0; i < 4; i++) { const a = PI / 4 + i * H; g.ball({ c, e: 1, p: [Math.cos(a) * 0.2, y + 0.012, -Math.sin(a) * 0.2] }, 0.03, 0.018, 0.03, 8); } };
  // Two rails with light running between
  T.fronde = (g, y, c, lvl, spec) => { const Q = head(g, y, c, lvl), n = spec === 0 ? 3 : 1, L = 0.27 + lvl * 0.03;
    Q.box(-0.07, 0.015, 0, 0.17, 0.1, 0.13 + n * 0.02); Q.box(-0.17, 0.03, 0, 0.05, 0.08, 0.09, Q.M.dark); for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 0.085; for (const s of [-1, 1]) Q.box(-0.02 + L / 2, 0.05, z + s * 0.024, L, 0.05, 0.013, Q.M.trim, 1, 0.004); Q.lit(-0.02 + L / 2, 0.066, z, L * 0.94, 0.012, 0.012, 1); }
    if (lvl > 1) for (const x of lvl > 2 ? [0.05, 0.16] : [0.1]) Q.box(x, 0.038, 0, 0.022, 0.075, 0.075 + (n - 1) * 0.085, Q.M.dark, 1, 0.006); Q.lit(-0.07, 0.116, 0, 0.1, 0.005, 0.05); if (spec === 1) { g.ball(Q.on({ c, e: 1, p: [-0.09, y + 0.16, 0] }), 0.048, 0.048, 0.048, 10); g.band(Q.on({ c: Q.M.trim, g: 0.95, p: [-0.09, y + 0.155, 0] }), 0.06, 0.075, 0.012, 16); } };
  // A heavy hammer on a tilting arm: it swings to throw
  T.catapulte = (g, y, c, lvl, spec) => { const M = metal(), on = (o, k = 0) => Object.assign(o, { a: ['aim', k, 0, 1], v: [0, y + 0.06, 0] }), still = o => Object.assign(o, { a: ['aim', 0, 0, 0], v: [0, y, 0] });
    for (const s of [-1, 1]) { g.plate(still({ c: M.body, g: 0.85, p: [0, y, s * 0.1] }), [[0.12, 0.02], [0.12, -0.02], [-0.12, -0.02], [-0.12, 0.02]], 0.1, 0.016); g.cyl(still({ c, e: 1, p: [0, y + 0.06, s * 0.118 - 0.006], r: [H, 0, 0] }), 0.026, 0.026, 0.012, 12); }
    g.block(on({ c: M.trim, g: 0.95, p: [-0.09, y + 0.045, 0] }), 0.36 + lvl * 0.02, 0.032, 0.05, 0.008); g.block(on({ c: M.dark, g: 0.8, p: [0.12, y + 0.02, 0] }), 0.1, 0.08, 0.13, 0.016); g.block(on({ c, e: 0.8, p: [0.12, y + 0.05, 0] }), 0.104, 0.012, 0.134, 0.002);
    const n = spec === 1 ? 3 : 1; for (let i = 0; i < n; i++) g.rock(on({ c: '#4a4f5c', g: 0.5, p: [-0.25 - lvl * 0.01 + (i ? 0.07 : 0), y + 0.115, (i - (n > 1 ? 1 : 0)) * 0.08] }), 0.062 + lvl * 0.004, 0.055, 0.062, 3 + i); g.band(on({ c, e: 1, p: [-0.25 - lvl * 0.01, y + 0.075, 0] }), 0.06, 0.075, 0.012, 14); if (spec === 0) for (let i = 0; i < 4; i++) { const a = PI / 4 + i * H; g.shard({ c, e: 0.9, p: [Math.cos(a) * 0.2, y, -Math.sin(a) * 0.2] }, 0.02, 0.09, 4); } };
  // A forked emitter holding a needle of light
  T.arbalete = (g, y, c, lvl, spec) => { const Q = head(g, y, c, lvl), L = 0.24 + lvl * 0.02 + (spec === 1 ? 0.12 : 0), w = 0.12 + lvl * 0.012;
    Q.box(-0.09, 0.03, 0, 0.13, 0.085, 0.1); for (const s of [-1, 1]) { g.block(Q.on({ c: Q.M.trim, g: 0.95, p: [0.02, y + 0.055, s * w * 0.62], r: [0, s * -0.5, 0] }, 0.6), 0.2, 0.03, 0.03, 0.008); g.block(Q.on({ c: Q.M.trim, g: 0.95, p: [0.14, y + 0.055, s * w * 0.74], r: [0, s * 0.42, 0] }, 0.6), 0.12, 0.026, 0.024, 0.006); g.ball(Q.on({ c, e: 1, p: [0.075, y + 0.075, s * w * 0.92] }, 0.6), 0.02, 0.02, 0.02, 8); if (spec === 0) g.ball(Q.on({ c, e: 1, p: [-0.03, y + 0.11, s * 0.085] }), 0.028, 0.028, 0.028, 8); }
    g.shard(Q.on({ c: FAM_L(c), e: 1, p: [-0.03, y + 0.074, 0], r: [0, 0, -H] }, 1.2), 0.017, L + 0.05, 4, 0.75); Q.lit(-0.09, 0.116, 0, 0.08, 0.006, 0.03); if (spec === 1) Q.tube(-0.02, 0.074, 0, 0.026, 0.026, 0.05, Q.M.dark); };
  // Stacked rings round a rod, a charged ball on top
  T.bobine = (g, y, c, lvl, spec) => { const M = metal(), n = 2 + lvl, h = 0.13 + lvl * 0.04; g.cyl({ c: M.dark, g: 0.8, p: [0, y, 0] }, 0.05, 0.035, h, 10); for (let i = 0; i < n; i++) { const f = i / (n - 1); g.torus({ c: M.trim, g: 0.95, p: [0, y + 0.03 + f * (h - 0.05), 0] }, 0.135 - f * 0.06, 0.013, 20, 6); if (i < n - 1) g.band({ c, e: 0.85, p: [0, y + 0.03 + (f + 0.5 / (n - 1)) * (h - 0.05) - 0.003, 0] }, 0.06, 0.108 - f * 0.05, 0.006, 18); }
    g.ball({ c: FAM_L(c), e: 1, p: [0, y + h + 0.055, 0] }, 0.055 + lvl * 0.005, 0.055 + lvl * 0.005, 0.055 + lvl * 0.005, 14); g.band({ c: M.trim, g: 0.95, p: [0, y + h + 0.049, 0], a: ['spin', 0.35, 0, 1.4] }, 0.09, 0.104, 0.012, 20);
    if (spec === 0) for (let i = 0; i < 4; i++) { const a = PI / 4 + i * H; g.block({ c: M.trim, g: 0.95, p: [Math.cos(a) * 0.2, y, -Math.sin(a) * 0.2], r: [0, a, 0] }, 0.02, h + 0.05, 0.03, 0.006); g.block({ c, e: 1, p: [Math.cos(a) * 0.187, y + 0.03, -Math.sin(a) * 0.187], r: [0, a, 0] }, 0.005, h, 0.01, 0.001); } if (spec === 1) for (let i = 0; i < 4; i++) { const a = i * H; g.ball({ c, e: 1, p: [Math.cos(a) * 0.17, y + h + 0.055, -Math.sin(a) * 0.17], v: [0, y + h, 0], a: ['spin', 0, 0, 2.2] }, 0.024, 0.024, 0.024, 8); } };

  const MUZ = { lance: 0.07, geyser: 0.24, cracheur: 0.08, mortier: 0.33, fronde: 0.075, catapulte: 0.36, arbalete: 0.075, bobine: 0.3 };
  /** Height a tower's shots leave from. */
  TD.muzzle = (k, lvl) => TD.TOWERS[k] ? DECK[lvl || 1] + MUZ[k] + (k === 'bobine' ? (lvl || 1) * 0.02 : 0) : 0.62;
  TD.towerGeo = (k, lvl = 1, spec = null) => { if (TD.HEROES[k]) return TD.heroGeo(k); const g = new Geo(), c = FAM[TD.TOWERS[k].contre][0], y = base(g, k, lvl, spec); T[k](g, y, c, lvl, spec); return g; };
})(globalThis);
