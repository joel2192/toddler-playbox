/* numbers.js — 數字按按看: tap a number to hear your own recording of it. */
(function () {
  const K = window.Kid, D = K.draw, A = K.audio, U = K.ui;

  K.games.numbers = {
    label: '數字按按看',
    tile: () => D.svg(D.nest(D.solid(D.NUMBERS[0]), 0, 26, 38) + D.nest(D.solid(D.NUMBERS[1]), 31, 26, 38) + D.nest(D.solid(D.NUMBERS[2]), 62, 26, 38)),

    mount(view) {
      view.innerHTML = `<div class="nb-grid">${D.NUMBERS.map(s => `<button class="nb" data-n="${s.ch}" aria-label="${s.ch}">${D.svg(D.solid(s))}<span class="dots">${'<i></i>'.repeat(+s.ch)}</span></button>`).join('')}</div>`;
      const grid = view.firstElementChild;
      let timers = [], fast = null;

      function go(b) {
        const s = D.NUMBERS[b.dataset.n - 1];
        A.play(s.rec);
        timers.forEach(clearTimeout); timers = [];
        grid.querySelectorAll('.nb').forEach(x => { x.classList.remove('go'); x.querySelectorAll('i').forEach(i => { i.classList.remove('on'); i.style.background = ''; }); });
        void b.offsetWidth; b.classList.add('go'); U.sparks(b, s.c);
        const dots = [...b.querySelectorAll('i')];
        dots.forEach((x, i) => timers.push(setTimeout(() => { x.classList.add('on'); x.style.background = s.c; }, 700 + i * 380)));
        timers.push(setTimeout(() => { b.classList.remove('go'); dots.forEach(x => { x.classList.remove('on'); x.style.background = ''; }); }, 700 + dots.length * 380 + 1600));
      }
      // Once sound is on, react on touch-down for speed; otherwise wait for the click (which iPad allows to start sound).
      grid.addEventListener('pointerdown', e => { const b = e.target.closest('.nb'); if (b && A.running()) { fast = b; go(b); } });
      grid.addEventListener('click', e => { const b = e.target.closest('.nb'); if (!b) return; if (fast === b) { fast = null; return; } fast = null; go(b); });

      return { unmount() { timers.forEach(clearTimeout); } };
    }
  };
})();
