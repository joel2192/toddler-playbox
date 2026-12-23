/* draw.js — shared shapes, colours and 3D drawing.
   Every game draws pieces, holes and recesses with these functions,
   so a change to a colour or a shape happens in one place. */
(function () {
  const K = (window.Kid = window.Kid || {});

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

  // The six shapes, each with one fixed colour, used by every game.
  const SHAPES = [
    { id: 'circle', name: '圓形', en: 'circle', color: '紅色', ce: 'red', c: '#ff6f61', d: '<circle cx="50" cy="50" r="40"/>' },
    { id: 'square', name: '正方形', en: 'square', color: '藍色', ce: 'blue', c: '#4da3ff', d: '<rect x="13" y="13" width="74" height="74" rx="8"/>' },
    { id: 'tri', name: '三角形', en: 'triangle', color: '黃色', ce: 'yellow', c: '#ffc93c', d: '<path d="M50 10 Q53 10 55 14 L90 80 Q92 86 86 86 H14 Q8 86 10 80 L45 14 Q47 10 50 10Z"/>' },
    { id: 'star', name: '星星', en: 'star', color: '綠色', ce: 'green', c: '#4fcb8a', d: star(44, 20) },
    { id: 'heart', name: '愛心', en: 'heart', color: '粉紅色', ce: 'pink', c: '#ff8fb8', d: '<path d="M50 88C22 68 8 53 8 35 8 21 18 11 31 11c9 0 16 5 19 13 3-8 10-13 19-13 13 0 23 10 23 24 0 18-14 33-42 53Z"/>' },
    { id: 'hex', name: '六邊形', en: 'hexagon', color: '紫色', ce: 'purple', c: '#a07cf0', d: poly(6, 42) }
  ];

  // Rainbow palette for numbers and letters: [colour, Chinese name, English name]
  const PAL = [['#ff6f61', '紅色', 'red'], ['#ff9f43', '橘色', 'orange'], ['#ffc93c', '黃色', 'yellow'], ['#4fcb8a', '綠色', 'green'], ['#4da3ff', '藍色', 'blue'], ['#a07cf0', '紫色', 'purple']];
  const glyph = ch => `<text x="50" y="83" font-size="94" font-weight="900" font-family="Arial Black,Arial,sans-serif" text-anchor="middle">${ch}</text>`;
  const EN = ['one', 'two', 'three', 'four', 'five', 'six'];
  const NUMBERS = ['1', '2', '3', '4', '5', '6'].map((ch, i) => ({ id: 'n' + ch, ch, name: ch, en: EN[i], c: PAL[i][0], color: PAL[i][1], ce: PAL[i][2], d: glyph(ch), rec: 'rec' + ch }));
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'].map((ch, i) => ({ id: 'L' + ch, ch, name: ch, en: ch, c: PAL[i][0], color: PAL[i][1], ce: PAL[i][2], d: glyph(ch) }));

  const g = (d, a) => `<g ${a} stroke-linejoin="round" paint-order="stroke">${d}</g>`;
  const KNOB = '<circle cx="50" cy="53" r="8" fill="#8a5523"/><circle cx="50" cy="51" r="7" fill="#d9a35f" stroke="#8a5523" stroke-width="1.5"/><circle cx="48" cy="49" r="2.5" fill="#fff8"/>';

  // A thick 3D piece: dark side layers, then the coloured face, then an optional knob.
  function solid(s, o = {}) {
    const dk = shade(s.c, 0.58), md = shade(s.c, 0.78), sw = s.ch ? 5 : 3;
    let out = '';
    for (let i = 8; i >= 1; i--) {
      const k = i > 6 ? dk : md;
      out += g(s.d, `fill="${k}" stroke="${k}" stroke-width="${sw}" transform="translate(${i * 0.5} ${i * 0.9})"`);
    }
    out += g(s.d, `fill="${s.c}" stroke="${s.c}" stroke-width="${sw}"`);
    if (!s.ch) out += g(s.d, 'fill="#fff" opacity=".18" transform="translate(50 50) scale(.86) translate(-52 -53)"');
    if (o.knob) out += KNOB;
    return out;
  }
  // A shallow recess carved into a board (puzzle).
  function recess(s) {
    const sw = s.ch ? 5 : 3;
    return g(s.d, `fill="#d6cab6" stroke="#d6cab6" stroke-width="${sw}" transform="translate(-1.2 -2.2)"`) +
           g(s.d, `fill="#ece5d9" stroke="#ece5d9" stroke-width="${sw}"`);
  }
  // A deep see-through hole (drop box). Uses the #deep gradient defined in index.html.
  function hole(s) {
    return g(s.d, 'fill="#fff" transform="translate(50 50) scale(1.1) translate(-50 -49)"') +
           g(s.d, 'fill="#e3d9c8" transform="translate(50 50) scale(1.1) translate(-50 -50)"') +
           g(s.d, 'fill="url(#deep)" transform="translate(50 50) scale(1.05) translate(-50 -50)"');
  }
  const svg = (inner, attrs = '') => `<svg viewBox="0 0 100 100" aria-hidden="true" ${attrs}>${inner}</svg>`;
  const nest = (inner, x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 100 100" overflow="visible">${inner}</svg>`;

  K.draw = { shade, SHAPES, NUMBERS, LETTERS, solid, recess, hole, svg, nest };
})();
