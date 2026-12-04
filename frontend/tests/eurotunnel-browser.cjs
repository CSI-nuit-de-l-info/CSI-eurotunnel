const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { appendFileSync, mkdtempSync, readFileSync, writeFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { extname, join, resolve, sep } = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');

const build = process.argv[2] && resolve(process.argv[2]);
const baseline = process.argv.includes('--baseline');
// --origin=http://127.0.0.1:8765 drives an already running Django server that
// serves the same build (isolated database); otherwise a static fixture server.
const external = process.argv.find(argument => argument.startsWith('--origin='))?.slice(9);
if (!build || typeof WebSocket !== 'function') {
  throw new Error('Usage on Node 20: node --experimental-websocket frontend/tests/eurotunnel-browser.cjs <production-build-dir>');
}
if (!baseline) readFileSync(join(build, 'sw.js'));
const screenshots = mkdtempSync(join(tmpdir(), 'horizon-eurotunnel-evidence-'));
const profile = mkdtempSync(join(tmpdir(), 'horizon-eurotunnel-browser-'));
const exhibits = readFileSync(join(__dirname, '../../backend/museum_api/exhibits.json'));
const contentTypes = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};
let simulatedBackendFailure = false;
const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (path === '/api/exhibits/') {
    if (simulatedBackendFailure) {
      setTimeout(() => response.writeHead(503, {
        'Content-Type': 'application/json', 'Cache-Control': 'no-store',
      }).end('{"detail":"fixture unavailable"}'), 1000);
      return;
    }
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(exhibits);
    return;
  }
  const file = resolve(build, '.' + (path === '/' ? '/index.html' : path));
  if (!file.startsWith(build + sep)) { response.writeHead(404).end(); return; }
  try {
    const body = readFileSync(file);
    const policy = path === '/sw.js' || path === '/horizon-connectivity.txt' ? 'no-store' : 'no-cache';
    response.writeHead(200, { 'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream', 'Cache-Control': policy });
    response.end(body);
  } catch { response.writeHead(404).end(); }
});

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = external ?? 'http://127.0.0.1:' + server.address().port;
  const chrome = spawn(process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let socket;
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Chrome DevTools did not start')), 20_000);
      chrome.on('error', reject);
      chrome.on('exit', code => reject(new Error('Chrome exited: ' + code)));
      chrome.stderr.on('data', chunk => {
        const match = String(chunk).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
    });
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    const pending = new Map();
    const failures = [];
    let id = 0;
    socket.addEventListener('message', event => {
      const packet = JSON.parse(event.data);
      if (packet.method === 'Runtime.exceptionThrown') failures.push(packet.params.exceptionDetails);
      if (packet.id == null) return;
      const entry = pending.get(packet.id);
      if (!entry) return;
      pending.delete(packet.id);
      clearTimeout(entry.timer);
      if (packet.error) entry.reject(new Error(packet.error.message));
      else entry.resolve(packet.result);
    });
    function command(method, params = {}) {
      const current = ++id;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(current); reject(new Error('CDP timeout: ' + method)); }, 12_000);
        pending.set(current, { resolve, reject, timer });
        socket.send(JSON.stringify({ id: current, method, params }));
      });
    }
    async function evaluate(expression) {
      const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value;
    }
    async function until(expression, timeout = 15_000) {
      const deadline = Date.now() + timeout;
      while (Date.now() < deadline) {
        try { if (await evaluate(`Boolean(${expression})`)) return; }
        catch (error) { if (!/context|document/i.test(error.message)) throw error; }
        await wait(100);
      }
      throw new Error('Timed out: ' + expression + '\n' + await evaluate('document.body?.innerText.slice(0, 1000)'));
    }
    const selected = (selector, label) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find(node => node.textContent.trim() === ${JSON.stringify(label)})`;
    async function click(selector, label) {
      await until(`Boolean(${selected(selector, label)})`);
      await evaluate(`${selected(selector, label)}.click()`);
    }
    async function shot(name) {
      const { data } = await command('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(screenshots, name + '.png'), Buffer.from(data, 'base64'));
    }
    async function network(offline, latency = 0) {
      await command('Network.emulateNetworkConditions', {
        offline, latency, downloadThroughput: offline ? 0 : 5_000_000,
        uploadThroughput: offline ? 0 : 5_000_000,
      });
    }
    const status = state => `document.querySelector('.channel-status')?.dataset.network === '${state}'`;
    async function navigate(path, heading) {
      const result = await command('Page.navigate', { url: origin + path });
      assert.equal(result.errorText, undefined);
      await until(`document.body?.innerText.includes(${JSON.stringify(heading)})`);
    }
    const report = (name, details) => {
      appendFileSync(join(screenshots, 'results.jsonl'), JSON.stringify({ result: 'PASS', name, details }) + '\n');
      console.log('PASS ' + name + (details ? ' ' + JSON.stringify(details) : ''));
    };
    console.log('Evidence directory: ' + screenshots);
    await command('Page.enable');
    await command('Runtime.enable');
    await command('Network.enable');
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
    if (baseline) {
      for (const [name, path, selector] of [
        ['home-light', '/', '.museum-entrance'],
        ['timeline', '/?view=timeline', '.temporal-clock.is-current, .temporal-clock .tc-marker[aria-current]'],
        ['map', '/?view=map', '#map-title'],
        ['room', '/?room=exploration', '.museum-heading h1'],
        ['exhibit', '/?exhibit=webb', '.webb-choices button'],
        ['catalogue', '/?view=catalogue', '#catalogue-search'],
        ['passport', '/?view=passport', '.legacy-passport'],
        ['account-unavailable', '/?view=connexion', '.account-page #account-title'],
        ['workshop', '/#namib', '#archives-content:not([hidden]) #namib'],
        ['investigation', '/#enquete', '#enquete button.primary'],
        ['oceanguard', '/#maquette', '#coast-title'],
      ]) {
        const response = await command('Page.navigate', { url: origin + path });
        assert.equal(response.errorText, undefined);
        await until(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
        await shot('baseline-' + name);
      }
      await navigate('/', 'De retour');
      await evaluate("document.querySelector('.theme-toggle').click()");
      await until("document.documentElement.dataset.theme === 'dark'");
      await shot('baseline-home-dark');
      report('pre-implementation production baseline checkpoints and both themes', { screenshots });
      return;
    }
    await navigate('/', 'Traversée sous la Manche');
    await until('Boolean(navigator.serviceWorker.controller)', 30_000);
    await until(status('ONLINE'));
    const workerInfo = await evaluate(`(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const response = await fetch(registration.active.scriptURL, { cache: 'no-store' });
      return { scope: registration.scope, contentType: response.headers.get('content-type'), secure: isSecureContext };
    })()`);
    assert.equal(workerInfo.scope, origin + '/');
    assert.match(workerInfo.contentType, /javascript/);
    assert.ok(workerInfo.secure);
    report('service worker scope and content type on secure localhost', workerInfo);
    await shot('01-online-home');
    if (external) {
      const headers = await evaluate(`(async () => {
        const get = async path => { const r = await fetch(path, { cache: 'no-store' }); return { status: r.status, type: r.headers.get('content-type'), cache: r.headers.get('cache-control'), body: (await r.text()).slice(0, 40) }; };
        return { worker: await get('/sw.js'), probe: await get('/horizon-connectivity.txt?probe=' + Date.now()), api: (await fetch('/api/exhibits/')).status };
      })()`);
      assert.equal(headers.worker.status, 200);
      assert.match(headers.worker.type, /javascript/);
      assert.match(headers.worker.cache, /no-cache/);
      assert.doesNotMatch(headers.worker.body, /<html/i);
      assert.equal(headers.probe.status, 200);
      assert.match(headers.probe.type, /^text\/plain/);
      assert.equal(headers.probe.cache, 'no-store');
      assert.equal(headers.probe.body.trim(), 'horizon2046-connectivity-v1');
      assert.equal(headers.api, 200);
      report('Django serves worker and probe with correct type, cache policy and content', headers);
    }
    if (!external) {
    simulatedBackendFailure = true;
    await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
    await wait(2700);
    await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
    await until(status('DEGRADED'));
    assert.equal(await evaluate('navigator.onLine'), true);
    await shot('01b-backend-degraded');
    simulatedBackendFailure = false;
    await wait(2700);
    await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
    await until(status('ONLINE'));
    report('slow HTTP 503 yields degraded service while browser and origin remain online');
    }
    const storedTheme = await evaluate("localStorage.getItem('horizon2046-theme')");
    const storedLocale = await evaluate("localStorage.getItem('horizon2046-locale')");

    await click('button', 'Traversée sous la Manche');
    await click('button', 'Préparer les archives');
    await until("document.querySelector('.channel-status')?.textContent.includes('Archives essentielles prêtes')", 120_000);
    const entries = await evaluate('(async () => (await Promise.all((await caches.keys()).map(async key => (await (await caches.open(key)).keys()).map(request => new URL(request.url).pathname)))).flat())()');
    assert.ok(entries.some(path => path === '/index.html'));
    assert.ok(entries.some(path => path.endsWith('.css')));
    assert.ok(entries.some(path => path.endsWith('.js')));
    assert.equal(entries.some(path => /^\/api\/|connectivity|coastScene/i.test(path)), false);
    report('worker controls, real prepare and essential inventory', { cached: entries });
    const resourceBytes = await evaluate(`(async () => {
      let bytes = 0;
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) bytes += (await (await cache.match(request)).arrayBuffer()).byteLength;
      }
      return bytes;
    })()`);
    report('essential cached response body bytes', { bytes: resourceBytes });
    await shot('02-prepared');

    await navigate('/?exhibit=pluton', 'Cap sur Pluton');
    await click('button', 'Traversée sous la Manche');
    await click('button', 'Démonstration accélérée · 4 min');
    await network(true);
    await until('navigator.onLine === false');
    await until(status('OFFLINE'));
    assert.equal(await evaluate("fetch('/horizon-connectivity.txt?test=offline', {cache:'no-store'}).then(() => 'network response', () => 'blocked')"), 'blocked');
    await until("document.querySelector('.channel-transmission')?.textContent.includes('Liaison temporelle interrompue')");
    await shot('03-genuine-offline');
    await navigate('/?exhibit=webb', 'Les premières images de Webb');
    await until("document.querySelectorAll('.webb-choices button').length > 1");
    const previousNote = await evaluate("document.querySelector('#webb-reading h3').textContent");
    await evaluate("document.querySelector('.webb-choices button:not([aria-pressed=true])').click()");
    await until(`document.querySelector('#webb-reading h3').textContent !== ${JSON.stringify(previousNote)}`);
    await navigate('/?exhibit=pluton', 'Cap sur Pluton');
    await navigate('/?view=timeline', 'Traversée');
    await until("document.querySelector('.tc-marker[href]:not([aria-current])')");
    const previousUrl = await evaluate('location.href');
    await evaluate("document.querySelector('.tc-marker[href]:not([aria-current])').click()");
    await until(`location.href !== ${JSON.stringify(previousUrl)}`);
    await navigate('/?view=map', 'Plan du musée');
    const originalTime = await evaluate('performance.timeOrigin');
    await command('Page.reload');
    await until(`performance.timeOrigin !== ${originalTime} && Boolean(navigator.serviceWorker.controller) && document.body?.innerText.includes('Plan du musée')`);
    report('offline visited and unvisited direct exhibits, scientific annotation, Temporal Clock, museum map and hard refresh');

    await until("document.documentElement.dataset.theme === 'dark'", 35_000);
    await shot('04-offline-tunnel');
    report('automatic dark theme in the offline tunnel');
    await until("document.documentElement.dataset.crossingStage === 'turbulence'", 42_000);
    assert.equal(await evaluate("getComputedStyle(document.getElementById('root')).animationName"), 'channel-quake');
    assert.ok(await evaluate("document.querySelector('.channel-transmission[data-kind=journey]')?.textContent.includes('remous')"));
    await command('Emulation.setEmulatedMedia', { features: [
      { name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' },
    ] });
    await until("getComputedStyle(document.getElementById('root')).animationName === 'none'");
    assert.ok(await evaluate("document.querySelector('.channel-control h2').textContent.includes('Remous')"));
    assert.ok(await evaluate("getComputedStyle(document.querySelector('[data-motion=turbulence]')).borderInlineStartColor !== ''"));
    report('offline turbulence animation and reduced-motion text alternative');
    await until("document.querySelector('.channel-control h2')?.textContent === 'Pause en famille'", 32_000);
    await click('button', 'Jouer à Chrono Express');
    await until("document.querySelector('.chrono-express__setup button.primary')");
    await evaluate("document.querySelector('.chrono-express__setup button.primary').click()");
    await until("document.querySelectorAll('.chrono-express__timeline li').length === 3");
    const firstCard = await evaluate(`(() => {
      const card = document.querySelector('.chrono-express__timeline li');
      card.querySelector('button:not(:disabled)').focus();
      return card.querySelector('[data-chrono-card]').dataset.chronoCard;
    })()`);
    const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: String.fromCharCode(13), unmodifiedText: String.fromCharCode(13) };
    await command('Input.dispatchKeyEvent', { type: 'keyDown', ...enter });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', ...enter });
    await until(`document.activeElement?.dataset.chronoCard === ${JSON.stringify(firstCard)}`);
    assert.equal(await evaluate("document.querySelectorAll('[data-chrono-card]')[1].dataset.chronoCard"), firstCard);
    report('keyboard reorder moved the card and retained focus');
    const order = () => evaluate("[...document.querySelectorAll('.chrono-express__timeline li')].map(node => Number(node.querySelector('time').dateTime))");
    for (let attempt = 0; attempt < 4; attempt++) {
      const years = await order();
      const index = years.findIndex((year, position) => position > 0 && year < years[position - 1]);
      if (index < 0) break;
      await evaluate(`document.querySelectorAll('.chrono-express__timeline li')[${index}].querySelector('button').click()`);
      await wait(100);
    }
    await evaluate("document.querySelector('.chrono-express__status + .chrono-express__actions .primary').click()");
    await until("document.querySelector('.chrono-express__timeline--solved')");
    await shot('05-offline-game-round');
    report('Chrono Express round solved with browser network unavailable');
    await evaluate("document.querySelector('.chrono-express__head button').click()");
    await until("document.documentElement.lang === 'en'", 77_000);
    await until("document.body.innerText.includes('British control')");
    await shot('06-offline-british-english');
    const frenchLeft = async () => evaluate(`(() => {
      const words = /\\b(?:Fermer|Rechercher|Passeport|Musée|Salle|Exposition|Entrer|Préparer|Connexion|Réessayer|Retour|Suivant|Précédent|Visite|Découvr|Commencer|Ouvrir|Voir|Choisir|Valider|Enregistr|Archives locales|Chargement)\\w*/;
      const skip = node => node.closest('[lang=fr], option, .image-credit, script, style, [hidden]');
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const hits = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.textContent.trim() || skip(node.parentElement) || !node.parentElement.getClientRects().length) continue;
        if (words.test(node.textContent)) hits.push(node.textContent.trim().slice(0, 80));
      }
      for (const element of document.querySelectorAll('[aria-label], [alt], [title], [placeholder]')) {
        if (skip(element)) continue;
        for (const name of ['aria-label', 'alt', 'title', 'placeholder']) {
          const value = element.getAttribute(name);
          if (value && words.test(value)) hits.push(name + ': ' + value.slice(0, 80));
        }
      }
      return hits;
    })()`);
    const englishPages = {};
    for (const [path, marker] of [['/?view=map', 'Museum map'], ['/?view=catalogue', 'Exhibition index'], ['/?exhibit=webb', 'Webb'], ['/?room=exploration', 'Exploration'], ['/?view=passport', 'passport'], ['/?view=timeline', 'Timeline'], ['/', 'Back'], ['/#enquete', 'atlas'], ['/#maquette', 'OceanGuard'], ['/#namib', 'Namib']]) {
      await navigate(path, marker);
      await wait(250);
      englishPages[path] = await frenchLeft();
    }
    await shot('06b-offline-english-navigation');
    const leftovers = Object.entries(englishPages).filter(([, hits]) => hits.length);
    report('English navigation while offline: French-word scan per route', { leftovers });
    await until("document.documentElement.lang === 'fr' && document.body.innerText.includes('Retour côté français')", 65_000);
    assert.ok(await evaluate(status('OFFLINE')));
    report('British English and French return applied with actual browser still offline');
    await navigate('/?view=connexion', 'Serveur du musée injoignable');
    assert.equal(await evaluate("Boolean(document.querySelector('.account-form'))"), false);
    report('private account action is explicitly unavailable offline');
    await navigate('/?view=map', 'Plan du musée');
    await network(false);
    await until(status('ONLINE'));
    await shot('07-verified-recovery');
    report('connection restored independently of fictional arrival');
    await until("document.querySelector('.channel-control h2')?.textContent === 'Traversée terminée'", 45_000);
    assert.equal(await evaluate('document.documentElement.dataset.theme'), 'light');
    assert.equal(await evaluate("localStorage.getItem('horizon2046-theme')"), storedTheme);
    assert.equal(await evaluate("localStorage.getItem('horizon2046-locale')"), storedLocale);
    assert.equal(await evaluate('document.documentElement.lang'), 'fr');
    const passport = await evaluate("JSON.parse(localStorage.getItem('horizon2046-passport') ?? '{}')");
    assert.ok(passport.visited?.includes('pluton') && passport.visited?.includes('webb'), 'passport visits preserved');
    report('theme and language preferences restored and passport visits preserved after the crossing', { visited: passport.visited });
    await click('button', 'Quitter la traversée');
    await until("document.querySelector('.channel-entry')");
    report('completed crossing exits back to the museum');
    for (const width of [320, 360, 390, 768, 1024, 1366, 1440, 1920]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height: 840, deviceScaleFactor: 1, mobile: width <= 390 });
      assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'Horizontal overflow at ' + width);
    }
    report('eight viewport widths on the completed map route');
    assert.deepEqual(failures.map(item => item.exception?.description ?? item.text), []);
    report('no uncaught exceptions in the integrated scenario');
  } finally {
    socket?.close();
    chrome.kill();
  }
}

run().catch(error => {
  appendFileSync(join(screenshots, 'results.jsonl'), JSON.stringify({ result: 'FAIL', message: error.message }) + '\n');
  console.error(error);
  process.exitCode = 1;
})
  .finally(() => server.close());
