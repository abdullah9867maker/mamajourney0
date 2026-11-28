# GDM with Macrosomia · NURS 231 — web presentation

A presentation that is a web page, driven with a clicker exactly like PowerPoint.
It runs offline: no internet, no installation.

## How to present

1. Copy the whole folder to the presenting laptop (keep every file together).
2. Double-click **index.html**. Open it in **Chrome or Edge**.
3. Press **F** (or F5) for full screen. The show opens on a quiet start screen: only drifting dots.
4. Press **P** to open the presenter view. Drag it to your laptop screen and put the show on the projector.
5. Click. Each click plays the next moment.

**Before the day:** press **D** and press every button on your clicker. The key tester at the bottom right shows what each button sends and what it does.

If the laptop is slow, open `index.html?lite` instead (fewer dots).

If you refresh the page, it reopens on the same click.

## Controls

| Key | What it does |
|---|---|
| → ↓ PageDown Space N Enter · left-click | Next click |
| ← ↑ PageUp Backspace · right-click | Back (plays backwards, a little faster) |
| F or F5 | Full screen on / off |
| B or . | Black screen. The next press brings the picture back without moving on |
| W or , | White screen |
| P | Presenter view (notes, timer, current and next click) |
| G or O | Overview of every click. Arrows to move, Enter to jump, Esc to close |
| a number, then Enter | Jump to that page (for example 7 Enter) |
| Home / End | First / last click |
| H or ? | Help |
| D | Key tester on / off |
| L | Progress line on / off |
| Esc | Close any overlay |

Keys pressed with Ctrl, Alt or Cmd held down are ignored. The mouse pointer hides itself after two seconds.

A click while something is still moving finishes it at once and goes on to the next one.
Jumping more than one click (page number, overview, Home/End) is instant behind a short black flash.

## The presenter view

- Top: click number, page number, page title, click name, time of day, and a timer that starts on your first click.
- **Now**: a live copy of what the audience sees.
- **Next click**: a copy waiting on the next click.
- Speaker notes in large type (A− / A+ change the size). Notes start with the speaker's name at the start of each part.
- Buttons: Back, Next, Black, Reset timer. Your clicker also works in this window.

If the status at the bottom right says "Waiting for the show", leave it: it reconnects by itself within a few seconds.

## What is on each page (66 clicks, 18 pages)

| Page | Title | Speaker | Clicks | The dot shape |
|---|---|---|---|---|
| 0 | Start screen | — | 1 | drifting dust |
| 1 | Gestational Diabetes Mellitus with Macrosomia | Rakan | 2 (title, team) | glucose molecule |
| 2 | Case overview | Rakan | 3 (profile, timeline, delivery) | 40 weeks as a strand of beads |
| 3 | How maternal glucose affects the newborn | Rakan | 6 (intro, 4 steps, risk factors) | placenta and cord |
| 4 | Diagnosis and potential complications | Rakan | 5 (intro, OGTT threshold, case values, mother, newborn) | large fetus in the womb |
| 5 | Interpreting the clinical findings | Abdulelah | 4 | CTG strip |
| 6 | Maternal calculations | Abdulelah | 4 | pregnancy wheel |
| 7 | Emergency and newborn calculations | Abdulelah | 4 | IV bag |
| 8 | Nursing plan: maternal glucose | Meshari | 4 | glucose meter |
| 9 | Nursing plan: birth injury | Meshari | 4 | stopwatch (time the event) |
| 10 | Nursing plan: fluid volume deficit | Meshari | 4 | blood drop |
| 11 | Nursing plan: newborn glucose | Meshari | 4 | swaddled newborn |
| 12 | Culturally sensitive care | Meshari | 4 | circle of care around the mother |
| 13 | Key medicines and nursing safety | Abdullah | 4 | insulin pen |
| 14 | Nutrition and family teaching | Abdullah | 4 | plate and glass |
| 15 | Reflection, outcomes and learning | Abdullah | 4 | team loop |
| 16 | Mama Journey | Abdullah | 1 | the QR code itself: dots form it, then the real scannable code lands on top |
| 17 | References (three lists) | — | 3 | stack of books |
| 18 | Thank you | — | 1 | glucose molecule again |

The PowerPoint had 20 slides. Its three reference slides became one page with three clicks.
Each content page builds one column per click, and the full table is on screen at the last click of the page.

## Refreshing the overview pictures

After changing the show, double-click **tools/make-thumbnails.bat** (Windows) or **tools/make-thumbnails.command** (Mac).
It needs Node.js 22 or newer (free from nodejs.org) and Chrome or Edge. It opens a hidden browser, visits every click and saves small pictures in `assets/thumbs/`.

## Files

- `index.html` — the show: every page's text, the overlays
- `presenter.html` — the presenter view
- `css/` — styles
- `js/engine.js` — clicks, keys, overlays, presenter link
- `js/particles.js` — the dot cloud and all its shapes
- `js/deck.js` — pages 1–7: every animation and speaker note
- `js/scenes-part3.js` — pages 8–12; `js/scenes-part45.js` — pages 13–18
- `vendor/gsap.min.js` — the animation library (GSAP 3.15)
- `assets/fonts` (Inter Tight, Instrument Serif, JetBrains Mono, IBM Plex Sans Arabic, open licences), `assets/images`, `assets/thumbs`
- `tools/` — snapshot maker; `tools/dev/` — checking scripts
- `docs/sources.md` — where every fact comes from
- `CLAUDE.md` — notes for a future AI session that edits this show
