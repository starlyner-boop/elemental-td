// PROTOTYPE - NOT FOR PRODUCTION
// Every figure, drawn in code as GBA-style pixel art: shapes shaded in four tones with the light at the
// top left, a dark tinted outline, no smoothing. Sprites are cached as small canvases.
(function (root) {
  const TD = root.TD = root.TD || {};
  // outline, dark, mid, light, highlight
  const R = TD.RAMPS = {
    feu: ['#6b1d12', '#cc3c1c', '#f0702a', '#ffa03c', '#ffe070'], or: ['#7a4a0c', '#d89820', '#ffcc3c', '#fff080', '#fffcd8'],
    lave: ['#2e1a1c', '#5a3438', '#7d4a48', '#a46c5c', '#caa088'], glace: ['#1c4a7c', '#4a90d0', '#7cc8f0', '#b8ecfc', '#ffffff'],
    neige: ['#34507c', '#8cacd8', '#bcd8f0', '#e4f4ff', '#ffffff'], vent: ['#14554a', '#2f9c78', '#5ccf98', '#a0f0c0', '#ecfff4'],
    viol: ['#2c1a5c', '#5c3cac', '#8a68dc', '#b89cf8', '#ece0ff'], nuage: ['#30305c', '#5c6090', '#8088b8', '#a8b4dc', '#d8e0f8'],
    pierre: ['#383c48', '#70788c', '#98a4b4', '#c0ccd8', '#ecf4f8'], bois: ['#4a2814', '#8a5428', '#b87c40', '#dca868', '#f8dca8'],
    fer: ['#18181f', '#3a3c4c', '#585c70', '#8488a0', '#bcc0d4'], bleu: ['#142c70', '#2c5cc0', '#4c8cec', '#88bcff', '#dcf0ff'],
    laiton: ['#5c3a0c', '#b07818', '#e0a830', '#f8d868', '#fff4b8'], rouge: ['#5c1018', '#b02030', '#e04848', '#f88070', '#ffc8b8'],
    vert: ['#1c4c20', '#3c8c34', '#68bc48', '#a0e070', '#e0f8b8'], arbre: ['#12402c', '#1f6e40', '#349850', '#58c068', '#98e088'],
    peau: ['#5c3420', '#c08050', '#f0b880', '#ffdcac', '#fff0d8'], rose: ['#6c1c50', '#c04890', '#f078b8', '#ffa8d4', '#ffe0f0'],
  };
  R.automne = ['#6b2c12', '#b04820', '#d87830', '#f0a848', '#ffd888'];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  /** A tiny shaded rasteriser. */
  class Px {
    constructor(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(null); this.o = new Array(w * h).fill(null); this.p = new Int16Array(w * h); this.id = 0; }
    set(x, y, c, o) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.c[i] = c; this.o[i] = o || this.o[i] || '#202030'; this.p[i] = this.id; }
    /** Shaded ellipse. */
    ell(cx, cy, rx, ry, ramp, bias = 0) {
      this.id++; const q = R[ramp];
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny; if (d > 1) continue;
        const l = -nx * 0.5 - ny * 0.62 + Math.sqrt(1 - d) * 0.6 + bias;
        this.set(x, y, q[l > 0.9 ? 4 : l > 0.5 ? 3 : l > 0.02 ? 2 : 1], q[0]);
      }
      return this;
    }
    /** Shaded polygon; the tone runs from light at the top left to dark at the bottom right. */
    poly(pts, ramp, bias = 0) {
      this.id++; const q = R[ramp], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
        let inside = false; const X = x + 0.5, Y = y + 0.5;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j]; if ((ay > Y) !== (by > Y) && X < (bx - ax) * (Y - ay) / (by - ay) + ax) inside = !inside; }
        if (!inside) continue;
        const l = 1 - ((X - x0) / (x1 - x0 || 1) * 0.55 + (Y - y0) / (y1 - y0 || 1) * 0.45) + bias;
        this.set(x, y, q[l > 0.88 ? 4 : l > 0.62 ? 3 : l > 0.3 ? 2 : 1], q[0]);
      }
      return this;
    }
    /** Upright cylinder or box: lit on the left. */
    cyl(x, y, w, h, ramp) {
      this.id++; const q = R[ramp];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const f = (i + 0.5) / w; this.set(x + i, y + j, q[f < 0.14 ? 2 : f < 0.36 ? 4 : f < 0.58 ? 3 : f < 0.8 ? 2 : 1], q[0]); }
      return this;
    }
    line(x0, y0, x1, y1, ramp, t = 2, w = 1) {
      this.id++; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) this.set(Math.round(x0 + (x1 - x0) * i / n) + a, Math.round(y0 + (y1 - y0) * i / n) + b, R[ramp][Math.max(1, t - (a + b > 0 ? 1 : 0))], R[ramp][0]);
      return this;
    }
    dots(list, c) { for (const [x, y, w = 1, h = 1] of list) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j; if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) { const k = Y * this.w + X; this.c[k] = c; this.o[k] = this.o[k] || '#202030'; this.p[k] = this.p[k] || this.id; } } return this; }
    /** A pair of eyes: dark with a glint. */
    eyes(x, y, gap, h = 3, c = '#201828') { return this.dots([[x, y, 2, h], [x + gap, y, 2, h]], c).dots([[x, y], [x + gap, y]], '#ffffff'); }
    /** Outlines, then a canvas. white: the hit flash. */
    canvas(white) {
      const { w, h, c, o, p } = this, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'), im = g.createImageData(w, h);
      const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; let col = c[i];
        const nb = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)];
        if (!col) { const n = nb.find(k => k >= 0 && c[k]); if (n !== undefined) col = o[n]; }
        else { if (nb.some(k => k >= 0 && c[k] && p[k] > p[i] + 0)) col = o[i]; if (white) col = '#ffffff'; }
        if (col) { const [r, gg, b] = rgb(col); im.data.set([r, gg, b, 255], i * 4); }
      }
      g.putImageData(im, 0, 0); return cv;
    }
  }
  TD.Px = Px;

  // ---- Enemies: facing right, feet on the last rows. f: animation phase 0..3
  const s4 = f => [0, 1, 0, -1][f];
  const E = {
    braisillon(f) { // a walking flame: round body, tall flickering tip
      const s = new Px(22, 26), k = s4(f), b = f % 2;
      s.ell(8 + k, 23.5, 2.6, 1.8, 'feu').ell(15 - k, 23.5, 2.6, 1.8, 'feu');
      s.poly([[4, 14], [5, 8], [8, 10], [10 + k * 1.6, 1], [14, 8], [17, 5 + b], [18, 14], [11, 18]], 'feu', 0.12);
      s.ell(11, 16, 8, 6.8, 'feu', 0.05); s.ell(12, 18.5, 4.8, 3.6, 'or', 0.1);
      return s.eyes(10, 13, 5).dots([[11, 18, 4, 1]], '#6b1d12');
    },
    golem(f) { // boulders held by lava: wide shoulders, fists to the ground
      const s = new Px(44, 42), k = s4(f);
      s.ell(15, 37 - (k > 0), 5.5, 4, 'lave').ell(29, 37 - (k < 0), 5.5, 4, 'lave');
      s.ell(6, 28 + k, 5, 6.5, 'lave'); s.poly([[8, 18], [10, 10], [17, 6], [28, 6], [36, 11], [37, 24], [32, 35], [13, 35], [8, 28]], 'lave', 0.02);
      s.ell(8, 14, 6.5, 6, 'lave', 0.1).ell(36, 14, 6.5, 6, 'lave', 0.1); s.ell(38, 28 - k, 5, 6.5, 'lave');
      s.ell(25, 10, 7, 6.2, 'lave', 0.12);
      s.dots([[17, 21, 2, 4], [19, 24, 3, 2], [22, 26, 2, 5], [28, 20, 2, 3], [26, 22, 2, 2], [12, 28, 3, 1], [14, 29, 2, 3], [31, 28, 1, 4]], '#ff8a2c').dots([[18, 22, 1, 3], [20, 24, 2, 1], [22, 27, 1, 3], [28, 21, 1, 2]], '#ffe070');
      return s.dots([[22, 9, 3, 2], [28, 9, 3, 2]], '#ffb03c').dots([[23, 9, 1, 1], [29, 9, 1, 1]], '#fff8c0').dots([[24, 13, 5, 1]], '#2e1a1c');
    },
    givrelin(f) { // a low sliding hedgehog of ice: long body, crystals swept back
      const s = new Px(30, 20), k = s4(f) * 0.5;
      s.poly([[9, 13], [1, 8 + k], [11, 8]], 'glace').poly([[10, 11], [5, 1 + k], [15, 7]], 'glace', 0.15).poly([[14, 9], [14, 0 - k], [20, 8]], 'glace', 0.2);
      s.ell(15, 13.5, 11, 5, 'glace', 0.02); s.ell(22, 12.5, 5.5, 4.6, 'neige', 0.15);
      s.dots([[6, 18, 18, 1]], '#e4fbff');
      return s.eyes(21, 10, 4).dots([[27, 13, 1, 1]], '#1c4a7c');
    },
    mammouth(f) { // a great furry dome, ice plates on the back, tusks and trunk
      const s = new Px(50, 42), k = s4(f);
      for (const [x, d] of [[11, k], [19, -k], [28, k], [35, -k]]) s.cyl(x - 3, 31 + (d > 0 ? -1 : 0), 7, 9, 'neige');
      s.poly([[9, 14], [8, 3], [17, 9]], 'glace', 0.1).poly([[17, 10], [20, 0], [27, 8]], 'glace', 0.2);
      s.ell(20, 22, 17, 13.5, 'neige', -0.12); s.poly([[4, 27], [7, 35], [11, 30], [15, 36], [19, 31], [23, 36], [27, 30], [30, 26]], 'neige', -0.35);
      s.ell(35, 18, 10, 10.5, 'neige', 0.02); s.ell(28, 19, 4.5, 6.5, 'nuage', 0.2);
      s.line(42, 24, 45, 33 + k, 'neige', 2, 3); s.line(38, 27, 44, 30, 'or', 4, 2).line(44, 29, 47, 24, 'or', 4, 2);
      return s.eyes(36, 15, 5, 3);
    },
    sylphe(f) { // a tiny leaf fairy, two broad wings beating
      const s = new Px(30, 26), u = [0, 3, 6, 3][f];
      s.poly([[14, 13], [2, 2 + u], [1, 10 + u * 0.7], [8, 16]], 'vent', 0.25).poly([[16, 13], [28, 2 + u], [29, 10 + u * 0.7], [22, 16]], 'vent', 0.35);
      s.poly([[11, 16], [19, 16], [16, 25], [13, 23]], 'vert'); s.ell(15, 12, 5.6, 5.4, 'vent', 0.2);
      s.poly([[12, 8], [15, 1], [18, 8]], 'vert', 0.2);
      return s.eyes(14, 11, 4);
    },
    djinn(f) { // a turbaned torso on a spinning funnel
      const s = new Px(42, 46), k = s4(f);
      for (let i = 0; i < 5; i++) s.ell(21 + ((f + i) % 2 ? 1.5 : -1.5), 43 - i * 3.6, 3 + i * 2.1, 2.6, i % 2 ? 'vent' : 'neige', 0.05);
      s.ell(8, 22 + k, 5, 5.5, 'vent').ell(34, 22 - k, 5, 5.5, 'vent');
      s.ell(21, 23, 12, 8.5, 'vent', 0.08); s.cyl(12, 28, 18, 3, 'laiton');
      s.ell(5, 29 + k, 4, 4, 'vent', 0.15).ell(37, 29 - k, 4, 4, 'vent', 0.15);
      s.ell(22, 13, 7, 6.6, 'vent', 0.18); s.ell(21, 7, 8.5, 4.5, 'rouge', 0.1).ell(24, 3, 3.5, 2.8, 'or', 0.2);
      return s.eyes(21, 12, 5).dots([[21, 17, 6, 1], [20, 16, 1, 1], [27, 16, 1, 1]], '#14554a');
    },
    etincelle(f) { // a spiked star with a zigzag tail
      const s = new Px(28, 26), a0 = f * 0.2, pts = [];
      for (let i = 0; i < 14; i++) { const a = a0 + i * Math.PI / 7, r = i % 2 ? 6 : 11.5; pts.push([16 + Math.cos(a) * r, 13 + Math.sin(a) * r]); }
      s.poly([[9, 12], [5, 10 + f % 2], [6, 14], [0, 13], [3, 18], [9, 16]], 'or', 0.1);
      s.poly(pts, 'or', 0.05); s.ell(16, 13, 6.6, 6.2, 'viol', 0.12);
      return s.eyes(15, 11, 4);
    },
    titan(f) { // a thundercloud in armour: horns like bolts, huge forearms
      const s = new Px(50, 50), k = s4(f);
      s.cyl(15, 38 - (k > 0), 8, 10, 'viol').cyl(27, 38 - (k < 0), 8, 10, 'viol');
      s.ell(6, 31 + k, 6, 8, 'viol', 0.02); s.ell(25, 28, 15, 13, 'nuage', -0.05);
      s.ell(11, 18, 8.5, 7, 'nuage', 0.12).ell(39, 18, 8.5, 7, 'nuage', 0.08).ell(25, 17, 9, 6, 'nuage', 0.1);
      s.poly([[17, 24], [33, 24], [30, 36], [25, 39], [20, 36]], 'viol', 0.12); s.ell(44, 31 - k, 6, 8, 'viol', 0.08);
      s.poly([[17, 10], [11, 8], [13, 5], [8, 0], [18, 3], [16, 6], [22, 8]], 'or', 0.15).poly([[35, 10], [40, 8], [38, 5], [44, 0], [33, 3], [35, 6], [30, 8]], 'or', 0.15);
      s.ell(26, 12, 7.5, 6.5, 'viol', 0.12);
      s.dots([[26, 26, 3, 2], [24, 28, 4, 2], [26, 30, 3, 2], [24, 32, 3, 2], [23, 34, 2, 2]], '#ffe95c');
      return s.dots([[23, 11, 4, 2], [30, 11, 3, 2]], '#ffe95c').dots([[25, 16, 6, 1]], '#2c1a5c');
    },
  };
  const ray = (ramp, spot) => f => { // a flying manta, wings beating, a long tail behind
    const s = new Px(48, 32), u = [0, 5, 10, 5][f];
    s.line(1, 13 + u / 4, 14, 16, ramp, 2, 1).poly([[18, 15], [33, 13], [24, 1 + u], [16, 4 + u]], ramp, -0.15);
    s.ell(26, 17, 13, 5.6, ramp, 0.12).poly([[14, 17], [35, 18], [23, 30 - u], [13, 27 - u]], ramp, 0.2);
    s.dots([[19, 21 - u / 5, 2, 2], [24, 22 - u / 5, 2, 2], [21, 14, 2, 1], [26, 13, 2, 1]], spot);
    s.ell(37, 16, 5.5, 4.6, ramp, 0.15).poly([[38, 13], [46, 10], [43, 15]], ramp, 0.3).poly([[38, 18], [46, 21], [41, 21]], ramp, 0.1);
    return s.eyes(37, 13, 4);
  };
  Object.assign(E, { raiefeu: ray('feu', '#ffe070'), raieglace: ray('glace', '#ffffff'), raievent: ray('vent', '#ecfff4'), raiefoudre: ray('viol', '#ffe95c') });
  E.pagure = (f, st) => { // a hermit crab of embers; its house is a spiral of ice
    const s = new Px(44, 38), k = s4(f), y = 26;
    for (const [x, d] of [[12, k], [18, -k], [25, k], [31, -k]]) s.line(x, y + 5, x - 2 + d, y + 10, 'feu', 2, 2);
    if (st !== 'nu') s.poly([[2, 30], [3, 17], [10, 6], [19, 1], [27, 5], [31, 14], [30, 27], [16, 33]], 'glace', 0.12).ell(17, 17, 8.5, 8, 'neige', 0.05).ell(17, 17, 5, 4.6, 'glace', -0.05).ell(17.5, 17, 2.2, 2, 'neige', 0.2).poly([[8, 9], [6, 1], [13, 6]], 'glace', 0.25).poly([[22, 4], [27, 0], [27, 7]], 'glace', 0.25);
    else s.ell(16, 27, 10, 5.5, 'feu', -0.1).ell(8, 25, 5, 4, 'or', 0.05);
    s.ell(28, 26, 8, 6.4, 'feu', 0.1).ell(38, 30 + k, 4.6, 4, 'feu', 0.2).poly([[37, 28 + k], [43, 23 + k], [43, 30 + k]], 'or', 0.1).ell(29, 32 - k, 4, 3.2, 'feu', 0.1);
    s.line(29, 21, 28, 15, 'feu', 3, 2).line(34, 21, 35, 15, 'feu', 3, 2).ell(28.5, 14, 2.6, 2.6, 'neige', 0.2).ell(36, 14, 2.6, 2.6, 'neige', 0.2);
    return s.dots([[29, 13, 2, 2], [36, 13, 2, 2]], '#201828').dots([[30, 28, 4, 1]], '#6b1d12');
  };
  E.carabe = (f, st) => { // a beetle under violet armour marked with a bolt; bare, a green flyer
    const s = new Px(46, 36), k = s4(f), u = [0, 3, 6, 3][f];
    for (const [x, d] of [[12, k], [21, -k], [29, k]]) s.line(x, 27, x - 3 + d, 34, 'fer', 2, 2);
    if (st === 'nu') s.poly([[18, 17], [4, 2 + u], [1, 9 + u], [10, 20]], 'neige', 0.2).poly([[22, 16], [16, 0 + u], [27, 2 + u], [27, 16]], 'neige', 0.3);
    s.ell(19, 23, 14, 7.5, 'vent', 0);
    if (st !== 'nu') s.poly([[3, 25], [4, 14], [11, 6], [21, 3], [30, 7], [34, 16], [34, 24], [18, 28]], 'viol', 0.12).line(20, 4, 24, 26, 'viol', 1).dots([[13, 9, 4, 2], [11, 11, 4, 2], [9, 13, 7, 2], [12, 15, 3, 2], [10, 17, 3, 2], [9, 19, 2, 2]], '#ffe95c');
    s.ell(36, 21, 6.6, 6, 'vent', 0.15); s.poly([[38, 16], [42, 6], [45, 8], [43, 12], [42, 18]], 'or', 0.15).line(35, 16, 33, 9, 'fer', 2);
    return s.eyes(36, 18, 4);
  };
  // ---- Bosses
  E.manta = f => ({ canvas: w => { const s = E.raievent(f).canvas(w), c = document.createElement('canvas'); c.width = s.width * 2; c.height = s.height * 2; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, c.width, c.height); return c; } });
  E.phenix = f => { // a great bird of ash and fire, wings spread
    const s = new Px(74, 58), u = [0, 5, 10, 5][f];
    s.poly([[32, 40], [22, 57], [30, 52], [36, 58], [41, 51], [50, 56], [44, 40]], 'or', 0.05);
    s.poly([[32, 26], [18, 4 + u], [2, 2 + u * 1.5], [6, 10 + u * 1.3], [0, 15 + u * 1.3], [8, 20 + u], [5, 26 + u], [16, 28 + u * 0.6], [18, 34 + u * 0.4], [34, 38]], 'feu', 0.12);
    s.poly([[42, 26], [56, 4 + u], [72, 2 + u * 1.5], [68, 10 + u * 1.3], [74, 15 + u * 1.3], [66, 20 + u], [69, 26 + u], [58, 28 + u * 0.6], [56, 34 + u * 0.4], [40, 38]], 'feu', 0.05);
    s.ell(37, 32, 10, 13, 'feu', 0.05).ell(38, 36, 6, 8, 'or', 0.1); s.poly([[34, 12], [31, 2], [38, 7], [41, 0], [44, 12]], 'or', 0.2);
    s.ell(39, 16, 7.5, 7, 'feu', 0.2); s.poly([[45, 14], [54, 18], [45, 21]], 'or', 0.05);
    return s.eyes(40, 13, 4);
  };
  E.leviathan = f => { // a sea serpent: humps out of the snow, finned head
    const s = new Px(80, 52), k = s4(f);
    s.poly([[6, 40], [0, 24], [8, 30], [12, 20], [15, 40]], 'glace', 0.1);
    s.ell(16, 42, 10, 9 + k, 'bleu', 0.02).ell(33, 38, 13, 13 - k, 'bleu', 0.05);
    s.poly([[27, 28], [30, 15], [36, 27]], 'glace', 0.2).poly([[13, 35], [15, 26], [20, 35]], 'glace', 0.2);
    s.poly([[44, 50], [44, 28], [50, 14], [62, 16], [60, 30], [62, 50]], 'bleu', 0.08); s.poly([[54, 26], [61, 24], [60, 32], [61, 50], [54, 50]], 'neige', 0.05);
    s.poly([[48, 14], [38, 2], [52, 8]], 'glace', 0.2).poly([[46, 22], [36, 16], [47, 15]], 'glace', 0.1);
    s.ell(58, 15, 12, 9, 'bleu', 0.12); s.ell(66, 19, 9, 5.5, 'neige', 0.1); s.dots([[66, 23, 2, 3], [71, 22, 2, 3]], '#ffffff').dots([[73, 16, 1, 1]], '#142c70');
    s.dots([[4, 49, 60, 2]], '#e4fbff');
    return s.eyes(59, 11, 6, 4);
  };
  E.avatar = (f, el = 'feu') => { // a hooded storm king; mantle, crown and orbs take its element
    const r = { feu: 'feu', glace: 'glace', vent: 'vent', foudre: 'viol' }[el], s = new Px(76, 68), k = s4(f);
    for (let i = 0; i < 6; i++) s.ell(38 + ((f + i) % 2 ? 2 : -2), 64 - i * 4, 7 + i * 3.4, 4, i % 2 ? 'nuage' : r, 0);
    s.poly([[18, 26], [58, 26], [64, 48], [54, 44], [48, 52], [38, 45], [28, 52], [22, 44], [12, 48]], r, 0.05);
    s.ell(17, 28, 9, 8, 'nuage', 0.1).ell(59, 28, 9, 8, 'nuage', 0.05); s.poly([[30, 26], [46, 26], [42, 42], [38, 46], [34, 42]], 'nuage', 0.1);
    s.ell(38, 18, 11, 11, r, 0.1).ell(39, 20, 7.5, 7.5, 'fer', -0.3); s.poly([[27, 12], [24, 1], [32, 7], [38, 0], [44, 7], [52, 1], [49, 12]], 'or', 0.15);
    for (let i = 0; i < 4; i++) { const a = f * 0.4 + i * 1.571; s.ell(38 + Math.cos(a) * 32, 34 + Math.sin(a) * 14, 4, 4, ['feu', 'glace', 'vent', 'viol'][i], 0.25); }
    s.ell(8, 42 + k, 6, 6, r, 0.15).ell(68, 42 - k, 6, 6, r, 0.15);
    return s.dots([[35, 18, 3, 3], [42, 18, 3, 3]], '#fff8c0').dots([[38, 34, 1, 8], [36, 37, 5, 2]], '#ffe95c');
  };
  TD.ENEMY_ART = E;

  // ---- Towers: on a round stone plinth with a gem of the countered element. f: 1 while firing
  const GEM = { feu: 'feu', glace: 'glace', vent: 'vent', foudre: 'viol' };
  function plinth(s, el, lvl) {
    s.ell(20, 41, 15, 6, 'pierre', -0.25).ell(20, 38, 14.5, 5.6, 'pierre', 0.05);
    s.ell(20, 43.5, 2.8, 2.6, GEM[el], 0.25);
    if (lvl > 1) s.dots([[9, 42, 3, 2], [28, 42, 3, 2]], '#f8d868'); if (lvl > 2) s.dots([[5, 39, 2, 2], [33, 39, 2, 2]], '#fff4b8');
  }
  const T = {
    lance(s, f, l) { // a water tank with a long brass nozzle
      s.cyl(11, 20, 15, 16, 'bleu').ell(18.5, 20, 7.5, 3.6, 'bleu', 0.35); s.cyl(10, 28, 17, 2, 'laiton');
      s.poly([[20, 21], [35 - f * 3, 17], [35 - f * 3, 22], [22, 27]], 'laiton', 0.1).cyl(35 - f * 3, 15, 3, 9, 'laiton');
      if (l > 1) s.cyl(14, 11, 6, 8, 'bleu').ell(17, 11, 3, 1.6, 'glace', 0.4);
      if (l > 2) s.poly([[20, 28], [33 - f * 3, 27], [33 - f * 3, 31], [21, 33]], 'laiton', 0.1);
    },
    geyser(s, f, l) { // a squat copper cauldron, a water plume on top
      s.ell(20, 29, 13, 9, 'laiton', -0.02).ell(20, 22, 11, 4, 'laiton', 0.2).ell(20, 22, 8.5, 2.6, 'bleu', 0.3);
      const h = f ? 9 : 4; s.poly([[14, 22], [16, 20 - h], [18, 17 - h], [20, 12 - h * 0.6], [23, 17 - h], [25, 20 - h], [26, 22]], 'glace', 0.2);
      if (l > 1) s.cyl(4, 22, 5, 13, 'laiton').ell(6.5, 22, 2.5, 1.5, 'bleu', 0.3);
      if (l > 2) s.cyl(31, 22, 5, 13, 'laiton').ell(33.5, 22, 2.5, 1.5, 'bleu', 0.3);
    },
    cracheur(s, f, l) { // a red dragon-head statue, jaws open to the right
      s.poly([[11, 37], [11, 22], [17, 15], [25, 20], [26, 37]], 'rouge', -0.05);
      s.poly([[13, 15], [4, 8], [15, 9]], 'or', 0.1).poly([[17, 11], [12, 1], [21, 8]], 'or', 0.2);
      s.poly([[17, 22], [34, 24], [32, 28 + f], [20, 28]], 'rouge', -0.15);
      s.ell(19, 15, 8.5, 7.5, 'rouge', 0.08).poly([[20, 9], [30, 12], [37, 16], [36, 20], [20, 22]], 'rouge', 0.15);
      s.dots([[23, 12, 3, 3]], '#fff080').dots([[25, 13, 1, 2]], '#201828').dots([[27, 20, 1, 2], [31, 20, 1, 2], [34, 19, 1, 2]], '#ffffff').dots([[28, 23, 5, 2]], '#ffa03c');
      if (l > 1) s.poly([[12, 24], [5, 20], [11, 30]], 'or'); if (l > 2) s.cyl(11, 31, 15, 3, 'laiton');
    },
    mortier(s, f, l) { // a stubby iron mortar tilted up, lava in the muzzle
      s.poly([[8, 38], [12, 26], [28, 26], [32, 38]], 'bois', 0);
      s.poly([[9, 27], [19, 9 + f * 3], [34, 16 + f * 3], [27, 34], [14, 35]], 'fer', 0.05);
      s.ell(27, 12.5 + f * 3, 8.5, 4.6, 'fer', 0.3).ell(27, 12.5 + f * 3, 6, 2.8, f ? 'or' : 'feu', 0.3);
      if (l > 1) s.line(12, 28, 26, 34, 'laiton', 3, 2); if (l > 2) s.line(15, 20, 30, 27, 'laiton', 3, 2);
    },
    fronde(s, f, l) { // a tall forked branch, a rubber band and a stone
      s.cyl(17, 23, 6, 15, 'bois'); s.poly([[17, 26], [7, 12], [8, 6], [13, 7], [13, 12], [22, 22]], 'bois', 0.1).poly([[22, 26], [32, 12], [31, 6], [26, 7], [26, 12], [18, 22]], 'bois', 0);
      const y = f ? 9 : 17; s.line(10, 9, 19, y, 'rouge', 3, 2).line(29, 9, 21, y, 'rouge', 3, 2); if (!f) s.ell(20, 17, 4, 3.8, 'pierre', 0.1);
      if (l > 1) s.cyl(16, 29, 8, 3, 'laiton'); if (l > 2) s.ell(10, 6, 3.4, 3, 'laiton', 0.1).ell(29, 6, 3.4, 3, 'laiton', 0.1);
    },
    catapulte(s, f, l) { // a wheeled frame, a long arm and its basket
      s.poly([[4, 34], [34, 30], [36, 34], [6, 38]], 'bois', 0.1); s.poly([[14, 33], [20, 17], [24, 17], [28, 32], [24, 32], [22, 23], [18, 33]], 'bois', 0);
      f ? s.line(20, 24, 31, 7, 'bois', 3, 3).ell(32, 7, 5, 3.4, 'fer', 0.1) : s.line(24, 26, 7, 15, 'bois', 3, 3).ell(7, 15, 5.5, 3.4, 'fer', 0.1).ell(7, 11, 5, 4.6, 'pierre', 0.1);
      s.ell(9, 37, 5, 5, 'bois', -0.05).ell(31, 36, 5, 5, 'bois', -0.05).dots([[8, 36, 2, 2], [30, 35, 2, 2]], '#f8d868');
      if (l > 1) s.cyl(19, 16, 6, 3, 'laiton'); if (l > 2) s.poly([[21, 16], [21, 4], [30, 7], [23, 10]], 'rouge', 0.1);
    },
    arbalete(s, f, l) { // a crossbow in profile: green rubber limbs
      s.poly([[17, 38], [18, 26], [22, 26], [24, 38]], 'bois'); s.poly([[4, 22], [33, 19], [34, 23], [5, 28]], 'bois', 0.1);
      s.poly([[28, 20], [27, 9], [22, 3], [30, 5], [33, 12], [33, 21]], 'vert', 0.1).poly([[29, 22], [30, 32], [25, 38], [33, 35], [36, 29], [34, 21]], 'vert', -0.05);
      const x = f ? 27 : 12; s.line(24, 5, x, 21, 'neige', 3).line(26, 36, x, 23, 'neige', 3); if (!f) s.line(12, 20, 36, 18, 'rose', 3, 2).poly([[35, 15], [40, 18], [35, 22]], 'rose', 0.2);
      if (l > 1) s.cyl(8, 22, 4, 6, 'laiton'); if (l > 2) s.ell(30, 21, 3.5, 3.5, 'laiton', 0.15);
    },
    bobine(s, f, l) { // a slim coil tower with copper rings and a ball
      s.poly([[12, 38], [17, 13], [23, 13], [28, 38]], 'fer', 0);
      for (let i = 0; i < 2 + l; i++) s.ell(20, 34 - i * 5, 8.5 - i * 1.1, 2.4, 'laiton', 0.15);
      s.ell(20, 9, 6.5, 6, f ? 'or' : 'viol', 0.2);
      if (f) s.line(26, 5, 31, 2, 'or', 4).line(31, 2, 29, 7, 'or', 4).line(13, 6, 8, 3, 'or', 4).line(8, 3, 10, 9, 'or', 4);
      if (l > 1) s.line(20, 2, 20, 0, 'or', 4, 2);
    },
  };
  TD.TOWER_ART = T;

  // The four with a trick borrow a figure of their element in this fallback view.
  Object.assign(E, { taupe: f => E.braisillon(f), tortue: f => E.givrelin(f), voleur: f => E.sylphe(f), jumeau: f => E.etincelle(f) });

  // What each specialisation adds: [first form, second form]
  const SP = {
    lance: [s => s.poly([[19, 13], [34, 9], [34, 14], [21, 18]], 'laiton', 0.2).cyl(34, 7, 3, 9, 'laiton'), s => s.poly([[10, 14], [12, 2], [16, 12]], 'glace', 0.2).poly([[16, 11], [20, 0], [23, 12]], 'glace', 0.3).cyl(10, 28, 17, 2, 'glace')],
    geyser: [s => s.poly([[4, 21], [6, 10], [9, 21]], 'glace', 0.3).poly([[31, 21], [34, 10], [36, 21]], 'glace', 0.3), s => s.poly([[10, 21], [7, 9], [15, 2], [27, 4], [31, 11], [24, 9], [23, 14], [30, 21]], 'bleu', 0.25).dots([[14, 5, 5, 2], [21, 5, 4, 1]], '#ffffff')],
    cracheur: [s => s.poly([[33, 21], [36, 15], [38, 18], [41, 14], [41, 23], [37, 26]], 'bleu', 0.3).dots([[23, 12, 3, 3]], '#88bcff'), s => s.poly([[12, 20], [0, 12], [2, 22], [0, 28], [11, 30]], 'or', 0.1).ell(19, 34, 8, 3, 'or', 0.1)],
    mortier: [s => s.poly([[4, 38], [10, 27], [15, 30], [18, 38]], 'lave', 0.1).poly([[24, 38], [28, 30], [33, 27], [37, 38]], 'lave', 0).dots([[9, 31, 2, 5], [31, 31, 2, 5]], '#ffa03c'), s => s.ell(27, 5, 7, 5.5, 'lave', 0.1).dots([[24, 3, 3, 2], [28, 6, 3, 1]], '#ffa03c').poly([[20, 4], [13, 0], [21, 1]], 'feu', 0.2)],
    fronde: [s => s.ell(13, 18, 3, 3, 'pierre', 0.2).ell(20, 14, 3, 3, 'pierre', 0.2).ell(27, 18, 3, 3, 'pierre', 0.2), s => s.ell(20, 16, 6, 5.6, 'fer', 0.15).cyl(15, 32, 10, 3, 'fer')],
    catapulte: [s => s.poly([[33, 8], [40, 3], [38, 13], [41, 20], [34, 16]], 'or', 0.1).cyl(33, 14, 2, 18, 'bois'), s => s.ell(5, 7, 4.5, 4, 'pierre', 0.1).ell(11, 5, 4.5, 4.2, 'pierre', 0.15).ell(7, 2.5, 3.5, 3, 'pierre', 0.2)],
    arbalete: [s => s.ell(37, 18, 4, 4, 'rose', 0.2).ell(10, 14, 3, 3, 'rose', 0.2).ell(5, 18, 2.5, 2.5, 'rose', 0.2), s => s.poly([[34, 12], [41, 18], [34, 25], [36, 18]], 'fer', 0.3).cyl(9, 12, 13, 5, 'fer').ell(22, 14.5, 3, 3, 'bleu', 0.3)],
    bobine: [s => s.cyl(5, 14, 2, 24, 'laiton').cyl(33, 14, 2, 24, 'laiton').poly([[4, 15], [12, 4], [28, 4], [36, 15], [32, 15], [26, 7], [14, 7], [8, 15]], 'laiton', 0.1), s => s.ell(8, 15, 4, 4, 'viol', 0.25).ell(32, 15, 4, 4, 'viol', 0.25).line(11, 16, 15, 12, 'or', 4).line(29, 16, 25, 12, 'or', 4)],
  };
  TD.specArt = (s, k, i) => SP[k][i](s);
  const cache = new Map();
  const memo = (k, make) => { let v = cache.get(k); if (!v) cache.set(k, v = make()); return v; };
  TD.enemySprite = (k, f, white, el) => memo(`e${k}${f}${white ? 'w' : ''}${el || ''}`, () => E[k](f, el).canvas(white));
  TD.towerSprite = (k, f, lvl = 1, spec = null) => memo(`t${k}${f}${lvl}${spec}`, () => { const s = new Px(42, 48); plinth(s, TD.TOWERS[k].contre, lvl); T[k](s, f, Math.min(lvl, 3), spec); if (TD.specArt && spec != null) TD.specArt(s, k, spec); return s.canvas(); });
  /** Element emblems: a flame, a flake, a swirl, a bolt. */
  TD.elementSprite = el => memo('el' + el, () => {
    const s = new Px(16, 16);
    if (el === 'feu') s.poly([[3, 9], [5, 5], [7, 7], [8, 1], [13, 7], [13, 11], [10, 15], [6, 15], [3, 12]], 'feu', 0.15).ell(8.5, 11.5, 2.4, 2.8, 'or', 0.2);
    if (el === 'glace') s.poly([[8, 1], [13, 5], [13, 11], [8, 15], [3, 11], [3, 5]], 'glace', 0.1).dots([[8, 3, 1, 10], [5, 7, 7, 1], [6, 5], [10, 5], [6, 9], [10, 9]], '#ffffff');
    if (el === 'vent') s.poly([[1, 5], [9, 5], [9, 3], [7, 2], [11, 1], [12, 5], [10, 7], [1, 7]], 'vent', 0.2).poly([[3, 9], [13, 9], [15, 12], [12, 15], [9, 14], [12, 12], [11, 11], [3, 11]], 'vent', 0.05);
    if (el === 'foudre') s.poly([[9, 1], [3, 9], [7, 9], [5, 15], [13, 6], [9, 6], [12, 1]], 'or', 0.1);
    return s.canvas();
  });
  TD.treeSprite = (v, kind = 0) => memo('tree' + v + kind, () => {
    const s = new Px(34, 42);
    if (kind === 1) { // cactus
      s.cyl(13, 10, 8, 30, 'arbre').ell(17, 10, 4.2, 4, 'arbre', 0.2).poly([[4, 16], [9, 16], [9, 24], [14, 24], [14, 29], [6, 29], [4, 26]], 'arbre', 0.1).poly([[20, 20], [25, 20], [25, 12], [30, 12], [30, 23], [27, 26], [20, 26]], 'arbre', 0);
      if (v) s.ell(17, 6, 3.4, 2.6, 'rose', 0.2); return s.canvas();
    }
    if (kind === 3) { // bare violet tree
      s.poly([[14, 40], [15, 26], [6, 17], [8, 15], [15, 20], [13, 6], [16, 5], [18, 18], [26, 10], [28, 12], [20, 24], [21, 40]], 'viol', -0.1);
      if (v) s.dots([[6, 14, 2, 2], [27, 9, 2, 2], [14, 4, 2, 2]], '#ffe95c'); return s.canvas();
    }
    if (kind === 5) { // charred tree
      s.poly([[13, 40], [15, 27], [5, 20], [7, 17], [15, 21], [12, 8], [15, 6], [18, 19], [27, 13], [29, 15], [20, 25], [21, 40]], 'fer', -0.05); s.dots([[16, 30, 1, 4], [17, 25, 1, 3], [18, 33, 1, 3]], '#ff8a2c');
      if (v) s.dots([[5, 16, 2, 2], [28, 12, 2, 2], [13, 5, 2, 2]], '#ffa03c'); return s.canvas();
    }
    const L = kind === 4 ? 'automne' : 'arbre'; s.cyl(14, 31, 6, 9, 'bois').ell(17, 27, 14, 8, L, -0.15).ell(17, 20, 12.5, 8, L, -0.02).ell(17, 12, 9.5, 8.5, L, 0.08);
    if (kind === 2) s.ell(17, 7, 7.5, 4.5, 'neige', 0.2).ell(10, 16, 5, 2.4, 'neige', 0.2).ell(24, 19, 4.5, 2.2, 'neige', 0.1).ell(12, 25, 5, 2.2, 'neige', 0.1);
    else if (v) s.dots([[9, 24, 2, 2], [21, 18, 2, 2], [15, 11, 2, 2]], '#f88070');
    return s.canvas();
  });
  TD.rockSprite = () => memo('rock', () => new Px(34, 28).ell(10, 19, 9, 7, 'pierre', -0.1).ell(21, 15, 12, 12, 'pierre', 0).dots([[18, 10, 1, 4], [19, 13, 3, 1], [25, 18, 1, 3]], '#70788c').canvas());
  TD.crystalSprite = (f, hurt = 0) => memo('cry' + f + hurt, () => { const s = new Px(40, 52); s.ell(20, 46, 16, 5.5, 'pierre', 0); s.poly([[8, 40], [5, 26], [11, 21], [15, 42]], 'viol', 0.15).poly([[32, 40], [36, 28], [30, 23], [25, 42]], 'viol', 0.05); s.poly([[12, 40], [11, 14], [20, 2], [29, 14], [28, 40], [20, 46]], 'rose', 0.15); s.dots([[16, 12 + f * 6, 1, 6], [15, 14 + f * 6, 3, 2]], '#ffffff');
    if (hurt > 0) s.dots([[22, 12, 1, 4], [23, 15, 1, 3], [21, 18, 2, 1], [20, 19, 1, 4]], '#6c1c50');
    if (hurt > 1) s.dots([[14, 24, 3, 1], [16, 25, 1, 4], [17, 28, 3, 1], [24, 26, 1, 5], [25, 30, 2, 1], [23, 24, 2, 1], [19, 33, 1, 5], [33, 27, 1, 4]], '#6c1c50').dots([[29, 14, 1, 3], [28, 13, 1, 2], [11, 20, 1, 3]], '#3c1030');
    return s.canvas(); });
  /** Small ground decoration, three per theme; purely for the eye, towers go over it. */
  TD.decorSprite = (theme, n) => memo('dec' + theme + n, () => {
    const s = new Px(18, 16);
    if (theme === 'pre') {
      if (n === 0) for (const [x, h] of [[2, 6], [5, 9], [8, 7], [11, 10], [14, 6]]) s.poly([[x - 1, 14], [x - 2, 14 - h], [x + 1, 11 - h * 0.4], [x + 3, 13 - h], [x + 2, 14]], 'arbre', 0.25);
      if (n === 1) s.cyl(7, 9, 4, 5, 'peau').ell(9, 7, 6.5, 4, 'bois', 0.1).dots([[6, 5, 2, 1], [11, 7, 2, 1]], '#f8dca8');
      if (n === 2) s.dots([[4, 9, 1, 4], [9, 7, 1, 6], [13, 10, 1, 3]], '#3c8c34').ell(4.5, 8, 2.4, 2.4, 'or', 0.2).ell(9.5, 5.5, 2.6, 2.6, 'rose', 0.2).ell(13.5, 9, 2.4, 2.4, 'bleu', 0.3);
    } else if (theme === 'canyon') {
      if (n === 0) s.line(3, 12, 7, 5, 'bois', 2).line(7, 12, 9, 3, 'bois', 3).line(11, 12, 14, 5, 'bois', 2).line(9, 8, 12, 4, 'bois', 2);
      if (n === 1) s.ell(9, 8, 5, 4.4, 'pierre', 0.35).poly([[6, 10], [12, 10], [11, 14], [7, 14]], 'pierre', 0.3).dots([[6, 7, 2, 2], [10, 7, 2, 2]], '#4a2814');
      if (n === 2) s.ell(6, 11, 4, 3, 'lave', 0.1).ell(12, 10, 4.5, 3.6, 'lave', 0.2);
    } else if (theme === 'automne') {
      if (n === 0) s.ell(5, 12, 3, 1.8, 'automne', 0.2).ell(11, 10, 3, 1.8, 'or', 0).ell(9, 13, 3.4, 1.8, 'rouge', 0.1);
      if (n === 1) s.cyl(4, 8, 10, 6, 'bois').ell(9, 8, 5, 2.4, 'bois', 0.5);
      if (n === 2) s.cyl(7, 9, 4, 5, 'peau').ell(9, 7, 6, 4, 'automne', 0.1);
    } else if (theme === 'volcan') {
      if (n === 0) s.poly([[1, 14], [4, 5], [8, 8], [11, 2], [16, 14]], 'fer', 0);
      if (n === 1) s.ell(9, 11, 6, 3, 'fer', -0.2).ell(9, 10.5, 4, 1.8, 'feu', 0.2);
      if (n === 2) s.dots([[2, 9, 4, 1], [6, 10, 3, 1], [9, 9, 1, 3], [10, 12, 5, 1], [6, 11, 1, 3]], '#e86024');
    } else if (theme === 'neige') {
      if (n === 0) s.poly([[2, 14], [4, 4], [7, 14]], 'glace', 0.2).poly([[6, 14], [10, 1], [13, 14]], 'glace', 0.1).poly([[12, 14], [15, 7], [17, 14]], 'glace', 0);
      if (n === 1) s.ell(9, 12, 7, 3.4, 'neige', 0.1).ell(11, 9, 4, 3, 'neige', 0.25);
      if (n === 2) s.dots([[4, 10, 1, 4], [9, 8, 1, 6], [13, 10, 1, 4], [7, 11, 5, 1]], '#6c5868').ell(4.5, 9, 1.8, 1.8, 'rouge', 0.2).ell(9.5, 7, 1.8, 1.8, 'rouge', 0.2).ell(13.5, 9, 1.8, 1.8, 'rouge', 0.2);
    } else {
      if (n === 0) s.poly([[3, 14], [2, 7], [5, 3], [8, 14]], 'viol', 0.3).poly([[8, 14], [10, 5], [13, 2], [14, 14]], 'viol', 0.15);
      if (n === 1) s.ell(9, 11, 6, 4, 'nuage', 0.1).dots([[6, 9, 2, 1], [10, 11, 3, 1]], '#30305c');
      if (n === 2) s.line(2, 13, 8, 9, 'viol', 1).line(8, 9, 15, 12, 'viol', 1).line(8, 9, 10, 4, 'viol', 2).dots([[10, 3, 2, 2], [15, 11, 2, 2]], '#ffe95c');
    }
    return s.canvas();
  });
})(globalThis);
