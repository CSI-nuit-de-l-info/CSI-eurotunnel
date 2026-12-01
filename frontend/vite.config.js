import { readFileSync } from 'node:fs';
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

export default defineConfig({
  plugins: [tailwindcss(), demoSnapshot()],
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
});
