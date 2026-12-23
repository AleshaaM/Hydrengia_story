/* =====================================================================
   animation.js — المحرك: خط زمني موحد يتحكم بالزهرة والنص والأجواء.

   الفكرة الأساسية: كل شيء في المشهد هو "دالة نقيّة" في الزمن t:
        المشهد(t) = { حالة الزهرة(t), ظهور الكلمات(t), الإضاءة والريح(t) }
   لذلك:
     • Pause يجمّد كل شيء تماماً، والاستئناف يكمل من نفس النقطة.
     • التنقل والسحب على شريط التقدم لا يسبّب أي قفزات أو تقطعات.
     • الساعة الوحيدة هي requestAnimationFrame داخل Player.
   ===================================================================== */
(function (global) {
  'use strict';

  var TAU = Math.PI * 2;

  /* ------------------------------------------------------------------ */
  /*  أدوات الإيقاع (easing)                                             */
  /* ------------------------------------------------------------------ */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function easeOut(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
  function easeIn(x) { x = clamp(x, 0, 1); return x * x * x; }

  /* ------------------------------------------------------------------ */
  /*  استيفاء مكعّب رتيب (Fritsch–Carlson)                               */
  /*  مستمر المشتقة الأولى (لا زوايا حادة) ولا يتجاوز القيم المحددة.      */
  /* ------------------------------------------------------------------ */
  function makeTrack(points) {
    var n = points.length, xs = [], ys = [], i;
    for (i = 0; i < n; i++) { xs.push(points[i][0]); ys.push(points[i][1]); }
    if (n === 1) return function () { return ys[0]; };

    var d = [], m = [];
    for (i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
    m[0] = 0; m[n - 1] = 0;                        // بداية ونهاية ناعمتان
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      var a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { var tau = 3 / Math.sqrt(s); m[i] = tau * a * d[i]; m[i + 1] = tau * b * d[i]; }
    }
    var k = 0;
    return function (t) {
      if (t <= xs[0]) return ys[0];
      if (t >= xs[n - 1]) return ys[n - 1];
      while (k > 0 && t < xs[k]) k--;
      while (k < n - 2 && t >= xs[k + 1]) k++;
      var h = xs[k + 1] - xs[k], u = (t - xs[k]) / h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * ys[k] + (u3 - 2 * u2 + u) * h * m[k] +
             (-2 * u3 + 3 * u2) * ys[k + 1] + (u3 - u2) * h * m[k + 1];
    };
  }

  /* ------------------------------------------------------------------ */
  /*  تحليل النص: {كلمة} {كلمة:لون}                                      */
  /* ------------------------------------------------------------------ */
  function parseText(src) {
    var words = [], re = /\{([^}]*)\}|([^\s{]+)/g, m;
    while ((m = re.exec(src))) {
      if (m[1] !== undefined) {
        var inner = m[1], cls = 'accent', c = /:([a-z]+)\s*$/.exec(inner);
        if (c) { cls = c[1]; inner = inner.slice(0, c.index); }
        inner.trim().split(/\s+/).forEach(function (w) { if (w) words.push({ t: w, hl: cls }); });
      } else {
        words.push({ t: m[2], hl: null });
      }
    }
    return words;
  }

  /* ------------------------------------------------------------------ */
  /*  بناء الخط الزمني من content.js                                     */
  /* ------------------------------------------------------------------ */
  var PARAMS = ['grow', 'lean', 'wind', 'bloom', 'breath', 'light'];
  var RANGE = { grow: [0, 1], lean: [-1.2, 1.2], wind: [0, 1], bloom: [0, 1], breath: [0, 1], light: [0, 1] };

  function normalizeTA(ta, base, cfg) {
    if (typeof ta === 'string') ta = { type: ta };
    var o = { type: 'softReveal', stagger: 280, wordDuration: 1300, delay: 350, exit: 'softFade', exitDuration: cfg.exitDuration || 1100 };
    var k;
    for (k in base) o[k] = base[k];
    for (k in (ta || {})) o[k] = ta[k];
    return o;
  }

  function resolveAt(at, ph) {
    if (typeof at === 'number') return ph.start + at * ph.duration;
    var m = /^word:(\d+)\s*([+-]\s*\d+)?$/.exec(at);
    if (m) {
      var idx = Math.min(parseInt(m[1], 10), Math.max(0, ph.words.length - 1));
      return ph.start + ph.ta.delay + idx * ph.ta.stagger + (m[2] ? parseInt(m[2].replace(/\s/g, ''), 10) : 0);
    }
    m = /^ms:(\d+)$/.exec(at);
    if (m) return ph.start + parseInt(m[1], 10);
    return ph.start;
  }

  function buildTimeline(content) {
    var cfg = content.config || {};
    var dflt = (cfg.defaults && cfg.defaults.textAnimation) || {};
    var cursor = cfg.leadIn || 0;
    var list = content.phrases;
    var phrases = [], i;

    for (i = 0; i < list.length; i++) {
      var p = list[i];
      var ta = normalizeTA(p.textAnimation, dflt, cfg);
      var words = parseText(p.text);
      var overlap = p.overlap != null ? p.overlap : (cfg.overlap || 0);
      var ph = {
        index: i, src: p, stage: p.stage || 1,
        start: cursor, duration: p.duration, end: cursor + p.duration,
        words: words, ta: ta, hasExit: ta.exit !== false,
        exitDur: ta.exitDuration, action: p.flowerAction || {}
      };
      phrases.push(ph);
      cursor = ph.end - (i < list.length - 1 ? overlap : 0);
    }
    var last = phrases[phrases.length - 1];
    var total = last.end + (cfg.tailHold || 0);

    /* ---- مسارات الزهرة ---- */
    var init = content.flowerInitial || {};
    var pts = {}, lastV = {};
    PARAMS.forEach(function (k) { var v = init[k] || 0; pts[k] = [[0, v]]; });

    function push(k, t, v) {
      var L = pts[k], prev = L[L.length - 1];
      if (t <= prev[0]) t = prev[0] + 1;
      var r = RANGE[k];
      L.push([t, clamp(v, r[0], r[1])]);
    }

    phrases.forEach(function (ph) {
      var act = ph.action;
      // «ثبّت» القيم الحالية عند بداية العبارة ليبقى ما لم يُذكر ثابتاً
      PARAMS.forEach(function (k) {
        var L = pts[k], prev = L[L.length - 1];
        if (ph.start > prev[0]) L.push([ph.start, prev[1]]);
      });
      var items = [];
      (act.keys || []).forEach(function (key) { items.push({ t: resolveAt(key.at, ph), vals: key }); });
      if (act.to) items.push({ t: ph.start + (act.reach != null ? act.reach : 0.92) * ph.duration, vals: act.to });
      items.sort(function (a, b) { return a.t - b.t; });
      items.forEach(function (it) {
        PARAMS.forEach(function (k) { if (it.vals[k] !== undefined) push(k, it.t, it.vals[k]); });
      });
    });
    // آخر نقطة تمتد حتى نهاية الزمن
    PARAMS.forEach(function (k) {
      var L = pts[k], prev = L[L.length - 1];
      if (total > prev[0]) L.push([total, prev[1]]);
    });

    var tracks = {};
    PARAMS.forEach(function (k) { tracks[k] = makeTrack(pts[k]); });

    var state = { grow: 0, lean: 0, wind: 0, bloom: 0, breath: 0, light: 0 };

    /* ---- المراحل ---- */
    var stages = (content.stages || []).map(function (st) {
      var mine = phrases.filter(function (p) { return p.stage === st.id; });
      return {
        id: st.id, name: st.name,
        start: mine.length ? mine[0].start : 0,
        end: mine.length ? mine[mine.length - 1].end : 0
      };
    });

    return {
      total: total,
      phrases: phrases,
      stages: stages,
      starts: phrases.map(function (p) { return p.start; }),
      stateAt: function (t) {
        for (var i = 0; i < PARAMS.length; i++) state[PARAMS[i]] = tracks[PARAMS[i]](t);
        return state;
      },
      phraseIndexAt: function (t) {
        var idx = 0;
        for (var i = 0; i < phrases.length; i++) if (t >= phrases[i].start) idx = i;
        return idx;
      },
      stageAt: function (t) { return phrases[this.phraseIndexAt(t)].stage; },
      _pts: pts
    };
  }

  /* ------------------------------------------------------------------ */
  /*  حركات ظهور/اختفاء الكلمات (soft reveal / fade up ...)              */
  /*  كل دالة تأخذ تقدّم p من 0 إلى 1 وتملأ r = {o,x,y,b,s}              */
  /* ------------------------------------------------------------------ */
  var IN = {
    softReveal: function (p, r) { var e = easeOut(p); r.o = smooth(p * 1.15); r.x = 0; r.y = (1 - e) * 12; r.b = (1 - e) * 8; r.s = 1; },
    fadeUp:     function (p, r) { var e = easeOut(p); r.o = smooth(p * 1.2);  r.x = 0; r.y = (1 - e) * 30; r.b = (1 - e) * 3; r.s = 1; },
    riseSlow:   function (p, r) { var e = easeOut(p); r.o = smooth(p);        r.x = 0; r.y = (1 - e) * 44; r.b = (1 - e) * 6; r.s = 1; },
    driftIn:    function (p, r) { var e = easeOut(p); r.o = smooth(p * 1.1);  r.x = (1 - e) * 24; r.y = (1 - e) * 4; r.b = (1 - e) * 6; r.s = 1; },
    bloomIn:    function (p, r) { var e = easeOut(p); r.o = smooth(p * 1.1);  r.x = 0; r.y = (1 - e) * 6; r.b = (1 - e) * 10; r.s = 0.9 + 0.1 * e; }
  };
  var OUT = {
    softFade: function (p, r) { var e = easeIn(p); r.o = 1 - smooth(p); r.x = 0; r.y = -e * 16; r.b = e * 7; r.s = 1; },
    drift:    function (p, r) { var e = easeIn(p); r.o = 1 - smooth(p); r.x = -e * 30; r.y = -e * 6; r.b = e * 5; r.s = 1; },
    dissolve: function (p, r) { var e = easeIn(p); r.o = 1 - smooth(p); r.x = 0; r.y = 0; r.b = e * 12; r.s = 1 + 0.04 * e; }
  };

  /* ------------------------------------------------------------------ */
  /*  مسرح النص                                                          */
  /* ------------------------------------------------------------------ */
  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function arNum(n) {
    var s = (n < 10 ? '0' : '') + n;
    return s.replace(/\d/g, function (d) { return AR_DIGITS[+d]; });
  }

  function createTextStage(timeline, rootPhrases, rootLabels, dividerEl) {
    var rin = { o: 0, x: 0, y: 0, b: 0, s: 1 }, rout = { o: 1, x: 0, y: 0, b: 0, s: 1 };

    // العبارات: تُنشأ مرة واحدة
    var nodes = timeline.phrases.map(function (ph) {
      var p = document.createElement('p');
      p.className = 'phrase';
      p.setAttribute('dir', 'rtl');
      p.setAttribute('lang', 'ar');
      var spans = ph.words.map(function (w, i) {
        var s = document.createElement('span');
        s.className = 'w' + (w.hl ? ' hl hl-' + w.hl : '');
        s.textContent = w.t;
        p.appendChild(s);
        if (i < ph.words.length - 1) p.appendChild(document.createTextNode(' '));
        return { el: s, hl: !!w.hl, key: '' };
      });
      rootPhrases.appendChild(p);
      return { el: p, words: spans, shown: false };
    });

    // تسميات المراحل: لكل مرحلة عنصر ثابت يتحكم الزمن بشفافيته
    var labels = timeline.stages.map(function (st) {
      var d = document.createElement('div');
      d.className = 'stage-label';
      d.textContent = arNum(st.id) + ' \u2022 ' + st.name;
      rootLabels.appendChild(d);
      return { el: d, st: st, key: '' };
    });

    function update(t) {
      var N = timeline.phrases.length, i, j;

      for (i = 0; i < N; i++) {
        var ph = timeline.phrases[i], nd = nodes[i];
        var lo = ph.start - 30, hi = ph.hasExit ? ph.end + 30 : Infinity;
        if (t < lo || t > hi) {
          if (nd.shown) { nd.el.style.visibility = 'hidden'; nd.shown = false; }
          continue;
        }
        if (!nd.shown) { nd.el.style.visibility = 'visible'; nd.shown = true; }

        var ta = ph.ta, n = ph.words.length;
        var inFn = IN[ta.type] || IN.softReveal;
        var outFn = ph.hasExit ? (OUT[ta.exit] || OUT.softFade) : null;
        var exitStart = ph.end - ph.exitDur;
        var exWin = ph.exitDur * 0.65;
        var exStep = n > 1 ? (ph.exitDur * 0.35) / (n - 1) : 0;

        for (j = 0; j < n; j++) {
          var w = nd.words[j];
          var pin = (t - (ph.start + ta.delay + j * ta.stagger)) / ta.wordDuration;
          inFn(clamp(pin, 0, 1), rin);
          var o = rin.o, x = rin.x, y = rin.y, b = rin.b, s = rin.s, k = clamp(pin, 0, 1);

          if (outFn) {
            var pout = (t - (exitStart + j * exStep)) / exWin;
            if (pout > 0) {
              outFn(clamp(pout, 0, 1), rout);
              o *= rout.o; x += rout.x; y += rout.y; b = Math.max(b, rout.b); s *= rout.s;
            }
          }
          var key = o.toFixed(3) + '|' + x.toFixed(1) + '|' + y.toFixed(1) + '|' + b.toFixed(1) + '|' + s.toFixed(3) + (w.hl ? '|' + k.toFixed(2) : '');
          if (key === w.key) continue;
          w.key = key;
          var st = w.el.style;
          st.opacity = o.toFixed(3);
          st.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' + (s !== 1 ? ' scale(' + s.toFixed(3) + ')' : '');
          st.filter = b > 0.15 ? 'blur(' + b.toFixed(1) + 'px)' : 'none';
          if (w.hl) st.setProperty('--k', k.toFixed(2));
        }
      }

      // تسميات المراحل
      for (i = 0; i < labels.length; i++) {
        var L = labels[i], S = L.st.start, E = L.st.end, isLast = i === labels.length - 1;
        var a = smooth((t - (S + 150)) / 900);
        var f = isLast ? 1 : 1 - smooth((t - (E - 1000)) / 800);
        var op = a * f;
        var yy = (1 - a) * 8 - (isLast ? 0 : (1 - f) * 6);
        var kk = op.toFixed(3) + '|' + yy.toFixed(1);
        if (kk !== L.key) {
          L.key = kk;
          L.el.style.opacity = op.toFixed(3);
          L.el.style.transform = 'translate3d(0,' + yy.toFixed(1) + 'px,0)';
        }
      }

      // الخط الفاصل: يتمدد عند اكتمال ظهور العبارة ويتقلص عند اختفائها
      if (dividerEl) {
        var cur = timeline.phraseIndexAt(t), c = timeline.phrases[cur];
        var revealEnd = c.start + c.ta.delay + (c.words.length - 1) * c.ta.stagger + c.ta.wordDuration * 0.6;
        var din = smooth((t - revealEnd) / 900);
        var dout = c.hasExit ? smooth((t - (c.end - c.exitDur)) / (c.exitDur * 0.6)) : 0;
        dividerEl.style.transform = 'scaleX(' + (din * (1 - dout)).toFixed(3) + ')';
        dividerEl.style.opacity = (din * (1 - dout) > 0.01 ? 1 : 0);
      }
    }

    return { update: update };
  }

  /* ------------------------------------------------------------------ */
  /*  الأجواء: الإضاءة، الشمس، الريح، الغبار الضوئي، البتلات الطائرة       */
  /* ------------------------------------------------------------------ */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function createAtmosphere(scene, halo) {
    var warm = scene.querySelector('.layer-warm');
    var sun = scene.querySelector('.sun');
    var windSvg = scene.querySelector('.wind');
    var motesBox = scene.querySelector('.motes');
    var petalsBox = scene.querySelector('.petals');
    var rnd = mulberry32(777), NSV = 'http://www.w3.org/2000/svg';
    var W = 1, H = 1, i;

    function measure() { var r = scene.getBoundingClientRect(); W = r.width || 1; H = r.height || 1; }
    measure();
    window.addEventListener('resize', measure);

    /* غبار ضوئي */
    var motes = [];
    for (i = 0; i < 18; i++) {
      var m = document.createElement('i');
      m.className = 'mote';
      var sz = 2 + rnd() * 3.2;
      m.style.width = m.style.height = sz.toFixed(1) + 'px';
      motesBox.appendChild(m);
      motes.push({ el: m, x0: rnd(), y0: rnd(), sp: 0.004 + rnd() * 0.008, amp: 8 + rnd() * 20, f: 0.2 + rnd() * 0.35, ph: rnd() * TAU, a: 0.28 + rnd() * 0.45 });
    }

    /* بتلات طائرة (زينة المشهد، ليست من الزهرة نفسها) */
    var petals = [];
    for (i = 0; i < 6; i++) {
      var pe = document.createElement('i');
      pe.className = 'petal-fly ' + (i % 2 ? 'p-lilac' : 'p-rose');
      var ps = 11 + rnd() * 9;
      pe.style.width = ps.toFixed(1) + 'px'; pe.style.height = (ps * 0.52).toFixed(1) + 'px';
      petalsBox.appendChild(pe);
      petals.push({ el: pe, x0: rnd() * 0.5, off: rnd(), period: 17 + rnd() * 11, ph: rnd() * TAU, dir: rnd() < 0.5 ? -1 : 1, y0: 0.05 + rnd() * 0.4 });
    }

    /* خطوط الهواء */
    var lines = [];
    for (i = 0; i < 7; i++) {
      var y = 14 + rnd() * 52, len = 12 + rnd() * 20;
      var g = document.createElementNS(NSV, 'g');
      var p = document.createElementNS(NSV, 'path');
      p.setAttribute('d', 'M0 ' + y.toFixed(1) + ' C ' + (len * 0.35).toFixed(1) + ' ' + (y - 1.2).toFixed(1) + ', ' + (len * 0.7).toFixed(1) + ' ' + (y - 2.2).toFixed(1) + ', ' + len.toFixed(1) + ' ' + (y - 1.4).toFixed(1));
      p.setAttribute('class', 'wind-line');
      g.appendChild(p); windSvg.appendChild(g);
      lines.push({ g: g, sp: 0.045 + rnd() * 0.05, off: rnd(), len: len, a: 0.45 + rnd() * 0.5 });
    }

    function update(t, s) {
      var sec = t / 1000, light = s.light, wind = s.wind;

      scene.style.setProperty('--light', light.toFixed(3));
      warm.style.opacity = smooth(light).toFixed(3);
      sun.style.opacity = smooth(light * 1.1).toFixed(3);
      sun.style.transform = 'translate3d(' + ((1 - light) * 40).toFixed(1) + 'px,' + ((1 - light) * -50).toFixed(1) + 'px,0) scale(' + (0.82 + 0.28 * light).toFixed(3) + ')';
      if (halo) halo.style.opacity = (smooth(light) * (0.9 + 0.1 * Math.sin(sec * TAU / 4.6) * s.breath)).toFixed(3);

      /* الغبار */
      for (var a = 0; a < motes.length; a++) {
        var q = motes[a];
        var fr = (((q.y0 - sec * q.sp) % 1) + 1) % 1;
        var ed = smooth(fr / 0.14) * smooth((1 - fr) / 0.14);
        var tw = 0.75 + 0.25 * Math.sin(sec * 0.9 + q.ph);
        q.el.style.opacity = (q.a * ed * tw).toFixed(3);
        q.el.style.transform = 'translate3d(' + (q.x0 * W + Math.sin(sec * q.f + q.ph) * q.amp).toFixed(1) + 'px,' + (fr * H).toFixed(1) + 'px,0)';
      }

      /* الريح */
      var wEnv = smooth((wind - 0.08) / 0.6);
      for (var b = 0; b < lines.length; b++) {
        var l = lines[b];
        var u = (((sec * l.sp * (0.6 + wind) + l.off) % 1.4) + 1.4) % 1.4;   // 0..1.4
        var xpos = (u - 0.2) * 130 - 15;
        var env = smooth(u / 0.25) * smooth((1.4 - u) / 0.25);
        l.g.setAttribute('transform', 'translate(' + xpos.toFixed(2) + ' 0)');
        l.g.setAttribute('opacity', (wEnv * env * l.a * 0.8).toFixed(3));
      }

      var pEnv = smooth((wind - 0.2) / 0.5) * 0.75;
      for (var c = 0; c < petals.length; c++) {
        var pt = petals[c];
        var uu = (((sec / pt.period + pt.off) % 1) + 1) % 1;
        var penv = smooth(uu / 0.1) * smooth((1 - uu) / 0.2) * pEnv;
        if (penv < 0.005) { if (pt.on) { pt.el.style.opacity = 0; pt.on = false; } continue; }
        pt.on = true;
        var px = pt.x0 * W + uu * W * 0.75 + Math.sin(uu * TAU * 2 + pt.ph) * 24;
        var py = pt.y0 * H * 0.5 + uu * H * 0.78 + Math.sin(uu * TAU * 3 + pt.ph) * 10;
        pt.el.style.opacity = penv.toFixed(3);
        pt.el.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px,0) rotate(' + (uu * 540 * pt.dir + pt.ph * 20).toFixed(0) + 'deg)';
      }
    }

    return { update: update, measure: measure };
  }

  /* ------------------------------------------------------------------ */
  /*  المشغّل: الساعة الوحيدة (requestAnimationFrame)                     */
  /* ------------------------------------------------------------------ */
  function createPlayer(timeline, renderFn) {
    var t = 0, playing = false, raf = 0, last = 0, listeners = [];

    function emit() { for (var i = 0; i < listeners.length; i++) listeners[i](api); }
    function render() { renderFn(t); emit(); }

    function frame(now) {
      raf = 0;
      if (!playing) return;
      t += Math.min(64, Math.max(0, now - last));   // سقف لتجنب القفزة بعد عودة التبويب
      last = now;
      if (t >= timeline.total) { t = timeline.total; playing = false; render(); return; }
      render();
      raf = requestAnimationFrame(frame);
    }

    var api = {
      get time() { return t; },
      get playing() { return playing; },
      get total() { return timeline.total; },
      onUpdate: function (fn) { listeners.push(fn); },
      play: function () {
        if (playing) return;
        if (t >= timeline.total - 1) t = 0;
        playing = true; last = performance.now();
        raf = requestAnimationFrame(frame);
        emit();
      },
      pause: function () {
        if (!playing) return;
        playing = false;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        emit();
      },
      toggle: function () { playing ? api.pause() : api.play(); },
      seek: function (ms) { t = clamp(ms, 0, timeline.total); render(); },
      restart: function () { api.seek(0); api.play(); },
      next: function () {
        for (var i = 0; i < timeline.starts.length; i++) {
          if (timeline.starts[i] > t + 80) { api.seek(timeline.starts[i]); return; }
        }
        api.seek(timeline.total);
      },
      prev: function () {
        var idx = timeline.phraseIndexAt(t), st = timeline.starts[idx];
        if (t - st > 1600) { api.seek(st); return; }
        api.seek(idx > 0 ? timeline.starts[idx - 1] : 0);
      },
      render: render
    };
    return api;
  }

  global.StoryEngine = {
    buildTimeline: buildTimeline,
    createTextStage: createTextStage,
    createAtmosphere: createAtmosphere,
    createPlayer: createPlayer,
    util: { makeTrack: makeTrack, parseText: parseText, arNum: arNum }
  };
})(window);
