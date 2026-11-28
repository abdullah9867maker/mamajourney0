/* tools/make-thumbnails.js — makes the pictures for the Overview (G).
   Opens index.html?mode=thumb in a hidden Edge/Chrome window at 1920×1080,
   jumps to every click, lets it settle, and saves a small JPEG of each one
   into assets/thumbs/. Also writes assets/thumbs/thumbs.js, which lists which
   click each picture shows (by click name, so pictures survive pages being added).
   Run it by double-clicking make-thumbnails.bat (Windows) or
   make-thumbnails.command (Mac), or:  node tools/make-thumbnails.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp');

(async () => {
  const root = path.resolve(__dirname, '..');
  const out = path.join(root, 'assets', 'thumbs');
  fs.mkdirSync(out, { recursive: true });
  console.log('Starting a hidden browser...');
  const page = await launch();
  try {
    await page.open(path.join(root, 'index.html'), '?mode=thumb');
    await page.waitReady();
    const beats = await page.eval('__deck.beats()');
    console.log('Found ' + beats.length + ' clicks. Making pictures...');
    fs.readdirSync(out).filter(f => f.endsWith('.jpg')).forEach(f => fs.unlinkSync(path.join(out, f)));
    const map = {};
    for (let i = 0; i < beats.length; i++) {
      await page.eval('__deck.goto(' + i + ')');
      await page.frames(3);
      const file = String(i).padStart(3, '0') + '-' + beats[i].name.replace(/[^a-z0-9-]+/gi, '_') + '.jpg';
      await page.shot(path.join(out, file), { format: 'jpeg', quality: 70, scale: 0.2 });
      map[beats[i].name] = file;
      process.stdout.write('\r  ' + (i + 1) + ' / ' + beats.length);
    }
    const js = '/* Made by tools/make-thumbnails.js — do not edit by hand. */\n' +
      'window.DECK_THUMBS = ' + JSON.stringify({ made: new Date().toISOString(), size: [384, 216], beats: map }, null, 1) + ';\n';
    fs.writeFileSync(path.join(out, 'thumbs.js'), js);
    console.log('\nDone. Saved ' + beats.length + ' pictures in assets/thumbs/.');
    if (page.errors.length) console.log('Warnings from the page:\n  ' + page.errors.join('\n  '));
  } catch (e) {
    console.error('\nSomething went wrong: ' + e.message);
    process.exitCode = 1;
  } finally {
    await page.close();
  }
})();
