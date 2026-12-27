// PROTOTYPE - NOT FOR PRODUCTION
// Rogue Evolution: a circuit of six cells that grows by one each round, towers only on the cells of a grid, and a run made of choices.
// Same rules as Sim underneath (no DOM, no clock, no Math.random). Numbers to tune by hand are in config.js (evo*), tables are here.
(function (root) {
  const TD = root.TD, cfg = k => root.CONFIG[k].value;

  TD.ROGUE = {
    cols: 18, rows: 10, cell: 80, start: 6, act: 8, ahead: 24, holes: 14, pads: 3, most: 110, // act: rounds in a tier (a "palier"); ahead: cells always kept free for the circuit; most: its longest
    // What a cell of the circuit may bring when it is added. w: how often; from: first round after which it may show.
    nodes: {
      plan: { nom: 'Plan', txt: 'Une tour nouvelle, à choisir parmi trois', w: 3, c: '#6cf0ff', pic: 'plan' },
      module: { nom: 'Module', txt: 'Une de tes tours évolue pour toute la partie', w: 4.4, c: '#7dffb0', pic: 'up' },
      relique: { nom: 'Relique', txt: 'Un pouvoir qui change tes règles', w: 4, c: '#ff8ad0', pic: 'relic' },
      prime: { nom: 'Pièces', txt: 'Des pièces tout de suite', w: 2.6, c: '#ffcf4a', pic: 'coin' },
      soin: { nom: 'Vies', txt: 'Répare le cristal', w: 1.4, c: '#8fdcff', pic: 'heart' },
      elite: { nom: 'Élite', txt: 'La prochaine manche est plus dure, et rapporte une relique rare', w: 2, c: '#ff5a4a', pic: 'crown', from: 3 },
      terrain: { nom: 'Terrain', txt: 'Deux cases amplifiées apparaissent près du circuit', w: 1.6, c: '#c08cff', pic: 'grid', from: 2 },
    },
    prime: [55, 9], soin: 8, elite: 1.5, pass: 35, // elite: health of an elite round; pass: coins for leaving an offer
    // Two towers and a relic to start with. echo: price in the lab, 0 when it is there from the first day.
    kits: {
      pression: { nom: 'Pression', plans: ['lance', 'mortier'], relic: 'lentille', echo: 0 },
      fournaise: { nom: 'Fournaise', plans: ['cracheur', 'geyser'], relic: 'reacteur', echo: 0 },
      percussion: { nom: 'Percussion', plans: ['fronde', 'bobine'], relic: 'rafale', echo: 0 },
      tension: { nom: 'Haute tension', plans: ['arbalete', 'catapulte'], relic: 'condensateur', echo: 20 },
      ermite: { nom: 'Ermite', plans: ['arbalete', 'mortier'], relic: 'solitaire', echo: 35 },
      essaim: { nom: 'Essaim', plans: ['lance', 'fronde'], relic: 'voisin', echo: 35 },
    },
    // A type of tower evolves: each module may be taken several times. x: factor each time; only: for that type of shot.
    modules: {
      dmg: { nom: 'Puissance', txt: '+30 % de dégâts', x: 1.3 }, rate: { nom: 'Cadence', txt: '+22 % de cadence', x: 1.22 }, range: { nom: 'Portée', txt: '+15 % de portée', x: 1.15, max: 2 },
      prix: { nom: 'Allègement', txt: 'Coûte 20 % de moins, améliorations comprises', x: 0.8, max: 2 }, splash: { nom: 'Souffle', txt: 'Explosions 25 % plus larges', x: 1.25, only: 'zone', max: 3 },
      multi: { nom: 'Salve', txt: 'Vise un ennemi de plus', add: 1, only: 'rapide', max: 2, rare: true }, crit: { nom: 'Point faible', txt: '+12 % de chances de frapper triple', add: 0.12, only: 'rapide', max: 3 },
    },
    // r: 0 common, 1 rare, 2 legendary. echo: to unlock in the lab first. Simple fields multiply: dmg, rate, range, splash (type: only those towers), coins, react, cd, up, speed.
    // The others are read by name below.
    relics: {
      lentille: { nom: 'Lentille', txt: 'Toutes les tours voient 12 % plus loin', r: 0, range: 1.12, pic: 'target' },
      rafale: { nom: 'Surrégime', txt: 'Les tours rapides tirent 18 % plus vite', r: 0, type: 'rapide', rate: 1.18, pic: 'rapide' },
      onde: { nom: 'Onde large', txt: 'Les tours de zone frappent 20 % plus large', r: 0, type: 'zone', splash: 1.2, pic: 'zone' },
      reacteur: { nom: 'Réacteur instable', txt: 'Réactions 60 % plus fortes', r: 0, react: 1.6, pic: 'fiole' },
      condensateur: { nom: 'Condensateur', txt: 'Pouvoirs prêts 35 % plus vite', r: 0, cd: 0.65, pic: 'surcharge' },
      chasseur: { nom: 'Chasseur de primes', txt: 'Les ennemis donnent 20 % de pièces en plus', r: 0, coins: 1.2, pic: 'sac' },
      atelier: { nom: 'Atelier mobile', txt: 'Améliorations 15 % moins chères', r: 0, up: 0.85, pic: 'up' },
      voisin: { nom: 'Essaim', txt: '+12 % de dégâts par tour sur les huit cases autour', r: 0, near: 0.12, pic: 'essaim' },
      solitaire: { nom: 'Ermite', txt: '+55 % de dégâts pour une tour sans voisine', r: 0, alone: 1.55, pic: 'seul' },
      coude: { nom: 'Angle mort', txt: '+30 % de dégâts près de trois cases du circuit ou plus', r: 0, bend: [3, 1.3], pic: 'coude' },
      portail: { nom: 'Comité d’accueil', txt: '+45 % de dégâts à deux cases du portail', r: 0, gate: [2, 1.45], pic: 'portail' },
      coeur: { nom: 'Dernier rempart', txt: '+35 % de cadence à deux cases du cristal', r: 0, heart: [2, 1.35], pic: 'heart' },
      interet: { nom: 'Intérêts', txt: 'Chaque manche rapporte 8 % de tes pièces, 60 au plus', r: 0, rent: [0.08, 60], pic: 'coin' },
      plaque: { nom: 'Blindage', txt: '+10 vies, et une vie rendue à chaque manche', r: 0, plate: [10, 1], pic: 'heart' },
      recyclage: { nom: 'Recyclage', txt: 'Une tour vendue rend tout son prix', r: 0, back: 1, echo: 10, pic: 'sac' },
      explosif: { nom: 'Réaction en chaîne', txt: 'Un ennemi vaincu explose : 20 % de sa vie à ceux qui l’entourent', r: 1, burst: [0.2, 95], pic: 'meteore' },
      sentence: { nom: 'Sentence', txt: 'Sous 14 % de vie, un ennemi tombe d’un coup, sauf un boss', r: 1, end: 0.14, pic: 'target' },
      prisme: { nom: 'Prisme', txt: 'Une tour garde bien plus de force hors de son élément', r: 1, weak: 1.6, pic: 'prisme' },
      boucle: { nom: 'Boucle', txt: 'Le premier ennemi qui touche le cristal à chaque manche repart au portail', r: 1, loop: 1, pic: 'boucle' },
      croissance: { nom: 'Croissance', txt: 'Chaque tour gagne 0,6 % de dégâts par ennemi vaincu, 90 % au plus', r: 1, grow: [0.006, 0.9], pic: 'up' },
      verre: { nom: 'Canon de verre', txt: '+50 % de dégâts, mais deux fois moins de vies', r: 1, dmg: 1.5, glass: 0.5, pic: 'verre' },
      circuit: { nom: 'Supraconducteur', txt: '+1,2 % de cadence par case du circuit', r: 1, wire: 0.012, pic: 'circuit' },
      aligne: { nom: 'Alignement', txt: '+35 % de dégâts pour trois tours en ligne', r: 1, line: 1.35, echo: 15, pic: 'aligne' },
      zero: { nom: 'Zéro absolu', txt: 'Un tir sur dix fige sa cible une demi-seconde', r: 1, freeze: [0.1, 0.5], echo: 15, pic: 'gel' },
      p_sablier: { nom: 'Sablier', txt: 'Nouveau pouvoir : ralentit tous les ennemis', r: 1, power: 'sablier', pic: 'sablier' },
      p_surcharge: { nom: 'Surcharge', txt: 'Nouveau pouvoir : toutes les tours tirent plus vite', r: 1, power: 'surcharge', pic: 'surcharge' },
      echo: { nom: 'Écho', txt: 'Un tir sur cinq part deux fois', r: 2, twice: 0.2, pic: 'echo' },
      omni: { nom: 'Double spectre', txt: 'Chaque tour contre aussi l’élément suivant', r: 2, omni: 1, echo: 25, pic: 'prisme' },
      singularite: { nom: 'Singularité', txt: 'Toutes les 9 s, l’ennemi de tête recule de trois cases, deux fois au plus', r: 2, pull: [9, 3], echo: 25, pic: 'boucle' },
      phenix: { nom: 'Seconde chance', txt: 'À zéro vie, une fois : 15 vies et tout explose', r: 2, again: 15, echo: 30, pic: 'phenix' },
    },
    rare: [[1, 0.24, 0.03], [1, 0.4, 0.07], [1, 0.55, 0.12]], // weight of each rarity, by act
    // After a boss the enemy changes too, for good: one of three, chosen by the player.
    mutations: {
      vif: { nom: 'Accélération', txt: 'Ennemis 12 % plus rapides', speed: 1.12 }, dense: { nom: 'Densité', txt: 'Ennemis 18 % plus résistants', hp: 1.18 }, bouclier: { nom: 'Boucliers', txt: 'Les petits ennemis ont un bouclier', shield: 0.3 },
      nombre: { nom: 'Prolifération', txt: 'Un quart d’ennemis en plus', more: 1.25 }, orage: { nom: 'Interférences', txt: 'Une tour s’éteint 2,5 s toutes les 15 s', bolt: 15 }, taxe: { nom: 'Pénurie', txt: 'Tours et améliorations 15 % plus chères', tax: 1.15 }, percee: { nom: 'Percée', txt: 'Chaque ennemi qui passe coûte une vie de plus', leak: 1 },
    },
    // The boss that closes each tier, one of these, then the three rows again with the health of the last. hp: before the round's own growth.
    bosses: [{ of: ['phenix', 'leviathan'], hp: 620 }, { of: ['manta', 'leviathan', 'phenix'], hp: 1150 }, { of: ['avatar'], hp: 1900 }],
    // Lasting upgrades bought with echoes. cost: of each level.
    lab: {
      reserve: { nom: 'Réserve', txt: '+30 pièces au départ', v: 30, cost: [8, 16, 28] }, coque: { nom: 'Coque', txt: '+4 vies au départ', v: 4, cost: [8, 16, 28] },
      relance: { nom: 'Relance', txt: '+1 relance des choix', v: 1, cost: [12, 24] }, antenne: { nom: 'Antenne', txt: 'Une case de plus où prolonger le circuit', v: 1, cost: [30] },
    },
    wake: { most: 8, at: 3, hp: 0.2, lives: 2, echo: 0.25 }, // each level of awakening: more health, fewer lives, more echoes; at: the tier that opens the next one
    echo: { round: 1, tier: 7 }, // tier: times 1 for the first tier, 2 for the second and so on
  };
  const R = TD.ROGUE, ELS = () => Object.keys(TD.ELEMENTS);

  /** A run kept from before the large map (12 cells by 7): the same board, set in the middle of today's. */
  function widen(d) {
    const X = (R.cols - 12) / 2 | 0, Y = (R.rows - 7) / 2 | 0, c = i => i % 12 + X + ((i / 12 | 0) + Y) * R.cols, x = X * R.cell, y = Y * R.cell, b = d.board, hole = b.holes.map(c);
    return Object.assign({}, d, { board: { cols: R.cols, rows: R.rows, cells: b.cells.map(c), holes: hole, future: b.future.map(c), pads: b.pads.map(p => [p[0] + x, p[1] + y, p[2]]) }, towers: d.towers.map(t => { const a = [...t]; a[1] += x; a[2] += y; return a; }), hero: d.hero ? [d.hero[0] + x, d.hero[1] + y, ...d.hero.slice(2)] : d.hero, grow: d.grow ? d.grow.map(o => Object.assign({}, o, { cell: c(o.cell), way: o.way.map(c) })) : d.grow });
  }

  class Rogue extends TD.Sim {
    /** opts: seed, wake (0 to R.wake.most), lab { reserve, coque... }, open: ids of kits and relics unlocked, hero, fx. */
    constructor(opts = {}) {
      super({ map: 'evo', seed: opts.seed, fx: opts.fx, diff: 'normal', board: opts.board, endless: true });
      this.air = this.roads; // flyers follow the circuit here: a straight line would be far too short
      this.rogue = true; this.given = 0; this.held = 0; // held: rounds passed
      this.wake = Math.min(R.wake.most, opts.wake || 0); this.lab = Object.assign({}, opts.lab); this.open = [...(opts.open || [])]; this.heroLater = TD.HEROES[opts.hero] ? opts.hero : 'rocco';
      this.money = cfg('evoMoney') + this.perk('reserve'); this.lives = this.maxLives = Math.max(8, cfg('evoLives') + this.perk('coque') - this.wake * R.wake.lives); this.rolls = 1 + this.perk('relance');
      this.plans = []; this.modules = {}; this.relics = []; this.mutations = []; this.powers = ['meteore']; this.grow = null; this.elite = false; this.defs = {}; this.pullT = 0; this.looped = 0; this.saves = 0;
      this.offers = opts.board ? [] : [{ kind: 'kit', list: this.draw(Object.keys(R.kits).filter(k => this.has(R.kits[k], k)), 3) }];
      this.saved = opts.board ? null : this.snapshot();
    }
    perk(k) { return (this.lab[k] || 0) * R.lab[k].v; }
    has(o, k) { return !o.echo || this.open.includes(k); }
    /** n different things out of a list. */
    draw(list, n, w = () => 1) { const L = [...list], out = []; while (out.length < n && L.length) { let q = this.rng() * L.reduce((a, k) => a + w(k), 0), i = 0; while (i < L.length - 1 && (q -= w(L[i])) > 0) i++; out.push(L.splice(i, 1)[0]); } return out; }

    // ---- The grid and the circuit. Cells are numbered row by row; this.cells goes from the gate to the crystal.
    mapFor(opts) {
      const G = this.G = { cols: R.cols, rows: R.rows, cell: R.cell }, n = G.cols * G.rows; this.nb = Array.from({ length: n }, (_, i) => { const x = i % G.cols, y = i / G.cols | 0, L = []; if (x) L.push(i - 1); if (x < G.cols - 1) L.push(i + 1); if (y) L.push(i - G.cols); if (y < G.rows - 1) L.push(i + G.cols); return L; });
      this.towers = []; this.seed = opts.seed || 1; const map = { nom: 'Rogue Evolution', theme: 'evo', size: [G.cols * G.cell, G.rows * G.cell], grid: G, pads: [], rocks: [] }; this.map = map;
      if (opts.board) { const b = opts.board; this.cells = [...b.cells]; this.holes = [...b.holes]; this.future = [...b.future]; map.pads = b.pads.map(p => [...p]); }
      else for (let tries = 0; ; tries++) {
        const c = (G.cols / 2 | 0) - 2 + Math.floor(this.rng() * 4) + G.cols * ((G.rows / 2 | 0) - 1 + Math.floor(this.rng() * 3)), all = [c]; let i = c; this.holes = [];
        while (all.length < R.start) { const L = this.nb[i].filter(j => !all.includes(j)); if (!L.length) break; i = L[Math.floor(this.rng() * L.length)]; all.push(i); } if (all.length < R.start) continue;
        this.cells = all.reverse(); const free = [...Array(n).keys()].filter(j => !all.includes(j) && !this.nb[c].includes(j)); while (this.holes.length < R.holes) { const j = free.splice(Math.floor(this.rng() * free.length), 1)[0]; this.holes.push(j); }
        const w = this.trail(this.cells[0], R.ahead); if (!w && tries < 60) continue; this.future = w || [];
        const near = [...Array(n).keys()].filter(j => !all.includes(j) && !this.holes.includes(j) && !this.future.includes(j) && all.some(q => this.gap(q, j) <= 2)); for (let k = 0; k < R.pads && near.length; k++) map.pads.push([...this.at(near.splice(Math.floor(this.rng() * near.length), 1)[0]), Object.keys(TD.PADS)[k % 3]]); if (map.pads.length < R.pads && tries < 60) { map.pads = []; continue; }
        break;
      }
      map.rocks = this.holes.map((i, k) => [...this.at(i), 27, k % 2 ? 'eau' : 'rocher']); map.paths = [this.line()]; return map;
    }
    at(i) { const G = this.G; return [(i % G.cols + 0.5) * G.cell, ((i / G.cols | 0) + 0.5) * G.cell]; }
    cellAt(x, y) { const G = this.G, c = Math.floor(x / G.cell), r = Math.floor(y / G.cell); return c < 0 || r < 0 || c >= G.cols || r >= G.rows ? -1 : r * G.cols + c; }
    /** Cells between two cells, a corner counting for one. */
    gap(a, b) { const c = this.G.cols; return Math.max(Math.abs(a % c - b % c), Math.abs((a / c | 0) - (b / c | 0))); }
    /** The points of the road through the circuit's cells, straight stretches joined. */
    line() { const P = this.cells.map(i => this.at(i)); return P.filter((p, i) => !i || i === P.length - 1 || (P[i - 1][0] !== P[i + 1][0] && P[i - 1][1] !== P[i + 1][1])); }
    /** What stands on a cell: 'chemin', 'obstacle', 'tour' or null. */
    busy(i) { if (this.cells.includes(i)) return 'chemin'; if (this.holes.includes(i)) return 'obstacle'; return this.towers.some(t => this.cellAt(t.x, t.y) === i) ? 'tour' : null; }
    /** Rounds in which the circuit is sure to be able to grow. */
    get ahead() { return this.future.length; }
    /** A way of n free cells leaving a cell, or null when none is found quickly. also: a cell to keep out of it. */
    trail(from, n, also = -1) {
      if (n <= 0) return []; const used = this.nb.map((_, i) => i === also || !!this.busy(i)), out = [], nb = this.nb; let left = 700; used[from] = true;
      const room = i => { const seen = new Set([i]), S = [i]; while (S.length) for (const j of nb[S.pop()]) if (!used[j] && !seen.has(j)) { seen.add(j); S.push(j); } return seen.size - 1; }, exits = i => nb[i].filter(j => !used[j]).length;
      const go = (i, n) => { if (!n) return true; if (--left < 0 || room(i) < n) return false; for (const j of nb[i].filter(j => !used[j]).sort((a, b) => exits(a) - exits(b))) { used[j] = true; out.push(j); if (go(j, n - 1)) return true; used[j] = false; out.pop(); if (left < 0) return false; } return false; };
      return go(from, n) ? out : null;
    }
    /** Whether the circuit can still reach its full length with a tower on this cell. */
    keeps(i) { if (!this.future.includes(i)) return true; const key = this.cells.length + ',' + this.towers.length + ',' + this.cells[0]; if (this.kept !== key) { this.kept = key; this.ways = {}; } if (this.ways[i] === undefined) this.ways[i] = this.trail(this.cells[0], this.ahead, i); return !!this.ways[i]; }
    canPlace(x, y) { const i = this.cellAt(x, y); if (i < 0) return 'bord'; const b = this.busy(i); return b || (this.grow ? 'grandir' : this.keeps(i) ? null : 'avenir'); }
    snap(x, y) { const i = this.cellAt(x, y); if (i < 0) return { x, y }; const [a, b] = this.at(i); return { x: a, y: b }; }
    /** After a tower was set down: the cells kept for the circuit move out of its way. */
    settle(x, y, t) { const i = this.cellAt(x, y); if (t && this.future.includes(i)) this.future = this.ways[i] || this.trail(this.cells[0], this.ahead) || []; this.kept = null; return t; }
    /** Rounds passed, in tiers: 0 before the first boss falls. */
    get tier() { return Math.floor(this.held / R.act); }
    /** Towers that may stand at once, the guardian aside: one more at each tier. */
    get slots() { return Math.min(cfg('evoSlotMost'), cfg('evoSlots') + this.tier); }
    get placed() { return this.towers.filter(t => !t.def.hero).length; }
    get full() { return this.placed >= this.slots; }
    build(k, x, y) { if (!this.plans.includes(k) || this.full) return null; const s = this.snap(x, y); if (this.canPlace(s.x, s.y)) return null; return this.settle(s.x, s.y, super.build(k, s.x, s.y)); }
    placeHero(x, y) { const s = this.snap(x, y); if (this.canPlace(s.x, s.y)) return null; return this.settle(s.x, s.y, super.placeHero(s.x, s.y)); }
    sell(t) { super.sell(t); this.kept = null; }
    /** Here mastery has no last level: each one doubles the damage again, for a higher price. t.top counts them. */
    upgradeCost(t) { return t.top && !t.def.hero ? Math.round(this.cost(t.k) * this.gif('up') * cfg('upCostTop') * cfg('evoTopStep') ** t.top / 5) * 5 : super.upgradeCost(t); }
    upgrade(t, spec) { const n = +t.top || 0, was = t.spec; if (!super.upgrade(t, spec)) return false; if (was != null) { t.top = n + 1; this.refresh(); } return true; }
    sellValue(t) { return this.relics.includes('recyclage') ? t.paid : super.sellValue(t); }
    /** Rates the cells for a tower held over the grid. */
    view(k, x, y) {
      const def = TD.TOWERS[k], key = this.cells.length, at = (x, y) => this.sees({ x, y, def, s: { range: def.range * (this.padAt(x, y) === 'portee' ? TD.PADS.portee.range : 1) } }).near; if (this.ratedAt !== key) { this.ratedAt = key; this.rated = {}; }
      const L = this.rated[k] ??= this.nb.map((_, i) => this.busy(i) === 'chemin' || this.holes.includes(i) ? 0 : at(...this.at(i))).filter(v => v > 0).sort((a, b) => a - b), near = at(x, y), q = f => L[Math.floor((L.length - 1) * f)] || 0; return { near, mark: near >= q(0.78) ? 2 : near >= q(0.4) ? 1 : 0 };
    }

    // ---- Between two rounds: the circuit grows, then what it brought is chosen
    /** Called by Sim at the end of a round, before the run is saved. */
    drawGift() {
      const n = this.held = this.wave, F = this.rule('rent'), P = this.rule('plate'); if (F) this.money += Math.min(F[1], Math.floor(this.money * F[0])); if (P) this.lives = Math.min(this.maxLives, this.lives + P[1]);
      this.looped = 0;
      if (n % R.act === 0) { const [x, y] = this.at(this.cells[this.cells.length - 1]), echo = Math.max(0, this.echoes - this.given); this.given += echo; this.emit('tier', { n: this.tier, echo, x, y }); if (!this.heroK) { this.heroK = this.heroLater; this.offers.push({ kind: 'garde', list: [this.heroK] }); } this.offers.push({ kind: 'relique', rare: 1, list: this.relicsFor(1) }); this.offers.push({ kind: 'mutation', list: this.draw(Object.keys(R.mutations).filter(k => !this.mutations.includes(k)), 3) }); }
      if (this.elite) { this.elite = false; this.offers.push({ kind: 'relique', rare: 1, list: this.relicsFor(1) }); } this.offers = this.offers.filter(o => o.list.length); this.openGrow(); this.make(n + 1);
    }
    /** The cells the circuit may take next, each with what it brings. */
    openGrow() {
      const g = this.cells[0], most = 2 + this.perk('antenne'), free = this.nb[g].filter(i => !this.busy(i)), ok = []; if (this.cells.length >= R.most || !free.length) { this.grow = null; this.money += R.prime[0]; this.emit('full', {}); return; }
      for (const n of [R.ahead, R.ahead / 2]) if (this.future.length < n) { const w = this.trail(g, n); if (w) { this.future = w; break; } } // look further, as the circuit goes
      const n = Math.max(0, this.future.length - 1); for (const i of [...new Set([this.future[0], ...this.draw(free, 4)])]) { if (i == null || ok.length >= most) continue; const way = i === this.future[0] ? this.future.slice(1) : n ? this.trail(i, n, g) : []; if (way) ok.push({ cell: i, way }); }
      const kinds = this.draw(Object.keys(R.nodes).filter(k => this.may(k)), ok.length, k => R.nodes[k].w * (k === 'plan' && this.plans.length < 4 ? 1.9 : k === 'soin' && this.lives < this.maxLives * 0.6 ? 2.5 : 1)); this.grow = ok.map((o, i) => Object.assign(o, { kind: kinds[i] }));
    }
    may(k) { const n = this.wave; return !(n < (R.nodes[k].from || 0)) && !(k === 'plan' && this.plans.length > 7) && !(k === 'soin' && this.lives >= this.maxLives) && !(k === 'elite' && (n + 1) % R.act === 0) && !(k === 'terrain' && this.map.pads.length > 8); }
    /** How much a cell of coins or of lives gives now. */
    gain(k) { return k === 'prime' ? R.prime[0] + R.prime[1] * this.wave : R.soin; }
    nodeName(o) { return o.kind === 'prime' ? '+' + this.gain('prime') : o.kind === 'soin' ? `+${this.gain('soin')} vies` : R.nodes[o.kind].nom; }
    /** The circuit takes one of the cells offered. */
    extend(i) {
      const o = this.grow && this.grow.find(q => q.cell === i); if (!o || this.offers.length || this.active) return false; const [x, y] = this.at(i), [x2, y2] = this.at(this.cells[0]);
      this.cells.unshift(i); this.future = o.way; this.grow = null; this.kept = null; this.map.pads = this.map.pads.filter(p => this.cellAt(p[0], p[1]) !== i); this.map.paths = [this.line()]; this.roads = this.air = [new TD.Road(this.map.paths[0])]; this.cutUp = null; this.refresh();
      this.emit('grow', { x, y, x2, y2, node: o.kind });
      if (o.kind === 'prime') { const n = this.gain('prime'); this.money += n; this.emit('coins', { x, y, n }); } if (o.kind === 'soin') { this.lives = Math.min(this.maxLives, this.lives + R.soin); this.emit('mend', { x, y, n: R.soin }); } if (o.kind === 'elite') this.elite = true;
      if (o.kind === 'terrain') { const L = this.nb.map((_, j) => j).filter(j => !this.busy(j) && !this.future.includes(j) && !this.padAt(...this.at(j)) && this.cells.some(c => this.gap(c, j) <= 1)); for (const j of this.draw(L, 2)) { const p = [...this.at(j), this.draw(Object.keys(TD.PADS), 1)[0]]; this.map.pads.push(p); this.emit('pad', { x: p[0], y: p[1], pad: p[2] }); } }
      if (o.kind === 'plan') this.offers.push({ kind: 'plan', list: this.plansFor() }); if (o.kind === 'module') this.offers.push({ kind: 'module', list: this.modulesFor() }); if (o.kind === 'relique') this.offers.push({ kind: 'relique', rare: 0, list: this.relicsFor(0) });
      this.offers = this.offers.filter(q => q.list.length); this.saved = this.snapshot(); return true;
    }
    poke(x, y) { return this.grow && !this.active ? this.extend(this.cellAt(x, y)) : false; }
    plansFor() { return this.draw(Object.keys(TD.TOWERS).filter(k => !this.plans.includes(k)), 3, k => this.plans.some(p => TD.TOWERS[p].contre === TD.TOWERS[k].contre) ? 1 : 2); }
    modulesFor() { const L = []; for (const k of this.plans) for (const m in R.modules) { const M = R.modules[m]; if ((!M.only || M.only === TD.TOWERS[k].type) && this.mod_(k, m) < (M.max || 5)) L.push(k + ' ' + m); } const mine = k => 1 + this.towers.filter(t => t.k === k).length; return this.draw(L, 3, q => { const [k, m] = q.split(' '); return mine(k) * (R.modules[m].rare ? 0.5 : 1); }); }
    relicsFor(least) { const act = Math.min(2, Math.floor((this.wave - 1) / R.act)), W = R.rare[Math.max(0, act)]; return this.draw(Object.keys(R.relics).filter(k => { const q = R.relics[k]; return !this.relics.includes(k) && q.r >= least && this.has(q, k) && !(q.power && this.powers.includes(q.power)); }), 3, k => W[R.relics[k].r] / Object.values(R.relics).filter(q => q.r === R.relics[k].r).length * 10); }
    /** How many times a type of tower got a module. */
    mod_(k, m) { return (this.modules[k] || {})[m] || 0; }
    /** Takes choice i of the first offer waiting. */
    pick(i) {
      const o = this.offers[0], k = o && o.list[i]; if (!k || this.active) return false; this.offers.shift();
      if (o.kind === 'kit') { this.kit = k; this.plans = [...R.kits[k].plans]; this.gain_(R.kits[k].relic); this.make(1); }
      if (o.kind === 'plan') this.plans.push(k); if (o.kind === 'module') { const [t, m] = k.split(' '); (this.modules[t] = this.modules[t] || {})[m] = this.mod_(t, m) + 1; }
      if (o.kind === 'relique') this.gain_(k); if (o.kind === 'mutation') { this.mutations.push(k); this.make(this.wave + 1); }
      this.refresh(); this.emit('pick', { what: o.kind, id: k }); this.saved = this.snapshot(); return true;
    }
    gain_(k) { const q = R.relics[k]; this.relics.push(k); if (q.power) this.powers.push(q.power); if (q.plate) { this.maxLives += q.plate[0]; this.lives += q.plate[0]; } if (q.glass) { this.maxLives = Math.max(1, Math.round(this.maxLives * q.glass)); this.lives = Math.min(this.lives, this.maxLives); } }
    /** Leaves a tower plan, a module or a relic for a few coins. */
    pass() { const o = this.offers[0]; if (!o || !['plan', 'module', 'relique'].includes(o.kind)) return false; this.offers.shift(); this.money += R.pass; this.saved = this.snapshot(); return true; }
    /** Draws the first offer again. */
    reroll() { const o = this.offers[0]; if (!o || !this.rolls || o.kind === 'garde' || o.kind === 'kit') return false; this.rolls--; o.list = o.kind === 'plan' ? this.plansFor() : o.kind === 'module' ? this.modulesFor() : o.kind === 'relique' ? this.relicsFor(o.rare || 0) : this.draw(Object.keys(R.mutations).filter(k => !this.mutations.includes(k)), 3); this.saved = this.snapshot(); return true; }

    // ---- The rounds
    get total() { return Infinity; }
    far(n) { return n; }
    waveDef(n) { return this.defs && this.defs[n] || null; }
    canCall() { return false; }
    offer() { return 0; }
    /** Nothing left to choose: the round may start. */
    get ready() { return !this.active && !this.over && !this.offers.length && !this.grow && !!this.waveDef(this.wave + 1); }
    startWave() { if (!this.ready) return false; const ok = super.startWave(); if (ok) this.defs = { [this.wave]: this.defs[this.wave] }; return ok; }
    /** Makes round n: a budget of health shared between one or two elements, an answer to one of them always in hand at first. */
    make(n) {
      const act = Math.min(2, Math.floor((n - 1) / R.act)), T = TD.ENEMIES, K = Object.keys(T), one = L => L[Math.floor(this.rng() * L.length)], mine = ELS().filter(e => this.plans.some(k => TD.TOWERS[k].contre === e)), quick = this.plans.some(k => TD.TOWERS[k].type === 'rapide');
      const kind = (e, f) => K.find(k => T[k].el === e && f(T[k])), a = this.rng() < [0.85, 0.62, 0.5][act] ? one(mine) : one(ELS()), b = one(ELS().filter(e => e !== a)), out = []; let B = (cfg('evoWave') + cfg('evoWaveStep') * (n - 1)) * this.rule_('more', 1);
      const boss = n % R.act === 0, put = (k, share, at) => { if (!k) return; const d = T[k], big = d.hp > 95, hp = d.hp * (1 + (d.shield || 0)) * (d.shell ? 1.9 : 1) * (d.split ? 1.3 : 1); let c = Math.max(big ? 1 : 3, Math.round(B * share / hp)); if (d.twin) c += c % 2; c = Math.min(c, big ? 14 : 34); out.push([k, c, d.twin ? 0.5 : Math.max(big ? 1.1 : 0.32, (big ? 3.2 : d.fly ? 1.5 : 0.95) - n * (big ? 0.08 : 0.028)), at]); };
      const small = e => kind(e, d => d.hp < 40 && !d.fly && !d.special && !d.boss), giant = e => kind(e, d => d.armor && !d.boss), fly = e => kind(e, d => d.fly && !d.boss), trick = e => kind(e, d => d.special);
      if (boss) { const S = R.bosses[(n / R.act - 1) % R.bosses.length], k = one(S.of.filter(q => quick || !T[q].fly)); out.push([k, 1, 1, 0]); put(small(T[k].el), 0.3, 4); put(act ? giant(b) : small(b), 0.3, 8); }
      else if (n < 3) put(small(a), 1, 0);
      else { const q = this.rng(); if (q < 0.24) { put(small(a), 0.6, 0); put(small(b), 0.45, 4); } else if (q < 0.44 && n > 4) { put(giant(a), 0.6, 0); put(small(a), 0.4, 3); } else if (q < 0.6 && quick) { put(small(a), 0.55, 0); put(fly(b), 0.4, 4); } else if (q < 0.8) { put(small(a), 0.6, 0); put(trick(this.rng() < 0.5 ? a : b), 0.4, 3); } else if (n > 6) { put(this.rng() < 0.5 ? 'pagure' : 'carabe', 0.5, 0); put(small(b), 0.45, 4); } else put(small(a), 1.1, 0); if (act > 0 && this.rng() < 0.6) put(giant(b), 0.3, 7); }
      this.defs[n] = out; return out;
    }
    hpScale(n) { const x = Math.max(0, n - R.act * 3); return cfg('evoHp') * cfg('evoGrowth') ** (n - x - 1) * cfg('evoLate') ** x * (1 + this.wake * R.wake.hp) * this.rule_('hp', 1); }
    spawn(k, road, d = 0, wave = this.wave, gold = false) {
      const e = super.spawn(k, road, d, wave, gold); let x = 1; if (e.def.boss) x *= R.bosses[Math.min(2, Math.floor((wave - 1) / R.act))].hp / e.def.hp; if (this.elite && wave === this.wave) { x *= R.elite; e.hot = true; } if (x !== 1) { e.hp = e.max = Math.round(e.max * x); if (e.shMax) e.sh = e.shMax = Math.round(e.shMax * x); } e.at0 = this.t; return e;
    }
    bonus() { return Math.round(cfg('evoBonus') + cfg('evoBonusStep') * (this.wave - 1)); }

    // ---- What relics, modules and mutations change
    /** The value of a special rule among the relics, or undefined. */
    rule(f) { for (const k of this.relics || []) if (R.relics[k][f] != null) return R.relics[k][f]; }
    /** The product of a field over the mutations. */
    rule_(f, v) { for (const k of this.mutations || []) if (R.mutations[k][f] != null) v *= R.mutations[k][f]; return v; }
    mod(f, usual) { if (f === 'speed') return usual * cfg('evoSpeed') * (1 + cfg('evoHaste') * this.tier) * this.rule_('speed', 1); if (f === 'shield' || f === 'bolt') { for (const k of this.mutations || []) if (R.mutations[k][f]) return R.mutations[k][f]; return usual; } return usual; }
    gif(f, t) { let v = f === 'up' ? this.rule_('tax', 1) : f === 'coins' ? cfg('evoReward') : 1; for (const k of this.relics || []) { const q = R.relics[k]; if (q[f] && typeof q[f] === 'number' && (!q.type || (t && q.type === t.def.type && !t.def.hero))) v *= q[f]; } if (t && R.modules[f]) v *= Math.pow(R.modules[f].x || 1, this.mod_(t.k, f)); return v; }
    cost(k) { return Math.round(TD.TOWERS[k].cost * this.rule_('tax', 1) * Math.pow(R.modules.prix.x, this.mod_(k, 'prix')) / 5) * 5; }
    beats(t, e) { return super.beats(t, e) || (this.relics.includes('omni') && (E => E[(E.indexOf(t.def.contre) + 1) % 4] === e.el)(ELS())); }
    wheel(strong) { return strong ? cfg('evoStrong') : Math.min(1.2, cfg('evoWeak') * (this.rule('weak') || 1)); }
    /** Towers on the eight cells around one. */
    mates(t) { const i = this.cellAt(t.x, t.y); return this.towers.filter(o => o !== t && this.gap(this.cellAt(o.x, o.y), i) === 1); }
    stats(t) {
      const s = super.stats(t); if (!this.relics) return s; const i = this.cellAt(t.x, t.y), L = this.relics; let q;
      if (!t.def.hero) { s.dmg *= cfg('evoPower') * cfg('topDmg') ** Math.max(0, (t.top || 0) - 1); const m = this.mod_(t.k, 'multi'), c = this.mod_(t.k, 'crit'); if (m && t.def.type === 'rapide') { s.multi = (s.multi || 1) + m; } if (c) { s.crit = (s.crit || 0) + c * R.modules.crit.add; s.critX = Math.max(3, s.critX || 0); } }
      if (L.length) {
        const mates = this.mates(t); if ((q = this.rule('near'))) s.dmg *= 1 + q * mates.length; if ((q = this.rule('alone')) && !mates.length) s.dmg *= q;
        if ((q = this.rule('bend')) && this.cells.filter(c => this.gap(c, i) === 1).length >= q[0]) s.dmg *= q[1]; if ((q = this.rule('gate')) && this.gap(this.cells[0], i) <= q[0]) s.dmg *= q[1]; if ((q = this.rule('heart')) && this.gap(this.cells[this.cells.length - 1], i) <= q[0]) s.rate *= q[1];
        if ((q = this.rule('wire'))) s.rate *= 1 + q * this.cells.length; if ((q = this.rule('grow'))) s.dmg *= 1 + Math.min(q[1], t.kills * q[0]); if ((q = this.rule('line')) && this.inLine(i)) s.dmg *= q;
      }
      return s;
    }
    perks(t, add) {
      const hero = !!t.def.hero, i = this.cellAt(t.x, t.y), pc = v => Math.round(v * 100), M = hero ? {} : this.modules[t.k] || {}, mates = this.mates(t).length;
      for (const m in M) { const q = R.modules[m], n = M[m]; if (!n) continue; add('module', m, q.nom, m === 'prix' ? { up: q.x ** n } : q.x ? { [m]: q.x ** n } : {}, { n, say: m === 'multi' ? `+${n} ${n > 1 ? 'cibles' : 'cible'}` : m === 'crit' ? `+${pc(q.add * n)} % critiques` : undefined }); }
      for (const k of this.relics) {
        const q = R.relics[k], f = {}, up = (x, v) => { f[x] = (f[x] || 1) * v; }; let say;
        if (!q.type || (q.type === t.def.type && !hero)) for (const x of ['dmg', 'rate', 'range', 'splash']) if (typeof q[x] === 'number') up(x, q[x]);
        if (q.react && !hero) up('react', q.react); if (q.up && this.upgradeCost(t) != null) up('up', q.up);
        if (q.near) up('dmg', 1 + q.near * mates); if (q.alone && !mates) up('dmg', q.alone); if (q.line && this.inLine(i)) up('dmg', q.line); if (q.grow) up('dmg', 1 + Math.min(q.grow[1], t.kills * q.grow[0])); if (q.wire) up('rate', 1 + q.wire * this.cells.length);
        if (q.bend && this.cells.filter(c => this.gap(c, i) === 1).length >= q.bend[0]) up('dmg', q.bend[1]); if (q.gate && this.gap(this.cells[0], i) <= q.gate[0]) up('dmg', q.gate[1]); if (q.heart && this.gap(this.cells[this.cells.length - 1], i) <= q.heart[0]) up('rate', q.heart[1]);
        if (q.burst) say = 'cible vaincue explose'; if (q.end) say = `achève sous ${pc(q.end)} %`; if (q.freeze) say = `fige 1 tir sur ${Math.round(1 / q.freeze[0])}`; if (q.twice) say = `double 1 tir sur ${Math.round(1 / q.twice)}`;
        if (!hero && q.weak) say = `+${pc(this.wheel(false) / cfg('evoWeak') - 1)} % hors élément`; if (!hero && q.omni) say = `aussi contre ${TD.ELEMENTS[ELS()[(ELS().indexOf(t.def.contre) + 1) % 4]].nom}`;
        add('relic', k, q.nom, f, say ? { say } : undefined);
      }
    }
    /** Three towers in a row, this one among them. */
    inLine(i) { const c = this.G.cols, x = i % c, on = new Set(this.towers.map(t => this.cellAt(t.x, t.y))), h = d => { const X = x + d; return X >= 0 && X < c && on.has(i + d); }, v = d => on.has(i + d * c); return [h, v].some(f => (f(-1) && f(1)) || (f(1) && f(2)) || (f(-1) && f(-2))); }
    fire(t, e) { super.fire(t, e); const q = this.rule('twice'); if (q && !t.again && this.rng() < q) { t.again = true; super.fire(t, e.dead ? this.target(t) || e : e); t.again = false; } }
    onHit(e, dmg, t) {
      let q; if ((q = this.rule('end')) && !e.def.boss && e.hp < e.max * q && !e.mate) { this.emit('end', { x: e.x, y: e.y - e.r }); this.damage(e, e.hp + 1, null, true); return; }
      if ((q = this.rule('freeze')) && e.stunCd <= 0 && this.rng() < q[0]) { e.stun = Math.max(e.stun, q[1] * (e.def.boss ? 0.3 : 1)); e.stunCd = 1.5; this.emit('cold', { x: e.x, y: e.y }); }
    }
    onKill(e, t) {
      const q = this.rule('burst'), g = this.rule('grow'); if (g && t && t.kills % 5 === 0) t.s = this.stats(t);
      if (q) { this.emit('chain', { x: e.x, y: e.y, r: q[1], el: e.el }); for (const o of [...this.enemies]) if (!o.dead && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < q[1] + o.r * 0.5) this.damage(o, e.max * q[0], null, true); }
    }
    onArrive(e) { const n = this.mutations.includes('percee') ? R.mutations.percee.leak : 0; if (this.rule('loop') && !this.looped && !e.def.boss) { this.looped = 1; this.emit('loop', { x: e.x, y: e.y, x2: this.roads[0].pts[0][0], y2: this.roads[0].pts[0][1] }); e.d = 0; this.place(e); return true; } this.lives -= n; return false; }
    onLast() { const q = this.rule('again'); if (!q || this.saves) return false; this.saves = 1; this.lives = q; for (const e of [...this.enemies]) { if (e.def.boss) { this.damage(e, e.max * 0.25, null); e.d = 0; this.place(e); } else if (!e.dead) { e.mate = 0; this.damage(e, 1e9, null); } } const [x, y] = this.at(this.cells[this.cells.length - 1]); this.emit('again', { x, y }); return true; }
    cast(k, x, y) { return this.powers.includes(k) && super.cast(k, x, y); }
    step(dt) {
      super.step(dt); const q = this.active && this.rule('pull'); if (!q || (this.pullT += dt) < q[0]) return; this.pullT = 0;
      const e = this.enemies.filter(o => !o.dead && !(o.under > 0) && !(o.down > 0) && o.d > 60 && !(o.pulled > 1)).sort((a, b) => b.d - a.d)[0]; if (e) { const x = e.x, y = e.y; e.pulled = (e.pulled || 0) + 1; e.d = Math.max(0, e.d - q[1] * this.G.cell * (e.def.boss ? 0.5 : 1)); this.place(e); this.emit('pull', { x, y, x2: e.x, y2: e.y }); }
    }
    /** What the run is worth so far; each tier pays its part at once. */
    get echoes() { const E = R.echo, p = this.tier; return Math.round((this.held * E.round + p * (p + 1) / 2 * E.tier) * (1 + this.wake * R.wake.echo)); }

    // ---- Kept between two rounds
    snapshot() {
      const o = super.snapshot(); return Object.assign(o, { rogue: 1, wake: this.wake, lab: this.lab, open: this.open, towers: this.towers.filter(t => !t.def.hero).map((t, i) => { const a = o.towers[i]; a[9] = +t.top || 0; return a; }), board: { cols: this.G.cols, rows: this.G.rows, cells: [...this.cells], holes: [...this.holes], future: [...this.future], pads: this.map.pads.map(p => [...p]) }, kit: this.kit || null, plans: [...(this.plans || [])], modules: JSON.parse(JSON.stringify(this.modules || {})), relics: [...(this.relics || [])], mutations: [...(this.mutations || [])], powers: [...(this.powers || [])],
        offers: (this.offers || []).map(o => Object.assign({}, o, { list: [...o.list] })), grow: this.grow ? this.grow.map(o => Object.assign({}, o, { way: [...o.way] })) : null, elite: !!this.elite, defs: JSON.parse(JSON.stringify(this.defs || {})), rolls: this.rolls, saves: this.saves, given: this.given, heroLater: this.heroLater });
    }
    static restore(d, opts = {}) {
      if (!d || !d.rogue || !d.board || !Array.isArray(d.towers) || !Array.isArray(d.offers)) return null; if (!d.board.cols) d = widen(d); const s = new Rogue({ seed: d.seed, wake: d.wake, lab: d.lab, open: d.open, hero: d.heroLater, fx: opts.fx, board: d.board });
      Object.assign(s, { seed: d.seed, t: d.t || 0, wave: d.wave, money: d.money, lives: d.lives, maxLives: d.max, kills: d.kills, golds: d.golds, reacts: d.reacts, leaks: Object.assign({}, d.leaks), held: d.wave, kit: d.kit, plans: d.plans.filter(k => TD.TOWERS[k]), modules: d.modules, relics: d.relics.filter(k => R.relics[k]), mutations: d.mutations.filter(k => R.mutations[k]), powers: [...d.powers], offers: d.offers, grow: d.grow, elite: d.elite, defs: d.defs, rolls: d.rolls, saves: d.saves, given: d.given || 0, heroK: d.heroK, heroCd: d.heroCd || 0, heroOff: d.heroOff });
      Object.assign(s.cds, d.cds); for (const [k, x, y, lvl, spec, paid, mode, dealt, kills, top] of d.towers) if (TD.TOWERS[k]) s.towers.push({ id: s.id++, k, def: TD.TOWERS[k], x, y, cd: 0.2, paid, ang: 0, kick: 0, lvl, spec, top: +top || 0, stun: 0, dealt, kills, mode });
      if (d.hero) { const [x, y, lvl, xp, dealt, kills, mode] = d.hero; s.hero = { id: s.id++, k: s.heroK, def: TD.HEROES[s.heroK], x, y, cd: 0.2, paid: 0, ang: 0, kick: 0, lvl, xp, spec: null, stun: 0, dealt, kills, mode }; s.towers.push(s.hero); }
      s.fx.length = 0; s.refresh(); s.saved = s.snapshot(); return s;
    }
  }
  TD.Rogue = Rogue;
})(globalThis);
