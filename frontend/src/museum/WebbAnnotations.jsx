import React, { useState } from 'react';
import { useLocale } from '../i18n/LocaleProvider.jsx';
import carinaDetail from '../../assets/carina.jpg';
import { localizeArt } from './art.js';
import { Credit } from './Artwork.jsx';

const points = [
  { id: 'ridge', position: [19.3, 29.5], title: 'Le pilier sculpté',
    text: 'Cette pointe fait partie d’une paroi de gaz et de poussière. Un rayonnement intense et des vents d’étoiles jeunes sculptent la paroi qui borde la cavité.' },
  { id: 'wall', position: [54, 43], title: 'Le bord de la cavité',
    text: 'La crête orangée marque la limite d’une grande cavité dans NGC 3324. Ce relief apparent est une structure de gaz et de poussière au sein de la nébuleuse.' },
  { id: 'stars', position: [86.5, 24.2], title: 'Les étoiles dans le champ',
    text: 'Les points brillants peuplent le champ de NIRCam. La sensibilité de cette caméra infrarouge permet de distinguer de nombreuses étoiles auparavant cachées et même des galaxies en arrière-plan.' },
];

const english = {
  ridge: ['The sculpted pillar', 'This peak is part of a wall of gas and dust. Intense radiation and winds from young stars shape the wall bordering the cavity.'],
  wall: ['The edge of the cavity', 'The orange ridge marks the boundary of a large cavity in NGC 3324. The apparent landscape is a structure of gas and dust within the nebula.'],
  stars: ['Stars in the field', 'Bright points fill the NIRCam field. This sensitive infrared camera reveals many previously hidden stars and even background galaxies.'],
};

export function WebbAnnotations({ annotation, onSelect }) {
  const { locale, t } = useLocale();
  const selected = points.find(point => point.id === annotation) ?? points[0];
  const title = point => t(point.title, english[point.id][0]);
  const asset = localizeArt('carina', locale);
  const [imageState, setImageState] = useState('loading');
  return <section className="webb-lab" aria-labelledby="webb-lab-title">
    <figure className="webb-image">
      <div className="webb-surface">
        <picture>
          <source media="(max-width: 850px)" srcSet={asset.src} />
          <img src={carinaDetail} alt={t(asset.alt, 'Infrared image of the Cosmic Cliffs in the Carina Nebula')} width="1280" height="741"
            onLoad={() => setImageState('ready')} onError={() => setImageState('error')} />
        </picture>
        {imageState !== 'ready' && <p className="webb-availability" role="status">
          {imageState === 'error' ? t('Image indisponible. Les descriptions restent accessibles.', 'Image unavailable. The descriptions are still available.') : t('Chargement de l’image…', 'Loading image…')}
        </p>}
        {imageState === 'ready' && points.map((point, index) => <button key={point.id} type="button" className="webb-point"
          style={{ '--x': point.position[0] + '%', '--y': point.position[1] + '%' }}
          aria-label={title(point)} aria-pressed={selected.id === point.id} aria-controls="webb-reading"
          onClick={() => onSelect(point.id)}>{index + 1}</button>)}
      </div>
      <Credit asset={asset} />
    </figure>
    <div className="webb-notes">
      <h2 id="webb-lab-title">{t('Lire l’image', 'Read the image')}</h2>
      <p>{t('Repérez trois détails de l’image infrarouge.', 'Find three details in the infrared image.')}</p>
      <ol className="webb-choices">{points.map(point => <li key={point.id}>
        <button type="button" aria-pressed={selected.id === point.id} onClick={() => onSelect(point.id)}>{title(point)}</button>
      </li>)}</ol>
      <div id="webb-reading" aria-live="polite" aria-atomic="true"><h3>{title(selected)}</h3><p>{t(selected.text, english[selected.id][1])}</p></div>
      <a href={asset.url}>{t('Consulter la notice scientifique ESA/Webb', 'Read the ESA/Webb scientific description')}</a>
    </div>
  </section>;
}
