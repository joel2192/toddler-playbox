/* voice.js — the words games say, and parents' own recordings of them.
   Every word has a key: 'item:<id>' (a piece, e.g. item:n1), 'color:<key>',
   'size:<thing>-<n>' (big / middle / small bowl…), 'call:<id>' (the sound an animal makes), or 'great'.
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
  // An animal's call: a recording if there is one ("call" in items.json), else the word for it ("cry").
  const cry = s => (s.cry ? [[s.cry, 'zh-TW']] : null);
  const call = s => speak('call:' + s.id, s.call, cry(s));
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

  // ---- export: every parent recording as a WAV file, plus a ZIP of them all ----
  // File names come from the keys: item:n1 → item-n1.wav, color:red → color-red.wav, great → great.wav.
  function wav(pcm) {
    const n = pcm.data.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, pcm.rate, true); v.setUint32(28, pcm.rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm.data[i])) * 0x7fff, true);
    return new Uint8Array(buf);
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  // a plain (stored, not compressed) ZIP: enough for a handful of WAV files
  function zip(files) {
    const enc = new TextEncoder(), parts = [], dir = [];
    let off = 0;
    files.forEach(f => {
      const name = enc.encode(f.name), crc = crc32(f.data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true);
      h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, f.data);
      const d = new DataView(new ArrayBuffer(46));
      d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint32(16, crc, true);
      d.setUint32(20, f.data.length, true); d.setUint32(24, f.data.length, true); d.setUint16(28, name.length, true); d.setUint32(42, off, true);
      dir.push(new Uint8Array(d.buffer), name);
      off += 30 + name.length + f.data.length;
    });
    const size = dir.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, size, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...dir, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }
  async function exportAll() {
    const keys = [...mine].sort();
    const files = (await Promise.all(keys.map(k => tx('readonly', s => s.get(k)).then(pcm =>
      pcm ? { name: k.replace(/[^a-z0-9-]+/gi, '-') + '.wav', data: wav(pcm) } : null)))).filter(Boolean);
    return { files, zip: files.length ? zip(files) : null };
  }

  K.voice = { init, speak, item, call, cry, great, source, save, remove, has: k => mine.has(k), count: () => mine.size, record, canRecord, tidy, exportAll };
})();
