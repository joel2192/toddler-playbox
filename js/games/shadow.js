/* shadow.js — 影子配對: drag each animal onto its own shadow.
   Each round picks a few animals (perRound) from the list in content/games.json
   ("shadow"); their dark silhouettes wait on the board, the animals in the tray.
   The right shadow takes the animal and says its name; a wrong one shakes it back.
   Silhouettes are made from the pictures' outlines by Kid.art.shadow(). */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;

  K.games.shadow = {
    tile() {
      const it = K.assets.items(K.content.games.shadow.items);
      return ART.svg(
        '<rect x="6" y="14" width="88" height="76" rx="14" fill="#e6dccb"/><rect x="6" y="10" width="88" height="76" rx="14" fill="#f8f3ea"/>' +
        ART.icon(it[0], 12, 22, 40, { shadow: true }) + ART.icon(it[0], 50, 40, 42));
    },

    voices() {
      return K.assets.items(K.content.games.shadow.items).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view, api) {
      const cfg = K.content.games.shadow;
      view.innerHTML = '<div class="sh-board"></div><div class="tray sh-tray"></div>';
      const board = view.querySelector('.sh-board'), tray = view.querySelector('.sh-tray');
      let st = null;

      function newGame() {
        const ids = U.shuf(cfg.items).slice(0, cfg.perRound);
        st = { spots: U.shuf(ids), tray: U.shuf(ids), placed: [] };
        render();
      }
      const pieceHTML = (s, attrs = '') => `<div class="piece" ${attrs} role="img" aria-label="${ART.esc(s.label.zh)}">${ART.piece(s)}</div>`;
      function render() {
        board.style.setProperty('--n', st.spots.length);
        board.innerHTML = st.spots.map(id => {
          const s = K.assets.item(id);
          return `<div class="sh-spot" data-id="${id}" aria-label="${ART.esc(s.label.zh)}的影子">${ART.shadow(s)}${st.placed.includes(id) ? pieceHTML(s) : ''}</div>`;
        }).join('');
        tray.style.setProperty('--n', st.tray.length);
        tray.innerHTML = st.tray.map(id => `<div class="slot">${st.placed.includes(id) ? '' : pieceHTML(K.assets.item(id), `data-id="${id}"`)}</div>`).join('');
      }

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          const s = K.assets.item(p.dataset.id);
          const h = K.hit(board.querySelectorAll('.sh-spot'), info.cx, info.cy);
          if (!h) return false;
          if (h.dataset.id !== s.id || st.placed.includes(s.id)) { A.fx.no(); return 'shake'; }
          st.placed.push(s.id);
          p.remove();
          h.insertAdjacentHTML('beforeend', pieceHTML(s));
          h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit');
          A.fx.ding(); U.sparks(h, s.color.hex);
          const said = V.item(s);
          if (st.placed.length === st.spots.length) {
            const game = st;
            const choice = U.win({ colors: st.spots.map(id => K.assets.item(id).color.hex) });
            said.then(() => U.wait(cfg.greatPauseMs)).then(() => { if (st === game) V.great(); });
            choice.then(() => { if (st === game) newGame(); });
          }
          return true;
        }
      });

      const saved = api.restore;
      if (saved && saved.spots && saved.placed && saved.placed.length < saved.spots.length) { st = saved; render(); } else newGame();

      return { restart: newGame, state: () => st, unmount: stopDrag };
    }
  };
})();
