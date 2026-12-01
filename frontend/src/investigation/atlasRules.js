export const ruleVersion = 1;
export const elevatedAt = 12;
export const jetty = 'Jetée de la plage du scénario';

export const readingRules = {
  elevated: {
    label: 'Signal élevé et récent',
    publication: 'Une hausse simulée des particules a été relevée à la jetée. Un prélèvement ciblé est demandé.',
    consequence: 'Dans le scénario, le laboratoire programme un prélèvement à la jetée.',
    action: 'Comparer le résultat du prélèvement ciblé au relevé de la bouée.',
  },
  low: {
    label: 'Signal bas et récent',
    publication: 'Le dernier relevé simulé est bas à la jetée. Le suivi continue et le signalement reste à vérifier.',
    consequence: 'Le suivi se poursuit. Aucun prélèvement ciblé n’a été déclenché par ce seul relevé.',
    action: 'Attendre une nouvelle lecture ou demander une observation de terrain indépendante.',
  },
  preEvent: {
    label: 'Relevé antérieur au changement de conditions',
    publication: 'La dernière lecture ne décrit pas les conditions présentes. Une mesure après l’événement est demandée.',
    consequence: 'L’atlas sépare le relevé historique de la demande d’une mesure dans les conditions actuelles.',
    action: 'Obtenir une mesure effectuée après le changement de conditions.',
  },
  stale: {
    label: 'Relevé trop ancien',
    publication: 'La dernière mesure est trop ancienne pour décrire la situation actuelle. Un contrôle sur place est demandé.',
    consequence: 'Le relevé reste dans l’historique. Une vérification sur place est attendue.',
    action: 'Recueillir une nouvelle lecture ou vérifier sur place.',
  },
  missing: {
    label: 'Provenance incomplète ou lecture indisponible',
    publication: 'Aucun relevé applicable ne peut être confirmé. Un contrôle sur place est demandé.',
    consequence: 'L’atlas indique la lacune au lieu de présenter un résultat non vérifié.',
    action: 'Vérifier le point de mesure et recueillir une lecture horodatée.',
  },
};

export const labLimitation = 'Ce prélèvement fictif porte sur les particules à un endroit et à une heure. Il ne dit rien sur les microbes ni sur la sécurité de la baignade.';
