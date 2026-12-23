/* app.js — the shell: start screen, home screen, switching games, saved state.
   The whole app is one page, so sound is switched on once with the start
   button and stays on when moving between games. */
(function () {
  const K = window.Kid, A = K.audio, U = K.ui;
  const $ = id => document.getElementById(id);
  const ORDER = ['puzzle', 'dropbox', 'numbers'];

  // Recordings: add new ones here and drop the file into snd/.
  ['1', '2', '3', '4', '5', '6'].forEach(n => A.load('rec' + n, `snd/rec${n}.mp3`));
  A.load('great', 'snd/great.mp3');

  // Icons in the fixed parts of the page
  $('home').innerHTML = U.ICON.home(32);
  $('again').innerHTML = U.ICON.restart(30);
  $('gob').innerHTML = U.ICON.play(60);
  $('gospk').innerHTML = U.ICON.speaker(44);
  $('winstar').innerHTML = U.ICON.star(150);
  $('replay').innerHTML = U.ICON.restart(52);
  $('next').innerHTML = U.ICON.next(52);
  U.initWin();
  K.guard();

  const view = $('view'), tools = $('tools'), homeBtn = $('home'), again = $('again');
  let cur = null, route = 'home';

  function go(id, restore) {
    if (cur && cur.unmount) cur.unmount();
    cur = null; U.hideWin(); U.stopFx(); A.stopVoice();
    tools.innerHTML = ''; view.innerHTML = ''; again.hidden = true;
    route = K.games[id] ? id : 'home';
    homeBtn.hidden = route === 'home';
    if (route === 'home') {
      view.innerHTML = `<div class="home">${ORDER.map(g => `<button class="tile" data-go="${g}" aria-label="${K.games[g].label}">${K.games[g].tile()}</button>`).join('')}</div>`;
    } else {
      cur = K.games[route].mount(view, { tools, again, restore: restore || null });
    }
    scrollTo(0, 0);
  }

  view.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
  homeBtn.addEventListener('click', () => go('home'));
  again.addEventListener('click', () => { U.hideWin(); cur && cur.restart && cur.restart(); });
  $('gob').addEventListener('click', () => { A.unlock(); $('go').classList.remove('on'); });

  // Keep the current game and its progress if the page is reloaded by an update.
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ route, state: cur && cur.state ? cur.state() : null }));
  const start = d => { d = d || {}; go(d.route || 'home', d.state); };
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();
