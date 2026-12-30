/* feed.js — 餵動物: drag each food to the animal that is thinking of it.
   Every animal has a thought bubble with the food it wants, so matching needs no knowledge.
   Tapping an animal says its name and then its call; it always calls after eating, too.
   Which animal likes what, and how many come at once, is in content/games.json ("feed").
   Foods in one round are always different, so there is only one right answer. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const config = () => K.content.games.feed;
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.3A5 5 0 0 1 12 6.2a5 5 0 0 1 9.5 2.1c0 3.7-2.5 7.2-9.5 12.2z" fill="#ff6f61"/></svg>';
  let recent = [];   // animals of the last round, so the next one brings others

  K.games.feed = {
    tile() {
      const [animal, food] = config().pairs[0];
      return ART.svg(ART.icon(K.assets.item(animal), 0, 4, 76) + ART.icon(K.assets.item(food), 54, 50, 48));
    },

    voices() {
      const cfg = config();
      const name = s => ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] });
      const animals = K.assets.items(cfg.pairs.map(p => p[0])), foods = K.assets.items([...new Set(cfg.pairs.map(p => p[1]))]);
      return [...animals.flatMap(s => [name(s), { key: 'call:' + s.id, label: s.label.zh + '的叫聲', icon: ART.piece(s), sound: s.call, tts: V.cry(s) }]), ...foods.map(name)];
    },

    mount(view, api) {
      const cfg = config(), item = K.assets.item;
      U.backdrop(cfg.background);
      view.innerHTML = '<div class="fd-row"></div><div class="tray fd-tray"></div>';
      const row = view.querySelector('.fd-row'), tray = view.querySelector('.tray');
      let talk = Promise.resolve(), talking = 0;      // feeding speech waits its turn, so no animal's call is cut off
      let st = null;      // { pairs: [[animal, food]], tray: [food], done: [food] }

      function newGame() {
        const pairs = [];
        const order = [...U.shuf(cfg.pairs.filter(p => !recent.includes(p[0]))), ...U.shuf(cfg.pairs.filter(p => recent.includes(p[0])))];
        for (const p of order) if (pairs.length < cfg.count && !pairs.some(q => q[1] === p[1])) pairs.push(p);
        recent = pairs.map(p => p[0]);
        st = { pairs, tray: U.shuf(pairs.map(p => p[1])), done: [] };
        render();
      }
      function render() {
        row.innerHTML = st.pairs.map(([a, f], i) => {
          const fed = st.done.includes(f);
          return `<div class="fd-spot${fed ? ' fed' : ''}" data-food="${ART.esc(f)}" role="group" aria-label="${ART.esc(item(a).label.zh)}想吃${ART.esc(item(f).label.zh)}" style="--i:${i}">` +
            `<button class="fd-animal" data-id="${ART.esc(a)}" aria-label="${ART.esc(item(a).label.zh)}">${ART.piece(item(a))}</button><div class="fd-wish">${fed ? HEART : ART.piece(item(f))}</div></div>`;
        }).join('');
        tray.innerHTML = st.tray.map(f => `<div class="slot">${st.done.includes(f) ? '' :
          `<div class="piece" data-id="${ART.esc(f)}" role="img" aria-label="${ART.esc(item(f).label.zh)}">${ART.piece(item(f))}</div>`}</div>`).join('');
      }

      // "兔子吃紅蘿蔔", then the animal's call. A parent's recording is just the food's name.
      function say(game, animal, food) {
        talking++;
        return (talk = talk.then(async () => {
          if (st === game) await V.speak('item:' + food.id, food.sound, [[cfg.say.replace('{animal}', animal.label.zh).replace('{food}', food.label.zh), 'zh-TW']]);
          if (st === game) await V.call(animal);
          talking--;
        }));
      }

      // Tap an animal: what it is called, and what it sounds like. Not while someone is eating.
      let hello = 0;
      row.addEventListener('click', async e => {
        const b = e.target.closest('.fd-spot') && e.target.closest('.fd-spot').querySelector('.fd-animal');
        if (!b) return;
        const s = item(b.dataset.id);
        b.classList.remove('hi'); void b.offsetWidth; b.classList.add('hi');
        if (talking) return;
        const me = ++hello;
        await V.item(s);
        if (me === hello && !talking && st) V.call(s);
      });

      function crumbs(spot, hex) {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        for (let i = 0; i < 9; i++) {
          const c = document.createElement('span');
          c.className = 'fd-crumb'; c.style.background = i % 3 ? hex : '#fff6e6';
          spot.appendChild(c);
          const x = (Math.random() - 0.5) * spot.offsetWidth * 0.7;
          c.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${x}px,${-14 - Math.random() * 22}px)`, opacity: 1, offset: 0.35 },
            { transform: `translate(${x * 1.3}px,${40 + Math.random() * 30}px)`, opacity: 0 }],
            { duration: 650 + Math.random() * 300, delay: 280 + i * 70, easing: 'ease-in', fill: 'backwards' }).onfinish = () => c.remove();
        }
      }

      const stopDrag = K.drag(tray, {
        onDrop(p, info) {
          const food = item(p.dataset.id), game = st;
          const spot = K.hit(row.querySelectorAll('.fd-spot'), info.cx, info.cy);
          if (!spot || spot.classList.contains('fed')) return false;
          if (spot.dataset.food !== food.id) {
            A.fx.no();
            spot.classList.remove('nope'); void spot.offsetWidth; spot.classList.add('nope');   // shakes its head
            return 'shake';
          }
          // The food goes to the mouth and disappears in three bites while the animal chews.
          const b = spot.querySelector('.fd-animal').getBoundingClientRect();
          const tx = b.left + b.width * 0.62 - (info.cx - info.dx), ty = b.top + b.height * 0.5 - (info.cy - info.dy);
          const at = s => `translate(${tx}px,${ty}px) scale(${s})`;
          p.dataset.busy = 1; p.style.zIndex = 60;
          spot.classList.remove('nope'); spot.classList.add('fed', 'chew');
          spot.querySelector('.fd-wish').innerHTML = HEART;
          A.fx.munch(); crumbs(spot, food.color.hex);
          st.done.push(food.id);
          const said = say(game, item(st.pairs.find(q => q[1] === food.id)[0]), food);
          p.animate([
            { transform: `translate(${info.dx}px,${info.dy}px) scale(1.06)` },
            { transform: at(0.85), offset: 0.25 }, { transform: at(0.85), offset: 0.38 },
            { transform: at(0.58), offset: 0.46 }, { transform: at(0.58), offset: 0.62 },
            { transform: at(0.32), offset: 0.7 }, { transform: at(0.32), offset: 0.88 }, { transform: at(0) }
          ], { duration: 950, fill: 'forwards' }).onfinish = () => {
            p.remove();
            if (st !== game) return;
            U.sparks(spot, food.color.hex);
            if (st.done.length < st.tray.length) return;
            U.win({ colors: st.tray.map(f => item(f).color.hex) }).then(() => { if (st === game) newGame(); });
            said.then(() => U.wait(cfg.greatPauseMs)).then(() => { if (st === game) V.great(); });
          };
          return true;
        }
      });

      const saved = api && api.restore;
      if (saved && saved.pairs && saved.done && saved.done.length < saved.pairs.length) { st = saved; render(); } else newGame();

      return { restart: newGame, state: () => st, unmount() { st = null; stopDrag(); A.stopVoice(); } };
    }
  };
})();
