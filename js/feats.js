// PROTOTYPE - NOT FOR PRODUCTION
// The feats (small goals kept from game to game) and the looks they unlock. No page here: the counters are plain numbers.
(function (root) {
  const TD = root.TD, sum = (o, f) => Object.values(o || {}).filter(f).length;
  // n: how much is needed. num: the counter to read, or of: where the saved progress already tells it.
  TD.FEATS = {
    victoire: { nom: 'Première victoire', txt: 'Gagne une carte', n: 1, of: s => sum(s.stars, v => v > 0), pic: 'star' },
    monde: { nom: 'Tour du monde', txt: 'Gagne six cartes', n: 6, of: s => sum(s.stars, v => v > 0), pic: 'flag' },
    dur: { nom: 'Main de fer', txt: 'Gagne deux cartes en Difficile', n: 2, of: s => sum(s.stars, v => v > 2), pic: 'medal' },
    cauchemar: { nom: 'Cauchemar', txt: 'Gagne une carte en Cauchemar', n: 1, of: s => sum(s.crowns, v => v), pic: 'crown' },
    parfait: { nom: 'Cristal intact', txt: 'Gagne une carte sans perdre une vie', n: 1, num: 'parfait', pic: 'heart' },
    jour: { nom: 'Rendez-vous', txt: 'Réussis trois défis du jour', n: 3, of: s => s.medals || 0, pic: 'day' },
    chasse: { nom: 'Trois mille', txt: 'Arrête 3000 ennemis', n: 3000, num: 'kills', pic: 'target' },
    boss: { nom: 'Tombeur de géants', txt: 'Bats dix boss', n: 10, num: 'boss', foe: 'phenix' },
    zoo: { nom: 'Archiviste', txt: 'Croise tous les ennemis', n: 0, of: s => Object.keys(TD.ENEMIES).filter(k => (s.seen || []).includes(k)).length, all: 'ENEMIES', foe: 'tortue' },
    chimie: { nom: 'Chimiste', txt: 'Découvre toutes les réactions', n: 0, of: s => Object.keys(TD.REACTIONS).filter(k => (s.reac || []).includes(k)).length, all: 'REACTIONS', pic: 'fiole' },
    forme: { nom: 'Collection complète', txt: 'Construis les seize évolutions', n: 16, of: s => (s.specs || []).length, pic: 'up' },
    gardien: { nom: 'Vétéran', txt: 'Mène un gardien au niveau 10', n: 1, num: 'gardien', hero: 'rocco' },
    jumeaux: { nom: 'D’un seul coup', txt: 'Fais tomber vingt paires de Binaires', n: 20, num: 'paires', foe: 'jumeau' },
    voleurs: { nom: 'Halte au voleur', txt: 'Arrête trente Pilleurs', n: 30, num: 'voleurs', foe: 'voleur' },
    papillon: { nom: 'Au vol', txt: 'Attrape dix orbes dorés', n: 10, num: 'attrape', prop: 'papillon' },
    rocher: { nom: 'Effet domino', txt: 'Lance dix fois le boulet du Canyon', n: 10, num: 'roule', prop: 'roc' },
    potiron: { nom: 'Ambre', txt: 'Récolte quinze cristaux d’ambre à point', n: 15, num: 'cueille', prop: 'potiron' },
    glace: { nom: 'Brise-glace', txt: 'Libère quinze tours gelées', n: 15, num: 'libre', prop: 'glacon' },
    foudre: { nom: 'Paratonnerre', txt: 'Fais tomber la foudre sur quinze tours', n: 15, num: 'charge', pic: 'surcharge' },
    volcan: { nom: 'Maître du volcan', txt: 'Déclenche huit éruptions', n: 8, num: 'eruption', pic: 'meteore' },
    corsee: { nom: 'Sang-froid', txt: 'Réussis dix vagues corsées', n: 10, num: 'corsee', pic: 'feu' },
    cadeaux: { nom: 'Collectionneur', txt: 'Reçois tous les dons du cristal', n: 0, of: s => Object.keys(TD.GIFTS).filter(k => (s.gifts || []).includes(k)).length, all: 'GIFTS', pic: 'sac' },
    dessin: { nom: 'Architecte', txt: 'Gagne une partie sur une carte dessinée', n: 1, num: 'dessine', pic: 'livre' },
    lagon: { nom: 'Horizon', txt: 'Lance dix fois la Singularité', n: 10, num: 'aspire', prop: 'perle' },
  };
  // How the towers are dressed. The colour of a family never changes: it says what a tower beats. need: feats to have.
  TD.LOOKS = {
    pierre: { nom: 'Acier', need: 0, txt: 'La finition d’origine' },
    jardin: { nom: 'Olive', need: 3, stone: '#5d664c', trim: '#a8c46a', txt: 'Vert de terrain' },
    fete: { nom: 'Céramique', need: 6, stone: '#d9d7d0', trim: '#c2492f', txt: 'Blanc mat et rouge brique' },
    nuit: { nom: 'Cobalt', need: 10, stone: '#27366a', trim: '#86aaff', txt: 'Bleu profond' },
    volcan: { nom: 'Carbone', need: 14, stone: '#22242a', trim: '#e8662a', txt: 'Noir et orange' },
    royal: { nom: 'Or', need: 18, stone: '#7d5f1f', trim: '#ffd87a', txt: 'Pour qui a presque tout fait' },
  };
  // What the guardians wear. The first is theirs from the start; the others come after TD.SUIT_WINS games won with that guardian.
  TD.SUIT_WINS = [0, 1, 3];
  TD.SUITS = Object.fromEntries(['rocco', 'mira', 'ulule', 'pepin', 'lilou'].map(k => [k, [{ nom: 'D’origine' }, { nom: 'Platine' }, { nom: 'Or' }]]));
  /** How many outfits a guardian owns after so many wins. */
  TD.suitsFor = wins => TD.SUIT_WINS.filter(n => (wins || 0) >= n).length;
  /** Counts what just happened in a game. num: the player's counters. Returns true when one moved. */
  TD.tally = (num, ev, sim) => {
    const up = (k, n = 1) => { num[k] = (num[k] || 0) + n; return true; };
    if (ev.k === 'kill') { up('kills'); if (ev.boss) up('boss'); if (ev.foe === 'voleur') up('voleurs'); return true; }
    if (ev.k === 'pair') return up('paires'); if (ev.k === 'fierce') return ev.won ? up('corsee') : false;
    if (ev.k === 'evt' && ['attrape', 'roule', 'cueille', 'libre', 'charge', 'eruption', 'aspire'].includes(ev.what)) return up(ev.what);
    if (ev.k === 'heroUp' && ev.lvl >= 10) return up('gardien');
    if (ev.k === 'win' && sim.map && sim.map.own) return up('dessine'); // a drawn map can be made easy: it counts for nothing else
    if (ev.k === 'win' && !Object.keys(sim.leaks).length) return up('parfait');
    return false;
  };
  /** Where a feat stands in a save: [done so far, needed]. */
  TD.featAt = (id, save) => { const f = TD.FEATS[id], n = f.all ? Object.keys(TD[f.all]).length : f.n; return [Math.min(n, f.of ? f.of(save) : (save.num || {})[f.num] || 0), n]; };
  /** Every feat reached in a save. */
  TD.featsOf = save => Object.keys(TD.FEATS).filter(id => { const [a, n] = TD.featAt(id, save); return a >= n; });
})(globalThis);
