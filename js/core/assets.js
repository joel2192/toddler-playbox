/* assets.js — loads everything in content/ and prepares it for the games.
   After Kid.assets.load() resolves:
     Kid.content.games   – content/games.json
     Kid.content.theme   – content/theme.json
     Kid.assets.item(id) – one item, with item.color = { key, hex, zh, en }
     Kid.assets.items([ids])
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
  }

  const item = id => {
    const it = byId[id];
    if (!it) throw new Error(`Unknown item "${id}" in content/games.json`);
    return it;
  };

  K.assets = { load, item, items: ids => ids.map(item) };
})();
