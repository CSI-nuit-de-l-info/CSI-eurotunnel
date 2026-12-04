import snapshot from 'virtual:horizon-demo';
import { createMuseumClient } from './museumClient.js';
import { reportPublicObservation } from '../eurotunnel/connectivity/connectivity.js';

export const museum = createMuseumClient({
  fetcher: (...args) => fetch(...args),
  loadSnapshot: async () => snapshot,
  observe: reportPublicObservation,
});
