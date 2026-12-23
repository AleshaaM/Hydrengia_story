/* =====================================================================
   flower.js — زهرة الهيدرانجيا (SVG) تُبنى مرة واحدة فقط.
   كل عناصرها (الساق، الأوراق، ~٤٦ زهيرة) تُنشأ عند البدء وتبقى طوال العرض،
   ثم يُعاد فقط ضبط transform لها في كل إطار من حالة (state) الخط الزمني.
   لذلك لا تتغير هويتها (الألوان وتوزيع البتلات) أبداً بين المشاهد.
   ===================================================================== */
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var TAU = Math.PI * 2, DEG = 180 / Math.PI;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function f2(n) { return (Math.round(n * 100) / 100); }

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  // مولّد عشوائي ثابت (Seeded) ليبقى شكل الزهرة نفسه في كل تشغيل
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  var GEO = {
    baseX: 200, baseY: 500,
    stemLen: 300,
    headR: 78, headCY: -70,
    maxAngle: 0.9,       // أقصى ميل (راديان) لقمة الساق عند lean = 1
    segs: 22,
    florets: 46,
    breathPeriod: 4.6    // ثوانٍ
  };

  // لوحة الألوان الباستيلية (أطراف البتلات، قواعدها)
  var PALETTE = {
    violet: ['#c9b9f4', '#9a86df'],
    peri:   ['#d0d8f8', '#9fadee'],
    lilac:  ['#e3d9f8', '#bba7eb'],
    orchid: ['#f1cdf0', '#d29fda'],
    rose:   ['#f9d5e4', '#e99fc1'],
    blush:  ['#fdecf1', '#f2bdd2']
  };
  var ORDER = ['violet', 'peri', 'lilac', 'orchid', 'rose', 'blush'];

  var PETAL = 'M0 -1 C-7 -3 -12 -11 -9 -17 C-7 -21 -2 -21 0 -17.5 C2 -21 7 -21 9 -17 C12 -11 7 -3 0 -1Z';
  var LEAF = 'M0 0 C24 -16 40 -56 0 -112 C-40 -56 -24 -16 0 0Z';
  var LEAF_RIB = 'M0 -2 Q3 -52 0 -104';
  var LEAF_VEINS = 'M0 -30 L12 -43 M0 -30 L-12 -43 M0 -56 L14 -71 M0 -56 L-14 -71 M0 -80 L9 -91 M0 -80 L-9 -91';

  // الأوراق: s = موضع على الساق، base = زاوية الانفتاح، g0 = متى يبدأ نموها
  var LEAVES = [
    { s: 0.20, base:  1.02, size: 1.00, g0: 0.14, ph: 0.0 },
    { s: 0.24, base: -1.05, size: 0.94, g0: 0.19, ph: 1.9 },
    { s: 0.42, base:  0.95, size: 0.80, g0: 0.30, ph: 3.1 },
    { s: 0.45, base: -0.92, size: 0.76, g0: 0.35, ph: 4.4 }
  ];

  function buildDefs(svg) {
    var defs = el('defs', null, svg);

    ORDER.forEach(function (k) {
      var g = el('radialGradient', { id: 'pg-' + k, cx: '0.5', cy: '1', r: '1.05' }, defs);
      el('stop', { offset: '0', 'stop-color': PALETTE[k][1] }, g);
      el('stop', { offset: '1', 'stop-color': PALETTE[k][0] }, g);

      var fl = el('g', { id: 'fl-' + k }, defs);
      for (var i = 0; i < 4; i++) {
        el('path', {
          d: PETAL, fill: 'url(#pg-' + k + ')',
          stroke: 'rgba(112,82,152,.22)', 'stroke-width': '.5',
          transform: 'rotate(' + (i * 90 + 14) + ')'
        }, fl);
      }
      el('circle', { r: '2.7', fill: '#f7e9b8' }, fl);
      el('circle', { r: '1.2', fill: '#e8bb5a', opacity: '.9' }, fl);
    });

    var stem = el('linearGradient', { id: 'stemGrad', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
    el('stop', { offset: '0', 'stop-color': '#86ab8c' }, stem);
    el('stop', { offset: '.5', 'stop-color': '#5f8c6c' }, stem);
    el('stop', { offset: '1', 'stop-color': '#7aa383' }, stem);

    var leaf = el('linearGradient', { id: 'leafGrad', x1: '0', y1: '1', x2: '0', y2: '0' }, defs);
    el('stop', { offset: '0', 'stop-color': '#7ea588' }, leaf);
    el('stop', { offset: '.55', 'stop-color': '#9fc4a5' }, leaf);
    el('stop', { offset: '1', 'stop-color': '#c4ddc1' }, leaf);

    var soil = el('radialGradient', { id: 'soilGrad' }, defs);
    el('stop', { offset: '0', 'stop-color': 'rgba(142,152,106,.42)' }, soil);
    el('stop', { offset: '.6', 'stop-color': 'rgba(160,160,125,.16)' }, soil);
    el('stop', { offset: '1', 'stop-color': 'rgba(170,170,140,0)' }, soil);

    var shade = el('radialGradient', { id: 'sphereShade', cx: '.36', cy: '.3', r: '.85' }, defs);
    el('stop', { offset: '0', 'stop-color': 'rgba(255,255,255,.20)' }, shade);
    el('stop', { offset: '.55', 'stop-color': 'rgba(255,255,255,0)' }, shade);
    el('stop', { offset: '1', 'stop-color': 'rgba(104,74,156,.24)' }, shade);

    var pale = el('radialGradient', { id: 'paleGrad' }, defs);
    el('stop', { offset: '0', 'stop-color': 'rgba(244,240,252,.92)' }, pale);
    el('stop', { offset: '.72', 'stop-color': 'rgba(244,240,252,.70)' }, pale);
    el('stop', { offset: '1', 'stop-color': 'rgba(244,240,252,0)' }, pale);

    var warm = el('radialGradient', { id: 'warmGrad', cx: '.68', cy: '.26', r: '.9' }, defs);
    el('stop', { offset: '0', 'stop-color': 'rgba(255,214,150,.85)' }, warm);
    el('stop', { offset: '.5', 'stop-color': 'rgba(255,198,160,.34)' }, warm);
    el('stop', { offset: '1', 'stop-color': 'rgba(255,198,160,0)' }, warm);

    var sh = el('radialGradient', { id: 'groundShadow' }, defs);
    el('stop', { offset: '0', 'stop-color': 'rgba(86,70,120,.55)' }, sh);
    el('stop', { offset: '1', 'stop-color': 'rgba(86,70,120,0)' }, sh);
  }

  function create(svg) {
    svg.setAttribute('viewBox', '-120 0 640 560');
    svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
    svg.innerHTML = '';
    buildDefs(svg);

    var root = el('g', null, svg);

    /* الأرض والظل */
    el('ellipse', { cx: GEO.baseX, cy: 508, rx: 190, ry: 22, fill: 'url(#soilGrad)' }, root);
    var shadow = el('ellipse', { cx: 0, cy: 0, rx: 70, ry: 7, fill: 'url(#groundShadow)', opacity: 0 }, root);

    /* الأوراق (خلف الساق) */
    var leafNodes = LEAVES.map(function (L) {
      var g = el('g', { opacity: 0 }, root);
      el('path', { d: LEAF, fill: 'url(#leafGrad)', stroke: 'rgba(80,120,92,.22)', 'stroke-width': '.8' }, g);
      el('path', { d: LEAF_VEINS, fill: 'none', stroke: 'rgba(255,255,255,.28)', 'stroke-width': '.9', 'stroke-linecap': 'round' }, g);
      el('path', { d: LEAF_RIB, fill: 'none', stroke: 'rgba(255,255,255,.42)', 'stroke-width': '1.3', 'stroke-linecap': 'round' }, g);
      return g;
    });

    /* الساق */
    var stem = el('path', { fill: 'url(#stemGrad)' }, root);
    var stemHi = el('path', { fill: 'none', stroke: 'rgba(255,255,255,.34)', 'stroke-width': '1.3', 'stroke-linecap': 'round' }, root);

    /* العنقود (يُبنى مرة واحدة) */
    var head = el('g', { opacity: 0 }, root);
    var cluster = el('g', { transform: 'translate(0 ' + GEO.headCY + ')' }, head);

    var rnd = mulberry32(20261221);
    var items = [];
    var N = GEO.florets, R = GEO.headR;
    for (var i = 0; i < N; i++) {
      var rn = Math.sqrt((i + 0.5) / N);
      var th = i * 2.399963229728653;
      var x = Math.cos(th) * rn * R;
      var y = Math.sin(th) * rn * R * 0.96;
      var nz = 0.5 + 0.5 * Math.sin(x * 0.05 + 1.2) * Math.cos(y * 0.055 - 0.6);
      var v = clamp(nz * 0.8 + rnd() * 0.26 + (y / R) * 0.04, 0, 0.999);
      items.push({
        x: x, y: y, rn: rn,
        sc: (0.72 - 0.2 * Math.pow(rn, 1.5)) * (0.92 + rnd() * 0.16),
        rot: rnd() * 360,
        tw: (rnd() < 0.5 ? -1 : 1) * (10 + rnd() * 14),
        delay: rn * 0.42,
        ph: rnd() * TAU,
        variant: ORDER[Math.floor(v * ORDER.length)]
      });
    }
    // الخارجية أولاً ليظهر المركز فوقها
    items.sort(function (a, b) { return b.rn - a.rn; });
    items.forEach(function (it) {
      it.node = el('use', { href: '#fl-' + it.variant }, cluster);
    });

    el('circle', { r: R + 8, fill: 'url(#sphereShade)' }, cluster);
    var pale = el('circle', { r: R + 10, fill: 'url(#paleGrad)', opacity: 0.3 }, cluster);
    var warm = el('circle', { r: R + 10, fill: 'url(#warmGrad)', opacity: 0 }, cluster);

    /* ---------- بيانات مؤقتة (لا تُنشأ كائنات جديدة في كل إطار) ---------- */
    var SEG = GEO.segs;
    var px = new Array(SEG + 1), py = new Array(SEG + 1), pa = new Array(SEG + 1);

    function update(t, s) {
      var sec = t / 1000;
      var g = clamp(s.grow, 0, 1), wind = s.wind, breath = s.breath;

      /* إشارات الحركة الطبيعية (مجموع جيوب غير متناسبة = حركة عضوية) */
      var gust = Math.sin(sec * 1.1) * 0.55 + Math.sin(sec * 2.3 + 1.7) * 0.3 + Math.sin(sec * 0.53 + 0.4) * 0.45;
      var flutter = Math.sin(sec * 3.1) * 0.5 + Math.sin(sec * 4.7 + 2.0) * 0.3;
      var br = Math.sin(sec * TAU / GEO.breathPeriod);

      var tip = s.lean * GEO.maxAngle + wind * 0.1 * gust + breath * 0.012 * br;
      var L = GEO.stemLen * Math.pow(g, 0.85);

      /* ---- الساق: منحنى انحناء حقيقي (كابولي) ---- */
      function ang(sn) {
        return tip * Math.pow(sn, 1.7) + wind * 0.028 * Math.sin(sec * 2.2 - sn * 3.2) * sn;
      }
      var ds = L / SEG, x = GEO.baseX, y = GEO.baseY;
      px[0] = x; py[0] = y; pa[0] = ang(0);
      for (var i = 1; i <= SEG; i++) {
        var a = ang((i - 0.5) / SEG);
        x += Math.sin(a) * ds; y -= Math.cos(a) * ds;
        px[i] = x; py[i] = y; pa[i] = ang(i / SEG);
      }

      var wScale = Math.min(1, 0.35 + g * 1.2);
      var left = '', right = '', hi = '';
      for (var j = 0; j <= SEG; j++) {
        var w = (10.5 - 4.4 * (j / SEG)) * 0.5 * wScale;
        var c = Math.cos(pa[j]), sn2 = Math.sin(pa[j]);
        left += (j ? 'L' : 'M') + f2(px[j] - c * w) + ' ' + f2(py[j] - sn2 * w);
        right = 'L' + f2(px[j] + c * w) + ' ' + f2(py[j] + sn2 * w) + right;
        hi += (j ? 'L' : 'M') + f2(px[j] - c * w * 0.35) + ' ' + f2(py[j] - sn2 * w * 0.35);
      }
      if (L < 0.5) { stem.setAttribute('d', ''); stemHi.setAttribute('d', ''); }
      else { stem.setAttribute('d', left + right + 'Z'); stemHi.setAttribute('d', hi); }

      function at(sn) {
        var f = sn * SEG, k = Math.min(SEG - 1, Math.floor(f)), r = f - k;
        return {
          x: px[k] + (px[k + 1] - px[k]) * r,
          y: py[k] + (py[k + 1] - py[k]) * r,
          a: pa[k] + (pa[k + 1] - pa[k]) * r
        };
      }

      /* ---- الأوراق ---- */
      for (var q = 0; q < LEAVES.length; q++) {
        var LF = LEAVES[q], node = leafNodes[q];
        var gv = smooth((g - LF.g0) / 0.38);
        if (gv <= 0.001) { node.setAttribute('opacity', 0); continue; }
        var p = at(LF.s);
        var open = LF.base * (0.82 + 0.18 * gv) * (1 + 0.07 * s.bloom);
        var lift = wind * 0.16 * (flutter * (0.7 + 0.3 * Math.sin(LF.ph))) * (LF.base > 0 ? 1 : -1)
                 + breath * 0.045 * Math.sin(sec * TAU / GEO.breathPeriod + LF.ph);
        var rot = (p.a + open + lift) * DEG;
        var sc = LF.size * gv * (1 + 0.025 * breath * br);
        node.setAttribute('transform', 'translate(' + f2(p.x) + ' ' + f2(p.y) + ') rotate(' + f2(rot) + ') scale(' + sc.toFixed(3) + ')');
        node.setAttribute('opacity', Math.min(1, gv * 1.6).toFixed(3));
      }

      /* ---- العنقود ---- */
      var hv = smooth((g - 0.12) / 0.22);
      if (hv <= 0.001) {
        head.setAttribute('opacity', 0);
      } else {
        var tp = at(1);
        var headAng = pa[SEG] + wind * 0.05 * Math.sin(sec * 2.6 + 0.9) + breath * 0.01 * Math.sin(sec * TAU / GEO.breathPeriod + 0.6);
        var size = 0.1 + 0.9 * smooth((g - 0.2) / 0.7);
        var hs = size * (1 + 0.06 * s.bloom) * (1 + 0.014 * breath * br);
        head.setAttribute('opacity', hv.toFixed(3));
        head.setAttribute('transform', 'translate(' + f2(tp.x) + ' ' + f2(tp.y) + ') rotate(' + f2(headAng * DEG) + ') scale(' + hs.toFixed(3) + ')');

        var bl = s.bloom, fw = wind * 0.07 * DEG;
        for (var n = 0; n < items.length; n++) {
          var it = items[n];
          var open2 = smooth(bl * 1.45 - it.delay);
          var k2 = 0.82 + 0.32 * open2;
          var sp = 0.92 + 0.10 * open2;
          var rr = it.rot + (1 - open2) * it.tw + fw * Math.sin(sec * 2.7 + it.ph);
          var bs = 1 + 0.022 * breath * Math.sin(sec * TAU / GEO.breathPeriod - it.rn * 1.8 + it.ph * 0.2);
          it.node.setAttribute('transform',
            'translate(' + f2(it.x * sp) + ' ' + f2(it.y * sp) + ') rotate(' + f2(rr) + ') scale(' + (it.sc * k2 * bs).toFixed(3) + ')');
        }
        pale.setAttribute('opacity', (0.34 * (1 - bl)).toFixed(3));
        warm.setAttribute('opacity', (0.6 * s.light).toFixed(3));
      }

      /* ---- ظل الأرض يتبع الميل ---- */
      var dx = px[SEG] - GEO.baseX;
      shadow.setAttribute('transform', 'translate(' + f2(GEO.baseX + dx * 0.55) + ' 508) scale(' + (0.6 + Math.abs(dx) / 90 + g * 0.5).toFixed(3) + ' 1)');
      shadow.setAttribute('opacity', (0.5 * smooth(g * 1.4)).toFixed(3));
    }

    return { update: update, svg: svg };
  }

  global.Flower = { create: create };
})(window);
