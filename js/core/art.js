/* art.js — how every item looks.
   Games never draw anything themselves; they ask art.js for:
     piece(item)  – the 3D block you drag (vector) or the picture (image)
     recess(item) – the shallow slot carved into a board (puzzle)
     hole(item)   – the deep see-through hole in a lid (drop box)
     bin(hex)     – a coloured bucket that pieces are sorted into (colour game)
   An item's look comes from its "art" field in content/items.json:
     { "type": "shape", "shape": "circle" }   built-in vector shape
     { "type": "glyph", "text": "3" }         a letter or number
     { "type": "image", "src": "img/apple.png", "recess": "...", "hole": "..." }
   For images, recess and hole are optional: by default they are cut out of
   the picture's own outline (transparent PNG), using a CSS mask. */
(function () {
  const K = (window.Kid = window.Kid || {});

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shade = (h, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');

  const star = (r1, r2) => {
    const p = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? r2 : r1, a = Math.PI / 5 * i - Math.PI / 2;
      p.push((50 + r * Math.cos(a)).toFixed(1) + ',' + (54 + r * Math.sin(a)).toFixed(1));
    }
    return `<polygon points="${p.join(' ')}"/>`;
  };
  const poly = (n, r) => {
    const p = [];
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 / n * i - Math.PI / 2;
      p.push((50 + r * Math.cos(a)).toFixed(1) + ',' + (52 + r * Math.sin(a)).toFixed(1));
    }
    return `<polygon points="${p.join(' ')}"/>`;
  };

  // Built-in vector shapes, drawn in a 100×100 box.
  const SHAPES = {
    circle: '<circle cx="50" cy="50" r="40"/>',
    square: '<rect x="13" y="13" width="74" height="74" rx="8"/>',
    tri: '<path d="M50 10 Q53 10 55 14 L90 80 Q92 86 86 86 H14 Q8 86 10 80 L45 14 Q47 10 50 10Z"/>',
    star: star(44, 20),
    heart: '<path d="M50 88C22 68 8 53 8 35 8 21 18 11 31 11c9 0 16 5 19 13 3-8 10-13 19-13 13 0 23 10 23 24 0 18-14 33-42 53Z"/>',
    hex: poly(6, 42)
  };
  const glyph = t => `<text x="50" y="83" font-size="94" font-weight="900" font-family="Arial Black,Arial,sans-serif" text-anchor="middle">${esc(t)}</text>`;

  // spec is { shape } or { text }
  const markup = spec => (spec.text != null ? glyph(spec.text) : SHAPES[spec.shape] || SHAPES.circle);
  const strokeW = spec => (spec.text != null ? 5 : 3);

  const g = (d, a) => `<g ${a} stroke-linejoin="round" paint-order="stroke">${d}</g>`;
  const KNOB = '<circle cx="50" cy="53" r="8" fill="#8a5523"/><circle cx="50" cy="51" r="7" fill="#d9a35f" stroke="#8a5523" stroke-width="1.5"/><circle cx="48" cy="49" r="2.5" fill="#fff8"/>';
  const svg = (inner, attrs = '') => `<svg viewBox="0 0 100 100" aria-hidden="true" ${attrs}>${inner}</svg>`;
  const nest = (inner, x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 100 100" overflow="visible">${inner}</svg>`;

  // ---- vector building blocks (inner SVG markup) ----
  const vec = {
    solid(spec, hex, o = {}) {
      const d = markup(spec), sw = strokeW(spec), dk = shade(hex, 0.58), md = shade(hex, 0.78);
      let out = '';
      for (let i = 8; i >= 1; i--) {
        const k = i > 6 ? dk : md;
        out += g(d, `fill="${k}" stroke="${k}" stroke-width="${sw}" transform="translate(${i * 0.5} ${i * 0.9})"`);
      }
      out += g(d, `fill="${hex}" stroke="${hex}" stroke-width="${sw}"`);
      if (spec.text == null) out += g(d, 'fill="#fff" opacity=".18" transform="translate(50 50) scale(.86) translate(-52 -53)"');
      if (o.knob) out += KNOB;
      return out;
    },
    recess(spec) {
      const d = markup(spec), sw = strokeW(spec);
      return g(d, `fill="#d6cab6" stroke="#d6cab6" stroke-width="${sw}" transform="translate(-1.2 -2.2)"`) +
             g(d, `fill="#ece5d9" stroke="#ece5d9" stroke-width="${sw}"`);
    },
    hole(spec) {
      const d = markup(spec);
      return g(d, 'fill="#fff" transform="translate(50 50) scale(1.1) translate(-50 -49)"') +
             g(d, 'fill="#e3d9c8" transform="translate(50 50) scale(1.1) translate(-50 -50)"') +
             g(d, 'fill="url(#deep)" transform="translate(50 50) scale(1.05) translate(-50 -50)"');
    }
  };

  // ---- image building blocks (HTML) ----
  const maskLayer = (src, cls) => {
    const u = `url('${esc(src)}')`;
    return `<i class="${cls}" style="-webkit-mask-image:${u};mask-image:${u}"></i>`;
  };
  const img = {
    piece(a, o) {
      return `<span class="art art-img"><img src="${esc(a.src)}" alt="" draggable="false">${o.knob ? svg(KNOB, 'class="art-knob"') : ''}</span>`;
    },
    recess(a) {
      if (a.recess) return `<span class="art art-img"><img src="${esc(a.recess)}" alt="" draggable="false"></span>`;
      return `<span class="art art-cut">${maskLayer(a.src, 'cut-shadow')}${maskLayer(a.src, 'cut-recess')}</span>`;
    },
    hole(a) {
      if (a.hole) return `<span class="art art-img"><img src="${esc(a.hole)}" alt="" draggable="false"></span>`;
      return `<span class="art art-cut">${maskLayer(a.src, 'cut-rim')}${maskLayer(a.src, 'cut-lip')}${maskLayer(a.src, 'cut-deep')}</span>`;
    }
  };

  // ---- colour bucket: back (inside) and front (body) are separate so pieces can sit between them ----
  const bin = hex => {
    const dk = shade(hex, 0.62), md = shade(hex, 0.8);
    const back = svg(
      `<ellipse cx="50" cy="26" rx="44" ry="14" fill="${dk}"/>` +
      `<ellipse cx="50" cy="28" rx="38" ry="10" fill="${shade(hex, 0.45)}"/>`,
      'class="bin-back" preserveAspectRatio="none"');
    const front = svg(
      `<path d="M6 26 L14 84 Q16 94 30 94 H70 Q84 94 86 84 L94 26 Q94 40 50 40 Q6 40 6 26Z" fill="${md}" transform="translate(0 2)"/>` +
      `<path d="M6 26 L14 84 Q16 92 30 92 H70 Q84 92 86 84 L94 26 Q94 40 50 40 Q6 40 6 26Z" fill="${hex}"/>` +
      `<path d="M6 26 Q6 40 50 40 Q94 40 94 26 Q94 34 50 34 Q6 34 6 26Z" fill="#fff" opacity=".35"/>` +
      `<path d="M22 50 L27 82" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".3"/>`,
      'class="bin-front" preserveAspectRatio="none"');
    return { back, front };
  };

  const isImg = item => item.art && item.art.type === 'image';
  const spec = item => (item.art.type === 'glyph' ? { text: item.art.text } : { shape: item.art.shape });

  K.art = {
    piece: (item, o = {}) => (isImg(item) ? img.piece(item.art, o) : svg(vec.solid(spec(item), item.color.hex, o))),
    recess: item => (isImg(item) ? img.recess(item.art) : svg(vec.recess(spec(item)))),
    hole: item => (isImg(item) ? img.hole(item.art) : svg(vec.hole(spec(item)))),
    bin,
    // for composing icons (home tiles) out of vector pieces
    vec, svg, nest, shade, esc
  };
})();
