/* =====================================================================
   scenes-part3.js — Part 3 (Meshari): four nursing plans + cultural care
   Inserted into the show by B.slot('part3') in deck.js.
   ===================================================================== */
(function () {
  'use strict';

  Deck.slot('part3', function (B) {
    var H = Deck.h, $ = H.$, $$ = H.$$;
    var ROSE = ['#f7b2ad', '#ff5468'], BG = ['#3c0f1b', '#1c0a1c'];

    // A nursing plan page: diagnosis -> interventions -> evaluation, drawn as a closed loop
    function plan(o) {
      var s = B.scene(o.title, o.root), root = $(o.root), svg = $('.loop', root);
      H.intro(B, s, { shape: o.shape, pose: o.pose, colors: o.colors || ROSE, bg: o.bg || BG });
      H.prepDraw($$('.draw', svg));
      gsap.set($$('.head-arrow', svg), { opacity: 0 });
      if (o.prep) o.prep(root);
      B.beat(o.name + '-intro', o.notes[0]);

      var at = B.t();
      H.toEmblem(B, at, o.emblem);
      H.col(B, root, 0, at + 0.1);
      B.beat(o.name + '-dx', o.notes[1]);

      at = B.t();
      H.draw(B, $('.a1', svg), at, 0.5);
      B.to($('.h1a', svg), { opacity: 1, duration: 0.3 }, at + 0.4);
      H.col(B, root, 1, at + 0.3);
      B.beat(o.name + '-act', o.notes[2]);

      at = B.t();
      H.draw(B, $('.a2', svg), at, 0.5);
      B.to($('.h2a', svg), { opacity: 1, duration: 0.3 }, at + 0.4);
      H.col(B, root, 2, at + 0.3, { countDur: 1.6 });
      if (o.evalExtra) o.evalExtra(at + 0.3, root);
      H.draw(B, $('.ret', svg), at + 1.4, 1.4);
      B.to($('.h3a', svg), { opacity: 1, duration: 0.3 }, at + 2.7);
      B.to($$('.cols .col', root).slice(0, 2), { opacity: 0.8, duration: 1 }, at + 2.4);
      B.beat(o.name + '-eval', o.notes[3]);
    }

    /* ---------------- 8 · maternal glucose ---------------- */
    plan({
      title: 'Nursing plan: maternal glucose', root: '#s-plan1', name: 'plan-glucose', shape: 'glucometer',
      pose: { x: 520, y: 30, scale: 300, tilt: 0.15, spin: 0, lock: 1, lockAt: 0.35, sway: 0.7 }, emblem: { lock: 1 },
      notes: [
        '[Meshari · Part 3] Four nursing plans. Use a nonjudgmental approach to fasting and insulin concerns. Priorities are dynamic: an actual hemorrhage supersedes earlier risk diagnoses and requires immediate protocol activation.',
        'Diagnosis: risk for unstable blood glucose related to insulin resistance, inconsistent insulin use and fasting. Goal: labor glucose within protocol range, and no value under 70 mg/dL in the 72 hours after birth.',
        'Each action has its rationale: hourly glucose catches rapid change; IV insulin and dextrose per orders control labor glucose; insulin stops after the placenta is delivered because resistance falls; keep fast glucose at hand and teach the symptoms.',
        'A closed nursing-process loop: diagnosis, measurable outcome, action, rationale, evaluation. Reported goals met: 84–108 in labor, 86–92 fasting postpartum off insulin. Postpartum insulin changes must follow orders and repeated glucose checks. ' + H.TN
      ]
    });

    /* ---------------- 9 · birth injury ---------------- */
    plan({
      title: 'Nursing plan: birth injury', root: '#s-plan2', name: 'plan-injury', shape: 'stopwatch',
      pose: { x: 520, y: 20, scale: 300, tilt: 0.12, spin: 0, lock: 1, lockAt: 0.35, sway: 0.8 }, emblem: { lock: 1 },
      notes: [
        'Second plan: preventing birth injury when a large baby meets the pelvis. The stopwatch is the point: call for help and time the event.',
        'Risk for injury related to macrosomia and polyhydramnios. Goal: shoulders delivered with first-line maneuvers, and no permanent injury.',
        'Emphasize rehearsed teamwork, a visible timer, closed-loop instructions, and NO fundal pressure. McRoberts and suprapubic pressure first. Document the head-to-body interval, maneuvers, sequence, personnel and neonatal findings.',
        'Delivered in 60 seconds, second-degree tear repaired, both arms move symmetrically. Keep examining for birth injury. ' + H.TN
      ]
    });

    /* ---------------- 10 · fluid volume deficit ---------------- */
    var gauge = { v: 1.16 };
    plan({
      title: 'Nursing plan: fluid volume deficit', root: '#s-plan3', name: 'plan-fluid', shape: 'drop',
      pose: { x: 520, y: 20, scale: 280, tilt: 0.15, spin: 0.2, lock: 0 }, colors: ['#ff5468', '#f7b2ad'], bg: ['#45101c', '#1c0a16'],
      prep: function (root) {
        var mk = $('.gauge .marker', root), txt = $('.gauge .mv', root);
        Deck.watch(gauge, function () {
          var x = 10 + (Math.min(1.4, Math.max(0.5, gauge.v)) - 0.5) / 0.9 * 500;
          mk.setAttribute('transform', 'translate(' + x.toFixed(1) + ',0)');
          txt.textContent = gauge.v.toFixed(2);
          var ok = gauge.v <= 0.9;
          mk.querySelector('circle').style.fill = ok ? 'var(--teal)' : 'var(--red)';
          txt.style.fill = ok ? 'var(--teal)' : 'var(--red)';
        });
      },
      evalExtra: function (at) {
        B.to(gauge, { v: 0.82, duration: 1.8, ease: 'power2.inOut' }, at + 0.8);
        B.cloud({ opacity: 0.35 }, at + 0.8, 1.2);
      },
      notes: [
        'Third plan, and now an ACTUAL diagnosis. The hemorrhage supersedes the earlier risk diagnoses.',
        'Deficient fluid volume from uterine atony: QBL 1050 mL, HR 114, BP 98/60, shock index 1.16. Goals within one hour: firm fundus, HR under 100, systolic 100 or more, shock index 0.9 or less, urine at least 30 mL/h.',
        'Treat uterine atony and circulatory loss at the same time. Reassess the response after each intervention. Escalate promptly if bleeding persists, the shock index worsens, or targets are not met.',
        'Watch the shock index fall from 1.16 to 0.82, inside the goal. Fundus firm, HR 92, BP 112/70, urine 80 mL/h: goals met. ' + H.TN
      ]
    });

    /* ---------------- 11 · newborn glucose ---------------- */
    plan({
      title: 'Nursing plan: newborn glucose', root: '#s-plan4', name: 'plan-newborn', shape: 'newborn',
      pose: { x: 520, y: 30, scale: 310, tilt: 0.1, spin: 0.15, lock: 0 }, colors: ['#f7b2ad', '#ffc9b0'],
      notes: [
        'Fourth plan: the newborn\'s glucose.',
        'Risk for unstable glucose plus actual symptomatic hypoglycemia. Goals: prefeed glucose 45 mg/dL or more, no jitteriness, IV off within 24 hours.',
        'Symptomatic hypoglycemia needs immediate therapy while we keep supporting breastfeeding and warmth. Recheck after treatment, watch the IV site closely, and wean gradually to prevent rebound hypoglycemia.',
        '52 mg/dL after the bolus, 48–60 before feeds, IV stopped at 24 hours, jitteriness resolved, Moro symmetric. ' + H.TN
      ]
    });

    /* ---------------- 12 · cultural care ---------------- */
    var s = B.scene('Culturally sensitive care', '#s-culture'), r = '#s-culture', root = $(r);
    H.intro(B, s, { shape: 'family', pose: { x: 520, y: 30, scale: 300, tilt: 0.45, spin: 0.12, lock: 0 }, colors: ['#ecc56f', '#ff9f7a'], bg: ['#33240d', '#1a0d16'] });
    B.beat('culture-intro', 'Saudi family context. For male nursing students, respectful presence begins with role clarity, permission, privacy and options.');
    var at = B.t();
    H.toEmblem(B, at);
    H.col(B, root, 0, at + 0.1);
    B.beat('culture-consent', 'Introduce ourselves and ask permission, use draping and private spaces, offer a female colleague for intimate care, and respect her informed choices.');
    at = B.t();
    H.col(B, root, 1, at);
    B.beat('culture-family', 'Cultural humility means asking rather than assuming. Clear Arabic with teach-back; include the husband and the family cook only with her consent; address guilt and insulin fears without blame; adapt meals to the household.');
    at = B.t();
    H.col(B, root, 2, at);
    H.showFoot(B, r, at + 0.8);
    B.beat('culture-faith', 'Balance religious accommodation with urgent clinical safety: discuss fasting risk, offer a religious counselor if she asks, accommodate adhan and safe rituals, but never delay feeding or glucose treatment. ' + H.TN);
  });
})();
