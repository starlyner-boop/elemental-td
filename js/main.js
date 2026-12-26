// PROTOTYPE - NOT FOR PRODUCTION
// Screens, touch, the interface and the loop. Keeps the one-shot starter's check hooks (window.game).
'use strict';
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value });
const STEP = 1 / 60;
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const $ = id => document.getElementById(id), events = [];
const view = makeView(), hit = new Set(), down = new Set();
const ui = { place: null, ghost: null, sel: null };
/** The 3D view, or the flat one on a device without WebGL2, when the player asked for it, or with ?view=2d. */
function makeView() {
  let want = params.get('view'); try { want = want || JSON.parse(localStorage.getItem('elemental-td-1')).set.image; } catch { /* first visit */ }
  if (want !== '2d') try { const v = new TD.View3D($('gl'), $('game'), $('stage')); document.body.classList.add('d3'); v.resize(); TD.towerSprite = (k, f, lvl, spec) => v.towerPic(k, lvl, spec); TD.enemySprite = (k, f, w, st) => v.foePic(k, st); TD.elementSprite = TD.emblem; let lvl = 0; try { lvl = JSON.parse(localStorage.getItem('elemental-td-1')).set.level || 0; } catch { /* first visit */ } v.setLevel(want === 'legere' ? 2 : lvl); return v; } catch (e) { console.warn('2D:', e.message); }
  return new TD.View($('game'));
}
let sim, scene, speed = 1, auto = false, autoT = 0, mapId = 'prairie', diffId = 'normal', day = null;

// ---- What stays between games, on the device only
const SAVE = 'elemental-td-1';
const store = Object.assign({ stars: {}, best: {}, run: null, seen: [], reac: [], tal: {}, crowns: {}, day: null, medals: 0 }, (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })());
store.set = Object.assign({ musique: true, sons: true, vibre: true, auto: false, symboles: false, secousses: true, speed: 1 }, store.set);
function persist() { try { localStorage.setItem(SAVE, JSON.stringify(store)); } catch { /* private window: the game still plays */ } }
/** A map opens once wave 15 was reached, or a win earned, on the one before it. */
function open(id) { const ids = Object.keys(TD.MAPS), i = ids.indexOf(id); return i === 0 || store.best[id] > 0 || store.stars[ids[i - 1]] > 0 || (store.best[ids[i - 1]] || 0) >= 15; }
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
/** Today's record on the challenge, a clean one each day. */
function dayLog() { const t = today(); if (!store.day || store.day.date !== t) store.day = { date: t, best: 0, done: false }; return store.day; }
function record() {
  const n = sim.over === 'win' ? sim.wave : sim.wave - 1; store.run = null;
  if (sim.day) { const D = dayLog(); if (D.date === sim.day.date) { D.best = Math.max(D.best, n); if (sim.over === 'win' && !D.done) { D.done = true; store.medals++; } } persist(); return; }
  if (sim.over === 'win' && sim.diff.crown) store.crowns[mapId] = true; store.best[mapId] = Math.max(store.best[mapId] || 0, n); if (sim.over === 'win') store.stars[mapId] = Math.max(store.stars[mapId] || 0, sim.diff.stars);
  persist();
}
/** Keeps the run after each wave, so a call or a closed app never loses a game. */
function keepRun() { store.run = sim.over ? store.run : sim.saved || store.run; store.set.speed = speed; store.set.auto = auto; persist(); }

// ---- Sound and vibration (js/audio.js)
const snd = TD.audio, startAudio = snd.start;
function setMuted(on) { snd.muted = on; snd.apply(); }
addEventListener('tune', () => { snd.apply(); if (sim) sim.refresh(); });
function buzz(ms) { if (store.set.vibre && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); }

// ---- Small helpers
function icon(cv, h, cls = 'ic') { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); c.className = cls; if (h) c.style.height = h + 'px'; return c; }
function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; }
const ICONS = TD.ICONS;
const thumbs = {};
let tipT = 0;
function tip(s, bad, sec = 1.6) { const n = $('tip'); n.textContent = s; n.className = 'on' + (bad ? ' bad' : ''); tipT = sec; if (bad) TD.audio.on({ k: 'no' }); }
const TYPE = { rapide: 'tir rapide', zone: 'tir de zone' };
const WHY = { bord: 'Trop près du bord', chemin: 'Trop près du chemin', tour: "Trop près d'une autre tour", obstacle: 'Un obstacle gêne' };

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
      b.setAttribute('aria-label', `${d.nom}, ${TYPE[type]}, fort contre ${TD.ELEMENTS[e].nom}, ${d.cost} pièces`);
      b.addEventListener('pointerdown', ev => { ev.preventDefault(); startAudio(); dragFrom(k, ev); });
      cards[k] = b; line.append(b);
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
/** Tells the camera which sides of the picture the interface covers. */
function layout() {
  if (!view.three) return; const p = $('panel').getBoundingClientRect(), sp = $('spells').getBoundingClientRect(), hud = $('hud').getBoundingClientRect(); if (!p.width) return;
  const low = p.width > innerWidth * 0.7; view.inset = low ? { l: 6, r: 6, t: hud.bottom + 2, b: innerHeight - sp.top + 4 } : { l: sp.right + 2, r: innerWidth - p.left + 2, t: hud.bottom - 6, b: 8 }; view.fit = null; view.dirty = true;
  $('ribbon').style.left = low ? '50%' : (hud.right + 8 + p.left - 8) / 2 + 'px'; $('ribbon').style.maxWidth = low ? '' : p.left - hud.right - 20 + 'px'; $('ribbon').style.top = low && innerWidth < 900 ? hud.bottom + 6 + 'px' : ''; $('boss').style.left = $('ribbon').style.left;
}
addEventListener('resize', () => setTimeout(layout, 60));
function endAim() { ui.spell = ui.aim = null; spellBtns.meteore.classList.remove('on'); }

// ---- Touch: tap a card then the map, or drag the card onto the map
const toMap = (cx, cy) => { const r = $('game').getBoundingClientRect(); if (view.three) { const p = view.toMap(cx - r.left, cy - r.top); const [mw, mh] = sim.map.size || [1280, 720]; p.in = p.x >= -20 && p.x <= mw + 20 && p.y >= -20 && p.y <= mh + 25 && cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom; return p; } return { x: (cx - r.left) / r.width * 1280, y: (cy - r.top) / r.height * 720, in: cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom }; };
const LIFT = 46; // while a finger drags, the tower floats above it so it stays visible
let drag = null;
function dragFrom(k, ev) {
  if (scene !== 'play') return;
  if (sim.money < sim.cost(k)) { tip(`Il manque ${sim.cost(k) - sim.money} pièces`, true); return; }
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
  if (!best) { let e = null, ed = 44; for (const o of sim.enemies) { const d = Math.hypot(o.x - p.x, o.y - (o.def.fly ? TD.SKY : o.r * 0.6) - p.y) - o.r * 0.6; if (d < ed) { ed = d; e = o; } } if (e) foeSheet(e.k); }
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
  hudKey = '';
}

// ---- The selected tower's sheet
const MODES = { premier: 'Premier', dernier: 'Dernier', fort: 'Plus fort', proche: 'Plus proche' };
function showInfo() {
  const t = ui.sel, box = $('info'); box.hidden = !t; $('shop').hidden = !!t; if (!t) return;
  const d = t.def;
  const name = t.spec == null ? d.nom : TD.SPECS[t.k][t.spec].nom, m = Object.keys(MODES);
  box.replaceChildren(
    el('div', { className: 'meta' },
      el('h3', {}, el('span', {}, icon(TD.elementSprite(d.contre), 18), ' ' + name), el('button', { textContent: '✕', ariaLabel: 'Fermer', onclick: () => { ui.sel = null; showInfo(); } })),
      el('p', { textContent: `Dégâts ${Math.round(t.s.dmg)} · ${t.s.rate.toFixed(1)}/s` }), el('p', {}, el('b', { textContent: TD.FAMILIES[TD.FAMILY[d.contre]].nom }), t.spec == null ? ` · Niv. ${t.lvl}` : '', el('span', { id: 'i-dealt' }))),
    el('div', { className: 'ups' }, ...upgradeButtons(t),
      el('div', { className: 'row' },
        el('button', { textContent: MODES[t.mode], title: 'Cible visée', onclick: () => { t.mode = m[(m.indexOf(t.mode) + 1) % 4]; tip('Vise : ' + MODES[t.mode]); showInfo(); } }),
        el('button', { textContent: `Vente ${sim.sellValue(t)}`, onclick: ev => { const b = ev.currentTarget; if (!b.sure) { b.sure = true; b.textContent = 'Sûr ?'; b.classList.add('sure'); return; } sim.sell(t); ui.sel = null; showInfo(); } }))));
  hudKey = '';
}

function upgradeButtons(t) {
  const c = sim.upgradeCost(t), mk = (title, txt, spec) => {
    const b = el('button', { className: 'up' }, el('span', { textContent: title }), el('span', {}, icon(ICONS.coin(), 14), ' ' + c), txt ? el('small', { textContent: txt }) : null);
    b.dataset.cost = c; b.onclick = () => { if (sim.money < c) { tip(`Il manque ${c - sim.money} pièces`, true); return; } sim.upgrade(t, spec); showInfo(); }; return b;
  };
  if (c == null) return [el('p', { textContent: TD.SPECS[t.k][t.spec].txt })];
  if (t.lvl < 3) return [mk('Niveau ' + (t.lvl + 1), `Dégâts ${Math.round(t.s.dmg)} → ${Math.round(t.s.dmg * tune.upDmg)}`)];
  return TD.SPECS[t.k].map((s, i) => { const b = mk(s.nom, s.txt, i), [n, p, x] = b.children; b.replaceChildren(el('span', { className: 'sp' }, icon(TD.towerSprite(t.k, 0, 3, i), 34), p), el('span', { className: 'sx' }, n, x)); b.classList.add('spec'); return b; });
}

// ---- News: the wave banner, and a sheet the first time an enemy kind shows up
const seen = new Set(store.seen); let foeT = 0;
function replay(n, cls) { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); }
function announce(n) {
  const boss = sim.waveDef(n).map(g => g[0]).find(q => TD.ENEMIES[q].boss);
  $('banner').textContent = boss ? TD.ENEMIES[boss].nom : 'Vague ' + n; $('banner').style.color = boss ? TD.ELEMENTS[TD.ENEMIES[boss].el].l : ''; if (!boss) replay($('banner'), 'on');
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
const onMap = (x, y) => { const r = $('game').getBoundingClientRect(); if (view.three) { const p = view.toScreen(x, y); return [r.x + p[0], r.y + p[1]]; } return [r.x + x / 1280 * r.width, r.y + y / 720 * r.height]; };
const TUTO = [
  { txt: 'Glisse la Lance à eau sur ce socle, près du chemin', at: () => ui.place ? onMap(410, 330) : center(cards.lance), done: () => sim.towers.length > 0 },
  { txt: 'Des Braisillons de Feu arrivent. Lance la vague !', at: () => center($('b-next')), done: () => sim.wave > 0 },
  { txt: 'Touche ta tour, puis améliore-la', at: () => ui.sel ? center(document.querySelector('.up') || $('info')) : onMap(sim.towers[0].x, sim.towers[0].y - 70), when: () => sim.towers.length && sim.money >= (sim.upgradeCost(sim.towers[0]) || 0), done: () => sim.towers.some(t => t.lvl > 1) },
  { txt: "La Glace arrive bientôt : son emblème clignote. Pose une tour de sa ligne", at: () => ui.sel ? center($('info').querySelector('h3 button')) : center(cards.cracheur), when: () => sim.wave >= 2 && sim.money >= sim.cost('cracheur'), done: () => sim.towers.some(t => t.def.contre === 'glace') },
  { txt: 'Un groupe serré ? Touche la Météorite, puis la carte', at: () => center(spellBtns.meteore), when: () => sim.active && sim.enemies.length > 4, done: () => sim.cds.meteore > 0 || sim.wave > 5 },
];
function tutorial() {
  const n = store.tuto || 0, T = TUTO[n], on = scene === 'play' && !sim.day && T && (!T.when || T.when()); $('hint').classList.toggle('on', !!on); $('point').classList.toggle('on', !!on);
  if (scene !== 'play' || sim.day || !T) return;
  if (T.done()) { store.tuto = n + 1; persist(); if (store.tuto === TUTO.length) tip('Bravo, à toi de jouer !', false, 4); return; }
  if (!on) return; if ($('hint').firstChild.data !== T.txt) $('hint').firstChild.data = T.txt;
  const [x, y] = T.at(); $('point').style.transform = `translate(${Math.round(x - 23)}px, ${Math.round(y - 52 + Math.round(Math.sin(performance.now() / 160) * 5))}px)`;
}

// ---- The end of a game: what worked, and what to answer next time
function recap() {
  const best = [...sim.towers].sort((a, b) => b.dealt - a.dealt)[0], worst = Object.keys(sim.leaks).sort((a, b) => sim.leaks[b] - sim.leaks[a])[0], m = Math.floor(sim.t / 60), s = Math.floor(sim.t % 60);
  const cell = (pic, big, small) => el('div', {}, pic, el('b', { textContent: big }), el('small', { textContent: small }));
  return el('div', {}, el('div', { id: 'recap' }, best ? cell(icon(TD.towerSprite(best.k, 0, best.lvl, best.spec), 44), best.spec == null ? best.def.nom : TD.SPECS[best.k][best.spec].nom, `meilleure tour, ${best.kills} KO`) : null,
    cell(icon(ICONS.fiole(), 36), sim.reacts, 'réactions'), cell(icon(ICONS.crown(), 32), sim.golds, 'dorés attrapés'), cell(icon(ICONS.sablier(), 36), `${m}:${String(s).padStart(2, '0')}`, 'de jeu')),
    worst && sim.over === 'lose' ? el('p', { className: 'advice' }, 'Conseil : ', icon(TD.elementSprite(worst), 18), ` ${TD.ELEMENTS[worst].nom} t'a coûté ${sim.leaks[worst]} vies. Réponds avec `, ...Object.keys(TD.TOWERS).filter(k => TD.TOWERS[k].contre === worst).map(k => icon(TD.towerSprite(k, 0, 1), 36))) : null);
}

// ---- HUD: rewritten only when a number changes
let hudKey = '', bossSeen = 0;
function hud() {
  const key = [sim.lives, sim.money, sim.wave, sim.active, sim.canCall(), speed, scene, ui.sel ? ui.sel.kills : ''].join();
  if (key === hudKey) return; hudKey = key;
  $('h-lives').lastChild.data = sim.lives; $('h-money').lastChild.data = sim.money; $('h-wave').lastChild.data = sim.endless ? sim.wave : `${sim.wave}/${sim.total}`;
  for (const k in cards) { const c = sim.cost(k); cards[k].classList.toggle('poor', sim.money < c); if (cards[k].c !== c) cards[k].c = cards[k].lastChild.textContent = c; }
  $('b-speed').textContent = '×' + speed; $('b-speed').className = speed > 1 ? 'pick' : ''; document.body.classList.toggle('calm', !sim.active);
  if (ui.sel && $('i-dealt')) $('i-dealt').textContent = ` · ${ui.sel.kills} KO`;
  for (const b of document.querySelectorAll('.up')) b.classList.toggle('poor', sim.money < +b.dataset.cost);
  nextButton();
}
let nextKey = '';
function nextButton() {
  const b = $('b-next'), n = sim.wave + 1, def = sim.waveDef(n), call = sim.canCall(), key = n + '' + sim.active + call; if (key === nextKey) return; nextKey = key;
  b.disabled = (sim.active && !call) || !def; b.className = call ? 'call' : sim.active ? '' : 'go';
  for (const e in badges) badges[e].classList.toggle('next', !sim.active && !!def && def.some(g => TD.elsOf(g[0]).includes(e))); // the elements about to come
  const foes = el('span', { className: 'foes' });
  if (def) for (const k of new Set(def.map(g => g[0]))) foes.append(icon(TD.enemySprite(k, 0), 25));
  b.replaceChildren(el('span', { textContent: call ? `Appeler +${Math.round(sim.bonus() * (1 + tune.earlyBonus))}` : sim.active ? 'Ensuite' : `Vague ${n}` }), foes);
  b.setAttribute('aria-label', def ? call ? `Appeler la vague ${n} en avance` : `Lancer la vague ${n}` : 'Dernière vague');
}
$('b-next').onclick = () => { startAudio(); if (scene === 'play') sim.startWave(); };
$('b-speed').onclick = () => { speed = speed % 3 + 1; store.set.speed = speed; persist(); };
$('b-pause').onclick = () => { startAudio(); if (scene === 'play') go('pause'); };

// ---- Screens
function go(s) {
  const show = !!view.three && !(['play', 'pause', 'over', 'results', 'figures'].includes(s) || (s === 'options' && back === 'pause')); // menus stand before a living world
  if (show !== !!view.show) { view.show = show; if (show) newDemo(); else { view.setMap(sim); if (s === 'play') view.fly(); } }
  document.body.classList.toggle('home', show); if (!show) layout(); if (s !== 'play' && s !== 'pause') $('stage').classList.remove('cine'); scene = s; if (view.three) view.dirty = true; if (s === 'title') { back = 'title'; day = null; } const box = $('screen'); box.className = s === 'play' || s === 'figures' ? '' : 'on'; box.replaceChildren(); choose(null);
  if (SCREENS[s]) box.append(SCREENS[s]());
}
let back = 'title', demo = null;
/** The little world behind the menus: towers already up, waves without end. */
function newDemo() {
  const ids = Object.keys(TD.MAPS).filter(open), id = ids[Math.floor(Math.random() * ids.length)]; demo = new TD.Sim({ map: id, fx: true, endless: true, seed: 1 + Math.floor(Math.random() * 999) }); demo.wave = 4 + Math.floor(Math.random() * 12);
  const kinds = Object.keys(TD.TOWERS).sort(() => Math.random() - 0.5), r = demo.roads[0]; let i = 0;
  for (let d = 240; d < r.len && i < 11; d += 170) { const p = r.at(d); for (const [a, b] of [[0, 64], [64, 0], [0, -64], [-64, 0]]) if (!demo.canPlace(p.x + a, p.y + b)) { demo.money = 1e6; const t = demo.build(kinds[i++ % 8], p.x + a, p.y + b); while (t.lvl < 3) demo.upgrade(t); if (i % 2) demo.upgrade(t, i % 4 > 1 ? 1 : 0); break; } }
  demo.fx.length = 0; view.setMap(demo); view.showDay = Math.random() * 0.6; demo.startWave();
}
function stepDemo() { demo.lives = demo.maxLives; if (!demo.active) demo.startWave(); demo.step(STEP); for (const ev of demo.fx) view.react(ev); demo.fx.length = 0; }
const IMAGES = { auto: 'Auto', legere: 'Légère', '2d': 'Classique 2D' };
function applySet() { snd.music = store.set.musique; snd.sfx = store.set.sons; auto = store.set.auto; speed = store.set.speed; view.symbols = store.set.symboles; view.still = !store.set.secousses; snd.apply(); }
function resume() { const s = TD.Sim.restore(store.run, { fx: true }); if (!s) { store.run = null; persist(); go('title'); return; } mapId = s.mapId; diffId = s.diffId; day = s.day; newGame(s); go('play'); if (s.moved) tip('La carte a changé : tes tours sont remboursées, replace-les !', false, 5); }
function newGame(from) { setTimeout(() => { snd.span = (sim.map.size || [1280])[0]; }); sim = from || new TD.Sim({ map: mapId, diff: diffId, seed: Number(params.get('seed')) || CONFIG.seed, fx: true, talents: store.tal, day }); if (!view.three) $('game').style.transform = sim.map.size ? `scale(${720 / sim.map.size[1]})` : ''; if (!view.show) { view.setMap(sim); if (view.three) view.fly(); } ui.sel = ui.place = ui.ghost = null; bossSeen = 0; hudKey = nextKey = ''; showInfo(); foeT = 0; $('foe').classList.remove('on'); }
const btn = (t, f, cls = '') => el('button', { textContent: t, className: cls, onclick: () => { startAudio(); f(); } });
const SCREENS = {
  title: () => {
    const more = (pic, t, f) => { const b = btn('', f); b.append(icon(pic, 28), t); return b; };
    return el('div', { className: 'box menu' }, logo(), store.run ? null : el('p', { className: 'say', textContent: 'Regarde la vague qui arrive, réponds avec la bonne tour !' }),
      store.run ? btn(`Continuer (vague ${store.run.wave + 1})`, resume, 'go') : btn('Jouer', () => go('maps'), 'go'),
      el('div', { className: 'more' }, store.run ? more(ICONS.play(), 'Nouvelle partie', () => go('maps')) : null, more(ICONS.day(), dayLog().done ? 'Défi réussi' : 'Défi du jour', () => go('day')), more(TD.enemySprite('braisillon', 0), 'Bestiaire', () => go('dex')), starsWon() ? more(ICONS.star(), starsLeft() ? `Talents (${starsLeft()})` : 'Talents', () => go('talents')) : null, more(ICONS.gear(), 'Réglages', () => go('options'))));
  },
  options: () => { const f = (k, t) => btn(`${t} : ${store.set[k] ? 'oui' : 'non'}`, () => { store.set[k] = !store.set[k]; applySet(); persist(); go('options'); }); return el('div', { className: 'box' }, el('h2', { textContent: 'Réglages' }), f('musique', 'Musique'), f('sons', 'Sons'), f('vibre', 'Vibrations'), f('auto', 'Vagues auto'), f('symboles', 'Symboles sur les ennemis'), f('secousses', "Secousses de l'écran"), btn('Image : ' + IMAGES[store.set.image || 'auto'], () => { const k = Object.keys(IMAGES); store.set.image = k[(k.indexOf(store.set.image || 'auto') + 1) % 3]; const flat = view.three === (store.set.image === '2d'); store.set.level = 0; persist(); if (flat || (!view.three && store.set.image !== '2d')) { keepRun(); location.reload(); return; } if (view.three) view.setLevel(store.set.image === 'legere' ? 2 : 0); go('options'); }), store.tuto ? btn('Revoir le tutoriel', () => { store.tuto = 0; persist(); day = null; mapId = 'prairie'; diffId = 'facile'; newGame(); go('play'); }) : null, el('br'), btn('Retour', () => go(back), 'go')); },
  dex: () => el('div', { className: 'box wide' }, el('h2', { textContent: 'Bestiaire' }), el('div', { id: 'dex' }, ...Object.keys(TD.ENEMIES).filter(k => !TD.FLYERS.includes(k) || k === (TD.FLYERS.find(q => seen.has(q)) || TD.FLYERS[0])).map(k => { const d = TD.ENEMIES[k], ok = seen.has(k); const c = icon(TD.enemySprite(k, 0), 52); if (!ok) c.style.filter = 'brightness(0)'; return el('div', {}, c, el('p', {}, ok ? (TD.FLYERS.includes(k) ? 'Raies' : d.nom) + ' ' : '???', ...(ok && !d.phases ? (TD.FLYERS.includes(k) ? TD.FLYERS.filter(q => seen.has(q)).map(q => TD.ENEMIES[q].el) : TD.elsOf(k)).map(e => icon(TD.elementSprite(e), 15)) : [])), el('p', { className: 'small', textContent: ok ? d.txt : 'Pas encore croisé' })); })), btn('Réactions', () => go('reac')), btn('Retour', () => go('title'), 'go')),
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
  reac: () => el('div', { className: 'box wide' }, el('h2', { textContent: 'Réactions' }), el('p', { textContent: "Deux familles de tours sur le même ennemi réagissent entre elles, bien plus fort si la seconde contre son élément." }),
    el('div', { id: 'reac' }, ...Object.keys(TD.REACTIONS).map(id => {
      const R = TD.REACTIONS[id], ok = store.reac.includes(id), [a, b] = id.split('+');
      const pic = f => icon(TD.towerSprite(Object.keys(TD.TOWERS).find(q => TD.FAMILY[TD.TOWERS[q].contre] === f), 0, 1), 44);
      return el('div', {}, el('span', {}, pic(a), ' + ', pic(b)), el('b', { textContent: ok ? R.nom : '???' }), el('p', { className: 'small', textContent: ok ? R.txt : 'À découvrir' }));
    })), btn('Retour', () => go('dex'), 'go')),
  maps: () => {
    const ids = Object.keys(TD.MAPS), diff = el('div', { className: 'row' }, ...Object.keys(TD.DIFFS).filter(d => !TD.DIFFS[d].crown || Object.values(store.stars).some(n => n > 2)).map(d => btn(TD.DIFFS[d].nom, () => { diffId = d; go('maps'); }, d === diffId ? 'pick' : '')), btn('Retour', () => go('title')));
    return el('div', { className: 'box wide' }, el('h2', { textContent: 'Choisis ta carte' }), el('div', { id: 'maps' }, ...ids.map((id, i) => {
      const ok = open(id) && (diffId !== 'cauchemar' || (store.stars[id] || 0) > 2), t = thumb(id, !ok);
      const st = el('span', { className: 'stars' }, ...[1, 2, 3].map(n => icon(n <= (store.stars[id] || 0) ? ICONS.star() : ICONS.nostar(), 16)), store.crowns[id] ? icon(ICONS.crown(), 16) : '');
      const b = el('button', { className: 'map', disabled: !ok, onclick: () => { startAudio(); mapId = id; newGame(); go('play'); if (store.tuto >= TUTO.length) tip('Glisse une tour près du chemin', false, 4); } }, t, el('span', { className: 'mt' }, el('span', { textContent: TD.MAPS[id].nom }), ok ? st : el('small', { textContent: open(id) ? 'Gagne-la en Difficile' : `Vague 15 sur la carte ${i}` }), ok && store.best[id] ? el('small', { textContent: `Record : ${store.best[id]}` }) : null)); return b; })),
      diff);
  },
  pause: () => el('div', { className: 'box' }, el('h2', { textContent: 'Pause' }), btn('Reprendre', () => go('play'), 'go'), btn('Réglages', () => { back = 'pause'; go('options'); }), btn('Recommencer', () => { newGame(); go('play'); }), btn('Menu', () => { newGame(); go('title'); })),
  over: () => el('div', { className: 'box' }, el('h2', { textContent: 'Le cristal est brisé' }), el('p', { textContent: `${sim.day ? 'Défi du jour' : TD.MAPS[mapId].nom + ', ' + sim.diff.nom} : vague ${sim.wave}, ${sim.kills} ennemis vaincus. ${sim.day ? 'Meilleur essai' : 'Record'} : ${(sim.day ? dayLog().best : store.best[mapId]) || 0}.` }), recap(), btn('Réessayer', () => { newGame(); go('play'); }, 'go'), btn('Menu', () => { newGame(); go('title'); })),
  results: () => sim.day ? el('div', { className: 'box' }, el('h2', { textContent: 'Défi réussi !' }), el('p', {}, icon(ICONS.medal(), 54)), el('p', { textContent: `${store.medals} médaille${store.medals > 1 ? 's' : ''}. Chaque médaille vaut une étoile de talent.` }), starsLeft() ? btn('Talents', () => { newGame(); go('talents'); }, 'go') : null, btn('Menu', () => { newGame(); go('title'); }, starsLeft() ? '' : 'go')) : el('div', { className: 'box win' }, el('h2', { textContent: 'Victoire !' }), el('p', {}, ...[1, 2, 3].map(n => icon(n <= sim.diff.stars ? ICONS.star() : ICONS.nostar(), 32))), starsLeft() ? el('p', { textContent: `${starsLeft()} étoile${starsLeft() > 1 ? 's' : ''} à placer dans les talents` }) : null, el('p', { textContent: `Les ${sim.total} vagues sont repoussées, il te reste ${sim.lives} vies.` }), recap(), btn('Continuer en infini', () => { sim.goEndless(); hudKey = nextKey = ''; go('play'); }, 'go'), btn('Autre carte', () => { newGame(); go('maps'); }), starsLeft() ? btn('Talents', () => { newGame(); go('talents'); }) : null, btn('Menu', () => { newGame(); go('title'); })),
};
/** A small picture of a map. */
function thumb(id, dark) {
  const t = document.createElement('canvas'), g = t.getContext('2d'); t.width = 384; t.height = 216; t.className = 'ic';
  g.drawImage(thumbs[id] || (thumbs[id] = view.paintGround(new TD.Sim({ map: id }))), 0, 0, 384, 216); if (dark) { g.fillStyle = 'rgba(24,40,64,.7)'; g.fillRect(0, 0, 384, 216); } return t;
}
function logo() { return view.three ? TD.logo() : el('h2', { textContent: 'Élémental TD' }); }

addEventListener('click', e => { if (e.target.closest && e.target.closest('button')) snd.on({ k: 'tap' }); });

// ---- Input keys (keyboard players and the checks)
addEventListener('keydown', e => { startAudio(); if (!e.repeat) { hit.add(e.code); down.add(e.code); } if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => down.delete(e.code));
function keys() {
  if (hit.has('Enter') && scene !== 'play' && scene !== 'figures') { if (scene !== 'pause') newGame(); go('play'); }
  else if (hit.has('KeyP') || hit.has('Escape')) { if (scene === 'play') go('pause'); else if (scene === 'pause') go('play'); }
  if (hit.has('KeyM')) setMuted(!snd.muted);
  if (scene === 'play') { if (hit.has('Space')) sim.startWave(); Object.keys(TD.TOWERS).forEach((k, i) => { if (hit.has('Digit' + (i + 1)) && sim.money >= sim.cost(k)) choose(k); }); }
  hit.clear();
}

// ---- Loop
// Sprites are drawn once, one a frame while the title shows, so none stutters in during a fight
const warm = []; if (view.three) for (const id in TD.MAPS) warm.push(() => thumb(id));
for (const k in TD.ENEMIES) for (let f = 0; f < 4; f++) if (TD.ENEMIES[k].phases) for (const e of TD.ENEMIES[k].phases) warm.push(() => TD.enemySprite(k, f, false, e)); else if (TD.ENEMIES[k].shell) for (const e of ['coque', 'nu']) for (const w of [false, true]) warm.push(() => TD.enemySprite(k, f, w, e)); else { warm.push(() => TD.enemySprite(k, f, false)); if (!TD.ENEMIES[k].boss) warm.push(() => TD.enemySprite(k, f, true)); }
for (const k in TD.TOWERS) for (const f of [0, 1]) { for (const l of [1, 2, 3]) warm.push(() => TD.towerSprite(k, f, l, null)); for (const p of [0, 1]) warm.push(() => TD.towerSprite(k, f, 3, p)); }

function step() {
  if (view.hold > 0) { view.hold -= STEP; return; } // a heavy kill stops time for a blink
  keys(); if (view.show && demo) stepDemo();
  if (scene !== 'play') return;
  if (auto && !sim.active && sim.wave > 0) { autoT += STEP; if (autoT > tune.waveBreath) { autoT = 0; sim.startWave(); } } else autoT = 0;
  for (let i = 0; i < speed; i++) sim.step(STEP);
  for (const ev of sim.fx) { view.react(ev); snd.on(ev); if (ev.k === 'clear') keepRun(); if (ev.k === 'build') { buzz(12); const p = TD.PADS[sim.padAt(ev.x, ev.y)]; if (p) tip(`${p.nom} : ${p.txt}`, false, 3); } if (ev.k === 'leak') buzz(60); if (ev.k === 'boom') buzz(90); if (ev.k === 'wave') announce(ev.n); if (ev.k === 'react' && !store.reac.includes(ev.id)) { store.reac.push(ev.id); persist(); const R = TD.REACTIONS[ev.id]; tip(`Réaction découverte ! ${R.nom} : ${R.txt.toLowerCase()}`, false, 5); } if (ev.k === 'kill') replay($('h-money'), 'bump'); if (ev.k === 'leak') replay($('h-lives'), 'hurt'); if (ev.k === 'clear') tip(ev.early ? `Vague appelée en avance : +${ev.bonus} pièces` : `Vague ${ev.n} repoussée : +${ev.bonus} pièces`); }
  sim.fx.length = 0;
  if (sim.over) { const o = sim.over; record(); go(o === 'win' ? 'results' : 'over'); }
}
function drawFigures() {
  const g = view.g; g.fillStyle = '#7ccb70'; g.fillRect(0, 0, 512, 288); let i = 0;
  for (const k of TD.KINDS) { const s = TD.enemySprite(k, 0), x = 34 + (i % 8) * 63, y = 70; g.drawImage(s, x - (s.width >> 1), y - s.height); TD.text(g, TD.ENEMIES[k].nom.split(' ')[0], x, y + 6, '#fff', 0.5, '#203040'); i++; }
  i = 0; for (const k in TD.TOWERS) { const x = 34 + i * 63; g.drawImage(TD.towerSprite(k, 0, 1), x - 21, 100); g.drawImage(TD.towerSprite(k, 0, 3), x - 21, 150); i++; }
  let x = 30; for (const [k, st] of [['pagure', 'coque'], ['pagure', 'nu'], ['carabe', 'coque'], ['carabe', 'nu'], ['phenix'], ['leviathan'], ['avatar', 'feu']]) { const s = TD.enemySprite(k, 0, false, st); g.drawImage(s, x, 280 - s.height); x += s.width + 10; }
}
function drawFrame(dt = STEP) {
  snd.play(scene === 'title' || scene === 'maps' || scene === 'dex' || scene === 'reac' || scene === 'day' || scene === 'talents' || scene === 'options' ? 'menu' : sim.enemies.some(e => e.def.boss) ? 'boss' : sim.mapId + (sim.active ? 'X' : '')); snd.danger = scene === 'play' && sim.lives < sim.maxLives * 0.34; snd.tick();
  if (scene === 'figures') { drawFigures(); return; }
  for (let i = scene === 'play' || view.three ? 1 : 4; i-- && warm.length;) warm.shift()();
  view.draw(view.show ? demo : sim, view.show ? {} : ui, dt); hud(); tutorial();
  for (const k in spellBtns) { const c = sim.cds[k], b = spellBtns[k], n = Math.ceil(c); if (b.n !== n) { b.n = n; b.lastChild.textContent = n || ''; } b.children[1].style.setProperty('--cd', (c / sim.cdOf(k) * 100).toFixed(1) + '%'); }
  const B = sim.enemies.find(e => e.def.boss); $('boss').classList.toggle('on', !!B);
  if (B && B.id !== bossSeen && B.d > 95 && scene === 'play') { bossSeen = B.id; snd.on({ k: 'boss' }); $('stage').classList.add('cine'); setTimeout(() => $('stage').classList.remove('cine'), 2600); $('banner').textContent = B.def.nom; replay($('banner'), 'on'); }
  if (B) { $('boss').firstChild.textContent = B.def.nom; const b = $('boss').querySelector('b'); b.style.width = Math.max(0, B.hp / B.max * 100) + '%'; b.style.background = TD.ELEMENTS[B.el].c; }
  if (foeT > 0 && scene === 'play' && (foeT -= dt) <= 0) $('foe').classList.remove('on');
  if (tipT > 0 && (tipT -= dt) <= 0) $('tip').className = '';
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
  if (scene === 'play' && !view.lite && !warm.length) { slow = Math.max(0, slow + (d > 0.03 && d < 0.2 ? d : -d * 2)); if (slow > 2) { slow = 0; if (view.three) { view.slower(); store.set.level = view.level; persist(); } else view.lite = true; } }
  while (acc >= STEP) { step(); acc -= STEP; }
  drawFrame(d);
}
function frame() { tick(); requestAnimationFrame(frame); }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }
document.addEventListener('visibilitychange', () => { snd.sleep(document.hidden); if (document.hidden && scene === 'play') go('pause'); });
// Android's back button pauses, or steps back a screen
history.pushState(1, '');
addEventListener('popstate', () => { history.pushState(1, ''); if (scene === 'play') { if (ui.place || ui.spell) choose(null); else go('pause'); } else if (scene === 'pause') go('play'); else if (scene === 'reac') go('dex'); else if (scene === 'maps' || scene === 'dex' || scene === 'talents' || scene === 'day' || scene === 'options') go(scene === 'options' ? back : 'title'); });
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
$('h-lives').append(icon(ICONS.heart(), 34), ' '); $('h-money').append(icon(ICONS.coin(), 34), ' '); $('h-wave').append(icon(ICONS.flag(), 32), ' ');
$('b-pause').append(icon(ICONS.pause(), 26));
applySet(); buildShop(); buildSpells(); newGame(); go(params.get('scene') || 'title');
last = clock.now();
if (params.get('manual') === '1') drawFrame(); else { requestAnimationFrame(frame); setInterval(timer, 50); }
