/* animals.js — 動物按按看: tap an animal, it hops and says its name.
   The animals come from content/games.json ("animals"). Each one says its word
   through Kid.voice (parent's recording → app recording → speech); an animal
   with a "call" sound id (e.g. a moo) plays that right after its name. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;

  K.games.animals = {
    tile() {
      const it = K.assets.items(K.content.games.animals.items);
      return ART.svg(ART.icon(it[2], 27, 2, 46) + ART.icon(it[0], 2, 50, 46) + ART.icon(it[1], 52, 50, 46));   // one on top, two below, not touching
    },

    voices() {
      return K.assets.items(K.content.games.animals.items).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view) {
      const items = K.assets.items(K.content.games.animals.items);
      view.innerHTML = `<div class="at-grid">${items.map(s =>
        `<button class="at" data-id="${s.id}" aria-label="${ART.esc(s.label.zh)}"><span class="at-art">${ART.piece(s)}</span></button>`).join('')}</div>`;
      const grid = view.firstElementChild;
      let fast = null;

      function go(b) {
        const s = K.assets.item(b.dataset.id);
        V.item(s).then(() => { if (s.call && K.content.sounds[s.call] && b.isConnected) A.play(s.call); });
        b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
        U.sparks(b, s.color.hex);
      }
      // Once sound is on, react on touch-down for speed; otherwise wait for the click (which iPad allows to start sound).
      grid.addEventListener('pointerdown', e => { const b = e.target.closest('.at'); if (b && A.running()) { fast = b; go(b); } });
      grid.addEventListener('click', e => { const b = e.target.closest('.at'); if (!b) return; if (fast === b) { fast = null; return; } fast = null; go(b); });

      return { unmount() {} };
    }
  };
})();
