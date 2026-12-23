/* puzzle.js — 形狀拼板: put each piece back into its recess on the board.
   Which sets exist, their items and how each set gives feedback all come
   from content/games.json ("puzzle"). This file only holds the rules. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui;

  K.games.puzzle = {
    tile() {
      const C = K.content.theme.colors, v = ART.vec;
      return ART.svg(
        '<rect x="6" y="14" width="88" height="76" rx="14" fill="#e6dccb"/><rect x="6" y="10" width="88" height="76" rx="14" fill="#f8f3ea"/>' +
        ART.nest(v.recess({ shape: 'star' }), 12, 14, 36) + ART.nest(v.recess({ shape: 'tri' }), 52, 14, 36) +
        ART.nest(v.recess({ shape: 'heart' }), 52, 48, 36) + ART.nest(v.solid({ shape: 'circle' }, C.red.hex, { knob: true }), 12, 48, 36)
      );
    },

    mount(view, api) {
      const cfg = K.content.games.puzzle;
      const setItems = key => K.assets.items(cfg.sets[key].items);
      const knob = { knob: !!cfg.knob };

      view.innerHTML = '<div class="pz-board"></div><div class="tray"></div>';
      const board = view.querySelector('.pz-board'), tray = view.querySelector('.tray');
      let st = null;

      // One button per set; its icon is the first item of that set.
      api.tools.innerHTML = cfg.setOrder.map(k =>
        `<button class="ib" data-mode="${k}" aria-label="${ART.esc(cfg.sets[k].label)}" aria-pressed="false"><span class="ib-art">${ART.piece(setItems(k)[0])}</span></button>`
      ).join('');
      const onTool = e => { const b = e.target.closest('[data-mode]'); if (b) newGame(b.dataset.mode); };
      api.tools.addEventListener('click', onTool);
      api.again.hidden = false;

      const label = s => `${s.color.zh}的${s.label.zh}`;
      const pieceHTML = (s, attrs = '') => `<div class="piece" ${attrs} role="img" aria-label="${ART.esc(label(s))}">${ART.piece(s, knob)}</div>`;

      function newGame(mode) {
        const ids = cfg.sets[mode].items;
        st = { mode, holes: U.shuf(ids), tray: U.shuf(ids), placed: [] };
        render();
      }
      function render() {
        api.tools.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === st.mode));
        board.innerHTML = st.holes.map(id => {
          const s = K.assets.item(id);
          return `<div class="pz-hole" data-id="${id}" aria-label="${ART.esc(s.label.zh)}的洞">${ART.recess(s)}${st.placed.includes(id) ? pieceHTML(s) : ''}</div>`;
        }).join('');
        tray.innerHTML = st.tray.map(id => `<div class="slot">${st.placed.includes(id) ? '' : pieceHTML(K.assets.item(id), `data-id="${id}"`)}</div>`).join('');
      }

      // Returns a Promise that resolves when the voice has finished.
      function feedback(s) {
        switch (cfg.sets[st.mode].feedback) {
          case 'sound': return s.sound ? A.play(s.sound) : A.say([[s.label.zh, 'zh-TW']]);
          case 'say-en': return A.say([[s.label.en, 'en-US']]);
          default: return A.say([[label(s), 'zh-TW'], [`${s.color.en} ${s.label.en}`, 'en-US']]);
        }
      }
      async function finish(said) {
        const game = st;
        const choice = U.win({ next: true, colors: setItems(st.mode).map(s => s.color.hex) });
        said.then(() => U.wait(cfg.greatPauseMs)).then(() => { if (st === game) A.play('great'); });
        const r = await choice;
        if (st !== game) return;
        const order = cfg.setOrder;
        newGame(r === 'next' ? order[(order.indexOf(st.mode) + 1) % order.length] : st.mode);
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
      else newGame(cfg.defaultSet);

      return {
        restart: () => newGame(st.mode),
        state: () => st,
        unmount() { stopDrag(); api.tools.removeEventListener('click', onTool); }
      };
    }
  };
})();
