/* peekaboo.js — 躲貓貓: a field of bushes and haystacks; a few animals hide behind some of them with a
   part of the body sticking out. Tapping that part makes the animal run out; tapping a cover only
   rustles it. Most covers have nobody behind them, so the child has to look.
   How far an animal sticks out is worked out from the outlines of the two pictures, so that about
   the same share of it (cfg.show) can be seen whatever the animal and the cover.
   Numbers, covers ("props") and habitats come from content/games.json ("peekaboo"); the animals are
   those of the puzzle board with the same name. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const config = () => K.content.games.peekaboo;
  const pool = set => K.content.games.puzzle.sets[set].items;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastSet = null;

  // Everything below is in units of one hiding place (the cover picture is 1 x 1).
  const N = 64, SIZE = 0.78, LEFT = 0.11, TOP = 0.72;      // animal box, same numbers as .pk-animal
  const masks = {};
  // The outline of a picture as N x N true/false cells.
  function mask(src) {
    return masks[src] || (masks[src] = new Promise(res => {
      const im = new Image();
      im.onerror = () => { delete masks[src]; res(null); };
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = N;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(im, 0, 0, N, N);
        const d = x.getImageData(0, 0, N, N).data, m = new Uint8Array(N * N);
        for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0;
        res(m);
      };
      im.src = src;
    }));
  }
  // What can be seen of the animal when it is moved by (dx, dy): the share, and the box around it.
  function seen(am, cm, base, flip, dx, dy) {
    let all = 0, vis = 0, x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (!am[j * N + i]) continue;
      all++;
      const x = LEFT + (i + 0.5) / N * SIZE + dx, y = base - TOP + (j + 0.5) / N * SIZE + dy;
      let u = Math.floor(x * N); const v = Math.floor(y * N);
      if (flip < 0) u = N - 1 - u;
      if (u >= 0 && u < N && v >= 0 && v < N && cm[v * N + u]) continue;
      vis++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { share: vis / (all || 1), box: [x0, y0, x1, y1] };
  }
  const DIR = { left: [-1, 0], right: [1, 0], top: [0, -1] };
  function hide(am, cm, base, flip, dir, show) {
    const [ux, uy] = DIR[dir];
    let k = 0.1, s = null;
    if (am && cm) for (; k < 0.8; k += 0.02) { s = seen(am, cm, base, flip, ux * k, uy * k); if (s.share >= show) break; }
    if (!s) return { dx: ux * 0.45, dy: uy * 0.45, box: [0, 0, 1, 1] };
    return { dx: ux * k, dy: uy * k, box: s.box };
  }

  K.games.peekaboo = {
    tile() {
      const cfg = config(), k = Object.keys(cfg.sets)[0];
      return ART.svg(ART.icon(K.assets.item(pool(k)[0]), 36, 4, 62) +
        `<image href="${ART.esc(cfg.props[cfg.sets[k][0]].src)}" x="-6" y="12" width="84" height="84"/>`);
    },

    voices() {
      return K.assets.items([...new Set(Object.keys(config().sets).flatMap(pool))]).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view, api) {
      const cfg = config(), item = K.assets.item;
      view.innerHTML = '<div class="pk wait"></div>';
      const field = view.firstElementChild;
      let st = null;      // { set, spots: [{ x, y, prop, flip, id?, dir? }], found: [id] }
      let run = 0;        // goes up when a newer tap takes over the voice

      // Two places a row, rows shifted sideways so they do not form a grid.
      function places(n) {
        const rows = Math.ceil(n / 2), shift = [0, 0.07, -0.02, 0.05], j = () => (Math.random() - 0.5) * 0.03;
        return Array.from({ length: n }, (_, i) => {
          const r = Math.floor(i / 2);
          return { x: (i % 2 ? 0.72 : 0.24) + shift[r % 4] + j(), y: 0.23 + (rows > 1 ? r / (rows - 1) : 0) * 0.74 + j() * 0.6 };
        });
      }
      function newGame() {
        const keys = Object.keys(cfg.sets);
        const set = U.shuf(keys.filter(k => k !== lastSet))[0] || keys[0];
        const spots = places(cfg.covers).map(p => ({ ...p, prop: U.shuf(cfg.sets[set])[0], flip: Math.random() < 0.5 ? -1 : 1 }));
        const who = U.shuf(pool(set));
        U.shuf(spots.map((_, i) => i)).slice(0, cfg.animals).forEach((i, k) => {
          const mate = spots[i ^ 1], side = i % 2 ? 'left' : 'right';      // sideways only towards the middle, where there is room
          spots[i].id = who[k];
          spots[i].dir = mate && mate.id ? 'top' : U.shuf([side, side, 'top'])[0];
        });
        st = { set, spots, found: [] };
        render();
      }

      async function render() {
        const game = st;
        lastSet = st.set; run++;
        U.backdrop(K.content.games.animals.sets[st.set].background);
        field.classList.add('wait');
        const pos = await Promise.all(st.spots.map(async s => {
          const p = cfg.props[s.prop], cm = await mask(p.src);
          return s.id ? hide(await mask(item(s.id).art.src), cm, p.base, s.flip, s.dir, cfg.show) : null;
        }));
        if (st !== game) return;
        const pct = v => (v * 100).toFixed(1) + '%', PAD = 0.07;
        field.innerHTML = st.spots.map((s, i) => {
          const p = cfg.props[s.prop], h = pos[i], out = s.id && st.found.includes(s.id);
          const b = h && h.box;
          return `<div class="pk-spot${s.id ? ' has' : ''}${out ? ' out front' : ''}" style="--x:${s.x};--y:${s.y};--base:${p.base};--flip:${s.flip};--z:${Math.floor(i / 2) * 2 + (s.id ? 2 : 1)};--d:${(1 + i * 0.7).toFixed(1)}s">` +
            (s.id ? `<div class="pk-animal" style="--dx:${out ? '0%' : pct(h.dx / SIZE)};--dy:${out ? '0%' : pct(h.dy / SIZE)}"><div>${ART.piece(item(s.id))}</div></div>` : '') +
            `<button class="pk-cover" aria-label="草叢"><img src="${ART.esc(p.src)}" alt="" draggable="false"></button>` +
            (s.id ? `<button class="pk-body" data-id="${ART.esc(s.id)}" data-i="${i}" aria-label="${out ? ART.esc(item(s.id).label.zh) : '露出來的身體'}" style="left:${pct(b[0] - PAD)};top:${pct(b[1] - PAD)};width:${pct(b[2] - b[0] + PAD * 2)};height:${pct(b[3] - b[1] + PAD * 2)}"></button>` : '') + '</div>';
        }).join('');
        // Shown only when every cover is painted; otherwise animals would stand there uncovered for a moment.
        await Promise.all([...field.querySelectorAll('img')].map(im => (im.decode ? im.decode() : Promise.resolve()).catch(() => {})));
        if (st === game) field.classList.remove('wait');
      }

      // Runs out from behind on its own side, then comes to stand in front of the cover.
      function runOut(spot, s) {
        const el = spot.querySelector('.pk-animal'), [ux, uy] = DIR[s.dir];
        const from = `translate(${el.style.getPropertyValue('--dx')},${el.style.getPropertyValue('--dy')})`;
        spot.classList.add('out');
        el.style.setProperty('--dx', '0%'); el.style.setProperty('--dy', '0%');
        const end = 'translate(0%,2%) scale(1.22)';
        const land = () => { spot.classList.add('front'); el.style.transform = end; };
        if (reduce()) { land(); return; }
        const far = (k, hop) => `translate(${ux * k}%,${uy * k - hop}%) scale(1.08)`;
        el.animate([{ transform: from }, { transform: far(70, 14), offset: 0.3 }, { transform: far(92, 0), offset: 0.5 }], { duration: 640, easing: 'ease-out', fill: 'forwards' });
        setTimeout(() => {
          land();
          el.getAnimations().forEach(a => a.cancel());
          el.animate([{ transform: far(92, 0) }, { transform: `translate(${ux * 45}%,${uy * 40 - 26}%) scale(1.2)`, offset: 0.45 }, { transform: end, offset: 0.8 }, { transform: 'translate(0%,2%) scale(1.27,1.15)', offset: 0.9 }, { transform: end }], { duration: 560, easing: 'ease-in-out' });
        }, 320);
      }
      const hop = el => el.animate([{ transform: el.style.transform }, { transform: 'translate(0%,-14%) scale(1.26)' }, { transform: el.style.transform }], { duration: 420, easing: 'ease-out' });

      async function tap(b) {
        const me = ++run, game = st, s = item(b.dataset.id), spot = b.closest('.pk-spot');
        if (spot.classList.contains('out')) { if (!reduce()) hop(spot.querySelector('.pk-animal')); }
        else { runOut(spot, st.spots[+b.dataset.i]); st.found.push(s.id); b.setAttribute('aria-label', s.label.zh); }
        A.fx.ding(); U.sparks(spot, s.color.hex);
        await V.item(s);
        if (me !== run) return;
        if (s.call && K.content.sounds[s.call]) await A.play(s.call);
        const total = st ? st.spots.filter(x => x.id).length : 0;
        if (me !== run || st.found.length < total) return;
        // everyone is out: a moment to look at them, then the usual ending
        await U.wait(cfg.viewMs);
        if (me !== run) return;
        U.win({ colors: st.found.map(id => item(id).color.hex) }).then(() => { if (st === game) newGame(); });
        await U.wait(cfg.greatPauseMs);
        if (me === run) V.great();
      }
      field.addEventListener('click', e => {
        const b = e.target.closest('.pk-body'), c = e.target.closest('.pk-cover');
        if (b) tap(b);
        else if (c) { A.fx.scrub(); c.classList.remove('rustle'); void c.offsetWidth; c.classList.add('rustle'); }
      });

      const saved = api && api.restore;
      if (saved && cfg.sets[saved.set] && saved.spots && saved.found && saved.found.length < saved.spots.filter(x => x.id).length) { st = saved; render(); } else newGame();

      return { restart: newGame, state: () => st, unmount() { run++; st = null; A.stopVoice(); } };
    }
  };
})();
