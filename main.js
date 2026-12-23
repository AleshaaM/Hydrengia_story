/* =====================================================================
   main.js — التجميع والتحكم: يربط المحتوى بالمحرك والزهرة والواجهة.
   ===================================================================== */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  function boot() {
    var content = window.STORY_CONTENT;
    var E = window.StoryEngine;

    // 1) الخط الزمني الموحّد
    var timeline = E.buildTimeline(content);

    // 2) الزهرة (تُنشأ مرة واحدة)
    var flower = window.Flower.create($('flower'));

    // 3) النص والأجواء
    var text = E.createTextStage(timeline, $('phrases'), $('stageLabels'), $('divider'));
    var atmos = E.createAtmosphere($('scene'), $('halo'));

    // 4) المشغّل: دالة العرض الوحيدة (نقيّة في الزمن)
    var player = E.createPlayer(timeline, function (t) {
      var s = timeline.stateAt(t);
      flower.update(t, s);
      text.update(t);
      atmos.update(t, s);
    });

    /* ---------------- الواجهة ---------------- */
    var fill = $('progressFill'), knob = $('progressKnob'), bar = $('progress');
    var counter = $('counter'), playLabel = $('playLabel'), btnPlay = $('btnPlay');
    var lastStage = -1, lastPlaying = null;

    $('title').textContent = content.meta.title;
    document.title = content.meta.title;

    // علامات المراحل على الشريط
    timeline.stages.forEach(function (st, i) {
      if (i === 0) return;
      var tk = document.createElement('span');
      tk.className = 'tick';
      tk.style.right = (st.start / timeline.total * 100).toFixed(2) + '%';
      $('progressTicks').appendChild(tk);
    });

    function pad2(n) { return (n < 10 ? '0' : '') + n; }

    player.onUpdate(function (p) {
      var f = p.time / p.total;
      fill.style.transform = 'scaleX(' + f.toFixed(4) + ')';
      knob.style.transform = 'translate3d(' + (-f * bar.clientWidth).toFixed(1) + 'px,0,0)';

      var st = timeline.stageAt(p.time);
      if (st !== lastStage) {
        lastStage = st;
        counter.textContent = pad2(st) + ' / ' + pad2(content.stages.length);
      }
      if (p.playing !== lastPlaying) {
        lastPlaying = p.playing;
        document.body.classList.toggle('is-playing', p.playing);
        document.body.classList.toggle('is-paused', !p.playing);
        playLabel.textContent = p.playing ? 'إيقاف' : (p.time >= p.total - 1 ? 'إعادة' : 'تشغيل');
        btnPlay.setAttribute('aria-label', p.playing ? 'إيقاف مؤقت' : 'تشغيل');
      } else if (!p.playing) {
        playLabel.textContent = p.time >= p.total - 1 ? 'إعادة' : 'تشغيل';
      }
      bar.setAttribute('aria-valuenow', Math.round(f * 100));
    });

    btnPlay.addEventListener('click', function () { player.toggle(); });
    $('btnNext').addEventListener('click', function () { player.next(); });
    $('btnPrev').addEventListener('click', function () { player.prev(); });
    $('btnRestart').addEventListener('click', function () { player.restart(); });

    /* شريط التقدم: نقر + سحب (RTL: اليمين = البداية) */
    var dragging = false, wasPlaying = false;
    function seekFromEvent(e) {
      var r = bar.getBoundingClientRect();
      var f = (r.right - e.clientX) / r.width;
      player.seek(Math.max(0, Math.min(1, f)) * player.total);
    }
    bar.addEventListener('pointerdown', function (e) {
      dragging = true; wasPlaying = player.playing;
      player.pause();
      bar.classList.add('is-dragging');
      bar.setPointerCapture(e.pointerId);
      seekFromEvent(e);
    });
    bar.addEventListener('pointermove', function (e) { if (dragging) seekFromEvent(e); });
    function endDrag() {
      if (!dragging) return;
      dragging = false; bar.classList.remove('is-dragging');
      if (wasPlaying && player.time < player.total - 1) player.play();
    }
    bar.addEventListener('pointerup', endDrag);
    bar.addEventListener('pointercancel', endDrag);

    /* لوحة المفاتيح */
    document.addEventListener('keydown', function (e) {
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); player.toggle(); }
      else if (e.key === 'ArrowRight') player.prev();    // RTL: اليمين = السابق
      else if (e.key === 'ArrowLeft') player.next();
      else if (e.key === 'r' || e.key === 'R') player.restart();
    });
    bar.addEventListener('keydown', function (e) {
      var step = player.total * 0.02;
      if (e.key === 'ArrowRight') { player.seek(player.time - step); e.stopPropagation(); }
      else if (e.key === 'ArrowLeft') { player.seek(player.time + step); e.stopPropagation(); }
    });

    window.addEventListener('resize', function () { player.render(); });

    /* واجهة للاختبار والتجربة من الكونسول */
    window.HydrangeaStory = { player: player, timeline: timeline, flower: flower };

    /* البدء بعد جاهزية الخطوط حتى لا يتغير شكل الحروف أثناء العرض */
    player.render();
    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    var timeout = new Promise(function (res) { setTimeout(res, 2500); });
    Promise.race([fontsReady, timeout]).then(function () {
      atmos.measure();
      player.render();
      $('app').classList.add('is-ready');
      if (content.config.autoplay !== false) setTimeout(function () { player.play(); }, 500);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
