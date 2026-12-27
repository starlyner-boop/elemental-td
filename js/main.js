// PROTOTYPE - NOT FOR PRODUCTION
// Screens, touch, the interface and the loop. Keeps the one-shot starter's check hooks (window.game).
'use strict';
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value });
const STEP = 1 / 60;
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const $ = id => document.getElementById(id), events = [];
{ // the language comes first: names are translated before anything is drawn
  let old = null; try { old = JSON.parse(localStorage.getItem('elemental-td-1')); } catch { /* first visit */ }
  TD.setLang(params.get('lang') || TD.pickLang(old && old.set && old.set.langue, !!old, navigator.language)); document.documentElement.lang = TD.lang;
  document.querySelectorAll('#rotate p').forEach(p => { p.textContent = TD.tr(p.textContent); }); for (const id of ['game', 'b-speed']) $(id).setAttribute('aria-label', TD.tr($(id).getAttribute('aria-label')));
}
const view = makeView(), hit = new Set(), down = new Set();
const ui = { place: null, ghost: null, sel: null, pad: null }; // pad: the free base just touched, whose bonus is written on the board
/** The 3D view, or the flat one on a device without WebGL2, when the player asked for it, or with ?view=2d. */
function makeView() {
  let want = params.get('view'); try { want = want || JSON.parse(localStorage.getItem('elemental-td-1')).set.image; } catch { /* first visit */ }
  if (want !== '2d') try { const v = new TD.View3D($('gl'), $('game'), $('stage')); document.body.classList.add('d3'); v.resize(); TD.towerSprite = (k, f, lvl, spec) => v.towerPic(k, lvl, spec); TD.enemySprite = (k, f, w, st) => v.foePic(k, st); TD.elementSprite = TD.emblem; let lvl = 0; try { const s = JSON.parse(localStorage.getItem('elemental-td-1')); lvl = s.mend ? s.set.level || 0 : 0; } catch { /* first visit */ } v.setLevel(want === 'legere' ? 2 : lvl); return v; } catch (e) { console.warn('2D:', e.message); }
  return new TD.View($('game'));
}
let sim, scene, speed = 1, auto = false, autoT = 0, mapId = 'prairie', diffId = 'facile', day = null, evo = false; // evo: new games are runs of Rogue Evolution

// ---- What stays between games, on the device only
const SAVE = 'elemental-td-1';
const store = Object.assign({ stars: {}, best: {}, run: null, seen: [], reac: [], tal: {}, crowns: {}, day: null, medals: 0, evts: {}, num: {}, specs: [], gifts: [], wins: {}, suits: {}, look: 'pierre' }, (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })());
if (!store.mend) { store.mend = 1; if (store.set) store.set.level = 0; } // a sound fault made the game look slow and lowered its picture for good: start again from the best
store.evo = Object.assign({ run: null, echo: 0, open: [], lab: {}, wake: 0, top: 0, best: 0, wins: 0, runs: 0, tip: 0 }, store.evo);
store.set = Object.assign({ musique: true, sons: true, vibre: true, auto: false, symboles: false, secousses: true, speed: 1 }, store.set);
function persist() { try { localStorage.setItem(SAVE, JSON.stringify(store)); } catch { /* private window: the game still plays */ } }
/** A map opens once wave 15 was reached, or a win earned, on the one before it. */
function open(id) { const ids = Object.keys(TD.MAPS), i = ids.indexOf(id); return i === 0 || store.best[id] > 0 || store.stars[ids[i - 1]] > 0 || (store.best[ids[i - 1]] || 0) >= 15; }
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
/** Today's record on the challenge, a clean one each day. */
function dayLog() { const t = today(); if (!store.day || store.day.date !== t) store.day = { date: t, best: 0, done: false }; return store.day; }
function record() {
  if (sim.rogue) { evoRecord(); return; }
  suitWon = null; const k = sim.heroK; if (sim.over === 'win' && k && !sim.map.own) { const was = TD.suitsFor(store.wins[k]); store.wins[k] = (store.wins[k] || 0) + 1; if (TD.suitsFor(store.wins[k]) > was) suitWon = [k, was]; }
  const had = starsWon(); try { note(); } finally { fresh = Object.keys(TD.HEROES).find(k => TD.HEROES[k].stars > had && joined(k)) || null; }
}
function note() {
  const n = sim.over === 'win' ? sim.wave : sim.wave - 1; store.run = null;
  if (sim.day) { const D = dayLog(); if (D.date === sim.day.date) { D.best = Math.max(D.best, n); if (sim.over === 'win' && !D.done) { D.done = true; store.medals++; } } persist(); return; }
  if (sim.map.own) { store.best[mapId] = Math.max(store.best[mapId] || 0, n); const L = Object.keys(store.best).filter(k => k[0] === 'x'); if (L.length > 12) delete store.best[L.find(k => k !== mapId)]; persist(); return; } // a drawn map brings no star: it could be made too easy
  if (sim.quick) { if (sim.over === 'win') store.stars[mapId] = Math.max(store.stars[mapId] || 0, 1); persist(); return; } // a quick game: one star at most, which opens the next map
  if (sim.over === 'win' && sim.diff.crown) store.crowns[mapId] = true; store.best[mapId] = Math.max(store.best[mapId] || 0, n); if (sim.over === 'win') store.stars[mapId] = Math.max(store.stars[mapId] || 0, sim.diff.stars);
  persist();
}
// ---- Feats and looks (js/feats.js). store.feats: those already announced; won: those of this game
let won = [];
const lookId = () => TD.LOOKS[store.look] && store.feats.length >= TD.LOOKS[store.look].need ? store.look : 'pierre';
if (!store.feats) store.feats = TD.featsOf(store); TD.look = lookId();
setTimeout(dressAll);
function checkFeats() {
  for (const id of TD.featsOf(store)) if (!store.feats.includes(id)) {
    store.feats.push(id); won.push(id); persist(); snd.on({ k: 'feat' }); buzz(30); const L = Object.values(TD.LOOKS).find(l => l.need === store.feats.length);
    tip(`Exploit : ${TD.FEATS[id].nom} !${L && view.three ? ` Finition « ${L.nom} » débloquée` : ''}`, false, 4);
  }
}
/** The feats side of an event of the game. */
function count(ev) {
  if (ev.k === 'upgrade' && ev.spec != null && !ev.top && !store.topTip) { store.topTip = 1; persist(); setTimeout(() => { if (scene === 'play') tip(sim.rogue ? 'La Maîtrise double les dégâts d’une tour, et tu peux la reprendre sans fin' : 'Dernière étape : la Maîtrise double les dégâts d\'une tour, sans prendre de place', false, 5); }, 1800); }
  if (ev.k === 'upgrade' && ev.spec != null && !store.specs.includes(ev.who + ev.spec)) store.specs.push(ev.who + ev.spec);
  if (TD.tally(store.num, ev, sim) || ev.k === 'upgrade' || ev.k === 'wave' || ev.k === 'react') checkFeats();
}
/** A picture for a feat; a tower's picture in a given look. */
function featPic(id) { const f = TD.FEATS[id]; if (f.foe) return TD.enemySprite(f.foe, 0); if (f.hero) return TD.towerSprite(f.hero, 0, 1); if (f.prop) return view.three ? view.propPic(f.prop) : ICONS.star(); return ICONS[f.pic] ? ICONS[f.pic]() : TD.elementSprite(f.pic); }
function lookPic(id) { const was = TD.look; TD.look = id; try { return TD.towerSprite('lance', 0, 3); } finally { TD.look = was; } }
// ---- Outfits of the guardians: owned after some wins together, only drawn in 3D
let suitWon = null; // [guardian, outfit] earned by the game just won
const suitOf = k => Math.min(store.suits[k] || 0, TD.suitsFor(store.wins[k]) - 1);
function dressAll() { if (TD.suit) for (const k in TD.HEROES) TD.suit[k] = suitOf(k); }
function suitPic(k, n) { const was = TD.suit[k]; TD.suit[k] = n; try { return TD.towerSprite(k, 0, 1); } finally { TD.suit[k] = was; } }
function dress(k, n) { store.suits[k] = n; dressAll(); persist(); snd.on({ k: 'heroUp' }); if (sim) buildHero(); view.dirty = true; }
function suitCard() {
  if (!suitWon || !view.three) return null; const [k, n] = suitWon;
  return el('div', { className: 'join' }, icon(suitPic(k, n), 74), el('span', {}, el('b', { textContent: `Nouvelle finition pour ${TD.HEROES[k].nom}` }), el('small', { textContent: TD.SUITS[k][n].nom })), btn('Porter', () => { dress(k, n); suitWon = null; go(scene); }));
}
function wear(id) { store.look = id; TD.look = lookId(); persist(); snd.on({ k: 'heroUp' }); buildShop(); }
/** On the end screens: what this game brought. */
function featCard() {
  if (!won.length) return null; const n = store.feats.length, L = view.three && Object.keys(TD.LOOKS).find(k => TD.LOOKS[k].need > n - won.length && TD.LOOKS[k].need <= n);
  return el('div', { className: 'join' }, ...won.slice(0, 3).map(id => icon(featPic(id), 40)), el('span', {}, el('b', { textContent: won.length > 1 ? `${won.length} exploits` : 'Exploit : ' + TD.FEATS[won[0]].nom }), el('small', { textContent: L ? `Finition « ${TD.LOOKS[L].nom} » débloquée pour tes tours` : won.length > 1 ? won.map(id => TD.FEATS[id].nom).join(', ') : TD.FEATS[won[0]].txt })), L ? btn('Porter', () => { wear(L); const b = [...document.querySelectorAll('.join button')].pop(); if (b) { b.textContent = TD.tr('Portée'); b.disabled = true; } }) : null);
}

/** Keeps the run after each wave, so a call or a closed app never loses a game. */
function keepRun() { if (sim.rogue) { if (!sim.over && sim.saved && sim.kit) store.evo.run = sim.saved; } else store.run = sim.over ? store.run : sim.saved || store.run; store.set.speed = speed; store.set.auto = auto; persist(); }

// ---- Sound and vibration (js/audio.js)
const snd = TD.audio, startAudio = snd.start;
function setMuted(on) { snd.muted = on; snd.apply(); }
addEventListener('tune', () => { snd.apply(); if (sim) sim.refresh(); });
function buzz(ms) { if (store.set.vibre && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); }

// ---- Small helpers
function icon(cv, h, cls = 'ic') { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); c.className = cls; if (h) c.style.height = h + 'px'; return c; }
function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); for (const k of ['textContent', 'ariaLabel', 'title']) if (props[k]) n[k] = TD.tr(props[k]); n.append(...kids.filter(k => k != null).map(TD.tr)); return n; }
const ICONS = TD.ICONS;
const thumbs = {};
let tipT = 0; const tips = []; // long messages wait for one another
function tip(s, bad, sec = 1.6) { if (!bad && sec >= 3 && tipT > 0.5 && tip.long) { if (tips.length < 3) tips.push([s, sec]); return; } tip.long = !bad && sec >= 3; const n = $('tip'); n.textContent = TD.tr(s); n.className = 'on' + (bad ? ' bad' : ''); tipT = sec; if (bad) TD.audio.on({ k: 'no' }); }
/** Tells what the world's event is and what to do, the first two times. */
function hint(what) { const k = sim.evK, n = store.evts[k] || 0; if (n > 1 || !['papillon', 'pret', 'mur', 'gel', 'vise', 'plein'].includes(what) || $('hint').className.includes('on')) return; store.evts[k] = n + 1; persist(); tip(`${sim.evD.nom} : ${sim.evD.txt}`, false, 5); }
const TYPE = { rapide: 'tir rapide', zone: 'tir de zone' };
const WHY = { bord: 'Trop près du bord', chemin: 'Trop près du chemin', tour: "Trop près d'une autre tour", obstacle: 'Un obstacle gêne', avenir: 'Le circuit aura besoin de cette case pour grandir', grandir: 'Prolonge d’abord le circuit' };

/** A tower or a guardian by its name. */
const unit = k => TD.TOWERS[k] || TD.HEROES[k];
/** The guardian chosen for the next games, among those who joined. */
const joined = k => starsWon() >= TD.HEROES[k].stars, heroId = () => TD.HEROES[store.hero] && joined(store.hero) ? store.hero : 'rocco';
/** A guardian's face, cut from its picture. */
function face(k) { const p = TD.towerSprite(k, 0, 1); if (!view.three) return p; const h = Math.round(p.height * 0.56), c = document.createElement('canvas'); c.width = c.height = h; c.getContext('2d').drawImage(p, Math.max(0, (p.width - h) * { lilou: 0.62, rocco: 0.62, mira: 0.72, ulule: 0.6, pepin: 0.86 }[k]), 0, h, h, 0, 0, h, h); return c; }
/** The difficulty picked last; a first game starts on the gentle one. */
const usual = () => TD.DIFFS[store.diff] ? store.diff : Object.keys(store.best).length ? 'normal' : 'facile';
/** Stars won so far, and those not yet placed in a talent. */
const starsWon = () => Object.values(store.stars).reduce((a, b) => a + b, 0) + (store.medals || 0), starsLeft = () => starsWon() - Object.values(store.tal).reduce((a, b) => a + b, 0);
function talentText(k, n) { const T = TD.TALENTS[k], v = T.v * n; return T.u.endsWith('%') ? `${T.u[0]}${Math.round(v * 100)} % ${T.txt}` : `+${v} ${T.txt}`; }

// ---- Shop: one line per element to counter, a rapid tower and an area tower
const cards = {}, badges = {};
function buildShop() {
  $('shop').replaceChildren();
  for (const e in TD.ELEMENTS) {
    const line = el('div', { className: 'el', title: 'Contre ' + TD.ELEMENTS[e].nom }, icon(TD.elementSprite(e), 22)); line.style.setProperty('--a', TD.ELEMENTS[e].c); line.style.setProperty('--b', TD.ELEMENTS[e].d); $('shop').append(line); badges[e] = line;
    for (const type of ['rapide', 'zone']) {
      const k = Object.keys(TD.TOWERS).find(q => TD.TOWERS[q].contre === e && TD.TOWERS[q].type === type), d = TD.TOWERS[k];
      const b = el('button', { className: 'card' }, icon(TD.towerSprite(k, 0, 1)), icon(ICONS[type](), 15, 'ic k'), el('span', { className: 'px', textContent: d.cost }));
      b.setAttribute('aria-label', TD.tr(`${d.nom}, ${TD.tr(TYPE[type])}, fort contre ${TD.ELEMENTS[e].nom}, ${d.cost} pièces`));
      b.addEventListener('pointerdown', ev => { ev.preventDefault(); startAudio(); dragFrom(k, ev); });
      cards[k] = b; line.append(b);
    }
  }
}
/** What each type of tower is for, in a few words (TD.ROLES). */
/** What the tower did in the last wave (Sim.report), or null before it saw one. */
const lastWave = t => !t.last ? null : (t.last.share < 0.05 && { absent: 'Pas son élément', apres: 'En réserve', loin: 'Voit peu de chemin' }[t.last.why]) || `${Math.round(t.last.share * 100)} % des dégâts`;
const ROLE = { rapide: 'Volants et boss', zone: 'Groupes et blindés' };
function choose(k) {
  endAim();
  ui.place = k; ui.ghost = ui.sel = ui.pad = null; showInfo();
  for (const q in cards) cards[q].classList.toggle('on', q === k);
  if (TD.HEROES[k]) tip(sim.rogue ? `Pose ${unit(k).nom} sur une case : c’est gratuit` : `Pose ${unit(k).nom} où tu veux : c'est gratuit`, false, 4); else if (k) { const d = TD.TOWERS[k]; tip(`${d.nom} : ${TYPE[d.type]}, fort contre ${TD.ELEMENTS[d.contre].nom}`, false, 4); }
}

// ---- Spells: the meteor is aimed, the others go off at once
const spellBtns = {};
function buildSpells() {
  for (const k in TD.SPELLS) {
    const p = TD.SPELLS[k], b = el('button', { ariaLabel: p.nom + '. ' + p.txt }, icon(ICONS[k](), 32), el('i'), el('em')); spellBtns[k] = b; $('spells').append(b);
    b.addEventListener('pointerdown', ev => {
      ev.preventDefault(); ev.stopPropagation(); startAudio(); if (scene !== 'play') return;
      if (!sim.active) { tip(p.nom + ' : ' + p.txt + ' (pendant une vague)', false, 3); return; }
      if (sim.cds[k] > 0) { tip(`${p.nom} : prêt dans ${Math.ceil(sim.cds[k])} s`, true); return; }
      if (!p.aim) { sim.cast(k); return; }
      const was = ui.spell; choose(null); ui.spell = was ? null : k; ui.aim = null; drag = ui.spell ? { x: ev.clientX, y: ev.clientY, moved: false, card: true, touch: ev.pointerType !== 'mouse' } : null;
      b.classList.toggle('on', !!ui.spell); if (ui.spell) tip('Touche la carte pour viser', false, 4);
    });
  }
}
// The guardian's button: sets it down, then fires its power
let heroBtn = null;
function buildHero() {
  if (heroBtn) heroBtn.remove(); const k = sim.heroK; heroBtn = null; if (!k) return; const d = TD.HEROES[k];
  heroBtn = el('button', { className: 'hero', ariaLabel: `${d.nom}, ton gardien. ${d.power.nom} : ${d.power.txt}` }, icon(face(k), 0, 'ic'), el('i'), el('em')); $('spells').prepend(heroBtn);
  heroBtn.addEventListener('pointerdown', ev => {
    ev.preventDefault(); ev.stopPropagation(); startAudio(); if (scene !== 'play') return;
    if (!sim.hero) { dragFrom(k, ev); return; }
    if (!sim.active) { choose(null); ui.sel = ui.sel === sim.hero ? null : sim.hero; showInfo(); return; }
    if (sim.heroCd > 0) { tip(`${d.power.nom} : prêt dans ${Math.ceil(sim.heroCd)} s`, true); return; }
    if (sim.hero.stun > 0) { tip(d.nom + ' est paralysé', true); return; } sim.heroCast();
  });
}
/** Tells the camera which sides of the picture the interface covers. */
function layout() {
  if (!view.three) return; const p = $('panel').getBoundingClientRect(), sp = $('spells').getBoundingClientRect(), hud = $('hud').getBoundingClientRect(); if (!p.width) return;
  const low = p.width > innerWidth * 0.7; view.inset = low ? { l: 6, r: 6, t: hud.bottom + 2, b: innerHeight - sp.top + 4 } : { l: sp.right + 2, r: innerWidth - p.left + 2, t: hud.bottom - 6, b: 8 }; view.fit = null; view.dirty = true;
  const c = $('b-cam').style; c.right = (low ? 10 : innerWidth - p.left + 10) + 'px'; c.bottom = (low ? innerHeight - sp.top + 10 : 10) + 'px';
  placeRibbon();
}
/** Messages sit in the space really free beside the counters, or under them on a narrow screen. */
function placeRibbon() {
  const p = $('panel').getBoundingClientRect(), hud = $('hud').getBoundingClientRect(), R = $('ribbon').style; if (!p.width || !hud.width) return;
  if (!view.three) { R.top = hud.bottom - $('stage').getBoundingClientRect().top + 6 + 'px'; return; }
  const low = p.width > innerWidth * 0.7, end = low ? innerWidth : p.left, tight = !low && end - hud.right < 170, under = tight || low && innerWidth < 900;
  $('stage').classList.toggle('tight', tight); R.left = tight ? end / 2 + 'px' : under ? '50%' : (hud.right + end) / 2 + 'px'; R.maxWidth = tight ? end - 90 + 'px' : under ? '' : end - hud.right - 20 + 'px'; R.top = under ? hud.bottom + 6 + 'px' : ''; $('boss').style.left = low ? '50%' : Math.min(parseFloat(R.left), end - 10 - Math.min(innerWidth * 0.44, 420) / 2) + 'px';
}
addEventListener('resize', () => setTimeout(layout, 60));
function endAim() { ui.spell = ui.aim = null; spellBtns.meteore.classList.remove('on'); }

// ---- Touch: tap a card then the map, or drag the card onto the map
const toMap = (cx, cy) => { const r = $('game').getBoundingClientRect(); if (view.three) { const p = view.toMap(cx - r.left, cy - r.top); const [mw, mh] = sim.map.size || [1280, 720]; p.in = p.x >= -20 && p.x <= mw + 20 && p.y >= -20 && p.y <= mh + 25 && cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom; return p; } return { x: (cx - r.left) / r.width * $('game').width, y: (cy - r.top) / r.height * $('game').height, in: cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom }; };
const pad = (x, y, r) => (sim.map.pads || []).find(q => Math.hypot(q[0] - x, q[1] - y) < r && !sim.canPlace(q[0], q[1])); // the free base near a point
/** Says what a free base gives when it is touched: a sentence, and its bonus written above it. */
function padInfo(x, y) {
  const q = (sim.map.pads || []).find(p => Math.hypot(p[0] - x, p[1] - y) < 42 && !sim.towers.some(t => Math.hypot(t.x - p[0], t.y - p[1]) < 20)); ui.pad = q ? { x: q[0], y: q[1], k: q[2], t: 4 } : null; if (!q) return;
  const P = TD.PADS[q[2]]; tipT = 0; tip(`${P.nom} : ${P.txt} pour la tour posée ici`, false, 4); buzz(8); // an answer to a touch does not wait behind the other messages
}
const LIFT = 46; // while a finger drags, the tower floats above it so it stays visible
let drag = null;
function dragFrom(k, ev) {
  if (scene !== 'play') return; if (sim.rogue && sim.grow) { tip(WHY.grandir, true); return; }
  if (TD.TOWERS[k] && sim.rogue && !sim.plans.includes(k)) { tip(`${TD.TOWERS[k].nom} : son plan n’est pas encore trouvé`, true); return; }
  if (TD.TOWERS[k] && sim.rogue && sim.full) { tip(`${sim.slots} tours au plus : améliore-les. Une place de plus au palier ${sim.tier + 1}`, true); return; }
  if (!TD.HEROES[k] && sim.money < sim.cost(k)) { tip(`Il manque ${sim.cost(k) - sim.money} pièces`, true); return; }
  const again = ui.place === k; choose(k); drag = { x: ev.clientX, y: ev.clientY, moved: false, again, card: true, touch: ev.pointerType !== 'mouse' };
}
function ghostAt(cx, cy, lift) {
  let p = toMap(cx, cy - (lift ? LIFT : 0));
  if (ui.spell) { ui.aim = p.in ? { x: p.x, y: p.y } : null; return; }
  if (lift) { const q = toMap(cx, cy), o = pad(q.x, q.y, 46); if (o && !pad(p.x, p.y, 40)) p = { x: o[0], y: o[1], in: true }; } // the finger on a base means that base
  if (p.in) p = Object.assign(sim.snap(p.x, p.y), { in: true });
  ui.ghost = p.in ? { x: p.x, y: p.y, kind: ui.place, why: sim.canPlace(p.x, p.y) } : null;
  if (ui.ghost) { ui.ghost.ok = !ui.ghost.why; if (ui.ghost.ok) ui.ghost.pad = sim.padAt(p.x, p.y); if (ui.ghost.ok && TD.TOWERS[ui.place]) ui.ghost.mark = sim.view(ui.place, p.x, p.y).mark; }
}
// The board under the fingers (js/camera.js). One finger: a tap chooses, a slide moves the board. Two: a pinch zooms, a twist turns, up or down together tilts.
// With a mouse: slide, wheel, and the right button to tilt and turn. A finger that holds a tower or aims a power moves nothing.
const hands = new Map(); let hand = null; // hand: { mode: 'tap' | 'slide' | 'two' | 'tilt' | 'pinch' | 'turn', ... }
const stageAt = (x, y) => { const r = $('game').getBoundingClientRect(); return [x - r.left, y - r.top]; };
function slideFrom(x, y) { hand = { mode: 'slide', at: view.toMap(...stageAt(x, y)) }; ui.hand = true; }
function pinchFrom() { const [a, b] = [...hands.values()]; drag = null; ui.ghost = ui.aim = null; ui.hand = true; hand = { mode: 'two', d: Math.hypot(a.x - b.x, a.y - b.y), q: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, a: { ...a }, b: { ...b }, twist: 0 }; hand.at = view.toMap(...stageAt(hand.x, hand.y)); }
function handMove(ev) {
  if (hands.has(ev.pointerId)) hands.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); const H = hand;
  if (H.mode === 'tap') { if (H.id !== ev.pointerId || Math.hypot(ev.clientX - H.x, ev.clientY - H.y) <= 10 || !view.three) return; slideFrom(H.x, H.y); return handMove(ev); }
  if (H.mode === 'slide') { view.pull(H.at, ...stageAt(ev.clientX, ev.clientY)); return; }
  if (H.mode === 'turn') { view.turn(...stageAt(H.x0, H.y0), { yaw: (H.x - ev.clientX) * 0.006, tilt: (ev.clientY - H.y) * 0.005 }); H.x = ev.clientX; H.y = ev.clientY; return; }
  const [a, b] = [...hands.values()]; if (!b) return; const d = Math.hypot(a.x - b.x, a.y - b.y), q = Math.atan2(b.y - a.y, b.x - a.x), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  if (H.mode === 'two') { // what the two fingers mean is settled once, after a short way
    const ya = a.y - H.a.y, yb = b.y - H.b.y; if (Math.abs(ya) > 9 && Math.abs(yb) > 9 && ya * yb > 0 && Math.abs(d - H.d) < 16 && Math.abs(ya) + Math.abs(yb) > Math.abs(a.x - H.a.x) + Math.abs(b.x - H.b.x)) H.mode = 'tilt'; else if (Math.abs(d - H.d) > 16 || Math.hypot(x - H.x, y - H.y) > 22 || Math.abs(Math.sin(q - H.q)) * H.d > 22) H.mode = 'pinch'; else return;
    Object.assign(H, { d, q, x, y }); H.at = view.toMap(...stageAt(x, y)); return;
  }
  if (H.mode === 'tilt') view.turn(...stageAt(x, y), { tilt: (y - H.y) * 0.006 });
  else { const turn = Math.atan2(Math.sin(q - H.q), Math.cos(q - H.q)); H.twist += turn; view.turn(...stageAt(x, y), { zoom: d / Math.max(20, H.d), yaw: Math.abs(H.twist) > 0.22 ? turn : 0 }); view.pull(H.at, ...stageAt(x, y)); }
  Object.assign(H, { d, q, x, y }); if (H.mode === 'tilt') H.at = view.toMap(...stageAt(x, y));
}
/** A finger leaves the board. */
function handUp(ev, lost) {
  hands.delete(ev.pointerId); const H = hand; if (!H) return; if (H.mode === 'tap' && H.id === ev.pointerId && !lost) { hand = null; ui.hand = false; tapBoard(H.x, H.y); return; }
  const left = [...hands.values()]; if (left.length === 1 && H.mode !== 'tap') slideFrom(left[0].x, left[0].y); else if (!left.length) { hand = null; ui.hand = false; }
}
$('game').addEventListener('wheel', ev => { if (scene !== 'play' || !view.three) return; ev.preventDefault(); view.turn(...stageAt(ev.clientX, ev.clientY), { zoom: Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.0015)) }); }, { passive: false });
$('b-cam').append(icon(ICONS.target(), 22)); $('b-cam').onclick = () => { view.home(); snd.on({ k: 'tap' }); };
$('game').addEventListener('pointerdown', ev => {
  startAudio(); if (scene !== 'play') return; ev.preventDefault(); if (drag && drag.card) return;
  if (ev.pointerType === 'touch') { if (ev.isPrimary) { hands.clear(); hand = null; } hands.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); if (view.three && hands.size === 2) { pinchFrom(); return; } if (hands.size > 1) return; }
  if (ev.button === 2) { if (view.three) { hand = { mode: 'turn', x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY }; ui.hand = true; } return; }
  if (ui.place || ui.spell) { drag = { x: ev.clientX, y: ev.clientY, moved: false, touch: ev.pointerType !== 'mouse' }; ghostAt(ev.clientX, ev.clientY); return; }
  hand = { mode: 'tap', id: ev.pointerId, x: ev.clientX, y: ev.clientY };
});
/** A touch on the board that did not slide: the circuit's next cell, a tower, an enemy or a base. */
function tapBoard(cx, cy) {
  if (scene !== 'play') return;
  const p = toMap(cx, cy); let best = null, bd = 52; if (sim.poke(p.x, p.y)) { buzz(14); return; }
  for (const t of sim.towers) { const d = Math.hypot(t.x - p.x, t.y - 20 - p.y); if (d < bd) { bd = d; best = t; } }
  if (!best) { let e = null, ed = 44; for (const o of sim.enemies) { const d = Math.hypot(o.x - p.x, o.y - (o.def.fly ? TD.SKY : o.r * 0.6) - p.y) - o.r * 0.6; if (d < ed) { ed = d; e = o; } } if (e) foeSheet(e.k); else padInfo(p.x, p.y); } else ui.pad = null;
  ui.sel = best === ui.sel ? null : best; showInfo();
}
addEventListener('pointermove', ev => {
  if (hand) { handMove(ev); return; }
  if (!drag) { if ((ui.place || ui.spell) && ev.pointerType === 'mouse' && scene === 'play') ghostAt(ev.clientX, ev.clientY); return; }
  if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 10) drag.moved = true;
  if (drag.moved) ghostAt(ev.clientX, ev.clientY, drag.touch);
});
addEventListener('pointerup', ev => {
  if (hand) { handUp(ev); return; } hands.delete(ev.pointerId);
  const d = drag; drag = null; if (!d) return;
  if (ui.spell) { if (d.card && !d.moved) return; if (ui.aim) { sim.cast(ui.spell, ui.aim.x, ui.aim.y); $('tip').className = ''; } endAim(); return; }
  if (!ui.place) return;
  if (d.card && !d.moved) { if (d.again) choose(null); return; }
  if (!ui.ghost) { choose(null); return; }
  tryBuild();
});
addEventListener('pointercancel', ev => { handUp(ev, true); drag = null; ui.ghost = null; endAim(); });
function tryBuild() {
  const { x, y, why, kind } = ui.ghost;
  if (why) { tip(WHY[why], true); if (drag === null) ui.ghost = null; return; }
  if (TD.HEROES[kind] ? sim.placeHero(x, y) : sim.build(kind, x, y)) { choose(null); $('tip').className = ''; tipT = 0; }
  hudKey = '';
}

// ---- The selected tower's sheet
const MODES = { premier: 'Premier', dernier: 'Dernier', fort: 'Plus fort', proche: 'Plus proche' };
/** What a shot is worth and how many leave in a second, with the buffs that only last a while. */
function force(t, L) { const d = `Dégâts ${Math.round(t.s.dmg)}`; return t.def.hero ? d : `${d} · ${(t.s.rate * L.reduce((v, b) => v * (b.left ? b.f.rate || 1 : 1), 1)).toFixed(1)}/s`; }
const GAIN = { dmg: 'dégâts', rate: 'vitesse', range: 'portée', splash: 'zone', react: 'réactions', up: 'prix' }; let buffKey = '', buffT = 0, buffAt = 0;
/** The picture of a buff's source. */
function buffPic(b) {
  if (b.kind === 'pad') { const i = el('i', { className: 'dot' }); i.style.setProperty('--c', TD.PADS[b.id].c); return i; }
  return b.kind === 'gift' ? giftPics(b.id, 16)[0] : icon(b.kind === 'guard' ? TD.towerSprite(b.id.slice(0, -1), 0, 3, +b.id.slice(-1)) : b.kind === 'aura' ? face(b.id) : b.kind === 'relic' ? TD.relicIcon(b.id) : b.kind === 'event' ? TD.elementSprite(b.id) : ICONS[{ module: 'up', talent: 'fiole', day: 'day', spell: 'surcharge' }[b.kind]](), 16);
}
/** Every buff of the chosen tower, on the side of the board where it does not stand. Rewritten only when something changes. */
function showBuffs() {
  const t = scene === 'play' && ui.sel, box = $('buffs'), L = t ? sim.buffs(t) : null, ways = t && sim.grow ? sim.grow.map(o => sim.at(o.cell)) : []; if (t && !ui.hand) buffAt = onMap(t.x, t.y).map(v => Math.round(v / 12)); const key = t ? JSON.stringify([t.id, ways, buffAt, innerWidth, innerHeight, Math.round(t.s.dmg), t.s.rate.toFixed(2), L.map(b => [b.id, b.n, b.f, b.say, Math.ceil(b.left || 0)])]) : ''; if (key === buffKey) return; buffKey = key; box.hidden = !t; if (!t) return;
  if ($('i-force')) $('i-force').textContent = TD.tr(force(t, L));
  const num = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', TD.lang === 'fr' ? ',' : '.'), all = f => L.reduce((v, b) => v * (b.f[f] || 1), 1), word = (s, c) => el('em', { textContent: s, className: c || '' });
  const says = b => [...Object.keys(b.f).map(f => { const p = Math.round((b.f[f] - 1) * 100); return p ? word(`${p > 0 ? '+' : '−'}${Math.abs(p)} % ${TD.tr(GAIN[f])}`) : null; }), b.say ? word(b.say) : null, b.left ? word(Math.ceil(b.left) + ' s', 'left') : null].filter(Boolean);
  const sum = ['dmg', 'rate', 'range', 'splash'].filter(f => L.filter(b => b.f[f]).length > 1).map(f => el('span', {}, TD.tr(GAIN[f]), ' ', el('b', { textContent: '×' + num(all(f)) })));
  box.replaceChildren(el('h4', { textContent: L.length ? `Buffs actifs : ${L.length}` : 'Aucun buff actif' }), ...L.map(b => el('div', { className: b.left ? 'short' : '' }, buffPic(b), el('span', { textContent: b.nom }), b.n > 1 ? el('small', { textContent: '×' + b.n }) : null, el('span', { className: 'gain' }, ...says(b)))), ...(sum.length ? [el('p', {}, el('span', { textContent: 'Total' }), ...sum)] : []));
  // The first size and corner that fit on the board and leave in sight the tower, and in Rogue Evolution the cells to choose from; failing that, small and seen through
  const [x, y] = onMap(t.x, t.y), r = $('panel').getBoundingClientRect(), dock = r.left > 60, end = dock ? innerHeight : $('spells').getBoundingClientRect().top, side = x > (dock ? r.left : innerWidth) / 2 ? ['left', ''] : ['', 'left'], keep = [[x, y], ...ways.map(q => onMap(...q))]; let fit = null;
  for (const c of ['', 'tight ', 'tight two '].flatMap(z => [...side, ...side.map(q => q + ' low')].map(q => z + q))) { box.className = c; const q = box.getBoundingClientRect(); if (q.bottom > end - 6 || q.top < 40) continue; if (keep.every(([a, b]) => a + 24 < q.left || a - 24 > q.right || b + 20 < q.top || b - 44 > q.bottom)) return; if (!fit || !/^tight/.test(fit)) fit = c; }
  box.className = (fit == null ? 'tight two ' + side[0] : fit) + ' thin';
}
function showInfo() {
  setTimeout(showBuffs);
  const t = ui.sel, box = $('info'); box.hidden = !t; $('shop').hidden = !!t; if (!t) return;
  const d = t.def;
  if (d.hero) {
    const top = t.lvl >= tune.heroMax, bar = el('span', { className: 'xp' }, el('i')); bar.firstChild.style.width = (top ? 100 : t.xp / sim.need(t) * 100) + '%'; const m = Object.keys(MODES);
    box.replaceChildren(el('div', { className: 'meta' }, el('h3', {}, el('span', { textContent: d.nom }), el('button', { textContent: '✕', ariaLabel: 'Fermer', onclick: () => { ui.sel = null; showInfo(); } })), el('p', {}, el('b', { textContent: `Niveau ${t.lvl}` }), top ? ' (max)' : ''), bar, el('p', {}, el('span', { id: 'i-force', textContent: force(t, sim.buffs(t)) }), el('span', { id: 'i-dealt' })), el('p', {}, el('b', { textContent: d.power.nom }), ' : ' + d.power.txt)),
      el('div', { className: 'ups' }, el('div', { className: 'row' }, d.type === 'choc' ? null : el('button', { textContent: MODES[t.mode], title: 'Cible visée', onclick: () => { t.mode = m[(m.indexOf(t.mode) + 1) % 4]; tip('Vise : ' + MODES[t.mode]); showInfo(); } }), el('button', { textContent: 'Déplacer', onclick: () => { if (!sim.liftHero()) { tip('Attends la fin de la vague pour le déplacer', true); return; } choose(d === t.def ? t.k : null); } }))));
    hudKey = ''; return;
  }
  const name = t.spec == null ? d.nom : TD.SPECS[t.k][t.spec].nom, m = Object.keys(MODES);
  box.replaceChildren(
    el('div', { className: 'meta' },
      el('h3', {}, el('span', {}, icon(TD.elementSprite(d.contre), 18), ' ' + name), el('button', { textContent: '✕', ariaLabel: 'Fermer', onclick: () => { ui.sel = null; showInfo(); } })),
      el('p', { id: 'i-force', textContent: force(t, sim.buffs(t)) }), el('p', { className: 'role ' + (t.last && t.last.why || ''), textContent: lastWave(t) || ROLE[d.type] }), el('p', {}, el('b', { textContent: TD.FAMILIES[TD.FAMILY[d.contre]].nom }), t.spec == null ? ` · Niv. ${t.lvl}` : t.top ? ' · Maîtrisée' : '', el('span', { id: 'i-dealt' }))),
    el('div', { className: 'ups' }, ...upgradeButtons(t),
      el('div', { className: 'row' },
        el('button', { textContent: MODES[t.mode], title: 'Cible visée', onclick: () => { t.mode = m[(m.indexOf(t.mode) + 1) % 4]; tip('Vise : ' + MODES[t.mode]); showInfo(); } }),
        el('button', { textContent: `Vente ${sim.sellValue(t)}`, onclick: ev => { const b = ev.currentTarget; if (!b.sure) { b.sure = true; b.textContent = TD.tr('Sûr ?'); b.classList.add('sure'); return; } sim.sell(t); ui.sel = null; showInfo(); } }))),
    ...(t.lvl < 3 ? [el('div', { className: 'soon' }, el('small', { textContent: 'Puis deux évolutions' }), ...TD.SPECS[t.k].map((s, i) => el('span', {}, icon(TD.towerSprite(t.k, 0, 3, i), 36), s.nom)))] : []));
  hudKey = '';
}

function upgradeButtons(t) {
  const c = sim.upgradeCost(t), mk = (title, txt, spec) => {
    const b = el('button', { className: 'up' }, el('span', { textContent: title }), el('span', {}, icon(ICONS.coin(), 14), ' ' + c), txt ? el('small', { textContent: txt }) : null);
    b.dataset.cost = c; b.onclick = () => { if (sim.money < c) { tip(`Il manque ${c - sim.money} pièces`, true); return; } sim.upgrade(t, spec); showInfo(); }; return b;
  };
  if (c == null) return [el('p', { textContent: TD.SPECS[t.k][t.spec].txt })];
  if (t.spec != null) return [el('p', { textContent: TD.SPECS[t.k][t.spec].txt }), mk(t.top ? `Maîtrise ${+t.top + 1}` : 'Maîtrise', `Dégâts ${Math.round(t.s.dmg)} → ${Math.round(t.s.dmg * tune.topDmg)}`)];
  if (t.lvl < 3) return [mk('Niveau ' + (t.lvl + 1), `Dégâts ${Math.round(t.s.dmg)} → ${Math.round(t.s.dmg * tune.upDmg)}`)];
  return TD.SPECS[t.k].map((s, i) => { const b = mk(s.nom, s.txt, i), [n, p, x] = b.children; b.replaceChildren(el('span', { className: 'sp' }, icon(TD.towerSprite(t.k, 0, 3, i), 34), p), el('span', { className: 'sx' }, n, x)); b.classList.add('spec'); return b; });
}

// ---- News: the wave banner, and a sheet the first time an enemy kind shows up
const seen = new Set(store.seen); let foeT = 0;
function replay(n, cls) { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); }
function announce(n) {
  const boss = sim.waveDef(n).map(g => g[0]).find(q => TD.ENEMIES[q].boss);
  $('banner').textContent = boss ? TD.ENEMIES[boss].nom : TD.tr((sim.rogue ? 'Manche ' : 'Vague ') + n); $('banner').style.color = boss ? TD.ELEMENTS[TD.ENEMIES[boss].el].l : ''; if (!boss) replay($('banner'), 'on');
  const k = [...new Set(sim.waveDef(n).map(g => g[0]))].find(q => !seen.has(q)); if (k) { seen.add(k); store.seen = [...seen]; foeSheet(k); }
}
function foeSheet(k) {
  const d = TD.ENEMIES[k], vs = el('span', { className: 'vs', textContent: d.phases ? '×4 éléments' : '' });
  const rep = e => { for (const q in TD.TOWERS) if (TD.TOWERS[q].contre === e && !(d.fly && TD.TOWERS[q].type === 'zone')) vs.append(icon(TD.towerSprite(q, 0, 1), 32)); };
  if (d.shell) { rep(d.shell.el); vs.append(' › '); } if (!d.phases) rep(d.el);
  $('foe').replaceChildren(icon(TD.enemySprite(k, 0), 40), el('div', {}, el('p', {}, el('b', { textContent: d.nom }), ...(d.phases ? [] : TD.elsOf(k)).flatMap(e => [' ', icon(TD.elementSprite(e), 15)])), d.txt ? el('p', { textContent: d.txt }) : null), vs);
  $('foe').classList.add('on'); foeT = 5;
}

// ---- First game: five steps, each waits for the player to do the thing
const center = n => { const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height * 0.35]; };
const onMap = (x, y) => { const r = $('game').getBoundingClientRect(); if (view.three) { const p = view.toScreen(x, y); return [r.x + p[0], r.y + p[1]]; } return [r.x + x / $('game').width * r.width, r.y + y / $('game').height * r.height]; };
// The hand shows the gesture: from the card to the place
const slide = (a, b) => { const k = Math.max(0, Math.min(1, ((performance.now() / 1700) % 1 - 0.12) / 0.6)), f = k * k * (3 - 2 * k); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }, base = () => sim.map.pads.find(p => !sim.canPlace(p[0], p[1])) || sim.map.pads[0], show = card => { const p = base(), b = onMap(p[0], p[1]); ui.mark = p; return ui.place ? b : slide(center(card), b); };
const TUTO = [
  { txt: 'Glisse le Canon à eau sur le socle qui brille', at: () => show(cards.lance), done: () => sim.towers.length > 0 },
  { txt: 'Des Éclats de feu arrivent. Lance la vague !', at: () => center($('b-next')), done: () => sim.wave > 0 },
  { txt: 'Touche ta tour, puis améliore-la', at: () => ui.sel ? center(document.querySelector('.up') || $('info')) : onMap(sim.towers[0].x, sim.towers[0].y - 70), when: () => sim.towers.length && sim.money >= (sim.upgradeCost(sim.towers[0]) || 0), done: () => sim.towers.some(t => t.lvl > 1) },
  { txt: "La Glace arrive bientôt : son emblème clignote. Pose une tour de sa ligne", at: () => ui.sel ? center($('info').querySelector('h3 button')) : show(cards.cracheur), when: () => sim.wave >= 2 && sim.money >= sim.cost('cracheur'), done: () => sim.towers.some(t => t.def.contre === 'glace') || sim.wave > 5 },
  { txt: 'Un groupe serré ? Touche la Météorite, puis la carte', at: () => center(spellBtns.meteore), when: () => sim.active && sim.enemies.length > 4, done: () => sim.cds.meteore > 0 || sim.wave > 5 },
  { txt: 'Voici ton gardien, il est gratuit : pose-le près du chemin', at: () => show(heroBtn), when: () => heroBtn, done: () => !!sim.hero },
];
function tutorial() {
  ui.mark = null; const off = sim.day || sim.rogue; sim.calm = !off && (store.tuto || 0) < 4; // the world waits until the first steps are learnt
  const n = store.tuto || 0, T = TUTO[n], on = scene === 'play' && !off && T && (!T.when || T.when()); $('hint').classList.toggle('on', !!on); $('point').classList.toggle('on', !!on);
  if (scene !== 'play' || off || !T) return;
  if (T.done()) { store.tuto = n + 1; persist(); if (store.tuto === TUTO.length) tip('Bravo, à toi de jouer !', false, 4); return; }
  if (!on) return; const say = TD.tr(T.txt); if ($('hint').firstChild.data !== say) $('hint').firstChild.data = say;
  const [x, y] = T.at(); $('point').style.transform = `translate(${Math.round(x - 23)}px, ${Math.round(y - 52 + Math.round(Math.sin(performance.now() / 160) * 5))}px)`;
}

/** The news that a guardian has joined, with a button to take them along. */
/** What a win brings, side by side when there are several. */
function prizes() { const L = [joinCard(), suitCard(), featCard()].filter(Boolean).slice(0, 2); return L.length > 1 ? el('div', { className: 'duo' }, ...L) : L[0] || null; }
function joinCard() { if (!fresh) return null; const k = fresh, d = TD.HEROES[k]; return el('div', { className: 'join' }, icon(TD.towerSprite(k, 0, 1), 74), el('span', {}, el('b', { textContent: d.nom + ' rejoint tes gardiens !' }), el('small', { textContent: d.titre + '. ' + d.txt })), btn('Choisir', ev => { store.hero = k; persist(); snd.on({ k: 'heroUp' }); const n = document.querySelector('.join button'); if (n) { n.textContent = TD.tr('Choisi'); n.disabled = true; } })); }

// ---- The end of a game: what worked, and what to answer next time
/** Towers seeing little road, when they are a third of them all or more; else 0. */
function badly() { const T = sim.towers.filter(t => !t.def.hero), n = T.filter(t => sim.view(t.k, t.x, t.y).mark === 0).length; return n >= Math.max(2, T.length / 3) ? n : 0; }
function recap() {
  const best = [...sim.towers].sort((a, b) => b.dealt - a.dealt)[0], worst = Object.keys(sim.leaks).sort((a, b) => sim.leaks[b] - sim.leaks[a])[0], m = Math.floor(sim.t / 60), s = Math.floor(sim.t % 60);
  const cell = (pic, big, small) => el('div', {}, pic, el('b', { textContent: big }), el('small', { textContent: small }));
  return el('div', {}, el('div', { id: 'recap' }, best ? cell(icon(TD.towerSprite(best.k, 0, best.lvl, best.spec), 44), best.spec == null ? best.def.nom : TD.SPECS[best.k][best.spec].nom, `meilleure tour, ${best.kills} KO`) : null,
    cell(icon(ICONS.fiole(), 36), sim.reacts, 'réactions'), cell(icon(ICONS.crown(), 32), sim.golds, 'dorés abattus'), cell(icon(ICONS.sablier(), 36), `${m}:${String(s).padStart(2, '0')}`, 'de jeu')),
    sim.over === 'lose' && badly() ? el('p', { className: 'advice', textContent: `Conseil : ${badly()} de tes tours voient peu de chemin. Pose-les là où la vue est verte` }) : worst && sim.over === 'lose' ? el('p', { className: 'advice' }, 'Conseil : ', icon(TD.elementSprite(worst), 18), ` ${TD.ELEMENTS[worst].nom} t'a coûté ${sim.leaks[worst]} vies. Réponds avec `, ...Object.keys(TD.TOWERS).filter(k => TD.TOWERS[k].contre === worst).map(k => icon(TD.towerSprite(k, 0, 1), 36))) : null);
}

// ---- HUD: rewritten only when a number changes
let hudKey = '', bossSeen = 0;
function hud() {
  const key = [sim.rogue ? evoKey() : 0, sim.lives, sim.money, sim.wave, sim.active, sim.fierce, sim.canCall(), speed, scene, ui.sel ? ui.sel.kills : ''].join();
  if (key === hudKey) return; hudKey = key;
  $('h-lives').lastChild.data = sim.lives; $('h-money').lastChild.data = sim.money; $('h-wave').lastChild.data = sim.rogue ? `${sim.wave}/${(sim.tier + 1) * TD.ROGUE.act}` : sim.endless ? sim.wave : `${sim.wave}/${sim.total}`; // in Rogue Evolution: the round that closes this tier
  const full = !!sim.rogue && sim.full; $('h-slots').hidden = !sim.rogue; if (sim.rogue) { $('h-slots').lastChild.data = `${sim.placed}/${sim.slots}`; $('h-slots').classList.toggle('full', full); }
  const wide = $('hud').textContent.length; if (wide !== hudWide) { hudWide = wide; placeRibbon(); }
  for (const k in cards) { const c = sim.cost(k); cards[k].classList.toggle('poor', full || sim.money < c); if (cards[k].c !== c) cards[k].c = cards[k].lastChild.textContent = c; cards[k].classList.toggle('lock', !!sim.rogue && !sim.plans.includes(k)); } for (const k in spellBtns) spellBtns[k].hidden = !!sim.rogue && !sim.powers.includes(k);
  $('b-speed').textContent = '×' + speed; $('b-speed').className = speed > 1 ? 'pick' : ''; document.body.classList.toggle('calm', !sim.active);
  if (ui.sel && $('i-dealt')) $('i-dealt').textContent = TD.tr(` · ${ui.sel.kills} KO`);
  for (const b of document.querySelectorAll('.up')) b.classList.toggle('poor', sim.money < +b.dataset.cost);
  nextButton();
}
let hudWide = 0;
let nextKey = '';
let bet = null; // the fierce wave just played, told in place of the usual message
const hotBtn = el('button', { id: 'hot', hidden: true, onclick: () => { sim.fierce = !sim.fierce; snd.on({ k: sim.fierce ? 'bet' : 'tap' }); if (sim.fierce) tip('Ennemis deux fois plus solides : la prime est à toi si tu ne perds aucune vie', false, 5); } }); $('panel').append(hotBtn);
/** The bet offered on the next wave: a tap takes it or drops it. */
function hotButton() {
  const n = scene === 'play' ? sim.offer() : 0, key = n + '' + !!sim.fierce; if (hotBtn.k === key) return; hotBtn.k = key; hotBtn.hidden = !n; if (!n) return;
  hotBtn.className = sim.fierce ? 'on' : ''; hotBtn.setAttribute('aria-pressed', !!sim.fierce); hotBtn.replaceChildren(icon(TD.elementSprite('feu'), 28), el('span', {}, el('b', { textContent: 'Vague corsée' }), el('small', {}, `+${n}`, icon(ICONS.coin(), 15))));
}
function nextButton() {
  hotButton(); if (sim.rogue && evoNext()) return;
  const b = $('b-next'), n = sim.wave + 1, def = sim.waveDef(n), call = sim.canCall(), key = n + '' + sim.active + call + !!sim.fierce + !!sim.hot + !!sim.elite; if (key === nextKey) return; nextKey = key;
  b.disabled = (sim.active && !call) || !def; b.className = call ? 'call' : sim.active ? '' : sim.fierce || sim.elite ? 'go hot' : 'go';
  for (const e in badges) badges[e].classList.toggle('next', !sim.active && !!def && def.some(g => TD.elsOf(g[0]).includes(e))); // the elements about to come
  const foes = el('span', { className: 'foes' });
  if (def) for (const k of new Set(def.map(g => g[0]))) foes.append(icon(TD.enemySprite(k, 0), 25));
  b.replaceChildren(el('span', { textContent: call ? `Appeler +${Math.round(sim.bonus() * (1 + tune.earlyBonus))}` : sim.active ? 'Ensuite' : `${sim.rogue ? 'Manche' : 'Vague'} ${n}` }), foes);
  b.setAttribute('aria-label', TD.tr(def ? call ? `Appeler la vague ${n} en avance` : `Lancer la vague ${n}` : 'Dernière vague'));
}
$('b-next').onclick = () => { startAudio(); if (scene !== 'play') return; if (sim.rogue && !sim.active && sim.offers.length) go('offre'); else sim.startWave(); };
$('b-speed').onclick = () => { speed = speed % 3 + 1; store.set.speed = speed; persist(); };
$('b-pause').onclick = () => { startAudio(); if (scene === 'play') go('pause'); };

// ---- Screens
function go(s) {
  const show = !!view.three && !(['play', 'pause', 'over', 'results', 'figures', 'gift', 'offre'].includes(s) || (s === 'options' && back === 'pause')); // menus stand before a living world
  if (show !== !!view.show) { view.show = show; if (show) newDemo(); else { view.setMap(sim); if (s === 'play') view.fly(); } }
  document.body.classList.toggle('home', show); if (!show) layout(); if (s !== 'play' && s !== 'pause') $('stage').classList.remove('cine'); scene = s; if (view.three) view.dirty = true; if (s === 'title') { back = 'title'; day = null; evo = false; } const box = $('screen'); box.className = s === 'play' || s === 'figures' ? '' : 'on'; box.replaceChildren(); choose(null);
  if (SCREENS[s]) box.append(SCREENS[s]());
}
let back = 'title', heroBack = 'title', demo = null, fresh = null; // fresh: a guardian who has just joined
/** The little world behind the menus: towers already up, waves without end. */
function newDemo() {
  const ids = Object.keys(TD.MAPS).filter(open), id = ids[Math.floor(Math.random() * ids.length)]; demo = new TD.Sim({ map: id, fx: true, endless: true, seed: 1 + Math.floor(Math.random() * 999) }); demo.wave = 4 + Math.floor(Math.random() * 12);
  const kinds = Object.keys(TD.TOWERS).sort(() => Math.random() - 0.5), r = demo.roads[0]; let i = 0;
  for (let d = 240; d < r.len && i < 11; d += 170) { const p = r.at(d); for (const [a, b] of [[0, 64], [64, 0], [0, -64], [-64, 0]]) if (!demo.canPlace(p.x + a, p.y + b)) { demo.money = 1e6; const t = demo.build(kinds[i++ % 8], p.x + a, p.y + b); while (t.lvl < 3) demo.upgrade(t); if (i % 2) demo.upgrade(t, i % 4 > 1 ? 1 : 0); break; } }
  demo.heroK = heroId(); for (const q of demo.map.pads) if (demo.placeHero(q[0], q[1])) break; demo.fx.length = 0; view.setMap(demo); view.showDay = Math.random() * 0.6; demo.startWave();
}
function stepDemo() { demo.lives = demo.maxLives; if (!demo.active) demo.startWave(); demo.step(STEP); for (const ev of demo.fx) view.react(ev); demo.fx.length = 0; }
const IMAGES = { auto: 'Auto', legere: 'Légère', '2d': 'Plan 2D' };
function applySet() { snd.music = store.set.musique; snd.sfx = store.set.sons; auto = store.set.auto; speed = store.set.speed; view.symbols = store.set.symboles; view.still = !store.set.secousses; snd.apply(); }
function resume() { const s = TD.Sim.restore(store.run, { fx: true, hero: heroId() }); if (!s) { store.run = null; persist(); go('title'); return; } mapId = s.mapId; diffId = s.diffId; day = s.day; if (!day) store.quick = s.quick; newGame(s); go('play'); if (s.moved) tip('La carte a changé : tes tours sont remboursées, replace-les !', false, 5); }
function newGame(from) { won = []; setTimeout(() => { snd.span = (sim.map.size || [1280])[0]; }); if (!from && evo) from = evoNew(); evo = !!from && !!from.rogue; sim = from || new TD.Sim({ map: mapId, diff: diffId, seed: Number(params.get('seed')) || CONFIG.seed, fx: true, talents: store.tal, day, quick: quickOn(), hero: heroId() }); if (!view.three) $('game').style.transform = sim.map.size ? (([w, h]) => { const n = Math.max(720, h, w * 9 / 16); return `scale(${Math.min(n / h, n * 16 / 9 / w)})`; })(sim.map.size) : ''; if (!view.show) { view.setMap(sim); if (view.three) view.fly(); } ui.sel = ui.place = ui.ghost = ui.pad = null; bossSeen = 0; hudKey = nextKey = ''; buildHero(); showInfo(); foeT = 0; $('foe').classList.remove('on'); }
/** Whether new games are quick ones; the first game teaches, so it is a long one. */
function quickOn() { return !!store.quick && store.tuto >= TUTO.length; }
function quickCard() { const on = quickOn(); return el('button', { className: 'map quick' + (on ? ' on' : ''), onclick: () => { startAudio(); store.quick = !on; persist(); go('maps'); } }, icon(ICONS.sablier(), 40), el('span', { className: 'mt' }, el('span', { textContent: 'Partie rapide' }), el('small', { textContent: on ? 'Activée : 15 vagues' : '15 vagues, environ 8 minutes' }))); }
const btn = (t, f, cls = '') => el('button', { textContent: t, className: cls, onclick: () => { startAudio(); f(); } });
/** The picture of a gift: the two towers it helps, the guardian, or a sign. */
function giftPics(k, h) { const G = TD.GIFTS[k]; if (G.fam) return Object.keys(TD.TOWERS).filter(t => TD.TOWERS[t].contre === G.fam).map(t => icon(TD.towerSprite(t, 0, 1), h)); return [icon(G.hero ? face(heroId()) : ICONS[G.pic](), h)]; }
function giftTxt(k) { const n = TD.GIFTS[k].now; return !n ? TD.GIFTS[k].txt : n.lives ? `+${n.lives} vies tout de suite` : `+${sim.chest(k)} pièces tout de suite`; }
let giftT = 0; // the wave's end is seen before the cards come
const SCREENS = {
  title: () => { diffId = usual();
    const more = (pic, t, f) => { const b = btn('', f); b.append(icon(pic, 28), TD.tr(t)); return b; };
    const mode = (cls, t, small, f) => { const b = btn('', f, cls); b.append(el('span', { textContent: t }), el('small', { textContent: small })); return b; }, R = store.evo.run;
    return el('div', { className: 'box menu' }, logo(), el('p', { className: 'say', textContent: 'Lis l’élément qui arrive, réponds avec la bonne tour.' }),
      el('div', { className: 'modes' }, store.run ? mode('go', 'Continuer', `${store.run.day ? 'Défi du jour' : TD.mapOf(store.run.map) ? TD.mapOf(store.run.map).nom : ''}, vague ${store.run.wave + 1}`, resume) : mode('go', 'Jouer', 'Sept cartes, trente vagues', () => go('maps')), mode('evo', 'Rogue Evolution', R ? `En cours, manche ${R.wave + 1}` : 'Un circuit qui grandit à chaque manche', () => go('evo'))),
      el('div', { className: 'more' }, store.run ? more(ICONS.play(), 'Nouvelle partie', () => go('maps')) : null, more(ICONS.day(), dayLog().done ? 'Défi réussi' : 'Défi du jour', () => go('day')), more(face(heroId()), 'Gardiens', () => { heroBack = 'title'; go('heroes'); }), more(ICONS.target(), 'Ennemis', () => go('dex')), starsWon() ? more(ICONS.star(), starsLeft() ? `Talents (${starsLeft()})` : 'Talents', () => go('talents')) : null, more(ICONS.medal(), 'Exploits', () => go('feats')), more(ICONS.gear(), 'Réglages', () => go('options'))));
  },
  options: () => { const f = (k, t) => btn(`${t} : ${store.set[k] ? 'oui' : 'non'}`, () => { store.set[k] = !store.set[k]; applySet(); persist(); go('options'); }); return el('div', { className: 'box' }, el('h2', { textContent: 'Réglages' }), f('musique', 'Musique'), f('sons', 'Sons'), f('vibre', 'Vibrations'), f('auto', 'Vagues auto'), f('symboles', 'Symboles sur les ennemis'), f('secousses', "Secousses de l'écran"), btn('Image : ' + IMAGES[store.set.image || 'auto'], () => { const k = Object.keys(IMAGES); store.set.image = k[(k.indexOf(store.set.image || 'auto') + 1) % 3]; const flat = view.three === (store.set.image === '2d'); store.set.level = 0; persist(); if (flat || (!view.three && store.set.image !== '2d')) { keepRun(); location.reload(); return; } if (view.three) view.setLevel(store.set.image === 'legere' ? 2 : 0); go('options'); }), btn('Langue : ' + (TD.lang === 'en' ? 'English' : 'Français'), () => { store.set.langue = TD.lang === 'en' ? 'fr' : 'en'; keepRun(); persist(); location.reload(); }), store.tuto ? btn('Revoir le tutoriel', () => { store.tuto = 0; persist(); day = null; mapId = 'prairie'; diffId = 'facile'; newGame(); go('play'); }) : null, el('br'), btn('Retour', () => go(back), 'go')); },
  dex: () => { // a tap on a creature tells its trick and what beats it
    const ids = Object.keys(TD.ENEMIES).filter(k => !TD.FLYERS.includes(k) || k === (TD.FLYERS.find(q => seen.has(q)) || TD.FLYERS[0])), info = el('div', { id: 'dex-info' }), ray = k => TD.FLYERS.includes(k), grid = el('div', { id: 'dex' });
    const show = k => { const d = TD.ENEMIES[k], ok = seen.has(k), els = ray(k) ? TD.FLYERS.filter(q => seen.has(q)).map(q => TD.ENEMIES[q].el) : TD.elsOf(k), foes = Object.keys(TD.TOWERS).filter(q => els.includes(TD.TOWERS[q].contre) && !(d.fly && TD.TOWERS[q].type === 'zone')); for (const b of grid.children) b.classList.toggle('pick', b.k === k);
      info.replaceChildren(el('span', { className: 'dt' }, el('b', {}, ok ? (ray(k) ? TD.tr('Planeurs') : d.nom) + ' ' : 'Pas encore croisé', ...(ok ? els.map(e => icon(TD.elementSprite(e), 17)) : [])), el('small', { textContent: ok ? d.txt : 'Il t’attend plus loin' })), ok && !d.phases ? el('span', { className: 'dv' }, 'Craint ', ...foes.slice(0, 4).map(q => icon(TD.towerSprite(q, 0, 1), 34))) : null); };
    grid.append(...ids.map(k => { const ok = seen.has(k), c = icon(TD.enemySprite(k, 0), 0), b = el('button', { ariaLabel: ok ? TD.ENEMIES[k].nom : 'Inconnu', onclick: () => { snd.on({ k: 'tap' }); show(k); } }, c); if (!ok) c.style.filter = 'brightness(0) opacity(.45)'; b.k = k; return b; })); show(ids.find(k => seen.has(k)) || ids[0]);
    return el('div', { className: 'box wide' }, el('h2', { textContent: `Ennemis ${ids.filter(k => seen.has(k)).length}/${ids.length}` }), grid, info, btn('Réactions', () => go('reac')), btn('Retour', () => go('title'), 'go')); },
  feats: () => { // a tap on a badge tells the goal and how far it is
    const info = el('div', { id: 'dex-info' }), grid = el('div', { id: 'dex', className: 'badges' }), ids = Object.keys(TD.FEATS), has = id => store.feats.includes(id), next = Object.values(TD.LOOKS).find(l => l.need > store.feats.length);
    const show = id => { const f = TD.FEATS[id], [a, n] = TD.featAt(id, store); for (const b of grid.children) b.classList.toggle('pick', b.k === id); info.replaceChildren(el('span', { className: 'dt' }, el('b', { textContent: f.nom }), el('small', { textContent: f.txt })), el('span', { className: 'dv' }, has(id) ? icon(ICONS.medal(), 34) : `${a} / ${n}`)); };
    grid.append(...ids.map(id => { const [a, n] = TD.featAt(id, store), b = el('button', { className: has(id) ? 'got' : '', ariaLabel: TD.FEATS[id].nom, onclick: () => { snd.on({ k: 'tap' }); show(id); } }, icon(featPic(id), 0)); if (!has(id)) { const p = el('i', {}); p.style.setProperty('--p', a / n); b.append(p); } b.k = id; return b; }));
    show(ids.filter(id => !has(id)).sort((a, b) => { const [x, y] = TD.featAt(a, store), [u, v] = TD.featAt(b, store); return u / v - x / y; })[0] || ids[0]);
    return el('div', { className: 'box wide' }, el('h2', { textContent: `Exploits ${store.feats.length}/${ids.length}` }), grid, info, view.three ? btn(next ? `Finitions des tours (la suivante à ${next.need})` : 'Finitions des tours', () => go('looks')) : null, btn('Retour', () => go('title'), 'go'));
  },
  looks: () => el('div', { className: 'box wide' }, el('h2', { textContent: 'Finitions des tours' }), el('p', { className: 'small', textContent: 'La couleur d’une famille ne change jamais : elle dit toujours ce que la tour bat.' }),
    el('div', { id: 'heroes', className: 'looks' }, ...Object.keys(TD.LOOKS).map(k => { const L = TD.LOOKS[k], ok = store.feats.length >= L.need, pic = icon(lookPic(k), 0); if (!ok) pic.style.filter = 'grayscale(.7) opacity(.6)';
      return el('button', { className: 'guard' + (k === lookId() ? ' pick' : ''), disabled: !ok, onclick: () => { startAudio(); wear(k); go('looks'); } }, pic, el('b', { textContent: L.nom }), ok ? el('p', { textContent: L.txt }) : el('p', {}, icon(ICONS.medal(), 15), ` ${L.need} exploits`)); })),
    btn('Exploits', () => go('feats')), btn('Retour', () => go('title'), 'go')),
  day: () => {
    const D = TD.daily(today()), L = dayLog(), t = thumb(D.map); t.style.width = '38%';
    const run = store.run && store.run.day && store.run.day.date === D.date;
    return el('div', { className: 'box' }, el('h2', { textContent: 'Défi du jour' }), el('div', { id: 'day' }, t, el('div', {}, el('b', { textContent: TD.MAPS[D.map].nom }), el('p', { textContent: `${TD.DAY_WAVES} vagues, éléments mélangés` }),
      ...D.mods.map(k => el('p', { className: TD.MODS[k].dur ? 'dur' : 'bon' }, el('b', { textContent: TD.MODS[k].nom }), ' : ' + TD.MODS[k].txt)))),
      el('p', {}, icon(ICONS.medal(), 22), L.done ? ' Réussi ! Un nouveau défi demain.' : L.best ? ` Meilleur essai : vague ${L.best}` : ' Une étoile de talent à gagner', store.medals ? ` · ${store.medals} médaille${store.medals > 1 ? 's' : ''}` : ''),
      run ? btn('Continuer', resume, 'go') : null, btn(L.done || L.best || run ? 'Rejouer' : 'Relever le défi', () => { day = D; mapId = D.map; diffId = 'normal'; newGame(); go('play'); }, run ? '' : 'go'), btn('Retour', () => go('title')));
  },
  talents: () => {
    const pics = { bourse: ICONS.coin, remparts: ICONS.heart, arsenal: () => TD.towerSprite('lance', 0, 1), grimoire: ICONS.livre, alchimie: ICONS.fiole, butin: ICONS.sac };
    return el('div', { className: 'box wide' }, el('h2', {}, 'Talents ', icon(ICONS.star(), 20), ` ${starsLeft()}`), el('p', { className: 'small', textContent: 'Une étoile par niveau. Gagne des cartes pour en obtenir ; ils comptent dès la prochaine partie.' }),
      el('div', { id: 'reac' }, ...Object.keys(TD.TALENTS).map(k => { const n = store.tal[k] || 0, full = n === 3; const b = btn('', () => { if (full) return; if (!starsLeft()) { snd.on({ k: 'no' }); return; } store.tal[k] = n + 1; persist(); snd.on({ k: 'upgrade', spec: null }); go('talents'); }, 'tal' + (full ? ' full' : starsLeft() ? '' : ' poor'));
        b.append(icon(pics[k](), 34), el('span', {}, el('b', { textContent: TD.TALENTS[k].nom }), el('span', { className: 'pips' }, ...[1, 2, 3].map(i => el('i', { className: i <= n ? 'on' : '' }))), el('small', { textContent: talentText(k, Math.max(1, Math.min(3, n + (full ? 0 : 1)))) }))); return b; })),
      btn('Tout reprendre', () => { store.tal = {}; persist(); go('talents'); }), btn('Retour', () => go('title'), 'go'));
  },
  heroes: () => el('div', { className: 'box wide' }, el('h2', {}, 'Gardiens ', icon(ICONS.star(), 20), ` ${starsWon()}`), el('p', { className: 'small', textContent: 'Un gardien par partie, gratuit. Il monte de niveau tout seul et tu déclenches son pouvoir.' }),
    el('div', { id: 'heroes' }, ...Object.keys(TD.HEROES).map(k => { const d = TD.HEROES[k], ok = joined(k), pic = icon(TD.towerSprite(k, 0, 1), 0); if (!ok) pic.style.filter = 'brightness(0) opacity(.55)';
      const b = el('button', { className: 'guard' + (k === heroId() ? ' pick' : ''), disabled: !ok, onclick: () => { startAudio(); store.hero = k; persist(); snd.on({ k: 'heroUp' }); go('heroes'); } }, pic, el('b', { textContent: ok ? d.nom : '???' }), el('small', { textContent: ok ? d.titre : '' }), ok ? el('p', { textContent: d.txt }) : el('p', {}, 'Rejoint à ', icon(ICONS.star(), 15), ` ${d.stars}`), ok ? el('p', {}, el('b', { textContent: d.power.nom }), ' : ' + d.power.txt) : null); return b; })),
    view.three ? btn(`Finitions : ${TD.HEROES[heroId()].nom}`, () => go('suits')) : null, btn('Retour', () => go(heroBack), 'go')),
  suits: () => { const h = heroId(), nom = TD.HEROES[h].nom, w = store.wins[h] || 0; return el('div', { className: 'box' }, el('h2', { textContent: `Finitions : ${nom}` }),
    el('div', { id: 'heroes', className: 'suits' }, ...TD.SUITS[h].map((s, n) => { const need = TD.SUIT_WINS[n], ok = w >= need, pic = icon(suitPic(h, n), 0); if (!ok) pic.style.filter = 'grayscale(.9) opacity(.55)';
      return el('button', { className: 'guard' + (n === suitOf(h) ? ' pick' : ''), disabled: !ok, onclick: () => { startAudio(); dress(h, n); go('suits'); } }, pic, el('b', { textContent: s.nom }), ok ? null : el('p', { textContent: need > 1 ? `Gagne ${need} parties avec ${nom} (${w})` : `Gagne une partie avec ${nom}` })); })),
    btn('Retour', () => go('heroes'), 'go')); },
  reac: () => el('div', { className: 'box wide' }, el('h2', { textContent: 'Réactions' }), el('p', { textContent: "Deux familles de tours sur le même ennemi réagissent entre elles, bien plus fort si la seconde contre son élément." }),
    el('div', { id: 'reac' }, ...Object.keys(TD.REACTIONS).map(id => {
      const R = TD.REACTIONS[id], ok = store.reac.includes(id), [a, b] = id.split('+');
      const pic = f => icon(TD.towerSprite(Object.keys(TD.TOWERS).find(q => TD.FAMILY[TD.TOWERS[q].contre] === f), 0, 1), 44);
      return el('div', {}, el('span', {}, pic(a), ' + ', pic(b)), el('b', { textContent: ok ? R.nom : '???' }), el('p', { className: 'small', textContent: ok ? R.txt : 'À découvrir' }));
    })), btn('Retour', () => go('dex'), 'go')),
  maps: () => {
    const ids = Object.keys(TD.MAPS), diff = el('div', { className: 'row' }, ...Object.keys(TD.DIFFS).filter(d => !TD.DIFFS[d].crown || Object.values(store.stars).some(n => n > 2)).map(d => btn(TD.DIFFS[d].nom, () => { store.diff = diffId = d; persist(); go('maps'); }, d === diffId ? 'pick' : '')), (() => { const b = btn('', () => { heroBack = 'maps'; go('heroes'); }, 'who'); b.append(icon(face(heroId()), 30), TD.HEROES[heroId()].nom); return b; })(), btn('Retour', () => go('title')));
    return el('div', { className: 'box wide' }, el('h2', { textContent: 'Choisis ta carte' }), el('div', { id: 'maps' }, ...ids.map((id, i) => {
      const ok = open(id) && (diffId !== 'cauchemar' || (store.stars[id] || 0) > 2), t = thumb(id, !ok);
      const st = el('span', { className: 'stars' }, ...[1, 2, 3].map(n => icon(n <= (store.stars[id] || 0) ? ICONS.star() : ICONS.nostar(), 16)), store.crowns[id] ? icon(ICONS.crown(), 16) : '');
      const b = el('button', { className: 'map', disabled: !ok, onclick: () => { startAudio(); mapId = id; newGame(); go('play'); if (store.tuto >= TUTO.length) tip('Glisse une tour près du chemin', false, 4); } }, t, el('span', { className: 'mt' }, el('span', { textContent: TD.MAPS[id].nom }), ok ? st : el('small', { textContent: open(id) ? 'Gagne-la en Difficile' : quickOn() ? `Gagne la carte ${i}` : `Vague 15 sur la carte ${i}` }), ok && store.best[id] ? el('small', { textContent: `Record : ${store.best[id]}` }) : null)); return b; }), typeof ownCard === 'function' ? ownCard() : null, store.tuto >= TUTO.length ? quickCard() : null),
      diff);
  },
  gift: () => { const box = el('div', { className: 'box' }, el('h2', { textContent: 'Don du cristal' }), el('p', { className: 'small', textContent: 'Choisis-en un : il dure toute la partie.' }),
    el('div', { id: 'gifts' }, ...sim.gift.map(k => { const G = TD.GIFTS[k], fresh = !store.gifts.includes(k);
      return el('button', { className: 'guard', disabled: true, onclick: () => { if (!sim.take(k)) return; if (fresh) store.gifts.push(k); store.run = sim.saved; persist(); go('play'); } }, el('span', { className: G.pic ? 'gp one' : 'gp' }, ...giftPics(k, G.pic ? 60 : 58)), el('b', { textContent: G.nom }), el('p', { textContent: giftTxt(k) }), fresh ? el('em', { textContent: 'Nouveau' }) : null); })));
    setTimeout(() => { for (const b of box.querySelectorAll('button')) b.disabled = false; }, 450); return box; }, // a tap meant for the battle must not choose
  pause: () => sim.rogue ? evoPause() : el('div', { className: 'box' }, el('h2', { textContent: 'Pause' }), sim.gifts.length ? el('p', { className: 'mine' }, ...sim.gifts.map(k => el('span', { title: TD.GIFTS[k].nom }, ...giftPics(k, 24), TD.GIFTS[k].nom))) : null, btn('Reprendre', () => go('play'), 'go'), btn('Réglages', () => { back = 'pause'; go('options'); }), btn('Recommencer', () => { newGame(); go('play'); }), btn('Menu', () => { newGame(); go('title'); })),
  over: () => sim.rogue ? evoEnd() : el('div', { className: 'box' }, el('h2', { textContent: 'Le cristal est brisé' }), el('p', { textContent: `${sim.day ? 'Défi du jour' : TD.MAPS[mapId].nom + ', ' + sim.diff.nom} : vague ${sim.wave}, ${sim.kills} ennemis vaincus. ${sim.quick ? 'Partie rapide.' : `${sim.day ? 'Meilleur essai' : 'Record'} : ${(sim.day ? dayLog().best : store.best[mapId]) || 0}.`}` }), recap(), btn('Réessayer', () => { newGame(); go('play'); }, 'go'), btn('Menu', () => { newGame(); go('title'); })),
  results: () => sim.rogue ? evoEnd() : sim.day ? el('div', { className: 'box' }, el('h2', { textContent: 'Défi réussi !' }), el('p', {}, icon(ICONS.medal(), 54)), el('p', { textContent: `${store.medals} médaille${store.medals > 1 ? 's' : ''}. Chaque médaille vaut une étoile de talent.` }), prizes(), starsLeft() ? btn('Talents', () => { newGame(); go('talents'); }, 'go') : null, btn('Menu', () => { newGame(); go('title'); }, starsLeft() ? '' : 'go')) : el('div', { className: 'box win' }, el('h2', { textContent: 'Victoire !' }), sim.map.own ? null : el('p', {}, ...[1, 2, 3].map(n => icon(n <= (sim.quick ? 1 : sim.diff.stars) ? ICONS.star() : ICONS.nostar(), 32))), starsLeft() && !fresh && !suitWon ? el('p', { textContent: `${starsLeft()} étoile${starsLeft() > 1 ? 's' : ''} à placer dans les talents` }) : null, el('p', { textContent: `Les ${sim.total} vagues sont repoussées, il te reste ${sim.lives} vies.` }), sim.quick && !sim.map.own && (store.stars[mapId] || 0) < 3 ? el('p', { className: 'small', textContent: 'En 30 vagues, cette carte rapporte jusqu’à trois étoiles.' }) : null, prizes(), recap(), sim.quick ? null : btn('Continuer en infini', () => { sim.goEndless(); hudKey = nextKey = ''; go('play'); }, 'go'), btn('Autre carte', () => { newGame(); go('maps'); }, sim.quick ? 'go' : ''), starsLeft() ? btn('Talents', () => { newGame(); go('talents'); }) : null, btn('Menu', () => { newGame(); go('title'); })),
};
/** A small picture of a map. */
function thumb(id, dark) {
  const t = document.createElement('canvas'), g = t.getContext('2d'); t.width = 384; t.height = 216; t.className = 'ic';
  g.drawImage(thumbs[id] || (thumbs[id] = view.paintGround(new TD.Sim({ map: id }))), 0, 0, 384, 216); if (dark) { g.fillStyle = 'rgba(24,40,64,.7)'; g.fillRect(0, 0, 384, 216); } return t;
}
function logo() { return TD.logo(); }

addEventListener('click', e => { if (e.target.closest && e.target.closest('button')) snd.on({ k: 'tap' }); });

// ---- Input keys (keyboard players and the checks)
addEventListener('keydown', e => { startAudio(); if (!e.repeat) { hit.add(e.code); down.add(e.code); } if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => down.delete(e.code));
function keys() {
  if (hit.has('Enter') && !['play', 'figures', 'offre'].includes(scene)) { if (scene !== 'pause') newGame(); go('play'); }
  else if (hit.has('KeyP') || hit.has('Escape')) { if (scene === 'play') go('pause'); else if (scene === 'pause') go('play'); }
  if (hit.has('KeyM')) setMuted(!snd.muted);
  if (scene === 'play') { if (hit.has('Space')) sim.startWave(); Object.keys(TD.TOWERS).forEach((k, i) => { if (hit.has('Digit' + (i + 1)) && sim.money >= sim.cost(k) && !(sim.rogue && (sim.full || !sim.plans.includes(k)))) choose(k); }); }
  hit.clear();
}

// ---- Loop
// Sprites are drawn once, one a frame while the title shows, so none stutters in during a fight
const warm = []; if (view.three) for (const id in TD.MAPS) { const s = new TD.Sim({ map: id }); const job = () => view.prep(s) || (thumb(id), false); job.world = true; warm.push(job); }
for (const k in TD.ENEMIES) for (let f = 0; f < 4; f++) if (TD.ENEMIES[k].phases) for (const e of TD.ENEMIES[k].phases) warm.push(() => TD.enemySprite(k, f, false, e)); else if (TD.ENEMIES[k].shell) for (const e of ['coque', 'nu']) for (const w of [false, true]) warm.push(() => TD.enemySprite(k, f, w, e)); else { if (TD.ENEMIES[k].burrow && view.three && !f) warm.push(() => { view.foe(k, 'sous'); }); warm.push(() => TD.enemySprite(k, f, false)); if (!TD.ENEMIES[k].boss) warm.push(() => TD.enemySprite(k, f, true)); }
for (const k in TD.TOWERS) for (const f of [0, 1]) { for (const l of [1, 2, 3]) warm.push(() => TD.towerSprite(k, f, l, null)); for (const p of [0, 1]) warm.push(() => TD.towerSprite(k, f, 3, p)); }

function step() {
  if (view.hold > 0) { view.hold -= STEP; return; } // a heavy kill stops time for a blink
  keys(); if (view.show && demo) stepDemo();
  if (scene !== 'play') return;
  if (auto && !sim.active && sim.wave > 0 && !sim.rogue) { autoT += STEP; if (autoT > tune.waveBreath + (sim.offer() && !sim.fierce ? TD.FIERCE.wait : 0)) { autoT = 0; sim.startWave(); } } else autoT = 0;
  for (let i = 0; i < speed; i++) sim.step(STEP);
  for (const ev of sim.fx) { view.react(ev); snd.on(ev); count(ev); if (ev.k === 'clear') { keepRun(); if (view.three && !store.camTip && ev.n >= (sim.rogue ? 2 : 5)) { store.camTip = 1; persist(); tip(matchMedia('(pointer: coarse)').matches ? 'Un doigt déplace la carte. Deux doigts zooment, et l’inclinent de haut en bas' : 'Glisse pour déplacer la carte, molette pour zoomer, clic droit pour l’incliner', false, 6); } } if (sim.rogue) evoEvent(ev); if (ev.k === 'fierce') bet = ev; if (ev.k === 'build') { buzz(12); const p = TD.PADS[sim.padAt(ev.x, ev.y)]; if (p) tip(`${p.nom} : ${p.txt}`, false, 3); } if (ev.k === 'leak') buzz(60); if (ev.k === 'boom') buzz(90); if (ev.k === 'wave') announce(ev.n); if (ev.k === 'evt') hint(ev.what); if (ev.k === 'react' && !store.reac.includes(ev.id)) { store.reac.push(ev.id); persist(); const R = TD.REACTIONS[ev.id]; tip(`Réaction découverte ! ${R.nom} : ${R.txt.toLowerCase()}`, false, 5); } if (ev.k === 'kill') replay($('h-money'), 'bump'); if (ev.k === 'leak') replay($('h-lives'), 'hurt'); if (ev.k === 'clear' && bet) { tip(bet.won ? `Vague corsée réussie : +${bet.n} pièces` : 'Vague corsée : des vies perdues, pas de prime', false, 4); bet = null; } else if (ev.k === 'clear') tip(ev.early ? `Vague appelée en avance : +${ev.bonus} pièces` : `${sim.rogue ? 'Manche' : 'Vague'} ${ev.n} ${sim.rogue ? 'passée' : 'repoussée'} : +${ev.bonus} pièces`); }
  sim.fx.length = 0;
  if (sim.rogue && sim.offers.length && !sim.active && !sim.over && scene === 'play' && !evoHold) { giftT += STEP; if (giftT > (!sim.wave ? 0.5 : sim.wave % TD.ROGUE.act ? 1 : 2.4) && !drag && !hand) { giftT = 0; snd.on({ k: 'offer' }); go('offre'); } } else if (sim.gift && !sim.over && scene === 'play') { giftT += STEP; if (giftT > 0.9 && !drag) { giftT = 0; snd.on({ k: 'offer' }); go('gift'); } } else giftT = 0;
  if (sim.over) { const o = sim.over; record(); checkFeats(); hud(); go(o === 'win' ? 'results' : 'over'); }
}
/** Every figure at once, for the checks (?scene=figures). */
function drawFigures() {
  const g = view.g, c = $('game'), k = c.width / 1000; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#10141d'; g.fillRect(0, 0, 1000, 600); g.textAlign = 'center'; g.font = '600 11px system-ui, sans-serif';
  const put = (p, i, n, y, h, s) => { const w = 1000 / n, q = Math.min((w - 10) / p.width, h / p.height), x = w * (i + 0.5); g.drawImage(p, x - p.width * q / 2, y - p.height * q, p.width * q, p.height * q); if (s) { g.fillStyle = '#93a0b6'; g.fillText(s, x, y + 14); } };
  const E = Object.keys(TD.ENEMIES), T = Object.keys(TD.TOWERS); E.forEach((q, i) => put(TD.enemySprite(q, 0), i % 11, 11, 80 + (i / 11 | 0) * 100, 70, TD.ENEMIES[q].nom.split(' ')[0]));
  T.forEach((q, i) => { [1, 2, 3].forEach(l => put(TD.towerSprite(q, 0, l), i * 5 + l - 1, 40, 340, 60)); put(TD.towerSprite(q, 0, 3, 0), i * 5 + 3, 40, 340, 60, TD.TOWERS[q].nom); put(TD.towerSprite(q, 0, 3), i, 8, 460, 100); }); Object.keys(TD.HEROES).forEach((q, i) => put(TD.towerSprite(q, 0, 1), i, 5, 580, 100, TD.HEROES[q].nom));
}
function drawFrame(dt = STEP) {
  snd.play(scene === 'title' || scene === 'maps' || scene === 'dex' || scene === 'reac' || scene === 'day' || scene === 'talents' || ['heroes', 'suits', 'options', 'atelier', 'partage', 'evo', 'labo', 'feats', 'looks'].includes(scene) ? 'menu' : sim.enemies.some(e => e.def.boss) ? 'boss' : (sim.map.like || sim.mapId) + (sim.active ? 'X' : '')); snd.danger = scene === 'play' && sim.lives < sim.maxLives * 0.34; snd.tick();
  if (scene === 'figures') { view.setMap(sim); drawFigures(); return; }
  for (let i = scene === 'play' || view.three ? 1 : 4; i-- && warm.length;) { const n = scene === 'play' ? warm.findIndex(f => !f.world) : 0; if (n < 0) break; if (warm[n]() !== true) warm.splice(n, 1); } // the worlds wait for a menu
  view.draw(view.show ? demo : sim, view.show ? {} : ui, dt); hud(); tutorial();
  if (heroBtn) { const c = sim.heroCd, n = Math.ceil(c), st = !sim.hero ? 'hero put' : c > 0 || !sim.active ? 'hero' : 'hero on'; if (heroBtn.n !== n) { heroBtn.n = n; heroBtn.lastChild.textContent = n || ''; } if (heroBtn.className !== st) heroBtn.className = st; heroBtn.children[1].style.setProperty('--cd', sim.hero ? (c / (sim.hero.def.power.cd * sim.mod('cd', 1)) * 100).toFixed(1) + '%' : '0%'); }
  for (const k in spellBtns) { const c = sim.cds[k], b = spellBtns[k], n = Math.ceil(c); if (b.n !== n) { b.n = n; b.lastChild.textContent = n || ''; } b.children[1].style.setProperty('--cd', (c / sim.cdOf(k) * 100).toFixed(1) + '%'); }
  const B = sim.enemies.find(e => e.def.boss); $('boss').classList.toggle('on', !!B);
  if (B && B.id !== bossSeen && B.d > 95 && scene === 'play') { bossSeen = B.id; snd.on({ k: 'boss' }); $('stage').classList.add('cine'); setTimeout(() => $('stage').classList.remove('cine'), 2600); $('banner').textContent = B.def.nom; replay($('banner'), 'on'); if ((store.bossTips || 0) < 2) { store.bossTips = (store.bossTips || 0) + 1; persist(); setTimeout(() => { if (scene === 'play') tip('Un boss ! Tes tours rapides lui font bien plus mal que tes tours de zone', false, 5); }, 2700); } }
  if (B) { $('boss').firstChild.textContent = B.def.nom; const b = $('boss').querySelector('b'); b.style.width = Math.max(0, B.hp / B.max * 100) + '%'; b.style.background = TD.ELEMENTS[B.el].c; }
  if (foeT > 0 && scene === 'play' && (foeT -= dt) <= 0) $('foe').classList.remove('on');
  if (ui.pad && (ui.pad.t -= dt) <= 0) ui.pad = null;
  { const off = !view.three || !view.free || view.back || scene !== 'play'; if ($('b-cam').hidden !== off) $('b-cam').hidden = off; }
  if ((buffT -= dt) <= 0) { buffT = 0.2; showBuffs(); }
  if (tipT > 0 && (tipT -= dt) <= 0) { $('tip').className = ''; if (tips.length) { const [s, n] = tips.shift(); tip(s, false, n); } }
}
if (store.tuto == null) store.tuto = Object.keys(store.best).length ? TUTO.length : 0; // players from before the tutorial skip it
$('hint').append('', el('button', { textContent: 'Passer', onclick: () => { store.tuto = TUTO.length; persist(); } })); $('point').append(icon(ICONS.finger()));
// Right after a quick drag the browser may swallow a tap: the button is then pressed here.
let pressed = null, clicked = 0, forced = 0;
addEventListener('pointerdown', ev => { pressed = ev.pointerType === 'touch' ? ev.target.closest('button') : null; }, true);
addEventListener('pointercancel', () => { pressed = null; }, true);
addEventListener('click', ev => { if (!ev.isTrusted) return; if (performance.now() - forced < 400) { ev.stopPropagation(); ev.preventDefault(); return; } clicked = performance.now(); }, true);
addEventListener('pointerup', ev => {
  const b = pressed, t = performance.now(); pressed = null; if (!b || !b.onclick || document.elementFromPoint(ev.clientX, ev.clientY)?.closest('button') !== b) return;
  setTimeout(() => { if (clicked < t && b.isConnected) { forced = performance.now(); b.click(); } }, 90);
}, true);
let last, acc = 0;
// A slow phone drops the weather and most sparks, for good; the rules never change.
let slow = 0;
function tick() {
  const now = clock.now(), d = Math.min(now - last, 0.25); last = now; if (view.slow > 0) { view.slow -= d; acc += d * (scene === 'play' ? 0.25 : 1); } else acc += d;
  if (scene === 'play' && !view.lite && !warm.some(f => !f.world)) { slow = Math.max(0, slow + (d > 0.03 && d < 0.2 ? d : -d * 2)); if (slow > 2) { slow = 0; if (view.three) { view.slower(); store.set.level = view.level; persist(); } else view.lite = true; } }
  while (acc >= STEP) { step(); acc -= STEP; }
  drawFrame(d);
}
function frame() { requestAnimationFrame(frame); tick(); } // the next frame is asked for first: an error in one must not stop the pictures
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }
document.addEventListener('visibilitychange', () => { snd.sleep(document.hidden); if (document.hidden && scene === 'play') go('pause'); });
// Android's back button pauses, or steps back a screen
history.pushState(1, '');
addEventListener('popstate', () => { history.pushState(1, ''); if (scene === 'play') { if (ui.place || ui.spell) choose(null); else go('pause'); } else if (scene === 'pause') go('play'); else if (scene === 'reac') go('dex'); else if (scene === 'offre') { evoHold = true; go('play'); } else if (scene === 'labo') go('evo'); else if (scene === 'evo') go('title'); else if (scene === 'maps' || scene === 'dex' || scene === 'talents' || scene === 'day' || scene === 'options') go(scene === 'options' ? back : 'title'); });
if (location.protocol.startsWith('http')) document.head.append(el('link', { rel: 'manifest', href: 'manifest.webmanifest' }));
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('contextmenu', e => e.preventDefault());

// A phone may take the graphics back while the game sleeps: start again from the last wave kept.
$('gl').addEventListener('webglcontextrestored', () => { keepRun(); location.reload(); });

window.game = {
  get scene() { return scene; },
  get state() { return { t: sim.t, wave: sim.wave, lives: sim.lives, money: sim.money, kills: sim.kills, towers: sim.towers.length, enemies: sim.enemies.length, place: ui.place }; },
  get sim() { return sim; }, ui, get events() { return events; },
  press(c) { hit.add(c); }, hold(c, on) { on ? down.add(c) : down.delete(c); },
  step(n = 1, draw = true) { for (let i = 0; i < n; i++) step(); if (draw) drawFrame(); },
};

// ---- Start
$('h-lives').append(icon(ICONS.heart(), 34), ' '); $('h-money').append(icon(ICONS.coin(), 34), ' '); $('h-wave').append(icon(ICONS.flag(), 32), ' '); $('h-slots').append(icon(ICONS.plan(), 32), ' ');
$('b-pause').append(icon(ICONS.pause(), 26));
applySet(); buildShop(); buildSpells(); newGame(); go(params.get('scene') || 'title');
last = clock.now();
if (params.get('manual') === '1') drawFrame(); else { requestAnimationFrame(frame); setInterval(timer, 50); }
