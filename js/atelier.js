// PROTOTYPE - NOT FOR PRODUCTION
// The workshop: draw a road with a finger, pick a world, play it, share it as a short code. Rules in js/own.js.
let slot = 0, sketch = null; // sketch: { world, draw, road, decor } of the slot in hand; decor is null while the game lays the scenery
store.mine = Array.isArray(store.mine) ? store.mine.slice(0, TD.OWN.slots) : []; slot = Math.min(store.slot || 0, TD.OWN.slots - 1);
const ownThemes = TD.OWN_WORLDS.map(k => TD.THEMES[TD.MAPS[k].theme || 'pre'] || TD.THEMES.pre);
function openSlot(i) { slot = store.slot = i; sketch = TD.ownRead(store.mine[i]) || { world: 0, draw: 0, road: [], decor: null }; if (!open(TD.OWN_WORLDS[sketch.world])) sketch.world = 0; }
/** The code of the sketch when it can be played, or null. */
const sketchCode = () => sketch && sketch.road.length && !TD.ownLeft(sketch.road) ? TD.ownCode(sketch.world, sketch.draw, sketch.road, sketch.decor) : null;
function saveSlot() { const c = sketchCode(); if (c) store.mine[slot] = c; else if (!sketch.road.length) store.mine[slot] = null; for (let i = 0; i < TD.OWN.slots; i++) store.mine[i] = store.mine[i] || null; persist(); }

/** Draws the sketch from above: ground, cells, road, and the scenery once the road is ready. */
function paintSketch(cv, s = sketch, small) {
  const O = TD.OWN, g = cv.getContext('2d'), k = cv.width / O.size[0], th = ownThemes[s.world], at = c => [O.x + c[0] * O.step, O.y + c[1] * O.step], disc = (x, y, r, c, line) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 5; g.stroke(); } };
  g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = th.g[0]; g.fillRect(0, 0, ...O.size); g.fillStyle = th.g[1]; for (let x = 0; x < 12; x++) for (let y = 0; y < 8; y++) if ((x + y) % 2) g.fillRect(O.x + (x - 1.5) * O.step + O.step, O.y + (y - 1.5) * O.step + O.step, O.step, O.step);
  const code = TD.ownLeft(s.road) || !s.road.length ? null : TD.ownCode(s.world, s.draw, s.road, s.decor), m = code && TD.mapOf('x' + code);
  if (s.road.length) { const P = TD.ownPath(s.road); if (s.road.length === 1) P.push(at(s.road[0])); g.lineJoin = g.lineCap = 'round'; for (const [w, c] of [[74, th.edge], [60, th.road[2]], [54, th.road[0]]]) { g.beginPath(); P.forEach(([x, y]) => g.lineTo(x, y)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); } g.setLineDash([2, 26]); g.beginPath(); P.forEach(([x, y]) => g.lineTo(x, y)); g.strokeStyle = th.road[3]; g.lineWidth = 9; g.stroke(); g.setLineDash([]); }
  if (m) { for (const [x, y, r, t] of m.rocks) { if (t === 'eau') { disc(x, y, r, th.water[0], th.water[3]); disc(x - r * 0.2, y - r * 0.2, r * 0.55, th.water[1]); } else if (t === 'rocher') disc(x, y, r * 0.8, '#a8b0c4', '#5c6480'); else for (const [a, b, q] of [[-0.35, 0.2, 0.55], [0.4, 0.1, 0.5], [0, -0.35, 0.6]]) disc(x + a * r, y + b * r, r * q, ['#48a050', '#58a838', '#e08030', '#9cc8e0', '#5a6cb0', '#7c4a3c', '#ff7c94'][s.world], 'rgba(20,28,64,.55)'); } for (const [x, y, t] of m.pads) { disc(x, y, 30, '#e4e9f6', '#5c6480'); disc(x, y, 14, TD.PADS[t].c); } }
  if (small) { if (!s.road.length) { g.fillStyle = 'rgba(20,28,64,.35)'; g.fillRect(0, 0, ...O.size); } }
  else { // where the finger may go next
    const next = []; for (let x = 0; x < O.cols; x++) for (let y = 0; y < O.rows; y++) { const c = [x, y], ok = TD.ownCan(s.road, c), [X, Y] = at(c); if (ok) next.push(c); else if (!s.road.some(q => q[0] === x && q[1] === y)) disc(X, Y, 6, 'rgba(255,255,255,.5)'); } for (const c of next) { const [X, Y] = at(c); disc(X, Y, m ? 11 : s.road.length ? 15 : 24, 'rgba(255,255,255,.92)', '#2f70e0'); if (!s.road.length) { g.fillStyle = '#2f70e0'; g.beginPath(); g.moveTo(X - 8, Y - 12); g.lineTo(X + 13, Y); g.lineTo(X - 8, Y + 12); g.fill(); } }
  }
  if (s.road.length) { const [x, y] = at(s.road[s.road.length - 1]), [, y0] = at(s.road[0]); g.fillStyle = '#7c58c8'; g.strokeStyle = '#2c1c5c'; g.lineWidth = 6; g.beginPath(); g.rect(-4, y0 - 42, 30, 84); g.fill(); g.stroke(); g.beginPath(); for (const [a, b] of [[0, -40], [24, -8], [12, 26], [-12, 26], [-24, -8]]) g.lineTo(x + a, y + b); g.closePath(); g.fillStyle = m ? '#ff9ce0' : '#ffd8f0'; g.strokeStyle = '#8c2c74'; g.fill(); g.stroke(); }
  return cv;
}
const sketchCanvas = (w, s, small) => { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * TD.OWN.size[1] / TD.OWN.size[0]); return paintSketch(c, s, small); };
/** The card of the workshop in the list of maps. */
function ownCard() {
  const s = TD.ownRead((store.mine || []).find(Boolean)) || TD.ownRead('0a2R3U2R3D4R3U2R1');
  return el('button', { className: 'map own', onclick: () => { startAudio(); openSlot(slot); go('atelier'); } }, sketchCanvas(384, s, true), el('span', { className: 'mt' }, el('span', { textContent: 'Atelier' }), el('small', { textContent: 'Dessine ta carte' })));
}
function playOwn() {
  const c = sketchCode(); if (!c) return; saveSlot(); mapId = 'x' + c; day = null; if (view.three) for (const id in view.worlds) if (id[0] === 'x' && id !== mapId) view.forget(id);
  newGame(); go('play'); if (store.tuto >= TUTO.length) tip('Glisse une tour près du chemin', false, 4);
}
SCREENS.atelier = () => {
  if (!sketch) openSlot(slot); const O = TD.OWN, cv = sketchCanvas(760), say = el('p', { className: 'say2' }), play = btn(quickOn() ? 'Jouer, 15 vagues' : 'Jouer', playOwn, 'go'), share = btn('Partager', () => { saveSlot(); go('partage'); }), decor = btn('Autre décor', () => { sketch.draw = (sketch.draw + 1) % 36; sketch.decor = null; saveSlot(); show(); });
  const wipe = el('button', { textContent: 'Effacer', onclick: () => { if (!sketch.road.length) return; if (!wipe.sure) { wipe.sure = true; wipe.textContent = TD.tr('Sûr ?'); return; } sketch.road = []; sketch.decor = null; saveSlot(); show(); } });
  const tabs = Array.from({ length: O.slots }, (_, i) => btn(String(i + 1), () => { openSlot(i); persist(); go('atelier'); }, i === slot ? 'pick' : '')); tabs.forEach((b, i) => b.setAttribute('aria-label', TD.tr(`Carte ${i + 1}`)));
  const worlds = TD.OWN_WORLDS.map((k, i) => { const ok = open(k), b = el('button', { className: 'dot', disabled: !ok, title: TD.MAPS[k].nom, ariaLabel: TD.MAPS[k].nom, onclick: () => { sketch.world = i; saveSlot(); show(); } }); b.style.setProperty('--a', ownThemes[i].g[0]); b.style.setProperty('--b', ownThemes[i].road[0]); return b; });
  const diff = btn(TD.DIFFS[diffId].nom, () => { const L = Object.keys(TD.DIFFS).filter(d => !TD.DIFFS[d].crown); diffId = store.diff = L[(L.indexOf(diffId) + 1) % L.length]; persist(); diff.textContent = TD.DIFFS[diffId].nom; });
  if (TD.DIFFS[diffId].crown) { diffId = 'normal'; diff.textContent = TD.DIFFS.normal.nom; }
  const NAMES = { a: 'Arbres', r: 'Rocher', e: 'Étang' }, named = k => { const P = TD.PADS[TD.OWN_DECOR[k]]; return P ? TD.tr(P.nom) + ' : ' + TD.tr(P.txt) : NAMES[k]; };
  function show(news) {
    if (sketch.decor) sketch.decor = sketch.decor.filter(d => !sketch.road.some(q => q[0] === d[1] && q[1] === d[2])); // the road goes over the scenery
    paintSketch(cv); const n = sketch.road.length, left = n ? TD.ownLeft(sketch.road) : 1; play.disabled = share.disabled = decor.disabled = !!left; wipe.disabled = !n; wipe.sure = false; wipe.textContent = TD.tr('Effacer'); worlds.forEach((b, i) => b.classList.toggle('pick', i === sketch.world));
    say.textContent = TD.tr(!n ? 'Pars d’une flèche et trace le chemin au doigt' : left > 1 ? `Encore ${left} cases` : left === 1 ? 'Encore une case' : left < 0 ? 'Continue tout droit après le croisement' : news || (n >= O.max ? 'Chemin prêt, longueur maximale' : 'Prêt ! Touche une case vide pour poser un socle ou un décor')); say.classList.toggle('ok', !left);
  }
  const cell = ev => { const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * O.size[0], y = (ev.clientY - r.top) / r.height * O.size[1]; return [Math.round((x - O.x) / O.step), Math.round((y - O.y) / O.step), Math.hypot((x - O.x) / O.step - Math.round((x - O.x) / O.step), (y - O.y) / O.step - Math.round((y - O.y) / O.step))]; };
  let on = false, tap = null, cut = -1; const eq = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
  /** Follows the finger cell by cell; going back along the road rubs it out. */
  function reach(c) {
    const road = sketch.road; let moved = false; for (let i = 0; i < 24 && !eq(road[road.length - 1], c); i++) {
      const l = road[road.length - 1], dx = c[0] - l[0], dy = c[1] - l[1], tries = Math.abs(dx) >= Math.abs(dy) ? [[Math.sign(dx), 0], [0, Math.sign(dy)]] : [[0, Math.sign(dy)], [Math.sign(dx), 0]]; let done = false;
      for (const d of tries) { if (!d[0] && !d[1]) continue; const q = [l[0] + d[0], l[1] + d[1]]; if (road.length > 1 && eq(road[road.length - 2], q)) { road.pop(); done = true; break; } if (TD.ownCan(road, q)) { road.push(q); done = true; break; } } if (!done) break; moved = true;
    } if (moved) { snd.on({ k: 'tap' }); show(); }
  }
  cv.addEventListener('pointerdown', ev => { ev.preventDefault(); startAudio(); const c = cell(ev), road = sketch.road; if (!road.length) { if (c[0] <= 1 && c[1] >= 0 && c[1] < O.rows) { road.push([0, c[1]]); on = true; show(); } } else { const i = road.findLastIndex ? road.findLastIndex(q => eq(q, c)) : road.length - 1, l = road[road.length - 1]; if (i === road.length - 1) on = true; else if (i >= 0) cut = i; // a touch on the road keeps it; a drag from there draws it again
     else if (!TD.ownLeft(road)) tap = c[0] >= 0 && c[1] >= 0 && c[0] < O.cols && c[1] < O.rows ? c : null; else if (Math.abs(c[0] - l[0]) + Math.abs(c[1] - l[1]) <= 2) { on = true; reach(c); } } if (on || tap || cut >= 0) try { cv.setPointerCapture(ev.pointerId); } catch { /* a pointer already gone */ } });
  cv.addEventListener('pointermove', ev => { if (!on && !tap && cut < 0) return; const c = cell(ev); if (cut >= 0 && c[2] < 0.42 && !eq(sketch.road[cut], c)) { sketch.road.length = cut + 1; cut = -1; on = true; show(); } if (tap && !eq(tap, c) && c[2] < 0.42) { const l = sketch.road[sketch.road.length - 1]; if (Math.abs(tap[0] - l[0]) + Math.abs(tap[1] - l[1]) <= 1) { on = true; reach(tap); } tap = null; } if (!on) return; if (c[2] < 0.42) reach(c); });
  for (const e of ['pointerup', 'pointercancel']) cv.addEventListener(e, () => { if (cut >= 0) show('Glisse le doigt pour refaire le chemin depuis cette case'); cut = -1; if (tap && e === 'pointerup') { const c = tap, was = sketch.decor || TD.ownSnap(sketchCode(), sketch.road), next = sketch.decor = TD.ownNext(was, c), d = next.find(q => q[1] === c[0] && q[2] === c[1]); snd.on({ k: 'tap' }); saveSlot(); show(d ? d[0] === 'a' && !was.some(q => q[1] === c[0] && q[2] === c[1]) ? 'Arbres : tes trois socles sont déjà posés' : named(d[0]) : was.some(q => q[1] === c[0] && q[2] === c[1]) ? 'Case vide' : 'Plus de place : touche un décor pour le changer'); } tap = null; if (on) { on = false; saveSlot(); show(); } });
  show(); return el('div', { className: 'box wide atelier' }, cv, el('div', { className: 'side' }, el('div', { className: 'tabs' }, ...tabs), say, el('div', { className: 'dots' }, ...worlds), el('div', { className: 'pair' }, decor, wipe, diff, share), play, btn('Retour', () => { saveSlot(); go('maps'); })));
};
/** The link of a map on the web, or its bare code inside the app. */
const shareText = c => /^https:/.test(location.protocol + '') && location.hostname !== 'localhost' ? `${location.origin}${location.pathname}?carte=${c}` : c;
/** Puts a received map in a free slot. Returns a message when it cannot. */
function receive(text) {
  const m = /(?:carte=)?([0-6][0-9a-z][0-5](?:[RDLU]\d{1,2})+(?:_[0-9a-z]*)?)\s*$/.exec(String(text).trim()), R = m && TD.ownRead(m[1]); if (!R) return 'Ce code ne donne pas une carte'; if (!open(TD.OWN_WORLDS[R.world])) R.world = 0;
  const c = TD.ownCode(R.world, R.draw, R.road, R.decor), old = store.mine.indexOf(c), free = old >= 0 ? old : Array.from({ length: TD.OWN.slots }, (_, i) => i).find(i => !store.mine[i]); if (free == null) return 'Tes trois cartes sont prises : effaces-en une d’abord'; store.mine[free] = c; openSlot(free); saveSlot(); return '';
}
SCREENS.partage = () => {
  const c = sketchCode() || '', text = shareText(c), out = el('input', { className: 'code', readOnly: true, value: text, ariaLabel: 'Code de ta carte', onclick: () => out.select() }), msg = el('p', { className: 'say2' }), into = el('input', { className: 'code', placeholder: TD.tr('Colle ici le code d’un ami'), ariaLabel: 'Code reçu', autocapitalize: 'off', spellcheck: false });
  const copy = btn('Copier', async () => { let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { out.select(); try { ok = document.execCommand('copy'); } catch { /* copied by hand then */ } } msg.textContent = TD.tr(ok ? 'Copié ! Envoie-le à qui tu veux.' : 'Appuie longuement sur le code pour le copier'); });
  return el('div', { className: 'box' }, el('h2', { textContent: 'Partager ta carte' }), el('div', { className: 'share' }, sketchCanvas(300, sketch, true), el('div', {}, out, copy)), el('div', { className: 'share' }, into, btn('Ouvrir', () => { const e = receive(into.value); if (e) msg.textContent = TD.tr(e); else go('atelier'); })), msg, btn('Retour', () => go('atelier'), 'go'));
};
if (scene === 'maps') go('maps'); // a quick finger opened the list before this file was there
// A link with a map opens the workshop on it
if (params.get('carte')) { const e = receive(params.get('carte')); if (!e) { history.replaceState(null, '', location.pathname + (params.get('lang') ? '?lang=' + params.get('lang') : '')); go('atelier'); } }
