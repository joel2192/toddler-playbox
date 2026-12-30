/* puzzle.js — 形狀拼板: put each piece back into its recess on the board.
   Which sets exist, their items and how each set gives feedback all come
   from content/games.json ("puzzle"). This file only holds the rules. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;

  // What speech says for a piece when there is no recording, by the board's feedback setting.
  // label.say is how speech should read it (e.g. "bee" for B, so it doesn't say "capital B").
  const en = s => s.label.say || s.label.en;
  function tts(s, feedback) {
    switch (feedback) {
      case 'say-en': return [[en(s), 'en-US']];
      case 'say-zh-en': return [[s.label.zh, 'zh-TW'], [en(s), 'en-US']];
      case 'say-color-zh-en': return [[`${s.color.zh}的${s.label.zh}`, 'zh-TW'], [`${s.color.en} ${s.label.en}`, 'en-US']];
      default: return [[s.label.zh, 'zh-TW']];
    }
  }

  K.games.puzzle = {
    tile() {
      const C = K.content.theme.colors, v = ART.vec;
      return ART.svg(
        '<rect x="6" y="14" width="88" height="76" rx="14" fill="var(--edge)"/><rect x="6" y="10" width="88" height="76" rx="14" fill="var(--surface)"/>' +
        ART.nest(v.recess({ shape: 'star' }), 12, 14, 36) + ART.nest(v.recess({ shape: 'tri' }), 52, 14, 36) +
        ART.nest(v.recess({ shape: 'heart' }), 52, 48, 36) + ART.nest(v.solid({ shape: 'circle' }, C.red.hex, { knob: K.content.games.puzzle.knob }), 12, 48, 36)
      );
    },

    // Second level on the home screen: one choice per board, shown by its first three pieces.
    choices() {
      const cfg = K.content.games.puzzle;
      return cfg.setOrder.map(k => ({
        id: k, label: cfg.sets[k].label || k, item: K.assets.item(cfg.sets[k].items[0]),
        icon: cfg.sets[k].items.slice(0, 3).map(id => `<span>${ART.piece(K.assets.item(id))}</span>`).join('')
      }));
    },

    // For parent mode: every word this game says.
    voices() {
      const cfg = K.content.games.puzzle;
      return cfg.setOrder.flatMap(k => K.assets.items(cfg.sets[k].items).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: tts(s, cfg.sets[k].feedback) })));
    },

    mount(view, api) {
      const cfg = K.content.games.puzzle;
      const setItems = key => K.assets.items(cfg.sets[key].items);
      const knob = { knob: !!cfg.knob };

      view.innerHTML = '<div class="pz-board"></div><div class="tray"></div>';
      const board = view.querySelector('.pz-board'), tray = view.querySelector('.tray');
      let st = null;


      // screen-reader name of a piece (pictures already have their own colours)
      const label = s => (s.art && s.art.type === 'image' ? s.label.zh : `${s.color.zh}的${s.label.zh}`);
      const pieceHTML = (s, attrs = '') => `<div class="piece" ${attrs} role="img" aria-label="${ART.esc(label(s))}">${ART.piece(s, knob)}</div>`;

      function newGame(mode) {
        // a board marked "rotate" may list more pieces than fit: each round takes a random perBoard of them
        const set = cfg.sets[mode];
        const ids = set.rotate ? U.shuf(set.items).slice(0, cfg.perBoard) : set.items;
        U.backdrop(set.background || null);   // a board may bring its own scenery (content: sets.*.background)
        st = { mode, holes: U.shuf(ids), tray: U.shuf(ids), placed: [] };
        render();
      }
      function render() {
        board.dataset.set = st.mode;
        board.innerHTML = st.holes.map(id => {
          const s = K.assets.item(id);
          return `<div class="pz-hole" data-id="${id}" aria-label="${ART.esc(s.label.zh)}的洞">${ART.recess(s)}${st.placed.includes(id) ? pieceHTML(s) : ''}</div>`;
        }).join('');
        tray.innerHTML = st.tray.map(id => `<div class="slot">${st.placed.includes(id) ? '' : pieceHTML(K.assets.item(id), `data-id="${id}"`)}</div>`).join('');
      }

      // Each piece says its word: the parent's recording, the app's recording, or speech.
      // Returns a Promise that resolves when the voice has finished.
      const feedback = s => V.item(s, tts(s, cfg.sets[st.mode].feedback));
      async function finish(said) {
        const game = st;
        const choice = U.win({ colors: setItems(st.mode).map(s => s.color.hex) });
        said.then(() => U.wait(cfg.greatPauseMs)).then(() => { if (st === game) V.great(); });
        await choice;
        if (st !== game) return;
        newGame(st.mode);
      }

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          const s = K.assets.item(p.dataset.id);
          const h = K.hit(board.querySelectorAll('.pz-hole'), info.cx, info.cy);
          if (!h) return false;
          if (h.dataset.id !== s.id || st.placed.includes(s.id)) { A.fx.no(); return 'shake'; }
          st.placed.push(s.id);
          p.remove();
          h.insertAdjacentHTML('beforeend', pieceHTML(s));
          h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit');
          A.fx.ding(); U.sparks(h, s.color.hex);
          const said = feedback(s);
          if (st.placed.length === st.holes.length) finish(said);
          return true;
        }
      });

      const saved = api.restore;
      if (saved && cfg.sets[saved.mode] && saved.holes && saved.placed && saved.placed.length < saved.holes.length) { st = saved; render(); }
      else newGame(cfg.sets[api.mode] ? api.mode : cfg.defaultSet);

      return {
        restart: () => newGame(st.mode),
        state: () => st,
        unmount() { stopDrag(); }
      };
    }
  };
})();
