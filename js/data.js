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
    // Four with a trick, one per element. burrow: out of reach for a while. cover: takes the rapid shots meant for small allies around.
    // steal: takes coins, not lives. twin: they come in pairs; the one that falls gets up again unless the other falls too.
    taupe: { nom: 'Taupe de braise', el: 'feu', hp: 70, speed: 60, reward: 14, lives: 2, r: 22, special: true, burrow: { every: 3.4, for: 2, x: 1.25 }, txt: 'Passe sous terre : rien ne la touche tant qu’elle creuse' },
    tortue: { nom: 'Tortue des neiges', el: 'glace', hp: 165, speed: 42, reward: 24, lives: 4, r: 29, special: true, cover: { r: 95 }, txt: 'Sa bulle prend les tirs rapides à la place des petits autour' },
    voleur: { nom: 'Chapardeur', el: 'vent', hp: 52, speed: 116, reward: 20, lives: 0, r: 20, special: true, steal: 40, txt: 'Ne touche pas au cristal : il file avec tes pièces' },
    jumeau: { nom: 'Jumeau d’orage', el: 'foudre', hp: 56, speed: 72, reward: 11, lives: 2, r: 20, special: true, twin: { for: 3.2, part: 0.5 }, txt: 'Par deux : si un seul tombe, il se relève' },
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
  TD.KINDS = Object.keys(TD.ENEMIES).filter(k => !TD.ENEMIES[k].boss && !TD.ENEMIES[k].shell && !TD.ENEMIES[k].fly && !TD.ENEMIES[k].special); // the eight base kinds
  TD.SPECIALS = Object.keys(TD.ENEMIES).filter(k => TD.ENEMIES[k].special); // in the order of the elements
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
  // What each type of tower is for, as damage multipliers. Rapid: bosses, flyers. Area: crowds and armoured giants
  // (config armor halves rapid shots on those). all: every enemy; boss: on top of it.
  // The report after a wave. weak: a tower did less than this share of what its price promised, next to the other towers of its
  // element. near: road in range, as a share of a road passing right by. twice: poor waves in a row before the game says so.
  TD.REPORT = { weak: 0.25, near: 0.55, twice: 2 };
  // How a place is rated while a tower is held over it: road in range against the other places of the map (shares of them it must beat).
  TD.VIEW = { good: 0.45, great: 0.8, step: 40 };
  TD.ROLES = { rapide: { all: 1.45, boss: 1.8 }, zone: { all: 0.95, boss: 0.5 } };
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
  // Guardians: one a game, free, placed like a tower. They hurt every element alike, gain levels as the waves pass,
  // and may be moved between two waves. type choc: strikes the ground around. stars: stars won in all before they join.
  // sky: multiplier against flyers. aura: towers this close fire auraX faster. coins: at the end of a wave, then more a level.
  // power: x is a share of a normal blow; cd in seconds.
  TD.HEROES = {
    rocco: { nom: 'Rocco', titre: 'Ours de pierre', hero: true, type: 'choc', stars: 0, dmg: 8, rate: 0.8, range: 122, txt: 'Frappe le sol : tout ce qui marche autour prend le coup', power: { nom: 'Séisme', txt: 'Assomme tout le monde autour', cd: 32, r: 260, x: 4, stun: 2.2 } },
    mira: { nom: 'Mira', titre: 'Renarde archère', hero: true, type: 'rapide', stars: 4, dmg: 7, rate: 1.5, range: 235, speed: 900, sky: 2, txt: 'Tire de très loin, deux fois plus fort sur les volants', power: { nom: 'Volée de flèches', txt: "12 flèches sur les ennemis les plus avancés", cd: 28, n: 12, x: 4 } },
    ulule: { nom: 'Ulule', titre: 'Chouette des vents', hero: true, type: 'rapide', stars: 9, dmg: 5.5, rate: 1.2, range: 175, speed: 560, slow: 0.25, slowT: 1.4, aura: 150, auraX: 1.12, txt: 'Ralentit, et les tours proches tirent 12 % plus vite', power: { nom: 'Grand vent', txt: 'Repousse tous les ennemis', cd: 36, push: 170, slow: 0.4, for: 3 } },
    pepin: { nom: 'Pépin', titre: 'Écureuil alchimiste', hero: true, type: 'zone', stars: 14, dmg: 13.5, rate: 0.55, range: 205, splash: 70, fly: 0.6, coins: [6, 3], txt: 'Lance des fioles et rapporte des pièces à chaque vague', power: { nom: "Pluie d'or", txt: 'Les ennemis rapportent double', cd: 42, x: 2, for: 9 } },
    lilou: { nom: 'Lilou', titre: 'Loutre aux bulles', hero: true, type: 'rapide', stars: 18, dmg: 4.5, rate: 1, range: 195, speed: 430, splash: 46, foam: 1.2, foamT: 3, txt: 'Ses bulles savonnent : toutes les tours font 20 % de dégâts en plus', power: { nom: 'Grandes bulles', txt: 'Enferme les 6 ennemis de tête, puis tout éclate', cd: 34, bub: 6, for: 2.6, pop: 80, x: 4 } },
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
  // What each world does of its own, answered with a tap on the map. from: first wave. every, life, for, warn, hold: seconds.
  // Damage is for wave 1 and grows like health. rest: waves before the boulder is back. gain: coins by age of a pumpkin, in waves.
  TD.EVENTS = {
    papillon: { nom: "Papillon d'or", txt: "touche-le avant qu'il s'envole, il laisse des pièces", from: 1, every: 19, speed: 105, coins: 16, step: 1.2, r: 78 },
    rocher: { nom: 'Rocher perché', txt: 'touche-le pendant une vague, il dévale tout le chemin', first: 2, rest: 3, speed: 330, dmg: 70, push: 45, r: 42 },
    potiron: { nom: 'Potirons', txt: 'ils grossissent à chaque vague, touche-les bien mûrs, avant la vague de trop', gain: [0, 8, 20, 42], start: [2, 1, 0] },
    blizzard: { nom: 'Blizzard', txt: 'une tour gèle, touche-la trois fois pour briser la glace', from: 3, every: 14, taps: 3, for: 8 },
    foudre: { nom: 'Coup de foudre', txt: 'la foudre va charger une tour, touche celle que tu préfères', from: 2, every: 16, warn: 3.2, for: 8, x: 1.8 },
    tourbillon: { nom: 'Tourbillon', txt: 'touche-le pendant une vague, il aspire et retient tout le monde, sauf les boss', first: 2, rest: 2, hold: 4, r: 235, pull: 210 },
    eruption: { nom: 'Cratère', txt: 'plein, il pleut du feu si tu le touches ; sinon il crache sur tes tours', need: 52, hold: 12, bombs: 6, dmg: 44, r: 82, hits: 3, stun: 4 },
  };
  TD.SKY = 52;       // how high a flyer is drawn above the ground
  TD.TOWER_R = 27;   // footprint
  TD.PATH_HALF = 32; // half the road's width

  // paths: control points, right angles, rounded by Road. rocks: [x, y, r, kind] where nothing can be built.
  // event: [kind, points on the map], the world's own (TD.EVENTS). rot: turns the wheel of the waves, so that each world opens on another element.
  // pads: [x, y, kind], old stone bases that strengthen the tower standing on them.
  TD.PADS = {
    force: { nom: 'Socle de force', txt: '+50 % de dégâts', dmg: 1.5, c: '#f0702a' },
    vite: { nom: 'Socle de vent', txt: '+40 % de cadence', rate: 1.4, c: '#48c878' },
    portee: { nom: 'Socle de vue', txt: '+40 % de portée', range: 1.4, c: '#4c8cec' },
  };
  TD.MAPS = {
    prairie: {
      nom: 'Prairie des Quatre Vents', hp: 1.06, size: [920, 600], // the first map is the gentlest; size: smaller than the others, so everything shows bigger
      paths: [[[-60, 130], [300, 130], [300, 310], [110, 310], [110, 490], [510, 490], [510, 190], [750, 190], [750, 430], [835, 430]]],
      // kind: arbres | rocher | eau
      rocks: [[410, 70, 36, 'arbres'], [635, 480, 46, 'eau'], [860, 80, 42, 'arbres'], [630, 72, 30, 'rocher'], [48, 225, 30, 'arbres'], [860, 550, 34, 'arbres']],
      pads: [[410, 330, 'force'], [630, 320, 'vite'], [210, 400, 'portee']], event: ['papillon', []],
    },
    canyon: {
      nom: 'Canyon Brûlant', hp: 1.12, theme: 'canyon', niveau: 2, size: [1000, 620],
      paths: [[[-60, 330], [160, 330], [160, 120], [480, 120], [480, 320], [320, 320], [320, 510], [680, 510], [680, 170], [860, 170], [860, 400], [915, 400]]],
      rocks: [[75, 200, 30, 'arbres'], [270, 215, 26, 'rocher'], [585, 330, 34, 'arbres'], [770, 440, 40, 'eau'], [590, 75, 30, 'arbres'], [950, 120, 34, 'arbres'], [900, 560, 32, 'rocher'], [110, 510, 34, 'rocher']],
      pads: [[395, 215, 'force'], [544, 386, 'vite'], [235, 420, 'portee']], event: ['rocher', [[770, 106]]],
    },
    automne: {
      nom: "Spirale d'Automne", hp: 1, theme: 'automne', size: [980, 620],
      paths: [[[-60, 110], [880, 110], [880, 520], [330, 520], [330, 245], [700, 245], [700, 385], [530, 385]]],
      rocks: [[130, 330, 44, 'arbres'], [790, 330, 38, 'eau'], [430, 440, 24, 'rocher'], [75, 200, 26, 'rocher'], [150, 520, 38, 'arbres'], [600, 585, 26, 'rocher'], [240, 200, 28, 'arbres'], [945, 330, 26, 'arbres']],
      pads: [[610, 315, 'force'], [460, 358, 'vite'], [790, 180, 'portee']], rot: 2, event: ['potiron', [[270, 580], [400, 315], [560, 185]]],
    },
    banquise: {
      nom: 'Banquise des Deux Portes', hp: 1, theme: 'neige', niveau: 3, money: 120, size: [1000, 620],
      paths: [[[-60, 110], [290, 110], [290, 320], [560, 320], [560, 110], [790, 110], [790, 450], [910, 450]], [[-60, 520], [290, 520], [290, 320], [560, 320], [560, 110], [790, 110], [790, 450], [910, 450]]],
      rocks: [[110, 315, 46, 'eau'], [425, 100, 34, 'arbres'], [675, 400, 34, 'rocher'], [920, 230, 38, 'arbres'], [470, 480, 46, 'eau'], [640, 560, 34, 'arbres'], [180, 420, 26, 'arbres']],
      pads: [[425, 220, 'force'], [675, 220, 'vite'], [236, 302, 'portee']], rot: 1, event: ['blizzard', []],
    },
    citadelle: {
      nom: "Plateau de l'Orage", hp: 0.94, theme: 'orage', niveau: 4, money: 120, size: [1000, 640],
      paths: [[[-60, 230], [130, 230], [130, 390], [290, 390], [290, 540], [800, 540], [800, 330], [910, 330]], [[770, -60], [770, 130], [420, 130], [420, 300], [620, 300], [620, 540], [800, 540], [800, 330], [910, 330]]],
      rocks: [[240, 100, 36, 'arbres'], [520, 215, 26, 'rocher'], [420, 420, 34, 'eau'], [920, 130, 36, 'arbres'], [710, 420, 28, 'rocher'], [930, 560, 34, 'arbres'], [75, 100, 30, 'rocher'], [120, 540, 36, 'arbres']],
      pads: [[530, 420, 'force'], [740, 470, 'vite'], [320, 330, 'portee']], rot: 3, event: ['foudre', []],
    },
    volcan: {
      nom: 'Cœur du Volcan', hp: 1.08, theme: 'volcan', money: 140, size: [1000, 640],
      paths: [[[-60, 170], [240, 170], [240, 410], [500, 410], [500, 170], [760, 170], [760, 360], [905, 360]], [[860, 700], [860, 520], [350, 520], [350, 285], [630, 285], [630, 170], [760, 170], [760, 360], [905, 360]]],
      rocks: [[85, 320, 40, 'eau'], [930, 180, 36, 'arbres'], [690, 445, 26, 'rocher'], [370, 80, 34, 'eau'], [945, 530, 28, 'rocher'], [140, 500, 34, 'arbres'], [85, 75, 30, 'arbres']],
      pads: [[600, 400, 'force'], [695, 260, 'vite'], [320, 246, 'portee']], event: ['eruption', [[85, 320]]],
    },
    lagon: { // the road crosses itself; the whirlpool sits on the crossing
      nom: 'Jardins Engloutis', hp: 1.1, theme: 'mer', money: 120, size: [1000, 640],
      paths: [[[-60, 130], [420, 130], [420, 500], [160, 500], [160, 310], [760, 310], [760, 130], [900, 130], [900, 440]]],
      rocks: [[590, 110, 36, 'arbres'], [60, 260, 34, 'arbres'], [290, 590, 26, 'rocher'], [610, 520, 48, 'eau'], [770, 470, 36, 'arbres'], [960, 250, 24, 'rocher'], [60, 480, 30, 'arbres'], [510, 215, 24, 'rocher'], [930, 575, 28, 'arbres'], [470, 590, 24, 'arbres']],
      pads: [[290, 220, 'force'], [544, 246, 'vite'], [560, 405, 'portee']], rot: 1, event: ['tourbillon', [[420, 310]]],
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
    facile: { nom: 'Facile', hp: 0.68, lives: 100, stars: 1 },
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
  // A quick game: fifteen of the thirty waves, with every boss and every enemy. waves: which ones; hp, reward, xp: against the usual ones; start: coins more; gift: a gift every so many waves; fierce: waves with a bet
  TD.QUICK = { waves: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 26, 29, 30], hp: 0.8, late: 0.5, reward: 1.5, start: 100, xp: 1.8, gift: 3, fierce: [4, 6, 8, 11, 13] };
  TD.DAY_WAVES = 20;
  // The daily challenge adds armoured giants to its waves, so rapid towers alone cannot win it. The element follows the wave's own.
  // The shape of a game: some waves hit harder than the curve, so that the middle has its scares, and the end breathes a little.
  TD.PEAKS = { 10: 1.5, 15: 1.3, 18: 1.2, 20: 1.5, 23: 1.15, 27: 0.95, 28: 0.88, 30: 0.92 };
  // A bet offered before some waves: hardier enemies, and a prize when no life is lost. coins: fixed part, and part by wave. wait: extra seconds to decide when waves start by themselves.
  TD.FIERCE = { waves: [7, 9, 12, 14, 17, 19, 22, 24], hp: 2, coins: [60, 14], wait: 3 };
  // The crystal's gifts: every few waves, three are drawn and one is kept for the whole game (not in the daily challenge).
  // Fields multiply: dmg, rate, range, splash (towers of a fam or type, or the guardian), coins, react, cd, up. now: coins by wave, or lives, at once.
  TD.GIFT = { every: 5, show: 3, hp: 0.045, most: 5 }; // hp: how much hardier enemies get for each gift offered so far, at most that many times
  TD.GIFTS = {
    source: { nom: 'Source vive', txt: 'Tours contre le feu : 25 % de dégâts en plus', fam: 'feu', dmg: 1.25 },
    braise: { nom: 'Braise ardente', txt: 'Tours contre la glace : 25 % de dégâts en plus', fam: 'glace', dmg: 1.25 },
    roche: { nom: 'Roche dure', txt: 'Tours contre le vent : 25 % de dégâts en plus', fam: 'vent', dmg: 1.25 },
    isolant: { nom: 'Gros isolant', txt: 'Tours contre la foudre : 25 % de dégâts en plus', fam: 'foudre', dmg: 1.25 },
    cadence: { nom: 'Mains lestes', txt: 'Les tours rapides tirent 15 % plus vite', type: 'rapide', rate: 1.15, pic: 'rapide' },
    souffle: { nom: 'Gros boum', txt: 'Les tours de zone frappent 18 % plus large', type: 'zone', splash: 1.18, pic: 'zone' },
    vue: { nom: 'Longue-vue', txt: 'Toutes les tours voient 10 % plus loin', range: 1.1, pic: 'target' },
    outils: { nom: 'Bons outils', txt: 'Améliorations 10 % moins chères', up: 0.9, pic: 'up' },
    poches: { nom: 'Poches pleines', txt: 'Les ennemis donnent 15 % de pièces en plus', coins: 1.15, pic: 'sac' },
    coffre: { nom: 'Coffre au trésor', now: { coins: 40 }, pic: 'coin' },
    eclat: { nom: 'Éclat de vie', now: { lives: 15 }, pic: 'heart' },
    potion: { nom: 'Potion vive', txt: 'Réactions 35 % plus fortes', react: 1.35, pic: 'fiole' },
    grimoire: { nom: 'Vieux grimoire', txt: 'Sorts et pouvoir prêts 20 % plus vite', cd: 0.8, pic: 'livre' },
    ami: { nom: 'Fier compagnon', txt: 'Ton gardien fait 50 % de dégâts en plus', hero: true, dmg: 1.5 },
  };
  TD.DAY_GIANTS = { from: 4, every: 1, n: 1, per: 5, gap: 2.4, delay: 4 };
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
    [['sylphe', 13, 0.8, 0], ['voleur', 1, 1, 7]],
    [['givrelin', 14, 0.6, 0], ['raieglace', 4, 1.8, 5]],
    [['etincelle', 10, 0.8, 0], ['jumeau', 4, 0.5, 5]],
    [['mammouth', 3, 3.5, 0], ['givrelin', 12, 0.6, 3]],
    [['phenix', 1, 1, 0], ['golem', 2, 4, 5], ['braisillon', 14, 0.5, 8]],
    [['djinn', 3, 3.5, 0], ['sylphe', 10, 0.55, 2], ['raievent', 5, 1.5, 7]],
    [['etincelle', 14, 0.55, 0], ['taupe', 4, 1.5, 3], ['raiefeu', 5, 1.4, 6]],
    [['titan', 2, 5, 0], ['tortue', 1, 1, 3], ['etincelle', 14, 0.6, 2]],
    [['pagure', 5, 2.6, 0], ['sylphe', 16, 0.5, 5], ['voleur', 2, 2.5, 7]],
    [['braisillon', 10, 0.5, 0], ['givrelin', 10, 0.5, 4], ['sylphe', 10, 0.5, 8], ['etincelle', 10, 0.5, 12]],
    [['carabe', 6, 2.2, 0], ['djinn', 3, 3, 5], ['golem', 3, 3, 6]],
    [['etincelle', 14, 0.45, 0], ['jumeau', 8, 0.5, 4], ['raiefoudre', 8, 1.1, 5]],
    [['givrelin', 24, 0.42, 0], ['tortue', 3, 3, 2], ['mammouth', 4, 2.6, 7]],
    [['titan', 4, 3.4, 0], ['pagure', 6, 2, 6]],
    [['leviathan', 1, 1, 0], ['mammouth', 4, 3.5, 4], ['givrelin', 18, 0.45, 8]],
    [['sylphe', 24, 0.38, 0], ['voleur', 3, 2, 3], ['djinn', 4, 2.8, 4], ['raievent', 8, 1, 8]],
    [['golem', 7, 1.9, 0], ['pagure', 6, 1.9, 3], ['taupe', 9, 0.9, 5], ['braisillon', 16, 0.4, 7]],
    [['mammouth', 7, 2.2, 0], ['titan', 3, 3, 5], ['raieglace', 10, 0.9, 8]],
    [['braisillon', 32, 0.32, 0], ['tortue', 4, 2.4, 2], ['etincelle', 24, 0.38, 5]],
    [['manta', 1, 1, 0], ['djinn', 5, 2.2, 3], ['carabe', 6, 2, 8], ['sylphe', 20, 0.4, 6]],
    [['titan', 7, 2.4, 0], ['jumeau', 12, 0.5, 4], ['raiefoudre', 11, 0.8, 7]],
    [['mammouth', 8, 1.9, 0], ['taupe', 8, 1, 3], ['pagure', 9, 1.6, 4], ['golem', 5, 2.4, 6], ['voleur', 3, 2.5, 10]],
    [['golem', 5, 2, 0], ['mammouth', 5, 2, 3], ['djinn', 5, 2, 6], ['titan', 5, 2, 9], ['carabe', 6, 1.6, 12]],
    [['braisillon', 26, 0.3, 0], ['givrelin', 26, 0.3, 4], ['sylphe', 26, 0.3, 8], ['etincelle', 26, 0.3, 12], ...['raiefeu', 'raieglace', 'raievent', 'raiefoudre'].map((k, i) => [k, 4, 0.9, 6 + i * 4])],
    [['avatar', 1, 1, 0], ['titan', 3, 4, 4], ['golem', 4, 3, 8], ['mammouth', 3, 4, 12], ['djinn', 3, 4, 16]],
  ];
})(globalThis);
