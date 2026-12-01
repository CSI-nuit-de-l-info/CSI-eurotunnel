import snapshot from 'virtual:horizon-demo';
import { createMuseumClient } from './museumClient.js';

export const museum = createMuseumClient({
  fetcher: (...args) => fetch(...args),
  loadSnapshot: async () => snapshot,
});
