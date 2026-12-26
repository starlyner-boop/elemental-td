// PROTOTYPE - NOT FOR PRODUCTION
// The war theme: which look the game wears, and the names its creatures take in it. No drawing here: guerre-ui.js and guerre-3d.js
// do that. A heroic fantasy of stone, gold and timber, all of it drawn for this game; the rules never change with the look.
(function (root) {
  const TD = root.TD;
  /** The two looks, by the name a save keeps. */
  TD.LOOKBOOK = { guerre: 'Guerre', classique: 'Classique' };
  /** The look to start in: the address, then the player's choice, then war. */
  TD.pickTheme = (asked, saved) => TD.LOOKBOOK[asked] ? asked : TD.LOOKBOOK[saved] ? saved : 'guerre';
  const NAMES = {
    braisillon: ['Pillard de braise'], golem: ['Golem de magma', 'Blindé, se brise en 3 Pillards'], givrelin: ['Loup des neiges', 'Charge par longs bonds'], mammouth: ['Mammouth de guerre'],
    sylphe: ['Harpie des vents'], etincelle: ["Gobelin d'orage"], titan: ["Ogre d'orage"], tortue: ['Tortue de siège'], jumeau: ['Revenant d’orage'],
    raiefeu: ['Drake de braise'], raieglace: ['Drake de givre'], raievent: ['Drake des vents'], raiefoudre: ["Drake d'orage"], manta: ['Reine des drakes'],
  };
  // Texts elsewhere that speak of a creature by its other name
  const WORDS = { 'Raies': 'Drakes', 'Des Braisillons de Feu arrivent. Lance la vague !': 'Des Pillards de Feu arrivent. Lance la vague !', 'Fais tomber vingt paires de jumeaux': 'Fais tomber vingt paires de Revenants' };
  /** Gives the creatures their war names. Called once, before the language is set. */
  TD.warNames = () => {
    for (const k in NAMES) { const [nom, txt] = NAMES[k]; TD.ENEMIES[k].nom = nom; if (txt) TD.ENEMIES[k].txt = txt; }
    for (const k in TD.FEATS) if (WORDS[TD.FEATS[k].txt]) TD.FEATS[k].txt = WORDS[TD.FEATS[k].txt];
    const tr = TD.tr; TD.tr = s => tr(WORDS[s] || s);
  };
  if (typeof document === 'undefined') return;
  let set = null; try { set = JSON.parse(localStorage.getItem('elemental-td-1')).set; } catch { /* first visit */ } const q = new URLSearchParams(location.search);
  TD.theme = TD.pickTheme(q.get('theme'), set && set.theme); TD.war = TD.theme === 'guerre';
  /** The solid world is what wears the new creatures: the flat view keeps its own, and their names. */
  TD.war3 = TD.war && (q.get('view') || set && set.image) !== '2d' && typeof WebGL2RenderingContext !== 'undefined';
  if (TD.war) document.body.classList.add('war'); if (TD.war3) TD.warNames();
})(globalThis);
