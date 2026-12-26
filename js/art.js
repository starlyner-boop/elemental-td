// PROTOTYPE - NOT FOR PRODUCTION
// The interface's own pictures, drawn as shapes so they stay sharp on any screen: icons, element emblems, the title.
(function (root) {
  const TD = root.TD, N = 96, made = {};
  const DARK = TD.war ? '#1a1009' : '#1d2748';
  /** Draws on a 32 x 32 grid: shape(path, light, dark) fills with a gradient over a thick dark edge. */
  function draw(fn) {
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'); g.scale(3, 3); g.lineJoin = g.lineCap = 'round'; const all = [];
    const P = d => typeof d === 'string' ? new Path2D(d) : d, api = {
      shape(d, a, b = a, w = 3.4) { all.push([P(d), a, b, w]); return api; },
      disc(x, y, r, a, b, w) { const p = new Path2D(); p.arc(x, y, r, 0, 7); return api.shape(p, a, b, w); },
      line(d, c, w) { all.push([P(d), c, null, w]); return api; },
    }; fn(api);
    for (const [p, a, b, w] of all) if (b && w) { g.strokeStyle = DARK; g.lineWidth = w; g.stroke(p); }
    for (const [p, a, b, w] of all) if (b) { const q = g.createLinearGradient(0, 3, 0, 29); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fill(p); } else { g.strokeStyle = a; g.lineWidth = w; g.stroke(p); }
    return cv;
  }
  TD.drawIcon = draw;
  const once = (k, fn) => () => made[k] || (made[k] = draw(fn));
  const star = (c, d) => a => a.shape('M16 3.5 L19.9 11.4 L28.6 12.6 L22.3 18.7 L23.8 27.4 L16 23.3 L8.2 27.4 L9.7 18.7 L3.4 12.6 L12.1 11.4 Z', c, d);
  TD.ICONS = {
    heart: once('heart', a => a.shape('M16 28 C4 19 3 14 3 10.5 C3 6.5 6 4 9.3 4 C12 4 14.6 5.6 16 8.4 C17.4 5.6 20 4 22.7 4 C26 4 29 6.5 29 10.5 C29 14 28 19 16 28 Z', '#ff7a7a', '#e0283c').line('M8 10.4 C8.2 8.6 9.3 7.8 10.6 7.8', '#ffffff', 2.4)),
    coin: once('coin', a => a.disc(16, 16, 12.5, '#ffe96a', '#f0a010').disc(16, 16, 8.6, '#ffc82c', '#ffdf60', 0).line('M16 11.2 V20.8', '#b46a08', 3.4).line('M8.2 11 C9.4 8.6 11 7.4 13 6.8', '#fffbd8', 1.8)),
    flag: once('flag', a => a.shape('M7 3 H10.4 V29 H7 Z', '#d89a5c', '#8c5426').shape('M10.4 4.5 C15 2.5 19 8 27 5 V17.5 C19 20.5 15 15 10.4 17 Z', '#6cb4ff', '#2468d8')),
    pause: once('pause', a => a.shape('M8 6 H13.4 V26 H8 Z', '#ffffff', '#e4ecff').shape('M18.6 6 H24 V26 H18.6 Z', '#ffffff', '#e4ecff')),
    play: once('play', a => a.shape('M9 5 L26 16 L9 27 Z', '#ffffff', '#fff2c8')),
    call: once('call', a => a.shape('M4 6 L16 16 L4 26 Z M16 6 L28 16 L16 26 Z', '#ffffff', '#e8ffe0')),
    close: once('close', a => a.line('M8 8 L24 24 M24 8 L8 24', '#ffffff', 5)),
    up: once('up', a => a.shape('M16 4 L28 17 H21 V28 H11 V17 H4 Z', '#b8ff9c', '#38b83c')),
    target: once('target', a => a.disc(16, 16, 11.5, '#ffffff', '#ffd8d8').disc(16, 16, 7.6, '#ff6a5c', '#e0283c', 0).disc(16, 16, 3.2, '#ffffff', '#ffffff', 0)),
    rapide: once('rapide', a => a.shape('M3 13 H18 V7 L29 16 L18 25 V19 H3 Z', '#ffffff', '#dce8ff')),
    zone: once('zone', a => a.shape('M16 2 L19.4 9.6 L27 6 L23.6 13.6 L31 17 L23.6 19.6 L26 27 L18.8 23.8 L16 31 L13.2 23.8 L6 27 L8.4 19.6 L1 17 L8.4 13.6 L5 6 L12.6 9.6 Z', '#ffffff', '#ffe0a0')),
    star: once('star', star('#ffee7a', '#f0a010')), nostar: once('nostar', star('#8c9abc', '#66749c')),
    crown: once('crown', a => a.shape('M4 25 L3 8 L10.5 15 L16 5 L21.5 15 L29 8 L28 25 Z', '#ffe96a', '#f0a010').disc(16, 20, 2.5, '#ff6a7a', '#d82848', 0)),
    medal: once('medal', a => a.shape('M7 2 H14 L18 14 H11 Z', '#ff7a6a', '#d83434').shape('M25 2 H18 L14 14 H21 Z', '#6cb4ff', '#2468d8').disc(16, 21, 8.5, '#ffe96a', '#f0a010').disc(16, 21, 4.6, '#fff6b8', '#ffd040', 0)),
    livre: once('livre', a => a.shape('M3 6 C8 4 13 5 16 8 C19 5 24 4 29 6 V26 C24 24 19 25 16 28 C13 25 8 24 3 26 Z', '#a884ff', '#6438c4').shape('M6 8 C10 7 13 8 15 10 V24 C12 22 9 21.5 6 22 Z M26 8 C22 7 19 8 17 10 V24 C20 22 23 21.5 26 22 Z', '#ffffff', '#e8e0ff', 0)),
    fiole: once('fiole', a => a.shape('M12 3 H20 V11 C26 14 28 18 27 23 C26 27 22 29 16 29 C10 29 6 27 5 23 C4 18 6 14 12 11 Z', '#ffffff', '#dce8ff').shape('M7 19 C11 17 14 21 18 19 C21 17.6 24 18 25.4 19.4 C26 26 21 27 16 27 C11 27 6 26 7 19 Z', '#ff8ad0', '#d83c98', 0).disc(13, 23, 1.6, '#ffffff', '#ffffff', 0).disc(19, 22.4, 1.1, '#ffffff', '#ffffff', 0)),
    sac: once('sac', a => a.shape('M11 4 H21 L19 10 C27 14 29 20 27 26 C25 29 7 29 5 26 C3 20 5 14 13 10 Z', '#e0a468', '#9c6028').line('M12 10 H20', '#e0384c', 3).disc(16, 20, 4.6, '#ffe96a', '#f0a010', 0)),
    meteore: once('meteore', a => a.shape('M13 14 C17 9 23 5 30 2 C28 7 28 9 29 12 C26 13 24 16 21 22 Z', '#ffd84c', '#f0601c').disc(12, 20, 9, '#a87078', '#5c3c4c').disc(9, 17.5, 2.2, '#ffb040', '#ff7a1c', 0).disc(15, 22.5, 2.8, '#ffb040', '#ff7a1c', 0).disc(9.5, 24, 1.4, '#ffb040', '#ff7a1c', 0)),
    sablier: once('sablier', a => a.shape('M8 6 H24 C24 12 19 14 18.4 16 C19 18 24 20 24 26 H8 C8 20 13 18 13.6 16 C13 14 8 12 8 6 Z', '#f4fcff', '#a8dcf8').shape('M10.4 10 H21.6 C20 13 17 14 16 16 C15 14 12 13 10.4 10 Z M16 19 C19 20.4 21.4 22.4 21.8 25 H10.2 C10.6 22.4 13 20.4 16 19 Z', '#ffd84c', '#f0a010', 0).shape('M5.6 3 H26.4 V6.8 H5.6 Z', '#ffe08a', '#d89020').shape('M5.6 25.2 H26.4 V29 H5.6 Z', '#ffe08a', '#c87c14')),
    surcharge: once('surcharge', a => a.shape('M19 2 L6 18 H14 L11 30 L26 12.6 H17.6 Z', '#fff48a', '#ffb010')),
    finger: once('finger', a => a.shape('M12.6 30 L5 20 C3.4 17.6 6.4 15.4 8.4 17.4 L11 20 V5 C11 1.6 16 1.6 16 5 V13 C17 11.6 20 12 20.2 14 C21.6 12.8 24 13.4 24.2 15.4 C25.6 14.6 28 15.4 28 18 V23 C28 26 26.6 28 25.4 30 Z', '#ffffff', '#ffe8d0')),
    gear: once('gear', a => { const p = new Path2D(); for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; for (const [o, r] of [[-0.24, 9.4], [-0.17, 13], [0.17, 13], [0.24, 9.4]]) p.lineTo(16 + Math.cos(t + o) * r, 16 + Math.sin(t + o) * r); } p.closePath(); a.shape(p, '#ffffff', '#c8d4f0').disc(16, 16, 4.2, '#4c68b0', '#34508c', 0); }),
    day: once('day', a => a.shape('M4 7 H28 V28 H4 Z', '#ffffff', '#dce8ff').shape('M4 7 H28 V13 H4 Z', '#ff7a6a', '#d83434', 0).line('M10 3.4 V8 M22 3.4 V8', '#1d2748', 3).shape('M16 14.6 L17.6 18.4 L21.6 18.7 L18.5 21.2 L19.5 25.2 L16 23 L12.5 25.2 L13.5 21.2 L10.4 18.7 L14.4 18.4 Z', '#ffd84c', '#f0a010', 0)),
  };
  const EL = {
    feu: a => a.shape('M16 2 C17 8 25 11 25 20 C25 26 21 30 16 30 C11 30 7 26 7 20 C7 16 9 14 10 11 C11.4 12.6 12 13.6 12.4 15 C14.4 11 15.4 7 16 2 Z', '#ffc040', '#f0481c').shape('M16 14.6 C17 18 20.4 19.6 20.4 23.6 C20.4 26.4 18.4 28 16 28 C13.6 28 11.6 26.4 11.6 23.6 C11.6 20 15 18.4 16 14.6 Z', '#fff6b0', '#ffc83c', 0),
    glace: a => a.shape('M16 2 L24.4 11 L21.4 26 L16 30 L10.6 26 L7.6 11 Z', '#e8fbff', '#48b0f4').shape('M16 5 L20.4 11.6 L16 27 L11.6 11.6 Z', '#ffffff', '#a8e4ff', 0),
    vent: a => { for (const [w, c] of [[8.4, DARK], [4.6, '#ffffff']]) a.line('M4 12 H19 C24.4 12 24.4 4.6 19.4 4.8 C17.4 5 16.6 6.4 16.8 7.6', c, w).line('M4 18.6 H24.4 C29.4 18.6 29 26.4 24 25.8 C22.4 25.6 21.6 24.6 21.8 23.4', c, w).line('M6 25 H13.4', c, w); },
    foudre: a => a.shape('M19 2 L6 18 H14 L11 30 L26 12.6 H17.6 Z', '#fff48a', '#ffb010'),
  };
  TD.emblem = e => made['el' + e] || (made['el' + e] = draw(EL[e]));

  /** The title: thick letters built from strokes, the same on every phone. */
  TD.logo = () => {
    const G = { E: 'M46 0 H0 V100 H46 M0 50 H38', L: 'M0 0 V100 H42', M: 'M0 100 V0 L34 52 L68 0 V100', N: 'M0 100 V0 L54 100 V0', T: 'M0 0 H60 M30 0 V100', A: 'M0 100 L32 0 L64 100 M13 66 H51', D: 'M0 0 V100 H20 C68 100 68 0 20 0 Z' }, W = { E: 46, L: 42, M: 68, N: 54, T: 60, A: 64, D: 56 };
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), word = 'ÉLÉMENTAL', H = 330; let x = 60; const L = []; [...word].forEach((c, i) => { const k = c === 'É' ? 'E' : c, a = i - 4; L.push([k, x, 108 + a * a * 2.1, a * 0.022, c === 'É']); x += W[k] + 40; }); x += 34; const bx = x; cv.width = x + 250; cv.height = H; cv.id = 'logo'; g.lineJoin = g.lineCap = 'round';
    const run = (style, w, dy = 0) => { g.strokeStyle = style; g.lineWidth = w; for (const [k, X, Y, r, acc] of L) { g.save(); g.translate(X + W[k] / 2, Y + 50 + dy); g.rotate(r); g.translate(-W[k] / 2, -50); g.stroke(new Path2D(G[k])); if (acc) g.stroke(new Path2D('M18 -40 L36 -56')); g.restore(); } };
    const fill = g.createLinearGradient(0, 60, 0, 250); for (const [a, c] of [[0, '#fff6a0'], [0.42, '#ffd62c'], [0.5, '#ffb01c'], [1, '#f4602a']]) fill.addColorStop(a, c);
    run('rgba(16,24,56,.35)', 62, 16); run('#16245c', 60, 6); run('#2f66dc', 46); run('#ffffff', 36); run('#c84a14', 26, 4); run(fill, 24, -1);
    // TD on a red ball-like badge, tipped
    g.save(); g.translate(bx + 96, 168); g.rotate(0.09); const disc = (r, s, y = 0) => { g.fillStyle = s; g.beginPath(); g.arc(0, y, r, 0, 7); g.fill(); }; disc(100, 'rgba(16,24,56,.35)', 14); disc(100, '#16245c', 4); disc(90, '#ffffff'); const red = g.createLinearGradient(0, -80, 0, 80); red.addColorStop(0, '#ff7058'); red.addColorStop(1, '#cc2434'); disc(80, red); g.globalAlpha = 0.25; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-10, -46, 52, 24, -0.2, 0, 7); g.fill(); g.globalAlpha = 1;
    for (const [s, w, dy] of [['#7c1024', 30, 4], ['#ffffff', 20, 0]]) { g.strokeStyle = s; g.lineWidth = w; for (const [k, X] of [['T', -60], ['D', 12]]) { g.save(); g.translate(X, -38 + dy); g.scale(0.78, 0.78); g.stroke(new Path2D(G[k])); g.restore(); } } g.restore();
    return cv;
  };
})(globalThis);
