/* parent.js — parent mode: re-record the words the games say.
   Way in: hold the gear on the home screen (parentHoldMs), then answer a sum a toddler can't.
   Screens (text is fine here, only adults come in):
     list   – shared words (好棒) and one row per game, with how many words are recorded
     game   – every word of one game: listen, record, go back to the original
     rec    – record one word (or every unrecorded word of a game in a row)
   Recording, trimming and storage are in core/voice.js. */
(function () {
  const K = window.Kid, A = K.audio, U = K.ui, V = K.voice, ART = K.art;
  const $ = id => document.getElementById(id);
  const esc = s => ART.esc(String(s));
  let box, gate, screen = null, game = null;

  const words = id => (K.games[id] && K.games[id].voices ? K.games[id].voices() : []);
  const shared = () => [{ key: 'great', label: '好棒（每個遊戲完成時）', icon: `<span class="pa-star">${U.ICON.star(40)}</span>`, sound: 'great', tts: [['好棒', 'zh-TW']] }, ...K.tidy.voices()];
  const SRC = { mine: '我的錄音', app: '原本錄音', tts: '語音合成' };

  // ---- gate: a sum with three answers ----
  function askGate() {
    const a = 2 + Math.floor(Math.random() * 8), b = 2 + Math.floor(Math.random() * 8), ok = a + b;
    const opts = U.shuf([ok, ok + 1 + Math.floor(Math.random() * 2), ok - 1 - Math.floor(Math.random() * 2)]);
    gate.innerHTML = `<div class="pa-card pa-gate">
      <button class="ib pa-x" data-act="close" aria-label="關閉">${U.ICON.close(26)}</button>
      <h2>家長確認</h2><p>請按 <b>${a} + ${b}</b> 的答案</p>
      <div class="pa-opts">${opts.map(n => `<button class="pa-btn" data-ans="${n}" data-ok="${n === ok ? 1 : ''}">${n}</button>`).join('')}</div></div>`;
    gate.classList.add('on');
  }

  // ---- screens ----
  function show(name, id) {
    screen = name; game = id || game;
    if (name === 'list') renderList(); else if (name === 'game') renderGame();
    box.classList.add('on'); box.scrollTop = 0;
  }
  function close() { stopRec(); box.classList.remove('on'); gate.classList.remove('on'); screen = null; }

  const count = list => `${list.filter(w => V.has(w.key)).length} / ${list.length}`;
  function renderList() {
    const G = K.content.games;
    const games = G.order.filter(g => K.games[g] && words(g).length);
    box.innerHTML = `<div class="pa-page">
      <header class="pa-head"><h1>家長模式</h1><button class="ib" data-act="close" aria-label="關閉">${U.ICON.close(26)}</button></header>
      <p class="pa-note">把遊戲裡的聲音換成你的聲音。同一個字只要錄一次，每個遊戲都會用到。錄音只存在這台裝置上。</p>
      <h2>共用</h2>${rows(shared())}
      <h2>遊戲</h2>
      ${games.map(g => `<button class="pa-card pa-game" data-game="${g}">
        <span class="pa-ic">${K.games[g].tile()}</span><span class="pa-name">${esc(G[g].label)}</span>
        <span class="pa-count">${count(words(g))}</span><span class="pa-go">${U.ICON.next(22)}</span></button>`).join('')}
      ${V.canRecord() ? '' : '<p class="pa-note pa-warn">這個瀏覽器不能錄音。</p>'}
      ${V.count() ? `<h2>備份</h2><button class="pa-btn" data-act="export">匯出我的錄音（${V.count()} 個）</button>
        <p class="pa-note">存成 WAV 檔，可以存到「檔案」或傳給別人，之後放進遊戲變成內建的聲音。</p>` : ''}
    </div>`;
  }
  function rows(list) {
    return list.map(w => {
      const src = V.source(w.key, w.sound);
      return `<div class="pa-card pa-row" data-key="${esc(w.key)}">
        <span class="pa-ic">${w.icon}</span>
        <span class="pa-name">${esc(w.label)}<small class="pa-src ${src}">${SRC[src]}</small></span>
        <button class="pa-ib" data-act="listen" aria-label="試聽">${U.ICON.speaker(22)}</button>
        ${src === 'mine' ? `<button class="pa-ib" data-act="undo" aria-label="改回原本的聲音">${U.ICON.undo(20)}</button>` : ''}
        <button class="pa-ib pa-rec" data-act="rec" aria-label="錄音">${U.ICON.mic(22)}</button></div>`;
    }).join('');
  }
  function renderGame() {
    const list = words(game), todo = list.filter(w => !V.has(w.key)).length;
    box.innerHTML = `<div class="pa-page">
      <header class="pa-head"><button class="ib" data-act="back" aria-label="回上一頁">${U.ICON.back(26)}</button>
        <h1>${esc(K.content.games[game].label)}</h1><span class="pa-count">${count(list)}</span></header>
      ${todo ? `<button class="pa-btn pa-all" data-act="all">一次錄完沒錄的（${todo} 個）</button>` : ''}
      ${rows(list)}
    </div>`;
  }
  const find = key => [...shared(), ...K.content.games.order.flatMap(words)].find(w => w.key === key);

  // ---- recording sheet ----
  let queue = [], qi = 0, take = null, pcm = null, raf = 0, auto = 0;
  const sheet = () => $('parec');
  function openRec(list) {
    queue = list; qi = 0; drawRec();
    sheet().classList.add('on');
  }
  function drawRec(state = 'ready') {
    const w = queue[qi];
    sheet().innerHTML = `<div class="pa-card pa-sheet">
      <div class="pa-head"><button class="ib pa-x" data-act="recclose" aria-label="關閉">${U.ICON.close(26)}</button>
        <span class="pa-count">${queue.length > 1 ? `${qi + 1} / ${queue.length}` : ''}</span></div>
      <div class="pa-big">${w.icon}</div>
      <p class="pa-say">請說「${esc(w.tts && w.tts[0] ? w.tts.map(t => t[0]).join(' ') : w.label)}」</p>
      <div class="pa-meter" aria-hidden="true">${'<i></i>'.repeat(14)}</div>
      <p class="pa-hint">${{ ready: '按紅色按鈕開始，說完再按一次', on: '錄音中…說完按停止', done: '聽聽看，可以就按 ✓', none: '沒有聽到聲音，再試一次', denied: '沒有麥克風權限，請到設定允許' }[state]}</p>
      <div class="pa-ctl">
        ${state === 'done' ? `<button class="pa-ib pa-l" data-act="again" aria-label="重錄">${U.ICON.restart(26)}</button>` : '<span class="pa-l"></span>'}
        <button class="pa-recbig ${state === 'on' ? 'on' : ''}" data-act="${state === 'on' ? 'stop' : state === 'done' ? 'replay' : 'start'}" aria-label="${state === 'on' ? '停止' : state === 'done' ? '再聽一次' : '開始錄音'}">
          ${state === 'on' ? U.ICON.stop(34) : state === 'done' ? U.ICON.play(34) : U.ICON.mic(34)}</button>
        ${state === 'done' ? `<button class="pa-ib pa-l pa-ok" data-act="keep" aria-label="保留">${U.ICON.check(26)}</button>`
          : queue.length > 1 ? `<button class="pa-ib pa-l" data-act="skip" aria-label="跳過">${U.ICON.next(24)}</button>` : '<span class="pa-l"></span>'}
      </div></div>`;
  }
  async function startRec() {
    A.stopVoice(); pcm = null;
    try { take = await V.record(); } catch (e) { take = null; drawRec('denied'); return; }
    drawRec('on');
    const bars = [...sheet().querySelectorAll('.pa-meter i')];
    const tick = () => {
      if (!take) return;
      const l = take.level();
      bars.forEach((b, i) => b.classList.toggle('lit', l > (i + 1) / (bars.length + 2)));
      raf = requestAnimationFrame(tick);
    };
    tick();
    auto = setTimeout(stopRec, 5000);                  // a word is short: stop by itself after 5 s
  }
  async function stopRec() {
    clearTimeout(auto); cancelAnimationFrame(raf);
    if (!take) return;
    const t = take; take = null;
    pcm = await t.stop();
    if (!sheet().classList.contains('on')) return;
    if (!pcm) { drawRec('none'); return; }
    drawRec('done'); playTake();
  }
  function playTake() { A.setPcm('user:preview', pcm); A.play('user:preview'); }
  async function keep() {
    await V.save(queue[qi].key, pcm); pcm = null;
    next();
  }
  function next() {
    if (++qi < queue.length) drawRec(); else closeRec();
  }
  function closeRec() {
    clearTimeout(auto); cancelAnimationFrame(raf);
    if (take) { const t = take; take = null; t.stop(); }
    A.stopVoice(); sheet().classList.remove('on'); sheet().innerHTML = '';
    if (screen) show(screen);
  }

  // ---- export: the phone's share sheet when it can take files (save to Files, AirDrop, LINE…), else a ZIP download ----
  async function exportRecs() {
    const { files, zip } = await V.exportAll();
    if (!files.length) return;
    const asFiles = files.map(f => new File([f.data], f.name, { type: 'audio/wav' }));
    try {
      if (navigator.canShare && navigator.canShare({ files: asFiles })) { await navigator.share({ files: asFiles, title: '寶寶遊戲盒錄音' }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(zip); a.download = '寶寶遊戲盒錄音.zip';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---- wiring ----
  function init() {
    box = $('parent'); gate = $('pagate');
    $('pa').innerHTML = U.ICON.gear(30);
    U.hold($('pa'), K.content.games.parentHoldMs || 2000, askGate);
    gate.addEventListener('click', e => {
      const b = e.target.closest('[data-ans]');
      if (b) {
        if (b.dataset.ok) { gate.classList.remove('on'); show('list'); }
        else { A.fx.no(); b.animate([{ translate: '-6px 0' }, { translate: '6px 0' }, { translate: '0 0' }], 240); setTimeout(askGate, 300); }
      } else if (e.target.closest('[data-act=close]') || e.target === gate) gate.classList.remove('on');
    });
    box.addEventListener('click', e => {
      const g = e.target.closest('[data-game]');
      if (g) return show('game', g.dataset.game);
      const b = e.target.closest('[data-act]'); if (!b) return;
      const row = b.closest('[data-key]'), w = row && find(row.dataset.key);
      switch (b.dataset.act) {
        case 'close': return close();
        case 'back': return show('list');
        case 'listen': return V.speak(w.key, w.sound, w.tts);
        case 'undo': return V.remove(w.key).then(() => show(screen));
        case 'rec': return openRec([w]);
        case 'all': return openRec(words(game).filter(x => !V.has(x.key)));
        case 'export': return exportRecs();
      }
    });
    $('parec').addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      ({ start: startRec, stop: stopRec, replay: playTake, again: startRec, keep, skip: next, recclose: closeRec })[b.dataset.act]();
    });
  }

  K.parent = { init, close, isOpen: () => !!screen };
})();
