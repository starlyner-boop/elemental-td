// PROTOTYPE - NOT FOR PRODUCTION
// The Prairie as a toy island: a sunken road, banks, terraces, a sea on two sides, a village behind.
// Houses, mountains, trees and props by Kay Lousberg (KayKit Medieval Hexagon Pack, CC0) and Kenney (CC0), repainted.
(function (root) {
  const TD = root.TD, rgb = TD.rgb, PI = Math.PI, U = 0.01, Geo = TD.Geo, { rnd, noise, ease, clamp, mix } = TD.kit;
  const LOW = -0.13, SEA = -0.2; // the road and the water; the land stands at 0
  const mixc = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f), lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  /** The kit's colours, moved to ours: fresh greens, warm earth, pale stone, red roofs. */
  const paint = (a = '#2f9a58', b = '#86e070') => { const A = rgb(a), B = rgb(b), top = rgb('#94dc74'), under = rgb('#6cc060'), soil = rgb('#c08a50'); return c => { const [r, g, bl] = c, hi = Math.max(r, g, bl), lo = Math.min(r, g, bl), v = lum(c); if (hi - lo < 0.09) return mixc(rgb('#6c7488'), rgb('#f2eee6'), clamp(v * 1.35 - 0.12)); if (g >= r && g > bl) return bl > 0.2 || r < g * 0.75 ? mixc(A, B, clamp(v * 2.4 - 0.75)) : mixc(under, top, clamp(v * 1.6 - 0.4)); if (r > 0.6 && g > 0.55 && bl < 0.4) return mixc(under, top, clamp(v * 1.6 - 0.4)); if (r > g && g > bl && r < 0.8) return mixc(rgb('#7a4a28'), soil, clamp(v * 2.2)); return c.map(q => Math.min(1, q * 1.12 + 0.02)); }; };
  const P1 = paint(), P2 = paint('#1f8a5c', '#5ccc6c'), P3 = paint('#55a83c', '#c0ec68'), wind = { a: ['wind', 0.02], v: [0, 0.1, 0] };
  const one = (name, p = P1, o = {}) => g => g.mesh(name, Object.assign({ paint: p }, o)), pine = { p: [0, 0.1, 0] };
  const turning = (name, whole, part, axis) => g => { g.mesh(name, { not: part, paint: P1 }); const m = TD.unpack(name); for (const q of part) { const [a, n] = m.parts[q], lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = a; i < a + n; i++) m.p[m.i[i]].forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); g.mesh(name, { part: q, paint: P1, a: ['roll', 0, 0, 0.6], v: lo.map((v, k) => (v + hi[k]) / 2) }); } };
  const PIECES = {
    pine: g => g.mesh('h-tree_single_A', Object.assign({ paint: P2 }, pine, wind)), leaf: g => g.mesh('h-tree_single_B', Object.assign({ paint: P1 }, pine, wind)), lime: g => g.mesh('h-tree_single_B', Object.assign({ paint: P3 }, pine, wind)),
    grove: one('h-trees_B_medium', P1, wind), wood: one('h-trees_A_medium', P2, wind), rockA: one('h-rock_single_C'), rockB: one('h-rock_single_E'), stones: one('k-detail-rocks', paint('#58b858', '#a4e47c')), mountA: one('h-mountain_A_grass_trees'), mountB: one('h-mountain_B_grass_trees', P2), mountC: one('h-mountain_C_grass'), hillA: one('h-hills_A_trees'), hillB: one('h-hills_C_trees', P2),
    mill: turning('h-building_windmill_red', 0, ['building_windmill_top_fan_red'], 'z'), homeA: one('h-building_home_A_red'), homeB: one('h-building_home_B_red'), church: one('h-building_church_red'), well: one('h-building_well_red'), market: one('h-building_market_red'), castle: one('h-building_castle_red'),
    barrel: one('h-barrel'), crate: one('h-crate_A_big'), fence: one('h-fence_wood_straight'), lily: one('h-waterlily_B'), reed: one('h-waterplant_C'), field: one('h-building_grain', c => c.map((q, i) => q * [1.05, 0.95, 0.75][i])),
    tuft: g => { for (const [x, z, a, h] of [[0, 0, 0, 0.13], [0.04, 0.02, -0.5, 0.1], [-0.04, 0.015, 0.5, 0.1], [0.01, -0.03, 0.15, 0.09]]) g.slab({ c: ['#56aa50', '#a8e07c'], p: [x, 0, z], r: [0, a, a], a: ['wind', 0.16], v: [x, 0, z] }, [[-0.024, 0], [0.024, 0], [0.005, h]], 0.014); for (let i = 0; i < g.f.length; i += 17) { g.f[i + 3] = g.f[i + 5] = 0.1; g.f[i + 4] = 0.98; } },
    bloom0: g => flower(g, '#ff7a86'), bloom1: g => flower(g, '#ffffff'), bloom2: g => flower(g, '#ffd23c'), bloom3: g => flower(g, '#8cb4ff'),
    gate: g => { const s = c => mixc(rgb('#4a3f78'), rgb('#c9bfe8'), clamp(lum(c) * 1.25 - 0.1)); for (const z of [0.5, -0.5]) { g.mesh('k-tower-square-build-b', { p: [0, 0, z], s: [0.4, 0.95, 0.4], paint: s }); g.gem({ c: ['#a84cf0', '#f4d8ff'], e: 0.7, p: [0, 1.02, z], a: ['bob', 0.03, z * 3, 2], v: [0, 1, z] }, 0.09, 0.3, 6, 0.4, 0.6); g.mesh('k-detail-crystal-large', { p: [-0.12, 0, z * 1.6], s: 0.5, paint: c => c[0] > c[1] ? [0.72, 0.36, 0.96] : s(c) }); } g.box({ c: ['#6a5ca0', '#b4a8dc'], p: [0, 0.9, 0], flat: true }, 0.3, 0.16, 1.0); g.slab({ c: ['#5a1fb0', '#d890ff'], e: 0.85, p: [0, 0.42, 0], r: [0, PI / 2, 0] }, [[-0.34, -0.42], [0.34, -0.42], [0.34, 0.42], [-0.34, 0.42]], 0.03); },
    altar: g => { const s = c => mixc(rgb('#8a90a8'), rgb('#fffaf0'), clamp(lum(c) * 1.3 - 0.15)); g.lathe({ c: ['#c8b088', '#fff4dc'] }, [[0.6, 0], [0.62, 0.1], [0.55, 0.13], [0.5, 0.13]], 24).mesh('k-spawn-round', { p: [0, 0.11, 0], s: [1.42, 1.3, 1.42], paint: s }); g.torus({ c: '#ffc83c', p: [0, 0.14, 0], g: 0.9 }, 0.56, 0.028, 28, 6); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; g.gem({ c: ['#ff7ac0', '#fff0fa'], e: 0.5, p: [Math.cos(a) * 0.52, 0.12, Math.sin(a) * 0.52] }, 0.06, 0.26, 6); } },
    lamp: g => g.cyl({ c: ['#7a4a22', '#c88c4c'] }, 0.05, 0.035, 0.36, 9).box({ c: '#fff2c8', p: [0, 0.43, 0] }, 0.12, 0.13, 0.12).cyl({ c: ['#d84830', '#ff8060'], p: [0, 0.49, 0], flat: true }, 0.12, 0, 0.11, 4),
    cloud: g => { for (const [x, y, z, r] of [[0, 0, 0, 0.5], [0.5, -0.04, 0.1, 0.38], [-0.52, -0.05, 0.05, 0.36], [0.2, 0.14, -0.15, 0.4], [-0.2, 0.1, -0.12, 0.36]]) g.ball({ c: ['#dcecff', '#ffffff'], e: 0.25, p: [x, y, z] }, r, r * 0.62, r * 0.8, 12); },
  };
  function flower(g, c) { for (const [x, z, s] of [[0, 0, 1], [0.1, 0.05, 0.8], [-0.07, 0.08, 0.85]]) { g.cyl({ c: '#4ca04c', p: [x, 0, z], a: ['wind', 0.1] }, 0.01, 0.008, 0.1 * s, 4); for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; g.ball({ c, p: [x + Math.cos(a) * 0.032 * s, 0.1 * s, z + Math.sin(a) * 0.032 * s], v: [x, 0, z], a: ['wind', 0.1] }, 0.024 * s, 0.012, 0.024 * s, 6); } g.ball({ c: '#ffd23c', p: [x, 0.108 * s, z], v: [x, 0, z], a: ['wind', 0.1] }, 0.018 * s, 0.014, 0.018 * s, 6); } }
  TD.islandGeo = k => { const g = new Geo(); PIECES[k](g); return g; };

  /** Builds the world once: same shape as the other maps' worlds, plus its own ground heights. */
  TD.buildIsland = function (E, sim) {
    const [w, h] = sim.map.size.map(v => v * U), rocks = sim.map.rocks, ponds = rocks.filter(o => o[3] === 'eau'), T = TD.THEMES.pre, W = { th: 'pre', island: true, size: [w, h], low: LOW, statics: [], lamps: [], glints: [], gates: [], ends: [] };
    const road = (x, z) => Math.min(...sim.roads.map(r => r.dist(x / U, z / U))) * U;
    const coast = (x, z) => { const a = w + 0.42 - x + Math.sin(z * 1.7) * 0.16 + Math.sin(z * 4.1) * 0.06, b = h + 0.36 - z + Math.sin(x * 1.3 + 1) * 0.13 + Math.sin(x * 3.7) * 0.05, k = 0.9, m = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - m * m * k * 0.25; };
    const pool = (x, z) => { let m = 9; for (const o of ponds) { const a = Math.atan2(z - o[1] * U, x - o[0] * U); m = Math.min(m, Math.hypot(x - o[0] * U, z - o[1] * U) - o[2] * U * (0.95 + 0.07 * Math.sin(a * 3 + o[0]) + 0.04 * Math.sin(a * 5))); } return m; };
    const wet = (x, z) => Math.min(coast(x, z), pool(x, z)); // below zero, water
    const back = (x, z) => { const q = noise(x * 0.9 + 3, z * 0.9) * 0.7 - 0.2, n = -0.32 - z + q, l = -0.42 - x + q * 0.6; return Math.max(n, l, 0); };
    const step = (v, a, d = 0.16) => ease(clamp((v - a) / d));
    const height = (x, z, rd = road(x, z)) => {
      const s = wet(x, z), b = back(x, z); let y = mix(SEA, 0, ease(clamp(s / 0.34)));
      y += step(b, 0.02) * 0.34 + step(b, 0.95) * 0.42 + step(b, 2.1) * 0.5 + Math.min(b, 4) * 0.05;
      return b > 0.3 && x < -0.3 && rd > 0.6 ? y : mix(y, LOW, x > -0.75 ? 1 - ease(clamp((rd - 0.29) / 0.075)) : 0);
    };
    W.ground = (x, z) => height(x, z);
    const axis = (a, b, lo, hi, s) => { const v = []; for (let q = lo; q < a - 0.01; q += 0.3) v.push(q); for (let q = a; q < b; q += s) v.push(q); for (let q = b; q <= hi; q += 0.4) v.push(q); return v; };
    const f = TD.lod < 1 ? 0.09 : 0.062, X = axis(-1.2, w + 1, -8.1, w + 8, f), Z = axis(-1.5, h + 0.9, -9, h + 8, f), nx = X.length, nz = Z.length, pos = new Float32Array(nx * nz * 6), hs = new Float32Array(nx * nz), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) hs[j * nx + i] = height(X[i], Z[j]);
    let n = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, a = i ? k - 1 : k, b = i < nx - 1 ? k + 1 : k, c = j ? k - nx : k, d = j < nz - 1 ? k + nx : k, sx = (hs[b] - hs[a]) / (X[Math.min(nx - 1, i + 1)] - X[Math.max(0, i - 1)]), sz = (hs[d] - hs[c]) / (Z[Math.min(nz - 1, j + 1)] - Z[Math.max(0, j - 1)]), l = Math.hypot(sx, 1, sz); pos.set([X[i], hs[k], Z[j], -sx / l, 1 / l, -sz / l], k * 6); if (i < nx - 1 && j < nz - 1) { idx.set([k, k + nx, k + 1, k + 1, k + nx, k + nx + 1], n); n += 6; } }
    W.land = E.ground(pos, idx);

    // What stands on it
    const feet = [], put = {}, add = (key, x, z, yaw = 0, s = 1, foot = 0, y = height(x, z), sy = 1) => { (put[key] = put[key] || []).push(x, y - 0.01, z, yaw, s, s * sy, s, 0, 1, 1, 1, 0, 0, 0, 0, 0); if (foot) feet.push([x, z, foot]); };
    for (const [x, z, r, kind] of rocks) { const cx = x * U, cz = z * U, R = r * U;
      if (kind === 'arbres') { const m = Math.round(2 + R * 6); for (let i = 0; i < m; i++) { const a = i * 2.4 + x, q = i ? R * (0.5 + 0.3 * rnd(i, x)) : 0; add(i % 3 === 2 ? 'lime' : i % 2 ? 'pine' : 'leaf', cx + Math.cos(a) * q, cz + Math.sin(a) * q * 0.8, rnd(i, r) * 6, i ? 0.42 + rnd(i, z) * 0.12 : 0.62, 0.16); } }
      if (kind === 'rocher') { add('rockA', cx, cz, x, R / 0.17, R * 0.8); add('rockB', cx - R * 0.6, cz + R * 0.6, 2, R / 0.36, R * 0.35); add('leaf', cx + R * 0.7, cz - R * 0.5, 1, 0.4, 0.12); }
      if (kind === 'eau') { for (let i = 0; i < 5; i++) { const a = i * 1.35 + 0.4; add('lily', cx + Math.cos(a) * R * 0.55, cz + Math.sin(a) * R * 0.55, i, 0.8 + i * 0.07, 0, SEA + 0.022); } for (let i = 0; i < 5; i++) { const a = i * 1.2 + 3.4; add('reed', cx + Math.cos(a) * R * 1.02, cz + Math.sin(a) * R * 1.02, i, 0.85, 0, SEA + 0.05); } }
    }
    for (const [x, z, k] of sim.map.pads || []) add('pad' + k, x * U, z * U, 0, 0.84, 0.26, 0.012);
    for (const r of sim.roads) { const a = r.at(58), b = r.at(70), p = r.pts[r.pts.length - 1]; W.gates.push({ x: a.x * U, z: a.y * U, yaw: -Math.atan2(b.y - a.y, b.x - a.x) }); add('gate', a.x * U, a.y * U, W.gates[0].yaw, 1, 0.3, LOW); W.ends.push([p[0] * U, p[1] * U]); add('altar', p[0] * U, p[1] * U, 0, 1, 0.55, LOW + 0.01);
      for (let d = 210, i = 0; d < r.len - 120; d += 250, i++) { const q = r.at(d), e = r.at(d + 4), l = Math.hypot(e.x - q.x, e.y - q.y) || 1, s = i % 2 ? 1 : -1, x = (q.x - (e.y - q.y) / l * 41 * s) * U, z = (q.y + (e.x - q.x) / l * 41 * s) * U; if (road(x, z) > 0.37 && wet(x, z) > 0.3) W.lamps.push([x, z]); } }
    const village = [['mill', 1.55, -0.95, 0.35, 1.15, 0.5], ['homeA', 2.85, -0.92, -0.25, 0.95, 0.5], ['homeB', 3.85, -1.05, 0.2, 0.95, 0.5], ['well', 4.72, -0.72, 0.4, 0.75, 0.25], ['church', 5.75, -1.1, -0.15, 1, 0.55], ['homeA', 6.8, -0.95, 0.35, 0.9, 0.5], ['castle', 4.55, -2.75, 0, 0.92, 1]];
    for (const [k, x, z, yaw, s, foot] of village) add(k, x, z, yaw, s, foot);
    for (const [k, x, z, yaw, s] of [['mountB', 8.5, -1.75, 0.4, 1.05], ['mountA', 9.9, -2.6, 2, 1.4], ['mountC', 7.2, -3.4, 1, 1.6], ['mountA', -1.9, -1.9, 0.6, 1.25], ['mountB', 0.1, -3.2, 1.7, 1.5], ['mountC', 2.2, -3.8, 2.6, 1.6], ['mountC', -3.2, 1.6, 0, 1.4], ['mountB', -2.9, 4.4, 1, 1.2], ['mountA', -4.4, -0.6, 1, 1.7], ['mountA', 4.4, -5.4, 2, 2.2], ['mountB', 8.8, -5, 0, 2.1], ['mountC', -1.2, -5.2, 0, 2.1]]) add(k, x, z, yaw, s, s * 0.8);
    const near = (x, z, m) => W.gates.some(g => Math.hypot(g.x - x, g.z - z) < m) || village.some(v => Math.hypot(v[1] - x, v[2] - z) < v[5] + 0.18);
    for (let i = 0, m = 0; i < 700 && m < 74; i++) { const x = rnd(i, 21) * (w + 6) - 5, z = rnd(i, 22) * (h + 6) - 5, b = back(x, z); if (b < 0.3 || wet(x, z) < 0.5 || road(x, z) < 0.75 || near(x, z, 0.8)) continue; m++; const t = rnd(i, 23); add(t < 0.4 ? 'leaf' : t < 0.75 ? 'pine' : t < 0.92 ? 'lime' : 'rockB', x, z, t * 40, t < 0.92 ? 0.62 + rnd(i, 24) * 0.3 : 1.6, 0.2); }
    const inPlay = (x, z, m) => road(x, z) > m && wet(x, z) > 0.32 && !rocks.some(o => Math.hypot(o[0] * U - x, o[1] * U - z) < o[2] * U * 0.9) && !W.ends.some(q => Math.hypot(q[0] - x, q[1] - z) < 0.66) && !(sim.map.pads || []).some(q => Math.hypot(q[0] * U - x, q[1] * U - z) < 0.46) && !near(x, z, 0.5);
    for (let i = 0; i < 620; i++) { const x = rnd(i, 1) * (w + 1.6) - 0.9, z = rnd(i, 2) * (h + 1.4) - 0.9; if (noise(x * 1.7, z * 1.7 + 9) > 0.5 && inPlay(x, z, 0.4)) add('tuft', x, z, rnd(i, 3) * 6, 0.8 + rnd(i, 4) * 0.7); }
    for (let i = 0; i < 260; i++) { const x = rnd(i, 5) * (w + 1) - 0.6, z = rnd(i, 6) * (h + 1) - 0.6, q = noise(x * 0.8 + 30, z * 0.8); if (q > 0.55 && inPlay(x, z, 0.42)) add('bloom' + Math.floor(noise(x * 0.5 + 5, z * 0.5) * 4) % 4, x, z, rnd(i, 7) * 6, 0.9 + rnd(i, 8) * 0.5); }
    for (const [k, x, z, yaw, s] of [['barrel', 0.42, h + 0.02, 0, 0.95], ['crate', 0.7, h + 0.05, 0.4, 0.95], ['crate', 0.62, h - 0.2, 0.9, 0.8], ['barrel', w - 0.2, 0.55, 0, 0.9], ['stones', w + 0.02, 1.9, 1, 0.6], ['stones', 3.4, h + 0.12, 2, 0.55]]) if (inPlay(x, z, 0.4)) add(k, x, z, yaw, s, 0.13);
    for (const [x, z, s, r] of [[w + 0.85, 1.2, 1.7, 1], [w + 1.3, 3.1, 2.2, 2], [w + 0.7, 4.9, 1.4, 3], [6.4, h + 0.75, 1.6, 4], [2.1, h + 0.8, 1.8, 5], [w + 1.1, h + 0.9, 2.4, 6]]) { add('rockA', x, z, r, s, 0, SEA - 0.04); add('rockB', x + 0.24, z + 0.16, r * 2, s * 0.6, 0, SEA - 0.03); }
    for (const k in put) { const pad = k.startsWith('pad'), m = E.model(pad ? TD.propGeo('pad', TD.PADS[k.slice(3)].c) : TD.islandGeo(k), new Float32Array(put[k])); m.small = k === 'tuft' || k.startsWith('bloom') || k === 'lily'; W.statics.push(m); }
    W.lampGeo = () => TD.islandGeo('lamp'); W.cloud = E.model(TD.islandGeo('cloud'));

    // What the ground shader reads: distance to the road, to the water, to the things standing there
    const R = [-7, -8, w + 14, h + 15], mw = 480, mh = Math.round(480 * R[3] / R[2]), px = new Uint8Array(mw * mh * 4).fill(255), byte = v => clamp(Math.round(v * 255), 0, 255);
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) { const x = R[0] + (i + 0.5) / mw * R[2], z = R[1] + (j + 0.5) / mh * R[3], k = (j * mw + i) * 4, b = back(x, z), e = 0.04, up = q => step(q, 0.02) * 0.34 + step(q, 0.95) * 0.42 + step(q, 2.1) * 0.5; px[k + 1] = byte((wet(x, z) + 0.5) / 2); px[k + 3] = b > 0 ? byte((up(b + e) - up(Math.max(0, b - e))) / (2 * e) * 0.5) : 0; }
    const splat = (c, x0, z0, x1, z1, fn) => { const i0 = Math.max(0, Math.floor((x0 - R[0]) / R[2] * mw)), i1 = Math.min(mw - 1, Math.ceil((x1 - R[0]) / R[2] * mw)), j0 = Math.max(0, Math.floor((z0 - R[1]) / R[3] * mh)), j1 = Math.min(mh - 1, Math.ceil((z1 - R[1]) / R[3] * mh)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = (j * mw + i) * 4 + c, v = byte(fn(R[0] + (i + 0.5) / mw * R[2], R[1] + (j + 0.5) / mh * R[3])); if (v < px[k]) px[k] = v; } };
    for (const r of sim.roads) for (let i = 1; i < r.pts.length; i++) { const [ax, ay] = r.pts[i - 1].map(v => v * U), [bx, by] = r.pts[i].map(v => v * U), vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, m = 0.8; splat(0, Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m, (x, z) => { const q = clamp(((x - ax) * vx + (z - ay) * vy) / l); return Math.hypot(x - ax - vx * q, z - ay - vy * q) / 2; }); }
    for (const [fx, fz, fr] of feet) { const m = fr + 0.4; splat(2, fx - m, fz - m, fx + m, fz + m, (x, z) => (Math.hypot(fx - x, fz - z) - fr + 0.3) / 2); }
    W.land.mask = E.rgba(mw, mh, E.gl.LINEAR, px); const flat = a => new Float32Array(a.flatMap(rgb));
    W.land.u = { uRect: R, uG: flat(['#8ed072', '#7cc464', '#5cae56', '#a8e088']), uR: flat(['#f2dba4', '#e6c98c', '#b98d58', '#fbecc4']), uE: rgb('#a8743f'), uW: flat(['#2f7fd8', '#58c0f4', '#e4fbff', '#f2dba4']), uLava: 0, uSnow: 0, uRel: 1 };
    for (const o of ponds) for (let i = 0; i < 9; i++) { const a = rnd(i, o[0]) * 6.28, q = Math.sqrt(rnd(o[1], i)) * o[2] * U * 0.8; W.glints.push([o[0] * U + Math.cos(a) * q, o[1] * U + Math.sin(a) * q, i]); } for (let i = 0; i < 46; i++) { const x = rnd(i, 31) * (w + 5), z = rnd(i, 32) * (h + 4) + 0.5; if (wet(x, z) < -0.2) W.glints.push([x, z, i]); }
    W.mark = [1.55, -0.95]; return W;
  };
})(globalThis);
