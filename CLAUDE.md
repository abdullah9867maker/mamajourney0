# Briefing for a future AI session

A cinematic, clicker-driven web presentation (NURS 231, GDM with macrosomia; group of four students).
Owner: Abdullah Alsalamah. He writes in Arabic (address him with masculine forms); the show itself is in English.

## Hard rules (from the owner)

- Runs offline by double-clicking `index.html` (file://) in Chrome or Edge. No server, no build step, no frameworks, no CDN.
- Classic `<script>` tags only. No ES modules, no fetch/XHR, no WebGL textures from image files. Drawing images on a 2D canvas is fine.
- Only third-party code: `vendor/gsap.min.js` (GSAP 3 core). Fonts are local `.woff2` in `assets/fonts/`.
- Never invent facts or statistics. Use the group's material or research and cite (small source line on the slide, details in `docs/sources.md`, caveats in the notes). Label illustrative charts "illustrative" and placeholder numbers "demo data".
- Minimal text on screen; what the speaker says goes in the beat's notes. Plain language in help, notes and README.
- Build only the slides asked for. No filler, agenda or extra title/thank-you slides of your own: suggest them in chat.
- When the owner sends a screenshot saying something looks bad, redo that part properly.
- Mama Journey page: rebuilt in the show's style at the owner's request. The QR picture (`assets/images/mama-qr.png`) is cropped unchanged from the original slide and must stay scannable; the `qr` dot shape in particles.js uses the same 41×41 modules and lines up with the card (cloud x 420, y 10, scale 280, no spin/tilt/sway/noise). Original slide image kept at `assets/images/mama-journey.png`.

## How it is built

- `js/engine.js`: one paused GSAP master timeline. `B.scene(title, rootSelector)` starts a page (fades the previous page's root out, sets the new root visible at `s.at`). `B.beat(name, notes)` marks a click stop at the current end of the timeline. Everything added between two beats plays on that click.
- Next tweens `tl.time` to the next beat (linear); Back reverses at 1.8×; a click mid-animation finishes it then moves on; jumps of more than one beat are instant behind a black flash. Beat name is kept in the URL hash.
- Rules that keep Back and jumping exact: initial states via `gsap.set` up front; on the timeline only `.to()` and `.set()`; anything drawn by code is driven by `Deck.watch(stateObj, draw)` (or `Deck.loop(fn)` for purely time-based ambient drawing).
- Helpers: `Deck.split`, `Deck.typer`, `Deck.decode`, `Deck.counter`; shared scene helpers live on `Deck.h` in `js/deck.js` (`H.intro`, `H.col`, `H.count`, `H.draw`, `H.toEmblem`…). Elements with `data-to` count up automatically when their column is revealed.
- Extra pages: `Deck.slot('name', fn)` in a `js/scenes-*.js` file, called from deck.js with `B.slot('name')`; or `Deck.extras.push(fn)` to append at the end. Scene files load before deck.js.
- `js/particles.js`: plain WebGL point cloud (30k dots; 8k with `?lite`; 6k in presenter copies). Dials on `Deck.particles.state` (documented at the top, with the camera maths and `P.project` for pinning labels). Shapes are defined with `P.define(name, fn(S, rand))` from surface samplers. Use `B.morph(shape, at, dur)`, `B.cloud(vars, at, dur)`, `B.colors(c1, c2, at)`, `B.bg(a, b, at)`.
- Modes: `?mode=mirror` / `?mode=preview` (presenter iframes, ignore input), `?mode=thumb` (frozen clock, exposes `window.__deck` for tools). Presenter link uses `postMessage` (works on file://); presenter says hello every 2 s.

## Checking your work (do this before saying something is done)

- `node tools/dev/check.js` — console errors (normal + thumb mode), page/beat list, and the Back/jump check (forward = back = jump fingerprint for every beat).
- `node tools/dev/frames.js <beat> [n] [scale]` — frames part-way through a click, saved to `tools/dev/out/`. Look at them.
- `node tools/make-thumbnails.js` — refresh the overview pictures.
- Update `README.md` (page table) and `docs/sources.md`.
