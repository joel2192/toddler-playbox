/* tidy.js — 收玩具: the calm ending. After a few finished games the day turns to evening, the child
   puts the toys back in their box, shuts the lid, and the box sleeps until a parent holds the moon.
   It is part of the shell, not a game: app.js sends every route here while due() or asleep().
   Settings (how many games, which toys, times) come from content/games.json ("tidy"); after: 0 turns it off.
   On purpose there is no wrong answer, no confetti and no star here: it should wind down, not cheer up. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice;
  const KEY = 'kid.tidy';
  const config = () => K.content.games.tidy;
  const SAY = {
    soon: '再玩一個，就要收玩具囉',
    start: '玩具要回家囉，我們一起收',
    night: '玩具睡著了，晚安'
  };
  const say = id => V.speak('tidy:' + id, null, [[SAY[id], 'zh-TW']]);
  let playing = null, since = 0, goHome = () => {};

  // ---- what has been played (kept on the device, so a reload does not start the count again) ----
  function read() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* private mode */ }
    const fresh = s && Date.now() - s.t < (s.asleep ? config().restMs : config().gapMs);
    return fresh ? s : { games: [], asleep: false, t: 0 };
  }
  let mem = null;        // used when storage is not available
  const get = () => { const s = read(); return s.t || !mem ? s : mem; };
  function put(s) {
    s.t = Date.now(); mem = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
  }
  function clear() { mem = null; try { localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }

  const on = () => config().after > 0;
  const due = () => on() && get().games.length >= config().after;
  const asleep = () => on() && get().asleep;
  const soon = () => on() && get().games.length > 0 && get().games.length === config().after - 1;
  const add = game => { const s = get(); s.games.push(game); put(s); };

  // Called by ui.js when a game is finished. Says what the button after it should do.
  function ending() {
    if (!on() || !playing) return null;
    add(playing);
    if (!due()) refresh(); else document.querySelectorAll('#left i').forEach(x => x.classList.add('gone'));
    if (due()) return { icon: `<img class="td-btn" src="${ART.esc(config().open)}" alt="">`, label: '收玩具', go: () => goHome() };
    return soon() ? { say: () => Promise.race([say('soon'), U.wait(4000)]) } : null;
  }

  // Called by app.js on every change of screen. Games without an end count once they were played for a while.
  function moved(route) {
    if (on() && playing && config().endless.includes(playing) && Date.now() - since >= config().endlessMs) add(playing);
    playing = K.games[route] ? route : null; since = Date.now();
  }

  // What shows the end is coming: one little toy in the top bar per game left (each finished game
  // sends one into the box), and evening light on the scenery during the last one.
  function refresh() {
    const el = document.getElementById('left'), cfg = config(), n = cfg.after - get().games.length;
    el.hidden = !on() || due() || asleep();
    if (!el.hidden && el.children.length !== cfg.after + 1) {
      el.innerHTML = Array.from({ length: cfg.after }, (_, i) => `<i>${ART.piece(K.assets.item(cfg.always[i % cfg.always.length]))}</i>`).join('') +
        `<img src="${ART.esc(cfg.open)}" alt="">`;
      void el.offsetWidth;
    }
    [...el.querySelectorAll('i')].forEach((x, i) => x.classList.toggle('gone', i >= n));
    el.setAttribute('aria-label', `還有 ${Math.max(n, 0)} 個遊戲就收玩具`);
    // The light is a layer just in front of the backdrop, behind the game, so boards stay white.
    if (!document.getElementById('dusk')) { const d = document.createElement('div'); d.id = 'dusk'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); }
    document.body.classList.toggle('td-dusk', soon());
  }

  // Toys from the games just played, topped up from the usual ones.
  function toys() {
    const cfg = config(), out = [];
    [...new Set(get().games)].forEach(g => { const id = U.shuf(cfg.toys[g] || []).find(x => !out.includes(x)); if (id) out.push(id); });
    U.shuf(cfg.always).forEach(id => { if (!out.includes(id)) out.push(id); });
    return U.shuf(out.slice(0, cfg.count));
  }

  // The face is drawn here, so it can blink, smile, yawn and sleep. Coordinates are % of the box picture.
  const line = d => `<path d="${d}" fill="none" stroke="#5b4033" stroke-width="1.5" stroke-linecap="round"/>`;
  const dots = '<g class="td-blink" fill="#5b4033"><circle cx="39" cy="67" r="2.2"/><circle cx="61" cy="67" r="2.2"/></g>';
  const FACE = {
    awake: dots + line('M46.5 70.5q3.5 3.2 7 0'),
    happy: line('M36 68q3-3.6 6 0M58 68q3-3.6 6 0') + '<path d="M45.5 70h9q-.8 5-4.5 5t-4.5-5z" fill="#c9605a"/>',
    yawn: line('M36 67h6M58 67h6') + '<ellipse class="td-yawn" cx="50" cy="72.4" rx="3.4" ry="3.6" fill="#c9605a"/>',
    sleep: line('M36 67q3 3 6 0M58 67q3 3 6 0') + line('M48 72q2 1.4 4 0')
  };
  const face = id => `<svg viewBox="0 0 100 100" aria-hidden="true">${FACE[id]}<g fill="#f3a79c" opacity=".7"><ellipse cx="32.5" cy="71.5" rx="3" ry="1.9"/><ellipse cx="67.5" cy="71.5" rx="3" ry="1.9"/></g></svg>`;

  // Layout in the box picture (0–1): lid top, back of the opening, bottom of the box.
  const BOX = { top: 0.193, rim: 0.548, base: 0.823 };

  function mount(view) {
    const cfg = config(), src = ART.esc;
    view.classList.add('at-map-view'); document.body.classList.add('at-exploring');
    view.style.setProperty('--at-sky', cfg.sky);
    view.innerHTML = `<div class="td-room"><img src="${src(cfg.dusk)}" alt="" draggable="false"><img class="td-night" src="${src(cfg.night)}" alt="" draggable="false"></div>
      <div class="td-play">
        <img class="td-box td-lid" src="${src(cfg.open)}" alt="" draggable="false">
        <img class="td-box td-back" src="${src(cfg.open)}" alt="" draggable="false">
        <img class="td-box td-front" src="${src(cfg.open)}" alt="" draggable="false">
        <img class="td-box td-shut" src="${src(cfg.closed)}" alt="" draggable="false">
        <div class="td-box td-face"></div>
        <button class="td-close" aria-label="蓋上蓋子" hidden></button>
      </div>
      <button class="ib hold td-wake" aria-label="重新開始（家長按住）">${U.ICON.moon(28)}</button>`;
    const play = view.querySelector('.td-play'), faceEl = view.querySelector('.td-face'), lid = view.querySelector('.td-close');
    const list = asleep() ? [] : toys().map(id => ({ id, el: null, in: -1, at: null }));
    let alive = true, shut = false, inside = 0, timers = [], idle = [], g = null;
    const later = (fn, ms) => { const t = setTimeout(() => { if (alive) fn(); }, ms); timers.push(t); return t; };

    list.forEach(t => {
      const s = K.assets.item(t.id), el = document.createElement('div');
      el.className = 'piece td-toy'; el.dataset.id = t.id;
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', s.label.zh);
      el.innerHTML = ART.piece(s);
      t.el = el; play.appendChild(el);
    });

    // Everything is measured from the bottom, because the room picture is cut at the top on wide screens.
    function measure() {
      const W = view.clientWidth, H = view.clientHeight, w = play.clientWidth;
      const room = Math.max(W, H * 941 / 1672) * 1672 / 941;              // height of the room picture
      const top = H - Math.min(room * 0.13, H * 0.2) - w * BOX.base;       // top of the (square) box picture
      const from = Math.max(H - room * 0.65, 64), to = top + w * BOX.top;  // free floor between wall and lid
      g = { w, top, from, to, size: Math.min(w * 0.27, Math.max(56, (to - from) * 0.62)) };
      play.style.setProperty('--box-top', top + 'px');
      list.forEach(place);
    }
    // Two rows on the floor; a toy left somewhere else stays there; toys in the box stand side by side.
    function spot(t, i) {
      if (t.in >= 0) { const z = g.w * 0.19; return { x: g.w * (0.23 + 0.135 * t.in), y: g.top + g.w * (BOX.rim - 0.035) - z * 0.22, z }; }
      if (t.at) return { x: t.at[0] * g.w, y: t.at[1] * view.clientHeight, z: g.size };
      const n = Math.ceil(list.length / 2), back = i < n, k = back ? i : i - n, of = back ? n : list.length - n;
      return { x: g.w * (of === 1 ? 0.5 : (back ? 0.17 : 0.3) + (back ? 0.66 : 0.4) * k / (of - 1)), y: back ? g.from + g.size * 0.5 : g.to - g.size * 0.42, z: g.size };
    }
    function place(t, i) {
      const p = spot(t, i);
      Object.assign(t.el.style, { left: p.x - p.z / 2 + 'px', top: p.y - p.z / 2 + 'px', width: p.z + 'px', height: p.z + 'px' });
    }
    const mood = id => { faceEl.innerHTML = face(id); faceEl.dataset.mood = id; };
    const night = n => play.parentNode.style.setProperty('--night', n);

    // Put one toy in the box. slow: it walks there by itself.
    function putIn(t, slow) {
      if (t.in >= 0) return;
      const el = t.el, a = el.getBoundingClientRect();
      t.in = inside++; el.dataset.busy = 1; el.style.transform = '';
      el.classList.remove('back', 'nudge');
      place(t, 0);
      const b = el.getBoundingClientRect();
      const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2, k = a.width / b.width;
      const ms = slow ? 1400 : 420;
      el.classList.add('fly');
      el.animate([{ transform: `translate(${dx}px,${dy}px) scale(${k})` },
        { transform: `translate(${dx * 0.3}px,${Math.min(dy, 0) - g.w * 0.16}px) scale(${(k + 1) / 2})`, offset: 0.6 },
        { transform: 'none' }], { duration: ms, easing: 'ease-in-out' });
      later(() => { el.classList.add('in'); }, ms * 0.7);                  // now it passes behind the front of the box
      later(() => {
        el.classList.remove('fly');
        A.fx.knock(1 - t.in / list.length * 0.6);                          // each one a little softer
        night(0.6 * inside / list.length);
        mood('happy');
        if (inside < list.length) later(() => { if (!shut && faceEl.dataset.mood === 'happy') mood('awake'); }, 900);
        else later(ready, 700);
      }, ms);
      wait();
    }

    // All in: the box yawns and waits for the lid.
    function ready() {
      mood('yawn'); lid.hidden = false; view.classList.add('td-ready'); wait();
    }
    function close() {
      if (shut || lid.hidden) return;
      shut = true; lid.hidden = true; idle.forEach(clearTimeout);
      const s = get(); s.asleep = true; put(s);
      view.classList.remove('td-ready'); view.classList.add('td-closing');
      later(() => {
        A.fx.knock(0.5); sleep();
        later(() => say('night'), 900);
      }, 380);
    }
    function sleep() { shut = true; view.classList.remove('td-closing'); view.classList.add('td-asleep'); mood('sleep'); night(1); }

    // Nobody touches it: first a toy (or the lid) wiggles, then it goes by itself, so nobody gets stuck here.
    function wait() {
      idle.forEach(clearTimeout); idle = [];
      if (shut) return;
      const next = list.find(t => t.in < 0);
      idle.push(later(() => { if (next) { next.el.classList.remove('nudge'); void next.el.offsetWidth; next.el.classList.add('nudge'); } }, cfg.hintMs));
      idle.push(later(() => { if (next && next.el.classList.contains('drag')) wait(); else if (next) putIn(next, true); else close(); }, cfg.helpMs));
    }

    const stopDrag = K.drag(play, {
      onDrop(p, info) {
        const t = list.find(x => x.el === p), r = play.getBoundingClientRect(), x = info.cx - r.left, y = info.cy - r.top;
        const tapped = Math.hypot(info.dx, info.dy) < 12;
        const near = x > g.w * 0.02 && x < g.w * 0.98 && y > g.to - g.size * 0.15 && y < g.top + g.w * 0.95;
        if (tapped || near) { putIn(t); return true; }
        const half = g.size / 2, H = view.clientHeight;                    // it stays where it was left
        t.at = [Math.min(Math.max(x, half), g.w - half) / g.w, Math.min(Math.max(y, half), H - half) / H];
        p.style.transform = ''; place(t, 0); wait();
        return true;
      }
    });
    const touched = () => { if (shut) { if (view.classList.contains('td-asleep')) A.fx.snore(); } else wait(); };
    view.addEventListener('pointerdown', touched);
    // The lid: a tap or a swipe down, both are a pointer going down on it.
    lid.addEventListener('pointerdown', close); lid.addEventListener('click', close);
    const stopHold = U.hold(view.querySelector('.td-wake'), K.content.games.parentHoldMs, () => { clear(); goHome(); });
    window.addEventListener('resize', measure);

    measure();
    if (asleep()) sleep();
    else { mood('awake'); night(0); later(() => say('start'), 500); wait(); }

    return {
      unmount() {
        alive = false; timers.forEach(clearTimeout); stopDrag(); stopHold(); A.stopVoice();
        view.removeEventListener('pointerdown', touched); window.removeEventListener('resize', measure);
        view.classList.remove('at-map-view', 'td-ready', 'td-closing', 'td-asleep');
        view.style.removeProperty('--at-sky'); view.style.removeProperty('--night'); document.body.classList.remove('at-exploring');
      }
    };
  }

  // Words a parent can record (parent mode, "shared").
  function voices() {
    const icon = `<img class="td-btn" src="${ART.esc(config().closed)}" alt="">`;
    const word = (id, label) => ({ key: 'tidy:' + id, label, icon, tts: [[SAY[id], 'zh-TW']] });
    return on() ? [word('soon', '最後一個遊戲之前'), word('start', '開始收玩具'), word('night', '收完，說晚安')] : [];
  }

  // go: shows the home screen — or this one, while due() or asleep().
  function init(go) {
    goHome = go; U.setEnding(ending);
    // Opened again after a long rest, with the night screen still there: a new day.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && document.querySelector('.td-asleep') && !asleep()) { clear(); goHome(); }
    });
  }

  K.tidy = { init, due, asleep, moved, refresh, mount, voices };
})();
