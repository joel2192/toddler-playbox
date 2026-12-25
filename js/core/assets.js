/* assets.js — loads everything in content/ and prepares it for the games.
   After Kid.assets.load() resolves:
     Kid.content.games   – content/games.json
     Kid.content.theme   – content/theme.json
     Kid.assets.item(id) – one item, with item.color = { key, hex, zh, en }
     Kid.assets.items([ids])
   Kid.assets.variant(id, colorKey) – the same item in another colour
   Sounds listed in content/sounds.json are registered with Kid.audio,
   and images used by items are preloaded. */
(function () {
  const K = (window.Kid = window.Kid || {});
  const byId = {};

  const getJSON = path => fetch(path).then(r => {
    if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
    return r.json();
  });

  async function load() {
    const [theme, items, sounds, games] = await Promise.all(
      ['content/theme.json', 'content/items.json', 'content/sounds.json', 'content/games.json'].map(getJSON)
    );
    for (const it of items) {
      const c = theme.colors[it.color] || { hex: '#999999', zh: '', en: '' };
      byId[it.id] = Object.assign({}, it, { color: Object.assign({ key: it.color }, c) });
    }
    for (const [name, path] of Object.entries(sounds)) K.audio.load(name, path);
    for (const it of items) {
      if (it.art && it.art.type === 'image') {
        [it.art.src, it.art.recess, it.art.hole].filter(Boolean).forEach(src => { const im = new Image(); im.src = src; });
      }
    }
    K.content = { theme, games, sounds };
    // A game may name a data file of its own in games.json ("data": "path.json"); it is loaded here.
    await Promise.all(Object.values(games).filter(g => g && typeof g.data === 'string')
      .map(g => getJSON(g.data).then(d => { g.dataFile = d; })));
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

  K.assets = { load, item, items: ids => ids.map(item), variant };
})();
