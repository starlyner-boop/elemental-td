// PROTOTYPE - NOT FOR PRODUCTION
// Sound, all synthesised: four-voice chip music (original tunes) and effects. Starts on the first touch.
(function (root) {
  const TD = root.TD; let ac = null, master, mus, fxg, noiseBuf, mode = null, bar = 0, nextT = 0, last = {};
  const A = TD.audio = { music: true, sfx: true, muted: false };
  const vol = () => root.CONFIG.volume.value;
  A.start = () => {
    try {
      if (!ac) {
        ac = root.GAME_AUDIO || new (root.AudioContext || root.webkitAudioContext)();
        master = ac.createGain(); mus = ac.createGain(); fxg = ac.createGain(); mus.connect(master); fxg.connect(master); master.connect(ac.destination);
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = noiseBuf.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; }
        A.apply();
      }
      if (ac.state === 'suspended') ac.resume();
    } catch { ac = null; }
  };
  A.apply = () => { if (!ac) return; master.gain.value = A.muted ? 0 : vol(); mus.gain.value = A.music ? 0.5 : 0; fxg.gain.value = A.sfx ? 1 : 0; };
  A.sleep = on => { if (ac && ac.suspend) on ? ac.suspend() : ac.resume(); };
  function voice(out, f, t, dur, type, v, slide = 0) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.setValueAtTime(v, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(out, t, dur, v, hp) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; f.type = hp > 2000 ? 'highpass' : 'lowpass'; f.frequency.value = hp; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur); }

  // Tunes: a chord per bar (semitones from the root, minor flagged), a melody in eighths (scale degrees, . rests, - holds)
  const TUNES = {
    menu: { bpm: 96, root: 60, chords: [[0], [9, 1], [5], [7], [0], [4, 1], [5], [7]], mel: ['4-2-0-2-', '4-5-4-..', '7-5-4-2-', '4---....', '4-2-0-2-', '4-7-8-7-', '5-4-2-1-', '0---....'], drum: 0 },
    calme: { bpm: 112, root: 62, chords: [[0], [5], [0], [7], [9, 1], [5], [2, 1], [7]], mel: ['0.2.4.2.', '5.4.2...', '4.2.0.2.', '1.....1.', '2.4.7.4.', '5.7.5.4.', '3.4.3.1.', '1...4...'], drum: 1 },
    combat: { bpm: 138, root: 57, minor: true, chords: [[0, 1], [0, 1], [8], [10], [0, 1], [5, 1], [8], [7]], mel: ['0.0.2.4.', '4-2.4...', '5.5.4.2.', '1.2.4...', '7.7.6.4.', '3.4.5.3.', '5.4.2.4.', '1---4...'], drum: 2 },
    boss: { bpm: 158, root: 52, minor: true, chords: [[0, 1], [1], [0, 1], [10], [8], [7], [0, 1], [7]], mel: ['0.0.7.6.', '5.5.4.2.', '0.0.7.8.', '9-8.6...', '7.5.4.5.', '6.4.1.4.', '0.2.4.7.', '6---4---'], drum: 3 },
  };
  const hz = m => 440 * 2 ** ((m - 69) / 12), MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  A.play = m => { if (m !== mode) { mode = m; bar = 0; if (ac) nextT = Math.max(nextT, ac.currentTime + 0.05); } };
  /** Called every frame: schedules the next bar just before it is due. */
  A.tick = () => {
    if (!ac || !mode || ac.state !== 'running') return;
    if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
    if (nextT - ac.currentTime > 0.35) return;
    const T = TUNES[mode], e = 30 / T.bpm, i = bar % T.chords.length, [c, minor] = T.chords[i], sc = T.minor ? MIN : MAJ, chord = [0, minor ? 3 : 4, 7, 12];
    if (A.music && !A.muted) for (let k = 0; k < 8; k++) {
      const t = nextT + k * e, m = T.mel[i][k];
      if (m >= '0' && m <= '9') { let n = 1; while (T.mel[i][k + n] === '-') n++; const d = +m; voice(mus, hz(T.root + 12 + sc[d % 7] + 12 * Math.floor(d / 7)), t, e * n * 0.92, 'square', 0.085); }
      voice(mus, hz(T.root + c + chord[(k * (mode === 'menu' ? 1 : 3)) % 4]), t, e * 0.6, 'square', 0.028);
      if (k % 2 === 0 || T.drum > 1) voice(mus, hz(T.root - 12 + c + (k === 6 ? 7 : 0)), t, e * 0.85, 'triangle', 0.2);
      if (T.drum && k % 4 === 0) voice(mus, 130, t, 0.1, 'sine', 0.3, -90);
      if (T.drum && k % 4 === 2) noise(mus, t, 0.09, 0.11, 1800); if (T.drum > 1 && k % 2) noise(mus, t, 0.03, 0.05, 6000);
    }
    nextT += e * 8; bar++;
  };

  /** Plays an effect; gap keeps crowds from piling the same sound up. */
  function once(k, gap) { const n = ac.currentTime; if (last[k] && n - last[k] < gap) return false; last[k] = n; return true; }
  const seq = (fs, d, type, v, gap) => fs.forEach((f, i) => voice(fxg, f, ac.currentTime + i * gap, d, type, v));
  const SHOT = { lance: [700, -300, 'triangle', 0.05], geyser: [160, 260, 'sine', 0.13], cracheur: [240, -120, 'sawtooth', 0.03], mortier: [120, -60, 'square', 0.09], fronde: [480, -260, 'triangle', 0.07], catapulte: [190, -90, 'triangle', 0.14], arbalete: [330, 330, 'triangle', 0.08], bobine: [900, -700, 'sawtooth', 0.045] };
  A.on = ev => {
    if (!ac || A.muted || !A.sfx) return; const t = ac.currentTime;
    switch (ev.k) {
      case 'fire': { const s = SHOT[ev.tower]; if (once('f' + ev.tower, 0.11)) voice(fxg, s[0], t, 0.09, s[2], s[3], s[1]); break; }
      case 'blast': if (once('blast', 0.08)) noise(fxg, t, 0.22, 0.16, ev.tower === 'geyser' ? 2400 : 900); break;
      case 'kill': if (once('kill', 0.05)) voice(fxg, 520 + ev.r * 4, t, 0.08, 'square', 0.05, 340); break;
      case 'leak': voice(fxg, 200, t, 0.4, 'sawtooth', 0.16, -120); break;
      case 'build': voice(fxg, 180, t, 0.09, 'square', 0.13, -80); voice(fxg, 440, t + 0.07, 0.1, 'square', 0.08, 120); break;
      case 'sell': seq([660, 880, 1100], 0.07, 'square', 0.07, 0.05); break;
      case 'upgrade': seq(ev.spec == null ? [392, 523, 659] : [392, 523, 659, 784, 1047], 0.13, 'square', 0.1, 0.07); break;
      case 'clear': seq([523, 659, 784, 1047], 0.15, 'square', 0.09, 0.09); break;
      case 'break': noise(fxg, t, 0.18, 0.2, 5000); break;
      case 'shock': voice(fxg, 1200, t, 0.25, 'sawtooth', 0.08, -1000); break;
      case 'boom': noise(fxg, t, 0.6, 0.4, 500); voice(fxg, 110, t, 0.5, 'sine', 0.3, -70); break;
      case 'spell': seq([440, 660, 880], 0.16, 'triangle', 0.17, 0.05); break;
      case 'rebirth': case 'phase': seq([262, 392, 523, 784], 0.2, 'sawtooth', 0.08, 0.06); break;
      case 'boss': seq([110, 104, 110, 87], 0.28, 'sawtooth', 0.16, 0.24); break;
      case 'win': seq([523, 523, 523, 698, 880, 784, 880, 1047], 0.22, 'square', 0.11, 0.14); break;
      case 'lose': seq([392, 370, 349, 330, 262], 0.3, 'triangle', 0.18, 0.2); break;
    }
  };
})(globalThis);
