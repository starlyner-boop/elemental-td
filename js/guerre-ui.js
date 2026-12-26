// PROTOTYPE - NOT FOR PRODUCTION
// The war theme's interface: carved stone, parchment and gold frames painted here as pictures for guerre.css, its icons and its title.
(function (root) {
  const TD = root.TD; if (!TD.war) return;
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, PI = Math.PI;
  const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = '#15131a';

  // ---- Surfaces. Each tile repeats without a seam.
  /** Soft noise that wraps every `n` cells. */
  const cloud = (x, y, n, s) => { const i = Math.floor(x), j = Math.floor(y), e = f => f * f * (3 - 2 * f), f = e(x - i), g = e(y - j), at = (a, b) => rnd((a % n + n) % n + s, (b % n + n) % n + s * 3), m = (p, q, k) => p + (q - p) * k; return m(m(at(i, j), at(i + 1, j), f), m(at(i, j + 1), at(i + 1, j + 1), f), g); };
  /** Paints a tile pixel by pixel: fn(x, y) gives [r, g, b, a]. */
  function tile(N, fn) { const c = canvas(N), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data; for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) { const p = fn(x, y); d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = p[3] == null ? 255 : p[3]; } g.putImageData(im, 0, 0); return c; }
  /** Rows of hewn blocks: lit from above left, worn at the edges. */
  const stone = () => {
    const N = 192, R = 4, H = N / R, W = [[0, 60, 132], [30, 96, 150], [0, 74, 120], [44, 108, 168]];
    return tile(N, (x, y) => {
      const r = Math.floor(y / H), cuts = W[r]; let k = cuts.length - 1; for (let i = 0; i < cuts.length; i++) if (x >= cuts[i]) k = i; if (x < cuts[0]) k = cuts.length - 1;
      const x0 = cuts[k], x1 = k === cuts.length - 1 ? cuts[0] + N : cuts[k + 1], X = x < cuts[0] ? x + N : x, wob = (cloud(x / 12, y / 12, 16, 9) - 0.5) * 3, l = X - x0 + wob, q = x1 - X + wob, t = y - r * H + wob, b = (r + 1) * H - y + wob, e = Math.min(l, q, t, b);
      let v = 0.66 + rnd(k, r + 5) * 0.2 + (cloud(x / 24, y / 24, 8, 1) - 0.5) * 0.34 + (cloud(x / 6, y / 6, 32, 2) - 0.5) * 0.2 + (rnd(x, y) - 0.5) * 0.1;
      if (e < 1.6) v = 0.2; else if (Math.min(l, t) < 4) v *= 1.32; else if (Math.min(q, b) < 4.5) v *= 0.62; const c = Math.abs(cloud(x / 16 + 3, y / 16, 12, 4) - 0.5); if (c < 0.012 && e > 3) v *= 0.6;
      return [v * 74, v * 74, v * 88];
    });
  };
  /** Old vellum, foxed. */
  const vellum = () => tile(160, (x, y) => { const v = 0.9 + (cloud(x / 32, y / 32, 5, 1) - 0.5) * 0.2 + (cloud(x / 8, y / 8, 20, 2) - 0.5) * 0.1 + (rnd(x, y) - 0.5) * 0.05, s = Math.max(0, cloud(x / 20, y / 20, 8, 6) - 0.72) * 1.4; return [v * 236 - s * 90, v * 212 - s * 110, v * 164 - s * 110]; });
  /** Planks, for the backs of cards. */
  const planks = () => tile(128, (x, y) => { const p = Math.floor(x / 32), l = x % 32, g = cloud(x / 3, y / 32 + p, 128, p + 2), v = (0.62 + rnd(p, 3) * 0.16 + (g - 0.5) * 0.42 + (rnd(x, y) - 0.5) * 0.06) * (l < 1.5 ? 0.35 : l < 3 ? 1.25 : l > 29.5 ? 0.7 : 1); return [v * 104, v * 68, v * 42]; });
  /** A film of grain over the coloured keys. */
  const grain = () => tile(96, (x, y) => { const v = (cloud(x / 8, y / 8, 12, 1) - 0.5) * 0.9 + (cloud(x / 3, y / 3, 32, 2) - 0.5) * 0.6 + (rnd(x, y) - 0.5) * 0.5; return v > 0 ? [255, 240, 210, v * 62] : [0, 0, 0, -v * 120]; });

  // ---- Frames, cut in nine by border-image
  const metal = (g, x0, y0, x1, y1, S) => { const q = g.createLinearGradient(x0, y0, x1, y1); S.forEach((c, i) => q.addColorStop(i / (S.length - 1), c)); return q; };
  const GOLD = ['#fff0b0', '#e8b84c', '#a86c1c', '#e0a83c', '#6c3c0c'], IRON = ['#9aa2b4', '#5a6074', '#2c303e', '#4c5264', '#191b26'], BRASS = ['#f4d48c', '#b88438', '#6c4414', '#a87430', '#3c2208'];
  function box(g, a, b, r, s) { g.beginPath(); g.roundRect(a, a, b - a * 2, b - a * 2, r); g.fillStyle = s; g.fill(); }
  /** The great frame: gold, an iron channel, gold again; a studded plate with a jewel on each corner. */
  function great() {
    const N = 192, c = canvas(N), g = c.getContext('2d'); const ring = (a, b, r, s) => { g.beginPath(); g.roundRect(a, a, N - a * 2, N - a * 2, r); g.roundRect(b, b, N - b * 2, N - b * 2, Math.max(0, r - (b - a))); g.fillStyle = s; g.fill('evenodd'); };
    ring(4, 46, 10, '#0c0806'); ring(7, 18, 8, metal(g, 0, 0, N, N, GOLD)); ring(18, 21, 4, '#1c1008'); ring(21, 34, 4, metal(g, 0, 0, N, N, IRON)); ring(34, 37, 2, '#0c0806'); ring(37, 44, 2, metal(g, N, N, 0, 0, GOLD));
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(N / 2, N / 2); g.rotate(i * PI / 2); g.translate(-N / 2, -N / 2); const lit = [[0, 0, 54, 54], [0, 54, 54, 0], [54, 54, 0, 0], [54, 0, 0, 54]][i], P = new Path2D('M2 2 H50 L62 14 L50 26 L46 46 L26 50 L14 62 L2 50 Z'); g.lineJoin = 'round';
      g.strokeStyle = '#0c0806'; g.lineWidth = 5; g.stroke(P); g.fillStyle = metal(g, ...lit, GOLD); g.fill(P); g.fillStyle = 'rgba(40,18,4,.55)'; g.fill(new Path2D('M9 9 H45 L52 14 L44 21 L40 40 L21 44 L14 52 L9 45 Z')); g.fillStyle = metal(g, ...lit, BRASS); g.fill(new Path2D('M12 12 H43 L48 15 L41 20 L37 37 L20 41 L15 48 L12 43 Z'));
      g.fillStyle = '#1c0c04'; g.beginPath(); g.arc(25, 25, 11, 0, 7); g.fill(); const gem = g.createRadialGradient(lit[0] < lit[2] ? 21 : 29, lit[1] < lit[3] ? 21 : 29, 1, 25, 25, 10); gem.addColorStop(0, '#d8f4ff'); gem.addColorStop(0.35, '#3c9cf0'); gem.addColorStop(1, '#0c2470'); g.fillStyle = gem; g.beginPath(); g.arc(25, 25, 8.4, 0, 7); g.fill(); g.restore();
    }
    return c;
  }
  /** The small frame of keys and slots: a bevelled lip with clipped corners. */
  function small(S, inner) {
    const N = 90, c = canvas(N), g = c.getContext('2d'), P = a => { const k = 12 - a * 0.4, p = new Path2D(); p.moveTo(a + k, a); p.lineTo(N - a - k, a); p.lineTo(N - a, a + k); p.lineTo(N - a, N - a - k); p.lineTo(N - a - k, N - a); p.lineTo(a + k, N - a); p.lineTo(a, N - a - k); p.lineTo(a, a + k); p.closePath(); return p; };
    const ring = (a, b, s) => { const p = new Path2D(); p.addPath(P(a)); p.addPath(P(b)); g.fillStyle = s; g.fill(p, 'evenodd'); };
    ring(0, 22, '#0c0806'); ring(3, 14, metal(g, 0, 0, N, N, S)); ring(17, 20, metal(g, N, N, 0, 0, inner || S)); return c;
  }
  /** A hanging chain, for the board of the title. */
  function chain() { const c = canvas(24, 48), g = c.getContext('2d'); g.lineWidth = 5; for (const [w, s] of [[7, '#0c0806'], [3.6, '#9aa2b4']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.ellipse(12, 12, 6, 11, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(12, 21); g.lineTo(12, 51); g.moveTo(12, -3); g.lineTo(12, 3); g.stroke(); } return c; }
  const V = document.documentElement.style; for (const [k, make] of Object.entries({ stone, vellum, planks, grain, great, chain, gold: () => small(GOLD, IRON), iron: () => small(IRON, BRASS), brass: () => small(BRASS, IRON) })) V.setProperty('--' + k, `url(${make().toDataURL()})`);

  // ---- Icons: painted squares for the powers, struck metal for the rest
  const made = {}, once = (k, f) => () => made[k] || (made[k] = f()), D = TD.drawIcon, I = TD.ICONS;
  /** Light from above left over what is already painted, as on struck metal. */
  function struck(c) { const g = c.getContext('2d'), N = c.width; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(0, 0, N, N); q.addColorStop(0, 'rgba(255,250,220,.42)'); q.addColorStop(0.42, 'rgba(255,240,200,0)'); q.addColorStop(0.6, 'rgba(20,6,0,0)'); q.addColorStop(1, 'rgba(20,6,0,.5)'); g.fillStyle = q; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-over'; return c; }
  for (const k in I) if (!['nostar', 'rapide', 'zone'].includes(k)) { const f = I[k]; I[k] = once(k, () => struck(f())); }
  const put = (k, fn) => { I[k] = once('w' + k, () => struck(D(fn))); }, Y = ['#ffe89c', '#c8841c'], star = 'M16 3.5 L19.9 11.4 L28.6 12.6 L22.3 18.7 L23.8 27.4 L16 23.3 L8.2 27.4 L9.7 18.7 L3.4 12.6 L12.1 11.4 Z';
  put('pause', a => a.shape('M7 5 H14 V27 H7 Z', ...Y).shape('M18 5 H25 V27 H18 Z', ...Y)); put('play', a => a.shape('M9 4 L27 16 L9 28 Z', ...Y)); put('call', a => a.shape('M3 6 L15 16 L3 26 Z M16 6 L28 16 L16 26 Z', ...Y)); put('close', a => a.line('M8 8 L24 24 M24 8 L8 24', '#1a1009', 8).line('M8 8 L24 24 M24 8 L8 24', '#ffd870', 4.4));
  put('gear', a => { const p = new Path2D(); for (let i = 0; i < 8; i++) { const t = i * PI / 4; for (const [o, r] of [[-0.26, 9.4], [-0.17, 13.4], [0.17, 13.4], [0.26, 9.4]]) p.lineTo(16 + Math.cos(t + o) * r, 16 + Math.sin(t + o) * r); } p.closePath(); a.shape(p, '#dfe4ee', '#5c6478').disc(16, 16, 5, '#2c303e', '#14161e', 0); });
  put('coin', a => a.disc(13, 20, 9.6, '#ffdf70', '#a8640c').disc(19, 13, 10.4, '#fff0a0', '#c07c14').disc(19, 13, 7.2, '#e8a428', '#ffdc6c', 0).shape('M19 8.4 L22.4 13 L19 17.6 L15.6 13 Z', '#8c5008', '#6c3804', 0));
  put('heart', a => a.shape('M16 29 C4 20 2.6 14.6 2.6 10.6 C2.6 6.4 5.8 3.8 9.2 3.8 C12 3.8 14.6 5.4 16 8.2 C17.4 5.4 20 3.8 22.8 3.8 C26.2 3.8 29.4 6.4 29.4 10.6 C29.4 14.6 28 20 16 29 Z', ...Y).shape('M16 25.4 C7 18.4 5.8 14 5.8 11 C5.8 8.2 7.6 6.8 9.6 6.8 C12.4 6.8 14.6 8.8 16 12 C17.4 8.8 19.6 6.8 22.4 6.8 C24.4 6.8 26.2 8.2 26.2 11 C26.2 14 25 18.4 16 25.4 Z', '#ff6a5c', '#8c0c1c', 1).line('M9 12 C9 10.4 9.8 9.6 11 9.6', '#ffd8d0', 1.8));
  put('flag', a => a.shape('M5.4 2.4 H8.6 V30 H5.4 Z', '#b07c44', '#5c3414').shape('M8.6 4 H27 V20 L22.4 17 L17.8 21 L13.2 17 L8.6 20 Z', '#d8342c', '#7c0c14').shape('M17.8 6.6 L20.6 11 L17.8 15.4 L15 11 Z', '#ffe89c', '#e0a030', 0).shape('M7 0.8 L9.4 3.4 L7 6 L4.6 3.4 Z', ...Y));
  put('day', a => a.shape('M6 5 H26 V26 C22 23.6 19 28.4 16 26 C13 23.6 10 28.4 6 26 Z', '#f4dca4', '#c89c58').shape('M3.6 3 H28.4 V7.4 H3.6 Z', '#a8683c', '#5c3014').line('M10 11.4 H22 M10 15 H22', '#7c4c24', 1.6).disc(16, 21, 3.6, '#d8342c', '#7c0c14', 1));
  put('rapide', a => a.shape('M2 14 H19 L15.6 8 L30 16 L15.6 24 L19 18 H2 L5 16 Z', '#ffffff', '#c0c8dc')); put('star', a => a.shape(star, '#fff0a0', '#d08414').shape('M16 8 L18.4 13.4 L24 14.2 L19.8 18.2 L20.8 23.6 L16 20.8 Z', '#ffd45c', '#a85c08', 0));
  put('livre', a => a.shape('M4 4 H26 L28 6 V28 H6 L4 26 Z', '#7c3cc0', '#381070').shape('M6.4 25 H27.6 V27.6 H6.8 Z', '#f8e8c0', '#d0b078', 0).shape('M4 4 H8 V26 H4 Z', '#5c2494', '#280850', 0).disc(17, 14.4, 5.4, ...Y, 1.4).disc(17, 14.4, 3, '#8cf0ff', '#1c70c8', 0));
  put('up', a => a.shape('M16 3 L28 15 L23.6 19 L16 11.6 L8.4 19 L4 15 Z M16 14 L28 26 L23.6 30 L16 22.6 L8.4 30 L4 26 Z', '#c8ff9c', '#2c9c2c'));
  put('surcharge', a => a.shape('M19 2 L6 18 H14 L11 30 L26 12.6 H17.6 Z', '#fff48a', '#ffb010'));
  const GX = { // a power's own picture: a painted night, a glow, then the thing itself
    meteore: ['#ff8a2c', '#5c140c', '#14060c', (g, ball) => { for (const [w, c, b] of [[17, 'rgba(255,96,20,.8)', 9], [10, '#ffb43c', 6], [4, '#fff4c0', 3]]) { g.shadowColor = '#ff7a1c'; g.shadowBlur = b * 3; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(40, 58); g.quadraticCurveTo(62, 36, 100, 4); g.stroke(); } ball(36, 62, 21, '#c8806c', '#3c1c1c'); g.shadowBlur = 6; g.fillStyle = '#ffa030'; for (const [x, y, r] of [[28, 56, 5], [43, 68, 6], [30, 73, 3], [45, 53, 3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }],
    sablier: ['#6cd0ff', '#143c78', '#060c24', (g) => { g.shadowColor = '#8ce0ff'; g.shadowBlur = 16; g.strokeStyle = 'rgba(160,232,255,.75)'; g.lineWidth = 3; for (const r of [40, 33]) { g.beginPath(); g.arc(48, 48, r, r, r + 4.4); g.stroke(); } g.shadowBlur = 0; g.drawImage(I.glass(), 14, 12, 68, 72); }],
    surcharge: ['#c89cff', '#3c1c80', '#0c0624', (g) => { g.lineJoin = 'round'; for (const [w, c, b] of [[12, 'rgba(160,110,255,.9)', 20], [6, '#ffe45c', 10], [0, '#ffffff', 0]]) { g.shadowColor = '#c8a0ff'; g.shadowBlur = b; g.strokeStyle = g.fillStyle = c; g.lineWidth = w; const p = new Path2D('M60 6 L22 52 H44 L32 92 L76 38 H52 Z'); if (w) g.stroke(p); else g.fill(p); } g.shadowBlur = 8; g.strokeStyle = '#e8d8ff'; g.lineWidth = 2; g.stroke(new Path2D('M22 52 L12 60 L16 70 L6 82 M76 38 L86 34 L84 22 L92 14 M20 18 L26 28 L18 34')); }],
  };
  I.glass = I.sablier;
  for (const k in GX) { const [hot, mid, dark, fn] = GX[k]; I[k] = once('g' + k, () => {
    const c = canvas(96), g = c.getContext('2d'), q = g.createRadialGradient(48, 44, 4, 48, 48, 66); q.addColorStop(0, hot); q.addColorStop(0.45, mid); q.addColorStop(1, dark); g.fillStyle = q; g.fillRect(0, 0, 96, 96); g.globalAlpha = 0.16; g.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(48, 48); const a = i * 0.7 + 0.2; g.arc(48, 48, 80, a, a + 0.22); g.fill(); } g.globalAlpha = 1; g.lineCap = 'round';
    fn(g, (x, y, r, a, b) => { const p = g.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r); p.addColorStop(0, a); p.addColorStop(1, b); g.shadowBlur = 0; g.fillStyle = p; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); g.shadowBlur = 0; const v = g.createLinearGradient(0, 0, 96, 96); v.addColorStop(0, 'rgba(255,255,255,.28)'); v.addColorStop(0.4, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = v; g.fillRect(0, 0, 96, 96); return c; }); }

  // ---- The title: blades of metal with a ridge down the middle, on a war shield
  TD.logo = () => {
    // A letter is a set of blades: [x0, y0, x1, y1, width at each end, width in the middle]
    const S = { E: [[8, 0, 8, 100, 24, 17], [4, 3, 50, 3, 13, 11, 1], [6, 50, 42, 50, 10, 11, 1], [4, 97, 54, 97, 13, 11, 1]], L: [[8, 0, 8, 100, 24, 17], [4, 97, 52, 97, 13, 11, 1]], M: [[8, 104, 10, 0, 22, 14], [10, 0, 40, 66, 20, 15], [70, 0, 40, 66, 20, 15], [72, 104, 70, 0, 22, 14]], N: [[8, 104, 8, 0, 20, 14], [8, 0, 58, 100, 20, 16], [58, 100, 58, -4, 20, 14]], T: [[30, 0, 30, 106, 26, 17], [-4, 3, 64, 3, 20, 11, 2]], A: [[4, 104, 34, 0, 22, 15], [66, 104, 34, 0, 22, 17], [16, 68, 54, 68, 9, 10]], D: [[8, 0, 8, 100, 24, 17], [4, 3, 36, 8, 12, 11], [36, 6, 58, 50, 13, 17], [58, 50, 36, 94, 17, 13], [36, 92, 4, 97, 11, 12]] }, W = { E: 52, L: 50, M: 80, N: 66, T: 60, A: 70, D: 64 };
    const cv = canvas(1000, 330), g = cv.getContext('2d'); cv.id = 'logo'; g.lineJoin = 'miter'; g.miterLimit = 3;
    /** One blade: its outline and its two faces. */
    const blade = ([x0, y0, x1, y1, w, m, end]) => { const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, nx = -uy, ny = ux, at = (t, s) => [x0 + ux * t + nx * s, y0 + uy * t + ny * s], side = q => { const e = end === 1 ? 15 : w / 2; return [at(0, q * w / 2), at(l * 0.18, q * m / 2), at(l * 0.8, q * m / 2), at(l, q * e)]; }, A = side(1), B = side(-1), tip = end === 1 ? at(l - 7, 0) : at(l + 5, 0), butt = end === 2 ? at(-5, 0) : at(-4, 0), line = (p, a) => a.forEach((v, i) => i ? p.lineTo(...v) : p.moveTo(...v)), all = new Path2D(), a = new Path2D(), b = new Path2D(); line(all, [butt, ...A, tip, ...B.reverse()]); all.closePath(); B.reverse(); line(a, [butt, ...A, tip]); a.closePath(); line(b, [butt, ...B, tip]); b.closePath(); return { all, a, b, lit: nx * -0.5 + ny * -0.86 }; };
    const L = []; let x = 34; [...'ÉLÉMENTAL'].forEach((c, i) => { const k = c === 'É' ? 'E' : c, big = i === 0 || i === 8, s = big ? 1.42 : 1.06; L.push({ x, y: big ? 78 : 104, s, B: [...S[k], ...(c === 'É' ? [[16, -17, 44, -34, 15, 9]] : [])].map(blade) }); x += W[k] * s + 15; });
    const run = (fn, dx = 0, dy = 0) => { for (const l of L) { g.save(); g.translate(l.x + dx, l.y + dy); g.scale(l.s, l.s); for (const b of l.B) fn(b, l.s); g.restore(); } }, rim = (c, w) => run((b, s) => { g.strokeStyle = c; g.lineWidth = w / s; g.stroke(b.all); g.fillStyle = c; g.fill(b.all); });
    g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 22; g.shadowOffsetY = 10; rim('#0e0806', 26); g.restore(); const bronze = g.createLinearGradient(0, 40, 0, 290); for (const [a, c] of [[0, '#ffe49c'], [0.4, '#b4741c'], [0.55, '#5c3008'], [0.75, '#d8983c'], [1, '#5c2c08']]) bronze.addColorStop(a, c); rim(bronze, 17); rim('#160a06', 8);
    const lit = g.createLinearGradient(0, 0, 0, 110), dim = g.createLinearGradient(0, 0, 0, 110); for (const [a, c] of [[0, '#ffffff'], [0.3, '#dcecff'], [0.55, '#8cb8f0'], [0.62, '#ffe8b0'], [1, '#ff9c38']]) lit.addColorStop(a, c); for (const [a, c] of [[0, '#8ca0c4'], [0.4, '#4c6498'], [0.55, '#2c3c70'], [0.62, '#b86a20'], [1, '#7c2408']]) dim.addColorStop(a, c); // steel above, embers below
    run(b => { g.fillStyle = b.lit > 0 ? lit : dim; g.fill(b.a); g.fillStyle = b.lit > 0 ? dim : lit; g.fill(b.b); }); run(b => { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.9; g.stroke(b.lit > 0 ? b.a : b.b); });
    // TD, struck on an iron shield over two crossed axes
    const X = x + 92, Yy = 178; g.save(); g.translate(X, Yy); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 16; g.shadowOffsetY = 8;
    for (const m of [-1, 1]) { g.save(); g.scale(m, 1); g.rotate(0.72); for (const [w, c] of [[17, '#0e0806'], [10, '#7c4c24']]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -128); g.lineTo(0, 132); g.stroke(); } g.shadowBlur = 0; const ax = new Path2D('M4 -124 C22 -146 50 -140 62 -126 C50 -112 48 -92 56 -72 C38 -72 16 -78 4 -92 Z M-4 -122 L-28 -108 L-4 -94 Z'); g.strokeStyle = '#0e0806'; g.lineWidth = 8; g.stroke(ax); g.fillStyle = metal(g, 0, -140, 60, -70, ['#f4f8ff', '#8c98b0', '#3c4458']); g.fill(ax); g.restore(); }
    const sh = new Path2D('M0 -98 C28 -84 56 -80 82 -84 C86 -20 70 52 0 104 C-70 52 -86 -20 -82 -84 C-56 -80 -28 -84 0 -98 Z'); g.lineJoin = 'round'; for (const [c, w] of [['#0e0806', 22], [bronze, 13], ['#160a06', 5]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(sh); } g.shadowBlur = 0; g.shadowOffsetY = 0; g.fillStyle = metal(g, -70, -90, 60, 90, ['#e0463c', '#9c1c24', '#4c0814']); g.fill(sh); g.save(); g.clip(sh); g.fillStyle = 'rgba(255,220,190,.16)'; g.fillRect(-90, -110, 90, 230); g.restore();
    for (const [k, dx] of [['T', -57], ['D', 6]]) { g.save(); g.translate(dx, -44); g.scale(0.84, 0.84); const B = S[k].map(blade); for (const b of B) { g.strokeStyle = '#1c0806'; g.lineWidth = 12; g.stroke(b.all); } for (const b of B) { g.fillStyle = b.lit > 0 ? '#fff2c0' : '#c8842c'; g.fill(b.a); g.fillStyle = b.lit > 0 ? '#c8842c' : '#fff2c0'; g.fill(b.b); } g.restore(); } g.restore();
    return cv;
  };
})(globalThis);
