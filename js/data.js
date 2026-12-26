// PROTOTYPE - NOT FOR PRODUCTION
// Tables: elements, enemies, towers, maps, waves. Distances in world units (1280 x 720), times in seconds.
(function (root) {
  const TD = root.TD = root.TD || {};

  TD.ELEMENTS = {
    feu:    { nom: 'Feu',    c: '#ff6a2b', d: '#b8321a', l: '#ffd34d' },
    glace:  { nom: 'Glace',  c: '#4cc9f5', d: '#1f6fb5', l: '#e4fbff' },
    vent:   { nom: 'Vent',   c: '#4fd69a', d: '#1c8a6a', l: '#dcffe9' },
    foudre: { nom: 'Foudre', c: '#a779ff', d: '#5a35b8', l: '#ffe95c' },
  };

  // Powers: rage (faster when hurt), split, dash, shield (share of health), dodge (chance against rapid shots),
  // heal (allies around), blink (jumps ahead), shock (stuns a tower). Times in seconds.
  // hp, speed (units/s), reward (coins), lives lost on a leak, r (radius)
  TD.ENEMIES = {
    braisillon: { nom: 'Braisillon', el: 'feu', hp: 20, speed: 92, reward: 5, lives: 1, r: 17, rage: { under: 0.5, x: 1.45 }, txt: "S'emballe quand il est blessé" },
    golem: { nom: 'Golem de magma', el: 'feu', hp: 190, speed: 40, reward: 22, lives: 5, r: 32, split: { k: 'braisillon', n: 3 }, armor: true, txt: 'Blindé, se brise en 3 Braisillons' },
    givrelin: { nom: 'Givrelin', el: 'glace', hp: 28, speed: 74, reward: 6, lives: 1, r: 18, dash: { every: 3.2, for: 0.9, x: 2.3 }, txt: "Fait de longues glissades" },
    mammouth: { nom: 'Mammouth de givre', el: 'glace', hp: 230, speed: 42, reward: 24, lives: 5, r: 34, shield: 0.35, armor: true, txt: "Blindé, sa glace encaisse d'abord" },
    sylphe: { nom: 'Sylphe', el: 'vent', hp: 24, speed: 98, reward: 6, lives: 1, r: 17, dodge: 0.35, txt: "Esquive des tirs rapides" },
    djinn: { nom: 'Djinn cyclone', el: 'vent', hp: 170, speed: 48, reward: 24, lives: 5, r: 30, heal: { every: 2.5, r: 130, part: 0.09, x: 1.3, for: 1.2 }, armor: true, txt: 'Blindé, soigne et pousse ses alliés' },
    etincelle: { nom: 'Étincelle', el: 'foudre', hp: 26, speed: 78, reward: 6, lives: 1, r: 16, blink: { every: 2.4, d: 85 }, txt: "Se téléporte par petits bonds" },
    titan: { nom: "Titan d'orage", el: 'foudre', hp: 260, speed: 36, reward: 28, lives: 6, r: 35, shock: { every: 5, r: 210, for: 2.4 }, armor: true, txt: 'Blindé, paralyse la tour la plus proche' },
    // Two elements: a shell of one (share of health) over a body of the other; bare, it runs. bare: speed multiplier then.
    pagure: { nom: 'Pagure givré', el: 'feu', hp: 120, speed: 46, reward: 24, lives: 4, r: 28, shell: { el: 'glace', part: 0.9 }, bare: 1.45, txt: 'Coque de glace, corps de feu' },
    carabe: { nom: "Carabe d'orage", el: 'vent', hp: 110, speed: 54, reward: 24, lives: 4, r: 28, shell: { el: 'foudre', part: 0.9 }, bare: 1.45, txt: 'Coque de foudre, corps de vent' },
    // Flyers, one per element: straight from the gate to the crystal, out of reach of area towers.
    raiefeu: { nom: 'Raie de braise', el: 'feu', hp: 30, speed: 56, reward: 13, lives: 2, r: 21, fly: true, txt: 'Vole au-dessus des tours de zone' },
    raieglace: { nom: 'Raie de givre', el: 'glace', hp: 30, speed: 56, reward: 13, lives: 2, r: 21, fly: true, txt: 'Vole au-dessus des tours de zone' },
    raievent: { nom: 'Raie des vents', el: 'vent', hp: 30, speed: 56, reward: 13, lives: 2, r: 21, fly: true, txt: 'Vole au-dessus des tours de zone' },
    raiefoudre: { nom: "Raie d'orage", el: 'foudre', hp: 30, speed: 56, reward: 13, lives: 2, r: 21, fly: true, txt: 'Vole au-dessus des tours de zone' },
    // armor: rapid shots lose the share CONFIG.armor on them; area shots do not.
  // Bosses. rebirth: comes back once with that share of health. phases: changes element as it weakens.
    phenix: { nom: 'Phénix de cendre', el: 'feu', hp: 760, speed: 34, reward: 180, lives: 15, r: 46, boss: true, rebirth: 0.5, split: { k: 'braisillon', n: 6 }, txt: 'Renaît une fois de ses cendres' },
    leviathan: { nom: 'Léviathan de givre', el: 'glace', hp: 1050, speed: 29, reward: 260, lives: 20, r: 48, boss: true, shield: 0.3, reshield: 9, shock: { every: 6, r: 240, for: 2.6, n: 2 }, txt: 'Son bouclier repousse, il gèle deux tours' },
    manta: { nom: 'Reine des raies', el: 'vent', hp: 480, speed: 30, reward: 260, lives: 15, r: 48, boss: true, fly: true, split: { k: 'raievent', n: 4 }, txt: 'Survole tout : seuls les tirs rapides la touchent' },
    avatar: { nom: 'Avatar des tempêtes', el: 'feu', hp: 1650, speed: 26, reward: 500, lives: 40, r: 50, boss: true, phases: ['feu', 'glace', 'vent', 'foudre'], heal: { every: 4, r: 200, part: 0.12, x: 1.3, for: 1.5 }, txt: "Change d'élément à chaque quart de vie" },
  };
  TD.KINDS = Object.keys(TD.ENEMIES).filter(k => !TD.ENEMIES[k].boss && !TD.ENEMIES[k].shell && !TD.ENEMIES[k].fly); // the eight base kinds
  TD.FLYERS = Object.keys(TD.ENEMIES).filter(k => TD.ENEMIES[k].fly && !TD.ENEMIES[k].boss); // in the order of the elements
  /** Every element an enemy shows during its life, first to last. */
  TD.elsOf = k => { const d = TD.ENEMIES[k]; return d.phases || (d.shell ? [d.shell.el, d.el] : [d.el]); };
  // Once a wave from the fourth on, one enemy comes golden: tougher, and it pays.
  TD.GOLD = { from: 4, hp: 2.4, reward: 6 };

  // contre: the enemy element the tower is strong against. type: rapide (homing shot) or zone (slow area shot).
  TD.TOWERS = {
    lance: { nom: 'Lance à eau', contre: 'feu', type: 'rapide', cost: 100, dmg: 5, rate: 3.2, range: 150, speed: 640 },
    geyser: { nom: 'Canon geyser', contre: 'feu', type: 'zone', cost: 190, dmg: 27, rate: 0.55, range: 240, splash: 72, fly: 0.7 },
    cracheur: { nom: 'Cracheur de flammes', contre: 'glace', type: 'rapide', cost: 100, dmg: 4, rate: 4.2, range: 135, speed: 560 },
    mortier: { nom: 'Mortier de lave', contre: 'glace', type: 'zone', cost: 200, dmg: 34, rate: 0.45, range: 260, splash: 68, fly: 0.85 },
    fronde: { nom: 'Lance-pierres', contre: 'vent', type: 'rapide', cost: 95, dmg: 7, rate: 2.3, range: 160, speed: 700 },
    catapulte: { nom: 'Catapulte sismique', contre: 'vent', type: 'zone', cost: 190, dmg: 31, rate: 0.48, range: 250, splash: 74, fly: 0.75 },
    arbalete: { nom: 'Arbalète de caoutchouc', contre: 'foudre', type: 'rapide', cost: 105, dmg: 9, rate: 1.9, range: 175, speed: 780 },
    bobine: { nom: 'Bobine paratonnerre', contre: 'foudre', type: 'zone', cost: 200, dmg: 25, rate: 0.6, range: 230, splash: 80, fly: 0.12 },
  };
  // Two final forms per tower. x*: multipliers. slow: share of speed lost, with slowT seconds. push: units
  // pushed back. burn: share of the shot's damage per second for burnT. pool: seconds a burning pool stays.
  // bounce: extra targets. multi: shots at once. heavy: extra multiplier against big enemies. guard: protects towers around.
  TD.SPECS = {
    lance: [{ nom: 'Jet continu', txt: 'Tire deux fois plus vite', xrate: 2, xdmg: 1.2 }, { nom: 'Eau glaciale', txt: 'Ralentit de 40 %', slow: 0.4, slowT: 1.4, xdmg: 1.6 }],
    geyser: [{ nom: 'Triple geyser', txt: 'Trois jets à la fois', multi: 3, xdmg: 0.95 }, { nom: 'Raz-de-marée', txt: 'Repousse les ennemis', push: 60, xdmg: 1.7, xsplash: 1.3 }],
    cracheur: [{ nom: 'Flamme bleue', txt: 'Brûle pendant 3 s', burn: 0.9, burnT: 3, xdmg: 1.5 }, { nom: 'Souffle large', txt: 'Touche autour de la cible', xsplash: 1, splash: 50, xdmg: 1.25 }],
    mortier: [{ nom: 'Volcan', txt: 'Laisse une mare de lave', pool: 4, xdmg: 1.4 }, { nom: 'Météore', txt: 'Énorme impact, plus lent', xdmg: 3.4, xrate: 0.7, xsplash: 1.35 }],
    fronde: [{ nom: 'Mitraille', txt: 'Vise trois ennemis', multi: 3, xdmg: 1 }, { nom: 'Bille de plomb', txt: '1 coup sur 4 fait ×4', crit: 0.25, critX: 4, xdmg: 1.45 }],
    catapulte: [{ nom: 'Séisme', txt: 'Étourdit un instant', stun: 0.7, xdmg: 1.5 }, { nom: 'Éboulis', txt: 'Zone bien plus large', xsplash: 1.6, xdmg: 1.9 }],
    arbalete: [{ nom: 'Ricochet', txt: 'Rebondit sur 3 ennemis', bounce: 3, xdmg: 1.1 }, { nom: 'Perce-nuage', txt: 'Très fort contre les gros', heavy: 2.4, xrange: 1.35, xdmg: 1.4 }],
    bobine: [{ nom: 'Cage de Faraday', txt: 'Protège et accélère les tours proches', guard: 170, xdmg: 1.6 }, { nom: 'Arc en chaîne', txt: "L'éclair saute sur 4 ennemis", bounce: 4, xdmg: 1.5 }],
  };
  // Each pair of towers shares a family; two families on one enemy react. x: damage of both hits together.
  TD.FAMILY = { feu: 'eau', glace: 'braise', vent: 'roc', foudre: 'gomme' }; // by the element the tower counters
  TD.FAMILIES = { eau: { nom: 'Eau', c: '#4c8cec' }, braise: { nom: 'Braise', c: '#f0702a' }, roc: { nom: 'Roc', c: '#98a4b4' }, gomme: { nom: 'Gomme', c: '#e060b0' } };
  TD.REACTIONS = {
    'braise+eau': { nom: 'Vapeur', txt: 'Explose et touche tout autour', c: '#ffffff', x: 1.6, r: 90 },
    'eau+gomme': { nom: 'Court-circuit', txt: 'Étourdit la cible et deux voisins', c: '#ffe95c', x: 0.9, stun: 0.8, n: 2 },
    'eau+roc': { nom: 'Boue', txt: 'Englue le groupe : 50 % plus lent', c: '#dca868', slow: 0.5, slowT: 2.5, r: 80 },
    'braise+roc': { nom: 'Magma', txt: 'La cible brûle pendant 3 s', c: '#ffa03c', burn: 0.9, burnT: 3 },
    'braise+gomme': { nom: 'Plasma', txt: 'Perce les boucliers, gros dégâts', c: '#ff8ad0', x: 2.2, pierce: true },
    'gomme+roc': { nom: 'Rebond', txt: 'Renvoie la cible en arrière', c: '#a0f0c0', x: 0.6, push: 60 },
  };
  TD.SKY = 52;       // how high a flyer is drawn above the ground
  TD.TOWER_R = 27;   // footprint
  TD.PATH_HALF = 32; // half the road's width

  // paths: control points, right angles, rounded by Road. rocks: [x, y, r, kind] where nothing can be built.
  // pads: [x, y, kind], old stone bases that strengthen the tower standing on them.
  TD.PADS = {
    force: { nom: 'Socle de force', txt: '+30 % de dégâts', dmg: 1.3, c: '#f0702a' },
    vite: { nom: 'Socle de vent', txt: '+25 % de cadence', rate: 1.25, c: '#48c878' },
    portee: { nom: 'Socle de vue', txt: '+30 % de portée', range: 1.3, c: '#4c8cec' },
  };
  TD.MAPS = {
    prairie: {
      nom: 'Prairie des Quatre Vents', hp: 0.96, size: [920, 600], // the first map is the gentlest; size: smaller than the others, so everything shows bigger
      paths: [[[-60, 130], [300, 130], [300, 310], [110, 310], [110, 490], [510, 490], [510, 190], [750, 190], [750, 430], [835, 430]]],
      // kind: arbres | rocher | eau
      rocks: [[410, 70, 36, 'arbres'], [635, 480, 46, 'eau'], [860, 80, 42, 'arbres'], [630, 72, 30, 'rocher'], [48, 225, 30, 'arbres'], [860, 550, 34, 'arbres']],
      pads: [[410, 330, 'force'], [630, 320, 'vite'], [210, 400, 'portee']],
    },
    canyon: {
      nom: 'Canyon Brûlant', hp: 0.92, theme: 'canyon', niveau: 2,
      paths: [[[-60, 360], [200, 360], [200, 120], [600, 120], [600, 360], [400, 360], [400, 600], [840, 600], [840, 200], [1080, 200], [1080, 480], [1200, 480]]],
      rocks: [[90, 200, 44, 'arbres'], [400, 220, 34, 'rocher'], [720, 420, 40, 'arbres'], [960, 400, 42, 'eau'], [1180, 100, 46, 'arbres'], [1000, 660, 38, 'rocher'], [200, 520, 40, 'rocher']],
      pads: [[500, 240, 'force'], [960, 300, 'vite'], [300, 480, 'portee']],
    },
    automne: {
      nom: "Spirale d'Automne", theme: 'automne',
      paths: [[[-60, 110], [1100, 110], [1100, 600], [420, 600], [420, 260], [860, 260], [860, 430], [640, 430]]],
      rocks: [[180, 360, 56, 'arbres'], [980, 350, 44, 'eau'], [560, 180, 34, 'rocher'], [1200, 330, 40, 'arbres'], [640, 520, 30, 'rocher'], [90, 210, 34, 'rocher'], [1190, 640, 40, 'arbres']],
      pads: [[760, 350, 'force'], [300, 440, 'vite'], [980, 210, 'portee']],
    },
    banquise: {
      nom: 'Banquise des Deux Portes', theme: 'neige', niveau: 3, money: 80,
      paths: [[[-60, 120], [360, 120], [360, 360], [680, 360], [680, 160], [960, 160], [960, 440], [1190, 440]], [[-60, 560], [360, 560], [360, 360], [680, 360], [680, 160], [960, 160], [960, 440], [1190, 440]]],
      rocks: [[140, 340, 56, 'eau'], [520, 160, 44, 'arbres'], [820, 420, 44, 'rocher'], [1150, 200, 48, 'arbres'], [620, 600, 52, 'eau'], [1080, 620, 44, 'arbres']],
      pads: [[520, 260, 'force'], [820, 280, 'vite'], [230, 230, 'portee']],
    },
    citadelle: {
      nom: "Plateau de l'Orage", hp: 1, theme: 'orage', niveau: 4, money: 120,
      paths: [[[-60, 260], [160, 260], [160, 440], [340, 440], [340, 600], [1000, 600], [1000, 360], [1190, 360]], [[960, -60], [960, 140], [520, 140], [520, 340], [760, 340], [760, 600], [1000, 600], [1000, 360], [1190, 360]]],
      rocks: [[300, 110, 48, 'arbres'], [640, 240, 32, 'rocher'], [550, 480, 40, 'eau'], [1130, 160, 46, 'arbres'], [880, 460, 36, 'rocher'], [1150, 560, 40, 'arbres'], [90, 110, 38, 'rocher']],
      pads: [[640, 440, 'force'], [1100, 480, 'vite'], [250, 340, 'portee']],
    },
    volcan: {
      nom: 'Cœur du Volcan', hp: 1.07, theme: 'volcan', money: 140,
      paths: [[[-60, 200], [300, 200], [300, 480], [620, 480], [620, 200], [940, 200], [940, 420], [1180, 420]], [[1060, 780], [1060, 600], [440, 600], [440, 330], [780, 330], [780, 200], [940, 200], [940, 420], [1180, 420]]],
      rocks: [[130, 380, 50, 'eau'], [1160, 180, 46, 'arbres'], [860, 480, 30, 'rocher'], [500, 90, 40, 'eau'], [1190, 620, 40, 'rocher'], [180, 570, 38, 'arbres'], [130, 80, 38, 'arbres']],
      pads: [[700, 400, 'force'], [860, 300, 'vite'], [220, 330, 'portee']],
    },
  };

  // The player's spells. cd: seconds of battle before the next use. Damage grows with the wave like health does.
  TD.SPELLS = {
    meteore: { nom: 'Météorite', txt: 'Touche la carte : gros dégâts, tous éléments', cd: 32, aim: true, r: 105, dmg: 85 },
    sablier: { nom: 'Sablier', txt: 'Ralentit tous les ennemis', cd: 45, slow: 0.55, for: 5 },
    surcharge: { nom: 'Surcharge', txt: 'Toutes les tours tirent plus vite', cd: 55, x: 1.7, for: 7 },
  };

  // Lasting upgrades, one star a level, three levels each; stars come from wins. v: gain per level.
  TD.TALENTS = {
    bourse: { nom: 'Bourse', txt: 'pièces au départ', v: 30, u: '+' },
    remparts: { nom: 'Remparts', txt: 'vies au départ', v: 5, u: '+' },
    arsenal: { nom: 'Arsenal', txt: 'sur le prix des tours', v: 0.03, u: '-%' },
    grimoire: { nom: 'Grimoire', txt: "sur l'attente des sorts", v: 0.08, u: '-%' },
    alchimie: { nom: 'Alchimie', txt: 'sur les réactions', v: 0.1, u: '+%' },
    butin: { nom: 'Butin', txt: 'pièces par ennemi', v: 0.03, u: '+%' },
  };

  // hp: enemy health, lives: at the start, stars: earned by a win.
  TD.DIFFS = {
    facile: { nom: 'Facile', hp: 0.72, lives: 100, stars: 1 },
    normal: { nom: 'Normal', hp: 1, lives: 60, stars: 2 },
    difficile: { nom: 'Difficile', hp: 1, lives: 30, stars: 3 },
    cauchemar: { nom: 'Cauchemar', hp: 1.4, lives: 20, stars: 3, crown: true }, // opens on a map once it is won on Difficile
  };

  // Rules of the daily challenge: one that hurts, one that spices. Read by Sim through its mods.
  TD.MODS = {
    presses: { nom: 'Pressés', txt: 'Ennemis 20 % plus rapides', dur: true, speed: 1.2 },
    blindes: { nom: 'Boucliers', txt: 'Les petits ennemis ont un bouclier', dur: true, shield: 0.35 },
    fragile: { nom: 'Cristal fragile', txt: '20 vies seulement', dur: true, lives: 20 },
    orage: { nom: 'Orage', txt: 'La foudre paralyse une tour toutes les 8 s', dur: true, bolt: 8 },
    embargo: { nom: 'Embargo', txt: 'Les tours de zone coûtent 40 % plus cher', dur: true, zone: 1.4 },
    ruee: { nom: "Ruée vers l'or", txt: 'Quatre ennemis dorés par vague', gold: 4 },
    alambic: { nom: 'Alambic', txt: 'Réactions trois fois plus fortes', react: 3 },
    archimage: { nom: 'Archimage', txt: 'Sorts prêts deux fois plus vite', cd: 0.5 },
    chantier: { nom: 'Grand chantier', txt: 'Améliorations 25 % moins chères', up: 0.75 },
  };
  TD.DAY_WAVES = 20;
  /** The challenge of a date (YYYY-MM-DD): the same for everyone, without any server. */
  TD.daily = date => {
    let h = 2166136261; for (const c of date) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const pick = a => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return a[h % a.length]; };
    const ids = Object.keys(TD.MODS); return { date, map: pick(Object.keys(TD.MAPS)), mods: [pick(ids.filter(k => TD.MODS[k].dur)), pick(ids.filter(k => !TD.MODS[k].dur))], rot: pick([0, 1, 2, 3]), seed: h || 1 };
  };

  // Each wave: groups of [enemy, count, gap between spawns, delay before the first].
  TD.WAVES = [
    [['braisillon', 8, 1.0, 0]],
    [['braisillon', 14, 0.75, 0]],
    [['braisillon', 10, 0.8, 0], ['givrelin', 5, 1.1, 5]],
    [['givrelin', 15, 0.75, 0]],
    [['golem', 2, 4, 0], ['braisillon', 12, 0.6, 3]],
    [['sylphe', 14, 0.8, 0]],
    [['givrelin', 14, 0.6, 0], ['raieglace', 4, 1.8, 5]],
    [['etincelle', 16, 0.7, 0]],
    [['mammouth', 3, 3.5, 0], ['givrelin', 12, 0.6, 3]],
    [['phenix', 1, 1, 0], ['golem', 2, 4, 5], ['braisillon', 14, 0.5, 8]],
    [['djinn', 3, 3.5, 0], ['sylphe', 10, 0.55, 2], ['raievent', 5, 1.5, 7]],
    [['etincelle', 18, 0.55, 0], ['raiefeu', 6, 1.4, 5]],
    [['titan', 2, 5, 0], ['etincelle', 14, 0.6, 2]],
    [['pagure', 5, 2.6, 0], ['sylphe', 18, 0.5, 5]],
    [['braisillon', 10, 0.5, 0], ['givrelin', 10, 0.5, 4], ['sylphe', 10, 0.5, 8], ['etincelle', 10, 0.5, 12]],
    [['carabe', 6, 2.2, 0], ['djinn', 3, 3, 5], ['golem', 3, 3, 6]],
    [['etincelle', 24, 0.4, 0], ['raiefoudre', 8, 1.1, 5]],
    [['givrelin', 28, 0.4, 0], ['mammouth', 5, 2.4, 6]],
    [['titan', 4, 3.4, 0], ['pagure', 6, 2, 6]],
    [['leviathan', 1, 1, 0], ['mammouth', 4, 3.5, 4], ['givrelin', 18, 0.45, 8]],
    [['sylphe', 28, 0.35, 0], ['djinn', 4, 2.8, 4], ['raievent', 9, 1, 8]],
    [['golem', 8, 1.8, 0], ['pagure', 7, 1.8, 3], ['braisillon', 24, 0.35, 6]],
    [['mammouth', 7, 2.2, 0], ['titan', 3, 3, 5], ['raieglace', 10, 0.9, 8]],
    [['braisillon', 40, 0.28, 0], ['etincelle', 28, 0.35, 5]],
    [['manta', 1, 1, 0], ['djinn', 5, 2.2, 3], ['carabe', 6, 2, 8], ['sylphe', 20, 0.4, 6]],
    [['titan', 8, 2.3, 0], ['raiefoudre', 12, 0.8, 6]],
    [['mammouth', 9, 1.8, 0], ['pagure', 10, 1.5, 4], ['golem', 5, 2.4, 6]],
    [['golem', 5, 2, 0], ['mammouth', 5, 2, 3], ['djinn', 5, 2, 6], ['titan', 5, 2, 9], ['carabe', 6, 1.6, 12]],
    [['braisillon', 26, 0.3, 0], ['givrelin', 26, 0.3, 4], ['sylphe', 26, 0.3, 8], ['etincelle', 26, 0.3, 12], ...['raiefeu', 'raieglace', 'raievent', 'raiefoudre'].map((k, i) => [k, 4, 0.9, 6 + i * 4])],
    [['avatar', 1, 1, 0], ['titan', 3, 4, 4], ['golem', 4, 3, 8], ['mammouth', 3, 4, 12], ['djinn', 3, 4, 16]],
  ];
})(globalThis);
