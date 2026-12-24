/* numbers.js — 數字按按看: tap a card to hear its recording; dots light up to count.
   Items come from content/games.json ("numbers"); each item's "count" sets the dots. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui;

  K.games.numbers = {
    tile() {
      const C = K.content.theme.colors, v = ART.vec;
      return ART.svg(
        ART.nest(v.solid({ text: '1' }, C.red.hex), 0, 26, 38) +
        ART.nest(v.solid({ text: '2' }, C.orange.hex), 31, 26, 38) +
        ART.nest(v.solid({ text: '3' }, C.yellow.hex), 62, 26, 38)
      );
    },

    voices() {
      return K.assets.items(K.content.games.numbers.items).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: K.art.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view) {
      const items = K.assets.items(K.content.games.numbers.items);
      view.innerHTML = `<div class="nb-grid">${items.map(s =>
        `<button class="nb" data-id="${s.id}" aria-label="${ART.esc(s.label.zh)}"><span class="nb-art">${ART.piece(s)}</span><span class="dots">${'<i></i>'.repeat(s.count || 0)}</span></button>`
      ).join('')}</div>`;
      const grid = view.firstElementChild;
      let timers = [], fast = null;

      function go(b) {
        const s = K.assets.item(b.dataset.id);
        K.voice.item(s);
        timers.forEach(clearTimeout); timers = [];
        grid.querySelectorAll('.nb').forEach(x => { x.classList.remove('go'); x.querySelectorAll('i').forEach(i => { i.classList.remove('on'); i.style.background = ''; }); });
        void b.offsetWidth; b.classList.add('go'); U.sparks(b, s.color.hex);
        const dots = [...b.querySelectorAll('i')];
        dots.forEach((x, i) => timers.push(setTimeout(() => { x.classList.add('on'); x.style.background = s.color.hex; }, 700 + i * 380)));
        timers.push(setTimeout(() => { b.classList.remove('go'); dots.forEach(x => { x.classList.remove('on'); x.style.background = ''; }); }, 700 + dots.length * 380 + 1600));
      }
      // Once sound is on, react on touch-down for speed; otherwise wait for the click (which iPad allows to start sound).
      grid.addEventListener('pointerdown', e => { const b = e.target.closest('.nb'); if (b && A.running()) { fast = b; go(b); } });
      grid.addEventListener('click', e => { const b = e.target.closest('.nb'); if (!b) return; if (fast === b) { fast = null; return; } fast = null; go(b); });

      return { unmount() { timers.forEach(clearTimeout); } };
    }
  };
})();
