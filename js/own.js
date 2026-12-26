// PROTOTYPE - NOT FOR PRODUCTION
// Maps drawn by the player: a road on a grid of cells, scenery and bases laid by the game. No page here.
// A map is a short code, e.g. 0a2R3D2R4: world, scenery draw, row of the gate, then moves (Right Down Left Up).
// With scenery laid by hand, _ then kind, column and row of each piece follow: 0a2R3D2R4_f30a51.
(function (root) {
  const TD = root.TD;
  // step: distance between cells. min, max: cells of a road. hp: enemy health for a road of len units, a little softer when short; late: share of config.hpLate kept; long roads leave less room for towers.
  TD.OWN = { cols: 11, rows: 6, step: 84, x: 70, y: 96, size: [1000, 620], min: 14, max: 42, slots: 3, hp: { at: 2100, k: 0.15, base: 0.8, low: 0.65, high: 1.1, late: 0.5 }, rocks: 8, hand: 12, pads: 3, ponds: 2 }; // rocks: laid by the game; hand: the most a player may lay
  const O = TD.OWN, WAY = { R: [1, 0], D: [0, 1], L: [-1, 0], U: [0, -1] };
  /** The base map of each world: its look, its music. */
  TD.OWN_WORLDS = ['prairie', 'canyon', 'automne', 'banquise', 'citadelle', 'volcan', 'lagon'];
  const EVENT = { banquise: 'blizzard', citadelle: 'foudre' }, same = (a, b) => a[0] === b[0] && a[1] === b[1], at = c => [O.x + c[0] * O.step, O.y + c[1] * O.step];
  /** The turn a road takes between two cells, as [dx, dy]. */
  const step = (a, b) => [b[0] - a[0], b[1] - a[1]];
  /** Whether a road (list of cells) may go on to this cell. It may cross itself once at a place, straight on both ways. */
  TD.ownCan = (road, c) => {
    if (c[0] < 0 || c[1] < 0 || c[0] >= O.cols || c[1] >= O.rows) return false; const n = road.length; if (!n) return c[0] === 0; if (n >= O.max) return false;
    const last = road[n - 1], d = step(last, c); if (Math.abs(d[0]) + Math.abs(d[1]) !== 1) return false;
    if (n > 1 && road.slice(0, -1).some(q => same(q, last)) && !same(step(road[n - 2], last), d)) return false; // on a crossing: straight on
    const was = road.map((q, i) => same(q, c) ? i : -1).filter(i => i >= 0); if (!was.length) return true; const i = was[0];
    return was.length === 1 && i > 0 && i < n - 1 && same(step(road[i - 1], road[i]), step(road[i], road[i + 1])) && step(road[i - 1], road[i])[0] * d[0] + step(road[i - 1], road[i])[1] * d[1] === 0;
  };
  /** Cells a road still needs before it can be played; 0 when ready, -1 when it stops on a crossing. */
  TD.ownLeft = road => road.length < O.min ? O.min - road.length : road.slice(0, -1).some(q => same(q, road[road.length - 1])) ? -1 : 0;
  /** What a cell can hold, in the order the finger goes through them: three bases, then trees, stone, water. */
  TD.OWN_DECOR = { f: 'force', v: 'vite', p: 'portee', a: 'arbres', r: 'rocher', e: 'eau' }; const isPad = k => 'fvp'.includes(k);
  /** Whether one more piece of this kind fits in a scenery (list of [kind, column, row]). */
  TD.ownRoom = (decor, k) => isPad(k) ? decor.filter(d => isPad(d[0])).length < O.pads : decor.filter(d => !isPad(d[0])).length < O.hand && (k !== 'e' || decor.filter(d => d[0] === 'e').length < O.ponds);
  /** The scenery with the piece of a cell changed to the next one that fits, or taken away after the last. */
  TD.ownNext = (decor, c) => { const i = decor.findIndex(d => d[1] === c[0] && d[2] === c[1]), rest = decor.filter((d, j) => j !== i), L = Object.keys(TD.OWN_DECOR); for (let j = i < 0 ? 0 : L.indexOf(decor[i][0]) + 1; j < L.length; j++) if (TD.ownRoom(rest, L[j])) return [...rest, [L[j], ...c]]; return rest; };
  /** The scenery the game laid, moved to the nearest free cells, so that a finger can change it. */
  TD.ownSnap = (code, road) => { const m = TD.mapOf('x' + code), out = []; for (const q of [...m.pads, ...m.rocks]) { const k = Object.keys(TD.OWN_DECOR).find(k => TD.OWN_DECOR[k] === (q[3] || q[2])); let best = null, far = 70; for (let x = 0; x < O.cols; x++) for (let y = 0; y < O.rows; y++) { const c = [x, y], p = at(c), d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < far && !road.some(r => same(r, c)) && !out.some(o => o[1] === x && o[2] === y)) { best = c; far = d; } } if (best && TD.ownRoom(out, k)) out.push([k, ...best]); } return out; };
  TD.ownCode = (world, draw, road, decor) => {
    let s = '' + world + draw.toString(36) + road[0][1], was = '', n = 0; const end = () => { if (n) s += was + n; };
    for (let i = 1; i < road.length; i++) { const d = step(road[i - 1], road[i]), w = Object.keys(WAY).find(k => same(WAY[k], d)); if (w === was) n++; else { end(); was = w; n = 1; } } end(); return s + (decor ? '_' + decor.map(([k, x, y]) => k + x.toString(36) + y).join('') : '');
  };
  /** Reads a code back: { world, draw, road, decor }, or null when it is not a playable map. decor is null when the game lays it. */
  TD.ownRead = code => {
    const m = /^([0-6])([0-9a-z])([0-5])((?:[RDLU]\d{1,2}){1,42})(?:_((?:[fvpare][0-9a][0-5]){0,15}))?$/.exec(String(code || '').trim().replace(/^x/, '')); if (!m) return null; const road = [[0, +m[3]]];
    for (const [, w, n] of m[4].matchAll(/([RDLU])(\d{1,2})/g)) for (let i = 0; i < +n; i++) { const l = road[road.length - 1], c = [l[0] + WAY[w][0], l[1] + WAY[w][1]]; if (!TD.ownCan(road, c)) return null; road.push(c); }
    if (TD.ownLeft(road)) return null; let decor = null;
    if (m[5] != null) { decor = []; for (const [, k, x, y] of m[5].matchAll(/([fvpare])([0-9a])([0-5])/g)) { const c = [parseInt(x, 36), +y]; if (!TD.ownRoom(decor, k) || road.some(q => same(q, c)) || decor.some(d => d[1] === c[0] && d[2] === c[1])) return null; decor.push([k, ...c]); } }
    return { world: +m[1], draw: parseInt(m[2], 36), road, decor };
  };
  /** The road through the middle of its cells, corners only. */
  TD.ownPath = road => { const P = road.map(at), out = [[-60, P[0][1]]]; for (let i = 0; i < P.length; i++) { const a = P[i - 1] || out[0], b = P[i], c = P[i + 1]; if (!c || (a[0] === b[0]) !== (b[0] === c[0])) out.push(b); } return out; };
  function build(code) {
    const R = TD.ownRead(code); if (!R) return null; const base = TD.OWN_WORLDS[R.world], path = TD.ownPath(R.road), road = new TD.Road(path), [W, H] = O.size, T = TD.TOWER_R, near = TD.PATH_HALF + T;
    let h = 7; for (const q of code) h = (Math.imul(h, 31) + q.charCodeAt(0)) | 0; const rnd = () => { h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
    const pads = [], rocks = []; if (R.decor) for (const [k, x, y] of R.decor) { const p = at([x, y]); if (isPad(k)) pads.push([...p, TD.OWN_DECOR[k]]); else rocks.push([...p, Math.round({ a: 32, r: 28, e: 38 }[k] + rnd() * 5), TD.OWN_DECOR[k]]); }
    const spots = []; if (!R.decor) for (let x = 45; x < W - 30; x += 21) for (let y = 60; y < H - 30; y += 21) spots.push([x, y, road.dist(x, y)]);
    const pts = []; for (let d = 0; d < road.len; d += 20) pts.push(road.at(d)); const seen = q => pts.filter(p => Math.hypot(p.x - q[0], p.y - q[1]) < 150).length;
    for (const q of spots.filter(q => q[2] > near + 4 && q[0] > 60 && q[0] < W - 60 && q[1] > 70 && q[1] < H - 60).map(q => [q[0], q[1], seen(q) + rnd() * 5]).sort((a, b) => b[2] - a[2])) if (pads.length < 3 && pads.every(p => Math.hypot(p[0] - q[0], p[1] - q[1]) > 190)) pads.push([q[0], q[1], ['force', 'vite', 'portee'][pads.length]]);
    for (const q of spots.map(q => [q, rnd() * 60 - Math.min(q[2], 130)]).sort((a, b) => a[1] - b[1]).map(q => q[0])) {
      const r = Math.round(Math.min(24 + rnd() * 24, q[2] - TD.PATH_HALF - 8)); if (rocks.length >= O.rocks || r < 22 || pads.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < r + 62) || rocks.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < r + p[2] + 44)) continue;
      rocks.push([q[0], q[1], r, r > 34 && !rocks.some(p => p[3] === 'eau') ? 'eau' : rnd() < 0.6 ? 'arbres' : 'rocher']);
    }
    const cross = R.road.find((c, i) => R.road.slice(0, i).some(q => same(q, c))), ev = base === 'lagon' && cross ? ['tourbillon', [at(cross)]] : [EVENT[base] || 'papillon', []];
    return { nom: 'Ma carte', own: true, money: 100, like: base, theme: TD.MAPS[base].theme, size: O.size, paths: [path], rocks, pads, rot: R.draw % 4, event: ev, late: O.hp.late, hp: Math.max(O.hp.low, Math.min(O.hp.high, O.hp.base * (road.len / O.hp.at) ** O.hp.k)) };
  }
  /** The map behind a name; a drawn one is named x + its code and built when first asked for. It never shows in the list of maps. */
  TD.mapOf = id => { if (typeof id !== 'string') return null; if (!TD.MAPS[id] && id[0] === 'x') { const m = build(id.slice(1)); if (m) Object.defineProperty(TD.MAPS, id, { value: m, enumerable: false, configurable: true }); } return TD.MAPS[id] || null; };
})(globalThis);
