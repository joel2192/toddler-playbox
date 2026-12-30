/* app.js — the shell: start screen, home screen (two levels), switching games, saved state.
   The home map itself is drawn by home.js; opening the app again within resumeMs goes
   straight back to the game played last.
   The whole app is one page, so sound is switched on once with the start
   button and stays on when moving between games.
   Content (items, sounds, game settings) is loaded from content/ first. */
(function () {
  const K = window.Kid, A = K.audio, U = K.ui;
  const $ = id => document.getElementById(id);

  // Icons in the fixed parts of the page
  $('home').innerHTML = U.ICON.home(32);
  $('gob').innerHTML = U.ICON.play(60);
  $('gospk').innerHTML = U.ICON.speaker(44);
  $('winstar').innerHTML = U.ICON.star(150);
  $('replay').innerHTML = U.ICON.restart(52);
  $('next').innerHTML = U.ICON.next(52);
  U.initWin();
  K.guard();

  const view = $('view'), homeBtn = $('home');
  let cur = null, route = 'home';

  // Routes: 'home', a game id, or 'choose:<game>' — the second level of the home screen
  // for games that offer choices() (e.g. the puzzle's shape / letter / number boards).
  function go(id, restore, mode) {
    if (cur && cur.unmount) cur.unmount();
    cur = null; U.hideWin(); U.stopFx(); A.stopVoice(); U.backdrop(null);
    view.innerHTML = '';
    K.tidy.moved(id); K.tidy.refresh();
    const end = K.tidy.due() || K.tidy.asleep();       // time to put the toys away: every way leads there
    const G = K.content.games, ART = K.art;
    // 'choose:<game>' or 'choose:<game>@<group>' — a group is one home stop for part of a game's choices
    const [sub, gid] = String(id).startsWith('choose:') ? id.slice(7).split('@') : [''];
    const chooseOf = sub && K.games[sub] && K.games[sub].choices ? sub : null;
    const group = chooseOf && gid ? (G[chooseOf].homeGroups || []).find(x => x.id === gid) : null;
    route = end ? 'tidy' : chooseOf ? id : K.games[id] ? id : 'home';
    homeBtn.hidden = route === 'home' || end;
    $('pa').hidden = route !== 'home';   // parent mode: from the home screen only
    if (end) {
      cur = K.tidy.mount(view);
    } else if (route === 'home') {
      const l = K.home.last();
      const stops = G.order.filter(g => K.games[g]).flatMap(g => G[g].homeGroups
        ? G[g].homeGroups.map(x => ({ id: g + '@' + x.id, go: `choose:${g}@${x.id}`, label: x.label, tile: x.map && G[g].homeGroups.length > 1 ? K.home.groupTile(K.games[g], x) : K.games[g].tile() }))
        : [{ id: g, go: K.games[g].choices ? 'choose:' + g : g, label: G[g].label, tile: K.games[g].tile() }]);
      const lastGroup = l && G[l.route] && G[l.route].homeGroups && (G[l.route].homeGroups.find(x => x.sets.includes(l.mode)) || {}).id;
      K.home.render(view, stops, l && (lastGroup ? l.route + '@' + lastGroup : l.route));
    } else if (chooseOf) {
      const list = K.games[chooseOf].choices().filter(c => !group || group.sets.includes(c.id));
      if (group && group.map) K.home.world(view, chooseOf, list);
      else view.innerHTML = `<div class="home choose">${list.map(c =>
        `<button class="tile choice" data-go="${chooseOf}" data-mode="${ART.esc(c.id)}" aria-label="${ART.esc(c.label)}">${c.icon}</button>`).join('')}</div>`;
    } else {
      cur = K.games[route].mount(view, { restore: restore || null, mode: mode || null });
      K.home.remember(route, mode);
    }
    scrollTo(0, 0);
  }

  view.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go, null, b.dataset.mode); });
  $('gob').addEventListener('click', () => { A.unlock(); $('go').classList.remove('on'); });

  // Keep the current game and its progress if the page is reloaded by an update.
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ route, state: cur && cur.state ? cur.state() : null }));
  const start = d => {
    d = d || {};
    K.assets.load()
      .then(() => { U.hold(homeBtn, K.content.games.homeHoldMs, () => go('home')); K.parent.init(); K.tidy.init(() => go('home')); const back = !d.route && K.home.resume(K.content.games.resumeMs);   // reopened soon after: straight back to that game
        if (back) go(back.route, null, back.mode); else go(d.route || 'home', d.state); return K.voice.init(); })
      .catch(err => { console.error(err); view.innerHTML = '<p class="sr">內容載入失敗</p>'; });
  };
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();
