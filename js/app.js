/* app.js — the shell: start screen, home screen, switching games, saved state.
   The whole app is one page, so sound is switched on once with the start
   button and stays on when moving between games.
   Content (items, sounds, game settings) is loaded from content/ first. */
(function () {
  const K = window.Kid, A = K.audio, U = K.ui;
  const $ = id => document.getElementById(id);

  // Icons in the fixed parts of the page
  $('home').innerHTML = U.ICON.home(32);
  $('menu').innerHTML = U.ICON.menu(30);
  $('pickx').innerHTML = U.ICON.close(30);
  $('gob').innerHTML = U.ICON.play(60);
  $('gospk').innerHTML = U.ICON.speaker(44);
  $('winstar').innerHTML = U.ICON.star(150);
  $('replay').innerHTML = U.ICON.restart(52);
  $('next').innerHTML = U.ICON.next(52);
  U.initWin();
  K.guard();

  const view = $('view'), homeBtn = $('home'), menuBtn = $('menu'), pick = $('pick');
  let cur = null, route = 'home';

  function go(id, restore) {
    if (cur && cur.unmount) cur.unmount();
    cur = null; U.hideWin(); U.stopFx(); A.stopVoice();
    view.innerHTML = ''; pick.classList.remove('on');
    route = K.games[id] ? id : 'home';
    homeBtn.hidden = menuBtn.hidden = route === 'home';
    if (route === 'home') {
      const G = K.content.games;
      view.innerHTML = `<div class="home">${G.order.filter(g => K.games[g]).map(g => `<button class="tile" data-go="${g}" aria-label="${K.art.esc(G[g].label)}">${K.games[g].tile()}</button>`).join('')}</div>`;
    } else {
      cur = K.games[route].mount(view, { restore: restore || null });
    }
    scrollTo(0, 0);
  }

  view.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });

  // Home and the top-right switch button both need holding for menuHoldMs.
  // The switch button opens a picker with this game's boards (if the game has modes) and all the games.
  function openPick() {
    const G = K.content.games, ART = K.art;
    const modes = cur && cur.modes ? cur.modes() : [];
    $('pickmodes').innerHTML = modes.map(m =>
      `<button class="pick-b${m.on ? ' on' : ''}" data-mode="${ART.esc(m.id)}" aria-label="${ART.esc(m.label)}">${m.icon}</button>`).join('');
    $('pickmodes').hidden = !modes.length;
    $('pickgames').innerHTML = G.order.filter(g => K.games[g]).map(g =>
      `<button class="pick-t${g === route ? ' on' : ''}" data-go="${g}" aria-label="${ART.esc(G[g].label)}">${K.games[g].tile()}</button>`).join('');
    U.hideWin(); A.stopVoice();
    pick.classList.add('on');
  }
  // Choosing takes two taps: the first tap marks a choice (.armed), a second tap on it confirms.
  pick.addEventListener('click', e => {
    const b = e.target.closest('[data-mode],[data-go]');
    if (!b) { if (e.target === pick || e.target.closest('#pickx')) pick.classList.remove('on'); return; }
    if (!b.classList.contains('armed')) {
      pick.querySelectorAll('.armed').forEach(x => x.classList.remove('armed'));
      b.classList.add('armed'); A.fx.ding();
      return;
    }
    pick.classList.remove('on');
    if (b.dataset.mode) { if (!b.classList.contains('on') && cur && cur.setMode) cur.setMode(b.dataset.mode); }
    else if (b.dataset.go !== route) go(b.dataset.go);
  });
  $('gob').addEventListener('click', () => { A.unlock(); $('go').classList.remove('on'); });

  // Keep the current game and its progress if the page is reloaded by an update.
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ route, state: cur && cur.state ? cur.state() : null }));
  const start = d => {
    d = d || {};
    K.assets.load()
      .then(() => { const ms = K.content.games.menuHoldMs; U.hold(menuBtn, ms, openPick); U.hold(homeBtn, ms, () => go('home')); go(d.route || 'home', d.state); })
      .catch(err => { console.error(err); view.innerHTML = '<p class="sr">內容載入失敗</p>'; });
  };
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();
