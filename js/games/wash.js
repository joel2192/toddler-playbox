/* wash.js — 洗澡擦擦樂: a muddy animal sits in the bath; rub it with the sponge until it is clean.
   There is no right or wrong. Animals, pictures and how clean is clean enough come from
   content/games.json ("wash").
   The mud is a canvas over the animal: random splats filled with the mud texture and cut to the
   animal's own outline. Rubbing erases it; a tiny copy of the canvas is counted to see how much is left. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const config = () => K.content.games.wash;
  const SIZE = 512, MINI = 64;       // mud canvas, and the small copy used for counting
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let queue = [];                    // animals still to come, so none repeats too soon

  const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  function canvas(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    return c;
  }

  // One splat: a big round blob with smaller ones around its edge.
  function splat(x, cx, cy, r) {
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + Math.random() * 0.6, d = r * (0.8 + Math.random() * 0.25);
      x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r * (0.22 + Math.random() * 0.22), 0, 7); x.fill();
    }
  }
  const filled = x => { const d = x.getImageData(0, 0, MINI, MINI).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 110) n++; return n; };

  K.games.wash = {
    tile() {
      const cfg = config();
      return ART.svg(ART.icon(K.assets.item(cfg.items[0]), 0, 8, 76) +
        `<image href="${ART.esc(cfg.sponge)}" x="42" y="46" width="58" height="58"/>`);
    },

    voices() {
      return K.assets.items(config().items).map(s =>
        ({ key: 'item:' + s.id, label: s.label.zh, icon: ART.piece(s), sound: s.sound, tts: [[s.label.zh, 'zh-TW']] }));
    },

    mount(view, api) {
      const cfg = config();
      // same full-screen scene as the animal maps (at-*): fixed top bar, page does not scroll
      view.classList.add('at-map-view'); document.body.classList.add('at-exploring');
      view.style.setProperty('--at-sky', cfg.sky);
      view.innerHTML = `<div class="ws-scene"><img class="ws-bg" src="${ART.esc(cfg.background)}" alt="" draggable="false">
        <div class="ws-pos"><div class="ws-animal" role="img"></div></div>
        <img class="ws-sponge idle" src="${ART.esc(cfg.sponge)}" alt="" draggable="false">
        <div class="ws-place"></div></div>`;
      const scene = view.querySelector('.ws-scene'), body = view.querySelector('.ws-animal');
      const sponge = view.querySelector('.ws-sponge'), place = view.querySelector('.ws-place');
      let id = null, mud = null, mini = null, total = 1, left = 1;
      let game = 0, ready = false, idleTimer = null, checkTimer = null, lastBubble = 0, moves = 0;

      async function newGame(first) {
        const me = ++game;
        ready = false; place.innerHTML = '';
        if (!queue.length) queue = U.shuf(cfg.items).filter(x => x !== id);
        id = first || queue.pop();
        const s = K.assets.item(id);
        body.classList.remove('clean'); body.classList.add('wait');
        body.setAttribute('aria-label', s.label.zh);
        body.innerHTML = ART.piece(s);
        let pic, tex;
        try { [pic, tex] = await Promise.all([load(s.art.src), load(cfg.mud)]); } catch (e) { return; }
        if (me !== game) return;
        paint(pic, tex);
        body.classList.remove('wait');
        ready = true;
        rest();
      }

      // Splats until cfg.cover of the animal is muddy, textured, then cut to the animal's outline.
      function paint(pic, tex) {
        const shape = canvas(MINI).getContext('2d', { willReadFrequently: true });
        shape.drawImage(pic, 0, 0, MINI, MINI);
        const all = filled(shape);
        mud = canvas(SIZE).getContext('2d'); mini = canvas(MINI).getContext('2d', { willReadFrequently: true });
        const cut = x => { x.globalCompositeOperation = 'destination-in'; x.drawImage(pic, 0, 0, x.canvas.width, x.canvas.width); x.globalCompositeOperation = 'source-over'; };
        for (let i = 0; i < 40; i++) {
          splat(mud, SIZE * (0.14 + Math.random() * 0.72), SIZE * (0.16 + Math.random() * 0.68), SIZE * (0.07 + Math.random() * 0.07));
          mini.clearRect(0, 0, MINI, MINI); mini.drawImage(mud.canvas, 0, 0, MINI, MINI); cut(mini);
          total = filled(mini);
          if (total >= all * cfg.cover) break;
        }
        const p = mud.createPattern(tex, 'repeat');
        mud.globalCompositeOperation = 'source-in';
        mud.fillStyle = p; mud.fillRect(0, 0, SIZE, SIZE);
        cut(mud);
        left = total;
        mud.canvas.className = 'ws-mud';
        body.appendChild(mud.canvas);
        [mud, mini].forEach(x => { x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; });
      }

      function moveSponge(x, y) {
        const r = scene.getBoundingClientRect();
        sponge.style.left = (x - r.left) / r.width * 100 + '%'; sponge.style.top = (y - r.top) / r.height * 100 + '%';
        sponge.classList.remove('idle', 'home');
        clearTimeout(idleTimer); idleTimer = setTimeout(() => sponge.classList.add('idle'), cfg.hintMs);
      }
      const rest = () => { sponge.style.left = sponge.style.top = ''; sponge.classList.remove('away'); sponge.classList.add('idle', 'home'); };

      function bubble(x, y) {
        const now = performance.now();
        if (reduce() || now - lastBubble < 70) return;
        lastBubble = now;
        const r = scene.getBoundingClientRect(), b = document.createElement('span'), z = 14 + Math.random() * 26;
        b.className = 'ws-bubble';
        b.style.cssText = `left:${x - r.left + (Math.random() - 0.5) * 70}px;top:${y - r.top + (Math.random() - 0.5) * 50}px;width:${z}px;height:${z}px`;
        scene.appendChild(b);
        b.animate([{ transform: 'scale(.3)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 0.95, offset: 0.3 },
          { transform: `translate(${(Math.random() - 0.5) * 40}px,-${50 + Math.random() * 60}px) scale(1.1)`, opacity: 0 }],
          { duration: 900 + Math.random() * 500, easing: 'ease-out' }).onfinish = () => b.remove();
      }

      const stopRub = K.rub(scene, (x, y, px, py) => {
        if (!ready) return;
        moveSponge(x, y);
        const r = mud.canvas.getBoundingClientRect(), w = r.width;
        const u = (x - r.left) / w, v = (y - r.top) / w, pu = (px - r.left) / w, pv = (py - r.top) / w, k = cfg.brush;
        if (Math.max(u, pu) < -k || Math.min(u, pu) > 1 + k || Math.max(v, pv) < -k || Math.min(v, pv) > 1 + k) return;
        [mud, mini].forEach(c => {
          const n = c.canvas.width;
          c.lineWidth = k * n; c.beginPath(); c.moveTo(pu * n, pv * n); c.lineTo(u * n + 0.01, v * n); c.stroke();
        });
        bubble(x, y); A.fx.scrub();
        // counting every few moves is enough, and once more when the finger stops, so the last wipe always counts
        clearTimeout(checkTimer);
        if (++moves % 4 && (x !== px || y !== py)) checkTimer = setTimeout(check, 120); else check();
      });
      function check() {
        if (!ready) return;
        left = filled(mini);
        if (left <= total * (1 - cfg.doneAt)) clean();
      }

      async function clean() {
        const me = game, s = K.assets.item(id);
        ready = false;
        clearTimeout(idleTimer);
        body.classList.add('clean');          // the last bits of mud fade away
        rest(); sponge.classList.remove('idle'); sponge.classList.add('away');
        A.fx.ding(); U.sparks(body, '#ffffff');
        await V.item(s);
        if (me !== game) return;
        if (s.call && K.content.sounds[s.call]) await A.play(s.call);
        if (me !== game) return;
        U.finish({ work: body, place, colors: [s.color.hex, '#ffffff', '#4da3ff'], viewMs: cfg.greatPauseMs }).then(() => { if (me === game) newGame(); });
      }

      const saved = api && api.restore;
      newGame(saved && cfg.items.includes(saved.id) ? saved.id : null);

      return {
        restart: () => newGame(),
        state: () => ({ id }),
        unmount() {
          game++; ready = false; clearTimeout(idleTimer); clearTimeout(checkTimer); stopRub(); A.stopVoice();
          view.classList.remove('at-map-view'); view.style.removeProperty('--at-sky'); document.body.classList.remove('at-exploring');
        }
      };
    }
  };
})();
