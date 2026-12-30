/* art.js — how every item looks.
   Games never draw anything themselves; they ask art.js for:
     piece(item)  – the 3D block you drag (vector) or the picture (image)
     recess(item) – the shallow slot carved into a board (puzzle)
     hole(item)   – the deep see-through hole in a lid (drop box)
     jigsaw.piece(src, poly, size) / jigsaw.board(src, polys, size) – a picture cut along polygons;
       the picture's own transparency keeps the object's outline (jigsaw)
     icon(item, x, y, w) – the item inside an SVG icon (home tiles), as <image> for pictures
     bin(hex)     – a coloured bucket that pieces are sorted into (colour game)
     cup(hex, o)  – a rounded stacking cup, upright or upside down (stacking game)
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
      return g(d, `fill="var(--recess-shadow)" stroke="var(--recess-shadow)" stroke-width="${sw}" transform="translate(-1.2 -2.2)"`) +
             g(d, `fill="var(--recess)" stroke="var(--recess)" stroke-width="${sw}"`);
    },
    hole(spec) {
      const d = markup(spec);
      return g(d, 'fill="#fff" transform="translate(50 50) scale(1.1) translate(-50 -49)"') +
             g(d, 'fill="var(--hole-lip)" transform="translate(50 50) scale(1.1) translate(-50 -50)"') +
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


  // ---- stacking cup: a rounded (convex) cup in a 120 x 110 box ----
  // o.down: upside down (mouth at the bottom, closed base on top), as it sits in a tower.
  // o.ghost: a flat, pale cup that marks where the next cup goes (pale version of hex, if given).
  // o.src: use this picture instead (it must use the same 120 x 110 box and geometry).
  // CUP tells games where the mouth and base centres are, so cups can be stacked exactly.
  const CUP = { w: 120, h: 110, R: 56, B: 44, H: 66, E: 0.28 };
  CUP.mouthDown = CUP.B * CUP.E + 4 + CUP.H;   // y of the mouth centre when upside down
  CUP.topDown = CUP.B * CUP.E + 4;             // y of the base (now the top) centre when upside down
  const tint = (h, f) => '#' + [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(v + (255 - v) * f).toString(16).padStart(2, '0'); }).join('');
  let cupN = 0;
  const cup = (hex, o = {}) => {
    if (o.src) return `<img class="art-cup" src="${esc(o.src)}" alt="" draggable="false">`;
    const { R, B, H, E } = CUP, cx = 60, id = 'cup' + (++cupN);
    const ghost = !!o.ghost;
    const gBody = hex ? tint(hex, 0.6) : 'var(--hole-lip)', gTop = hex ? tint(hex, 0.78) : 'var(--recess)';
    const body = ghost ? gBody : `url(#${id}b)`;
    const defs = ghost ? '' :
      `<defs><linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="${shade(hex, 0.78)}"/>` +
      `<stop offset=".3" stop-color="${tint(hex, 0.18)}"/><stop offset=".55" stop-color="${hex}"/>` +
      `<stop offset="1" stop-color="${shade(hex, 0.76)}"/></linearGradient>` +
      `<linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(hex, 0.55)}"/>` +
      `<stop offset="1" stop-color="${shade(hex, 0.8)}"/></linearGradient></defs>`;
    const shine = (d, w) => ghost ? '' : `<path d="${d}" stroke="#fff" stroke-opacity=".5" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
    let g;
    if (o.down) {
      const ty = B * E + 4, by = ty + H;
      g = `<path d="M${cx - B},${ty} C${cx - B * 1.28},${ty + H * 0.06} ${cx - R * 1.06},${ty + H * 0.55} ${cx - R},${by}` +
        ` A${R},${R * E} 0 0 0 ${cx + R},${by} C${cx + R * 1.06},${ty + H * 0.55} ${cx + B * 1.28},${ty + H * 0.06} ${cx + B},${ty} Z" fill="${body}"/>` +
        (ghost ? '' : `<path d="M${cx - R},${by} A${R},${R * E} 0 0 0 ${cx + R},${by}" stroke="${shade(hex, 0.72)}" stroke-width="5" fill="none"/>`) +
        `<ellipse cx="${cx}" cy="${ty}" rx="${B}" ry="${B * E}" fill="${ghost ? gTop : tint(hex, 0.25)}"/>` +
        (ghost ? '' : `<ellipse cx="${cx}" cy="${ty}" rx="${B * 0.7}" ry="${B * 0.7 * E}" fill="none" stroke="${shade(hex, 0.9)}" stroke-width="2.5"/>`) +
        shine(`M${cx - B * 0.9},${ty + H * 0.22} Q${cx - R * 0.82},${ty + H * 0.5} ${cx - R * 0.8},${by - H * 0.16}`, 5);
    } else {
      const ty = R * E + 4, by = ty + H;
      g = `<ellipse cx="${cx}" cy="${by + 4}" rx="${B * 1.08}" ry="${B * E * 1.1}" fill="#000" opacity=".1"/>` +
        `<path d="M${cx - R},${ty} C${cx - R * 1.06},${ty + H * 0.45} ${cx - B * 1.28},${by - H * 0.06} ${cx - B},${by}` +
        ` A${B},${B * E} 0 0 0 ${cx + B},${by} C${cx + B * 1.28},${by - H * 0.06} ${cx + R * 1.06},${ty + H * 0.45} ${cx + R},${ty} Z" fill="${body}"/>` +
        `<ellipse cx="${cx}" cy="${ty}" rx="${R}" ry="${R * E}" fill="${ghost ? gTop : tint(hex, 0.22)}"/>` +
        (ghost ? '' : `<ellipse cx="${cx}" cy="${ty + 1}" rx="${R - 6}" ry="${(R - 6) * E}" fill="url(#${id}i)"/>`) +
        shine(`M${cx - R * 0.66},${ty + H * 0.3} Q${cx - R * 0.74},${ty + H * 0.6} ${cx - B * 0.82},${by - H * 0.12}`, 5);
    }
    return `<svg viewBox="0 0 ${CUP.w} ${CUP.h}" aria-hidden="true" overflow="visible">${defs}${g}</svg>`;
  };

  // ---- jigsaw: pieces are the picture clipped by a polygon (picture's alpha gives the outer edge) ----
  let jigN = 0;
  const bbox = poly => {
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  };
  const pts = poly => poly.map(p => p.join(',')).join(' ');
  // Give each cut line (the edges two neighbouring pieces share) one jigsaw knob, the same on both
  // sides, on its middle edge — where the object is. Which way it points depends on the edge, so it
  // is fixed for a layout.
  function knobs(polys) {
    const key = (a, b) => a.join(',') + '|' + b.join(',');
    const ekey = (a, b) => key(...[a, b].sort((p, q) => p[0] - q[0] || p[1] - q[1]));
    const owners = {};
    polys.forEach((P, pi) => P.forEach((a, i) => { const k = ekey(a, P[(i + 1) % P.length]); (owners[k] = owners[k] || []).push(pi); }));
    const lines = {};                                         // 'i-j' -> shared edges in order along piece i
    polys.forEach((P, pi) => P.forEach((a, i) => {
      const k = ekey(a, P[(i + 1) % P.length]), o = owners[k];
      if (o.length === 2 && o[0] === pi) (lines[o.join('-')] = lines[o.join('-')] || []).push(k);
    }));
    const count = {};
    Object.values(lines).forEach(ks => { count[ks[Math.floor((ks.length - 1) / 2)]] = 2; });
    const knob = (A, B) => {                                  // points strictly between A and B
      const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      if (L < 60) return [];
      const ux = dx / L, uy = dy / L, s = ((A[0] * 7 + A[1] * 13 + B[0] * 3 + B[1] * 5) % 2) ? 1 : -1;
      const nx = -uy * s, ny = ux * s;
      const at = (x, y) => [Math.round(A[0] + ux * x * L + nx * y * L), Math.round(A[1] + uy * x * L + ny * y * L)];
      // a big, fat tongue like toddler floor puzzles: smooth shoulders, very wide neck, round head
      const pts = [at(0.22, 0), at(0.28, 0.025), at(0.32, 0.08)];
      for (let a = 212; a >= -32; a -= 12) pts.push(at(0.5 + 0.25 * Math.cos(a * Math.PI / 180), 0.36 + 0.25 * Math.sin(a * Math.PI / 180)));
      pts.push(at(0.68, 0.08), at(0.72, 0.025), at(0.78, 0));
      return pts;
    };
    return polys.map(P => P.flatMap((a, i) => {
      const b = P[(i + 1) % P.length], sorted = [a, b].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      if (count[key(...sorted)] !== 2) return [a];      // only the chosen middle edge of each cut line
      const mid = knob(sorted[0], sorted[1]);
      return [a, ...(sorted[0] === a ? mid : mid.slice().reverse())];
    }));
  }

  const jigsaw = {
    bbox, knobs,
    // one piece, in a box the size of its polygon's bounding box
    piece(src, poly, size) {
      const b = bbox(poly), id = 'jig' + (++jigN);
      return `<svg class="art-jig" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" aria-hidden="true" overflow="visible">` +
        `<clipPath id="${id}"><polygon points="${pts(poly)}"/></clipPath>` +
        `<image href="${esc(src)}" width="${size}" height="${size}" clip-path="url(#${id})"/></svg>`;
    },
    // the board: the whole object's outline carved in, with faint lines where the pieces meet
    board(src, polys, size) {
      const u = `url('${esc(src)}')`;
      return `<span class="art art-cut">${maskLayer(src, 'cut-shadow')}${maskLayer(src, 'cut-recess')}</span>` +
        `<svg class="art-jig-lines" viewBox="0 0 ${size} ${size}" style="-webkit-mask-image:${u};mask-image:${u}" aria-hidden="true">` +
        polys.map(p => `<polygon points="${pts(p)}"/>`).join('') + '</svg>';
    }
  };

  const isImg = item => item.art && item.art.type === 'image';
  const spec = item => (item.art.type === 'glyph' ? { text: item.art.text } : { shape: item.art.shape });

  K.art = {
    piece: (item, o = {}) => (isImg(item) ? img.piece(item.art, o) : svg(vec.solid(spec(item), item.color.hex, o))),
    recess: item => (isImg(item) ? img.recess(item.art) : svg(vec.recess(spec(item)))),
    hole: item => (isImg(item) ? img.hole(item.art) : svg(vec.hole(spec(item)))),
    icon: (item, x, y, w) => (isImg(item)
      ? `<image href="${esc(item.art.src)}" x="${x}" y="${y}" width="${w}" height="${w}"/>`
      : nest(vec.solid(spec(item), item.color.hex), x, y, w)),
    bin, cup, CUP, jigsaw,
    // for composing icons (home tiles) out of vector pieces
    vec, svg, nest, shade, esc
  };
})();
