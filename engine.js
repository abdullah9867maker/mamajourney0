/* =====================================================================
   engine.js — the presentation engine
   ---------------------------------------------------------------------
   The whole show is ONE paused GSAP master timeline.
   - A "beat" is a point on that timeline where the show stops and waits.
   - A "scene" is one page; it can hold several beats.
   - Next tweens the timeline's time to the next beat (linear).
   - Back tweens it backwards, 1.8x faster.
   - A jump of more than one beat is instant, hidden by a black flash.

   Authoring (see js/deck.js):
     Deck.start(function (B) {
       var s = B.scene('Title', '#s-title');   // new page (root element)
       B.to('#s-title .h1', {opacity: 1}, s.at);
       B.beat('title', 'Speaker notes for this click');
     });

   Rules that keep Back and jumping correct:
     - set every initial state up front (gsap.set / Deck.init* helpers);
     - on the master timeline use only .to() and .set();
     - anything drawn by code is driven by Deck.watch(stateObj, drawFn).
   ===================================================================== */
(function () {
  'use strict';

  var q = new URLSearchParams(location.search);
  var MODE = q.get('mode') || 'show';          // show | mirror | preview | thumb
  var EMBED = MODE === 'mirror' || MODE === 'preview';
  var THUMB = MODE === 'thumb';
  var LITE = q.has('lite');

  var Deck = window.Deck = window.Deck || {};
  Deck.mode = MODE; Deck.embedded = EMBED; Deck.thumb = THUMB; Deck.lite = LITE;
  Deck.extras = Deck.extras || [];             // functions(B) that append scenes at the end
  Deck.slots = Deck.slots || {};               // name -> [functions(B)], called by B.slot(name)
  Deck.slot = function (name, fn) { (Deck.slots[name] = Deck.slots[name] || []).push(fn); };

  var W = 1920, H = 1080;
  var tl = null, beats = [], scenes = [], cur = 0, playing = null, flashing = null;
  var watchers = [], loops = [];
  var blank = null, presenterWin = null, ready = false;
  var $ = function (s, r) { return typeof s === 'string' ? (r || document).querySelector(s) : s; };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- clock (frozen in thumb mode so snapshots are repeatable) ---------- */
  var tStart = performance.now();
  Deck.clock = function () { return THUMB ? 12 : (performance.now() - tStart) / 1000; };

  /* ---------- watchers: redraw code-drawn things whenever their state changes ---------- */
  function snap(o) {
    var s = '';
    for (var k in o) {
      var v = o[k];
      if (typeof v === 'number') s += k + ':' + Math.round(v * 1e4) + ';';
      else if (typeof v === 'string' || typeof v === 'boolean') s += k + ':' + v + ';';
    }
    return s;
  }
  Deck.watch = function (obj, fn) {
    var w = { obj: obj, fn: fn, last: null };
    watchers.push(w);
    try { fn(obj); w.last = snap(obj); } catch (e) { console.error(e); }
    return obj;
  };
  function runWatchers(force) {
    for (var i = 0; i < watchers.length; i++) {
      var w = watchers[i], s = snap(w.obj);
      if (force || s !== w.last) { w.last = s; try { w.fn(w.obj); } catch (e) { console.error(e); } }
    }
  }
  Deck.loop = function (fn) { loops.push(fn); };   // ambient per-frame drawing (time-based only)

  /* ---------- text helpers ---------- */
  Deck.split = function (el) {
    el = $(el);
    if (el._split) return el._split;
    var words = [], chars = [];
    (function walk(node) {
      var kids = Array.prototype.slice.call(node.childNodes);
      kids.forEach(function (k) {
        if (k.nodeType === 3) {
          var parts = k.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'w';
            Array.from(p).forEach(function (ch) {
              var c = document.createElement('span'); c.className = 'c'; c.textContent = ch;
              w.appendChild(c); chars.push(c);
            });
            frag.appendChild(w); words.push(w);
          });
          node.replaceChild(frag, k);
        } else if (k.nodeType === 1 && k.tagName !== 'BR') walk(k);
      });
    })(el);
    el._split = { words: words, chars: chars };
    return el._split;
  };

  // Typewriter that never shifts the layout: letters are already in place, only hidden.
  Deck.typer = function (el) {
    var sp = Deck.split(el), n = sp.chars.length, shown = -1, st = { p: 0 };
    return Deck.watch(st, function () {
      var k = Math.round(st.p * n);
      if (k === shown) return;
      for (var i = 0; i < n; i++) sp.chars[i].style.visibility = i < k ? '' : 'hidden';
      shown = k;
    });
  };

  // Random glyphs resolve into the text (deterministic for a given progress value).
  var GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+<>/=';
  Deck.decode = function (el) {
    var sp = Deck.split(el), n = sp.chars.length, st = { p: 0 }, TRAIL = 6;
    sp.chars.forEach(function (c) { c.classList.add('dc'); });
    return Deck.watch(st, function () {
      var head = st.p * (n + TRAIL), tick = Math.floor(st.p * 90);
      for (var i = 0; i < n; i++) {
        var c = sp.chars[i], d = head - i;
        if (st.p >= 1 || d >= TRAIL) { c.classList.remove('scr', 'hid'); }
        else if (d > 0) {
          c.classList.add('scr'); c.classList.remove('hid');
          c.setAttribute('data-g', GLYPHS[((((i + 1) * 73856093) ^ ((tick + 1) * 19349663)) >>> 0) % GLYPHS.length]);
        } else { c.classList.add('hid'); c.classList.remove('scr'); }
      }
    });
  };

  Deck.counter = function (el, fmt) {
    el = $(el);
    fmt = fmt || function (v) { return String(Math.round(v)); };
    var st = { v: 0 };
    return Deck.watch(st, function () { el.textContent = fmt(st.v); });
  };
  Deck.fmt = function (dec, pre, post) {
    return function (v) { return (pre || '') + v.toFixed(dec || 0) + (post || ''); };
  };

  /* ---------- stage scaling ---------- */
  var stage;
  function fit() {
    var s = Math.min(innerWidth / W, innerHeight / H);
    Deck.scale = s;
    stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
    if (Deck.particles && Deck.particles.resize) Deck.particles.resize();
  }

  /* ---------- builder ---------- */
  function build(fn) {
    var P = Deck.particles;
    tl = gsap.timeline({ paused: true });
    gsap.set('.scene', { autoAlpha: 0 });
    var B = { tl: tl }, curScene = null, cloudShape = P ? P.id('dust') : 0;

    B.t = function () { return tl.duration(); };
    B.to = function (t, v, at) { return tl.to(t, v, at === undefined ? tl.duration() : at); };
    B.set = function (t, v, at) { return tl.set(t, v, at === undefined ? tl.duration() : at); };
    B.slot = function (name) { (Deck.slots[name] || []).forEach(function (f) { f(B); }); };

    // Start screen: page 0, beat 0.
    scenes.push({ title: 'Start', root: null, firstBeat: 0, beats: 1 });
    beats.push({ name: 'start', notes: 'Quiet start screen. Nothing but the drifting background. Click once to begin.', time: 0, scene: 0 });
    curScene = scenes[0]; curScene.left = true;
    B.startNotes = function (txt) { beats[0].notes = txt; };

    B.leave = function (dur) {
      if (!curScene || curScene.left) return;
      var at = tl.duration();
      if (curScene.root) tl.to(curScene.root, { autoAlpha: 0, duration: dur || 0.7, ease: 'power2.inOut' }, at);
      curScene.left = true; curScene.leftAt = at;
    };
    B.scene = function (title, root) {
      var at = tl.duration();
      if (curScene && !curScene.left) B.leave();
      if (curScene && curScene.leftAt !== undefined) at = Math.min(tl.duration(), curScene.leftAt + 0.45);
      at = Math.max(at, beats[beats.length - 1].time + 0.02);   // never share a time with the beat we are leaving
      var s = { title: title, root: root || null, firstBeat: beats.length, beats: 0, at: at };
      if (root) tl.set(root, { autoAlpha: 1 }, at);
      scenes.push(s); curScene = s;
      return s;
    };
    B.beat = function (name, notes) {
      var base = name, k = 2;
      while (beats.some(function (b) { return b.name === name; })) name = base + '-' + (k++);
      var last = beats[beats.length - 1];
      if (tl.duration() <= last.time + 0.05) { console.warn('Beat "' + name + '" adds no animation; padding it.'); tl.to({}, { duration: 0.3 }, last.time); }
      beats.push({ name: name, notes: notes || '', time: tl.duration(), scene: scenes.length - 1 });
      curScene.beats++;
    };

    /* particle-cloud helpers (dials are documented in particles.js) */
    B.cloud = function (vars, at, dur, ease) {
      var v = Object.assign({ duration: dur === undefined ? 2 : dur, ease: ease || 'power2.inOut' }, vars);
      return tl.to(P.state, v, at === undefined ? tl.duration() : at);
    };
    B.morph = function (shape, at, dur, extra) {
      var id = P.id(shape);
      at = at === undefined ? tl.duration() : at;
      tl.set(P.state, { from: cloudShape, to: id, morph: 0 }, at);
      tl.to(P.state, Object.assign({ morph: 1, duration: dur || 2.6, ease: 'none' }, extra || {}), at);
      cloudShape = id;
    };
    B.colors = function (c1, c2, at, dur) {
      var a = hex(c1), b = hex(c2);
      return B.cloud({ c1r: a[0], c1g: a[1], c1b: a[2], c2r: b[0], c2g: b[1], c2b: b[2] }, at, dur || 2);
    };
    B.bg = function (ga, gb, at, dur) {
      return tl.to('#bggrad', { '--ga': ga, '--gb': gb, duration: dur || 2.4, ease: 'power1.inOut' }, at === undefined ? tl.duration() : at);
    };

    fn(B);
    Deck.extras.forEach(function (f) { f(B); });
    if (curScene && !curScene.left && curScene.root) { /* last page stays up */ }
    Deck.timeline = tl; Deck.beats = beats; Deck.scenes = scenes;
  }
  function hex(h) {
    h = h.replace('#', '');
    return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255];
  }
  Deck.hex = hex;

  /* ---------- navigation ---------- */
  function finish() {
    if (flashing) { var f = flashing; flashing = null; f.progress(1); f.kill(); }
    if (playing) { var p = playing; playing = null; p.progress(1); p.kill(); }
  }
  function setCur(i, how) {
    cur = i;
    updateUI();
    if (!EMBED && !THUMB) { try { history.replaceState(null, '', '#' + encodeURIComponent(beats[i].name)); } catch (e) { } }
    broadcast(how);
  }
  function playTo(i) {
    var back = i < cur, t1 = beats[i].time, d = Math.abs(t1 - tl.time()) / (back ? 1.8 : 1);
    setCur(i, back ? 'back' : 'next');
    if (d < 0.001) { tl.time(t1); return; }
    playing = gsap.to(tl, { time: t1, duration: d, ease: 'none', onComplete: function () { playing = null; } });
  }
  function jumpTo(i, flash) {
    finish();
    var t1 = beats[i].time;
    if (!flash) { tl.time(t1); runWatchers(true); setCur(i, 'jump'); return; }
    setCur(i, 'jump');
    var fl = $('#flash');
    flashing = gsap.timeline({ onComplete: function () { flashing = null; } })
      .to(fl, { opacity: 1, duration: 0.14, ease: 'power1.in' })
      .call(function () { tl.time(t1); runWatchers(true); })
      .to(fl, { opacity: 0, duration: 0.32, ease: 'power1.out' });
  }
  Deck.next = function () {
    if (blank) { setBlank(null); return 'picture back'; }
    finish();
    if (cur < beats.length - 1) { playTo(cur + 1); return 'next'; }
    return 'next (already at the end)';
  };
  Deck.back = function () {
    if (blank) { setBlank(null); return 'picture back'; }
    finish();
    if (cur > 0) { playTo(cur - 1); return 'back'; }
    return 'back (already at the start)';
  };
  Deck.go = function (i, animate) {
    i = Math.max(0, Math.min(beats.length - 1, i | 0));
    if (animate && Math.abs(i - cur) === 1) { finish(); playTo(i); return; }
    if (i === cur && !playing && Math.abs(tl.time() - beats[i].time) < 1e-6) return;
    jumpTo(i, !EMBED && !THUMB && Math.abs(i - cur) > 1);
  };
  Deck.goPage = function (p) {
    if (p < 0 || p >= scenes.length) return false;
    // land on the page's first beat (its entrance has finished)
    var i = p === 0 ? 0 : scenes[p].firstBeat;
    Deck.go(i, Math.abs(i - cur) === 1);
    return true;
  };
  Deck.current = function () { return cur; };

  /* ---------- black / white ---------- */
  function setBlank(c) {
    blank = c;
    var el = $('#blank');
    gsap.to(el, { autoAlpha: c ? 1 : 0, backgroundColor: c === 'white' ? '#ffffff' : (c ? '#000000' : el.style.backgroundColor || '#000'), duration: c ? 0.45 : 0.35, ease: 'power2.inOut' });
    broadcast('blank');
  }
  Deck.blank = function (c) { setBlank(blank === c ? null : c); };

  /* ---------- UI: page number, progress, key tester, jump buffer ---------- */
  var jumpBuf = '', jumpTimer = null;
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function updateUI() {
    if (!beats.length) return;
    var p = beats[cur].scene, pn = $('#pagenum');
    if (pn) {
      if (jumpBuf) pn.innerHTML = '<span class="jump">go to page ' + jumpBuf + '_</span>';
      else pn.textContent = p > 0 ? pad(p) : '';
    }
    var pr = $('#progress i');
    if (pr) pr.style.transform = 'scaleX(' + (beats.length > 1 ? cur / (beats.length - 1) : 0) + ')';
    if (overviewOpen) markOverview();
  }
  var keyLog = [];
  function logKey(e, what) {
    var kt = $('#keytest');
    if (!kt || kt.style.display !== 'block') return;
    var name = e.key === ' ' ? 'Space' : e.key;
    if (e.code && e.code !== e.key && e.key.length === 1) name += ' (' + e.code + ')';
    keyLog.unshift('<b>' + esc(name) + '</b> → ' + esc(what));
    keyLog = keyLog.slice(0, 6);
    kt.innerHTML = '<div class="kt-h">KEY TESTER · D to close</div>' + keyLog.map(function (l) { return '<div>' + l + '</div>'; }).join('');
  }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function toggle(sel) { var el = $(sel); var on = el.style.display !== 'block'; el.style.display = on ? 'block' : 'none'; return on; }

  /* ---------- overlays: help and overview ---------- */
  var helpOpen = false, overviewOpen = false, ovSel = 0, ovCards = [];
  function openHelp(on) { helpOpen = on; $('#help').classList.toggle('open', on); }
  function buildOverview() {
    var box = $('#ov-grid'), T = window.DECK_THUMBS || { beats: {} }, html = '';
    ovCards = [];
    scenes.forEach(function (s, si) {
      var n = si === 0 ? 1 : s.beats;
      html += '<section class="ov-group"><h3><span>' + (si ? pad(si) : '00') + '</span> ' + esc(s.title) + ' <em>' + n + (n === 1 ? ' click' : ' clicks') + '</em></h3><div class="ov-row">';
      for (var b = (si === 0 ? 0 : s.firstBeat); b < (si === 0 ? 1 : s.firstBeat + s.beats); b++) {
        var file = T.beats && T.beats[beats[b].name];
        html += '<button class="ov-card" data-b="' + b + '">' +
          (file ? '<img src="assets/thumbs/' + file + '" alt="">' : '<span class="ov-missing">' + esc(beats[b].name) + '<small>No snapshot yet. Run tools/make-thumbnails to refresh.</small></span>') +
          '<span class="ov-name">' + (b) + ' · ' + esc(beats[b].name) + '</span></button>';
        ovCards.push(b);
      }
      html += '</div></section>';
    });
    box.innerHTML = html;
    $$('.ov-card', box).forEach(function (c) {
      c.addEventListener('click', function (e) { e.stopPropagation(); closeOverview(); Deck.go(+c.getAttribute('data-b'), false); });
    });
  }
  function openOverview() { buildOverview(); overviewOpen = true; ovSel = cur; $('#overview').classList.add('open'); markOverview(); }
  function closeOverview() { overviewOpen = false; $('#overview').classList.remove('open'); }
  function markOverview() {
    $$('.ov-card').forEach(function (c) {
      var b = +c.getAttribute('data-b');
      c.classList.toggle('cur', b === cur); c.classList.toggle('sel', b === ovSel);
      if (b === ovSel) c.scrollIntoView({ block: 'nearest' });
    });
  }
  function ovMove(d, vertical) {
    if (vertical) {
      // move to the card above/below by screen position
      var cards = $$('.ov-card'), me = cards[ovSel], r = me.getBoundingClientRect(), best = null, bd = 1e9;
      cards.forEach(function (c, i) {
        var q = c.getBoundingClientRect();
        if (d > 0 ? q.top > r.top + 5 : q.top < r.top - 5) {
          var dd = Math.abs(q.top - r.top) * 4 + Math.abs(q.left - r.left);
          if (dd < bd) { bd = dd; best = i; }
        }
      });
      if (best !== null) ovSel = best;
    } else ovSel = Math.max(0, Math.min(ovCards.length - 1, ovSel + d));
    markOverview();
  }

  /* ---------- keyboard ---------- */
  var NEXT = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'n', 'N', 'Enter'];
  var BACK = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'];
  function onKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) { logKey(e, 'ignored (Ctrl/Alt/Cmd held)'); return; }
    var k = e.key, what = null;
    if (k === 'F5' || k === ' ' || k === 'Backspace' || k.indexOf('Arrow') === 0 || k === 'PageUp' || k === 'PageDown' || k === 'Home' || k === 'End' || k === 'F11') e.preventDefault();

    if (overviewOpen) {
      if (k === 'Escape' || k === 'g' || k === 'G' || k === 'o' || k === 'O') { closeOverview(); what = 'close overview'; }
      else if (k === 'ArrowRight' || k === 'PageDown' || k === 'n') { ovMove(1); what = 'overview: select next'; }
      else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { ovMove(-1); what = 'overview: select previous'; }
      else if (k === 'ArrowDown') { ovMove(1, true); what = 'overview: row below'; }
      else if (k === 'ArrowUp') { ovMove(-1, true); what = 'overview: row above'; }
      else if (k === 'Enter' || k === ' ') { closeOverview(); Deck.go(ovCards[ovSel], false); what = 'jump to selected click'; }
      logKey(e, what || 'not mapped'); return;
    }
    if (helpOpen && (k === 'Escape' || k === 'h' || k === 'H' || k === '?')) { openHelp(false); logKey(e, 'close help'); return; }

    if (/^[0-9]$/.test(k)) {
      jumpBuf = (jumpBuf + k).slice(-3); updateUI();
      clearTimeout(jumpTimer); jumpTimer = setTimeout(function () { jumpBuf = ''; updateUI(); }, 4000);
      logKey(e, 'page number ' + jumpBuf + ' (press Enter)'); return;
    }
    if (k === 'Enter' && jumpBuf) {
      var p = parseInt(jumpBuf, 10); jumpBuf = ''; clearTimeout(jumpTimer);
      what = Deck.goPage(p) ? 'jump to page ' + p : 'no page ' + p;
      updateUI(); logKey(e, what); return;
    }
    if (k === 'Escape') {
      if (jumpBuf) { jumpBuf = ''; updateUI(); what = 'cancel page number'; }
      else if (helpOpen) { openHelp(false); what = 'close help'; }
      else if (blank) { setBlank(null); what = 'picture back'; }
      else what = 'nothing to close';
    }
    else if (NEXT.indexOf(k) >= 0) what = Deck.next();
    else if (BACK.indexOf(k) >= 0) what = Deck.back();
    else if (k === 'f' || k === 'F' || k === 'F5') { toggleFull(); what = 'full screen on/off'; }
    else if (k === 'b' || k === 'B' || k === '.') { Deck.blank('black'); what = 'black screen'; }
    else if (k === 'w' || k === 'W' || k === ',') { Deck.blank('white'); what = 'white screen'; }
    else if (k === 'p' || k === 'P') { openPresenter(); what = 'open presenter view'; }
    else if (k === 'g' || k === 'G' || k === 'o' || k === 'O') { openOverview(); what = 'overview'; }
    else if (k === 'Home') { Deck.go(0, false); what = 'first click'; }
    else if (k === 'End') { Deck.go(beats.length - 1, false); what = 'last click'; }
    else if (k === 'h' || k === 'H' || k === '?') { openHelp(!helpOpen); what = 'help'; }
    else if (k === 'd' || k === 'D') { var on = toggle('#keytest'); keyLog = []; if (on) logKey(e, 'key tester on'); return; }
    else if (k === 'l' || k === 'L') { toggle('#progress'); what = 'progress line on/off'; }
    logKey(e, what || 'not mapped');
  }
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen().catch(function () { });
    else document.documentElement.requestFullscreen().catch(function () { });
  }

  /* ---------- presenter link (works on file:// via postMessage) ---------- */
  function openPresenter() {
    var w = window.open('presenter.html', 'deck-presenter', 'width=1400,height=860');
    if (w) presenterWin = w;
  }
  function post(w, msg) { if (!w) return; msg.deck = 1; try { w.postMessage(msg, '*'); } catch (e) { } }
  function meta() {
    return {
      type: 'meta',
      beats: beats.map(function (b) { return { name: b.name, notes: b.notes, scene: b.scene }; }),
      scenes: scenes.map(function (s) { return { title: s.title, firstBeat: s.firstBeat, beats: s.beats }; })
    };
  }
  function broadcast(how) {
    if (EMBED || THUMB || !presenterWin) return;
    if (presenterWin.closed) { presenterWin = null; return; }
    post(presenterWin, { type: 'state', cur: cur, how: how, blank: blank });
  }
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || typeof d !== 'object' || !d.deck || !ready) return;
    if (!EMBED) {
      if (d.type === 'hello') { presenterWin = e.source; post(presenterWin, meta()); broadcast('sync'); }
      else if (d.type === 'cmd') {
        presenterWin = e.source;
        if (d.cmd === 'next') Deck.next();
        else if (d.cmd === 'back') Deck.back();
        else if (d.cmd === 'black') Deck.blank('black');
        else if (d.cmd === 'white') Deck.blank('white');
        else if (d.cmd === 'goto') Deck.go(d.i, false);
      }
    } else if (d.type === 'goto') {
      Deck.go(d.i, !!d.animate);
    }
  });

  /* ---------- mouse ---------- */
  function inUI(t) { return t && t.closest && t.closest('#help, #overview, .ui-allow'); }
  function bindMouse() {
    // touch screens (phones, tablets): tap right/middle = next, tap the left third = back,
    // swipe left = next, swipe right = back. iPhones do not send ordinary clicks on empty
    // parts of a page, so touches are handled here and the copy-click that follows is ignored.
    var lastTouch = 0, tx = 0, ty = 0, mx = 0, my = 0;
    window.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; tx = mx = t.clientX; ty = my = t.clientY; }, { passive: true });
    window.addEventListener('touchmove', function (e) { var t = e.changedTouches[0]; mx = t.clientX; my = t.clientY; if (e.cancelable) e.preventDefault(); }, { passive: false });
    window.addEventListener('touchend', function (e) {
      if (inUI(e.target)) return;
      var t = e.changedTouches[0], ex = Math.abs(t.clientX - tx) > Math.abs(mx - tx) ? t.clientX : mx, ey = Math.abs(t.clientY - ty) > Math.abs(my - ty) ? t.clientY : my;
      var dx = ex - tx, dy = ey - ty, what;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) what = dx < 0 ? Deck.next() : Deck.back();
      else if (Math.abs(dx) < 20 && Math.abs(dy) < 20) what = tx < innerWidth * 0.3 ? Deck.back() : Deck.next();
      else return;
      lastTouch = Date.now();
      if (e.cancelable) e.preventDefault();
      logKey({ key: 'Touch' }, what);
    }, { passive: false });
    window.addEventListener('click', function (e) {
      if (Date.now() - lastTouch < 800) return;
      if (e.button !== 0 || inUI(e.target)) return;
      logKey({ key: 'Left click' }, Deck.next());
    });
    window.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (inUI(e.target) || Date.now() - lastTouch < 800 || e.pointerType === 'touch') return;
      logKey({ key: 'Right click' }, Deck.back());
    });
    var hideT = null;
    function wake() {
      document.body.classList.remove('nocursor');
      clearTimeout(hideT); hideT = setTimeout(function () { document.body.classList.add('nocursor'); }, 2000);
    }
    window.addEventListener('mousemove', wake); wake();
  }

  /* ---------- start-up ---------- */
  function timeout(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function waitFonts() {
    if (!document.fonts) return Promise.resolve();
    var faces = ['800 40px "Inter Tight"', '600 40px "Inter Tight"', '500 40px "Inter Tight"', 'italic 400 40px "Instrument Serif"', '400 40px "JetBrains Mono"', '700 40px "JetBrains Mono"'];
    var loads = faces.map(function (f) { return document.fonts.load(f).catch(function () { }); });
    loads.push(document.fonts.load('700 40px "Plex Arabic"', 'رحلة الأم').catch(function () { }), document.fonts.load('500 40px "Plex Arabic"', 'امسح').catch(function () { }));
    var all = Promise.all(loads).then(function () { return document.fonts.ready; });
    return Promise.race([all, timeout(5000)]);
  }
  function waitImages() {
    var imgs = $$('img').filter(function (i) { return !i.complete; });
    var all = Promise.all(imgs.map(function (i) { return new Promise(function (r) { i.addEventListener('load', r); i.addEventListener('error', r); }); }));
    return Promise.race([all, timeout(8000)]);
  }

  Deck.start = function (fn) {
    document.addEventListener('DOMContentLoaded', function () { boot(fn); });
    if (document.readyState !== 'loading') boot(fn);
  };
  var booted = false;
  function boot(fn) {
    if (booted) return; booted = true;
    stage = $('#stage');
    document.body.classList.add('mode-' + MODE);
    if (LITE) document.body.classList.add('lite');
    fit(); window.addEventListener('resize', fit);
    var P = Deck.particles;
    if (P) P.init($('#cloud'), THUMB ? 30000 : EMBED ? 6000 : LITE ? 8000 : 30000);
    Promise.all([waitFonts(), waitImages()]).then(function () {
      try { build(fn); } catch (e) { console.error('Build failed:', e); }
      return P ? P.prepare() : null;
    }).then(function () {
      ready = true;
      gsap.ticker.add(frame);
      // reopen on the beat in the URL
      var h = decodeURIComponent(location.hash.replace(/^#/, '')), i = 0;
      if (h && !EMBED && !THUMB) {
        beats.forEach(function (b, k) { if (b.name === h) i = k; });
        if (/^\d+$/.test(h) && !beats.some(function (b) { return b.name === h; })) i = Math.min(beats.length - 1, +h);
      }
      tl.time(beats[i].time); cur = i; runWatchers(true); updateUI();
      gsap.to('#loader', { autoAlpha: 0, duration: THUMB ? 0 : 0.6 });
      if (!EMBED && !THUMB) {
        window.addEventListener('keydown', onKey);
        bindMouse();
      }
      if (EMBED) post(window.parent, { type: 'ready', mode: MODE });
      Deck.ready = true;
    }).catch(function (e) { console.error(e); });
  }
  function frame() {
    var t = Deck.clock();
    runWatchers(false);
    for (var i = 0; i < loops.length; i++) { try { loops[i](t); } catch (e) { console.error(e); } }
    if (Deck.particles) Deck.particles.frame(t);
  }

  /* ---------- test hooks used by tools/ (thumb mode) ---------- */
  window.__deck = {
    ready: function () { return !!Deck.ready; },
    beats: function () { return beats.map(function (b) { return { name: b.name, scene: b.scene, title: scenes[b.scene].title, time: b.time, notes: b.notes }; }); },
    pages: function () { return scenes.map(function (s, i) { return { page: i, title: s.title, firstBeat: s.firstBeat, beats: i === 0 ? 1 : s.beats }; }); },
    goto: function (i) { finish(); tl.time(beats[i].time); cur = i; runWatchers(true); updateUI(); if (Deck.particles) Deck.particles.frame(Deck.clock()); return true; },
    // move the timeline in small steps, like real playback
    step: function (i) {
      finish(); var a = tl.time(), b = beats[i].time, n = Math.max(1, Math.ceil(Math.abs(b - a) * 60));
      for (var k = 1; k <= n; k++) { tl.time(a + (b - a) * k / n); runWatchers(false); }
      cur = i; updateUI(); return true;
    },
    seek: function (t) { finish(); tl.time(t); runWatchers(true); if (Deck.particles) Deck.particles.frame(Deck.clock()); return true; },
    time: function () { return tl.time(); },
    // a fingerprint of everything the timeline controls (for Back/jump checks)
    signature: function () {
      var out = [];
      $$('#stage *').forEach(function (el, i) {
        if (!el._gsap) return;
        var cs = getComputedStyle(el);
        out.push((el.id || el.className && el.className.baseVal === undefined && el.className || el.tagName) + '#' + i + ':' + cs.opacity + '|' + cs.visibility + '|' + (cs.transform === 'matrix(1, 0, 0, 1, 0, 0)' ? 'none' : cs.transform) + '|' + (el.style.strokeDashoffset || ''));
      });
      watchers.forEach(function (w, i) { out.push('w' + i + ':' + snap(w.obj)); });
      if (Deck.particles) { var ps = Object.assign({}, Deck.particles.state); out.push('cloud:' + snap(ps)); }
      out.push('bg:' + getComputedStyle($('#bggrad')).getPropertyValue('--ga') + getComputedStyle($('#bggrad')).getPropertyValue('--gb'));
      return out.join('\n');
    }
  };
})();
