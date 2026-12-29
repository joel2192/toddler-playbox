/* animals.js — free exploration: tap animals in their habitat, with no cards.
   Each map and its pages are defined in content/games.json. Names use the
   shared voice module, and available animal calls follow the spoken name. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const config = () => K.content.games.animals;
  const ids = set => [...new Set(set.pages.flat().map(p => p[0]))];

  K.games.animals = {
    tile() {
      const cfg = config(), it = K.assets.items(ids(cfg.sets[cfg.defaultSet]).slice(0, 3));
      return ART.svg(ART.icon(it[2], 27, 2, 46) + ART.icon(it[0], 2, 50, 46) + ART.icon(it[1], 52, 50, 46));
    },

    choices() {
      const cfg = config();
      return cfg.setOrder.map(k => ({
        id: k,
        label: K.content.games.puzzle.sets[k].label,
        item: K.assets.item(ids(cfg.sets[k])[0]),
        icon: ids(cfg.sets[k]).slice(0, 3).map(id => `<span>${ART.piece(K.assets.item(id))}</span>`).join('')
      }));
    },

    voices() {
      const cfg = config();
      return K.assets.items([...new Set(cfg.setOrder.flatMap(k => ids(cfg.sets[k])))]).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view, api) {
      const cfg = config(), saved = api && api.restore;
      const mode = saved && cfg.sets[saved.mode] ? saved.mode : api && cfg.sets[api.mode] ? api.mode : cfg.defaultSet;
      const set = cfg.sets[mode];
      let page = saved && Number.isInteger(saved.page) && saved.page >= 0 && saved.page < set.pages.length ? saved.page : 0;
      let voiceRun = 0;
      view.classList.add('at-map-view');
      document.body.classList.add('at-exploring');
      view.style.setProperty('--at-sky', set.sky);
      view.innerHTML = `<div class="at-map"><img class="at-bg" src="${ART.esc(set.background)}" alt="" draggable="false"><div class="at-animals"></div></div>
        <button class="ib at-next" aria-label="下一頁動物">${U.ICON.next(32)}</button>`;
      const map = view.querySelector('.at-map'), animals = view.querySelector('.at-animals');
      const next = view.querySelector('.at-next');
      next.hidden = set.pages.length < 2;

      function render() {
        animals.innerHTML = set.pages[page].map(([id, x, y, size]) => {
          const s = K.assets.item(id);
          return `<button class="at" data-id="${ART.esc(id)}" aria-label="${ART.esc(s.label.zh)}" style="--at-x:${x}%;--at-y:${y}%;--at-size:${size}%"><span class="at-art">${ART.piece(s)}</span></button>`;
        }).join('');
        map.dataset.page = page;
      }

      function go(b) {
        const s = K.assets.item(b.dataset.id), run = ++voiceRun;
        V.item(s).then(() => {
          if (run === voiceRun && b.isConnected && s.call && K.content.sounds[s.call]) A.play(s.call);
        });
        b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
        U.sparks(b, s.color.hex);
      }

      // Click supports touch and keyboard, with no duplicate pointer event.
      animals.addEventListener('click', e => {
        const b = e.target.closest('.at');
        if (b) go(b);
      });
      function advance() {
        voiceRun++;
        A.stopVoice();
        page = (page + 1) % set.pages.length;
        render();
      }
      next.addEventListener('click', advance);
      render();

      // Show the map only once the scenery and this page's animals are ready, so nothing pops in one by one
      // (with a time limit, so a slow picture never leaves the screen empty). Then warm up the other pages.
      const pics = [view.querySelector('.at-bg'), ...animals.querySelectorAll('img')];
      const ready = img => (img.decode ? img.decode() : Promise.resolve()).catch(() => {});
      map.classList.add('at-wait');
      Promise.race([Promise.all(pics.map(ready)), new Promise(r => setTimeout(r, 1500))])
        .then(() => map.classList.remove('at-wait'));
      set.pages.forEach((pg, i) => { if (i !== page) pg.forEach(([id]) => { const im = new Image(); im.src = K.assets.item(id).art.src; ready(im); }); });

      return {
        state: () => ({ mode, page }),
        unmount() {
          voiceRun++;
          A.stopVoice();
          view.classList.remove('at-map-view');
          view.style.removeProperty('--at-sky');
          document.body.classList.remove('at-exploring');
        }
      };
    }
  };
})();
