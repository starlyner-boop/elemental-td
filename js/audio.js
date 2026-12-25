// PROTOTYPE - NOT FOR PRODUCTION
// Sound, all synthesised: chip music (original tunes, one pair per map) and effects. Starts on the first touch.
(function (root) {
  const TD = root.TD; let ac = null, master, mus, fxg, echo, noiseBuf, waves, mode = null, bar = 0, nextT = 0, last = {};
  const A = TD.audio = { music: true, sfx: true, muted: false, danger: false };
  const vol = () => root.CONFIG.volume.value;
  function build() {
    master = ac.createGain(); mus = ac.createGain(); fxg = ac.createGain();
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.16;
    mus.connect(master); fxg.connect(master); const up = ac.createGain(); up.gain.value = 2.1 / 4; // then a soft ceiling: never past full scale
    const soft = ac.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) cv[i] = Math.tanh((i / 512 - 1) * 4) * 0.93; soft.curve = cv;
    master.connect(lim).connect(up).connect(soft).connect(ac.destination);
    // a short echo behind the melody
    echo = ac.createDelay(1); echo.delayTime.value = 0.21; const fb = ac.createGain(), wet = ac.createGain(); fb.gain.value = 0.28; wet.gain.value = 0.3; echo.connect(fb).connect(echo); echo.connect(wet).connect(mus);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = noiseBuf.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; }
    // pulse waves of three widths, the handheld console's voices
    waves = {}; for (const w of [0.125, 0.25, 0.5]) { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * w); waves[w] = ac.createPeriodicWave(re, im); }
    A.apply();
  }
  A.start = () => {
    try {
      if (!ac) { ac = root.GAME_AUDIO || new (root.AudioContext || root.webkitAudioContext)(); build(); }
      if (ac.state === 'suspended') ac.resume();
    } catch { ac = null; }
  };
  A.apply = () => { if (!ac) return; master.gain.value = A.muted ? 0 : vol(); mus.gain.value = A.music ? 0.72 : 0; fxg.gain.value = A.sfx ? 1.7 : 0; };
  A.sleep = on => { if (ac && ac.suspend) on ? ac.suspend() : ac.resume(); };
  function voice(out, f, t, dur, type, v, slide = 0, vib = 0) {
    const o = ac.createOscillator(), g = ac.createGain(); if (typeof type === 'number') o.setPeriodicWave(waves[type]); else o.type = type;
    o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
    if (vib) for (let q = t + 0.18; q < t + dur; q += 0.045) o.frequency.linearRampToValueAtTime(f * (Math.round((q - t) / 0.045) % 2 ? 1 + vib : 1 - vib), q);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.linearRampToValueAtTime(v * 0.7, t + Math.min(0.09, dur * 0.4)); g.gain.setValueAtTime(v * 0.7, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02); return g;
  }
  function noise(out, t, dur, v, hp) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; f.type = hp > 2000 ? 'highpass' : 'lowpass'; f.frequency.value = hp; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur); }

  // Tunes. scale: semitones. a, b: two eight-bar parts, played A A B A; each bar is a chord degree and a melody in
  // eighths (scale degrees 0-9 then a, b, c; . rests, - holds). Chords are stacked thirds of the scale. arp: chord pattern.
  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], LYD = [0, 2, 4, 6, 7, 9, 11], DOR = [0, 2, 3, 5, 7, 9, 10], PHD = [0, 1, 4, 5, 7, 8, 10], HAR = [0, 2, 3, 5, 7, 8, 11], MIX = [0, 2, 4, 5, 7, 9, 10], PHR = [0, 1, 3, 5, 7, 8, 10];
  const P = s => s.split('|').map(x => { const [c, m] = x.trim().split(' '); return [+c, m]; });
  const TUNES = A.TUNES = {
    menu: { bpm: 96, root: 60, scale: MAJ, lead: 0.25, arp: '0123', drum: 0, a: P('0 4-2-0-2-|5 4-5-4-..|3 7-5-4-2-|4 4---....|0 4-2-0-2-|2 4-7-8-7-|3 5-4-2-1-|0 0---....'), b: P('3 5-7-9-7-|4 8-7-4---|2 6-4-2-4-|5 5---4-5-|3 7-5-3-5-|0 4-7-4-2-|1 3-1-3-5-|4 4---....') },
    prairie: { bpm: 112, root: 62, scale: MAJ, lead: 0.25, arp: '0213', drum: 1, a: P('0 0.2.4.2.|3 5.4.2...|0 4.2.0.2.|4 1.....1.|5 2.4.7.4.|3 5.7.5.4.|1 3.4.3.1.|4 1...4...'), b: P('5 9-7.5.7.|2 6-4.2...|3 5.7.9.7.|0 4---2...|5 7.9.b-9.|2 8.6.4.6.|3 7.5.3.5.|4 8---4...') },
    prairieX: { bpm: 138, root: 57, scale: MIN, lead: 0.25, arp: '0231', drum: 2, a: P('0 0.0.2.4.|0 4-2.4...|5 5.5.4.2.|6 1.2.4...|0 7.7.6.4.|3 3.4.5.3.|5 5.4.2.4.|4 1---4...'), b: P('5 7-9.7.5.|6 8-6.8...|0 7.4.7.9.|0 b---9.7.|3 a.9.7.5.|0 9.7.4.2.|5 5.7.9.7.|4 8---6---') },
    canyon: { bpm: 104, root: 52, scale: PHD, lead: 0.125, arp: '0121', drum: 4, a: P('0 7-8-7.4.|0 5-4-2...|1 8-7-5.4.|0 4---....|3 5.7.8.7.|0 9-8-7...|1 5.4.3.1.|0 0---....'), b: P('5 9.a.9.7.|6 8.9.8.6.|5 7-5-7...|0 b---9.7.|3 a-9-7.5.|1 8-7-5.3.|6 6.5.4.1.|0 2---0...') },
    canyonX: { bpm: 132, root: 52, scale: PHD, lead: 0.125, arp: '0101', drum: 2, a: P('0 7.7.8.7.|0 9.8.7.4.|1 8.8.9.8.|0 7---4...|0 7.7.8.9.|1 a-9-8...|6 6.8.6.5.|0 4---7...'), b: P('3 a.a.9.7.|0 9-7.4...|1 5.8.a.8.|0 9---....|5 7.9.7.5.|1 8.5.3.5.|6 8.6.5.3.|0 4---....') },
    banquise: { bpm: 92, root: 65, scale: LYD, lead: 0.5, arp: '0312', drum: 0, bell: true, a: P('0 4---7---|1 8---5---|0 7-6-4---|4 8-----..|5 9---7---|1 5-6-8---|3 7---5---|0 4-----..'), b: P('5 9-b-9-7-|2 6---8---|1 8-a-8-5-|4 6-----..|0 7-9-b---|1 a---8---|4 8-6-4-6-|0 7-----..') },
    banquiseX: { bpm: 126, root: 60, scale: DOR, lead: 0.25, arp: '0213', drum: 2, bell: true, a: P('0 4.7.4.2.|3 5.7.9...|0 7-6.4.2.|6 3---1...|2 4.6.9.6.|3 7-5.7...|6 8.6.5.3.|0 4-------'), b: P('3 a-9.7.5.|0 7.9.b...|6 8.a.8.6.|2 6---4...|3 5.7.9.a.|0 b-9.7...|4 8.6.4.6.|0 7-------') },
    citadelle: { bpm: 100, root: 59, scale: HAR, lead: 0.125, arp: '0123', drum: 4, a: P('0 0-2-4---|5 5-4-2-..|3 3-5-7---|4 6-4-1-..|0 7-4-2-4-|5 5---7---|4 8-6-4-6-|0 7-----..'), b: P('3 a---9-7-|0 9---7-4-|5 7-9-7-5-|4 6-----..|3 5-7-a---|0 b-9-7---|4 8-6-8---|0 7-----..') },
    citadelleX: { bpm: 146, root: 59, scale: HAR, lead: 0.125, arp: '0132', drum: 2, a: P('0 7.4.7.9.|5 9-7.5...|3 7.5.7.a.|4 8---6...|0 9.7.4.7.|5 5.7.9.7.|4 8.6.4.6.|0 7---....'), b: P('5 9.9.7.5.|6 a.a.8.6.|0 b-9.7...|0 9---7.4.|3 a.7.5.7.|5 9.7.5.4.|4 6.8.a.8.|4 b---8---') },
    automne: { bpm: 108, root: 55, scale: MIX, lead: 0.25, arp: '0213', drum: 1, a: P('0 4.5.7-5.|6 6-4.2...|3 5.7.9-7.|0 4---....|0 7.9.b-9.|6 8-6.4...|3 5.4.2.1.|0 0---....'), b: P('5 7-9.b.9.|4 8-6.4...|3 7.9.a-9.|0 7---4...|1 5.6.8-6.|6 8.6.4.3.|3 5-3.1.3.|4 4---....') },
    automneX: { bpm: 134, root: 55, scale: MIX, lead: 0.25, arp: '0231', drum: 2, a: P('0 7.7.5.4.|6 6.8.6...|3 9.7.5.7.|0 4---2.4.|0 7.9.b.9.|6 a-8.6...|3 5.7.9.7.|0 7---....'), b: P('5 9.b.9.7.|1 8.a.8...|3 a.9.7.5.|4 8---6...|5 9-7.9.b.|6 a.8.6.8.|3 9.7.5.3.|4 4---8---') },
    volcan: { bpm: 96, root: 50, scale: PHR, lead: 0.125, arp: '0121', drum: 4, a: P('0 7---8-7-|0 4-----..|5 7-5-4---|1 5---3---|0 7---9-8-|5 7---5---|1 8-5-3-1-|0 0-----..'), b: P('3 a---9-7-|0 9---7---|5 7-9-b---|6 a---8---|3 7-a-9-7-|0 b---9---|1 8---5---|0 7-----..') },
    volcanX: { bpm: 150, root: 50, scale: PHR, lead: 0.125, arp: '0101', drum: 3, a: P('0 7.0.7.8.|0 9.7.4...|1 8.1.8.9.|0 7---4.2.|0 7.7.9.b.|5 9-7.5...|1 8.5.3.1.|0 0---7---'), b: P('5 9.7.9.b.|6 a-8.6...|0 b.9.7.9.|1 8---5...|3 a.a.9.7.|0 9.7.4.7.|1 5.8.a.8.|6 6---8---') },
    boss: { bpm: 158, root: 52, scale: MIN, lead: 0.125, arp: '0202', drum: 3, a: P('0 0.0.7.6.|1 5.5.4.2.|0 0.0.7.8.|6 9-8.6...|5 7.5.4.5.|4 6.4.1.4.|0 0.2.4.7.|4 6---4---'), b: P('0 9.9.b.9.|5 7.7.9.7.|6 8.8.a.8.|0 9---7...|3 a.7.5.7.|0 9.7.4.7.|1 8.5.3.5.|4 6---8---') },
  };
  const FORM = ['a', 'a', 'b', 'a'], note = c => c >= 'a' ? c.charCodeAt(0) - 87 : +c;
  const hz = m => 440 * 2 ** ((m - 69) / 12), deg = (T, d) => T.root + T.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  A.play = m => { if (m !== mode && TUNES[m]) { mode = m; bar = 0; if (ac) nextT = Math.max(nextT, ac.currentTime + 0.05); } };
  /** Schedules one bar at time t; returns its length. */
  function playBar(T, n, t0) {
    const pass = Math.floor(n / 8) % 4, part = T[FORM[pass]], i = n % 8, [c, mel] = part[i], e = 30 / (T.bpm * (A.danger ? 1.08 : 1)), ch = [c, c + 2, c + 4, c + 7], fill = i === 7;
    for (let k = 0; k < 8; k++) {
      const t = t0 + k * e, m = mel[k];
      if (m !== '.' && m !== '-') {
        let h = 1; while (mel[k + h] === '-') h++; const d = note(m), dur = e * h * 0.94;
        const g = voice(mus, hz(deg(T, d) + 12), t, dur, T.lead, T.lead === 0.5 ? 0.075 : 0.1, 0, h > 2 ? 0.006 : 0); g.connect(echo);
        if (pass === 1 || pass === 3) voice(mus, hz(deg(T, d - 2) + 12), t, dur, 0.5, 0.032); // the repeat adds a second voice under the tune
      }
      voice(mus, hz(deg(T, ch[+T.arp[k % T.arp.length]]) + (T.bell ? 24 : 0)), t, e * (T.bell ? 1.6 : 0.6), T.bell ? 'sine' : 0.25, T.bell ? 0.04 : 0.03);
      if (k % 2 === 0 || T.drum === 2 || T.drum === 3) voice(mus, hz(deg(T, c + (k === 6 ? 4 : 0)) - 12), t, e * 0.85, 'triangle', 0.24);
      const D = T.drum; if (!D) { if (k === 0 && T.bpm > 94) noise(mus, t, 0.05, 0.03, 6000); continue; }
      if (D === 4 ? k === 0 || k === 3 || k === 6 : k % 4 === 0) voice(mus, 140, t, 0.12, 'sine', 0.36, -100);
      if (k % 4 === 2 || (fill && k > 4)) noise(mus, t, 0.1, 0.14, 1900);
      if (D === 2 || D === 3) noise(mus, t + (k % 2 ? 0 : e / 2), 0.03, 0.05, 6500); else if (k % 2) noise(mus, t, 0.03, 0.03, 6500);
    }
    return e * 8;
  }
  /** Called every frame: schedules the next bar just before it is due. */
  A.tick = () => {
    if (!ac || !mode || ac.state !== 'running') return;
    if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
    if (nextT - ac.currentTime > 0.35) return;
    nextT += A.music && !A.muted ? playBar(TUNES[mode], bar, nextT) : 0.5; bar++;
  };
  /** For the sound check: draws a tune or an effect into a buffer, faster than real time. */
  A.render = async (what, sec) => {
    const keep = [ac, master, mus, fxg, echo, noiseBuf, waves]; ac = new OfflineAudioContext(1, 44100 * sec, 44100); last = {}; build();
    if (TUNES[what]) { let t = 0.05, n = 0; while (t < sec) t += playBar(TUNES[what], n++, t); } else for (const ev of [].concat(what)) A.on(ev);
    const b = await ac.startRendering(); [ac, master, mus, fxg, echo, noiseBuf, waves] = keep; return b;
  };

  /** Plays an effect; gap keeps crowds from piling the same sound up. */
  function once(k, gap) { const n = ac.currentTime; if (last[k] != null && n - last[k] < gap) return false; last[k] = n; return true; }
  const seq = (fs, d, type, v, gap) => fs.forEach((f, i) => voice(fxg, f, ac.currentTime + i * gap, d, type, v));
  const KILL = { feu: [330, 260, 0.25], glace: [990, -420, 'triangle'], vent: [560, 480, 'sine'], foudre: [760, -560, 0.125] };
  const SHOT = {
    lance: t => voice(fxg, 700, t, 0.09, 'triangle', 0.07, -300), geyser: t => { voice(fxg, 160, t, 0.16, 'sine', 0.2, 260); noise(fxg, t, 0.14, 0.05, 2600); },
    cracheur: t => noise(fxg, t, 0.12, 0.07, 1300), mortier: t => { voice(fxg, 130, t, 0.14, 'sine', 0.26, -80); noise(fxg, t, 0.1, 0.1, 700); },
    fronde: t => voice(fxg, 480, t, 0.08, 'triangle', 0.1, -260), catapulte: t => { voice(fxg, 210, t, 0.12, 'triangle', 0.18, -120); noise(fxg, t + 0.03, 0.05, 0.05, 2400); },
    arbalete: t => voice(fxg, 330, t, 0.1, 0.25, 0.07, 330), bobine: t => { voice(fxg, 1500, t, 0.1, 0.125, 0.05, -1200); noise(fxg, t, 0.07, 0.05, 5000); },
  };
  A.on = ev => {
    if (!ac || A.muted || !A.sfx) return; const t = ac.currentTime;
    switch (ev.k) {
      case 'tap': if (once('tap', 0.04)) voice(fxg, 880, t, 0.045, 0.25, 0.05, 200); break;
      case 'no': seq([220, 175], 0.09, 0.25, 0.08, 0.08); break;
      case 'fire': if (once('f' + ev.tower, 0.11)) SHOT[ev.tower](t); break;
      case 'blast': if (once('blast', 0.08)) { noise(fxg, t, 0.22, 0.2, ev.tower === 'geyser' ? 2400 : 900); if (ev.tower !== 'geyser') voice(fxg, 95, t, 0.16, 'sine', 0.2, -45); } break;
      case 'kill': if (ev.gold) seq([784, 988, 1175, 1568], 0.12, 0.25, 0.1, 0.06); if (once('kill', 0.05)) { const [f, s, w] = KILL[ev.el] || KILL.feu, big = ev.r > 25 ? 0.6 : 1; voice(fxg, f * big, t, big < 1 ? 0.2 : 0.1, w, big < 1 ? 0.12 : 0.07, s * big); if (big < 1) noise(fxg, t, 0.2, 0.12, 700); } break;
      case 'leak': voice(fxg, 220, t, 0.42, 0.25, 0.18, -140); noise(fxg, t, 0.2, 0.14, 1200); break;
      case 'build': voice(fxg, 180, t, 0.09, 0.5, 0.14, -80); voice(fxg, 440, t + 0.07, 0.1, 0.25, 0.09, 120); break;
      case 'sell': seq([660, 880, 1100], 0.07, 0.25, 0.08, 0.05); break;
      case 'upgrade': seq(ev.spec == null ? [392, 523, 659] : [392, 523, 659, 784, 1047, 1319], 0.13, 0.25, 0.11, 0.065); break;
      case 'wave': seq([392, 392, 587], 0.16, 0.25, 0.09, 0.11); break;
      case 'clear': seq(ev.early ? [587, 784, 1175] : [523, 659, 784, 1047], 0.15, 0.25, 0.1, 0.08); break;
      case 'break': noise(fxg, t, 0.18, 0.2, 5000); seq([1800, 1400, 1000], 0.05, 'triangle', 0.06, 0.03); break;
      case 'shock': voice(fxg, 1200, t, 0.25, 0.125, 0.09, -1000); break;
      case 'react': if (once('react', 0.12)) { voice(fxg, 520, t, 0.16, 0.5, 0.09, 700); noise(fxg, t, 0.16, 0.12, 3200); } break;
      case 'boom': noise(fxg, t, 0.6, 0.45, 500); voice(fxg, 110, t, 0.5, 'sine', 0.4, -70); break;
      case 'spell': seq([440, 660, 880], 0.16, 'triangle', 0.18, 0.05); break;
      case 'rebirth': case 'phase': seq([262, 392, 523, 784], 0.2, 0.125, 0.12, 0.06); break;
      case 'boss': seq([110, 104, 110, 87], 0.28, 0.25, 0.2, 0.24); break;
      case 'win': seq([523, 523, 523, 698, 880, 784, 880, 1047], 0.22, 0.25, 0.12, 0.14); break;
      case 'lose': seq([392, 370, 349, 330, 262], 0.3, 'triangle', 0.2, 0.2); break;
    }
  };
})(globalThis);
