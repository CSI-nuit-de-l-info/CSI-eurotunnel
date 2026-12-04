import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

function demoSnapshot() {
  const id = 'virtual:horizon-demo';
  const resolvedId = '\0' + id;
  const content = name => fileURLToPath(new URL('../backend/museum_api/' + name + '.json', import.meta.url));
  return {
    name: 'horizon-demo',
    resolveId(source) {
      if (source === id) return resolvedId;
    },
    load(source) {
      if (source !== resolvedId) return;
      const files = { exhibits: content('exhibits'), mission: content('mission') };
      const snapshot = Object.fromEntries(Object.entries(files).map(([key, path]) => {
        this.addWatchFile(path);
        return [key, JSON.parse(readFileSync(path, 'utf8'))];
      }));
      return 'export default ' + JSON.stringify(snapshot);
    },
  };
}

const API = 'http://127.0.0.1:8000';

function offlineWorker() {
  const worker = fileURLToPath(new URL('./src/sw.js', import.meta.url));
  return {
    name: 'horizon-offline-worker',
    apply: 'build',
    enforce: 'post',
    buildStart() {
      this.emitFile({ type: 'chunk', id: worker, fileName: 'sw.js' });
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const manifest = Object.values(bundle)
          .filter(file => file.fileName === 'index.html' || file.fileName.startsWith('assets/'))
          .filter(file => !file.fileName.endsWith('.map'))
          .map(file => ({
            url: file.fileName,
            revision: createHash('sha256').update(file.type === 'chunk' ? file.code : file.source).digest('hex'),
          }))
          .sort((a, b) => a.url.localeCompare(b.url));
        if (!manifest.some(file => file.url === 'index.html') || !manifest.some(file => file.url.endsWith('.js'))) {
          this.error('Offline manifest is missing the application shell.');
        }
        const output = bundle['sw.js'];
        if (output?.type !== 'chunk' || output.imports.length || !output.code.includes('self.__WB_MANIFEST')) {
          this.error('Offline worker must be standalone and declare a manifest injection point.');
        }
        output.code = output.code.replace('self.__WB_MANIFEST', JSON.stringify(manifest));
      },
    },
  };
}

// `npm run dev` used to need Django started by hand in a second terminal.
// Without it the museum silently fell back to the offline demo and accounts
// were unavailable. Start Django (after applying migrations) when it is not
// already running. Set HORIZON_NO_DJANGO=1 to test the offline fallback.
function djangoDevServer() {
  let child;
  return {
    name: 'horizon-django',
    apply: 'serve',
    async configureServer(server) {
      if (process.env.HORIZON_NO_DJANGO === '1') return;
      const log = server.config.logger;
      try {
        await fetch(API + '/api/exhibits/', { signal: AbortSignal.timeout(800) });
        log.info('  Django déjà actif sur ' + API);
        return;
      } catch { /* not running yet */ }
      const root = fileURLToPath(new URL('..', import.meta.url));
      const python = process.env.HORIZON_PYTHON ?? [root + '.venv/Scripts/python.exe', root + '.venv/bin/python'].find(existsSync);
      if (!python) {
        log.warn('  Django introuvable : créez .venv (voir README). Le musée fonctionnera en démonstration hors ligne, sans comptes.');
        return;
      }
      const manage = root + 'backend/manage.py';
      const migrate = spawnSync(python, ['-B', manage, 'migrate', '--noinput', '-v', '0'], { cwd: root, encoding: 'utf8' });
      if (migrate.status !== 0) log.error('  Échec de migrate : ' + (migrate.stderr || migrate.stdout));
      child = spawn(python, ['-B', manage, 'runserver', '127.0.0.1:8000', '--noreload'], { cwd: root, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
      child.stderr.on('data', chunk => {
        const text = String(chunk);
        if (/Traceback|Error|Exception/.test(text) && !/" [45]\d\d /.test(text)) log.error(text.trimEnd());
      });
      child.on('exit', code => { if (code) log.error('  Django s’est arrêté (code ' + code + ').'); child = undefined; });
      const stop = () => child?.kill();
      process.once('exit', stop);
      server.httpServer?.once('close', stop);
      log.info('  Django démarré sur ' + API + ' (API et comptes visiteurs)');
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), demoSnapshot(), djangoDevServer(), offlineWorker()],
  // changeOrigin must stay false: Django's CSRF check compares the browser's
  // Origin with the Host header, and rewriting Host makes every login fail.
  server: { proxy: { '/api': { target: API, changeOrigin: false } } },
});
