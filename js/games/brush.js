/* brush.js — 河馬刷牙: a hippo holds its mouth wide open; rub its big teeth with the toothbrush.
   Each tooth that is clean enough shines by itself; when all of them shine the hippo is happy.
   There is no right or wrong. Pictures, where the teeth are and how clean is clean enough come
   from content/games.json ("brush").
   Layers, back to front: hippo (mouth and white teeth), the plaque canvas, the face (lips and eyes).
   The plaque is cut to what shows between the lips; a tiny copy of it is counted per tooth. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const config = () => K.content.games.brush;
  const BIG = 750, MINI = 120;       // width of the plaque canvas, and of the small copy used for counting
  const words = cfg => ({
    ask: { key: 'brush:ask', label: cfg.ask, tts: [[cfg.ask, 'zh-TW']] },
    done: { key: 'brush:done', label: cfg.done, tts: [[cfg.done, 'zh-TW']] }
  });
  const speak = w => V.speak(w.key, null, w.tts);

  const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  function layer(width, ratio, read) {
    const c = document.createElement('canvas'); c.width = width; c.height = Math.round(width / ratio);
    return c.getContext('2d', read ? { willReadFrequently: true } : undefined);
  }
  const face = cfg => `<image href="${ART.esc(cfg.hippo)}" x="5" y="-2" width="90" height="100.8"/><image href="${ART.esc(cfg.face)}" x="5" y="-2" width="90" height="100.8"/>`;

  K.games.brush = {
    tile() {
      const cfg = config();
      return ART.svg(face(cfg) + `<image href="${ART.esc(cfg.toothbrush)}" x="46" y="46" width="58" height="58"/>`);
    },

    voices() {
      const cfg = config(), w = words(cfg);
      return [w.ask, w.done].map(x => Object.assign({ icon: ART.svg(face(cfg)) }, x));
    },

    mount(view) {
      const cfg = config(), say = words(cfg), pct = v => v * 100 + '%';
      // same full-screen scene as the animal maps (at-*) and the bath (ws-*)
      view.classList.add('at-map-view'); document.body.classList.add('at-exploring');
      view.style.setProperty('--at-sky', cfg.sky);
      view.innerHTML = `<div class="ws-scene"><img class="ws-bg" src="${ART.esc(cfg.background)}" alt="" draggable="false">
        <div class="br-pos"><div class="br-hippo wait" role="img" aria-label="${ART.esc(cfg.label)}" style="aspect-ratio:${cfg.ratio}">
          <img src="${ART.esc(cfg.hippo)}" alt="" draggable="false"><canvas class="br-plaque"></canvas>
          <img class="br-face" src="${ART.esc(cfg.face)}" alt="" draggable="false"><img class="br-happy" src="${ART.esc(cfg.happy)}" alt="" draggable="false">
          ${cfg.teeth.map(([x, y, w, h]) => `<span class="br-tooth" style="left:${pct(x)};top:${pct(y)};width:${pct(w)};height:${pct(h)}"></span>`).join('')}
        </div></div>
        <img class="br-brush idle home" src="${ART.esc(cfg.toothbrush)}" alt="" draggable="false">
        <div class="ws-place"></div></div>`;
      const scene = view.querySelector('.ws-scene'), body = view.querySelector('.br-hippo'), marks = [...view.querySelectorAll('.br-tooth')];
      const tool = view.querySelector('.br-brush'), place = view.querySelector('.ws-place');
      let plaque = null, mini = null, teeth = [], game = 0, ready = false, idleTimer = null, moves = 0;

      // How much plaque is left on one tooth, in pixels of the small copy.
      function left([x, y, w, h]) {
        const c = mini.canvas, d = mini.getImageData(Math.round(x * c.width), Math.round(y * c.height), Math.round(w * c.width), Math.round(h * c.height)).data;
        let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 110) n++;
        return n;
      }

      async function newGame() {
        const me = ++game;
        ready = false; place.innerHTML = '';
        body.classList.remove('clean'); body.classList.add('wait'); marks.forEach(m => m.classList.remove('clean'));
        let tex, lips;
        try { [tex, lips] = await Promise.all([cfg.plaque, cfg.face, cfg.hippo, cfg.happy].map(load)); } catch (e) { return; }
        if (me !== game) return;
        plaque = layer(BIG, cfg.ratio); mini = layer(MINI, cfg.ratio, true);
        [plaque, mini].forEach(x => {
          const { width: W, height: H } = x.canvas;
          x.fillStyle = x.createPattern(tex, 'repeat');
          x.beginPath(); cfg.teeth.forEach(t => (x.roundRect || x.rect).call(x, t[0] * W, t[1] * H, t[2] * W, t[3] * H, cfg.round * W)); x.fill();
          x.globalCompositeOperation = 'destination-out';
          x.drawImage(lips, 0, 0, W, H);               // nothing to brush behind the lips
          x.lineCap = 'round';
        });
        plaque.canvas.className = 'br-plaque';
        body.querySelector('.br-plaque').replaceWith(plaque.canvas);
        teeth = cfg.teeth.map((box, i) => ({ box, mark: marks[i], total: left(box), clean: false }));
        body.classList.remove('wait');
        ready = true; rest();
        if (A.running()) speak(say.ask);
      }

      function moveBrush(x, y) {
        const r = scene.getBoundingClientRect();
        tool.style.left = (x - r.left) / r.width * 100 + '%'; tool.style.top = (y - r.top) / r.height * 100 + '%';
        tool.classList.remove('idle', 'home');
        clearTimeout(idleTimer); idleTimer = setTimeout(() => tool.classList.add('idle'), cfg.hintMs);
      }
      const rest = () => { tool.style.left = tool.style.top = ''; tool.classList.remove('away'); tool.classList.add('idle', 'home'); };

      const stopRub = K.rub(scene, (x, y, px, py) => {
        if (!ready) return;
        moveBrush(x, y);
        const r = plaque.canvas.getBoundingClientRect(), k = cfg.size;
        const u = (x - r.left) / r.width, v = (y - r.top) / r.height, pu = (px - r.left) / r.width, pv = (py - r.top) / r.height;
        // brushing counts on or right beside the teeth, not on the forehead
        if (!cfg.teeth.some(([a, b, w, h]) => u > a - k / 2 && u < a + w + k / 2 && v > b - k / 2 && v < b + h + k / 2)) return;
        [plaque, mini].forEach(c => {
          const { width: W, height: H } = c.canvas;
          c.lineWidth = k * W; c.beginPath(); c.moveTo(pu * W, pv * H); c.lineTo(u * W + 0.01, v * H); c.stroke();
        });
        U.bubble(scene, x, y); A.fx.scrub();
        if (++moves % 3 && (x !== px || y !== py)) return;    // counting every few moves is enough
        check();
      });
      // also when the finger stops: the last strokes may not have been counted
      const lift = () => { if (ready) check(); };
      addEventListener('pointerup', lift);

      function check() {
        teeth.filter(t => !t.clean && left(t.box) <= t.total * (1 - cfg.doneAt)).forEach(t => {
          t.clean = true; t.mark.classList.add('clean');
          const { width: W, height: H } = plaque.canvas, [x, y, w, h] = t.box;
          plaque.clearRect(x * W, y * H, w * W, h * H);        // the last specks go too
          A.fx.ding(); U.sparks(t.mark, '#ffc93c');
        });
        if (teeth.every(t => t.clean)) finish();
      }

      async function finish() {
        const me = game;
        ready = false; clearTimeout(idleTimer);
        body.classList.add('clean');
        rest(); tool.classList.remove('idle'); tool.classList.add('away');
        await speak(say.done);
        if (me !== game) return;
        U.finish({ work: body, place, colors: ['#ffffff', '#4da3ff', '#ff8fb8'], viewMs: cfg.greatPauseMs }).then(() => { if (me === game) newGame(); });
      }

      newGame();
      return {
        restart: newGame,
        unmount() {
          game++; ready = false; clearTimeout(idleTimer); stopRub(); removeEventListener('pointerup', lift); A.stopVoice();
          view.classList.remove('at-map-view'); view.style.removeProperty('--at-sky'); document.body.classList.remove('at-exploring');
        }
      };
    }
  };
})();
