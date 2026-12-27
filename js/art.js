// PROTOTYPE - NOT FOR PRODUCTION
// The interface's own signs, drawn as thin lines so they stay sharp on any screen: icons, the four elements, the title.
(function (root) {
  const TD = root.TD, N = 96, made = {}, W = '#e9eef7', GOLD = '#ffcf4a', ICE = '#8fdcff', RED = '#ff6a5a', DIM = 'rgba(233,238,247,.28)';
  /** Draws on a 32 x 32 grid. line: a stroke; fill: a flat shape; both take a path or a string, a colour. */
  function draw(fn) {
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'); g.scale(3, 3); g.lineJoin = 'miter'; g.lineCap = 'butt';
    const P = d => typeof d === 'string' ? new Path2D(d) : d, api = {
      line(d, c = W, w = 2.2) { g.strokeStyle = c; g.lineWidth = w; g.stroke(P(d)); return api; }, fill(d, c = W) { g.fillStyle = c; g.fill(P(d)); return api; },
      ring(x, y, r, c = W, w = 2.2, a = 0, b = 7) { const p = new Path2D(); p.arc(x, y, r, a, b); return api.line(p, c, w); }, dot(x, y, r, c = W) { const p = new Path2D(); p.arc(x, y, r, 0, 7); return api.fill(p, c); },
      cut(d, w = 2) { g.globalCompositeOperation = 'destination-out'; api.line(d, '#000', w); g.globalCompositeOperation = 'source-over'; return api; },
    }; fn(api, g); return cv;
  }
  TD.drawIcon = draw;
  const once = (k, fn) => () => made[k] || (made[k] = draw(fn)), poly = (n, r, a0 = -Math.PI / 2, x = 16, y = 16) => { const p = new Path2D(); for (let i = 0; i < n; i++) p.lineTo(x + Math.cos(a0 + i / n * Math.PI * 2) * r, y + Math.sin(a0 + i / n * Math.PI * 2) * r); p.closePath(); return p; };
  const STAR = 'M16 4 L19.4 12.2 L28 12.9 L21.4 18.6 L23.5 27 L16 22.4 L8.5 27 L10.6 18.6 L4 12.9 L12.6 12.2 Z';
  const I = {
    heart: a => a.fill('M16 2.5 L24.5 11 L16 29.5 L7.5 11 Z', 'rgba(143,220,255,.28)').line('M16 2.5 L24.5 11 L16 29.5 L7.5 11 Z M7.5 11 H24.5 M12 11 L16 29 L20 11 L16 3', ICE, 1.7), // lives: the crystal
    coin: a => a.line(poly(6, 12), GOLD, 2.4).fill(poly(6, 6.4), GOLD),
    flag: a => a.line('M4 11 C8 7 12 7 16 11 C20 15 24 15 28 11 M4 21 C8 17 12 17 16 21 C20 25 24 25 28 21', W, 2.4), // waves
    pause: a => a.fill('M9 7 H13 V25 H9 Z M19 7 H23 V25 H19 Z'), play: a => a.fill('M10 6 L26 16 L10 26 Z'), call: a => a.line('M6 7 L15 16 L6 25 M16 7 L25 16 L16 25', W, 3), close: a => a.line('M8 8 L24 24 M24 8 L8 24', W, 2.8),
    up: a => a.line('M7 17 L16 8 L25 17 M7 25 L16 16 L25 25', W, 2.8), target: a => a.ring(16, 16, 9).line('M16 2 V9 M16 23 V30 M2 16 H9 M23 16 H30', W, 2).dot(16, 16, 2),
    rapide: a => a.line('M3 16 H22 M16 8 L25 16 L16 24', W, 3), zone: a => a.ring(16, 16, 11, W, 2.4).ring(16, 16, 5, W, 2.4), star: a => a.fill(STAR, GOLD), nostar: a => a.line(STAR, DIM, 1.8),
    crown: a => a.fill('M4 25 V9 L10.5 15.5 L16 6 L21.5 15.5 L28 9 V25 Z', GOLD), medal: a => a.line(poly(6, 13), GOLD, 2.2).fill('M16 9 L18 13.8 L23 14.2 L19.2 17.6 L20.4 22.4 L16 19.8 L11.6 22.4 L12.8 17.6 L9 14.2 L14 13.8 Z', GOLD),
    livre: a => a.line('M6 5 H26 V27 H6 Z M11 5 V27 M15 11 H22 M15 16 H22', W, 2), fiole: a => a.line('M12 4 H20 M13.5 4 V12 L6 26 H26 L18.5 12 V4', W, 2).fill('M10 20 H22 L25 26 H7 Z'), sac: a => a.line(poly(4, 13), GOLD, 2.2).line('M16 9 V23 M12 13 H20 M12 19 H20', GOLD, 2.2),
    meteore: a => a.line('M28 4 L19 13 M28 11 L22 17 M21 4 L15 10', '#ff9a5a', 2).line(poly(7, 8, 0, 12, 20), '#ff9a5a', 2.2).fill(poly(7, 3.6, 0, 12, 20), '#ff9a5a'),
    sablier: a => a.line('M7 4 H25 M7 28 H25 M9 4 V9 L16 16 L23 9 V4 M9 28 V23 L16 16 L23 23 V28', ICE, 2.1).fill('M12 25.6 L16 21 L20 25.6 Z', ICE), surcharge: a => a.fill('M19 2 L6 18 H14.5 L12 30 L26 13 H17.4 Z', '#ffd84a'),
    finger: a => a.ring(16, 11, 6.5, W, 2.2).dot(16, 11, 2.6).line('M16 18 V29 M11.5 24.5 L16 29 L20.5 24.5', W, 2.4), gear: a => a.line('M4 9 H18 M24 9 H28 M4 16 H8 M14 16 H28 M4 23 H15 M21 23 H28', W, 2).line('M21 6 V12 M11 13 V19 M18 20 V26', W, 2.6),
    day: a => a.line('M5 7 H27 V27 H5 Z M5 13 H27 M11 3.5 V9 M21 3.5 V9', W, 2).fill(poly(4, 3.6, 0, 16, 20), GOLD), lock: a => a.line('M8 14 H24 V27 H8 Z M11.5 14 V9.5 A4.5 4.5 0 0 1 20.5 9.5 V14', W, 2),
    rogue: a => a.fill('M4 22 H10 V28 H4 Z M12 22 H18 V28 H12 Z', '#6cf0ff').line('M13 15 H17 V19 M21 7 H25 V11', 'rgba(108,240,255,.55)', 1.6).fill('M12 13 H18 V19 H12 Z M20 13 H26 V19 H20 Z').line('M20.8 4.8 H27.2 V11.2 H20.8 Z', '#ff5ca8', 1.8), echo: a => a.line(poly(4, 13), '#c08cff', 2).line(poly(4, 7.6), '#c08cff', 2).fill(poly(4, 3), '#c08cff'), dice: a => a.line('M5 5 H27 V27 H5 Z', W, 2).dot(11, 11, 2).dot(21, 21, 2).dot(16, 16, 2).dot(21, 11, 2).dot(11, 21, 2),
    // Rogue Evolution
    plan: a => a.line('M4 4 H28 V28 H4 Z M4 11 H28 M11 4 V28', 'rgba(108,240,255,.5)', 1.4).line(poly(6, 7.5, 0, 19, 19), '#6cf0ff', 2.4).dot(19, 19, 2.4, '#6cf0ff'), relic: a => a.fill('M16 3 L26 12 L16 29 L6 12 Z', 'rgba(255,138,208,.25)').line('M16 3 L26 12 L16 29 L6 12 Z M6 12 H26 M11 12 L16 3 L21 12 L16 29 Z', '#ff8ad0', 1.8),
    grid: a => a.line('M4 4 H28 V28 H4 Z M12 4 V28 M20 4 V28 M4 12 H28 M4 20 H28', 'rgba(192,140,255,.7)', 1.6).fill('M12 12 H20 V20 H12 Z', '#c08cff'), essaim: a => a.dot(16, 16, 4).ring(16, 5, 2.6).ring(26, 11, 2.6).ring(26, 22, 2.6).ring(16, 27, 2.6).ring(6, 22, 2.6).ring(6, 11, 2.6), seul: a => a.dot(16, 16, 4.4).ring(16, 16, 12, 'rgba(233,238,247,.5)', 1.6),
    coude: a => a.line('M4 9 H23 V28', W, 7).line('M4 9 H23 V28', '#0a0d14', 2.4).dot(12, 21, 3.4, '#6cf0ff'), portail: a => a.line('M6 28 V13 L12 5 H20 L26 13 V28', '#6cf0ff', 2.6).line('M16 27 V14 M11.5 18.5 L16 14 L20.5 18.5', W, 2.4), prisme: a => a.line('M16 5 L27 25 H5 Z', W, 2.2).line('M2 18 L11 15', W, 1.8).line('M21 14 L30 11', '#ff7a2a', 1.8).line('M22 17 L30 17', '#36f0a0', 1.8).line('M23 20 L30 23', '#a87aff', 1.8),
    boucle: a => a.line('M25 12 A10 10 0 1 0 26 18', '#c08cff', 2.6).line('M26 5 V12.6 H18.6', '#c08cff', 2.6), verre: a => a.line('M5 24 L14 6 H18 L27 24 Z', '#bfe9ff', 2).line('M16 6 L13 14 L18 17 L14 24', '#bfe9ff', 1.6), circuit: a => a.line('M4 26 H12 V16 H20 V6 H28', '#6cf0ff', 2.6).dot(4.5, 26, 2.8, '#6cf0ff').dot(27.5, 6, 2.8, '#6cf0ff'),
    aligne: a => a.line('M3 16 H29', 'rgba(233,238,247,.5)', 1.6).dot(6, 16, 3.6).dot(16, 16, 3.6).dot(26, 16, 3.6), gel: a => EL.glace(a), phenix: a => a.line('M16 28 C6 22 6 13 10 5 C12 11 14 12 16 6 C18 12 20 11 22 5 C26 13 26 22 16 28 Z', '#ff9a5a', 2.2).dot(16, 20, 3, '#ffcf4a'), lab: a => a.line('M4 28 H28 M8 28 V18 M16 28 V10 M24 28 V4', W, 2).line('M4.5 18 H11.5 M12.5 10 H19.5 M20.5 4 H27.5', '#c08cff', 2.6), eveil: a => a.line('M6 21 L16 11 L26 21 M6 28 L16 18 L26 28 M10 10 L16 4 L22 10', '#ff8ad0', 2.2),
  };
  TD.ICONS = {}; for (const k in I) TD.ICONS[k] = once(k, I[k]);
  /** What a cell of the circuit brings, and a relic, as signs. */
  TD.nodeIcon = o => TD.ICONS[TD.ROGUE.nodes[o.kind].pic](); TD.relicIcon = k => (TD.ICONS[TD.ROGUE.relics[k].pic] || TD.ICONS.relic)();
  const EL = {
    feu: a => a.fill('M16 2 L24 15 L21 27 L16 30 L11 27 L8 15 Z', 'rgba(255,106,26,.25)').line('M16 3 L24 15.5 L21 26.5 L16 29.4 L11 26.5 L8 15.5 Z', '#ff7a2a', 2.2).fill('M16 14 L19.6 20.6 L16 26 L12.4 20.6 Z', '#ffb347'),
    glace: a => a.line('M16 3 V29 M4.7 9.5 L27.3 22.5 M27.3 9.5 L4.7 22.5', '#62d8ff', 2.2).line('M12 5.5 L16 9.5 L20 5.5 M12 26.5 L16 22.5 L20 26.5 M5.5 14.5 L11 13 L9.6 7.6 M26.5 17.5 L21 19 L22.4 24.4 M26.5 14.5 L21 13 L22.4 7.6 M5.5 17.5 L11 19 L9.6 24.4', '#d4f6ff', 1.6),
    vent: a => a.line('M4 11 H19 A4 4 0 1 0 15 7 M4 17 H25 A4 4 0 1 1 21 21 M4 23 H14', '#36f0a0', 2.4),
    foudre: a => a.fill('M19 2 L6 18 H14.5 L12 30 L26 13 H17.4 Z', '#a87aff'),
  };
  TD.emblem = e => made['el' + e] || (made['el' + e] = draw(EL[e]));

  /** The title: thin strokes, wide apart, the four elements under it. */
  TD.logo = () => {
    const G = { E: 'M44 0 H0 V100 H44 M0 50 H36', L: 'M0 0 V100 H42', M: 'M0 100 V0 L38 58 L76 0 V100', N: 'M0 100 V0 L60 100 V0', T: 'M0 0 H62 M31 0 V100', A: 'M0 100 L35 0 L70 100' }, w = { E: 44, L: 42, M: 76, N: 60, T: 62, A: 70 };
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), L = []; let x = 24; for (const c of 'ÉLÉMENTAL') { const k = c === 'É' ? 'E' : c; L.push([k, x, c === 'É']); x += w[k] + 42; } const end = x - 42; cv.width = end + 150; cv.height = 210; cv.id = 'logo'; g.lineJoin = 'miter'; g.miterLimit = 3;
    const run = (style, lw, blur) => { g.strokeStyle = style; g.lineWidth = lw; g.shadowColor = 'rgba(140,190,255,.9)'; g.shadowBlur = blur; for (const [k, X, acc] of L) { g.save(); g.translate(X, 50); g.stroke(new Path2D(G[k])); if (acc) g.stroke(new Path2D('M15 -18 L32 -34')); g.restore(); } };
    run('rgba(140,190,255,.5)', 9, 26); run('#ffffff', 9, 0); g.lineWidth = 5; g.strokeStyle = '#8fb8ff'; g.save(); g.translate(end + 34, 50); g.scale(0.44, 0.44); g.lineWidth = 12; g.stroke(new Path2D('M0 0 H62 M31 0 V100 M88 0 V100 H108 C152 100 152 0 108 0 Z')); g.restore();
    const n = (end - 24 - 36) / 4; ['#ff6a1a', '#62d8ff', '#36f0a0', '#a87aff'].forEach((c, i) => { g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 16; g.fillRect(24 + i * (n + 12), 184, n, 4); }); return cv;
  };
})(globalThis);
