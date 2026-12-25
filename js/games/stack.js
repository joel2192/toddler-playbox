/* stack.js — 疊杯子: stack the cups into a tower, biggest at the bottom.
   Cups wait upright in the tray (in mixed order). Drop the biggest one left onto
   the board and it flips upside down onto the tower; any other cup shakes back.
   The cups (colour and optional pictures), how fast they get smaller, and the sound
   for each level come from content/games.json ("stack"). Cups are drawn by Kid.art.cup(),
   which uses a cup's pictures when it has them. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui;

  // Place a cup's own <svg> at x, y with width w inside a 100 x 100 icon.
  const at = (cupSvg, x, y, w) => cupSvg.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${w * ART.CUP.h / ART.CUP.w}" `);

  // Tower layout in units of the board's width (cqw).
  // Cup i is drawn at width W0 * shrink^i; each cup's mouth sits on the top of the cup below.
  function layout(n, shrink, W0, mouthY) {
    const C = ART.CUP, out = [];
    let y = mouthY;
    for (let i = 0; i < n; i++) {
      const w = W0 * Math.pow(shrink, i), k = w / C.w;
      const top = y - C.mouthDown * k;
      out.push({ w, top });
      y = top + C.topDown * k + 0.3 * C.B * C.E * k;
    }
    return out;
  }

  K.games.stack = {
    tile() {
      const C = K.content.theme.colors;
      const cfg = K.content.games.stack;
      const pos = layout(3, 0.76, 72, 90);
      return ART.svg(cfg.cups.slice(0, 3).map((c, i) => at(ART.cup(C[c.color].hex, { down: true }), 50 - pos[i].w / 2, pos[i].top, pos[i].w)).join(''));
    },

    voices() {
      return K.assets.items(K.content.games.stack.say || []).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view, api) {
      const cfg = K.content.games.stack;
      const C = K.content.theme.colors;
      const n = cfg.cups.length;
      const pos = layout(n, cfg.shrink, 46, 82);
      view.innerHTML = '<div class="sk-stage"></div><div class="tray sk-tray"></div>';
      const stage = view.querySelector('.sk-stage'), tray = view.querySelector('.sk-tray');
      let st = null;

      const hex = i => C[cfg.cups[i].color].hex;
      const art = (i, down) => ART.cup(hex(i), { down, src: down ? cfg.cups[i].down : cfg.cups[i].up });
      cfg.cups.forEach(c => [c.up, c.down].filter(Boolean).forEach(src => { const im = new Image(); im.src = src; }));
      // In the tray the size steps are gentler, so even the smallest cup is easy to grab.
      const size = i => Math.pow(Math.sqrt(cfg.shrink), i);

      function newGame() {
        st = { order: U.shuf([...Array(n).keys()]), placed: 0 };
        render();
      }
      const cupOnTower = (i, cls, art) => `<div class="sk-cup ${cls}" style="width:${pos[i].w}cqw;top:${pos[i].top}cqw">${art}</div>`;
      function render(landed = -1) {
        let html = '';
        // a pale cup in the next cup's colour marks where it goes
        if (st.placed < n) html += cupOnTower(st.placed, 'ghost', ART.cup(hex(st.placed), { down: true, ghost: true }));
        for (let i = 0; i < st.placed; i++) html += cupOnTower(i, i === landed ? 'land' : '', art(i, true));
        stage.innerHTML = html;
        tray.innerHTML = st.order.map(i => `<div class="slot">${i < st.placed ? '' :
          `<div class="piece" data-id="${i}" style="--s:${size(i)}" role="img" aria-label="${ART.esc(C[cfg.cups[i].color].zh)}的杯子">${art(i, false)}</div>`}</div>`).join('');
      }

      // Each level says its number, using the piece listed in cfg.say (e.g. n1 for "一").
      const sayLevel = k => cfg.say && cfg.say[k - 1] ? K.voice.item(K.assets.item(cfg.say[k - 1])) : A.say([[String(k), 'zh-TW']]);

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          if (!K.hit([stage], info.cx, info.cy)) return false;
          const i = +p.dataset.id;
          if (i !== st.placed) { A.fx.no(); return 'shake'; }
          // close enough to the pale cup? (snap: part of that cup's width, from its middle)
          const g = stage.querySelector('.sk-cup.ghost').getBoundingClientRect();
          if (Math.hypot(info.cx - (g.left + g.width / 2), info.cy - (g.top + g.height / 2)) > g.width * cfg.snap) { A.fx.no(); return 'shake'; }
          st.placed++;
          A.fx.drop();
          render(i);
          U.sparks(stage, hex(i));
          const said = sayLevel(st.placed);
          if (st.placed === n) {
            const game = st;
            const choice = U.win({ colors: cfg.cups.map(c => C[c.color].hex) });
            said.then(() => U.wait(cfg.greatPauseMs)).then(() => { if (st === game) K.voice.great(); });
            choice.then(() => { if (st === game) newGame(); });
          }
          return true;
        }
      });

      const saved = api.restore;
      if (saved && saved.order && saved.order.length === n && saved.placed < n) { st = saved; render(); } else newGame();

      return { restart: newGame, state: () => st, unmount: stopDrag };
    }
  };
})();
