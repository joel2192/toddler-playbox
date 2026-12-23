/* puzzle.js — 形狀拼板: put each piece back into its recess on the board.
   Three sets: shapes, letters A–F, numbers 1–6. */
(function () {
  const K = window.Kid, D = K.draw, A = K.audio, U = K.ui;
  const SETS = { shape: D.SHAPES, abc: D.LETTERS, num: D.NUMBERS };
  const ORDER = ['shape', 'abc', 'num'];
  const ALL = [...D.SHAPES, ...D.LETTERS, ...D.NUMBERS];
  const byId = id => ALL.find(s => s.id === id);
  const MODE_ICON = {
    shape: D.svg(D.nest(D.solid(D.SHAPES[0]), 0, 30, 56) + D.nest(D.solid(D.SHAPES[2]), 44, 0, 56), 'width="40" height="40"'),
    abc: D.svg(D.solid(D.LETTERS[0]), 'width="38" height="38"'),
    num: D.svg(D.solid(D.NUMBERS[0]), 'width="38" height="38"')
  };
  const MODE_LABEL = { shape: '形狀', abc: '字母', num: '數字' };

  K.games.puzzle = {
    label: '形狀拼板',
    tile: () => D.svg(
      '<rect x="6" y="14" width="88" height="76" rx="14" fill="#e6dccb"/><rect x="6" y="10" width="88" height="76" rx="14" fill="#f8f3ea"/>' +
      D.nest(D.recess(D.SHAPES[3]), 12, 14, 36) + D.nest(D.recess(D.SHAPES[2]), 52, 14, 36) +
      D.nest(D.recess(D.SHAPES[4]), 52, 48, 36) + D.nest(D.solid(D.SHAPES[0], { knob: true }), 12, 48, 36)
    ),

    mount(view, api) {
      view.innerHTML = '<div class="pz-board"></div><div class="tray"></div>';
      const board = view.querySelector('.pz-board'), tray = view.querySelector('.tray');
      let st = null;

      api.tools.innerHTML = ORDER.map(m => `<button class="ib" data-mode="${m}" aria-label="${MODE_LABEL[m]}" aria-pressed="false">${MODE_ICON[m]}</button>`).join('');
      const onTool = e => { const b = e.target.closest('[data-mode]'); if (b) newGame(b.dataset.mode); };
      api.tools.addEventListener('click', onTool);
      api.again.hidden = false;

      const label = s => `${s.color}的${s.name}`;
      const pieceHTML = (s, attrs = '') => `<div class="piece" ${attrs} role="img" aria-label="${label(s)}">${D.svg(D.solid(s, { knob: true }))}</div>`;

      function newGame(mode) {
        const ids = SETS[mode].map(s => s.id);
        st = { mode, holes: U.shuf(ids), tray: U.shuf(ids), placed: [] };
        render();
      }
      function render() {
        api.tools.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === st.mode));
        board.innerHTML = st.holes.map(id => {
          const s = byId(id);
          return `<div class="pz-hole" data-id="${id}" aria-label="${s.name}的洞">${D.svg(D.recess(s))}${st.placed.includes(id) ? pieceHTML(s) : ''}</div>`;
        }).join('');
        tray.innerHTML = st.tray.map(id => `<div class="slot">${st.placed.includes(id) ? '' : pieceHTML(byId(id), `data-id="${id}"`)}</div>`).join('');
      }

      function feedback(s) {
        if (st.mode === 'num') return A.play(s.rec);
        if (st.mode === 'abc') return A.say([[s.ch, 'en-US']]);
        return A.say([[label(s), 'zh-TW'], [`${s.ce} ${s.en}`, 'en-US']]);
      }
      async function finish(said) {
        const game = st;
        const choice = U.win({ next: true, colors: SETS[st.mode].map(s => s.c) });
        said.then(() => U.wait(1000)).then(() => { if (st === game) A.play('great'); });
        const r = await choice;
        if (st !== game) return;
        newGame(r === 'next' ? ORDER[(ORDER.indexOf(st.mode) + 1) % ORDER.length] : st.mode);
      }

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          const s = byId(p.dataset.id);
          const h = K.hit(board.querySelectorAll('.pz-hole'), info.cx, info.cy);
          if (!h) return false;
          if (h.dataset.id !== s.id || st.placed.includes(s.id)) { A.fx.no(); return 'shake'; }
          st.placed.push(s.id);
          p.remove();
          h.insertAdjacentHTML('beforeend', pieceHTML(s));
          h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit');
          A.fx.ding(); U.sparks(h, s.c);
          const said = feedback(s);
          if (st.placed.length === st.holes.length) finish(said);
          return true;
        }
      });

      const saved = api.restore;
      if (saved && SETS[saved.mode] && saved.holes && saved.placed && saved.placed.length < saved.holes.length) { st = saved; render(); }
      else newGame('num');

      return {
        restart: () => newGame(st.mode),
        state: () => st,
        unmount() { stopDrag(); api.tools.removeEventListener('click', onTool); }
      };
    }
  };
})();
