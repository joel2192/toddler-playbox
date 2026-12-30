/* size.js — 大小配對: one animal in three sizes; give each its own bowl, chair or bed of the same size.
   The empty slot at each animal is exactly as big as the thing that belongs there.
   A bowl stands in front of its animal and holds what that animal eats (theme "fill"). Chairs and beds
   have two poses in the content, [centre x, feet y, width] as parts of the thing: "stand" in front of
   the empty slot, and "in" once it is there. "front" is the part of the thing that covers the animal
   (the blanket), as a clip-path polygon.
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
      // The thing as this animal gets it, e.g. a bowl with fish for the cat.
      const thingOf = t => { const s = item(t.item), f = t.fill && t.fill[st.animal]; return f ? { ...s, art: { type: 'image', src: f } } : s; };
      const emptied = t => ({ ...item(t.item), art: { type: 'image', src: t.after } });
      const placed = (t, thing) => `<span class="sz-thing">${ART.piece(t.after ? emptied(t) : thing)}</span>`;
      const pose = p => `--ax:${p[0]};--ay:${p[1]};--aw:${p[2]}`;
      const front = (t, thing) => t.front ? `<span class="sz-front" style="clip-path:polygon(${ART.esc(t.front)})">${ART.piece(thing)}</span>` : '';
      function render() {
        const t = cfg.themes[st.theme], thing = thingOf(t), s = item(st.animal);
        U.backdrop(t.background);
        box.style.setProperty('--floor', t.floor);
        row.innerHTML = st.spots.map(n => {
          const done = st.done.includes(n);
          const slot = `<div class="sz-slot">${done ? placed(t, thing) : ART.recess(t.after ? emptied(t) : thing)}</div>`;
          const who = `<div class="sz-animal"><div>${ART.piece(s)}</div></div>`;
          return `<div class="sz-spot${t.in ? ' pose' : ''}" data-n="${n}" role="img" aria-label="${ART.esc(cfg.names[n] + s.label.zh)}" style="--s:${cfg.sizes[n]};${t.in ? pose(done ? t.in : t.stand) : ''}">` +
            (t.in ? `<div class="sz-box">${slot}${who}${done ? front(t, thing) : ''}</div>` : who + slot) + '</div>';
        }).join('');
        tray.innerHTML = st.tray.map(n => `<div class="slot" style="--s:${cfg.sizes[n]}">${st.done.includes(n) ? '' :
          `<div class="piece" data-id="${n}" role="img" aria-label="${ART.esc(word(cfg, thing, n))}">${ART.piece(thing)}</div>`}</div>`).join('');
      }

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          const n = +p.dataset.id, game = st, t = cfg.themes[st.theme], thing = thingOf(t);
          const spot = K.hit(row.querySelectorAll('.sz-spot'), info.cx, info.cy, t.in ? 0.5 : 0);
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
            if (t.in) {                                     // hops onto the chair, or into bed and under the blanket
              spot.style.cssText = `--s:${cfg.sizes[n]};${pose(t.in)}`;
              setTimeout(() => { if (st === game) spot.querySelector('.sz-box').insertAdjacentHTML('beforeend', front(t, thing)); }, 330);
            }
            if (t.after) {                                  // e.g. the porridge gets eaten up
              A.fx.munch();
              setTimeout(() => { if (st === game) slot.innerHTML = placed(t, thing); }, 800);
            }
            if (st.done.length < st.tray.length) return;
            said.then(() => U.wait(t.after ? 700 : 900)).then(() => {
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
