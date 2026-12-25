// PROTOTYPE - NOT FOR PRODUCTION
// An original 5x7 pixel font. Each character is a row, 5 bits, base 32. tools/make-font.js turns it
// into assets/pixel.ttf for the interface; TD.text draws it on the canvas.
(function (root) {
  const TD = root.TD = root.TD || {};
  const RAW = 'A ehhvhhh|B uhhuhhu|C ehggghe|D uhhhhhu|E vgguggv|F vgguggg|G ehgnhhf|H hhhvhhh|I e44444e|J 72222ic|K hikokih|L ggggggv|M hrllhhh|N hppljjh|O ehhhhhe|P uhhuggg|Q ehhhlid|R uhhukih|S fgge11u|T v444444|U hhhhhhe|V hhhhha4|W hhhllla|X hha4ahh|Y hha4444|Z v1248gv|' +
    'a 00e1fhf|b gguhhhu|c 00fgggf|d 11fhhhf|e 00ehvge|f 698s888|g 00fhhhf1e|h gguhhhh|i 40c444e|j 2062222ic|k ggikoki|l c44444e|m 00qllll|n 00uhhhh|o 00ehhhe|p 00uhhhugg|q 00fhhhf11|r 00mpggg|s 00fge1u|t 88s8896|u 00hhhhf|v 00hhha4|w 00hhlla|x 00ha4ah|y 00hhhhf1e|z 00v248v|' +
    '0 ehjlphe|1 4c4444e|2 eh1248v|3 eh161he|4 26aiv22|5 vgu11he|6 68guhhe|7 v124888|8 ehhehhe|9 ehhf12c|. 00000cc|, 00000cc48|! 4444404|? eh12404|: 0cc0cc0|; 0cc0cc48|\' 4480000|\u2019 4480000|- 000e000|+ 044v440|\u00d7 0ha4ah0|/ 112488g|% pp248jj|( 2488842|) 8422248|\u2192 042v240|\u2026 000000l|\u00b7 0004000|\u00ab 005aka5|\u00bb 00ka5ak|" aa00000|= 00v0v00|\u00b0 6996000|& cik8lid|\u2013 000v000|\u20ac 7gsgsg7';
  const G = TD.GLYPHS = {}; // char -> 11 rows: 2 above the capitals, 7, 2 below
  for (const e of RAW.split('|')) { const r = [...e.slice(2)].map(c => parseInt(c, 32)); G[e[0]] = [0, 0, ...r, 0, 0, 0].slice(0, 11); }
  G[' '] = new Array(11).fill(0);
  const MARK = { '\u0301': [2, 4], '\u0300': [8, 4], '\u0302': [4, 10], '\u0308': [0, 10] };
  for (const c of 'ÀÂÇÉÈÊËÎÏÔÙÛàâçéèêëîïôùûü') {
    const [b, m] = [...c.normalize('NFD')], g = G[b].slice();
    if (m === '\u0327') { g[9] = 4; g[10] = 8; } else {
      const low = b === b.toLowerCase(), at = low ? 1 : 0;
      if (b === 'i') g[2] = 0;
      g[at] |= MARK[m][0]; g[at + 1] |= MARK[m][1];
    }
    G[c] = g;
  }
  /** Left edge and width of a glyph once trimmed. */
  TD.glyphBox = c => {
    const g = G[c] || G['?'], or = g.reduce((a, b) => a | b, 0);
    if (!or) return { l: 0, w: 3 };
    let l = 0, r = 4; while (!(or & (16 >> l))) l++; while (!(or & (16 >> r))) r--;
    if (c >= '0' && c <= '9') { l = 0; r = 4; }
    return { l, w: r - l + 1 };
  };
  TD.textW = s => [...s].reduce((a, c) => a + TD.glyphBox(c).w + 1, -1);
  /** Draws text with its top-left capital corner at x, y (align 0 left, 0.5 centre, 1 right). */
  TD.text = (ctx, s, x, y, c, align = 0, shade = null) => {
    s = String(s); x = Math.round(x - TD.textW(s) * align); y = Math.round(y) - 2;
    for (const [dx, col] of shade ? [[1, shade], [0, c]] : [[0, c]]) {
      ctx.fillStyle = col; let px = x;
      for (const ch of s) {
        const g = G[ch] || G['?'], b = TD.glyphBox(ch);
        for (let r = 0; r < 11; r++) for (let i = 0; i < b.w; i++) if (g[r] & (16 >> (i + b.l))) {
          if (dx) { ctx.fillRect(px + i - 1, y + r - 1, 3, 3); } else ctx.fillRect(px + i, y + r, 1, 1);
        }
        px += b.w + 1;
      }
    }
  };
})(globalThis);
