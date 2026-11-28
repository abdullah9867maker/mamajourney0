/* =====================================================================
   deck.js — the choreography: every beat, transition and speaker note
   ---------------------------------------------------------------------
   Pages 1–7 are here. Pages 8–12 (Part 3) live in scenes-part3.js and
   pages 13–18 (Parts 4–5, Mama Journey, references, thank you) live in
   scenes-part45.js. They are inserted with B.slot('part3') / B.slot('part45').

   Page numbers come from the order of B.scene() calls, so they update by
   themselves when pages are added, removed or moved.
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return typeof s === 'string' ? (r || document).querySelector(s) : s; };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------- shared helpers (used by the scenes-*.js files too) ---------------- */
  var H = Deck.h = {};
  H.$ = $; H.$$ = $$;
  H.TN = 'Reminder: verify local policy and current institutional protocols before clinical application. Encourage questions and connect findings to prioritized nursing assessment.';

  // where the cloud sits: big beside the text, or a small emblem beside the headline
  H.HERO = { x: 470, y: 20, scale: 300, opacity: 1 };
  H.EMBLEM = { x: 690, y: -365, scale: 100, opacity: 0.55 };

  H.fmtFor = function (el) {
    var dec = +(el.getAttribute('data-dec') || 0), post = el.getAttribute('data-post') || '', comma = el.hasAttribute('data-comma');
    return function (v) {
      var s = v.toFixed(dec);
      if (comma) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return s + post;
    };
  };
  // count every [data-to] inside `scope` up from 0
  H.count = function (B, scope, at, dur) {
    $$('[data-to]', scope).forEach(function (el) {
      var st = Deck.counter(el, H.fmtFor(el));
      B.to(st, { v: +el.getAttribute('data-to'), duration: dur || 1.3, ease: 'power2.out' }, at);
    });
  };
  // SVG strokes that draw themselves (elements need pathLength="1")
  H.prepDraw = function (els) { gsap.set(els, { strokeDasharray: '1 1', strokeDashoffset: 1 }); };
  H.draw = function (B, els, at, dur, stagger) { return B.to(els, { strokeDashoffset: 0, duration: dur || 1, ease: 'power2.inOut', stagger: stagger || 0 }, at); };

  // kicker + headline arrive, cloud morphs into the page's shape
  H.intro = function (B, s, o) {
    var root = $(s.root);
    var kick = $('.head .kicker', root), head = $('.head .h2, .head .h1', root);
    if (o.colors) B.colors(o.colors[0], o.colors[1], s.at, 2.4);
    if (o.bg) B.bg(o.bg[0], o.bg[1], s.at, 2.6);
    if (o.shape) B.morph(o.shape, s.at, o.morphDur || 2.8);
    if (o.pose) B.cloud(Object.assign({}, H.HERO, o.pose), s.at, 2.6);
    if (kick) {
      var tags = $$('.tag', kick);
      tags.forEach(function (t) { t.parentNode.removeChild(t); });     // keep tags out of the decode
      var k = Deck.decode(kick);
      tags.forEach(function (t) { kick.appendChild(t); gsap.set(t, { opacity: 0 }); B.to(t, { opacity: 1, duration: 0.8 }, s.at + 1.1); });
      B.to(k, { p: 1, duration: 1.1, ease: 'none' }, s.at + 0.15);
    }
    if (head) {
      var sp = Deck.split(head);
      gsap.set(sp.chars, { opacity: 0, y: 50 });
      B.to(sp.chars, { opacity: 1, y: 0, duration: 0.9, stagger: 0.014, ease: 'power3.out' }, s.at + 0.35);
    }
    H.prepCols(root);
    var foot = $$('.foot', root);
    gsap.set(foot, { opacity: 0, y: 12 });
  };

  // columns: hidden up front, revealed one per beat
  H.items = function (col) {
    var out = [];
    Array.prototype.slice.call(col.children).forEach(function (c) {
      if (c.classList.contains('lab') || c.classList.contains('rule')) return;
      if (c.tagName === 'UL' || c.tagName === 'OL') out = out.concat(Array.prototype.slice.call(c.children));
      else out.push(c);
    });
    return out;
  };
  H.prepCols = function (root) {
    $$('.cols .col', root).forEach(function (col) {
      gsap.set($$('.rule', col), { scaleX: 0 });
      gsap.set(H.items(col), { opacity: 0, y: 26 });
      var lab = $('.lab', col);
      if (lab && !lab._split) col._lab = Deck.decode(lab);
    });
  };
  H.col = function (B, root, i, at, o) {
    o = o || {};
    root = $(root);
    var cols = $$('.cols .col', root), col = cols[i], items = H.items(col);
    if (o.dim !== false && i > 0) B.to(cols.slice(0, i), { opacity: o.dimTo || 0.62, duration: 0.7, ease: 'power2.inOut' }, at);
    B.to($$('.rule', col), { scaleX: 1, duration: 0.8, ease: 'power3.inOut' }, at);
    if (col._lab) B.to(col._lab, { p: 1, duration: 0.7, ease: 'none' }, at + 0.05);
    if (o.type) {
      // equations type themselves, one after another
      var t = at + 0.3;
      items.forEach(function (el) {
        B.to(el, { opacity: 1, y: 0, duration: 0.01 }, t);
        if (el.classList.contains('eq') && !el.classList.contains('m')) {
          var st = Deck.typer(el), n = el.textContent.length;
          var d = Math.min(1.1, 0.2 + n * 0.022);
          B.to(st, { p: 1, duration: d, ease: 'none' }, t);
          t += d + 0.12;
        } else {
          gsap.set(el, { opacity: 0, y: 10 });
          B.to(el, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, t);
          t += 0.3;
        }
      });
    } else {
      B.to(items, { opacity: 1, y: 0, duration: 0.75, stagger: o.stagger || 0.09, ease: 'power3.out' }, at + 0.22);
    }
    H.count(B, col, at + 0.35, o.countDur);
  };
  H.showFoot = function (B, root, at) { B.to($$('.foot', $(root)), { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, at); };
  H.toEmblem = function (B, at, extra) { B.cloud(Object.assign({}, H.EMBLEM, extra || {}), at, 1.6, 'power3.inOut'); };

  /* ======================================================================= */
  Deck.start(function (B) {
    B.startNotes('Quiet start screen: only the drifting dots. Wait here until everyone is seated. First click opens the title.');

    /* ---------------- 1 · TITLE ---------------- */
    var s = B.scene('Gestational Diabetes Mellitus with Macrosomia', '#s-title');
    (function () {
      var r = '#s-title';
      B.colors('#ff7b6e', '#ffc9b0', s.at, 2.5);
      B.bg('#3c1119', '#1a0b22', s.at, 3);
      B.morph('glucose', s.at, 3.4);
      B.cloud({ x: 480, y: -20, scale: 330, opacity: 1, tilt: 0.45, spin: 0.14, size: 2.7, noise: 0.012 }, s.at, 3.2);
      var k = Deck.decode(r + ' .title-head .kicker');
      B.to(k, { p: 1, duration: 1.2, ease: 'none' }, s.at + 0.5);
      var t1 = Deck.split(r + ' .t1'), t2 = Deck.split(r + ' .t2');
      gsap.set(t1.chars, { opacity: 0, y: 70 });
      gsap.set(t2.chars, { opacity: 0, y: 30, x: 20 });
      gsap.set(r + ' .meta > div', { opacity: 0, y: 14 });
      B.to(t1.chars, { opacity: 1, y: 0, duration: 1, stagger: 0.022, ease: 'power3.out' }, s.at + 0.7);
      B.to(t2.chars, { opacity: 1, y: 0, x: 0, duration: 1.1, stagger: 0.03, ease: 'power3.out' }, s.at + 1.5);
      B.to(r + ' .meta > div', { opacity: 1, y: 0, duration: 0.9, stagger: 0.18, ease: 'power2.out' }, s.at + 2.1);
      B.beat('title', '[Rakan] Open by framing the case as a teaching composite: not a real patient, built to bring several learning objectives together.');

      var at = B.t();
      gsap.set(r + ' .team .rule', { scaleX: 0 });
      gsap.set(r + ' .team .row', { opacity: 0, y: 30 });
      var tl2 = Deck.decode(r + ' .team .lab');
      B.to(r + ' .meta', { opacity: 0, duration: 0.5 }, at);
      B.to(r + ' .title-head', { y: -125, scale: 0.82, transformOrigin: '0% 0%', duration: 1.2, ease: 'power3.inOut' }, at);
      B.cloud({ x: 600, y: 70, scale: 250, opacity: 0.7 }, at, 1.8, 'power3.inOut');
      B.to(r + ' .team .rule', { scaleX: 1, duration: 0.9, ease: 'power3.inOut' }, at + 0.5);
      B.to(tl2, { p: 1, duration: 0.8, ease: 'none' }, at + 0.55);
      B.to(r + ' .team .row', { opacity: 1, y: 0, duration: 0.8, stagger: 0.14, ease: 'power3.out' }, at + 0.8);
      B.beat('team', '[Rakan] Introduce the four presenters. Explain that the talk follows the clinical course from diagnosis through birth, postpartum and newborn care.');
    })();

    /* ---------------- 2 · CASE OVERVIEW ---------------- */
    s = B.scene('Case overview', '#s-overview');
    (function () {
      var r = '#s-overview', root = $(r);
      H.intro(B, s, { shape: 'weeks', pose: { x: 560, y: 60, scale: 300, tilt: 0.2, spin: 0.12, opacity: 0.95 }, colors: ['#ff7b6e', '#ffc9b0'] });
      // profile
      var lab = Deck.decode(r + ' .profile .lab');
      gsap.set(r + ' .profile .age .unit', { opacity: 0, x: -20 });
      gsap.set(r + ' .profile li', { opacity: 0, y: 20 });
      gsap.set(r + ' .profile .age .num', { opacity: 0 });
      B.to(lab, { p: 1, duration: 0.6, ease: 'none' }, s.at + 1.0);
      B.to(r + ' .profile .age .num', { opacity: 1, duration: 0.4 }, s.at + 1.1);
      H.count(B, $(r + ' .profile'), s.at + 1.1, 1.4);
      B.to(r + ' .profile .age .unit', { opacity: 1, x: 0, duration: 0.8, ease: 'power3.out' }, s.at + 1.6);
      B.to(r + ' .profile li', { opacity: 1, y: 0, duration: 0.7, stagger: 0.12, ease: 'power3.out' }, s.at + 1.9);
      B.beat('overview-profile', 'Risk profile first: 34 years old, fourth pregnancy (G4P3), a previous 4200 g baby, family history of type 2 diabetes, and a BMI in the obese range (82 kg, 158 cm). Emphasize that this is not a real patient.');

      // timeline
      var at = B.t(), svg = $('.timeline', root), ticks = $('.ticks', svg), NS = 'http://www.w3.org/2000/svg';
      for (var w = 24; w <= 40; w++) {
        var x = (w - 24) * 105, p = document.createElementNS(NS, 'path');
        p.setAttribute('d', 'M' + x + ' 113 V127'); ticks.appendChild(p);
        if (w % 2 === 0) { var tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', x); tx.setAttribute('y', 152); tx.textContent = w; ticks.appendChild(tx); }
      }
      H.prepDraw($$('.draw', svg));
      gsap.set(ticks, { opacity: 0 });
      gsap.set($$('.mk circle', svg), { scale: 0, transformOrigin: '50% 50%' });
      gsap.set($$('.mk text', svg), { opacity: 0 });
      H.toEmblem(B, at);
      B.to(r + ' .profile', { opacity: 0.7, duration: 0.6 }, at);
      H.draw(B, $('.axis', svg), at + 0.1, 1.4);
      B.to(ticks, { opacity: 1, duration: 0.8 }, at + 0.6);
      ['.mk26', '.mk29', '.mk35'].forEach(function (m, i) {
        var t = at + 1.0 + i * 0.5;
        B.to($(m + ' circle', svg), { scale: 1, duration: 0.5, ease: 'back.out(2)' }, t);
        H.draw(B, $(m + ' path', svg), t + 0.1, 0.4);
        B.to($(m + ' text', svg), { opacity: 1, duration: 0.6 }, t + 0.3);
      });
      B.beat('overview-timeline', 'Walk left to right: diagnosis at 26 weeks, insulin started at 29 weeks, and around 35 weeks she reduced her own insulin while fasting during Ramadan.');

      // delivery
      at = B.t();
      var dl = Deck.decode(r + ' .delivery .lab');
      gsap.set(r + ' .delivery .wt', { opacity: 0 });
      gsap.set(r + ' .delivery .sub, ' + r + ' .delivery .chips span', { opacity: 0, y: 16 });
      B.to($('.mk38 circle', svg), { scale: 1, duration: 0.5, ease: 'back.out(2)' }, at);
      H.draw(B, $('.mk38 path', svg), at + 0.1, 0.4);
      B.to($('.mk38 text', svg), { opacity: 1, duration: 0.6 }, at + 0.3);
      B.to(dl, { p: 1, duration: 0.7, ease: 'none' }, at + 0.3);
      B.to(r + ' .delivery .wt', { opacity: 1, duration: 0.3 }, at + 0.4);
      H.count(B, $(r + ' .delivery'), at + 0.4, 1.6);
      B.cloud({ burst: 0.08 }, at + 0.4, 0.6, 'power2.out');
      B.cloud({ burst: 0 }, at + 1.0, 1.4, 'power2.inOut');
      B.to(r + ' .delivery .sub', { opacity: 1, y: 0, duration: 0.7 }, at + 1.2);
      B.to(r + ' .delivery .chips span', { opacity: 1, y: 0, duration: 0.6, stagger: 0.15, ease: 'power3.out' }, at + 1.6);
      B.beat('overview-delivery', 'Induction at 38 weeks: a 4480 g boy. Three problems follow: shoulder dystocia, uterine atony with hemorrhage, and newborn hypoglycemia. The rest of the talk follows each one.');
    })();

    /* ---------------- 3 · MECHANISM ---------------- */
    s = B.scene('How maternal glucose affects the newborn', '#s-mech');
    (function () {
      var r = '#s-mech', root = $(r);
      H.intro(B, s, { shape: 'placenta', pose: { x: 560, y: -60, scale: 290, tilt: 0.55, spin: 0.1 }, colors: ['#ffb65e', '#ff7b6e'], bg: ['#3a210f', '#200b14'] });
      gsap.set(r + ' .legend', { opacity: 0 });
      B.beat('mech-intro', '[Rakan · Part 1] Differentiate GDM from pre-existing diabetes, and macrosomia from LGA. Regional prevalence supports systematic screening and culturally responsive prevention (Al-Rifai et al., 2021; Wahabi et al., 2017).');

      var cv = $('.barrier', root), ctx = cv.getContext('2d');
      function step(i, notes, name, extra) {
        var at = B.t();
        if (i === 0) B.cloud({ x: 640, y: -200, scale: 210, opacity: 0.75 }, at, 1.6, 'power3.inOut');
        H.col(B, root, i, at + 0.1, { dimTo: 0.55 });
        if (extra) extra(at);
        B.beat(name, notes);
      }
      step(0, 'Placental hormones raise insulin resistance. The mother\'s beta cells cannot compensate enough.', 'mech-01');
      step(1, 'Key point: glucose crosses the placenta, maternal insulin does not. Watch the band: the amber dots pass through, the teal dots bounce back.', 'mech-02', function (at) {
        B.to(cv, { opacity: 1, duration: 1 }, at + 0.2);
        B.to(r + ' .legend', { opacity: 1, duration: 0.8 }, at + 0.6);
      });
      step(2, 'The fetal pancreas answers the extra glucose with its own insulin, and that insulin acts as a growth factor: excessive truncal growth and macrosomia.', 'mech-03', function (at) {
        B.to(cv, { opacity: 0.45, duration: 0.8 }, at);
      });
      step(3, 'After cord clamping the glucose supply stops abruptly, but the baby\'s insulin stays high. That is why the newborn becomes hypoglycemic.', 'mech-04');
      var at = B.t();
      var fl = $('.foot.risk', root);
      gsap.set(fl, { opacity: 0, y: 14 });
      B.to(fl, { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' }, at);
      B.beat('mech-risk', 'Risk factors: obesity, age over 30, multiparity, family history and a previous macrosomic baby. Our mother has all five. ' + H.TN);

      // ambient drawing for the placenta band (time-based only)
      var W = cv.width, Hh = cv.height, MID = 132;
      Deck.loop(function (t) {
        var o = +gsap.getProperty(cv, 'opacity');
        if (o < 0.01 || gsap.getProperty(root, 'autoAlpha') < 0.01) return;
        ctx.clearRect(0, 0, W, Hh);
        ctx.font = '500 15px "JetBrains Mono"'; ctx.fillStyle = 'rgba(245,238,233,.5)';
        ctx.fillText('MOTHER', 0, 18); ctx.fillText('FETUS', 0, Hh - 6);
        ctx.fillStyle = 'rgba(247,178,173,.9)'; ctx.fillText('PLACENTA', W - 92, MID - 18);
        ctx.beginPath();
        for (var x = 0; x <= W; x += 8) { var y = MID + Math.sin(x / 55 + t * 0.8) * 6; if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.strokeStyle = 'rgba(247,178,173,.75)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(247,178,173,.08)'; ctx.stroke();
        var i, ph, px, py;
        for (i = 0; i < 30; i++) {                     // glucose: passes through
          ph = (t * 0.12 + i * 0.381966) % 1;
          px = 110 + ((i * 397) % (W - 220)) + Math.sin(t * 0.6 + i) * 14;
          py = -8 + ph * (Hh + 16);
          dot(px, py, 6, '255,182,94');
        }
        for (i = 0; i < 18; i++) {                     // maternal insulin: bounces off
          ph = (t * 0.16 + i * 0.618034) % 1;
          var tri = 1 - Math.abs(2 * ph - 1);
          px = 150 + ((i * 541) % (W - 300)) + Math.sin(t * 0.5 + i * 2) * 18;
          py = 6 + tri * (MID - 22);
          dot(px, py, 7, '98,217,200');
        }
      });
      function dot(x, y, rad, rgb) {
        ctx.beginPath(); ctx.arc(x, y, rad * 2.2, 0, 6.283); ctx.fillStyle = 'rgba(' + rgb + ',.12)'; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.283); ctx.fillStyle = 'rgba(' + rgb + ',.95)'; ctx.fill();
      }
    })();

    /* ---------------- 4 · CLINICAL PICTURE ---------------- */
    s = B.scene('Diagnosis and potential complications', '#s-picture');
    (function () {
      var r = '#s-picture', root = $(r), svg = $('.ogtt svg', root), NS = 'http://www.w3.org/2000/svg';
      H.intro(B, s, { shape: 'fetus', pose: { x: 500, y: 30, scale: 300, tilt: 0.1, spin: 0.16 } });
      // chart geometry: value -> y
      var Y = function (v) { return 410 - v * 1.6; }, X = [120, 400, 680], thr = [92, 180, 153], cs = [101, 196, 168];
      var grid = $('.grid', svg);
      [0, 50, 100, 150, 200].forEach(function (v) {
        var p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M60 ' + Y(v) + ' H760'); grid.appendChild(p);
        var t = document.createElementNS(NS, 'text'); t.setAttribute('x', 48); t.setAttribute('y', Y(v) + 5); t.textContent = v; grid.appendChild(t);
      });
      var line = function (vals) { return 'M' + vals.map(function (v, i) { return X[i] + ' ' + Y(v); }).join(' L'); };
      $('.thr', svg).setAttribute('d', line(thr)); $('.case', svg).setAttribute('d', line(cs));
      $$('.thr-pts circle', svg).forEach(function (c, i) { c.setAttribute('cy', Y(thr[i])); });
      $$('.case-pts circle', svg).forEach(function (c, i) { c.setAttribute('cy', Y(cs[i])); });
      $$('.thr-vals text', svg).forEach(function (t, i) { t.setAttribute('y', Y(thr[i]) + 36); });
      $$('.case-vals text', svg).forEach(function (t, i) { t.setAttribute('y', Y(cs[i]) - 22); });

      var ogLab = Deck.decode(r + ' .ogtt .lab');
      H.prepDraw($$('.draw', svg));
      gsap.set([grid, $('.xl', svg)], { opacity: 0 });
      gsap.set($$('.pts circle', svg), { scale: 0, transformOrigin: '50% 50%' });
      gsap.set($$('.vals', svg), { opacity: 0 });
      gsap.set(r + ' .ogtt .key span, ' + r + ' .ogtt .cap1', { opacity: 0, y: 12 });
      B.beat('picture-intro', 'GDM is often asymptomatic, so diagnosis depends on screening. Here is how the diagnosis was made, then what can go wrong for mother and baby.');

      var at = B.t();
      H.toEmblem(B, at);
      B.to(ogLab, { p: 1, duration: 0.8, ease: 'none' }, at + 0.1);
      B.to([grid, $('.xl', svg)], { opacity: 1, duration: 0.8 }, at + 0.2);
      H.draw(B, $('.thr', svg), at + 0.6, 1.2);
      B.to($$('.thr-pts circle', svg), { scale: 1, duration: 0.45, stagger: 0.3, ease: 'back.out(2)' }, at + 0.7);
      B.to($('.thr-vals', svg), { opacity: 1, duration: 0.6 }, at + 1.2);
      B.to(r + ' .ogtt .k-thr', { opacity: 1, y: 0, duration: 0.6 }, at + 1.4);
      B.beat('ogtt-threshold', 'The one-step 75-g OGTT thresholds: 92 fasting, 180 at one hour, 153 at two hours. Some institutions use a two-step approach instead.');

      at = B.t();
      H.draw(B, $('.case', svg), at, 1.3);
      B.to($$('.case-pts circle', svg), { scale: 1, duration: 0.45, stagger: 0.32, ease: 'back.out(2)' }, at + 0.1);
      B.to($('.case-vals', svg), { opacity: 1, duration: 0.4 }, at + 0.1);
      H.count(B, svg, at + 0.15, 1.3);
      B.to(r + ' .ogtt .k-case', { opacity: 1, y: 0, duration: 0.6 }, at + 0.3);
      B.to(r + ' .ogtt .cap1', { opacity: 1, y: 0, duration: 0.8 }, at + 1.3);
      B.beat('ogtt-case', 'Our case: 101, 196 and 168. All three are above threshold, and one would have been enough. Screening is done at 24 to 28 weeks.');

      at = B.t();
      B.to(r + ' .ogtt', { opacity: 0.55, duration: 0.7 }, at);
      H.col(B, root, 0, at + 0.1);
      B.beat('comp-mother', 'Maternal complications: preeclampsia, operative delivery, postpartum hemorrhage and future type 2 diabetes. Link each one to a prevention or surveillance action.');
      at = B.t();
      H.col(B, root, 1, at, { dim: false });
      H.showFoot(B, r, at + 0.8);
      B.to(r + ' .cols .col:first-child', { opacity: 0.62, duration: 0.6 }, at);
      B.cloud({ burst: 0.06 }, at + 0.2, 0.5, 'power2.out');
      B.cloud({ burst: 0 }, at + 0.7, 1.2);
      B.beat('comp-newborn', 'Fetal and newborn complications. Macrosomia is usually defined by absolute weight (over 4000 or 4500 g); LGA means above the 90th centile, and Saudi centile references help put it in context. Risk is not destiny: glycemic control, delivery planning, team readiness, and early feeding and screening reduce harm. ' + H.TN);
    })();

    /* ---------------- 5 · CLINICAL DATA ---------------- */
    s = B.scene('Interpreting the clinical findings', '#s-data');
    (function () {
      var r = '#s-data', root = $(r);
      H.intro(B, s, { shape: 'ctg', pose: { x: 470, y: 30, scale: 330, tilt: 0.12, spin: 0, lock: 1, lockAt: -0.45, sway: 0.5 }, colors: ['#62d9c8', '#a9c6ff'], bg: ['#0d2a2c', '#140d26'] });
      B.beat('data-intro', '[Abdulelah · Part 2] Interpret trends rather than isolated values. Three groups: maternal glucose, fetal assessment, and what we decide from them.');
      var at = B.t();
      H.toEmblem(B, at, { lock: 1 });
      H.col(B, root, 0, at + 0.1);
      B.beat('data-glucose', 'Every glucose value is above target: fasting 118 (target under 95), one-hour 172 (under 140), HbA1c 6.4% (under 6%). Ketones may reflect inadequate intake or fasting. Hb 10.6 is mild anemia. One normal blood pressure does not rule out later preeclampsia: keep watching for symptoms and lab changes.');
      at = B.t();
      H.col(B, root, 1, at);
      B.beat('data-fetal', 'Separate physiologic reassurance from mechanical risk. The reactive NST is reassuring for current oxygenation, but the estimated weight, abdominal circumference above the 97th centile and polyhydramnios all say: be ready for dystocia.');
      at = B.t();
      H.col(B, root, 2, at);
      H.showFoot(B, r, at + 0.8);
      B.beat('data-judgment', 'Clinical judgment: poor control justified delivery at 38 weeks; a reassuring NST does not remove dystocia risk; with EFW under 4500 g, delivery options are discussed; PPH and symptomatic newborn hypoglycemia need urgent care. ' + H.TN);
    })();

    /* ---------------- 6 · MATERNAL CALCULATIONS ---------------- */
    s = B.scene('Maternal calculations', '#s-calc1');
    (function () {
      var r = '#s-calc1', root = $(r);
      H.intro(B, s, { shape: 'wheel', pose: { x: 500, y: 30, scale: 290, tilt: 0.35, spin: 0, lock: 1, lockAt: 0.5, sway: 0.6 } });
      B.beat('calc1-intro', 'Show the working: we demonstrate each calculation aloud, with units.');
      var at = B.t();
      H.toEmblem(B, at, { lock: 1 });
      H.col(B, root, 0, at + 0.1, { type: true });
      B.beat('calc-dates', 'Naegele\'s rule: LMP 15 June 2025, plus 7 days, minus 3 months, plus 1 year gives EDD 22 March 2026. On admission, 8 March, that is 266 days: 38 weeks. If ultrasound and LMP differ, reconcile with the best obstetric estimate.');
      at = B.t();
      H.col(B, root, 1, at, { type: true });
      B.beat('calc-bmi', 'BMI 82 divided by 1.58 squared is 32.8: obesity class I. She gained 11 kg, above the 5–9 kg range in the report. Relate prepregnancy BMI to the recommended weight gain.');
      at = B.t();
      H.col(B, root, 2, at, { type: true });
      H.showFoot(B, r, at + 1.0);
      B.beat('calc-insulin', 'Weight-based dosing gives a starting estimate, not an automatic prescription: 89 kg times 0.8 is about 71 units a day, split morning and evening as shown. At the bedside: independent double-check, meal timing, glucose review and protocol-specific adjustment. ' + H.TN);
    })();

    /* ---------------- 7 · EMERGENCY & NEWBORN CALCULATIONS ---------------- */
    s = B.scene('Emergency and newborn calculations', '#s-calc2');
    (function () {
      var r = '#s-calc2', root = $(r);
      H.intro(B, s, { shape: 'ivbag', pose: { x: 520, y: 40, scale: 290, tilt: 0.1, spin: 0.15, lock: 0 } });
      B.beat('calc2-intro', 'Now the emergency numbers: newborn transition and glucose, blood loss, and fluid balance.');
      var at = B.t();
      H.toEmblem(B, at);
      H.col(B, root, 0, at + 0.1, { type: true });
      B.beat('calc-apgar', 'Apgar 6 at one minute, 9 at five. Apgar describes transition, not cause. A symptomatic glucose of 28 mg/dL needs prompt treatment: D10W bolus 2 mL/kg is about 9 mL, then 14.9 mL/h; GIR 5.6 mg/kg/min. Reassess after the bolus and titrate to the neonatal protocol.');
      at = B.t();
      H.col(B, root, 1, at, { type: true });
      B.beat('calc-blood', 'Blood-soaked material: use net weight; 1 g is about 1 mL of blood. QBL 1050 mL. Shock index 1.16 in the hemorrhage, 0.82 after treatment. A shock index above the expected range should speed up assessment and treatment even before hypotension is profound.');
      at = B.t();
      H.col(B, root, 2, at, { type: true });
      H.showFoot(B, r, at + 1.0);
      B.beat('calc-fluid', 'A positive recorded balance (+1060 mL) does not cancel the blood lost in the hemorrhage. Integrate urine output, vital signs, fundal tone, bleeding and mental status rather than relying on one number. ' + H.TN);
    })();

    /* ---------------- 8–12 · PART 3 (scenes-part3.js) ---------------- */
    B.slot('part3');
    /* ---------------- 13–18 · PARTS 4–5 and closing (scenes-part45.js) ---------------- */
    B.slot('part45');
  });
})();
