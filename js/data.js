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
    golem: { nom: 'Golem de magma', el: 'feu', hp: 190, speed: 40, reward: 22, lives: 5, r: 32, split: { k: 'braisillon', n: 3 }, txt: "Se brise en 3 Braisillons" },
    givrelin: { nom: 'Givrelin', el: 'glace', hp: 28, speed: 74, reward: 6, lives: 1, r: 18, dash: { every: 3.2, for: 0.9, x: 2.3 }, txt: "Fait de longues glissades" },
    mammouth: { nom: 'Mammouth de givre', el: 'glace', hp: 230, speed: 42, reward: 24, lives: 5, r: 34, shield: 0.35, txt: "Sa glace encaisse d'abord" },
    sylphe: { nom: 'Sylphe', el: 'vent', hp: 24, speed: 98, reward: 6, lives: 1, r: 17, dodge: 0.35, txt: "Esquive des tirs rapides" },
    djinn: { nom: 'Djinn cyclone', el: 'vent', hp: 170, speed: 48, reward: 24, lives: 5, r: 30, heal: { every: 2.5, r: 130, part: 0.09, x: 1.3, for: 1.2 }, txt: "Soigne et pousse ses alliés" },
    etincelle: { nom: 'Étincelle', el: 'foudre', hp: 26, speed: 78, reward: 6, lives: 1, r: 16, blink: { every: 2.4, d: 85 }, txt: "Se téléporte par petits bonds" },
    titan: { nom: "Titan d'orage", el: 'foudre', hp: 260, speed: 36, reward: 28, lives: 6, r: 35, shock: { every: 5, r: 210, for: 2.4 }, txt: "Paralyse la tour la plus proche" },
    // Bosses. rebirth: comes back once with that share of health. phases: changes element as it weakens.
    phenix: { nom: 'Phénix de cendre', el: 'feu', hp: 760, speed: 34, reward: 180, lives: 15, r: 46, boss: true, rebirth: 0.5, split: { k: 'braisillon', n: 6 }, txt: 'Renaît une fois de ses cendres' },
    leviathan: { nom: 'Léviathan de givre', el: 'glace', hp: 1050, speed: 29, reward: 260, lives: 20, r: 48, boss: true, shield: 0.3, reshield: 9, shock: { every: 6, r: 240, for: 2.6, n: 2 }, txt: 'Son bouclier repousse, il gèle deux tours' },
    avatar: { nom: 'Avatar des tempêtes', el: 'feu', hp: 1650, speed: 26, reward: 500, lives: 40, r: 50, boss: true, phases: ['feu', 'glace', 'vent', 'foudre'], heal: { every: 4, r: 200, part: 0.12, x: 1.3, for: 1.5 }, txt: "Change d'élément à chaque quart de vie" },
  };
  TD.KINDS = Object.keys(TD.ENEMIES).filter(k => !TD.ENEMIES[k].boss); // the eight kinds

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
  TD.TOWER_R = 27;   // footprint
  TD.PATH_HALF = 32; // half the road's width

  // paths: control points, right angles, rounded by Road. rocks: [x, y, r, kind] where nothing can be built.
  TD.MAPS = {
    prairie: {
      nom: 'Prairie des Quatre Vents',
      paths: [[[-60, 160], [280, 160], [280, 400], [120, 400], [120, 600], [520, 600], [520, 240], [760, 240], [760, 520], [1000, 520], [1000, 200], [1180, 200]]],
      // kind: arbres | rocher | eau
      rocks: [[400, 90, 44, 'arbres'], [640, 420, 46, 'eau'], [1130, 610, 60, 'arbres'], [880, 90, 40, 'rocher'], [60, 270, 40, 'arbres'], [1160, 380, 36, 'rocher'], [650, 90, 38, 'arbres']],
    },
    canyon: {
      nom: 'Canyon Brûlant', theme: 'canyon', niveau: 2,
      paths: [[[-60, 360], [200, 360], [200, 120], [600, 120], [600, 360], [400, 360], [400, 600], [840, 600], [840, 200], [1080, 200], [1080, 480], [1200, 480]]],
      rocks: [[90, 200, 44, 'arbres'], [400, 220, 34, 'rocher'], [720, 420, 40, 'arbres'], [960, 400, 42, 'eau'], [1180, 100, 46, 'arbres'], [1000, 660, 38, 'rocher'], [200, 520, 40, 'rocher']],
    },
    banquise: {
      nom: 'Banquise des Deux Portes', theme: 'neige', niveau: 3, money: 80,
      paths: [[[-60, 120], [360, 120], [360, 360], [680, 360], [680, 160], [960, 160], [960, 440], [1190, 440]], [[-60, 560], [360, 560], [360, 360], [680, 360], [680, 160], [960, 160], [960, 440], [1190, 440]]],
      rocks: [[140, 340, 56, 'eau'], [520, 160, 44, 'arbres'], [820, 420, 44, 'rocher'], [1150, 200, 48, 'arbres'], [620, 600, 52, 'eau'], [1080, 620, 44, 'arbres']],
    },
    citadelle: {
      nom: "Plateau de l'Orage", theme: 'orage', niveau: 4, money: 120,
      paths: [[[-60, 260], [160, 260], [160, 440], [340, 440], [340, 600], [1000, 600], [1000, 360], [1190, 360]], [[960, -60], [960, 140], [520, 140], [520, 340], [760, 340], [760, 600], [1000, 600], [1000, 360], [1190, 360]]],
      rocks: [[300, 110, 48, 'arbres'], [640, 240, 32, 'rocher'], [550, 480, 40, 'eau'], [1130, 160, 46, 'arbres'], [880, 460, 36, 'rocher'], [1150, 560, 40, 'arbres'], [90, 110, 38, 'rocher']],
    },
  };

  // The player's spells. cd: seconds of battle before the next use. Damage grows with the wave like health does.
  TD.SPELLS = {
    meteore: { nom: 'Météorite', txt: 'Touche la carte : gros dégâts, tous éléments', cd: 32, aim: true, r: 105, dmg: 85 },
    sablier: { nom: 'Sablier', txt: 'Ralentit tous les ennemis', cd: 45, slow: 0.55, for: 5 },
    surcharge: { nom: 'Surcharge', txt: 'Toutes les tours tirent plus vite', cd: 55, x: 1.7, for: 7 },
  };

  // hp: enemy health, lives: at the start, stars: earned by a win.
  TD.DIFFS = {
    facile: { nom: 'Facile', hp: 0.72, lives: 100, stars: 1 },
    normal: { nom: 'Normal', hp: 1, lives: 60, stars: 2 },
    difficile: { nom: 'Difficile', hp: 1.18, lives: 30, stars: 3 },
  };

  // Each wave: groups of [enemy, count, gap between spawns, delay before the first].
  TD.WAVES = [
    [['braisillon', 8, 1.0, 0]],
    [['braisillon', 14, 0.75, 0]],
    [['braisillon', 10, 0.8, 0], ['givrelin', 5, 1.1, 5]],
    [['givrelin', 15, 0.75, 0]],
    [['golem', 2, 4, 0], ['braisillon', 12, 0.6, 3]],
    [['sylphe', 14, 0.8, 0]],
    [['givrelin', 14, 0.6, 0], ['sylphe', 9, 0.8, 5]],
    [['etincelle', 16, 0.7, 0]],
    [['mammouth', 3, 3.5, 0], ['givrelin', 12, 0.6, 3]],
    [['phenix', 1, 1, 0], ['golem', 2, 4, 5], ['braisillon', 14, 0.5, 8]],
    [['djinn', 3, 3.5, 0], ['sylphe', 16, 0.55, 2]],
    [['etincelle', 18, 0.55, 0], ['braisillon', 16, 0.5, 5]],
    [['titan', 2, 5, 0], ['etincelle', 14, 0.6, 2]],
    [['mammouth', 5, 2.8, 0], ['sylphe', 18, 0.5, 5]],
    [['braisillon', 10, 0.5, 0], ['givrelin', 10, 0.5, 4], ['sylphe', 10, 0.5, 8], ['etincelle', 10, 0.5, 12]],
    [['golem', 6, 2.2, 0], ['djinn', 4, 3, 5]],
    [['etincelle', 34, 0.35, 0]],
    [['givrelin', 28, 0.4, 0], ['mammouth', 5, 2.4, 6]],
    [['titan', 4, 3.4, 0], ['golem', 5, 2.4, 6]],
    [['leviathan', 1, 1, 0], ['mammouth', 4, 3.5, 4], ['givrelin', 18, 0.45, 8]],
    [['sylphe', 38, 0.32, 0], ['djinn', 5, 2.5, 4]],
    [['golem', 12, 1.6, 0], ['braisillon', 24, 0.35, 6]],
    [['mammouth', 8, 2, 0], ['titan', 4, 3, 5]],
    [['braisillon', 40, 0.28, 0], ['etincelle', 28, 0.35, 5]],
    [['djinn', 9, 1.8, 0], ['sylphe', 34, 0.3, 4]],
    [['titan', 9, 2.2, 0], ['etincelle', 24, 0.35, 6]],
    [['mammouth', 11, 1.7, 0], ['golem', 9, 1.9, 5]],
    [['golem', 5, 2, 0], ['mammouth', 5, 2, 3], ['djinn', 5, 2, 6], ['titan', 5, 2, 9]],
    [['braisillon', 26, 0.3, 0], ['givrelin', 26, 0.3, 4], ['sylphe', 26, 0.3, 8], ['etincelle', 26, 0.3, 12]],
    [['avatar', 1, 1, 0], ['titan', 3, 4, 4], ['golem', 4, 3, 8], ['mammouth', 3, 4, 12], ['djinn', 3, 4, 16]],
  ];
})(globalThis);
