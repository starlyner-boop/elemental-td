// PROTOTYPE - NOT FOR PRODUCTION
// What stands on a board besides towers and enemies: the crystal and its seat, the gate, the bases, the monoliths, and
// the things of each world that answer to a tap.
(function (root) {
  const TD = root.TD, PI = Math.PI, H = PI / 2, S = {};
  const rot = (a, r) => [Math.cos(a) * r, -Math.sin(a) * r], spin = (o, w, tilt = 0, ph = 0, v = [0, 0, 0]) => Object.assign(o, { a: ['spin', tilt, ph, w], v });
  TD.HEART = { c: '#dff2ff', d: '#7fc4ff' }; // the crystal's own light, the same in every world
  // The crystal floats between two claws; its rings turn
  S.shard = g => { g.shard({ c: ['#5aa6e8', '#eaf7ff'], e: 0.42, p: [0, -0.02, 0] }, 0.19, 0.78, 6, 0.44); g.shard({ c: '#ffffff', e: 1, p: [0, 0.14, 0] }, 0.07, 0.44, 5, 0.45); g.band(spin({ c: '#a9b8d0', g: 1, p: [0, 0.33, 0] }, -1.4, 0.22, 0, [0, 0.34, 0]), 0.29, 0.315, 0.026, 40, 0, 5.4); g.band(spin({ c: '#bfe2ff', e: 1, p: [0, 0.339, 0] }, 1.9, -0.3, 1, [0, 0.34, 0]), 0.355, 0.364, 0.01, 44, 0, 4.6); };
  S.altar = g => { g.prism({ c: '#1b2028', g: 0.8 }, 0.5, 0.06, 8, 0.02); g.prism({ c: '#3b4453', g: 0.9, p: [0, 0.06, 0] }, 0.4, 0.05, 8, 0.02); g.band({ c: '#a8d6ff', e: 1, p: [0, 0.108, 0] }, 0.24, 0.262, 0.008, 36); g.band({ c: '#a8d6ff', e: 0.8, p: [0, 0.052, 0] }, 0.432, 0.452, 0.012, 8, PI / 8); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * H, [x, z] = rot(a, 0.4); g.block({ c: '#8b98ae', g: 0.95, p: [x, 0.03, z], r: [0, a, 0] }, 0.09, 0.16, 0.08, 0.02); g.block({ c: '#8b98ae', g: 0.95, p: [x * 0.94, 0.16, z * 0.94], r: [0, a, 0.42] }, 0.045, 0.24, 0.05, 0.012); g.block({ c: '#a8d6ff', e: 1, p: [x * 0.82, 0.18, z * 0.82], r: [0, a, 0.42] }, 0.008, 0.16, 0.014, 0.001); } };
  // The gate: a broken ring standing across the road, a black mirror in it
  S.gate = (g, c = '#8fb8ff') => { g.band({ c: '#39414f', g: 0.95, p: [-0.05, 0.36, 0], r: [0, 0, -H] }, 0.4, 0.5, 0.1, 8, PI / 8); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8; g.block({ c: '#97a3b8', g: 0.95, p: [-0.012, 0.36 + Math.sin(a) * 0.485, Math.cos(a) * 0.485], r: [-a + H, 0, 0] }, 0.14, 0.07, 0.09, 0.016); } g.band({ c, e: 1, p: [-0.02, 0.36, 0], r: [0, 0, -H] }, 0.375, 0.402, 0.03, 32); for (const s of [-1, 1]) g.block({ c: '#1b2028', g: 0.8, p: [0, -0.06, s * 0.5] }, 0.26, 0.24, 0.16, 0.03); };
  // A base that strengthens the tower standing on it: the light tells which kind
  S.pad = (g, c = '#ff6a3a', kind = 'force') => { const n = { force: 4, vite: 3, portee: 32 }[kind] || 6; g.prism({ c: '#1b2028', g: 0.8 }, 0.42, 0.03, 8, 0.012); g.band({ c: '#97a3b8', g: 0.95, p: [0, 0.028, 0] }, 0.35, 0.37, 0.008, 40); g.band({ c, e: 1, p: [0, 0.026, 0] }, 0.29, 0.318, 0.012, n, n === 4 ? 0 : n === 3 ? H : 0); };
  // Dark monoliths, and pillars cut at different heights
  S.bloc = (g, c) => { g.plate({ c: ['#0e1116', '#333b48'], g: 0.9 }, [[0.5, 0.18], [0.2, -0.46], [-0.4, -0.38], [-0.5, 0.2], [0.05, 0.5]], 0.9, 0.16); g.plate({ c: '#262c36', g: 0.9, p: [0.42, 0, 0.36], r: [0, 1, 0] }, [[0.24, 0.1], [0.1, -0.22], [-0.22, -0.16], [-0.18, 0.18]], 0.36, 0.07); g.plate({ c: '#262c36', g: 0.9, p: [-0.5, 0, 0.42], r: [0, 2, 0] }, [[0.18, 0.1], [0.1, -0.18], [-0.18, -0.12], [-0.14, 0.14]], 0.2, 0.05); g.block({ c, e: 0.9, p: [0.03, 0.2, 0.503], r: [0, -0.52, 0] }, 0.02, 0.42, 0.01, 0.001); };
  S.pilier = (g, c) => { g.prism({ c: ['#0e1116', '#39414f'], g: 0.9 }, 0.115, 1, 6, 0.02); g.prism({ c, e: 0.8, p: [0, 1, 0] }, 0.05, 0.006, 6, 0.002); };
  S.debris = (g, c) => { g.plate({ c: ['#0b0d11', '#2a313d'], g: 0.8, p: [0, -0.4, 0] }, [[1, 0.5], [0.8, -0.5], [-0.9, -0.6], [-1.1, 0.3], [0, 0.7]], 0.4, 0.05, 0.22); g.block({ c, e: 0.6, p: [0, 0, 0] }, 1.2, 0.006, 0.02, 0.001); };
  // Shots and falling things
  S.boulder = g => g.rock({ c: '#8a8f9c', g: 0.7 }, 0.1, 0.09, 0.1, 5, 7);
  S.ogive = g => { g.shard({ c: '#c9d2e0', g: 0.95, p: [0, -0.1, 0] }, 0.05, 0.2, 6, 0.5); };
  // The worlds' own things
  S.papillon = g => { g.gem(spin({ c: '#fff0b8', e: 1, p: [0, -0.1, 0] }, 1), 0.07, 0.2, 4, 0.5, 0.5); for (let i = 0; i < 2; i++) g.band(spin({ c: '#ffcf4a', e: 0.9, p: [0, -0.005, 0] }, i ? -0.8 : 0.9, 0.7 + i, i), 0.13 + i * 0.03, 0.14 + i * 0.03, 0.01, 28, 0, 5); };
  S.nid = g => { g.prism({ c: '#1b2028', g: 0.8 }, 0.44, 0.1, 8, 0.03); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + H, [x, z] = rot(a, 0.33); g.block({ c: '#97a3b8', g: 0.95, p: [x, 0.08, z], r: [0, a, 0.5] }, 0.06, 0.3, 0.1, 0.016); } g.band({ c: '#ff9a5a', e: 1, p: [0, 0.098, 0] }, 0.2, 0.22, 0.008, 32); };
  S.roc = g => { g.ball({ c: '#2a2f39', g: 1 }, 0.3, 0.3, 0.3, 22); for (const r of [[0, 0, 0], [H, 0, 0], [0, 0, H]]) g.band({ c: '#ff8a4a', e: 1, p: [0, 0, 0], r }, 0.297, 0.308, 0.02, 40); };
  S.pousse = g => { for (let i = 0; i < 3; i++) { const a = i * 2.1, [x, z] = rot(a, 0.07); g.shard({ c: '#ffcf7a', e: 0.6, p: [x, 0, z], r: [Math.sin(a) * -0.3, 0, Math.cos(a) * -0.3] }, 0.03, 0.13, 4, 0.3); } };
  S.potiron = g => { for (let i = 0; i < 8; i++) { const a = i * 2.4, r = i ? 0.1 + (i % 3) * 0.05 : 0, [x, z] = rot(a, r); g.shard({ c: ['#c0762a', '#fff0c0'], e: i % 2 ? 0.75 : 0.45, p: [x, 0, z], r: [Math.sin(a) * -r * 2.4, 0, Math.cos(a) * -r * 2.4] }, 0.075 - (i % 3) * 0.012, i ? 0.4 - (i % 4) * 0.05 : 0.56, 5, 0.3); } };
  S.glacon = g => { for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, [x, z] = rot(a, 0.29); g.shard({ c: ['#3f9fd8', '#e6f8ff'], e: 0.3, p: [x, -0.02, z], r: [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3] }, 0.085, 0.62 + (i % 3) * 0.12, 5, 0.35); } };
  S.perle = g => { g.ball({ c: '#0c1420', g: 1, p: [0, 0.3, 0] }, 0.14, 0.14, 0.14, 18); for (let i = 0; i < 3; i++) g.band(spin({ c: '#5ce6d0', e: 1 - i * 0.2, p: [0, 0.3, 0] }, 1, 0.2 + i * 0.2, i, [0, 0.3, 0]), 0.2 + i * 0.07, 0.212 + i * 0.07, 0.01, 36, i, 5); };
  TD.propGeo = (k, ...a) => { const g = new TD.Geo(); S[k](g, ...a); return g; };
})(globalThis);
