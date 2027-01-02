/* touch.js — dragging pieces with any number of fingers at once,
   plus the guard against accidental back-swipe, pull-to-refresh and pinch zoom. */
(function () {
  const K = (window.Kid = window.Kid || {});

  // drag(root, {onDrop}) makes every .piece[data-id] inside root draggable.
  // onDrop(piece, info) returns:
  //   true     – the game took the piece (it animates or removes it itself)
  //   'shake'  – wrong place: slide back and shake
  //   anything else – slide back quietly
  // Returns a function that removes the listeners.
  function drag(root, opt) {
    const active = new Map();
    const down = e => {
      const p = e.target.closest('.piece[data-id]');
      if (!p || p.dataset.busy) return;
      for (const d of active.values()) if (d.p === p) return;
      e.preventDefault();
      try { p.setPointerCapture(e.pointerId); } catch (_) {}
      // Caught while still sliding back: go on from where it is now, or it would jump away from the finger.
      const t = getComputedStyle(p).transform, m = new DOMMatrix(t === 'none' ? '' : t), ox = m.e, oy = m.f;
      p.classList.remove('back', 'shake'); p.classList.add('drag');
      active.set(e.pointerId, { p, x: e.clientX - ox, y: e.clientY - oy, dx: ox, dy: oy });
      if (ox || oy) p.style.transform = `translate(${ox}px,${oy}px) scale(1.06)`;
    };
    const move = e => {
      const d = active.get(e.pointerId); if (!d) return;
      d.dx = e.clientX - d.x; d.dy = e.clientY - d.y;
      d.p.style.transform = `translate(${d.dx}px,${d.dy}px) scale(1.06)`;
    };
    const up = e => {
      const d = active.get(e.pointerId); if (!d) return;
      active.delete(e.pointerId);
      const p = d.p; p.classList.remove('drag');
      if (!p.isConnected) return;
      const r = p.getBoundingClientRect();
      const info = { dx: d.dx, dy: d.dy, cx: r.left + r.width / 2, cy: r.top + r.height / 2, rect: r };
      const res = e.type === 'pointercancel' ? false : opt.onDrop(p, info);
      if (res === true) return;
      p.classList.add('back'); p.style.transform = '';
      if (res === 'shake') { void p.offsetWidth; p.classList.add('shake'); }
    };
    root.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      root.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      active.clear();
    };
  }

  // rub(root, fn): rubbing with any number of fingers (e.g. a sponge). fn(x, y, px, py) gets the point
  // now and that finger's point before (the same on touch-down). Buttons inside root still work.
  // Returns a function that removes the listeners.
  function rub(root, fn) {
    const last = new Map();
    const down = e => { if (e.target.closest('button')) return; last.set(e.pointerId, [e.clientX, e.clientY]); fn(e.clientX, e.clientY, e.clientX, e.clientY); };
    const move = e => { const p = last.get(e.pointerId); if (!p) return; last.set(e.pointerId, [e.clientX, e.clientY]); fn(e.clientX, e.clientY, p[0], p[1]); };
    const up = e => last.delete(e.pointerId);
    root.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      root.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      last.clear();
    };
  }

  // Which of nodes contains the point (x, y)?
  // hit(nodes, x, y, above): the node under (x, y). above (0–1) also counts the space right above
  // each node, as a part of its height — e.g. letting go over a bucket's opening.
  function hit(nodes, x, y, above = 0) {
    for (const n of nodes) { const b = n.getBoundingClientRect(); if (x > b.left && x < b.right && y > b.top - b.height * above && y < b.bottom) return n; }
    return null;
  }

  // Guard: block system gestures that make kids leave the game by accident.
  function guard() {
    let y0 = 0;
    document.addEventListener('touchstart', e => {
      // A second finger means a pinch is starting: stop it before the browser zooms.
      // (Pieces are still dragged by pointer events, so two-finger dragging keeps working.)
      if (e.touches.length > 1) { e.preventDefault(); return; }
      const t = e.touches[0]; y0 = t.clientY;
      if ((t.clientX < 16 || t.clientX > innerWidth - 16) && !e.target.closest('button')) e.preventDefault();
    }, { passive: false });
    document.addEventListener('touchmove', e => {
      if (e.touches.length > 1) { e.preventDefault(); return; }
      // panels that scroll on their own (e.g. parent mode) may scroll back up
      const sc = e.target.closest && e.target.closest('[data-scroll]');
      if (sc && sc.scrollTop > 0) return;
      const top = (document.scrollingElement || document.documentElement).scrollTop <= 0;
      if (top && e.touches[0].clientY > y0) e.preventDefault();
    }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('contextmenu', e => { if (e.target.closest('main,#view')) e.preventDefault(); });
    try {
      history.pushState(null, '', location.href);
      addEventListener('popstate', () => { try { history.pushState(null, '', location.href); } catch (e) {} });
    } catch (e) {}
  }

  K.drag = drag; K.rub = rub; K.hit = hit; K.guard = guard;
})();
