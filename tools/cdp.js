/* tools/cdp.js — a tiny hidden-browser driver.
   Starts Edge or Chrome headless and talks to it over the DevTools protocol,
   using only what Node.js 22+ has built in (no npm packages). */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

function findBrowser() {
  const env = process.env.CHROME_PATH || process.env.EDGE_PATH;
  const L = process.env.LOCALAPPDATA || '', PF = process.env['PROGRAMFILES'] || 'C:\\Program Files', PF86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
  const list = [env,
    // Windows
    path.join(PF86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(PF, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(PF, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(PF86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(L, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    // Mac
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    // Linux
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'
  ].filter(Boolean);
  return list.find(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function launch(opts = {}) {
  const W = opts.width || 1920, H = opts.height || 1080;
  const exe = findBrowser();
  if (!exe) throw new Error('Could not find Edge or Chrome. Install one, or set CHROME_PATH to its full path.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-cdp-'));
  const args = ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--mute-audio',
    '--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
    '--window-size=' + W + ',' + H, 'about:blank'];
  if (process.platform === 'linux' && process.getuid && process.getuid() === 0) args.push('--no-sandbox');
  const proc = spawn(exe, args, { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch (e) { }
  }
  if (!port) { proc.kill(); throw new Error('The browser did not start.'); }
  let pages = [];
  for (let i = 0; i < 50 && !pages.length; i++) {
    try { pages = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).filter(p => p.type === 'page'); } catch (e) { }
    if (!pages.length) await sleep(100);
  }
  const ws = new WebSocket(pages[0].webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map(), listeners = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else if (m.method) listeners.forEach(l => l(m.method, m.params));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const errors = [];
  listeners.push((m, p) => {
    if (m === 'Runtime.exceptionThrown') errors.push('Exception: ' + (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text));
    if (m === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) errors.push('console.error: ' + p.args.map(a => a.value || a.description || '').join(' '));
    if (m === 'Log.entryAdded' && p.entry.level === 'error') errors.push('Log: ' + p.entry.text + (p.entry.url ? ' (' + p.entry.url + ')' : ''));
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

  const page = {
    send, errors, port,
    on: fn => listeners.push(fn),
    async open(file, query) {
      const url = pathToFileURL(file).href + (query || '');
      const loaded = new Promise(r => { const f = (m) => { if (m === 'Page.loadEventFired') r(); }; listeners.push(f); });
      await send('Page.navigate', { url });
      await loaded;
    },
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
      return r.result.value;
    },
    async frames(n = 2) { await page.eval('new Promise(r=>{let k=' + n + ';(function f(){if(--k<0)r(1);else requestAnimationFrame(f)})()})'); },
    async waitReady(ms = 20000) {
      const t = Date.now();
      while (Date.now() - t < ms) { if (await page.eval('!!(window.__deck && window.__deck.ready())')) return true; await sleep(100); }
      throw new Error('The show did not finish loading.');
    },
    async shot(file, o = {}) {
      const r = await send('Page.captureScreenshot', { format: o.format || 'jpeg', quality: o.quality || 72, clip: { x: 0, y: 0, width: W, height: H, scale: o.scale || 1 } });
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    },
    async close() {
      try { await send('Browser.close'); } catch (e) { }
      setTimeout(() => { try { proc.kill(); } catch (e) { } try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }, 300);
      try { ws.close(); } catch (e) { }
    }
  };
  return page;
}

module.exports = { launch, findBrowser, sleep };
