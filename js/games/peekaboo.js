/* peekaboo.js — 躲貓貓: animals hide behind haystacks, bushes or snow; tap one and it jumps out.
   No right or wrong. Each game is one habitat, with the exploration map as scenery. Now and then a
   hidden animal peeps out by itself, to show there is something there. Tapping it again
   makes it duck and jump once more. Covers and habitats come from content/games.json ("peekaboo");
   the animals are those of the puzzle board with the same name. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const config = () => K.content.games.peekaboo;
  const pool = set => K.content.games.puzzle.sets[set].items;
  let lastSet = null;

  K.games.peekaboo = {
    tile() {
      const cfg = config(), k = Object.keys(cfg.sets)[0];
      return ART.svg(ART.icon(K.assets.item(pool(k)[0]), 18, -4, 64) +
        `<image href="${ART.esc(cfg.sets[k].cover)}" x="4" y="22" width="92" height="92"/>`);
    },

    voices() {
      return K.assets.items([...new Set(Object.keys(config().sets).flatMap(pool))]).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view, api) {
      const cfg = config(), item = K.assets.item;
      view.innerHTML = '<div class="pk"></div>';
      const box = view.firstElementChild;
      let st = null;      // { set, animals: [id], found: [id] }
      let run = 0;        // goes up when a newer tap takes over the voice

      function newGame() {
        const keys = Object.keys(cfg.sets);
        const set = U.shuf(keys.filter(k => k !== lastSet))[0] || keys[0];
        st = { set, animals: U.shuf(pool(set)).slice(0, cfg.count), found: [] };
        render();
      }
      function render() {
        const c = cfg.sets[st.set];
        lastSet = st.set; run++;
        U.backdrop(K.content.games.animals.sets[st.set].background);
        box.innerHTML = st.animals.map((id, i) => {
          const s = item(id), up = st.found.includes(id);
          return `<button class="pk-spot${up ? ' up' : ''}" data-id="${ART.esc(id)}" aria-label="${up ? ART.esc(s.label.zh) : '躲起來的動物'}" style="--i:${i};--base:${c.base};--rise:${c.rise}">` +
            `<span class="pk-animal">${ART.piece(s)}</span><img class="pk-cover" src="${ART.esc(c.cover)}" alt="" draggable="false"></button>`;
        }).join('');
      }

      async function tap(b) {
        const me = ++run, game = st, s = item(b.dataset.id);
        if (b.classList.contains('up')) {            // duck, then jump again
          b.classList.remove('up');
          await U.wait(230);
          if (st !== game) return;
        }
        b.classList.add('up'); b.setAttribute('aria-label', s.label.zh);
        A.fx.ding(); U.sparks(b, s.color.hex);
        if (!st.found.includes(s.id)) st.found.push(s.id);
        await V.item(s);
        if (me !== run) return;
        if (s.call && K.content.sounds[s.call]) await A.play(s.call);
        if (me !== run || st.found.length < st.animals.length) return;
        // everyone is out: a moment to look at them, then the usual ending
        await U.wait(cfg.viewMs);
        if (me !== run) return;
        U.win({ colors: st.animals.map(id => item(id).color.hex) }).then(() => { if (st === game) newGame(); });
        await U.wait(cfg.greatPauseMs);
        if (me === run) V.great();
      }
      box.addEventListener('click', e => { const b = e.target.closest('.pk-spot'); if (b) tap(b); });

      const saved = api && api.restore;
      if (saved && cfg.sets[saved.set] && saved.animals && saved.found && saved.found.length < saved.animals.length) { st = saved; render(); } else newGame();

      return { restart: newGame, state: () => st, unmount() { run++; st = null; A.stopVoice(); } };
    }
  };
})();
