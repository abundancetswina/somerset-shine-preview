/* Somerset Shine — interactions. Kiln Digital, Dec 2026.
   Progressive enhancement: the page works fully without this file. No external dependencies. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  root.classList.add('js');
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, v)); };
  var store = {
    get: function (k, s) { try { return (s ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } },
    set: function (k, v, s) { try { (s ? sessionStorage : localStorage).setItem(k, v); } catch (e) { /* storage unavailable */ } }
  };

  /* ---------- Motion budget: reduced motion, weak devices, user switch ---------- */
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var nav = navigator || {};
  var weak = !!(nav.connection && nav.connection.saveData) ||
    (nav.deviceMemory && nav.deviceMemory <= 2) ||
    (nav.hardwareConcurrency && nav.hardwareConcurrency <= 2);
  var userOff = store.get('ss-fx') === 'off';
  var fxOn = !(mqReduce.matches || weak || userOff);
  if (!fxOn) root.classList.add('fx-off');

  var fxBtn = $('#fx-toggle');
  function syncFxBtn() {
    if (!fxBtn) return;
    fxBtn.textContent = fxOn ? 'Turn off motion effects' : 'Turn on motion effects';
    fxBtn.setAttribute('aria-pressed', String(!fxOn));
  }
  syncFxBtn();
  if (fxBtn) fxBtn.addEventListener('click', function () {
    fxOn = !fxOn;
    store.set('ss-fx', fxOn ? 'on' : 'off');
    root.classList.toggle('fx-off', !fxOn);
    syncFxBtn();
    clips.sync();
  });

  /* ---------- Navigation ---------- */
  var navEl = $('.nav'), toggle = $('.nav-toggle');
  function closeNav() { if (!navEl) return; navEl.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
  if (toggle) {
    toggle.addEventListener('click', function () {
      var open = !navEl.classList.contains('is-open');
      navEl.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
    $$('.nav-list a').forEach(function (a) { a.addEventListener('click', closeNav); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && navEl.classList.contains('is-open')) { closeNav(); toggle.focus(); } });
  }
  if ('IntersectionObserver' in window) {
    var links = {};
    $$('.nav-list a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = links[en.target.id]; if (!a) return;
        if (en.isIntersecting) { $$('.nav-list a').forEach(function (x) { x.removeAttribute('aria-current'); }); a.setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(links).forEach(function (id) { var s = doc.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- Keep keyboard focus clear of the fixed Call/Directions bar on phones ---------- */
  var quickBar = $('.mobile-bar');
  if (quickBar) doc.addEventListener('focusin', function (e) {
    var t = e.target; if (!t || !t.getBoundingClientRect || quickBar.contains(t) || (t.closest && t.closest('dialog, #intro'))) return;
    var barTop = quickBar.getBoundingClientRect(); if (!barTop.height) return;            // bar not shown at this width
    requestAnimationFrame(function () {
      var over = t.getBoundingClientRect().bottom - (barTop.top - 12);
      if (over > 0) window.scrollBy({ top: over, behavior: 'auto' });
    });
  });

  /* ---------- Video clips: load only when needed, never for lite mode ---------- */
  var washPaused=false; var clips = (function () {
    var all = $$('video.clip'), near = [];
    function poster(v) { var p = v.getAttribute('data-poster'); if (p) { v.setAttribute('poster', p); v.removeAttribute('data-poster'); } }
    function load(v) { poster(v); if (!v.getAttribute('src') && v.getAttribute('data-src')) { v.muted = true; v.setAttribute('src', v.getAttribute('data-src')); } }
    function wants(v) { return !document.hidden && !washPaused && fxOn && near.indexOf(v) > -1 && (!v.classList.contains('stage-clip') || v.classList.contains('is-on')); }
    function sync() {
      all.forEach(function (v) {
        if (wants(v)) { load(v); var p = v.play(); if (p && p.catch) p.catch(function () { /* autoplay refused: poster stays */ }); }
        else if (!v.paused) v.pause();
      });
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) all.forEach(poster); var i = near.indexOf(en.target); if (en.isIntersecting && i < 0) near.push(en.target); if (!en.isIntersecting && i > -1) near.splice(i, 1); });
        sync();
      }, { rootMargin: '0px' });
      all.forEach(function (v) { io.observe(v); });
    }
    return { sync: sync };
  })();

  /* ---------- Scene 02: scroll-driven wash (real footage, one clip per stage) ---------- */
  var proc = $('#process');
  var steps = $$('.steps li'), bar = $('.process-bar'), stageClips = $$('.stage-clip'), lastStage = -1;

  var desc = $('#stage-desc'), pauseWash = $('#pauseWash'), current = 0, held = false;
  var stageData = steps.map(function (li) {
    return { title: $('strong', li).textContent, text: $('.step-text', li).textContent };
  });
  function selectStage(n, byUser) {
    current = n;
    if (byUser) held = true;                       // a chosen stage stays put and loops
    steps.forEach(function (li, i) {
      li.classList.toggle('is-active', i === n);
      li.querySelector('button').setAttribute('aria-pressed', String(i === n));
      if (i === n) { var dp = stageClips[i].getAttribute('data-poster'); if (dp) { stageClips[i].setAttribute('poster', dp); stageClips[i].removeAttribute('data-poster'); } }
      stageClips[i].classList.toggle('is-on', i === n);
      stageClips[i].loop = held;
    });
    desc.setAttribute('aria-live', byUser ? 'polite' : 'off');
    desc.innerHTML = '<strong>' + esc(stageData[n].title) + '</strong> ' + esc(stageData[n].text);
    bar.style.setProperty('--p', (n + 1) / steps.length);
    if (!byUser) { try { stageClips[n].currentTime = 0; } catch (e) { /* not loaded yet */ } }
    clips.sync();
  }
  steps.forEach(function (li, i) {
    var bt = doc.createElement('button'); bt.type = 'button';
    while (li.firstChild) bt.appendChild(li.firstChild);
    li.appendChild(bt);
    bt.addEventListener('click', function () { selectStage(i, true); });
  });
  // Until a stage is chosen, the five clips play through as one sequence.
  stageClips.forEach(function (v, i) {
    v.addEventListener('ended', function () { if (!held && !washPaused && i === current) selectStage((i + 1) % steps.length, false); });
  });
  desc.hidden = false; pauseWash.hidden = false;
  selectStage(0, false);
  pauseWash.addEventListener('click', function () {
    washPaused = !washPaused; clips.sync();
    pauseWash.textContent = washPaused ? 'Play footage' : 'Pause footage';
    pauseWash.setAttribute('aria-pressed', String(washPaused));
  });
  doc.addEventListener('visibilitychange', clips.sync);

  /* ---------- Scene 04: Find your shine ---------- */
  // Names and prices are Somerset Shine's own, from its published price list (November 2026). price: [sedan, SUV or bakkie, minibus].
  var VEHICLES = { sedan: ['Sedan', 0], suv: ['SUV or bakkie', 1], minibus: ['Minibus', 2], other: ['Other vehicle', -1] };
  var SERVICES = {
    washdry: { name: 'Wash and Dry', price: [120, 140, 180] },
    fullwash: { name: 'Full Wash', price: [160, 180, 220] },
    minivalet: { name: 'Mini Valet', price: [210, 250, 280] },
    valet: { name: 'Full valet', book: true },
    engine: { name: 'Engine cleaning', book: true },
    under: { name: 'Undercarriage clean' },
    polish: { name: 'Polish', book: true },
    headlights: { name: 'Headlight restoration', book: true }
  };
  var finder = $('#finder'), out = $('#finder-result');
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function renderFinder() {
    if (!finder) return;
    var vKey = (finder.querySelector('input[name="vehicle"]:checked') || {}).value || 'sedan', veh = VEHICLES[vKey] || VEHICLES.sedan;
    var picks = $$('input[name="need"]:checked', finder).map(function (i) { return i.value; });
    var reset = $('#finder-reset');
    if (reset) reset.hidden = !picks.length && vKey === 'sedan';
    if (!picks.length) { out.innerHTML = '<p class="result-empty">Choose a service above and its listed price will appear here.</p>'; return; }
    var html = '<p class="result-title">' + esc(veh[0]) + '</p><ul class="result-list">', anyPrice = false;
    picks.forEach(function (k) {
      var s = SERVICES[k], p = s.price && veh[1] > -1 ? s.price[veh[1]] : null;
      if (p) anyPrice = true;
      html += '<li><strong>' + esc(s.name) + '</strong><span class="result-price">' + (p ? 'R' + p : 'Ask for a price') + '</span>' + (s.book ? '<span class="book">Booking essential</span>' : '') + '</li>';
    });
    html += '</ul>';
    var names = picks.map(function (k) { return SERVICES[k].name; });
    var list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    html += '<p class="result-say">When you call, say: <q>' + esc(veh[0]) + ', ' + esc(list) + '.</q></p>';
    if (anyPrice) html += '<p class="result-src">Prices may change. Please confirm when you call.</p>';
    var msg = 'Hi Somerset Shine, I would like: ' + veh[0] + ', ' + list + '.';
    html += '<div class="cta-row"><a class="btn btn-wa" href="https://wa.me/27640339710?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener noreferrer">WhatsApp this request<span class="sr-only"> (opens WhatsApp in a new tab)</span></a>' +
      '<a class="btn btn-ghost" href="tel:+27640339710">Call 064 033 9710</a></div>';
    out.innerHTML = html;
  }
  if (finder) {
    finder.addEventListener('change', renderFinder);
    finder.addEventListener('submit', function (e) { e.preventDefault(); });
    finder.addEventListener('reset', function () {
      setTimeout(function () { renderFinder(); var first = finder.querySelector('input[name="vehicle"]'); if (first) first.focus(); }, 0);
    });
  }

  /* ---------- Scene 01: intro (brief, skippable, never blocks) ---------- */
  (function () {
    var intro = $('#intro'), v = $('#rinse'), replay = $('#replay'), timer = 0;
    var EVENTS = ['wheel', 'touchstart'], startY = 0;
    function onScroll() { if (Math.abs(window.scrollY - startY) > 24) end(); }   // real scrolling closes it; a few pixels of focus-scroll does not
    function onKey(e) {
      if (e.key === 'Tab' || e.key === 'Shift') return;                         // Tab still reaches Skip
      var onControl = e.target && e.target.closest && e.target.closest('button, a');
      if ((e.key === 'Enter' || e.key === ' ') && onControl) return;            // let the focused control handle its own press
      end();
    }
    function end() {
      if (intro.hidden) return;
      clearTimeout(timer);
      var hadFocus = intro.contains(doc.activeElement);
      intro.hidden = true; intro.classList.remove('is-static');
      v.pause(); v.removeAttribute('src'); try { v.load(); } catch (e) { /* nothing to unload */ }
      EVENTS.forEach(function (t) { window.removeEventListener(t, end); });
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
      if (hadFocus) { var back = (!replay.hidden && replay.offsetParent) ? replay : $('.brand'); if (back) back.focus({ preventScroll: true }); }
    }
    function start() {
      if (!fxOn || mqReduce.matches || !intro.hidden) return;
      intro.hidden = false;
      void intro.offsetWidth;                                   // restart the CSS timeline on replay
      var src = v.getAttribute('data-src');
      if (src) {
        v.muted = true; v.setAttribute('src', src);
        var p; try { p = v.play(); } catch (e) { intro.classList.add('is-static'); }
        if (p && p.catch) p.catch(function () { intro.classList.add('is-static'); });   // blocked: the poster frame stays
      } else intro.classList.add('is-static');
      timer = setTimeout(end, 1850);
      // Attach after the current event has finished, so the key press or click that started a replay cannot also close it.
      setTimeout(function () {
        if (intro.hidden) return;
        EVENTS.forEach(function (t) { window.addEventListener(t, end, { passive: true }); });
        startY = window.scrollY;
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('keydown', onKey);
      }, 0);
    }
    $('.intro-skip', intro).addEventListener('click', end);
    replay.hidden = false;
    replay.addEventListener('click', start);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) end(); });
    // Plays on every load of the page, and again when the page is restored with Back or Forward.
    if (!location.hash && window.scrollY < 10) start();
    window.addEventListener('pageshow', function (e) { if (e.persisted && window.scrollY < 10) start(); });
  })();


})();

