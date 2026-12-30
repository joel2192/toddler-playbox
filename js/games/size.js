/* size.js — 大小配對: one animal in three sizes; give each its own bowl, chair or bed of the same size.
   The empty slot in front of each animal is exactly as big as the thing that belongs there.
   Sizes, animals and themes (thing, picture behind, where the floor is) come from
   content/games.json ("size"). Size number 0 is the biggest. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const config = () => K.content.games.size;
  let last = {};      // theme and animal of the last game, so the next one is different

  const other = (list, not) => U.shuf(list.filter(x => x !== not))[0] || list[0];
  const word = (cfg, thing, n) => cfg.names[n] + thing.label.zh;                     // 大碗、中碗、小碗
  const key = (thing, n) => `size:${thing.id}-${n}`;

  K.games.size = {
    tile() {
      const cfg = config(), s = K.assets.item(cfg.animals[0]), bowl = K.assets.item(cfg.themes[Object.keys(cfg.themes)[0]].item);
      return ART.svg(ART.icon(s, -2, 0, 62) + ART.icon(bowl, 2, 48, 54) + ART.icon(s, 60, 26, 38) + ART.icon(bowl, 62, 58, 34));
    },

    voices() {
      const cfg = config();
      return Object.values(cfg.themes).flatMap(t => cfg.sizes.map((_, n) => {
        const thing = K.assets.item(t.item);
        return { key: key(thing, n), label: word(cfg, thing, n), icon: ART.piece(thing), tts: [[word(cfg, thing, n), 'zh-TW']] };
      }));
    },

    mount(view, api) {
      const cfg = config(), item = K.assets.item;
      view.innerHTML = '<div class="sz"><div class="sz-row"></div><div class="tray sz-tray"></div></div>';
      const box = view.firstElementChild, row = view.querySelector('.sz-row'), tray = view.querySelector('.tray');
      let st = null;      // { theme, animal, spots: [size numbers], tray: [size numbers], done: [size numbers] }

      function newGame() {
        const ns = cfg.sizes.map((_, n) => n);
        last = { theme: other(Object.keys(cfg.themes), last.theme), animal: other(cfg.animals, last.animal) };
        st = { theme: last.theme, animal: last.animal, spots: U.shuf(ns), tray: U.shuf(ns), done: [] };
        render();
      }
      const placed = (t, thing) => `<span class="sz-thing">${t.after ? `<img src="${ART.esc(t.after)}" alt="" draggable="false">` : ART.piece(thing)}</span>`;
      function render() {
        const t = cfg.themes[st.theme], thing = item(t.item), s = item(st.animal);
        U.backdrop(t.background);
        box.style.setProperty('--floor', t.floor);
        row.innerHTML = st.spots.map(n => `<div class="sz-spot" data-n="${n}" role="img" aria-label="${ART.esc(cfg.names[n] + s.label.zh)}" style="--s:${cfg.sizes[n]}">` +
          `<div class="sz-animal">${ART.piece(s)}</div><div class="sz-slot">${st.done.includes(n) ? placed(t, thing) : ART.recess(thing)}</div></div>`).join('');
        tray.innerHTML = st.tray.map(n => `<div class="slot" style="--s:${cfg.sizes[n]}">${st.done.includes(n) ? '' :
          `<div class="piece" data-id="${n}" role="img" aria-label="${ART.esc(word(cfg, thing, n))}">${ART.piece(thing)}</div>`}</div>`).join('');
      }

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          const n = +p.dataset.id, game = st, t = cfg.themes[st.theme], thing = item(t.item);
          const spot = K.hit(row.querySelectorAll('.sz-spot'), info.cx, info.cy);
          if (!spot || st.done.includes(+spot.dataset.n)) return false;
          if (+spot.dataset.n !== n) {
            A.fx.no();
            spot.classList.remove('nope'); void spot.offsetWidth; spot.classList.add('nope');
            return 'shake';
          }
          const slot = spot.querySelector('.sz-slot'), b = slot.getBoundingClientRect();
          const tx = b.left + b.width / 2 - (info.cx - info.dx), ty = b.top + b.height / 2 - (info.cy - info.dy);
          p.dataset.busy = 1; p.style.zIndex = 60;
          st.done.push(n);
          A.fx.ding();
          const said = V.speak(key(thing, n), null, [[word(cfg, thing, n), 'zh-TW']]);
          p.animate([{ transform: `translate(${info.dx}px,${info.dy}px) scale(1.06)` }, { transform: `translate(${tx}px,${ty}px)` }],
            { duration: 220, easing: 'ease-out', fill: 'forwards' }).onfinish = () => {
            p.remove();
            if (st !== game) return;
            slot.innerHTML = `<span class="sz-thing">${ART.piece(thing)}</span>`;
            spot.classList.add('happy'); U.sparks(spot, item(st.animal).color.hex);
            if (t.after) {                                  // e.g. the porridge gets eaten up
              A.fx.munch();
              setTimeout(() => { if (st === game) slot.innerHTML = placed(t, thing); }, 800);
            }
            if (st.done.length < st.tray.length) return;
            said.then(() => U.wait(t.after ? 700 : 200)).then(() => {
              if (st !== game) return;
              U.win().then(() => { if (st === game) newGame(); });
              U.wait(cfg.greatPauseMs).then(() => { if (st === game) V.great(); });
            });
          };
          return true;
        }
      });

      const saved = api && api.restore;
      if (saved && cfg.themes[saved.theme] && saved.done && saved.done.length < cfg.sizes.length) { st = saved; render(); } else newGame();

      return { restart: newGame, state: () => st, unmount() { st = null; stopDrag(); A.stopVoice(); } };
    }
  };
})();
