// PROTOTYPE - NOT FOR PRODUCTION
// Screens, touch, the interface and the loop. Keeps the one-shot starter's check hooks (window.game).
'use strict';
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value });
const STEP = 1 / 60;
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const $ = id => document.getElementById(id), events = [];
const view = new TD.View($('game')), hit = new Set(), down = new Set();
const ui = { place: null, ghost: null, sel: null };
let sim, scene, speed = 1, auto = false, autoT = 0, mapId = 'prairie', diffId = 'normal';

// ---- What stays between games, on the device only
const SAVE = 'elemental-td-1';
const store = Object.assign({ stars: {}, best: {}, run: null, seen: [] }, (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })());
store.set = Object.assign({ musique: true, sons: true, vibre: true, auto: false, speed: 1 }, store.set);
function persist() { try { localStorage.setItem(SAVE, JSON.stringify(store)); } catch { /* private window: the game still plays */ } }
/** A map opens once wave 15 was reached, or a win earned, on the one before it. */
function open(id) { const ids = Object.keys(TD.MAPS), i = ids.indexOf(id); return i === 0 || store.stars[ids[i - 1]] > 0 || (store.best[ids[i - 1]] || 0) >= 15; }
function record() { const n = sim.over === 'win' ? sim.wave : sim.wave - 1; store.best[mapId] = Math.max(store.best[mapId] || 0, n); if (sim.over === 'win') store.stars[mapId] = Math.max(store.stars[mapId] || 0, sim.diff.stars); store.run = null; persist(); }
/** Keeps the run after each wave, so a call or a closed app never loses a game. */
function keepRun() { store.run = sim.active || sim.over ? store.run : sim.snapshot(); store.set.speed = speed; store.set.auto = auto; persist(); }

// ---- Sound and vibration (js/audio.js)
const snd = TD.audio, startAudio = snd.start;
function setMuted(on) { snd.muted = on; snd.apply(); }
addEventListener('tune', () => { snd.apply(); if (sim) sim.refresh(); });
function buzz(ms) { if (store.set.vibre && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); }

// ---- Small helpers
function icon(cv, h, cls = 'ic') { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); c.className = cls; if (h) c.style.height = h + 'px'; return c; }
function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; }
const ICONS = {
  coin: () => new TD.Px(12, 12).ell(6, 6, 5, 5, 'or', 0.1).dots([[5, 4, 2, 5]], '#d89820').canvas(),
  heart: () => new TD.Px(13, 12).ell(4, 4.5, 3, 3, 'rouge', 0.1).ell(9, 4.5, 3, 3, 'rouge', 0.1).poly([[1, 5], [12, 5], [6.5, 11]], 'rouge', 0.1).dots([[3, 3, 2, 1]], '#fff').canvas(),
  flag: () => new TD.Px(12, 13).cyl(2, 1, 2, 11, 'bois').poly([[4, 1], [11, 4], [4, 7]], 'bleu', 0.2).canvas(),
  pause: () => new TD.Px(12, 12).cyl(2, 1, 3, 10, 'fer').cyl(7, 1, 3, 10, 'fer').canvas(),
  meteore: () => new TD.Px(22, 22).poly([[10, 10], [21, 0], [19, 7], [22, 9], [15, 16]], 'feu', 0.2).ell(8, 14, 6.5, 6.5, 'lave', 0.1).dots([[6, 11, 3, 1], [8, 15, 2, 2], [4, 15, 2, 1]], '#ffa03c').canvas(),
  sablier: () => new TD.Px(22, 22).poly([[5, 3], [17, 3], [12, 11], [17, 19], [5, 19], [10, 11]], 'glace', 0.2).cyl(3, 1, 16, 3, 'laiton').cyl(3, 18, 16, 3, 'laiton').dots([[9, 6, 4, 2], [10, 9, 2, 5], [8, 15, 6, 2]], '#e0a830').canvas(),
  surcharge: () => new TD.Px(22, 22).ell(11, 11, 9.5, 9.5, 'bleu', 0.1).poly([[13, 2], [5, 12], [10, 12], [8, 20], [17, 9], [12, 9], [15, 2]], 'or', 0.2).canvas(),
  star: () => new TD.Px(15, 15).poly([[7.5, 1], [9.5, 5.5], [14, 6], [10.5, 9], [11.5, 14], [7.5, 11.5], [3.5, 14], [4.5, 9], [1, 6], [5.5, 5.5]], 'or', 0.15).canvas(),
  nostar: () => new TD.Px(15, 15).poly([[7.5, 1], [9.5, 5.5], [14, 6], [10.5, 9], [11.5, 14], [7.5, 11.5], [3.5, 14], [4.5, 9], [1, 6], [5.5, 5.5]], 'pierre', -0.1).canvas(),
  play: () => new TD.Px(12, 12).poly([[2, 1], [11, 6], [2, 11]], 'vert', 0.1).canvas(),
};
const thumbs = {};
let tipT = 0;
function tip(s, bad, sec = 1.6) { const n = $('tip'); n.textContent = s; n.className = 'on' + (bad ? ' bad' : ''); tipT = sec; }
const TYPE = { rapide: 'tir rapide', zone: 'tir de zone' };
const WHY = { bord: 'Trop près du bord', chemin: 'Trop près du chemin', tour: "Trop près d'une autre tour", obstacle: 'Un obstacle gêne' };

// ---- Shop: one line per element to counter, a rapid tower and an area tower
const cards = {}, badges = {};
function buildShop() {
  const s = $('shop'); s.replaceChildren(el('span', { className: 'h' }), el('span', { className: 'h', textContent: 'Rapide' }), el('span', { className: 'h', textContent: 'Zone' }));
  for (const e in TD.ELEMENTS) {
    const badge = el('div', { className: 'el', title: 'Contre ' + TD.ELEMENTS[e].nom }, icon(TD.elementSprite(e), 24)); badge.style.background = TD.ELEMENTS[e].d; s.append(badge); badges[e] = badge;
    for (const type of ['rapide', 'zone']) {
      const k = Object.keys(TD.TOWERS).find(q => TD.TOWERS[q].contre === e && TD.TOWERS[q].type === type), d = TD.TOWERS[k];
      const b = el('button', { className: 'card' }, icon(TD.towerSprite(k, 0, 1)), el('span', { textContent: d.cost }));
      b.setAttribute('aria-label', `${d.nom}, ${TYPE[type]}, fort contre ${TD.ELEMENTS[e].nom}, ${d.cost} pièces`);
      b.addEventListener('pointerdown', ev => { ev.preventDefault(); startAudio(); dragFrom(k, ev); });
      cards[k] = b; s.append(b);
    }
  }
}
function choose(k) {
  endAim();
  ui.place = k; ui.ghost = null; ui.sel = null; showInfo();
  for (const q in cards) cards[q].classList.toggle('on', q === k);
  if (k) { const d = TD.TOWERS[k]; tip(`${d.nom} : ${TYPE[d.type]}, fort contre ${TD.ELEMENTS[d.contre].nom}`, false, 4); }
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
function placeSpells() { const m = $('game').getBoundingClientRect(), s = $('stage').getBoundingClientRect(), h = innerWidth >= 1000 && innerHeight >= 700 ? 60 : 46; $('spells').style.left = m.left - s.left + 5 + 'px'; $('spells').style.top = Math.min(m.bottom - s.top - h - 4, s.height - h - 2) + 'px'; }
addEventListener('resize', placeSpells);
function endAim() { ui.spell = ui.aim = null; spellBtns.meteore.classList.remove('on'); }

// ---- Touch: tap a card then the map, or drag the card onto the map
const toMap = (cx, cy) => { const r = $('game').getBoundingClientRect(); return { x: (cx - r.left) / r.width * 1280, y: (cy - r.top) / r.height * 720, in: cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom }; };
const LIFT = 46; // while a finger drags, the tower floats above it so it stays visible
let drag = null;
function dragFrom(k, ev) {
  if (scene !== 'play') return;
  if (sim.money < TD.TOWERS[k].cost) { tip(`Il manque ${TD.TOWERS[k].cost - sim.money} pièces`, true); return; }
  const again = ui.place === k; choose(k); drag = { x: ev.clientX, y: ev.clientY, moved: false, again, card: true, touch: ev.pointerType !== 'mouse' };
}
function ghostAt(cx, cy, lift) {
  let p = toMap(cx, cy - (lift ? LIFT : 0));
  if (ui.spell) { ui.aim = p.in ? { x: p.x, y: p.y } : null; return; }
  if (p.in) p = Object.assign(sim.snap(p.x, p.y), { in: true });
  ui.ghost = p.in ? { x: p.x, y: p.y, kind: ui.place, why: sim.canPlace(p.x, p.y) } : null;
  if (ui.ghost) ui.ghost.ok = !ui.ghost.why;
}
$('game').addEventListener('pointerdown', ev => {
  startAudio(); if (scene !== 'play') return; ev.preventDefault();
  if (ui.place || ui.spell) { drag = { x: ev.clientX, y: ev.clientY, moved: false, touch: ev.pointerType !== 'mouse' }; ghostAt(ev.clientX, ev.clientY); return; }
  const p = toMap(ev.clientX, ev.clientY); let best = null, bd = 52;
  for (const t of sim.towers) { const d = Math.hypot(t.x - p.x, t.y - 20 - p.y); if (d < bd) { bd = d; best = t; } }
  ui.sel = best === ui.sel ? null : best; showInfo();
});
addEventListener('pointermove', ev => {
  if (!drag) { if ((ui.place || ui.spell) && ev.pointerType === 'mouse' && scene === 'play') ghostAt(ev.clientX, ev.clientY); return; }
  if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 10) drag.moved = true;
  if (drag.moved) ghostAt(ev.clientX, ev.clientY, drag.touch);
});
addEventListener('pointerup', ev => {
  const d = drag; drag = null; if (!d) return;
  if (ui.spell) { if (d.card && !d.moved) return; if (ui.aim) { sim.cast(ui.spell, ui.aim.x, ui.aim.y); $('tip').className = ''; } endAim(); return; }
  if (!ui.place) return;
  if (d.card && !d.moved) { if (d.again) choose(null); return; }
  if (!ui.ghost) { choose(null); return; }
  tryBuild();
});
addEventListener('pointercancel', () => { drag = null; ui.ghost = null; endAim(); });
function tryBuild() {
  const { x, y, why, kind } = ui.ghost;
  if (why) { tip(WHY[why], true); if (drag === null) ui.ghost = null; return; }
  if (sim.build(kind, x, y)) { choose(null); $('tip').className = ''; tipT = 0; }
}

// ---- The selected tower's sheet
const MODES = { premier: 'Premier', dernier: 'Dernier', fort: 'Plus fort', proche: 'Plus proche' };
function showInfo() {
  const t = ui.sel, box = $('info'); box.hidden = !t; $('shop').hidden = !!t; if (!t) return;
  const d = t.def;
  const name = t.spec == null ? `${d.nom} ${t.lvl}` : TD.SPECS[t.k][t.spec].nom, m = Object.keys(MODES);
  box.replaceChildren(
    el('div', { className: 'meta' },
      el('h3', {}, el('span', {}, icon(TD.elementSprite(d.contre), 18), ' ' + name), el('button', { textContent: '×', ariaLabel: 'Fermer', onclick: () => { ui.sel = null; showInfo(); } })),
      el('p', { textContent: `Dégâts ${Math.round(t.s.dmg)} · ${t.s.rate.toFixed(1)}/s` }), el('p', { id: 'i-dealt' })),
    el('div', { className: 'ups' }, ...upgradeButtons(t),
      el('div', { className: 'row' },
        el('button', { textContent: MODES[t.mode], title: 'Cible visée', onclick: () => { t.mode = m[(m.indexOf(t.mode) + 1) % 4]; tip('Vise : ' + MODES[t.mode]); showInfo(); } }),
        el('button', { textContent: `Vente ${sim.sellValue(t)}`, onclick: () => { sim.sell(t); ui.sel = null; showInfo(); } }))));
  hudKey = '';
}

function upgradeButtons(t) {
  const c = sim.upgradeCost(t), mk = (title, txt, spec) => {
    const b = el('button', { className: 'up' }, el('span', { textContent: title }), el('span', {}, icon(ICONS.coin(), 14), ' ' + c), txt ? el('small', { textContent: txt }) : null);
    b.dataset.cost = c; b.onclick = () => { if (sim.money < c) { tip(`Il manque ${c - sim.money} pièces`, true); return; } sim.upgrade(t, spec); showInfo(); }; return b;
  };
  if (c == null) return [el('p', { textContent: TD.SPECS[t.k][t.spec].txt })];
  if (t.lvl < 3) return [mk('Niveau ' + (t.lvl + 1), `Dégâts ${Math.round(t.s.dmg)} → ${Math.round(t.s.dmg * tune.upDmg)}`)];
  return TD.SPECS[t.k].map((s, i) => { const b = mk(s.nom, s.txt, i); b.prepend(icon(TD.towerSprite(t.k, 0, 3, i), 38)); b.classList.add('spec'); return b; });
}

// ---- News: the wave banner, and a sheet the first time an enemy kind shows up
const seen = new Set(store.seen); let foeT = 0;
function replay(n, cls) { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); }
function announce(n) {
  const boss = sim.waveDef(n).map(g => g[0]).find(q => TD.ENEMIES[q].boss);
  $('banner').textContent = boss ? TD.ENEMIES[boss].nom + ' !' : 'Vague ' + n; if (boss) snd.on({ k: 'boss' });
  const k = [...new Set(sim.waveDef(n).map(g => g[0]))].find(q => !seen.has(q)); if (k) { seen.add(k); store.seen = [...seen]; foeSheet(k); }
}
function foeSheet(k) {
  const d = TD.ENEMIES[k], vs = el('span', { className: 'vs', textContent: d.phases ? 'Il te faudra les quatre réponses' : 'Réponds avec' });
  for (const q in TD.TOWERS) if (!d.phases && TD.TOWERS[q].contre === d.el) vs.append(icon(TD.towerSprite(q, 0, 1), 36));
  $('foe').replaceChildren(icon(TD.enemySprite(k, 0), Math.min(64, TD.enemySprite(k, 0).height * 1.8)), el('div', {}, el('p', {}, el('b', { textContent: d.nom }), ' ', icon(TD.elementSprite(d.el), 16)), d.txt ? el('p', { textContent: d.txt }) : null, vs));
  $('foe').classList.add('on'); foeT = 7;
}
$('foe').onclick = () => { $('foe').classList.remove('on'); foeT = 0; };

// ---- HUD: rewritten only when a number changes
let hudKey = '';
function hud() {
  const key = [sim.lives, sim.money, sim.wave, sim.active, speed, scene, ui.sel ? ui.sel.kills : ''].join();
  if (key === hudKey) return; hudKey = key;
  $('h-lives').lastChild.data = sim.lives; $('h-money').lastChild.data = sim.money; $('h-wave').lastChild.data = sim.endless ? sim.wave : `${sim.wave}/${sim.total}`;
  for (const k in cards) cards[k].classList.toggle('poor', sim.money < TD.TOWERS[k].cost);
  $('b-speed').textContent = '×' + speed;
  if (ui.sel && $('i-dealt')) $('i-dealt').textContent = `Vaincus ${ui.sel.kills}`;
  for (const b of document.querySelectorAll('.up')) b.classList.toggle('poor', sim.money < +b.dataset.cost);
  nextButton();
}
let nextKey = '';
function nextButton() {
  const b = $('b-next'), n = sim.wave + 1, def = sim.waveDef(n), key = n + '' + sim.active; if (key === nextKey) return; nextKey = key;
  b.disabled = sim.active || !def; b.className = sim.active ? '' : 'go';
  for (const e in badges) badges[e].classList.toggle('next', !sim.active && !!def && def.some(g => (TD.ENEMIES[g[0]].phases || [TD.ENEMIES[g[0]].el]).includes(e))); // the elements about to come
  const foes = el('span', { className: 'foes' });
  if (def) for (const k of new Set(def.map(g => g[0]))) foes.append(icon(TD.enemySprite(k, 0), 20));
  b.replaceChildren(el('span', { textContent: sim.active ? `Ensuite` : `Vague ${n}` }), foes);
  b.setAttribute('aria-label', def ? `Lancer la vague ${n}` : 'Dernière vague');
}
$('b-next').onclick = () => { startAudio(); if (scene === 'play') sim.startWave(); };
$('b-speed').onclick = () => { speed = speed % 3 + 1; store.set.speed = speed; persist(); };
$('b-pause').onclick = () => { startAudio(); if (scene === 'play') go('pause'); };

// ---- Screens
function go(s) {
  scene = s; if (s === 'title') back = 'title'; const box = $('screen'); box.className = s === 'play' || s === 'figures' ? '' : 'on'; box.replaceChildren(); choose(null);
  if (SCREENS[s]) box.append(SCREENS[s]());
}
let back = 'title';
function applySet() { snd.music = store.set.musique; snd.sfx = store.set.sons; auto = store.set.auto; speed = store.set.speed; snd.apply(); }
function resume() { const s = TD.Sim.restore(store.run, { fx: true }); if (!s) { store.run = null; persist(); go('title'); return; } mapId = s.mapId; diffId = s.diffId; newGame(s); go('play'); }
function newGame(from) { sim = from || new TD.Sim({ map: mapId, diff: diffId, seed: Number(params.get('seed')) || CONFIG.seed, fx: true }); view.setMap(sim); ui.sel = ui.place = ui.ghost = null; hudKey = nextKey = ''; showInfo(); foeT = 0; $('foe').classList.remove('on'); }
const btn = (t, f, cls = '') => el('button', { textContent: t, className: cls, onclick: () => { startAudio(); f(); } });
const SCREENS = {
  title: () => el('div', { className: 'box' }, logo(), store.run ? null : el('p', { textContent: 'Chaque tour est forte contre un seul élément. Regarde la vague qui arrive et réponds-lui !' }), store.run ? btn(`Continuer (vague ${store.run.wave + 1})`, resume, 'go') : null, btn(store.run ? 'Nouvelle partie' : 'Jouer', () => go('maps'), store.run ? '' : 'go'), btn('Réglages', () => go('options')), btn('Bestiaire', () => go('dex'))),
  options: () => { const f = (k, t) => btn(`${t} : ${store.set[k] ? 'oui' : 'non'}`, () => { store.set[k] = !store.set[k]; applySet(); persist(); go('options'); }); return el('div', { className: 'box' }, el('h2', { textContent: 'Réglages' }), f('musique', 'Musique'), f('sons', 'Sons'), f('vibre', 'Vibrations'), f('auto', 'Vagues auto'), el('br'), btn('Retour', () => go(back), 'go')); },
  dex: () => el('div', { className: 'box wide' }, el('h2', { textContent: 'Bestiaire' }), el('div', { id: 'dex' }, ...Object.keys(TD.ENEMIES).map(k => { const d = TD.ENEMIES[k], ok = seen.has(k); const c = icon(TD.enemySprite(k, 0), 52); if (!ok) c.style.filter = 'brightness(0)'; return el('div', {}, c, el('p', {}, ok ? d.nom + ' ' : '???', ok ? icon(TD.elementSprite(d.el), 15) : null), el('p', { className: 'small', textContent: ok ? d.txt : 'Pas encore croisé' })); })), btn('Retour', () => go('title'), 'go')),
  maps: () => {
    const ids = Object.keys(TD.MAPS), diff = el('div', { className: 'row' }, ...Object.keys(TD.DIFFS).map(d => btn(TD.DIFFS[d].nom, () => { diffId = d; go('maps'); }, d === diffId ? 'pick' : '')));
    return el('div', { className: 'box wide' }, el('h2', { textContent: 'Choisis ta carte' }), el('div', { id: 'maps' }, ...ids.map((id, i) => {
      const ok = open(id), t = document.createElement('canvas'); t.width = 256; t.height = 144; t.className = 'ic'; const g = t.getContext('2d');
      g.drawImage(thumbs[id] || (thumbs[id] = view.paintGround(new TD.Sim({ map: id }))), 0, 0, 256, 144); if (!ok) { g.fillStyle = 'rgba(24,40,64,.7)'; g.fillRect(0, 0, 256, 144); }
      const st = el('span', { className: 'stars' }, ...[1, 2, 3].map(n => icon(n <= (store.stars[id] || 0) ? ICONS.star() : ICONS.nostar(), 16)));
      const b = el('button', { className: 'map', disabled: !ok, onclick: () => { startAudio(); mapId = id; newGame(); go('play'); tip('Glisse une tour près du chemin', false, 6); } }, t, el('span', { textContent: TD.MAPS[id].nom }), ok ? st : el('small', { textContent: `Atteins la vague 15 de la carte ${i}` })); return b; })),
      diff, btn('Retour', () => go('title')));
  },
  pause: () => el('div', { className: 'box' }, el('h2', { textContent: 'Pause' }), btn('Reprendre', () => go('play'), 'go'), btn('Réglages', () => { back = 'pause'; go('options'); }), btn('Recommencer', () => { newGame(); go('play'); }), btn('Menu', () => { newGame(); go('title'); })),
  over: () => el('div', { className: 'box' }, el('h2', { textContent: 'Le cristal est brisé' }), el('p', { textContent: `${TD.MAPS[mapId].nom}, ${sim.diff.nom} : vague ${sim.wave}, ${sim.kills} ennemis vaincus. Record : ${store.best[mapId] || 0}.` }), btn('Réessayer', () => { newGame(); go('play'); }, 'go'), btn('Menu', () => { newGame(); go('title'); })),
  results: () => el('div', { className: 'box' }, el('h2', { textContent: 'Victoire !' }), el('p', { textContent: `Les ${sim.total} vagues sont repoussées, il te reste ${sim.lives} vies.` }), btn('Continuer en infini', () => { sim.goEndless(); hudKey = nextKey = ''; go('play'); }, 'go'), btn('Autre carte', () => { newGame(); go('maps'); }), btn('Menu', () => { newGame(); go('title'); })),
};
function logo() {
  const c = document.createElement('canvas'), w = TD.textW('ÉLÉMENTAL TD') + 6; c.id = 'logo'; c.width = w; c.height = 18; c.style.width = Math.min(w * 5, innerWidth * 0.7) + 'px';
  TD.text(c.getContext('2d'), 'ÉLÉMENTAL TD', 3, 6, '#f8d048', 0, '#28405c'); return c;
}

// ---- Input keys (keyboard players and the checks)
addEventListener('keydown', e => { startAudio(); if (!e.repeat) { hit.add(e.code); down.add(e.code); } if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => down.delete(e.code));
function keys() {
  if (hit.has('Enter') && scene !== 'play' && scene !== 'figures') { if (scene !== 'pause') newGame(); go('play'); }
  else if (hit.has('KeyP') || hit.has('Escape')) { if (scene === 'play') go('pause'); else if (scene === 'pause') go('play'); }
  if (hit.has('KeyM')) setMuted(!snd.muted);
  if (scene === 'play') { if (hit.has('Space')) sim.startWave(); Object.keys(TD.TOWERS).forEach((k, i) => { if (hit.has('Digit' + (i + 1)) && sim.money >= TD.TOWERS[k].cost) choose(k); }); }
  hit.clear();
}

// ---- Loop
// Sprites are drawn once, one a frame while the title shows, so none stutters in during a fight
const warm = [];
for (const k in TD.ENEMIES) for (let f = 0; f < 4; f++) if (TD.ENEMIES[k].phases) for (const e of TD.ENEMIES[k].phases) warm.push(() => TD.enemySprite(k, f, false, e)); else { warm.push(() => TD.enemySprite(k, f, false)); if (!TD.ENEMIES[k].boss) warm.push(() => TD.enemySprite(k, f, true)); }
for (const k in TD.TOWERS) for (const f of [0, 1]) { for (const l of [1, 2, 3]) warm.push(() => TD.towerSprite(k, f, l, null)); for (const p of [0, 1]) warm.push(() => TD.towerSprite(k, f, 3, p)); }

function step() {
  keys();
  if (scene !== 'play') return;
  if (auto && !sim.active && sim.wave > 0) { autoT += STEP; if (autoT > tune.waveBreath) { autoT = 0; sim.startWave(); } } else autoT = 0;
  for (let i = 0; i < speed; i++) sim.step(STEP);
  for (const ev of sim.fx) { view.react(ev); snd.on(ev); if (ev.k === 'clear') keepRun(); if (ev.k === 'build') buzz(12); if (ev.k === 'leak') buzz(60); if (ev.k === 'boom') buzz(90); if (ev.k === 'wave') announce(ev.n); if (ev.k === 'kill') replay($('h-money'), 'bump'); if (ev.k === 'leak') replay($('hud'), 'hurt'); if (ev.k === 'clear') tip(`Vague ${ev.n} repoussée : +${ev.bonus} pièces`); }
  sim.fx.length = 0;
  if (sim.over) { const o = sim.over; record(); go(o === 'win' ? 'results' : 'over'); }
}
function drawFigures() {
  const g = view.g; g.fillStyle = '#7ccb70'; g.fillRect(0, 0, 512, 288); let i = 0;
  for (const k of TD.KINDS) { const s = TD.enemySprite(k, 0), x = 34 + (i % 8) * 63, y = 70; g.drawImage(s, x - (s.width >> 1), y - s.height); TD.text(g, TD.ENEMIES[k].nom.split(' ')[0], x, y + 6, '#fff', 0.5, '#203040'); i++; }
  i = 0; for (const k in TD.TOWERS) { const x = 34 + i * 63; g.drawImage(TD.towerSprite(k, 0, 1), x - 21, 100); g.drawImage(TD.towerSprite(k, 0, 3), x - 21, 170); TD.text(g, TD.TOWERS[k].nom.split(' ')[0], x, 226, '#fff', 0.5, '#203040'); i++; }
}
function drawFrame(dt = STEP) {
  snd.play(scene === 'title' || scene === 'maps' || scene === 'dex' || scene === 'options' ? 'menu' : sim.enemies.some(e => e.def.boss) ? 'boss' : sim.active ? 'combat' : 'calme'); snd.tick();
  if (scene === 'figures') { drawFigures(); return; }
  for (let i = scene === 'play' ? 1 : 4; i-- && warm.length;) warm.shift()();
  view.draw(sim, ui, dt); hud();
  for (const k in spellBtns) { const c = sim.cds[k], b = spellBtns[k], n = Math.ceil(c); if (b.n !== n) { b.n = n; b.lastChild.textContent = n || ''; } b.children[1].style.height = c / TD.SPELLS[k].cd * 100 + '%'; }
  const B = sim.enemies.find(e => e.def.boss); $('boss').classList.toggle('on', !!B);
  if (B) { $('boss').firstChild.textContent = B.def.nom; const b = $('boss').querySelector('b'); b.style.width = Math.max(0, B.hp / B.max * 100) + '%'; b.style.background = TD.ELEMENTS[B.el].c; }
  if (foeT > 0 && scene === 'play' && (foeT -= dt) <= 0) $('foe').classList.remove('on');
  if (tipT > 0 && (tipT -= dt) <= 0) $('tip').className = '';
}
let last, acc = 0;
function tick() {
  const now = clock.now(), d = Math.min(now - last, 0.25); acc += d; last = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  drawFrame(d);
}
function frame() { tick(); requestAnimationFrame(frame); }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }
document.addEventListener('visibilitychange', () => { snd.sleep(document.hidden); if (document.hidden && scene === 'play') go('pause'); });
// Android's back button pauses, or steps back a screen
history.pushState(1, '');
addEventListener('popstate', () => { history.pushState(1, ''); if (scene === 'play') { if (ui.place || ui.spell) choose(null); else go('pause'); } else if (scene === 'pause') go('play'); else if (scene === 'maps' || scene === 'dex' || scene === 'options') go(scene === 'options' ? back : 'title'); });
if (location.protocol.startsWith('http')) document.head.append(el('link', { rel: 'manifest', href: 'manifest.webmanifest' }));
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('contextmenu', e => e.preventDefault());

window.game = {
  get scene() { return scene; },
  get state() { return { t: sim.t, wave: sim.wave, lives: sim.lives, money: sim.money, kills: sim.kills, towers: sim.towers.length, enemies: sim.enemies.length, place: ui.place }; },
  get sim() { return sim; }, ui, get events() { return events; },
  press(c) { hit.add(c); }, hold(c, on) { on ? down.add(c) : down.delete(c); },
  step(n = 1, draw = true) { for (let i = 0; i < n; i++) step(); if (draw) drawFrame(); },
};

// ---- Start
$('h-lives').append(icon(ICONS.heart(), 18), ' '); $('h-money').append(icon(ICONS.coin(), 18), ' '); $('h-wave').append(icon(ICONS.flag(), 18), ' ');
$('b-pause').append(icon(ICONS.pause(), 20));
applySet(); buildShop(); buildSpells(); placeSpells(); newGame(); go(params.get('scene') || 'title');
last = clock.now();
if (params.get('manual') === '1') drawFrame(); else { requestAnimationFrame(frame); setInterval(timer, 50); }
