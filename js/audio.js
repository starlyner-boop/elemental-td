// PROTOTYPE - NOT FOR PRODUCTION
// Sound, all synthesised: chip music (original tunes, one pair per map) and effects. Starts on the first touch.
(function (root) {
  const TD = root.TD; let pan = null, tune = 1,  ac = null, master, mus, fxg, room, echo, noiseBuf, waves, mode = null, bar = 0, nextT = 0, last = {};
  const A = TD.audio = { music: true, sfx: true, muted: false, danger: false };
  const vol = () => root.CONFIG.volume.value;
  function build() {
    master = ac.createGain(); mus = ac.createGain(); fxg = ac.createGain();
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.16;
    mus.connect(master); fxg.connect(master); const up = ac.createGain(); up.gain.value = 2.1 / 4; // then a soft ceiling: never past full scale
    const soft = ac.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) cv[i] = Math.tanh((i / 512 - 1) * 4) * 0.93; soft.curve = cv;
    master.connect(lim).connect(up).connect(soft).connect(ac.destination);
    // the open air around the effects: a short soft tail
    { const n = ac.sampleRate * 0.55 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let q = 5, lp = 0; for (let i = 0; i < n; i++) { q = (q * 16807) % 2147483647; lp += (q / 1073741823 - 1 - lp) * 0.35; d[i] = lp * Math.pow(1 - i / n, 3.2); } room = ac.createConvolver(); room.buffer = b; const w = ac.createGain(); w.gain.value = 0.5; room.connect(w).connect(fxg); }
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
  A.apply = () => { if (!ac) return; master.gain.value = A.muted ? 0 : vol(); mus.gain.value = A.music ? 0.6 : 0; fxg.gain.value = A.sfx ? 3 : 0; };
  A.sleep = on => { if (ac && ac.suspend) on ? ac.suspend() : ac.resume(); };
  function voice(out, f, t, dur, type, v, slide = 0, vib = 0) {
    if (out === fxg) v *= 0.6;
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
    lagon: { bpm: 84, root: 62, scale: LYD, lead: 0.5, arp: '0213', drum: 0, bell: true, a: P('0 4---2---|4 6---5-4-|1 5---3---|0 4-----..|5 7---5---|3 6-5-3---|4 4-5-6---|0 7-----..'), b: P('5 9---7-5-|1 8---5---|3 7-6-5-3-|0 4-----..|5 7-9-b---|4 8---6---|1 5-6-8-6-|0 7-----..') },
    lagonX: { bpm: 128, root: 57, scale: DOR, lead: 0.25, arp: '0213', drum: 2, bell: true, a: P('0 4.5.7.5.|3 7-5.3...|0 4.4.7.9.|6 8-6.5...|0 7.9.7.5.|3 5-7.9...|4 8.6.5.4.|0 4---....'), b: P('5 9.9.b.9.|3 7-9.7...|0 7.5.4.7.|6 6-8.6...|5 9.b.9.7.|3 a-9.7...|4 6.8.9.8.|0 7---....') },
    volcan: { bpm: 96, root: 50, scale: PHR, lead: 0.125, arp: '0121', drum: 4, a: P('0 7---8-7-|0 4-----..|5 7-5-4---|1 5---3---|0 7---9-8-|5 7---5---|1 8-5-3-1-|0 0-----..'), b: P('3 a---9-7-|0 9---7---|5 7-9-b---|6 a---8---|3 7-a-9-7-|0 b---9---|1 8---5---|0 7-----..') },
    volcanX: { bpm: 150, root: 50, scale: PHR, lead: 0.125, arp: '0101', drum: 3, a: P('0 7.0.7.8.|0 9.7.4...|1 8.1.8.9.|0 7---4.2.|0 7.7.9.b.|5 9-7.5...|1 8.5.3.1.|0 0---7---'), b: P('5 9.7.9.b.|6 a-8.6...|0 b.9.7.9.|1 8---5...|3 a.a.9.7.|0 9.7.4.7.|1 5.8.a.8.|6 6---8---') },
    boss: { bpm: 158, root: 52, scale: MIN, lead: 0.125, arp: '0202', drum: 3, a: P('0 0.0.7.6.|1 5.5.4.2.|0 0.0.7.8.|6 9-8.6...|5 7.5.4.5.|4 6.4.1.4.|0 0.2.4.7.|4 6---4---'), b: P('0 9.9.b.9.|5 7.7.9.7.|6 8.8.a.8.|0 9---7...|3 a.7.5.7.|0 9.7.4.7.|1 8.5.3.5.|4 6---8---') },
  };
  const FORM = ['a', 'a', 'b', 'a'], note = c => c >= 'a' ? c.charCodeAt(0) - 87 : +c;
  const hz = m => 440 * 2 ** ((m - 69) / 12), deg = (T, d) => T.root + T.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  A.play = m => { if (m !== mode && TUNES[m]) { mode = m; bar = 0; if (ac) nextT = Math.max(nextT, ac.currentTime + 0.05); } };
  /** Schedules one bar at time t; returns its length. */
  function playBar(T, n, t0) {
    if (A.band) return A.band(T, n, t0); // a theme's own orchestra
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
    const keep = [ac, master, mus, fxg, room, echo, noiseBuf, waves]; ac = new OfflineAudioContext(1, 44100 * sec, 44100); last = {}; build();
    if (TUNES[what]) { let t = 0.05, n = 0; while (t < sec) t += playBar(TUNES[what], n++, t); } else for (const ev of [].concat(what)) A.on(ev);
    const b = await ac.startRendering(); [ac, master, mus, fxg, room, echo, noiseBuf, waves] = keep; return b;
  };

  /** Plays an effect; gap keeps crowds from piling the same sound up. */
  function once(k, gap) { const n = ac.currentTime; if (last[k] != null && n - last[k] < gap) return false; last[k] = n; return true; }
  const seq = (fs, d, type, v, gap) => fs.forEach((f, i) => voice(fxg, f, ac.currentTime + i * gap, d, type, v));
  const KILL = { feu: [330, 260, 0.25], glace: [990, -420, 'triangle'], vent: [560, 480, 'sine'], foudre: [760, -560, 0.125] };
  // Effects are layered like real ones: a click, a body, a tail. Each plays from its place on the map, never twice at the same pitch.
  const out = () => pan || fxg;
  /** A pitched body that falls from f0 to f1. */
  function body(t, f0, f1, dur, v, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0 * tune, t); o.frequency.exponentialRampToValueAtTime(f1 * tune, t + dur * 0.7); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(out()); o.start(t); o.stop(t + dur + 0.02); return g; }
  /** Filtered noise whose filter sweeps from f0 to f1. */
  function air(t, dur, v, f0, f1, q = 0.8, type = 'bandpass', wet = 0, to = out()) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0 * tune, t); f.frequency.exponentialRampToValueAtTime(f1 * tune, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(to); if (wet && room) { const w = ac.createGain(); w.gain.value = wet; g.connect(w).connect(room); } s.start(t, (tune * 7919 % 1) * 0.3); s.stop(t + dur + 0.02); }
  const click = (t, v, f = 3200) => air(t, 0.018, v, f, f * 0.6, 0.7);
  const SHOT = {
    lance: t => { air(t, 0.1, 0.22, 2600, 900, 1.6); body(t, 620, 240, 0.08, 0.1); },
    geyser: t => { body(t, 90, 210, 0.2, 0.3); air(t, 0.32, 0.26, 700, 3400, 1.1, 'bandpass', 0.3); },
    cracheur: t => { air(t, 0.17, 0.34, 420, 1500, 0.9); body(t, 170, 95, 0.12, 0.16); },
    mortier: t => { click(t, 0.3, 1800); body(t, 190, 42, 0.3, 0.62); air(t, 0.24, 0.34, 900, 160, 0.6, 'lowpass', 0.6); },
    fronde: t => { body(t, 520, 190, 0.07, 0.17, 'triangle'); air(t, 0.1, 0.13, 1500, 3000, 2.2); },
    catapulte: t => { click(t, 0.26, 1300); body(t, 240, 110, 0.12, 0.28, 'triangle'); air(t + 0.03, 0.26, 0.17, 500, 1500, 1.6); },
    arbalete: t => { click(t, 0.22, 2600); body(t, 330, 205, 0.11, 0.2, 'triangle'); body(t, 988, 660, 0.06, 0.05, 'triangle'); },
    bobine: t => { for (let i = 0; i < 4; i++) air(t + i * 0.022, 0.03, 0.28 - i * 0.05, 5200 - i * 700, 2400, 1.4); body(t, 1300, 160, 0.13, 0.08, 'sawtooth'); },
  };
  Object.assign(SHOT, {
    rocco: t => { air(t, 0.12, 0.16, 500, 1300, 1.4); },
    mira: t => { click(t, 0.2, 3000); body(t, 760, 380, 0.08, 0.14, 'triangle'); air(t, 0.12, 0.16, 2400, 5200, 2); },
    ulule: t => { air(t, 0.3, 0.24, 600, 2400, 2.4, 'bandpass', 0.4); body(t, 620, 930, 0.16, 0.07, 'triangle'); },
    lilou: t => { body(t, 340, 980, 0.11, 0.17); body(t + 0.05, 620, 1300, 0.07, 0.08); },
    pepin: t => { body(t, 420, 760, 0.1, 0.16, 'triangle'); air(t, 0.14, 0.14, 900, 2200, 1.8); },
  });
  const POWER = { // a guardian's power
    rocco: t => { click(t, 0.6, 700); body(t, 110, 24, 1, 1); body(t + 0.12, 80, 26, 0.7, 0.6); air(t, 1, 0.7, 1500, 80, 0.5, 'lowpass', 1); },
    mira: t => { for (let i = 0; i < 7; i++) { air(t + i * 0.045, 0.14, 0.2, 2200, 5600, 2); body(t + i * 0.045, 700 + i * 70, 360, 0.07, 0.12, 'triangle'); } },
    ulule: t => { air(t, 1.3, 0.75, 300, 2600, 0.9, 'bandpass', 1); air(t + 0.3, 1, 0.4, 900, 4200, 1.4, 'bandpass', 0.8); },
    lilou: t => { for (let i = 0; i < 9; i++) body(t + i * 0.07, 300 + (i * 5 % 7) * 90, 820 + (i * 5 % 7) * 150, 0.13, 0.16); air(t, 0.9, 0.16, 500, 2600, 1.2, 'bandpass', 0.5); },
    pepin: t => { for (let i = 0; i < 10; i++) body(t + i * 0.055, 1568 + (i * 5 % 4) * 220, 1500 + (i * 5 % 4) * 220, 0.12, 0.09, 'triangle'); },
  };
  const ding = (fs, v = 0.12, gap = 0.06, d = 0.16, type = 'triangle') => seq(fs, d, type, v, gap);
  const WORLD = { // what each world does of its own
    papillon: t => { for (let i = 0; i < 5; i++) body(t + i * 0.07, 1760 + (i * 3 % 5) * 180, 2100 + (i * 3 % 5) * 180, 0.09, 0.05, 'triangle'); },
    attrape: () => ding([1047, 1319, 1568, 2093]), cueille: t => { body(t, 260, 720, 0.1, 0.24, 'triangle'); ding([988, 1319], 0.1); }, mur: () => ding([784, 988], 0.08), pourri: t => { body(t, 200, 80, 0.3, 0.2); air(t, 0.3, 0.12, 700, 200, 0.8, 'lowpass'); },
    aspire: t => { air(t, 1.6, 0.5, 260, 1500, 1.6, 'lowpass', 0.5); body(t, 300, 70, 1.5, 0.35, 'triangle'); for (let i = 0; i < 9; i++) body(t + 0.1 + i * 0.13, 420 + (i * 137) % 380, 900 + (i * 211) % 500, 0.07, 0.12); },
    pret: t => { body(t, 90, 50, 0.3, 0.45); click(t, 0.3, 900); }, roule: t => { body(t, 70, 38, 1.4, 0.7); for (let i = 0; i < 9; i++) air(t + i * 0.13, 0.12, 0.3 - i * 0.015, 420, 130, 0.7, 'lowpass', 0.4); }, choc: t => { click(t, 0.45, 900); body(t, 160, 45, 0.2, 0.6); }, casse: t => { click(t, 0.5, 1100); body(t, 120, 30, 0.5, 0.8); for (let i = 0; i < 6; i++) air(t + 0.04 + i * 0.06, 0.05, 0.18, 1300 - i * 120, 500, 3); },
    gel: t => { air(t, 0.7, 0.3, 5200, 1800, 1.2, 'bandpass', 0.7); for (let i = 0; i < 4; i++) body(t + i * 0.06, 2600 - i * 300, 2500 - i * 300, 0.16, 0.06, 'triangle'); }, fele: t => { click(t, 0.5, 4200); body(t, 1900, 900, 0.07, 0.14, 'triangle'); air(t, 0.1, 0.24, 6200, 3000, 1.4); }, libre: t => { click(t, 0.5, 3600); for (let i = 0; i < 8; i++) body(t + i * 0.022, 2200 + (i * 5 % 7) * 260, 1500 + (i * 5 % 7) * 200, 0.12, 0.07, 'triangle'); air(t, 0.3, 0.3, 7000, 2500, 0.9, 'bandpass', 0.6); },
    vise: t => { voice(fxg, 880, t, 0.09, 0.25, 0.08); voice(fxg, 880, t + 0.14, 0.09, 0.25, 0.08); }, charge: t => { click(t, 0.8, 5200); air(t, 0.5, 0.7, 6800, 300, 0.6, 'bandpass', 1); body(t, 900, 45, 0.4, 0.5, 'sawtooth'); body(t + 0.03, 110, 32, 0.9, 0.7); },
    plein: t => { body(t, 60, 110, 0.7, 0.6); air(t, 0.8, 0.3, 200, 900, 0.7, 'lowpass', 0.6); voice(fxg, 330, t + 0.1, 0.18, 0.25, 0.1); voice(fxg, 330, t + 0.36, 0.18, 0.25, 0.1); }, eruption: t => { click(t, 0.7, 700); body(t, 140, 26, 1.3, 1); air(t, 1.4, 0.8, 2600, 120, 0.5, 'lowpass', 1); }, crache: t => { click(t, 0.4, 900); air(t, 0.3, 0.4, 1800, 300, 0.8, 'lowpass', 0.4); },
  };
  const BLAST = {
    mortier: t => { click(t, 0.4, 1500); body(t, 150, 34, 0.42, 0.75); air(t, 0.5, 0.55, 1900, 140, 0.5, 'lowpass', 0.8); },
    catapulte: t => { body(t, 120, 38, 0.32, 0.72); click(t, 0.4, 1000); for (const [d, f] of [[0.05, 900], [0.11, 1300], [0.17, 760]]) air(t + d, 0.05, 0.16, f, f * 0.6, 3); air(t, 0.3, 0.3, 700, 150, 0.6, 'lowpass', 0.6); },
    geyser: t => { air(t, 0.42, 0.42, 3000, 500, 0.7, 'bandpass', 0.6); body(t, 210, 70, 0.22, 0.36); for (let i = 0; i < 3; i++) body(t + 0.09 + i * 0.05, 700 + i * 260, 1100 + i * 300, 0.05, 0.05); },
    bobine: t => { air(t, 0.16, 0.36, 6000, 1200, 0.8, 'bandpass', 0.6); body(t, 210, 52, 0.2, 0.36); },
    rocco: t => { body(t, 105, 34, 0.26, 0.55); click(t, 0.24, 800); air(t, 0.2, 0.2, 600, 140, 0.6, 'lowpass', 0.4); },
    lilou: t => { body(t, 900, 420, 0.06, 0.13); click(t, 0.12, 3200); body(t + 0.04, 1300, 700, 0.05, 0.07); },
    pepin: t => { for (let i = 0; i < 3; i++) body(t + i * 0.03, 2100 - i * 300, 1700 - i * 300, 0.06, 0.07, 'triangle'); air(t, 0.26, 0.28, 3400, 500, 0.8, 'bandpass', 0.4); body(t, 240, 90, 0.16, 0.25); },
    cracheur: t => { body(t, 130, 45, 0.24, 0.42); air(t, 0.3, 0.32, 1200, 220, 0.6, 'lowpass', 0.5); },
  };
  const DIE = { // a cartoon pop, then the element's own colour
    feu: (t, b) => { air(t, 0.16 * b, 0.2, 1700, 300, 0.8); }, glace: t => { for (const [d, f] of [[0, 2100], [0.03, 2800], [0.07, 2400]]) body(t + d, f, f * 0.94, 0.09, 0.06, 'triangle'); },
    vent: (t, b) => { air(t, 0.24 * b, 0.2, 700, 2800, 2.6); }, foudre: t => { for (let i = 0; i < 3; i++) air(t + i * 0.025, 0.03, 0.2, 4800, 2000, 1.2); },
  };
  /** What a theme needs to play its own music and effects. */
  A.kit = { voice, body, air, click, deg, hz, note, once, P, TUNES, DIE, POWER, form: FORM, now: () => ({ ac, mus, fxg, echo, room, noiseBuf, out: out() }) };
  A.on = ev => {
    if (!ac || A.muted || !A.sfx) return; const t = ac.currentTime; tune = 0.93 + Math.random() * 0.14; pan = null;
    if (ev.x != null && ac.createStereoPanner && /^(fire|blast|kill|hit|break|boom|build|shock|hero|evt|dig|cover|steal|down|up)$/.test(ev.k)) { pan = ac.createStereoPanner(); pan.connect(fxg); pan.pan.value = Math.max(-0.6, Math.min(0.6, (ev.x / (A.span || 1280) - 0.5) * 1.3)); }
    if (A.extra && A.extra[ev.k]) { A.extra[ev.k](ev, t); return; }
    switch (ev.k) {
      case 'tap': if (once('tap', 0.04)) { click(t, 0.13, 2300); body(t, 420, 640, 0.05, 0.12, 'triangle'); } break;
      case 'no': seq([220, 175], 0.09, 0.25, 0.08, 0.08); break;
      case 'fire': if (once('f' + ev.tower, 0.11)) SHOT[ev.tower](t); break;
      case 'blast': if (once('b' + ev.tower, 0.09)) (BLAST[ev.tower] || BLAST.cracheur)(t); break;
      case 'hit': if (ev.armor) { if (once('tink', 0.1)) { body(t, 2300, 2150, 0.07, 0.06, 'triangle'); click(t, 0.1, 4200); } } else if (once('hit', 0.06)) { click(t, ev.strong ? 0.17 : 0.09, ev.strong ? 2100 : 1300); body(t, ev.strong ? 300 : 210, 120, 0.05, ev.strong ? 0.14 : 0.08); } break;
      case 'kill': if (ev.gold) seq([784, 988, 1175, 1568], 0.12, 0.25, 0.1, 0.06); if (once('kill', 0.05)) { const b = ev.r > 25 ? 1.8 : 1; body(t, 260 / b, 760 / b, 0.09 * b, 0.24, 'triangle'); click(t, 0.24, 2400 / b); (DIE[ev.el] || DIE.feu)(t, b); if (b > 1) { body(t, 130, 40, 0.34, 0.55); air(t, 0.32, 0.3, 1300, 180, 0.6, 'lowpass', 0.8); } } break;
      case 'leak': voice(fxg, 220, t, 0.42, 0.25, 0.18, -140); noise(out(), t, 0.2, 0.14, 1200); break;
      case 'build': click(t, 0.34, 1200); body(t, 150, 48, 0.24, 0.6); air(t, 0.2, 0.2, 900, 240, 0.7, 'lowpass', 0.5); voice(fxg, 523, t + 0.09, 0.09, 'triangle', 0.09); voice(fxg, 784, t + 0.16, 0.13, 'triangle', 0.09); break;
      case 'sell': seq([660, 880, 1100], 0.07, 0.25, 0.08, 0.05); break;
      case 'upgrade': seq(ev.top ? [523, 659, 784, 1047, 1319, 1568] : ev.spec == null ? [392, 523, 659] : [392, 523, 659, 784, 1047, 1319], 0.13, 0.25, 0.11, 0.065); break;
      case 'wave': seq(ev.hot ? [294, 294, 311, 440] : [392, 392, 587], 0.16, 0.25, 0.09, 0.11); if (ev.hot) for (let i = 0; i < 4; i++) body(t + i * 0.13, 105, 42, 0.22, 0.4); break;
      case 'bet': body(t, 130, 60, 0.25, 0.4); air(t, 0.4, 0.25, 500, 1800, 0.8, 'bandpass', 0.4); break;
      case 'offer': seq([784, 988, 1175], 0.3, 0.125, 0.09, 0.09); break;
      case 'gift': seq([659, 784, 988, 1175, 1319, 1568, 1976], 0.22, 0.25, 0.09, 0.07); break;
      case 'fierce': seq(ev.won ? [659, 784, 988, 1319, 1568] : [392, 330, 262], ev.won ? 0.11 : 0.2, 0.25, 0.12, 0.1); break;
      case 'clear': seq(ev.early ? [587, 784, 1175] : [523, 659, 784, 1047], 0.15, 0.25, 0.1, 0.08); break;
      case 'break': noise(out(), t, 0.18, 0.2, 5000); seq([1800, 1400, 1000], 0.05, 'triangle', 0.06, 0.03); break;
      case 'shock': voice(fxg, 1200, t, 0.25, 0.125, 0.09, -1000); break;
      case 'react': if (once('react', 0.12)) { voice(fxg, 520, t, 0.16, 0.5, 0.09, 700); noise(out(), t, 0.16, 0.12, 3200); } break;
      case 'hero': POWER[ev.hero](t); seq([523, 784, 1047], 0.16, 'triangle', 0.12, 0.05); break;
      case 'feat': seq([784, 988, 1175, 1568, 2093], 0.12, 0.25, 0.085, 0.06); break;
      case 'heroUp': seq([523, 659, 784, 1047, 1319], 0.14, 0.25, 0.1, 0.06); break;
      case 'coins': seq([1175, 1568], 0.09, 'triangle', 0.1, 0.06); break;
      case 'evt': if (WORLD[ev.what] && once('e' + ev.what, 0.08)) WORLD[ev.what](t); break;
      case 'boom': click(t, 0.5, 900); body(t, 130, 28, 0.8, 0.9); air(t, 0.9, 0.7, 2600, 90, 0.5, 'lowpass', 1); break;
      case 'spell': seq([440, 660, 880], 0.16, 'triangle', 0.18, 0.05); break;
      case 'dig': if (once('dig', 0.12)) { body(t, ev.out ? 90 : 160, ev.out ? 210 : 60, 0.2, 0.3); for (let i = 0; i < 3; i++) air(t + i * 0.05, 0.06, 0.2, 700, 260, 1.4, 'lowpass'); } break;
      case 'cover': if (once('cover', 0.14)) { body(t, 1480, 1320, 0.12, 0.08, 'triangle'); body(t, 2220, 2000, 0.09, 0.04, 'triangle'); } break;
      case 'steal': seq([988, 784, 659, 523], 0.09, 0.25, 0.12, 0.07); air(t, 0.3, 0.25, 900, 3000, 1.4); break;
      case 'down': if (once('down', 0.1)) body(t, 420, 140, 0.25, 0.2, 'triangle'); break;
      case 'up': if (once('up', 0.1)) seq([392, 587], 0.09, 0.25, 0.08, 0.06); break;
      case 'pop': if (once('pop', 0.05)) { click(t, 0.35, 2600); body(t, 760, 210, 0.12, 0.34); air(t, 0.16, 0.22, 3600, 900, 1); } break;
      case 'pair': seq([659, 988, 1319], 0.1, 0.25, 0.1, 0.05); break;
      case 'rebirth': case 'phase': seq([262, 392, 523, 784], 0.2, 0.125, 0.12, 0.06); break;
      case 'boss': seq([110, 104, 110, 87], 0.28, 0.25, 0.2, 0.24); break;
      case 'win': seq([523, 523, 523, 698, 880, 784, 880, 1047], 0.22, 0.25, 0.12, 0.14); break;
      case 'lose': seq([392, 370, 349, 330, 262], 0.3, 'triangle', 0.2, 0.2); break;
    }
  };
})(globalThis);
