/* home.js — the home screen as a little map: the games sit along a winding path, one round
   stop each, with trees and flowers beside it. The stop of the game played last gets a star.
   It also remembers the last game, so the app can open straight into it (Kid.home.last()).
   Layout is drawn in a 390-wide box and scaled to the screen; only positions live here,
   the pictures on the stops come from each game's tile(). It also draws the world map
   used as the second level for animal boards and habitats. */
(function () {
  const K = window.Kid;
  const KEY = 'kid.last';
  const W = 390, STOP = 132;
  // Stop centres: uneven on purpose, so the path does not zigzag like a staircase.
  const XS = [95, 290, 215, 85, 180, 300, 110, 250];
  const GAPS = [150, 200, 140, 200, 160, 170, 230, 180];

  function stops(n) {
    const out = [];
    let y = 120;
    for (let i = 0; i < n; i++) {
      out.push({ x: XS[i % XS.length], y });
      y += GAPS[i % GAPS.length];
    }
    return out;
  }

  // A smooth curve through the points (Catmull-Rom turned into cubic Béziers).
  function curve(pts) {
    let d = `M${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x} ${p2.y}`;
    }
    return d;
  }

  const tree = (x, y, s, dark) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<rect x="-4" y="6" width="8" height="20" rx="3" class="hm-trunk"/><circle r="20" class="${dark ? 'hm-leaf2' : 'hm-leaf'}"/></g>`;
  const flowers = (x, y) => [0, 1, 2].map(i =>
    `<circle cx="${x + i * 26}" cy="${y + (i % 2) * 8}" r="6" class="${i % 2 ? 'hm-petal2' : 'hm-petal'}"/>` +
    `<circle cx="${x + i * 26}" cy="${y + (i % 2) * 8}" r="2.5" class="hm-pollen"/>`).join('');

  function scenery(pts, H) {
    let s = `<rect width="${W}" height="${H}" class="hm-grass"/>` +
      `<rect width="${W}" height="240" class="hm-sky"/>` +
      `<ellipse cx="200" cy="420" rx="360" ry="230" class="hm-grass"/>` +
      `<rect x="196" y="40" width="76" height="28" rx="14" class="hm-cloud"/>` +
      `<rect x="236" y="150" width="92" height="30" rx="15" class="hm-cloud"/>`;
    // gentle hills further down, alternating sides
    for (let y = 620, i = 0; y < H - 100; y += 420, i++) {
      s += `<ellipse cx="${i % 2 ? 330 : 60}" cy="${y}" rx="240" ry="190" class="hm-hill"/>`;
    }
    // beside each stop, on the side away from it: a tree, sometimes flowers
    pts.forEach((p, i) => {
      const side = p.x < W / 2 ? 1 : -1, tx = p.x + side * 112;
      if (tx > 20 && tx < W - 20) s += tree(tx, p.y + 18, 1, i % 2);
      if (i % 3 === 1) s += flowers(p.x < W / 2 ? 250 : 30, p.y + 100);
    });
    return s;
  }

  function render(view, list, lastGame) {
    const pts = stops(list.length);
    const H = pts[pts.length - 1].y + 170;
    const path = curve([{ x: pts[0].x - 70, y: 40 }, ...pts, { x: 200, y: H + 40 }]);
    const pct = (v, of) => (v / of * 100).toFixed(3) + '%';
    const ART = K.art;
    view.innerHTML = `<div class="hm" style="aspect-ratio:${W}/${H}">
      <svg class="hm-bg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${scenery(pts, H)}
        <path d="${path}" class="hm-road"/><path d="${path}" class="hm-dash"/></svg>
      ${list.map((g, i) => `<button class="hm-stop" data-go="${g.go}" aria-label="${ART.esc(g.label)}${g.id === lastGame ? '（上次玩的）' : ''}"
        style="left:${pct(pts[i].x, W)};top:${pct(pts[i].y, H)};width:${pct(STOP, W)}">${g.tile}</button>`).join('')}
      ${list.some(g => g.id === lastGame) ? (() => {
        const p = pts[list.findIndex(g => g.id === lastGame)];
        return `<span class="hm-pin" aria-hidden="true" style="left:${pct(p.x, W)};top:${pct(p.y - STOP / 2 - 6, H)}">${K.ui.ICON.star(26)}</span>`;
      })() : ''}
    </div>`;
  }

  // The game played last, and whether it was recent enough to open straight into it.
  function last() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
  }
  function remember(route, mode) {
    try { localStorage.setItem(KEY, JSON.stringify({ route, mode: mode || null, t: Date.now() })); } catch (e) { /* private mode */ }
  }
  function resume(maxMs) {
    const l = last();
    return l && K.games[l.route] && Date.now() - l.t < maxMs ? l : null;
  }

  // Second level drawn as one big map (content: games.worldMap): each choice stands on its own
  // part of the map, shown by its first animal. Tapping it opens that board / habitat.
  function world(view, game, list) {
    const M = K.content.games.worldMap, ART = K.art;
    view.innerHTML = `<div class="wm" style="aspect-ratio:${M.ratio[0]}/${M.ratio[1]}">
      <img class="wm-bg" src="${ART.esc(M.src)}" alt="" draggable="false">
      ${list.filter(c => M.spots[c.id]).map(c => `<button class="wm-spot" data-go="${ART.esc(game)}" data-mode="${ART.esc(c.id)}" aria-label="${ART.esc(c.label)}"
        style="left:${M.spots[c.id][0]}%;top:${M.spots[c.id][1]}%"><img src="${ART.esc(c.item.art.src)}" alt="" draggable="false"></button>`).join('')}
    </div>`;
  }

  // Home stop for a map group of a game that has other groups too: a round window onto the map
  // with one animal in front, so it looks different from the game's own tile.
  function groupTile(game, group) {
    const M = K.content.games.worldMap, ART = K.art;
    const it = game.choices().filter(c => group.sets.includes(c.id)).map(c => c.item);
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="hm-clip-${ART.esc(group.id)}"><circle cx="50" cy="50" r="50"/></clipPath></defs>` +
      `<image href="${ART.esc(M.src)}" x="-8" y="-30" width="116" height="206" preserveAspectRatio="xMidYMid slice" clip-path="url(#hm-clip-${ART.esc(group.id)})"/>` +
      (it[0] ? `<image href="${ART.esc(it[0].art.src)}" x="16" y="18" width="68" height="68"/>` : '') + '</svg>';
  }

  K.home = { render, last, remember, resume, world, groupTile };
})();
