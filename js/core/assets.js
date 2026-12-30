/* assets.js — loads everything in content/ and prepares it for the games.
   After Kid.assets.load() resolves:
     Kid.content.games   – content/games.json
     Kid.content.theme   – content/theme.json
     Kid.assets.item(id) – one item, with item.color = { key, hex, zh, en }
     Kid.assets.items([ids])
   Kid.assets.variant(id, colorKey) – the same item in another colour
   Sounds listed in content/sounds.json are registered with Kid.audio.
   Pictures: content names the original PNG; the app shows its light .webp copy (tools/webp.py).
   Nothing is preloaded before the first screen is there; warm() then fetches the rest,
   a few at a time, so that games open at once without slowing the home screen down. */
(function () {
  const K = (window.Kid = window.Kid || {});
  const byId = {};

  const getJSON = path => fetch(path).then(r => {
    if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
    return r.json();
  });

  // Every "img/….png" in the content becomes "img/….webp".
  const pictures = new Set();
  function light(x) {
    if (typeof x === 'string') {
      if (!/^img\/.+\.(png|jpg|svg)$/.test(x)) return x;
      const src = x.replace(/\.png$/, '.webp');
      pictures.add(src);
      return src;
    }
    if (Array.isArray(x)) return x.map(light);
    if (x && typeof x === 'object') { for (const k in x) x[k] = light(x[k]); }
    return x;
  }

  async function load() {
    const [theme, items, sounds, games] = await Promise.all(
      ['content/theme.json', 'content/items.json', 'content/sounds.json', 'content/games.json'].map(getJSON)
    );
    light(items); light(games);
    for (const it of items) {
      const c = theme.colors[it.color] || { hex: '#999999', zh: '', en: '' };
      byId[it.id] = Object.assign({}, it, { color: Object.assign({ key: it.color }, c) });
    }
    for (const [name, path] of Object.entries(sounds)) K.audio.load(name, path);
    K.content = { theme, games, sounds };
    // A game may name a data file of its own in games.json ("data": "path.json"); it is loaded here.
    await Promise.all(Object.values(games).filter(g => g && typeof g.data === 'string')
      .map(g => getJSON(g.data).then(d => { g.dataFile = d; })));
  }

  // Fetch the remaining pictures in the background, once what is on screen has loaded.
  const kept = [];      // holding on to them keeps them in memory
  async function warm() {
    const here = [...document.querySelectorAll('#view img')].filter(i => !i.complete);
    await Promise.race([Promise.all(here.map(i => new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 8000))]);
    const queue = [...pictures];
    const next = () => new Promise(r => {
      const im = new Image();
      im.fetchPriority = 'low'; im.onload = im.onerror = r; im.src = queue.shift(); kept.push(im);
    });
    await Promise.all([0, 1, 2].map(async () => { while (queue.length) await next(); }));
  }

  const item = id => {
    const it = byId[id];
    if (!it) throw new Error(`Unknown item "${id}" in content/games.json`);
    return it;
  };

  // The same item in another theme colour, e.g. variant('star', 'blue') -> id "star@blue".
  // Used by games that need one shape in several colours (colour sorting).
  function variant(id, colorKey) {
    const vid = `${id}@${colorKey}`;
    if (!byId[vid]) {
      const base = item(id), c = K.content.theme.colors[colorKey];
      if (!c) throw new Error(`Unknown colour "${colorKey}" in content/games.json`);
      byId[vid] = Object.assign({}, base, { id: vid, base: id, color: Object.assign({ key: colorKey }, c) });
    }
    return byId[vid];
  }

  K.assets = { load, warm, item, items: ids => ids.map(item), variant };
})();
