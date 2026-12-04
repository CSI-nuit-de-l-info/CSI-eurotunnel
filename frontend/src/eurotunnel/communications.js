// Temporal Communications: creative headings always paired with a plain
// statement of the actual situation. Messages are pairs [fr, en] so they are
// rendered in the locale that is already applied when they appear.

export const stageLabels = {
  boarding: ['Embarquement', 'Boarding'],
  departure: ['Départ du Shuttle', 'Shuttle departure'],
  tunnel: ['Sous la Manche · mode sombre', 'Under the Channel · dark mode'],
  turbulence: ['Remous sous la Manche', 'Turbulence under the Channel'],
  family: ['Pause en famille', 'Family break'],
  british: ['Contrôle britannique · anglais', 'British control · English'],
  arrival: ['Arrivée au Royaume-Uni', 'United Kingdom arrival'],
  french: ['Retour côté français · français', 'French-side return · French'],
  complete: ['Traversée terminée', 'Crossing complete'],
};

const journey = {
  boarding: [['Bienvenue à bord', 'Welcome aboard'], ['Préparons vos archives pour la traversée.', 'Let’s prepare your archives for the crossing.']],
  departure: [['Départ du Shuttle', 'The Shuttle is departing'], ['Le trajet simulé commence. Continuez votre visite librement.', 'The simulated journey begins. Keep exploring freely.']],
  tunnel: [['Entrée sous la Manche', 'Entering the Channel Tunnel'], ['Le mode sombre est activé pendant le tunnel. Votre préférence de thème sera rétablie à la sortie.', 'Dark mode is on while in the tunnel. Your theme preference returns when you leave it.']],
  turbulence: [['Quelques remous sous la Manche', 'A little turbulence under the Channel'], ['L’écran tremble légèrement. Votre exploration peut continuer.', 'The screen shakes slightly. You can keep exploring.']],
  family: [['Pause en famille', 'Family break'], ['Reconstituez les fragments du temps avec Chrono Express, même sans connexion.', 'Rebuild the fragments of time with Chrono Express, even offline.']],
  british: [['Welcome to the British side', 'Welcome to the British side'], ['Contrôle britannique : l’interface est maintenant en anglais.', 'British control: your interface is now in English.']],
  arrival: [['Arrivée au Royaume-Uni', 'Arrival in the United Kingdom'], ['Fin du tunnel simulé : le thème revient à votre préférence.', 'End of the simulated tunnel: the theme returns to your preference.']],
  french: [['Bon retour côté français', 'Welcome back to the French side'], ['L’interface repasse en français.', 'The interface switches back to French.']],
  complete: [['Traversée terminée', 'Crossing complete'], ['Le thème et la langue reviennent à vos préférences.', 'Theme and language return to your preferences.']],
};

export function journeyMessage(stage) {
  const entry = journey[stage];
  return entry && { kind: 'journey', code: stage, title: entry[0], body: entry[1] };
}

const essentialAvailable = [
  'Salles, expositions, horloge temporelle, enquête et Chrono Express restent disponibles. Les comptes nécessitent le réseau.',
  'Rooms, exhibits, the Temporal Clock, the investigation and Chrono Express remain available. Accounts need the network.',
];

// Returns the real-world message for a connectivity transition, or null when
// the change does not deserve an announcement (first diagnosis, same state).
export function networkMessage(previous, next, ready) {
  if (previous === next || next === 'UNKNOWN') return null;
  if (next === 'ONLINE' && previous === 'UNKNOWN') return null;
  switch (next) {
    case 'DEGRADED':
      return { kind: 'network', code: next, title: ['Interférences détectées', 'Interference detected'],
        body: ready
          ? ['La connexion est instable. Les archives préparées restent disponibles sur cet appareil.', 'The connection is unstable. Your prepared archives remain available on this device.']
          : ['La connexion est instable. Le musée utilise ses archives locales lorsque le serveur ne répond pas.', 'The connection is unstable. The museum uses its local archives when the server does not respond.'] };
    case 'OFFLINE':
      return ready
        ? { kind: 'network', code: next, title: ['Liaison temporelle interrompue', 'Temporal link interrupted'],
          body: ['Vous êtes hors connexion. Les archives préparées prennent le relais. ' + essentialAvailable[0], 'You are offline. Your prepared archives are taking over. ' + essentialAvailable[1]] }
        : { kind: 'network', code: next, title: ['Archives incomplètes', 'Incomplete archives'],
          body: ['La connexion est interrompue et les archives n’ont pas été préparées. Les pages déjà ouvertes restent lisibles, mais un rechargement peut échouer.', 'The connection is unavailable and the archives were not prepared. Pages already open stay readable, but reloading may fail.'] };
    case 'RECOVERING':
      return { kind: 'network', code: next, title: ['Signal en cours de rétablissement', 'Signal recovering'],
        body: ['Nous vérifions que le serveur du musée répond vraiment.', 'We are checking whether the museum server really responds.'] };
    case 'ONLINE':
      return { kind: 'network', code: next, title: ['Liaison temporelle rétablie', 'Temporal link restored'],
        body: ['La connexion est de nouveau disponible. Les fonctions en ligne, comme les comptes, sont accessibles.', 'The connection is available again. Online features such as accounts are reachable.'] };
    default:
      return null;
  }
}

export function archiveMessage(previous, next) {
  if (previous === next) return null;
  if (['READY', 'OPTIONAL_INCOMPLETE'].includes(next) && previous === 'PREPARING') {
    return { kind: 'archive', code: next, title: ['Archives embarquées', 'Onboard archives'],
      body: next === 'READY'
        ? ['Les ressources essentielles sont enregistrées sur cet appareil. Le musée reste consultable sans connexion.', 'Essential resources are stored on this device. The museum stays available without a connection.']
        : ['Les ressources essentielles sont enregistrées. La scène 3D d’OceanGuard reste facultative ; la version 2D fonctionne hors ligne.', 'Essential resources are stored. The OceanGuard 3D scene is optional; the 2D version works offline.'] };
  }
  if (['FAILED', 'ESSENTIAL_INCOMPLETE'].includes(next) && previous === 'PREPARING') {
    return { kind: 'archive', code: next, title: ['Archives incomplètes', 'Incomplete archives'],
      body: ['Certaines ressources essentielles n’ont pas pu être enregistrées. Réessayez tant que la connexion le permet.', 'Some essential resources could not be stored. Try again while the connection allows it.'] };
  }
  return null;
}

// Signal ticks shown in the persistent indicator (out of four).
export function signalBars(state) {
  return { ONLINE: 4, DEGRADED: 2, RECOVERING: 1, OFFLINE: 0 }[state] ?? 1;
}
