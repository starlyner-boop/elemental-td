// PROTOTYPE - NOT FOR PRODUCTION
// Rogue Evolution's screens: the way in, the choices between two rounds, the laboratory, the pause and the end. Rules in js/rogue.js.
const RG = TD.ROGUE, EVO = store.evo; let evoHold = false, evoGain = null, evoGain0 = 0; // hold: the player looks at the board before choosing; gain: what the last run brought; gain0: the record before it
EVO.wake = Math.min(EVO.wake, EVO.top);
/** A new run with what the laboratory opened. */
function evoNew() { return new TD.Rogue({ seed: Number(params.get('seed')) || 1 + Date.now() % 1000003, wake: EVO.wake, lab: EVO.lab, open: EVO.open, hero: heroId(), fx: true }); }
function evoStart() { EVO.run = null; evoGain0 = EVO.best; evo = true; day = null; evoHold = false; newGame(); go('play'); persist(); }
function evoResume() { const s = TD.Rogue.restore(EVO.run, { fx: true }); if (!s) { EVO.run = null; persist(); go('evo'); return; } evoHold = false; evoGain0 = EVO.best; newGame(s); go('play'); }
/** Back to the classic game behind the menus. */
function evoLeave(to) { evo = false; newGame(); go(to); }
/** Changes when the counters and the next button must be written again. */
const evoKey = () => [sim.offers.length, !!sim.grow, sim.placed, sim.held, sim.plans.length, sim.powers.length, sim.maxLives, sim.elite].join('.');
/** The next button between two rounds: first the choices, then the circuit, then the round. */
function evoNext() {
  if (sim.active || sim.over || (!sim.offers.length && !sim.grow)) { if (nextKey.startsWith('evo')) nextKey = ''; return false; }
  const b = $('b-next'), o = sim.offers.length, key = 'evo' + sim.wave + o + !!sim.grow; if (key === nextKey) return true; nextKey = key; const def = sim.waveDef(sim.wave + 1), foes = el('span', { className: 'foes' });
  if (def) for (const k of new Set(def.map(g => g[0]))) foes.append(icon(TD.enemySprite(k, 0), 25)); for (const e in badges) badges[e].classList.toggle('next', !!def && def.some(g => TD.elsOf(g[0]).includes(e)));
  b.disabled = !o; b.className = o ? 'go' : 'wait'; b.replaceChildren(el('span', { textContent: o ? 'Faire ton choix' : 'Prolonge le circuit' }), foes); b.setAttribute('aria-label', TD.tr(o ? 'Faire ton choix' : 'Prolonge le circuit')); return true;
}
/** A tier is reached: its echoes are kept at once, the next one is already running. */
function evoTier(ev) {
  EVO.echo += ev.echo; EVO.best = Math.max(EVO.best, sim.held); let more = ''; if (ev.n >= RG.wake.at && sim.wake >= EVO.top && EVO.top < RG.wake.most) { EVO.top = sim.wake + 1; more = `Éveil ${EVO.top} débloqué`; }
  keepRun(); buzz(60); $('banner').textContent = TD.tr(`Palier ${ev.n}`); replay($('banner'), 'on'); tip(`+${ev.echo} échos, et une place de tour en plus : ${sim.slots}`, false, 4); if (more) tip(more, false, 3);
}
/** What the game's events mean for this mode. */
function evoEvent(ev) {
  if (ev.k === 'pick' && ev.what === 'garde') buildHero(); if (ev.k === 'pick') hudKey = nextKey = '';
  if (ev.k === 'tier') evoTier(ev); if (ev.k === 'grow') { buzz(24); ui.pad = null; } if (ev.k === 'again') buzz(200); if (ev.k === 'full') tip('Le circuit ne peut plus grandir : des pièces à la place', false, 3);
  if (ev.k === 'clear' && sim.grow && EVO.tip < 3) { EVO.tip++; setTimeout(() => { if (scene === 'play' && sim.grow) tip('Touche une case qui brille : le circuit y passera, et ce qu’elle porte est à toi', false, 6); }, 1700); }
}

// ---- The choices
const RARE = ['Commune', 'Rare', 'Légendaire'], MUT = { vif: 'rapide', dense: 'heart', bouclier: 'lock', nombre: 'essaim', orage: 'surcharge', taxe: 'coin', percee: 'portail' };
const twr = (k, h) => icon(TD.towerSprite(k, 0, 1), h), vsOf = k => { const d = TD.TOWERS[k]; return el('small', {}, icon(ICONS[d.type](), 15), ' ', TD.tr(d.type === 'zone' ? 'Zone' : 'Rapide'), '  ', icon(TD.elementSprite(d.contre), 16), ' ', TD.tr(TD.ELEMENTS[d.contre].nom)); };
/** The inside of a card, and its colour. */
function evoCard(kind, k) {
  if (kind === 'kit') { const K = RG.kits[k], q = RG.relics[K.relic]; return ['#6cf0ff', el('span', { className: 'gp' }, ...K.plans.map(p => twr(p, 58))), el('b', { textContent: K.nom }), ...K.plans.map(p => el('small', {}, el('b', { textContent: TD.TOWERS[p].nom }), ' ', icon(TD.elementSprite(TD.TOWERS[p].contre), 15))), el('p', { className: 'rel' }, icon(TD.relicIcon(K.relic), 20), el('span', {}, el('b', { textContent: q.nom }), ' : ', TD.tr(q.txt)))]; }
  if (kind === 'plan') { const d = TD.TOWERS[k]; return [TD.famC(d.contre)[0], el('span', { className: 'gp' }, twr(k, 66)), el('b', { textContent: d.nom }), vsOf(k), el('p', { textContent: d.txt || (d.type === 'zone' ? 'Frappe un groupe entier, fait plier les blindés' : 'Touche vite et vise les volants, fort contre les boss') }), el('small', { className: 'price' }, icon(ICONS.coin(), 14), ' ', String(sim.cost(k)))]; }
  if (kind === 'module') { const [t, m] = k.split(' '), M = RG.modules[m], n = sim.mod_(t, m); return ['#7dffb0', el('span', { className: 'gp' }, twr(t, 62), icon(ICONS.up(), 26)), el('b', { textContent: M.nom }), el('small', { textContent: TD.TOWERS[t].nom }), el('p', { textContent: M.txt }), n ? el('em', { textContent: 'Niveau ' + (n + 1) }) : null]; }
  if (kind === 'relique') { const q = RG.relics[k]; return [['#8fb8ff', '#ff8ad0', '#ffcf4a'][q.r], el('span', { className: 'gp one' }, icon(TD.relicIcon(k), 60)), el('b', { textContent: q.nom }), el('small', { textContent: RARE[q.r] }), el('p', { textContent: q.txt })]; }
  if (kind === 'mutation') { const q = RG.mutations[k]; return ['#ff5a4a', el('span', { className: 'gp one' }, icon(ICONS[MUT[k]](), 56)), el('b', { textContent: q.nom }), el('p', { textContent: q.txt })]; }
  const d = TD.HEROES[k]; return ['#ffffff', el('span', { className: 'gp' }, twr(k, 66)), el('b', { textContent: d.nom }), el('small', { textContent: d.titre }), el('p', { textContent: d.txt }), el('p', {}, el('b', { textContent: d.power.nom }), ' : ', TD.tr(d.power.txt))];
}
const ASK = { kit: ['Choisis ton départ', 'Deux tours et une relique. Le reste se gagne en route.'], plan: ['Nouveau plan', 'Une tour de plus à construire.'], module: ['Évolution', 'Toutes les tours de ce type changent, pour toute la partie.'], relique: ['Relique', 'Un pouvoir pour toute la partie.'], mutation: ['L’ennemi mute', 'Il change pour toute la partie. À toi de choisir comment.'], garde: ['Un gardien te rejoint', 'Il est gratuit : pose-le sur une case.'] };
SCREENS.offre = () => {
  evoHold = false; const o = sim.offers[0]; if (!o) return el('div'); const [h, p] = ASK[o.kind], after = () => { EVO.run = sim.saved; persist(); go(sim.offers.length ? 'offre' : 'play'); };
  const cards = o.list.map((k, i) => { const [c, ...in_] = evoCard(o.kind, k), b = el('button', { className: 'guard evoc', disabled: true, onclick: () => { startAudio(); if (sim.pick(i)) { if (o.kind === 'kit') { EVO.runs++; if (EVO.runs < 3) setTimeout(() => { if (scene === 'play') tip('Tes tours se posent sur les cases. Le circuit est court : couvre-le bien', false, 6); }, 700); } after(); } } }, ...in_); b.style.setProperty('--c', c); return b; });
  const box = el('div', { className: 'box evob ' + o.kind }, el('h2', { textContent: o.kind === 'relique' && o.rare ? 'Relique rare' : h }), el('p', { className: 'small', textContent: p }), el('div', { id: 'gifts', className: 'n' + o.list.length }, ...cards),
    el('div', { className: 'row evor' }, btn('Voir le terrain', () => { evoHold = true; go('play'); }), sim.rolls && !['kit', 'garde'].includes(o.kind) ? btn(`Relancer (${sim.rolls})`, () => { if (sim.reroll()) { snd.on({ k: 'offer' }); after(); } }) : null, ['plan', 'module', 'relique'].includes(o.kind) ? btn(`Laisser, +${RG.pass} pièces`, () => { if (sim.pass()) { snd.on({ k: 'coins' }); after(); } }) : null));
  setTimeout(() => { for (const b of cards) b.disabled = false; }, 380); return box; // a tap meant for the battle must not choose
};

// ---- The way in
const evoStat = (pic, big, small) => el('div', {}, icon(pic, 26), el('b', { textContent: String(big) }), el('small', { textContent: small }));
/** The circuit growing, drawn small: six cells, then more, out of the picture. */
function evoArt() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), P = [[6, 3], [5, 3], [5, 2], [6, 2], [7, 2], [7, 3], [7, 4], [6, 4], [5, 4], [4, 4], [4, 3], [4, 2], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5]], S = 44; for (const q of [[7, 5], [6, 5], [5, 5], [4, 5], [3, 5], [3, 6], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7], [9, 6], [9, 5], [10, 5], [10, 4], [10, 3], [10, 2]]) P.push(q); c.width = 528; c.height = 308; c.className = 'ic';
  g.strokeStyle = 'rgba(150,190,240,.16)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= 12; x++) { g.moveTo(x * S, 0); g.lineTo(x * S, 308); } for (let y = 0; y <= 7; y++) { g.moveTo(0, y * S); g.lineTo(528, y * S); } g.stroke();
  P.forEach(([x, y], i) => { const a = i < 6 ? 1 : Math.max(0.12, 0.66 - (i - 6) * 0.017); g.fillStyle = `rgba(108,240,255,${a * 0.2})`; g.strokeStyle = `rgba(108,240,255,${a})`; g.lineWidth = i < 6 ? 3 : 1.6; g.beginPath(); g.rect(x * S + 4, y * S + 4, S - 8, S - 8); g.fill(); g.stroke(); });
  const D = (x, y, r, col) => { g.save(); g.translate((x + 0.5) * S, (y + 0.5) * S); g.rotate(Math.PI / 4); g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = col; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }; D(6, 3, 11, '#ffffff'); for (const [x, y, col] of [[3, 2, '#2f86ff'], [3, 4, '#ff3d2a'], [9, 2, '#ffae2a'], [9, 4, '#ff48a4'], [6, 5, '#2f86ff'], [2, 5, '#ffae2a']]) { g.save(); g.shadowColor = col; g.shadowBlur = 16; g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo((x + 0.5) * S + Math.cos(i * Math.PI / 3 + Math.PI / 6) * 14, (y + 0.5) * S + Math.sin(i * Math.PI / 3 + Math.PI / 6) * 14); g.closePath(); g.stroke(); g.restore(); }
  return c;
}
SCREENS.evo = () => {
  back = 'title'; const R = EVO.run, start = el('button', { textContent: R ? 'Nouvelle partie' : 'Commencer', className: R ? '' : 'go', onclick: () => { startAudio(); if (EVO.run && !start.sure) { start.sure = true; start.textContent = TD.tr('Abandonner la partie en cours ?'); start.classList.add('sure'); return; } evoStart(); } });
  const wake = EVO.top ? el('div', { className: 'wake' }, btn('−', () => { EVO.wake = Math.max(0, EVO.wake - 1); persist(); go('evo'); }), el('span', {}, el('b', { textContent: `Éveil ${EVO.wake}` }), el('small', { textContent: EVO.wake ? `Ennemis +${Math.round(EVO.wake * RG.wake.hp * 100)} %, ${EVO.wake * RG.wake.lives} vies de moins, échos +${Math.round(EVO.wake * RG.wake.echo * 100)} %` : 'Difficulté de base' })), btn('+', () => { EVO.wake = Math.min(EVO.top, EVO.wake + 1); persist(); go('evo'); })) : null;
  if (wake) { wake.firstChild.disabled = !EVO.wake; wake.lastChild.disabled = EVO.wake >= EVO.top; wake.firstChild.ariaLabel = TD.tr('Moins'); wake.lastChild.ariaLabel = TD.tr('Plus'); }
  const lab = btn('', () => go('labo')); lab.append(icon(ICONS.lab(), 20), ' ', TD.tr('Laboratoire'), ' ', icon(ICONS.echo(), 18), ' ' + EVO.echo); const who = btn('', () => { heroBack = 'evo'; go('heroes'); }, 'who'); who.append(icon(face(heroId()), 28), TD.HEROES[heroId()].nom);
  return el('div', { className: 'box wide evoh' }, el('div', { className: 'art' }, evoArt()), el('div', { className: 'in' }, el('h2', { textContent: 'Rogue Evolution' }),
    el('ul', {}, el('li', { textContent: 'Le circuit commence avec 6 cases et s’allonge d’une case à chaque manche, sans fin.' }), el('li', { textContent: `Peu de tours, mais puissantes : ${tune.evoSlots} au départ, une de plus à chaque palier.` }), el('li', { textContent: 'Chaque case ajoutée apporte une tour, une évolution, une relique ou des pièces.' }), el('li', { textContent: `Un palier toutes les ${RG.act} manches, gardé par un boss. Jusqu’où iras-tu ?` })),
    EVO.runs ? el('div', { className: 'stats3' }, evoStat(ICONS.flag(), EVO.best, 'meilleure manche'), evoStat(ICONS.crown(), Math.floor(EVO.best / RG.act), 'meilleur palier'), evoStat(ICONS.circuit(), EVO.runs, EVO.runs > 1 ? 'parties' : 'partie')) : null, wake,
    el('div', { className: 'row' }, R ? btn(`Continuer, manche ${R.wave + 1}`, evoResume, 'go') : null, start), el('div', { className: 'row' }, lab, who, btn('Retour', () => go('title')))));
};
SCREENS.labo = () => {
  const pay = (n, f) => { if (EVO.echo < n) { tip('Pas assez d’échos', true); return; } EVO.echo -= n; f(); persist(); snd.on({ k: 'upgrade', spec: 1 }); go('labo'); };
  const row = (pic, nom, txt, cost, pips, f) => { const b = btn('', () => cost != null && pay(cost, f), 'tal' + (cost == null ? ' full' : EVO.echo < cost ? ' poor' : '')); b.append(icon(pic, 30), el('span', {}, el('b', { textContent: nom }), pips, el('small', { textContent: txt })), cost == null ? el('i', { className: 'ok', textContent: '✓' }) : el('i', { className: 'cost' }, icon(ICONS.echo(), 15), ' ' + cost)); return b; };
  const pic = { reserve: ICONS.coin, coque: ICONS.heart, relance: ICONS.dice, antenne: ICONS.circuit }, has = k => EVO.open.includes(k), unlock = k => () => EVO.open.push(k);
  return el('div', { className: 'box wide' }, el('h2', {}, TD.tr('Laboratoire') + ' ', icon(ICONS.echo(), 22), ' ' + EVO.echo), el('p', { className: 'small', textContent: 'Chaque partie laisse des échos, gagnée ou perdue. Ce que tu ouvres ici reste.' }),
    el('div', { id: 'reac', className: 'labo' }, ...Object.keys(RG.lab).map(k => { const L = RG.lab[k], n = EVO.lab[k] || 0; return row(pic[k](), L.nom, L.txt, L.cost[n], el('span', { className: 'pips' }, ...L.cost.map((_, i) => el('i', { className: i < n ? 'on' : '' }))), () => { EVO.lab[k] = n + 1; }); }),
      ...Object.keys(RG.kits).filter(k => RG.kits[k].echo).map(k => row(TD.towerSprite(RG.kits[k].plans[0], 0, 1), RG.kits[k].nom, 'Départ : ' + RG.kits[k].plans.map(p => TD.tr(TD.TOWERS[p].nom)).join(' + '), has(k) ? null : RG.kits[k].echo, null, unlock(k))),
      ...Object.keys(RG.relics).filter(k => RG.relics[k].echo).map(k => row(TD.relicIcon(k), RG.relics[k].nom, RG.relics[k].txt, has(k) ? null : RG.relics[k].echo, null, unlock(k)))), btn('Retour', () => go('evo'), 'go'));
};

// ---- The pause and the end
const evoList = () => [el('div', { className: 'plans' }, ...sim.plans.map(k => { const m = sim.modules[k] || {}, n = Object.values(m).reduce((a, b) => a + b, 0); return el('span', { title: TD.TOWERS[k].nom }, twr(k, 34), n ? el('em', { textContent: '+' + n }) : null); })), sim.relics.length || sim.mutations.length ? el('div', { className: 'relics' }, ...sim.relics.map(k => el('div', {}, icon(TD.relicIcon(k), 20), el('span', {}, el('b', { textContent: RG.relics[k].nom }), el('small', { textContent: RG.relics[k].txt })))), ...sim.mutations.map(k => el('div', { className: 'mut' }, icon(ICONS[MUT[k]](), 20), el('span', {}, el('b', { textContent: RG.mutations[k].nom }), el('small', { textContent: RG.mutations[k].txt }))))) : null];
function evoPause() {
  const quit = el('button', { textContent: 'Abandonner', onclick: () => { if (!quit.sure) { quit.sure = true; quit.textContent = TD.tr('Sûr ?'); quit.classList.add('sure'); return; } if (!sim.kit) { EVO.run = null; persist(); evoLeave('evo'); return; } sim.over = 'lose'; evoRecord(); go('over'); } });
  return el('div', { className: 'box wide' }, el('h2', { textContent: sim.wave ? `Palier ${sim.tier}, manche ${sim.wave}` : 'Pause' }), ...evoList(), el('div', { className: 'row' }, btn('Reprendre', () => go('play'), 'go'), btn('Réglages', () => { back = 'pause'; go('options'); }), btn('Menu', () => { if (sim.kit) keepRun(); evoLeave('title'); }), quit));
}
/** Writes the end of a run: the echoes not yet paid by a tier, and the record. */
function evoRecord() { const g = Math.max(0, sim.echoes - sim.given); sim.given += g; evoGain = { n: sim.given, best: sim.held > evoGain0 }; EVO.echo += g; EVO.best = Math.max(EVO.best, sim.held); EVO.run = null; persist(); }
function evoEnd() {
  const G = evoGain || { n: 0 }, near = Object.values(RG.lab).some((L, i) => EVO.echo >= (L.cost[EVO.lab[Object.keys(RG.lab)[i]] || 0] || 1e9));
  return el('div', { className: 'box wide' + (G.best ? ' win' : '') }, el('h2', { textContent: sim.tier ? `Palier ${sim.tier}` : 'Circuit rompu' }), el('p', { textContent: `Manche ${sim.held}, circuit de ${sim.cells.length} cases, ${sim.kills} ennemis vaincus.` }),
    el('p', { className: 'gain' }, icon(ICONS.echo(), 26), el('b', { textContent: ` +${G.n} échos` }), G.best ? el('span', { textContent: 'Nouveau record' }) : null), prizes(), recap(), ...evoList().slice(0, 1),
    el('div', { className: 'row' }, btn('Nouvelle partie', evoStart, 'go'), btn(near ? 'Laboratoire : à ouvrir' : 'Laboratoire', () => evoLeave('labo')), btn('Menu', () => evoLeave('title'))));
}
if (scene === 'evo' || scene === 'labo') go(scene);
