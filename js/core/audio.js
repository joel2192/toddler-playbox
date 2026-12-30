/* audio.js — every sound in the app goes through here.

   iPad rules this file handles once, for all games:
   1. No sound until a real tap (a click, not a drag). The start button calls unlock().
   2. Recordings are fetched at load and decoded into memory at unlock, so they play instantly.
   3. iOS can suspend the audio engine (app switch, phone call); any later tap resumes it.
   4. audioSession 'playback' lets sound play even with the silent switch on (newer iPadOS).
   5. Only one "voice" (recording or speech) at a time: a new one stops the old one.
   play() and say() return a Promise that resolves when the voice has finished,
   so games can wait for it instead of guessing delays. */
(function () {
  const K = (window.Kid = window.Kid || {});
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null, master = null, nb = null, voices = [], sayTimer = null;
  const raw = {}, buf = {}, el = {};
  let live = [];

  function ensure() {
    if (!AC) return null;
    try {
      if (!ac) { ac = new AC(); master = ac.createGain(); master.gain.value = 1; master.connect(ac.destination); }
      if (ac.state !== 'running') ac.resume();
    } catch (e) {}
    return ac;
  }
  const running = () => !!ac && ac.state === 'running';

  function load(name, url) {
    try { raw[name] = fetch(url).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null); } catch (e) { raw[name] = Promise.resolve(null); }
    try { const a = new Audio(url); a.preload = 'auto'; a.setAttribute('playsinline', ''); el[name] = a; } catch (e) {}
  }
  function decode(name) {
    if (buf[name] || !ac) return Promise.resolve(buf[name] || null);
    return (raw[name] || Promise.resolve(null)).then(ab => ab ? new Promise(res => {
      try {
        const p = ac.decodeAudioData(ab.slice(0), b => { buf[name] = b; res(b); }, () => res(null));
        if (p && p.catch) p.catch(() => res(null));
      } catch (e) { res(null); }
    }) : null);
  }

  // Must be called from a click handler.
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    ensure();
    try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); } catch (e) {}
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
    Object.values(el).forEach(a => {
      try {
        a.muted = true;
        const p = a.play();
        if (p && p.then) p.then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
        else { a.pause(); a.muted = false; }
      } catch (e) { a.muted = false; }
    });
    Object.keys(raw).forEach(decode);
  }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, () => { if (ac && ac.state !== 'running') { try { ac.resume(); } catch (e) {} } }, true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') { try { ac.resume(); } catch (e) {} } });

  function stopVoice() {
    live.forEach(s => { try { s.stop(); } catch (e) {} });
    live = [];
    Object.values(el).forEach(a => { try { a.pause(); } catch (e) {} });
    clearTimeout(sayTimer);
    if (sayDone) { const f = sayDone; sayDone = null; f(); }
    try { speechSynthesis.cancel(); } catch (e) {}
  }

  // Play a loaded recording. Resolves when it ends.
  // iPhone/iPad can pause the audio engine after speech synthesis ('interrupted'), which used to
  // make the next recording (often "great" right after a spoken word) silent: wake it up first.
  function play(name) {
    stopVoice();
    if (ac && buf[name] && ac.state !== 'running') {
      return Promise.race([ac.resume().catch(() => {}), new Promise(r => setTimeout(r, 400))]).then(() => start(name));
    }
    return start(name);
  }
  function start(name) {
    return new Promise(res => {
      const done = () => res();
      if (running() && buf[name]) {
        try {
          const s = ac.createBufferSource();
          s.buffer = buf[name]; s.connect(master); s.onended = done; s.start(0); live.push(s);
          setTimeout(done, buf[name].duration * 1000 + 300);
          return;
        } catch (e) {}
      }
      const a = el[name];
      if (!a) { done(); return; }
      try { a.currentTime = 0; a.onended = done; const p = a.play(); if (p && p.catch) p.catch(done); setTimeout(done, 4000); } catch (e) { done(); }
    });
  }

  // ---- buffers made in the app (parents' recordings, see voice.js) ----
  // pcm: { rate, data: Float32Array } (mono). null removes it.
  function setPcm(name, pcm) {
    if (!pcm) { delete buf[name]; return; }
    const c = ensure(); if (!c) return;
    const b = c.createBuffer(1, pcm.data.length, pcm.rate);
    b.getChannelData(0).set(pcm.data);
    buf[name] = b;
  }
  const has = name => !!buf[name];
  const ctx = () => ensure();

  // ---- speech ----
  const loadVoices = () => { try { voices = speechSynthesis.getVoices(); } catch (e) {} };
  loadVoices();
  try { speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {}
  const norm = x => (x || '').replace('_', '-').toLowerCase();
  const pick = lang => voices.find(v => norm(v.lang) === norm(lang)) || voices.find(v => norm(v.lang).startsWith(norm(lang).slice(0, 2)));
  function speakOne(text, lang) {
    return new Promise(res => {
      let t;
      const fin = () => { clearTimeout(t); res(); };
      try {
        const u = new SpeechSynthesisUtterance(text), v = pick(lang);
        u.lang = v ? v.lang : lang; if (v) u.voice = v;
        u.rate = lang.startsWith('en') ? 0.8 : 0.9;
        u.onend = fin; u.onerror = fin;
        speechSynthesis.speak(u);
        t = setTimeout(fin, 800 + text.length * 350);
      } catch (e) { fin(); }
    });
  }
  // say([[text, lang], ...]) speaks each part in turn. Resolves when all are done.
  let sayDone = null;
  function say(parts) {
    stopVoice();
    return new Promise(res => {
      sayDone = res;                      // stopVoice() resolves it, so nothing waits forever
      sayTimer = setTimeout(async () => {
        for (const [t, l] of parts) await speakOne(t, l || 'zh-TW');
        if (sayDone === res) sayDone = null;
        res();
      }, 80);
    });
  }

  // ---- synthesised effects ----
  function noise() {
    if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(); s.buffer = nb; return s;
  }
  function env(node, t, peak, attack, release) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + release);
  }
  function ding() {
    if (!running()) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(880, t + 0.1);
    env(g, t, 0.18, 0.01, 0.32); o.connect(g).connect(master); o.start(t); o.stop(t + 0.35);
  }
  function no() {
    if (!running()) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.linearRampToValueAtTime(150, t + 0.25);
    env(g, t, 0.16, 0.01, 0.28); o.connect(g).connect(master); o.start(t); o.stop(t + 0.3);
  }
  // A soft swish while rubbing; asks as often as it likes, plays a few times a second.
  let lastScrub = 0;
  function scrub() {
    if (!running() || ac.currentTime - lastScrub < 0.14) return;
    const t = lastScrub = ac.currentTime, n = noise(), bp = ac.createBiquadFilter(), g = ac.createGain();
    bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(1500 + Math.random() * 900, t); bp.frequency.linearRampToValueAtTime(2600, t + 0.14);
    env(g, t, 0.07, 0.03, 0.16); n.connect(bp).connect(g).connect(master); n.start(t, Math.random() * 0.5); n.stop(t + 0.18);
  }
  // Three crunchy bites.
  function munch() {
    if (!running()) return;
    [0.24, 0.44, 0.66].forEach((d, i) => {
      const t = ac.currentTime + d, n = noise(), bp = ac.createBiquadFilter(), g = ac.createGain();
      bp.type = 'bandpass'; bp.Q.value = 1.6; bp.frequency.setValueAtTime(1300 - i * 180, t); bp.frequency.exponentialRampToValueAtTime(420, t + 0.1);
      env(g, t, 0.4, 0.006, 0.12); n.connect(bp).connect(g).connect(master); n.start(t, i * 0.2); n.stop(t + 0.14);
    });
  }
  // A toy put down in a wooden box; v (0–1) is how loud.
  function knock(v) { if (running()) { const t = ac.currentTime; thunk(t, 0.7 * v, 170); thunk(t + 0.13, 0.2 * v, 200); } }
  // One quiet breath of someone asleep.
  let lastSnore = -9;
  function snore() {
    if (!running() || ac.currentTime - lastSnore < 1.8) return;
    const t = lastSnore = ac.currentTime, n = noise(), lp = ac.createBiquadFilter(), g = ac.createGain();
    n.loop = true; lp.type = 'lowpass'; lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(520, t + 0.7); lp.frequency.linearRampToValueAtTime(240, t + 1.5);
    env(g, t, 0.12, 0.7, 1.5); n.connect(lp).connect(g).connect(master); n.start(t); n.stop(t + 1.6);
  }
  function thunk(t, v, f0) {
    const o = ac.createOscillator(), og = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.2);
    env(og, t, 0.9 * v, 0.008, 0.32); o.connect(og).connect(master); o.start(t); o.stop(t + 0.35);
    const n = noise(), bp = ac.createBiquadFilter(), ng = ac.createGain();
    bp.type = 'bandpass'; bp.frequency.value = f0 * 3.2; bp.Q.value = 3;
    env(ng, t, 0.5 * v, 0.004, 0.09); n.connect(bp).connect(ng).connect(master); n.start(t); n.stop(t + 0.1);
    const r = ac.createOscillator(), rg = ac.createGain();
    r.type = 'triangle'; r.frequency.value = f0 * 1.9;
    env(rg, t, 0.18 * v, 0.01, 0.22); r.connect(rg).connect(master); r.start(t); r.stop(t + 0.25);
  }
  function drop() {
    if (!running()) return;
    const t = ac.currentTime + 0.02, n = noise(), bp = ac.createBiquadFilter(), ng = ac.createGain();
    bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(1800, t); bp.frequency.exponentialRampToValueAtTime(350, t + 0.32);
    env(ng, t, 0.14, 0.06, 0.34); n.connect(bp).connect(ng).connect(master); n.start(t); n.stop(t + 0.36);
    thunk(t + 0.36, 1, 150); thunk(t + 0.56, 0.4, 175); thunk(t + 0.68, 0.15, 190);
  }

  K.audio = { load, unlock, running, play, say, stopVoice, setPcm, has, ctx, fx: { ding, no, drop, scrub, munch, knock, snore } };
})();
