import React, { useState } from 'react';

const experiences = {
  exploration: ['Lumière et poussière', [['Repérer une étoile', 'La lumière infrarouge révèle des sources masquées dans certaines observations.'], ['Comprendre une crête', 'Une forme de relief peut désigner une paroi de gaz et de poussière. Ouvrez Webb pour retrouver ces indices.']]],
  health: ['Du message à la réponse', [['Message', 'L’ARN messager transporte une instruction temporaire.'], ['Lecture', 'Les cellules lisent ce message et produisent une protéine.'], ['Apprentissage', 'Le système immunitaire apprend à reconnaître cette protéine.']]],
  computing: ['Choisir ce qui compte', [['Près du dernier coup', 'L’information locale peut être utile, mais un groupe lointain peut changer la partie.'], ['Tout le plateau', 'Une décision peut dépendre de positions éloignées. Ici, les zones éclairées illustrent l’idée, sans reproduire le calcul d’AlphaGo.']]],
  sustainability: ['Refroidir avec moins de ressources', [['Réparer', 'Prolonger la vie d’un équipement préserve les matériaux. Le fluide et les fuites restent à surveiller.'], ['Partager', 'Mutualiser la capacité évite de multiplier les appareils. Son accès doit rester équitable.']]],
  oceans: ['Une preuve à la fois', [['Observation', 'Une personne peut signaler un film en surface et situer son observation.'], ['Mesure', 'La turbidité renseigne sur les particules. La mesure seule ne permet pas de conclure sur la qualité sanitaire.'], ['Vérification', 'Un prélèvement ciblé ajoute une source distincte, avec son heure et sa méthode.']]],
  future: ['Transmettre avec ou sans réseau', [['Réseau disponible', 'La balise d’AquaGenesis peut transmettre un bulletin daté sur le dernier contrôle du lot.'], ['Réseau interrompu', 'La balise conserve le dernier bulletin et affiche son heure. L’équipe distingue un contrôle ancien d’un contrôle encore attendu.']]],
};

export function RoomInteraction({ room }) {
  const [index, select] = useState(0);
  const [title, choices] = experiences[room];
  return <section className={'room-interaction room-interaction-' + room} aria-labelledby="room-interaction-title">
    <div className="room-interaction-visual" aria-hidden="true">{Array.from({ length: 9 }, (_, i) =>
      <span key={i} data-lit={i % choices.length === index} />)}</div>
    <div><h2 id="room-interaction-title">{title}</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label={title}>
        {choices.map(([label], i) => <button key={label} type="button" aria-pressed={index === i} onClick={() => select(i)}>{label}</button>)}
      </div>
      <p aria-live="polite">{choices[index][1]}</p>
    </div>
  </section>;
}
