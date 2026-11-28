/* tools/dev/frames.js — look at an animation part-way through.
   Plays the click that arrives at <beat> and saves frames along the way.
   Usage: node tools/dev/frames.js <beat-name-or-number> [frames=5] [scale=0.5]
   Frames are saved to tools/dev/out/. */
'use strict';
const fs = require('fs');
const path = require('path');
const { launch } = require('../cdp');
const root = path.resolve(__dirname, '..', '..');

(async () => {
  const [target, nArg, scArg] = process.argv.slice(2);
  const n = +(nArg || 5), scale = +(scArg || 0.5);
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
  const page = await launch();
  await page.open(path.join(root, 'index.html'), '?mode=thumb');
  await page.waitReady();
  const beats = await page.eval('__deck.beats()');
  let i = /^\d+$/.test(target) ? +target : beats.findIndex(b => b.name === target);
  if (i < 1) throw new Error('Unknown beat ' + target);
  const t0 = beats[i - 1].time, t1 = beats[i].time;
  await page.eval('__deck.goto(' + (i - 1) + ')');
  for (let k = 1; k <= n; k++) {
    const t = t0 + (t1 - t0) * k / n;
    // walk there in small steps so code-drawn things see every state
    await page.eval('(function(){var a=__deck.time(),b=' + t + ',m=Math.max(1,Math.ceil((b-a)*60));for(var j=1;j<=m;j++)__deck.seek(a+(b-a)*j/m);return 1})()');
    await page.frames(2);
    const f = path.join(out, beats[i].name + '-' + k + 'of' + n + '.jpg');
    await page.shot(f, { format: 'jpeg', quality: 80, scale });
    console.log(f);
  }
  if (page.errors.length) console.log('Errors:\n  ' + page.errors.join('\n  '));
  await page.close();
})().catch(e => { console.error(e.message); process.exit(1); });
