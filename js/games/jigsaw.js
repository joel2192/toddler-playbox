/* jigsaw.js — 拼拼圖: put a picture back together (number of pieces: "pieces" in games.json).
   Pictures and cut layouts come from content/games.json ("jigsaw") and its data file
   (img/jigsaw/layouts.json: polygons in the picture's pixel space). Each piece is the picture
   clipped by its polygon, so the outer edge follows the object, not a square.
   The board shows the object's outline carved in with faint lines where the pieces meet.
   A piece dropped near its own place snaps in; anywhere else on the board it shakes back.
   Shared edges get jigsaw knobs (Kid.art.jigsaw.knobs) unless the layout already includes them. When the picture is whole it stays on screen
   to be looked at and tapped (Kid.ui.finish), then confetti, "great" and a replay button. */
(function () {
  const K = window.Kid, ART = K.art, A = K.audio, U = K.ui, V = K.voice, J = ART.jigsaw;

  const cfg = () => K.content.games.jigsaw;
  const data = () => cfg().dataFile;
  const cut = {};                                        // layout|n -> polygons with knobs
  const polys = (layout, n) => {
    const key = layout + '|' + n;
    if (!cut[key]) {
      const entry = data().items[layout];
      const polygons = entry.layouts[String(n)].map(p => p.polygon);
      cut[key] = entry.precut ? polygons : J.knobs(polygons);
    }
    return cut[key];
  };
  const src = pic => K.assets.item(pic.item).art.src;

  // Home icon: a picture (jigsaw.icon in games.json) put together, its last piece lifted out and turned.
  // The rest is one clipped image, so no hairline seams show between pieces.
  let iconN = 0;
  function icon(n) {
    const c = cfg(), pic = c.pictures.find(p => p.layout === c.icon) || c.pictures[0];
    const size = data().canvas.width, ps = polys(pic.layout, n), lift = ps.length - 1, m = size * 0.1, id = 'jgi' + (++iconN);
    const b = J.bbox(ps[lift]), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const pts = p => p.map(q => q.join(',')).join(' ');
    return `<svg viewBox="${-m} ${-m} ${size + 2 * m} ${size + 2 * m}" aria-hidden="true" overflow="visible">` +
      `<clipPath id="${id}">${ps.filter((p, i) => i !== lift).map(p => `<polygon points="${pts(p)}"/>`).join('')}</clipPath>` +
      `<image href="${ART.esc(src(pic))}" width="${size}" height="${size}" clip-path="url(#${id})"/>` +
      `<g transform="translate(${size * 0.1} ${-size * 0.06}) rotate(14 ${cx} ${cy})">` +
      J.piece(src(pic), ps[lift], size).replace('<svg ', `<svg x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" `) + '</g></svg>';
  }

  K.games.jigsaw = {
    tile: () => icon(cfg().pieces),

    mount(view, api) {
      const c = cfg(), size = data().canvas.width;
      view.innerHTML = '<div class="jg-board"><div class="jg-pic"></div></div><div class="tray jg-tray"></div>';
      const pic = view.querySelector('.jg-pic'), tray = view.querySelector('.jg-tray');
      let st = null;

      // Lay the pieces out in rows (in their shuffled order) with a little random shift and turn,
      // so they look scattered but never cover each other. Returns spots and the height needed.
      function scatter(boxes, k, W) {
        const pad = 14, gap = 24, rows = [[]];
        let x = pad;
        boxes.forEach((b, j) => {
          const w = b.w * k, h = b.h * k, r = Math.round(Math.random() * 16 - 8), t = Math.abs(r) * Math.PI / 180;
          const ow = w * Math.cos(t) + h * Math.sin(t), oh = h * Math.cos(t) + w * Math.sin(t);   // size once turned
          if (x + ow > W - pad && rows[rows.length - 1].length) { rows.push([]); x = pad; }
          rows[rows.length - 1].push({ j, w, h, ow, oh, r }); x += ow + gap;
        });
        const out = [];
        let y = pad;
        rows.forEach(row => {
          const rw = row.reduce((a, o) => a + o.ow, 0) + gap * (row.length - 1), rh = Math.max(...row.map(o => o.oh));
          let rx = Math.max(pad, (W - rw) / 2);
          row.forEach(o => {
            const cx = rx + o.ow / 2 + (Math.random() - 0.5) * gap * 0.5, cy = y + rh / 2 + (rh - o.oh) * (Math.random() - 0.5);
            out[o.j] = { x: Math.round(cx - o.w / 2), y: Math.round(cy - o.h / 2), r: o.r };   // turned around its middle
            rx += o.ow + gap;
          });
          y += rh + gap;
        });
        return { spots: out, h: Math.round(y - gap + pad) };
      }
      const pct = b => `left:${b.x / size * 100}%;top:${b.y / size * 100}%;width:${b.w / size * 100}%;height:${b.h / size * 100}%`;
      function newGame(n, prev) {
        // go through the pictures in a shuffled order, never the same one twice in a row
        let order = prev && prev.order && prev.order.length ? prev.order : U.shuf(c.pictures.map((p, i) => i));
        const next = order[0];
        order = order.slice(1);
        st = { n, pic: next, order, tray: U.shuf([...Array(n).keys()]), placed: [], spots: null, trayH: 0, k: 0 };
        render();
      }
      function render() {
        const p = c.pictures[st.pic], ps = polys(p.layout, st.n), s = src(p);
        pic.innerHTML = J.board(s, ps, size) + ps.map((poly, i) =>
          `<div class="jg-slot" data-id="${i}" style="${pct(J.bbox(poly))}">${st.placed.includes(i) ? J.piece(s, poly, size) : ''}</div>`).join('');
        // Pieces lie scattered in the tray, a little turned, so the picture doesn't show before it is built.
        // The turn is on an inner element: turning the piece itself would also turn its drag, and it would drift off the finger.
        // They are a bit smaller than on the board (trayScale); st.spots keeps where they lie so a reload looks the same.
        const W = tray.clientWidth, pw = pic.getBoundingClientRect().width || W;
        if (!st.spots) {
          // shrink the pieces a little if they would not fit on the screen below the board
          // (measured from the top of the page, and leaving out the page's own bottom padding)
          const top = tray.getBoundingClientRect().top + scrollY, below = parseFloat(getComputedStyle(view).paddingBottom) || 0;
          const room = Math.max(160, innerHeight - top - below);
          let k = pw * c.trayScale / size, sc;
          for (let t = 0; t < 8; t++) { sc = scatter(st.tray.map(i => J.bbox(ps[i])), k, W); if (sc.h <= room) break; k *= 0.9; }
          st.spots = sc.spots; st.trayH = sc.h; st.k = k;
        }
        const k = st.k;
        tray.style.height = st.trayH + 'px';
        tray.innerHTML = st.tray.map((i, j) => {
          if (st.placed.includes(i)) return '';
          const b = J.bbox(ps[i]), sp = st.spots[j];
          return `<div class="piece" data-id="${i}" role="img" aria-label="拼圖第 ${i + 1} 塊" style="width:${b.w * k}px;left:${sp.x}px;top:${sp.y}px"><span class="jg-turn" style="rotate:${sp.r}deg">${J.piece(s, ps[i], size)}</span></div>`;
        }).join('');
      }

      const stopDrag = K.drag(tray, {
        onDrop(el, info) {
          const i = +el.dataset.id, slot = pic.querySelector(`.jg-slot[data-id="${i}"]`), b = pic.getBoundingClientRect();
          // It snaps in when its own place is the nearest one to where it was dropped,
          // and the drop is within snap (part of the picture's width) of that place's middle.
          const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
          const dist = el2 => { const [x, y] = mid(el2.getBoundingClientRect()); return Math.hypot(info.cx - x, info.cy - y); };
          const nearest = [...pic.querySelectorAll('.jg-slot')].filter(x => !st.placed.includes(+x.dataset.id)).sort((p, q) => dist(p) - dist(q))[0];
          const ok = nearest === slot && dist(slot) < b.width * c.snap;
          const onBoard = info.cx > b.left && info.cx < b.right && info.cy > b.top && info.cy < b.bottom;
          if (!ok) { if (onBoard) { A.fx.no(); return 'shake'; } return false; }
          const p = c.pictures[st.pic];
          st.placed.push(i);
          el.remove();
          slot.innerHTML = J.piece(src(p), polys(p.layout, st.n)[i], size);
          A.fx.ding(); U.sparks(slot, K.assets.item(p.item).color.hex);
          if (st.placed.length === st.n) {
            const game = st, item = K.assets.item(p.item);
            // only the whole picture is left (pieces, carved board and lines go), so nothing doubles up when it bounces
            pic.innerHTML = `<img class="jg-whole" src="${ART.esc(src(p))}" alt="" draggable="false">`;
            // quiet finish: look at the picture (tap it to make it bounce), then confetti, "great", replay button
            U.finish({ work: pic, place: tray, colors: [item.color.hex], viewMs: c.viewMs })
              .then(() => { if (st === game) newGame(st.n, st); });
          }
          return true;
        }
      });

      const saved = api.restore;
      if (saved && saved.tray && saved.placed && saved.placed.length < saved.n && saved.n === c.pieces) { st = saved; render(); } else newGame(c.pieces);

      return { restart: () => newGame(st.n, st), state: () => st, unmount: stopDrag };
    }
  };
})();
