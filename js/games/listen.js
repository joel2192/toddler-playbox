/* listen.js — 聽聲音找東西: a voice asks "where is the cow?" and the child taps the right picture.
   One game is a few rounds from one set (e.g. farm animals), with that board's scenery behind it.
   Sets, how many pictures per round and the question come from content/games.json ("listen").
   A set only lists things a toddler can tell apart by name (no penguin next to another penguin).
   A wrong tap says what that picture is and asks again; after a few misses the answer wiggles. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const config = () => K.content.games.listen;
  let lastSet = null;   // so the next game is about something else

  K.games.listen = {
    tile() {
      const [a, b] = K.assets.items(config().tile);
      return ART.svg(
        ART.icon(a, 0, 46, 50) + ART.icon(b, 50, 46, 50) +
        `<circle cx="50" cy="24" r="22" fill="var(--acc)"/>` +
        `<g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">` +
        `<path d="M38 20v8h5l7 6V14l-7 6z" fill="#fff"/><path d="M56 19q4 5 0 10M61 14.5q8 9.5 0 19"/></g>`
      );
    },

    voices() {
      const ids = [...new Set(Object.values(config().sets).flat())];
      return K.assets.items(ids).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view, api) {
      const cfg = config(), item = K.assets.item;
      view.innerHTML = `<div class="lf"><button class="lf-say" aria-label="再聽一次">${U.ICON.speaker(56)}</button>
        <div class="lf-cards"></div><div class="lf-dots" aria-hidden="true"></div></div>`;
      const sayBtn = view.querySelector('.lf-say'), cards = view.querySelector('.lf-cards'), dots = view.querySelector('.lf-dots');
      let st = null;          // { set, rounds: [{ target, opts }], round }
      let run = 0;            // goes up whenever what is being said should no longer continue
      let misses = 0, busy = false;

      function newGame() {
        const keys = Object.keys(cfg.sets);
        const set = U.shuf(keys.filter(k => k !== lastSet))[0] || keys[0], pool = cfg.sets[set];
        const rounds = U.shuf(pool).slice(0, cfg.rounds).map(target => ({
          target, opts: U.shuf([target, ...U.shuf(pool.filter(id => id !== target)).slice(0, cfg.count - 1)])
        }));
        st = { set, rounds, round: 0 };
        begin();
      }
      function begin() {
        lastSet = st.set;
        U.backdrop((K.content.games.puzzle.sets[st.set] || {}).background || null);
        render();
      }

      function render() {
        const r = st.rounds[st.round];
        misses = 0; busy = false;
        cards.innerHTML = r.opts.map((id, i) =>
          `<button class="lf-card" data-id="${ART.esc(id)}" aria-label="${ART.esc(item(id).label.zh)}" style="--i:${i}"><span class="lf-art">${ART.piece(item(id))}</span></button>`).join('');
        dots.innerHTML = st.rounds.map((_, i) => `<i class="${i < st.round ? 'on' : ''}"></i>`).join('');
        ask();
      }

      // Ask, and ask again now and then if nothing happens. A parent's recording is just the name.
      async function ask() {
        const me = ++run;
        const s = item(st.rounds[st.round].target);
        // reopened straight into this game: no sound is allowed until the start button is pressed
        while (!A.running()) { await U.wait(300); if (me !== run) return; }
        await U.said(); if (me !== run) return;
        for (let i = 0; i <= cfg.repeats; i++) {
          sayBtn.classList.add('on');
          await V.speak('item:' + s.id, s.sound, [[cfg.ask.replace('{name}', s.label.zh), 'zh-TW']]);
          if (me !== run) return;
          sayBtn.classList.remove('on');
          await U.wait(cfg.repeatMs);
          if (me !== run) return;
        }
      }

      async function wrong(card) {
        const me = ++run;
        A.fx.no();
        card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
        if (++misses >= cfg.hintAfter) cards.querySelector(`[data-id="${st.rounds[st.round].target}"]`).classList.add('hint');
        await V.item(item(card.dataset.id));      // "that is a dog"
        if (me !== run) return;
        await U.wait(400);
        if (me === run) ask();
      }

      async function right(card) {
        const me = ++run, game = st, s = item(card.dataset.id);
        busy = true;
        A.fx.ding(); U.sparks(card, s.color.hex);
        cards.querySelectorAll('.lf-card').forEach(c => { c.classList.remove('hint'); c.classList.add(c === card ? 'yes' : 'off'); });
        dots.children[st.round].classList.add('on');
        await V.item(s);
        if (me !== run) return;
        if (s.call && K.content.sounds[s.call]) await A.play(s.call);
        if (me !== run) return;
        if (st.round + 1 < st.rounds.length) {
          await U.wait(cfg.nextMs);
          if (me !== run) return;
          st.round++;
          render();
          return;
        }
        U.win({ colors: game.rounds.map(r => item(r.target).color.hex) }).then(() => { if (st === game) newGame(); });
        await U.wait(cfg.greatPauseMs);
        if (me === run) V.great();
      }

      cards.addEventListener('click', e => {
        const c = e.target.closest('.lf-card');
        if (!c || busy) return;
        sayBtn.classList.remove('on');
        if (c.dataset.id === st.rounds[st.round].target) right(c); else wrong(c);
      });
      sayBtn.addEventListener('click', () => { if (!busy) ask(); });

      const saved = api && api.restore;
      if (saved && cfg.sets[saved.set] && saved.rounds && saved.rounds[saved.round]) { st = saved; begin(); } else newGame();

      return { restart: newGame, state: () => st, unmount() { run++; A.stopVoice(); } };
    }
  };
})();
