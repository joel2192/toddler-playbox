/* voice.js — the words games say, and parents' own recordings of them.
   Every word has a key: 'item:<id>' (a piece, e.g. item:n1), 'color:<key>', or 'great'.
   speak(key, sound, tts) plays, in order of preference:
     1. the parent's recording for that key (made in parent mode),
     2. the recording that ships with the app (sound id from content/sounds.json),
     3. speech synthesis of tts ([[text, lang], ...]).
   A key is recorded once and used by every game that says it.
   Recordings stay on this device (IndexedDB), as mono PCM; nothing is uploaded.
   record() / trim helpers are used by parent.js. */
(function () {
  const K = window.Kid, A = K.audio;
  const DB = 'kid-voices', STORE = 'v';
  const mine = new Set();                       // keys that have a parent recording
  const slot = key => 'user:' + key;            // name of the buffer in audio.js

  // ---- storage ----
  function db() {
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  }
  function tx(mode, fn) {
    return db().then(d => new Promise((res, rej) => {
      const t = d.transaction(STORE, mode), s = t.objectStore(STORE), out = fn(s);
      t.oncomplete = () => res(out && out.result);
      t.onerror = () => rej(t.error);
    }));
  }

  // Load all recordings into audio buffers. Call after audio is unlocked.
  function init() {
    return tx('readonly', s => s.getAllKeys())
      .then(keys => Promise.all((keys || []).map(k => tx('readonly', s => s.get(k)).then(pcm => {
        if (pcm && pcm.data) { A.setPcm(slot(k), pcm); mine.add(k); }
      })))).catch(() => {});
  }
  function save(key, pcm) {
    A.setPcm(slot(key), pcm); mine.add(key);
    return tx('readwrite', s => s.put(pcm, key)).catch(() => {});
  }
  function remove(key) {
    A.setPcm(slot(key), null); mine.delete(key);
    return tx('readwrite', s => s.delete(key)).catch(() => {});
  }

  // ---- playing ----
  function speak(key, sound, tts) {
    if (mine.has(key) && A.has(slot(key))) return A.play(slot(key));
    if (sound && K.content.sounds[sound]) return A.play(sound);
    return tts && tts.length ? A.say(tts) : Promise.resolve();
  }
  // Where a key's sound comes from now: 'mine' | 'app' | 'tts'
  const source = (key, sound) => mine.has(key) ? 'mine' : sound && K.content.sounds[sound] ? 'app' : 'tts';

  // Shortcuts used by games
  const item = (s, tts) => speak('item:' + s.id, s.sound, tts || [[s.label.zh, 'zh-TW']]);
  const great = () => speak('great', 'great', [['好棒', 'zh-TW']]);

  // ---- recording (parent mode) ----
  // start() asks for the microphone and returns { level(), stop() }.
  // stop() resolves to trimmed, evened-out mono PCM, or null if nothing was heard.
  async function record() {
    const ac = A.ctx();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const src = ac.createMediaStreamSource(stream), an = ac.createAnalyser();
    an.fftSize = 512; src.connect(an);
    const chunks = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.start();
    const tmp = new Uint8Array(an.fftSize);
    const level = () => {
      an.getByteTimeDomainData(tmp);
      let m = 0; for (let i = 0; i < tmp.length; i++) m = Math.max(m, Math.abs(tmp[i] - 128));
      return Math.min(1, m / 90);
    };
    const stop = () => new Promise(res => {
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        try { src.disconnect(); } catch (e) {}
        try {
          const ab = await new Blob(chunks, { type: rec.mimeType }).arrayBuffer();
          const b = await new Promise((ok, bad) => { const p = ac.decodeAudioData(ab, ok, bad); if (p && p.catch) p.catch(bad); });
          res(tidy(b));
        } catch (e) { res(null); }
      };
      rec.stop();
    });
    return { level, stop };
  }

  // Mix to mono, cut silence at both ends (keeping a little air), and bring the peak to 0.9.
  function tidy(b) {
    const n = b.length, data = new Float32Array(n);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) data[i] += d[i] / b.numberOfChannels; }
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak < 0.02) return null;                                   // only silence
    const th = peak * 0.12, pad = Math.round(b.sampleRate * 0.06);
    let a = 0, z = n - 1;
    while (a < n && Math.abs(data[a]) < th) a++;
    while (z > a && Math.abs(data[z]) < th) z--;
    a = Math.max(0, a - pad); z = Math.min(n, z + pad * 3);
    const out = data.slice(a, z), g = 0.9 / peak;
    for (let i = 0; i < out.length; i++) out[i] *= g;
    const fade = Math.min(out.length >> 2, Math.round(b.sampleRate * 0.01));   // no clicks at the cut
    for (let i = 0; i < fade; i++) { out[i] *= i / fade; out[out.length - 1 - i] *= i / fade; }
    return { rate: b.sampleRate, data: out };
  }
  const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

  K.voice = { init, speak, item, great, source, save, remove, has: k => mine.has(k), record, canRecord, tidy };
})();
