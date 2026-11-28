/* =====================================================================
   scenes-part45.js — Part 4 and Part 5 (Abdullah), Mama Journey,
   references and thank you. Inserted by B.slot('part45') in deck.js.
   ===================================================================== */
(function () {
  'use strict';

  Deck.slot('part45', function (B) {
    var H = Deck.h, $ = H.$, $$ = H.$$;

    function threeCols(o) {
      var s = B.scene(o.title, o.root), root = $(o.root);
      H.intro(B, s, { shape: o.shape, pose: o.pose, colors: o.colors, bg: o.bg });
      B.beat(o.name + '-intro', o.notes[0]);
      var at = B.t();
      H.toEmblem(B, at, o.emblem);
      H.col(B, root, 0, at + 0.1);
      B.beat(o.beats[0], o.notes[1]);
      at = B.t();
      H.col(B, root, 1, at);
      B.beat(o.beats[1], o.notes[2]);
      at = B.t();
      H.col(B, root, 2, at);
      H.showFoot(B, o.root, at + 0.8);
      B.beat(o.beats[2], o.notes[3]);
    }

    /* ---------------- 13 · pharmacology ---------------- */
    threeCols({
      title: 'Key medicines and nursing safety', root: '#s-pharm', name: 'pharm', shape: 'pen',
      pose: { x: 470, y: 30, scale: 330, tilt: 0.3, spin: 0.15, lock: 0 }, colors: ['#62d9c8', '#ffb65e'], bg: ['#0b2a26', '#1a120a'],
      beats: ['pharm-insulin', 'pharm-oxytocin', 'pharm-d10w'],
      notes: [
        '[Abdullah · Part 4] Three medicines from this case, each with its nursing safety points.',
        'Insulin: compare SC maintenance with tightly monitored IV use in labor. Demonstrate the mixing sequence (clear before cloudy) and injection-site rotation. Preventing and quickly recognizing hypoglycemia is the central medication-safety responsibility.',
        'Oxytocin: the dosing purpose and monitoring intensity differ for induction versus hemorrhage. If tachysystole or fetal compromise occurs, stop the infusion and follow the emergency protocol.',
        'Neonatal D10W: confirm concentration, weight, line patency and pump settings. Monitor clinical symptoms as well as glucose values. Escalate if the target is not reached despite an appropriate GIR. ' + H.TN
      ]
    });

    /* ---------------- 14 · nutrition and family teaching ---------------- */
    threeCols({
      title: 'Nutrition and family teaching', root: '#s-teach', name: 'teach', shape: 'plate',
      pose: { x: 360, y: 40, scale: 320, tilt: 0.85, spin: 0.12, lock: 0 }, colors: ['#62d9c8', '#ecc56f'], bg: ['#0e2a22', '#1a140a'],
      beats: ['teach-food', 'teach-skills', 'teach-followup'],
      notes: [
        'Teaching: what we teach, how, and how we check that it worked.',
        'Avoid a one-size-fits-all diet. Spread the carbohydrate, pair it with protein or healthy fat, and use familiar foods. Match the plan to glucose patterns, resources, preferences and postpartum goals.',
        'Teaching is judged by what the patient and her chosen family member can explain and demonstrate. Use plain Arabic materials and repeat the key actions.',
        'Remove practical barriers: book the postpartum OGTT (4–12 weeks) before discharge; screening continues every 1–3 years. Include the family only with the patient\'s consent. ' + H.TN
      ]
    });

    /* ---------------- 15 · professional values ---------------- */
    threeCols({
      title: 'Reflection, outcomes and learning', root: '#s-values', name: 'values', shape: 'team',
      pose: { x: 500, y: 30, scale: 290, tilt: 0.25, spin: 0.1, lock: 0 }, colors: ['#ecc56f', '#f7b2ad'], bg: ['#2e220e', '#1d0c18'],
      beats: ['values-accountability', 'values-teamwork', 'values-outcomes'],
      notes: [
        '[Abdullah · Part 5] Professional values: what this case asks of us as nurses.',
        'Accountability is visible in preparation, safe administration, timely escalation and precise records. Evidence-based practice combines current guidance, local data, clinical expertise and patient preferences.',
        'Each discipline contributes at a different phase. In emergencies, concise SBAR and closed-loop communication reduce omissions. Simulation builds role clarity, technical skill and confidence.',
        'Close by connecting clinical reasoning, emergency readiness, cultural humility and long-term prevention. Invite the audience to name the point at which their nursing priority changed most dramatically.'
      ]
    });

    /* ---------------- 16 · Mama Journey: the dots become the QR code, then the real code lands on them ---------------- */
    var s = B.scene('Mama Journey', '#s-mama'), mr = '#s-mama';
    B.colors('#ffc4bd', '#ffffff', s.at, 2.4);
    B.bg('#3a1520', '#200b16', s.at, 2.6);
    B.morph('qr', s.at, 2.6, { swirl: 1.3 });
    // face the camera exactly (no spin, tilt, sway or noise) so the dots line up with the card
    B.cloud({ x: 420, y: 10, scale: 280, opacity: 1, tilt: 0, roll: 0, spin: 0, lock: 1, lockAt: 0, sway: 0, noise: 0, size: 3.1 }, s.at, 2.4, 'power3.inOut');
    var mk = Deck.decode(mr + ' .kicker'), mh = Deck.split(mr + ' .h1'), url = Deck.typer(mr + ' .url');
    gsap.set(mh.chars, { opacity: 0, y: 70 });
    gsap.set([mr + ' .ar', mr + ' .scan'], { opacity: 0, y: 24 });
    gsap.set(mr + ' .qrcard', { opacity: 0, scale: 0.94 });
    gsap.set(mr + ' .qrcard img', { opacity: 0 });
    B.to(mk, { p: 1, duration: 1, ease: 'none' }, s.at + 0.3);
    B.to(mh.chars, { opacity: 1, y: 0, duration: 1, stagger: 0.035, ease: 'power3.out' }, s.at + 0.5);
    B.to(mr + ' .ar', { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, s.at + 1.1);
    B.to(mr + ' .qrcard', { opacity: 1, scale: 1, duration: 0.9, ease: 'power2.out' }, s.at + 2.7);
    B.to(mr + ' .qrcard img', { opacity: 1, duration: 0.7, ease: 'power1.inOut' }, s.at + 3.1);
    B.cloud({ opacity: 0.25, burst: 0.12 }, s.at + 2.8, 1.4, 'power2.out');
    B.to(mr + ' .scan', { opacity: 1, y: 0, duration: 0.8, stagger: 0.18, ease: 'power3.out' }, s.at + 3.0);
    B.to(url, { p: 1, duration: 1.1, ease: 'none' }, s.at + 3.5);
    B.beat('mama', 'Mama Journey: our companion website. The dots build the QR code, then the real, scannable code lands on top. Invite the audience to scan it and try the site.');

    /* ---------------- 17 · references (three clicks) ---------------- */
    s = B.scene('References', '#s-refs');
    var root = $('#s-refs');
    H.intro(B, s, { shape: 'books', pose: { x: 620, y: 60, scale: 260, tilt: 0.35, spin: 0.1, lock: 0, opacity: 0.7, sway: 0.4, noise: 0.015, burst: 0, size: 2.6 }, colors: ['#cdbdd3', '#f7b2ad'], bg: ['#1e1522', '#0f0a14'] });
    var lists = $$('.refs', root), pg = $('.pg', root);
    lists.forEach(function (l) { gsap.set(l.children, { opacity: 0, y: 18 }); });
    gsap.set(lists.slice(1), { autoAlpha: 0 });
    var pgState = Deck.watch({ n: 1 }, function (o) { pg.textContent = '(' + Math.round(o.n) + '/3)'; });
    B.to(lists[0].children, { opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power2.out' }, s.at + 1.0);
    B.beat('refs-1', 'References from the report (APA 7). No need to read them aloud; leave each page up for a moment.');
    [1, 2].forEach(function (k) {
      var at = B.t();
      B.to(lists[k - 1], { autoAlpha: 0, y: -20, duration: 0.6, ease: 'power2.in' }, at);
      B.set(lists[k], { autoAlpha: 1 }, at + 0.5);
      B.set(pgState, { n: k + 1 }, at + 0.5);
      B.to(lists[k].children, { opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power2.out' }, at + 0.55);
      B.beat('refs-' + (k + 1), 'References, page ' + (k + 1) + ' of 3.');
    });

    /* ---------------- 18 · thank you ---------------- */
    s = B.scene('Thank you', '#s-thanks');
    var tr = '#s-thanks';
    B.colors('#ff7b6e', '#ffc9b0', s.at, 2.4);
    B.bg('#3c1119', '#1a0b22', s.at, 2.6);
    B.morph('glucose', s.at, 3);
    B.cloud({ x: 520, y: 0, scale: 340, opacity: 1, tilt: 0.45, spin: 0.14, lock: 0 }, s.at, 2.8);
    var th = Deck.split(tr + ' .h1');
    gsap.set(th.chars, { opacity: 0, y: 80 });
    gsap.set(tr + ' .q', { opacity: 0, y: 20 });
    var tk = Deck.decode(tr + ' .kicker');
    B.to(th.chars, { opacity: 1, y: 0, duration: 1.1, stagger: 0.04, ease: 'power3.out' }, s.at + 0.5);
    B.to(tr + ' .q', { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, s.at + 1.3);
    B.to(tk, { p: 1, duration: 0.9, ease: 'none' }, s.at + 1.7);
    B.beat('thanks', 'Thank you. Open the floor for questions and discussion. If the room is quiet, ask: at which point did your nursing priority change most dramatically?');
  });
})();
