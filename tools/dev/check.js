/* tools/dev/check.js — for development checks.
   1. Loads the show (normal mode, then thumb mode) and prints any console errors.
   2. Lists every page and beat.
   3. Back/jump check: plays the whole timeline forward in 1/60 s steps, then
      backward, then jumps straight to each beat in a shuffled order, and
      compares a fingerprint of everything the timeline controls.
   Usage: node tools/dev/check.js [--list] [--no-consistency] */
'use strict';
const path = require('path');
const { launch } = require('../cdp');
const root = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);

(async () => {
  let fail = 0;
  // --- normal mode: just load and wait, catching errors
  let page = await launch();
  await page.open(path.join(root, 'index.html'));
  await page.waitReady();
  await page.eval('new Promise(r=>setTimeout(r,1500))');
  console.log('Normal mode errors: ' + (page.errors.length ? '\n  ' + page.errors.join('\n  ') : 'none'));
  fail += page.errors.length;
  await page.close();

  // --- thumb mode
  page = await launch();
  await page.open(path.join(root, 'index.html'), '?mode=thumb');
  await page.waitReady();
  const pages = await page.eval('__deck.pages()');
  const beats = await page.eval('__deck.beats()');
  console.log('\n' + (pages.length - 1) + ' pages, ' + beats.length + ' beats (including Start).');
  if (args.includes('--list') || true) {
    pages.forEach(p => {
      const names = beats.map((b, i) => ({ b, i })).filter(x => x.b.scene === p.page).map(x => x.i + ':' + x.b.name);
      console.log('  ' + String(p.page).padStart(2, '0') + '  ' + p.title + '  [' + names.join(', ') + ']');
    });
  }
  if (!args.includes('--no-consistency')) {
    const F = [], Bk = [], J = [];
    await page.eval('__deck.goto(0)');
    for (let i = 0; i < beats.length; i++) { await page.eval('__deck.step(' + i + ')'); F[i] = await page.eval('__deck.signature()'); }
    for (let i = beats.length - 1; i >= 0; i--) { await page.eval('__deck.step(' + i + ')'); Bk[i] = await page.eval('__deck.signature()'); }
    // fresh load, then jump in a shuffled order
    await page.open(path.join(root, 'index.html'), '?mode=thumb');
    await page.waitReady();
    const order = beats.map((_, i) => i).sort((a, b) => ((a * 7919) % 97) - ((b * 7919) % 97));
    for (const i of order) { await page.eval('__deck.goto(' + i + ')'); J[i] = await page.eval('__deck.signature()'); }
    let bad = 0;
    const diff = (a, b) => { const x = a.split('\n'), y = b.split('\n'); for (let k = 0; k < Math.max(x.length, y.length); k++) if (x[k] !== y[k]) return (x[k] || '∅') + '  ≠  ' + (y[k] || '∅'); return ''; };
    for (let i = 0; i < beats.length; i++) {
      if (F[i] !== Bk[i]) { bad++; console.log('  BACK differs at ' + i + ' ' + beats[i].name + ': ' + diff(F[i], Bk[i])); }
      if (F[i] !== J[i]) { bad++; console.log('  JUMP differs at ' + i + ' ' + beats[i].name + ': ' + diff(F[i], J[i])); }
    }
    console.log('\nBack/jump check: ' + (bad ? bad + ' differences' : 'every beat matches (forward = back = jump)'));
    fail += bad;
  }
  console.log('Thumb mode errors: ' + (page.errors.length ? '\n  ' + page.errors.join('\n  ') : 'none'));
  fail += page.errors.length;
  await page.close();
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
