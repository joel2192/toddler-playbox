/* dropbox.js — 形狀投投盒: drop each shape through its hole into the box. */
(function () {
  const K = window.Kid, D = K.draw, A = K.audio, U = K.ui;
  const byId = id => D.SHAPES.find(s => s.id === id);

  K.games.dropbox = {
    label: '形狀投投盒',
    tile: () => D.svg(
      '<rect x="12" y="58" width="76" height="30" rx="10" fill="#f08a2c"/><rect x="12" y="56" width="76" height="26" rx="10" fill="#ff9f43"/>' +
      '<rect x="6" y="34" width="88" height="30" rx="10" fill="#fffdf9" stroke="#ffd27a" stroke-width="3"/>' +
      D.nest(D.hole(D.SHAPES[3]), 16, 34, 30) + D.nest(D.hole(D.SHAPES[0]), 56, 34, 30) +
      D.nest(D.solid(D.SHAPES[0]), 58, 0, 26) +
      '<path d="M64 30v4M71 30v5M78 30v4" stroke="#c9d6e3" stroke-width="2.5" stroke-linecap="round"/>'
    ),

    mount(view, api) {
      view.innerHTML = '<div class="db-box"><div class="db-lid"></div><div class="db-front" aria-hidden="true"></div></div><div class="tray"></div>';
      const box = view.querySelector('.db-box'), lid = view.querySelector('.db-lid'), tray = view.querySelector('.tray');
      let st = null;
      api.again.hidden = false;

      function newGame() {
        const ids = D.SHAPES.map(s => s.id);
        st = { holes: U.shuf(ids), tray: U.shuf(ids), done: [] };
        render();
      }
      function render() {
        lid.innerHTML = st.holes.map(id => `<div class="db-hole" data-id="${id}" aria-label="${byId(id).name}的洞">${D.svg(D.hole(byId(id)))}</div>`).join('');
        tray.innerHTML = st.tray.map(id => `<div class="slot">${st.done.includes(id) ? '' : `<div class="piece" data-id="${id}" role="img" aria-label="${byId(id).name}">${D.svg(D.solid(byId(id)))}</div>`}</div>`).join('');
      }

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          const s = byId(p.dataset.id);
          const h = K.hit(lid.querySelectorAll('.db-hole'), info.cx, info.cy);
          if (!h) return false;
          if (h.dataset.id !== s.id) { A.fx.no(); return 'shake'; }

          // Fall: glide over the hole, then shrink and darken into it.
          const r = info.rect, b = h.getBoundingClientRect();
          const ox = info.cx - info.dx, oy = info.cy - info.dy;
          const tx = b.left + b.width / 2 - ox, ty = b.top + b.height / 2 - oy, sc = b.width / r.width * 1.06 * 0.95;
          p.dataset.busy = 1; p.style.zIndex = 60; p.style.filter = 'none';
          A.fx.drop();
          setTimeout(() => { h.classList.remove('gulp'); void h.offsetWidth; h.classList.add('gulp'); }, 330);
          setTimeout(() => { box.classList.remove('thud'); void box.offsetWidth; box.classList.add('thud'); U.sparks(h, s.c); }, 380);
          const an = p.animate([
            { transform: `translate(${info.dx}px,${info.dy}px) scale(1.06)`, easing: 'cubic-bezier(.2,.8,.3,1)' },
            { transform: `translate(${tx}px,${ty - 6}px) scale(${sc * 1.04})`, offset: 0.38, easing: 'ease-in-out' },
            { transform: `translate(${tx}px,${ty}px) scale(${sc})`, filter: 'brightness(1)', offset: 0.5, easing: 'cubic-bezier(.5,0,.9,.6)' },
            { transform: `translate(${tx}px,${ty + 6}px) scale(${sc * 0.55}) rotate(8deg)`, filter: 'brightness(.45)', opacity: 1, offset: 0.8, easing: 'ease-in' },
            { transform: `translate(${tx}px,${ty + 9}px) scale(${sc * 0.1}) rotate(14deg)`, filter: 'brightness(.1)', opacity: 0 }
          ], { duration: 700, fill: 'forwards' });
          st.done.push(s.id);
          const game = st;
          an.onfinish = () => {
            p.remove();
            if (st === game && st.done.length === D.SHAPES.length) {
              U.wait(500).then(() => {
                if (st !== game) return;
                const choice = U.win({});
                U.wait(600).then(() => { if (st === game) A.play('great'); });
                choice.then(() => { if (st === game) newGame(); });
              });
            }
          };
          return true;
        }
      });

      const saved = api.restore;
      if (saved && saved.holes && saved.done && saved.done.length < D.SHAPES.length) { st = saved; render(); }
      else newGame();

      return { restart: newGame, state: () => st, unmount: stopDrag };
    }
  };
})();
