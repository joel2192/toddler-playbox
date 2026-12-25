/* colors.js — 顏色分一分: sort pieces into the bucket of the same colour.
   Colours, shapes and how many pieces per colour come from content/games.json ("colors").
   Each piece is a shape item recoloured with Kid.assets.variant(). */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui;

  K.games.colors = {
    tile() {
      const C = K.content.theme.colors, v = ART.vec;
      const mini = (hex, x) => ART.nest(
        `<path d="M10 30 L18 88 Q20 96 32 96 H68 Q80 96 82 88 L90 30 Q90 42 50 42 Q10 42 10 30Z" fill="${hex}"/>` +
        `<ellipse cx="50" cy="30" rx="40" ry="12" fill="${ART.shade(hex, 0.55)}"/>`, x, 50, 32);
      return ART.svg(
        mini(C.red.hex, 2) + mini(C.yellow.hex, 34) + mini(C.blue.hex, 66) +
        ART.nest(v.solid({ shape: 'star' }, C.yellow.hex), 37, 8, 26) +
        '<path d="M50 36v8" stroke="#c9d6e3" stroke-width="2.5" stroke-linecap="round"/>'
      );
    },

    voices() {
      const C = K.content.theme.colors;
      return K.content.games.colors.colors.map(c => ({ key: 'color:' + c, label: C[c].zh,
        icon: K.art.piece({ art: { type: 'shape', shape: 'circle' }, color: { hex: C[c].hex } }), sound: C[c].sound, tts: [[C[c].zh, 'zh-TW']] }));
    },

    mount(view, api) {
      const cfg = K.content.games.colors;
      const C = K.content.theme.colors;
      view.innerHTML = '<div class="cs-bins"></div><div class="tray"></div>';
      const binsEl = view.querySelector('.cs-bins'), tray = view.querySelector('.tray');
      let st = null;

      const piece = id => K.assets.item(id);
      const label = s => `${s.color.zh}的${s.label.zh}`;

      function newGame() {
        const ids = [];
        for (const c of cfg.colors) {
          U.shuf(cfg.shapes).slice(0, cfg.perColor).forEach(sh => ids.push(K.assets.variant(sh, c).id));
        }
        st = { bins: U.shuf(cfg.colors), tray: U.shuf(ids), done: [] };
        render();
      }
      function render() {
        binsEl.innerHTML = st.bins.map(c => {
          const b = ART.bin(C[c].hex);
          const inside = st.done.filter(id => piece(id).color.key === c).map(id => `<span class="cs-mini">${ART.piece(piece(id))}</span>`).join('');
          return `<div class="cs-bin" data-color="${c}" aria-label="${ART.esc(C[c].zh)}的桶子">${b.back}<div class="cs-in">${inside}</div>${b.front}</div>`;
        }).join('');
        tray.innerHTML = st.tray.map(id => `<div class="slot">${st.done.includes(id) ? '' :
          `<div class="piece" data-id="${id}" role="img" aria-label="${ART.esc(label(piece(id)))}">${ART.piece(piece(id))}</div>`}</div>`).join('');
      }

      // Say the colour: a recording if theme.json gives one, otherwise speech.
      const sayColor = s => K.voice.speak('color:' + s.color.key, C[s.color.key].sound, [[s.color.zh, 'zh-TW']]);

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          const s = piece(p.dataset.id);
          // letting go over a bucket (above its opening) counts too
          const bin = K.hit(binsEl.querySelectorAll('.cs-bin'), info.cx, info.cy, cfg.dropAbove || 0);
          if (!bin) return false;
          if (bin.dataset.color !== s.color.key) { A.fx.no(); return 'shake'; }

          // Drop into the bucket: glide to its mouth and shrink in.
          const b = bin.querySelector('.cs-in').getBoundingClientRect();
          const ox = info.cx - info.dx, oy = info.cy - info.dy;
          const tx = b.left + b.width / 2 - ox, ty = b.top + b.height * 0.3 - oy;
          p.dataset.busy = 1; p.style.zIndex = 60;
          A.fx.ding(); U.sparks(bin, s.color.hex);
          const said = sayColor(s);
          st.done.push(s.id);
          const game = st;
          p.animate([
            { transform: `translate(${info.dx}px,${info.dy}px) scale(1.06)` },
            { transform: `translate(${tx}px,${ty - 20}px) scale(.7)`, offset: 0.55 },
            { transform: `translate(${tx}px,${ty}px) scale(.45)`, opacity: 0 }
          ], { duration: 450, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
            p.remove();
            if (st !== game) return;
            bin.querySelector('.cs-in').insertAdjacentHTML('beforeend', `<span class="cs-mini">${ART.piece(s)}</span>`);
            bin.classList.remove('hit'); void bin.offsetWidth; bin.classList.add('hit');
            if (st.done.length === st.tray.length) {
              const choice = U.win({ colors: cfg.colors.map(c => C[c].hex) });
              said.then(() => U.wait(cfg.greatPauseMs)).then(() => { if (st === game) K.voice.great(); });
              choice.then(() => { if (st === game) newGame(); });
            }
          };
          return true;
        }
      });

      const saved = api.restore;
      if (saved && saved.bins && saved.tray && saved.done && saved.done.length < saved.tray.length) {
        saved.tray.forEach(id => { const [sh, c] = id.split('@'); K.assets.variant(sh, c); });
        st = saved; render();
      } else newGame();

      return { restart: newGame, state: () => st, unmount: stopDrag };
    }
  };
})();
