/* ui.js — shared screens and effects: the win screen, confetti, sparks, icons. */
(function () {
  const K = (window.Kid = window.Kid || {});
  const $ = id => document.getElementById(id);
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shuf = a => { a = a.slice(); for (let i = a.length; i > 1;) { const j = Math.floor(Math.random() * i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const I = (d, w = 30, extra = '') => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
  const ICON = {
    home: w => I('<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>', w),
    restart: w => I('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>', w),
    next: w => I('<path d="M5 12h13"/><path d="M13 6l6 6-6 6"/>', w),
    play: w => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true"><path d="M8.5 5.5v13a1 1 0 0 0 1.5.86l10-6.5a1 1 0 0 0 0-1.72l-10-6.5a1 1 0 0 0-1.5.86z" fill="currentColor"/></svg>`,
    speaker: w => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>`,
    gear: w => I('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/><circle cx="12" cy="12" r="6.3"/>', w),
    mic: w => I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>', w),
    stop: w => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/></svg>`,
    check: w => I('<path d="M5 12.5l4.5 4.5L19 7.5"/>', w),
    close: w => I('<path d="M6 6l12 12M18 6 6 18"/>', w),
    back: w => I('<path d="M15 5l-7 7 7 7"/>', w),
    undo: w => I('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', w),
    moon: w => I('<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>', w),
    star: w => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2 6.1 20.4l1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffc93c" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>`
  };

  let fxRun = 0;
  function stopFx() { fxRun++; const c = $('fx'); c.getContext('2d').clearRect(0, 0, c.width, c.height); }
  function confetti(cols) {
    if (reduce()) return;
    const run = ++fxRun;
    const c = $('fx'), x = c.getContext('2d'), d = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
    c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0);
    const ps = Array.from({ length: 140 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, r: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.3, s: 6 + Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)] }));
    const t0 = performance.now();
    const loop = now => {
      if (run !== fxRun) return;
      x.clearRect(0, 0, W, H);
      for (const p of ps) { p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
      if (now - t0 < 4000) requestAnimationFrame(loop); else x.clearRect(0, 0, W, H);
    };
    requestAnimationFrame(loop);
  }

  function sparks(h, c) {
    if (reduce()) return;
    for (let i = 0; i < 8; i++) {
      const d = document.createElement('span'), a = Math.PI * 2 / 8 * i + Math.random() * 0.4, r = h.offsetWidth * (0.45 + Math.random() * 0.2);
      d.className = 'spark'; d.style.background = i % 2 ? c : '#fff'; h.appendChild(d);
      d.animate([
        { transform: 'translate(0,0) scale(.4)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(1)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${Math.cos(a) * r * 1.15}px,${Math.sin(a) * r * 1.15}px) scale(.2)`, opacity: 0 }
      ], { duration: 520, easing: 'ease-out' }).onfinish = () => d.remove();
    }
  }

  // Win screen. Resolves with 'replay' or 'next'.
  // Every finished game goes through win() or finish(). ending() (set by tidy.js) may change what comes next:
  //   { icon, label, go } – the button leaves the game instead; { say } – something is said as the next game begins.
  let winDone = null, winEnd = null, ending = () => null;
  const setEnding = fn => { ending = fn; };
  // Resolves when that is said; a game that speaks first (listen) waits for it.
  let saying = Promise.resolve();
  const said = () => saying;
  function endButton(b, end, w) {
    b.innerHTML = end && end.icon ? end.icon : ICON.restart(w);
    b.setAttribute('aria-label', end && end.label ? end.label : '再玩一次');
  }
  function win(o = {}) {
    winEnd = ending(); endButton($('replay'), winEnd, 52);
    $('next').hidden = !o.next;
    $('win').classList.add('on');
    confetti(o.colors || Object.values(K.content.theme.colors).map(c => c.hex));
    return new Promise(res => { winDone = res; });
  }
  // A quieter finish (being tried in the jigsaw): the finished work stays on screen and bounces;
  // tapping it bounces it again. After viewMs: confetti and "great", then a replay button fades in
  // where the pieces were (no overlay covering the work). Resolves when the button is pressed.
  // o: { work: element to show off, place: element to put the button in, colors, viewMs }
  function finish(o) {
    const bounce = () => { o.work.classList.remove('done-pop'); void o.work.offsetWidth; o.work.classList.add('done-pop'); };
    const tap = () => { bounce(); K.audio.fx.ding(); sparks(o.work, (o.colors || [])[0] || '#ffc93c'); };
    const end = ending();
    o.work.addEventListener('click', tap);
    o.work.classList.add('done-tap');
    bounce();
    o.place.innerHTML = '';
    return wait(o.viewMs || 3000).then(() => {
      if (!o.work.isConnected) return new Promise(() => {});
      confetti(o.colors || Object.values(K.content.theme.colors).map(c => c.hex));
      K.voice.great();
      return wait(900);
    }).then(() => new Promise(res => {
      if (!o.place.isConnected) return;
      o.place.innerHTML = `<div class="done-row"><button class="big done-again" aria-label="再玩一次">${ICON.restart(56)}</button></div>`;
      const b = o.place.querySelector('.done-again');
      endButton(b, end, 56);
      b.addEventListener('click', () => {
        if (b.disabled) return;
        b.disabled = true;
        if (end && end.go) { stopFx(); end.go(); return; }
        if (end && end.say) saying = end.say();
        o.work.removeEventListener('click', tap); o.work.classList.remove('done-tap', 'done-pop'); stopFx(); res('replay');
      });
    }));
  }
  // A full-screen picture behind a game (e.g. a forest behind the forest board); null takes it away.
  function backdrop(src) {
    // A fixed layer of its own: iPhone Safari ignores background-attachment:fixed and stretches the
    // picture over the whole page, which looked broken when scrolled to the bottom.
    let el = document.getElementById('backdrop');
    if (!el) { el = document.createElement('div'); el.id = 'backdrop'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el); }
    el.style.backgroundImage = src ? `url('${encodeURI(src)}')` : '';
    el.hidden = !src;
  }
  function hideWin() { $('win').classList.remove('on'); winDone = null; winEnd = null; }
  function initWin() {
    $('replay').addEventListener('click', () => {
      const f = winDone, end = winEnd;
      if (!f) return;
      hideWin();
      if (end && end.go) { end.go(); return; }
      if (end && end.say) saying = end.say();                  // never wait here: a pause looks like a frozen game
      f('replay');
    });
    $('next').addEventListener('click', () => { const f = winDone; hideWin(); f && f('next'); });
  }

  // hold(button, ms, fn): fn runs only after the button is held for ms (0 = a normal tap).
  // While held the button gets .holding, which draws a filling ring (see .hold in app.css).
  // Keeps toddlers from switching things by accident. Returns a function that removes it.
  function hold(btn, ms, fn) {
    let t = null;
    const cancel = () => { clearTimeout(t); t = null; btn.classList.remove('holding'); };
    const down = e => {
      e.preventDefault();
      if (!ms) { fn(); return; }
      btn.style.setProperty('--hold', ms + 'ms');
      btn.classList.add('holding');
      t = setTimeout(() => { cancel(); fn(); }, ms);
    };
    btn.addEventListener('pointerdown', down);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(x => btn.addEventListener(x, cancel));
    return () => { cancel(); btn.removeEventListener('pointerdown', down); };
  }

  K.ui = { wait, shuf, ICON, confetti, stopFx, sparks, win, finish, backdrop, hideWin, initWin, setEnding, said, hold };
  K.games = K.games || {}; // each file in js/games/ adds itself here
})();
