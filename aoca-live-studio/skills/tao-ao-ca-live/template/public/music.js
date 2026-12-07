// Nhạc nền tự soạn bằng code (Web Audio): đàn tranh ngũ cung + đệm + mõ + tiếng nước, chim.
// Không dùng bài hát có sẵn nên không lo bản quyền khi phát trên TikTok LIVE.
// Nếu có file public/assets/bgm.mp3 thì phát file đó (lặp lại) thay cho nhạc tự soạn.
(() => {
  const M = {
    ctx: null, master: null, duckGain: null, musicBus: null, ambBus: null, rainGain: null,
    started: false, gen: false, file: null, nextTime: 0, step: 0,
    cfg: { enabled: true, volume: 0.35, ambience: true }, rain: false, tug: false,
    nextBird: 0, lastNote: 7, phrase: 0,
  };
  const BPM = 76;
  const STEP = 60 / BPM / 2;                      // nốt móc đơn
  // Rê trưởng ngũ cung (D E F# A B) qua 3 quãng tám (Hz)
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const PENTA = [];
  for (const o of [0, 12, 24]) for (const n of [62, 64, 66, 69, 71]) PENTA.push(n + o - 12);   // từ D4-12
  // Vòng hợp âm: D - Bm - G - A (mỗi hợp âm 1 nhịp = 8 bước)
  const CHORDS = [[50, 54, 57], [47, 50, 54], [43, 47, 50], [45, 49, 52]];

  function makeImpulse(ctx, sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  function noiseBuffer(ctx, sec, brown) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }

  function init() {
    if (M.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = M.ctx = new AC();
    M.master = ctx.createGain(); M.master.gain.value = 0;
    M.duckGain = ctx.createGain(); M.duckGain.gain.value = 1;
    M.duckGain.connect(M.master); M.master.connect(ctx.destination);
    // âm vang cho nhạc
    const rev = ctx.createConvolver(); rev.buffer = makeImpulse(ctx, 2.8, 2.5);
    const wet = ctx.createGain(); wet.gain.value = 0.32;
    M.musicBus = ctx.createGain(); M.musicBus.gain.value = 1;
    M.musicBus.connect(M.duckGain); M.musicBus.connect(rev); rev.connect(wet); wet.connect(M.duckGain);
    // tiếng môi trường (không bị nhỏ lại khi đọc)
    M.ambBus = ctx.createGain(); M.ambBus.gain.value = 0; M.ambBus.connect(M.master);
    // hiệu ứng (sấm, gió, pháo hoa): luôn bật khi nhạc bật
    M.fxBus = ctx.createGain(); M.fxBus.gain.value = 0.9; M.fxBus.connect(M.master);
    M.brown = noiseBuffer(ctx, 4, true);
    startAmbience();
    // có file nhạc riêng thì dùng file
    fetch('/assets/bgm.mp3', { method: 'HEAD' }).then((r) => {
      if (r.ok) {
        const a = new Audio('/assets/bgm.mp3');
        a.loop = true;
        ctx.createMediaElementSource(a).connect(M.duckGain);
        M.file = a;
        a.play().catch(() => {});
      } else M.gen = true;
    }).catch(() => { M.gen = true; });
    M.nextTime = ctx.currentTime + 0.3;
    setInterval(schedule, 60);
  }

  // ---------- nhạc cụ ----------
  function pluck(t, freq, vel) {           // đàn tranh: gảy, vuốt nốt nhẹ, rung ngân
    const ctx = M.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 1.4);
    const o1 = ctx.createOscillator(); o1.type = 'triangle';
    const o2 = ctx.createOscillator(); o2.type = 'sine';
    o1.frequency.setValueAtTime(freq * 0.985, t); o1.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    o2.frequency.setValueAtTime(freq * 2, t);
    const vib = ctx.createOscillator(); vib.frequency.value = 5.6;
    const vibG = ctx.createGain(); vibG.gain.setValueAtTime(0, t); vibG.gain.linearRampToValueAtTime(freq * 0.007, t + 0.45);
    vib.connect(vibG); vibG.connect(o1.frequency);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22 * vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(M.musicBus);
    for (const o of [o1, o2, vib]) { o.start(t); o.stop(t + 1.9); }
  }
  function pad(t, notes, dur) {             // đệm hợp âm mềm
    const ctx = M.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.9);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
    lp.connect(g); g.connect(M.musicBus);
    for (const n of notes) for (const det of [-6, 6]) {
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.value = midi(n + 12); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.7);
    }
  }
  function bass(t, n) {
    const ctx = M.ctx;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = midi(n - 12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(M.musicBus); o.start(t); o.stop(t + 1);
  }
  function woodblock(t, hi) {               // tiếng mõ
    const ctx = M.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(hi ? 1250 : 880, t); o.frequency.exponentialRampToValueAtTime(hi ? 1000 : 700, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(hi ? 0.05 : 0.08, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(M.musicBus); o.start(t); o.stop(t + 0.15);
  }
  function shaker(t) {
    const ctx = M.ctx;
    const s = ctx.createBufferSource(); s.buffer = M.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'highpass'; bp.frequency.value = 6000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.018, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    s.connect(bp); bp.connect(g); g.connect(M.musicBus); s.start(t, Math.random() * 1.5, 0.1);
  }
  function drum(t, strong) {                // trống dồn khi kéo co
    const ctx = M.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(strong ? 110 : 90, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(strong ? 0.5 : 0.3, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(M.musicBus); o.start(t); o.stop(t + 0.4);
  }

  // ---------- giai điệu ----------
  function nextMelodyNote(chordIdx) {
    // đi từng bước nhỏ trên thang ngũ cung, thỉnh thoảng nhảy; hay dừng ở nốt thuộc hợp âm
    let i = M.lastNote + [-2, -1, -1, 1, 1, 2, 0, 3, -3][Math.floor(Math.random() * 9)];
    i = Math.max(3, Math.min(PENTA.length - 2, i));
    M.lastNote = i;
    return PENTA[i];
  }
  function scheduleStep(s, t) {
    const bar = Math.floor(s / 8) % CHORDS.length;
    const pos = s % 8;
    const chord = CHORDS[bar];
    if (pos === 0) { pad(t, chord, STEP * 8); bass(t, chord[0]); if (bar === 0) M.phrase++; }
    if (pos === 4) bass(t, chord[0] + 7 > chord[2] ? chord[0] : chord[0] + 7);
    // mõ nhịp 1 và 3, shaker nhẹ ở phách lẻ
    if (pos === 0 || pos === 4) woodblock(t, pos === 4);
    if (pos % 2 === 1) shaker(t);
    // giai điệu: thưa ở câu nghỉ, dày hơn ở câu chính
    const density = M.phrase % 4 === 3 ? 0.25 : 0.55;
    if (Math.random() < (pos === 0 ? 0.9 : density)) {
      pluck(t, midi(nextMelodyNote(bar)), 0.7 + Math.random() * 0.3);
      if (pos === 0 && Math.random() < 0.35) pluck(t + 0.02, midi(chord[0] + 24), 0.35);   // bấm quãng tám
    }
    // kéo co cá khủng: trống dồn
    if (M.tug) { if (pos % 2 === 0) drum(t, pos === 0 || pos === 4); else if (Math.random() < 0.4) drum(t + STEP * 0.5, false); }
  }
  function schedule() {
    if (!M.ctx || !M.gen || M.ctx.state !== 'running' || !M.cfg.enabled) return;
    // vừa tạm dừng xong thì bắt đầu lại từ bây giờ, không phát dồn các nốt bị lỡ
    if (M.nextTime < M.ctx.currentTime - 0.3) M.nextTime = M.ctx.currentTime + 0.05;
    while (M.nextTime < M.ctx.currentTime + 0.25) {
      scheduleStep(M.step, M.nextTime);
      M.nextTime += STEP;
      M.step++;
    }
    // chim hót
    if (M.cfg.ambience && M.ctx.currentTime > M.nextBird) {
      M.nextBird = M.ctx.currentTime + 6 + Math.random() * 10;
      bird(M.ctx.currentTime + 0.1);
    }
  }

  // ---------- âm thanh môi trường ----------
  function startAmbience() {
    const ctx = M.ctx;
    M.noise = noiseBuffer(ctx, 2, false);
    // nước chảy: tiếng ồn nâu lọc thấp, lên xuống chậm
    const water = ctx.createBufferSource(); water.buffer = noiseBuffer(ctx, 4, true); water.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const wg = ctx.createGain(); wg.gain.value = 0.18;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.06;
    lfo.connect(lfoG); lfoG.connect(wg.gain);
    water.connect(lp); lp.connect(wg); wg.connect(M.ambBus);
    water.start(); lfo.start();
    // mưa: tiếng ồn trắng lọc cao, chỉ bật khi Mưa cá
    const rain = ctx.createBufferSource(); rain.buffer = M.noise; rain.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2500; bp.Q.value = 0.4;
    M.rainGain = ctx.createGain(); M.rainGain.gain.value = 0;
    rain.connect(bp); bp.connect(M.rainGain); M.rainGain.connect(M.ambBus); rain.start();
    // gió bão: tiếng ồn nâu lọc thấp, hú lên xuống
    const wind = ctx.createBufferSource(); wind.buffer = noiseBuffer(ctx, 4, true); wind.loop = true;
    const wlp = ctx.createBiquadFilter(); wlp.type = 'bandpass'; wlp.frequency.value = 420; wlp.Q.value = 0.8;
    const wlfo = ctx.createOscillator(); wlfo.frequency.value = 0.21;
    const wlfoG = ctx.createGain(); wlfoG.gain.value = 260;
    wlfo.connect(wlfoG); wlfoG.connect(wlp.frequency);
    M.windGain = ctx.createGain(); M.windGain.gain.value = 0;
    wind.connect(wlp); wlp.connect(M.windGain); M.windGain.connect(M.fxBus); wind.start(); wlfo.start();
  }
  // tiếng sấm: tiếng nổ giòn + ầm ầm kéo dài
  function thunder(delay = 0) {
    if (!M.ctx || !M.cfg.enabled) return;
    const ctx = M.ctx, t = ctx.currentTime + delay;
    const crack = ctx.createBufferSource(); crack.buffer = M.noise;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t); cg.gain.exponentialRampToValueAtTime(0.5, t + 0.01); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    crack.connect(hp); hp.connect(cg); cg.connect(M.fxBus); crack.start(t); crack.stop(t + 0.4);
    const rum = ctx.createBufferSource(); rum.buffer = M.brown;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t); lp.frequency.exponentialRampToValueAtTime(90, t + 3);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, t); rg.gain.exponentialRampToValueAtTime(1.6, t + 0.08);
    rg.gain.setValueAtTime(1.3, t + 0.6); rg.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    rum.connect(lp); lp.connect(rg); rg.connect(M.fxBus); rum.start(t); rum.stop(t + 3.5);
  }
  // kèn chiến thắng: level 1 = thắng, 2 = thắng lớn, 3 = siêu thắng / nổ hũ
  function fanfare(level = 1) {
    if (!M.ctx || !M.cfg.enabled) return;
    const ctx = M.ctx, t0 = ctx.currentTime + 0.05;
    const tone = (freq, t, dur, vol, type = 'triangle') => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
      g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(M.fxBus); o.start(t); o.stop(t + dur + 0.05);
    };
    // đi lên: Đô Mi Son Đô (nhanh), rồi hợp âm ngân
    const up = [523.25, 659.25, 783.99, 1046.5];
    const step = 0.11;
    up.forEach((f, i) => { tone(f, t0 + i * step, 0.18, 0.22); tone(f * 2, t0 + i * step, 0.12, 0.05, 'square'); });
    const tc = t0 + up.length * step;
    const chord = level >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : level >= 2 ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 783.99, 1046.5];
    chord.forEach((f) => tone(f, tc, level >= 3 ? 1.8 : 1.1, 0.12));
    if (level >= 2) [1567.98, 2093, 2637].forEach((f, i) => tone(f, tc + 0.15 + i * 0.09, 0.25, 0.06, 'sine'));   // lấp lánh
    // tiếng xu rơi leng keng
    const n = level >= 3 ? 14 : level >= 2 ? 8 : 4;
    for (let i = 0; i < n; i++) { const t = tc + 0.2 + i * 0.07 + Math.random() * 0.05; tone(2400 + Math.random() * 1600, t, 0.12, 0.05, 'sine'); }
  }
  // tiếng pháo hoa nổ
  function pop() {
    if (!M.ctx || !M.cfg.enabled) return;
    const ctx = M.ctx, t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = M.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200 + Math.random() * 1500; bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    n.connect(bp); bp.connect(g); g.connect(M.fxBus); n.start(t); n.stop(t + 0.65);
  }
  function bird(t) {
    const ctx = M.ctx;
    const n = 2 + Math.floor(Math.random() * 4);
    const base = 2400 + Math.random() * 1400;
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.09 + Math.random() * 0.05);
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), tt + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.035, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.08);
      o.connect(g); g.connect(M.ambBus); o.start(tt); o.stop(tt + 0.1);
    }
  }

  // ---------- điều khiển từ game ----------
  function update(cfg, state) {
    if (!M.ctx) return;
    M.cfg = { ...M.cfg, ...(cfg || {}) };
    M.rain = !!state.rain; M.tug = !!state.tug; M.storm = !!state.storm;
    const t = M.ctx.currentTime;
    const vol = M.cfg.enabled ? M.cfg.volume : 0;
    M.master.gain.setTargetAtTime(vol, t, 0.3);
    M.ambBus.gain.setTargetAtTime(M.cfg.ambience ? 0.8 : 0, t, 0.5);
    M.rainGain.gain.setTargetAtTime(M.storm ? 0.3 : M.rain ? 0.12 : 0, t, 0.6);
    if (M.windGain) M.windGain.gain.setTargetAtTime(M.storm ? 0.55 : 0, t, M.storm ? 0.8 : 1.5);
    if (M.file) {
      if (M.cfg.enabled && M.file.paused) M.file.play().catch(() => {});
      if (!M.cfg.enabled && !M.file.paused) M.file.pause();
    }
  }
  function duck(on) {
    if (!M.ctx) return;
    M.duckGain.gain.setTargetAtTime(on ? 0.35 : 1, M.ctx.currentTime, on ? 0.08 : 0.5);
  }
  function blocked() { return !!M.ctx && M.ctx.state !== 'running' && M.cfg.enabled; }
  function resume() {
    if (!M.ctx) return;
    M.ctx.resume().then(() => { M.nextTime = Math.max(M.nextTime, M.ctx.currentTime + 0.1); }).catch(() => {});
    if (M.file && M.cfg.enabled) M.file.play().catch(() => {});
  }
  window.AoMusic = { init, update, duck, blocked, resume, thunder, pop, fanfare, _m: M };
})();
