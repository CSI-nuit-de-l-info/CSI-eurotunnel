import React from 'react';
import { art } from './art.js';

export function Credit({ asset }) {
  return <figcaption className="museum-credit">{asset.caption} · <a href={asset.url}>{asset.credit}</a></figcaption>;
}

function Illustration({ kind }) {
  const shapes = {
    signal: <><path d="M35 181L155 181L162 175 172 189 184 169 196 199 207 159 218 207 232 150 248 220 263 117 277 247 288 95 302 259 315 130 332 204 346 159 366 185 459 181"/><path opacity=".45" d="M35 215H459M35 145H459"/></>,
    climate: <><circle cx="250" cy="174" r="98"/><ellipse cx="250" cy="174" rx="51" ry="98"/><path d="M152 174h196M177 119h146M177 230h146"/><path d="M64 249h78m216-145h78M105 237l-12 12 12 12m287-169 12 12-12 12"/></>,
    desert: <><path d="M0 228q70-19 119-73t113 29 113-13 155 14v139H0Z" fill="currentColor" fillOpacity=".14"/><path d="M0 269q105-48 180-37t148-42 172 37M35 301L414 144" strokeDasharray="5 8"/><circle cx="331" cy="177" r="15"/><path d="M331 152V132m25 45h20"/></>,
    orbit: <><ellipse cx="250" cy="174" rx="164" ry="76" transform="rotate(-19 250 174)"/><ellipse cx="250" cy="174" rx="142" ry="105" transform="rotate(19 250 174)" opacity=".6" strokeDasharray="5 8"/><circle cx="250" cy="174" r="32" fill="currentColor" fillOpacity=".22"/><circle cx="399" cy="106" r="12" fill="currentColor"/></>,
  };
  return <svg viewBox="0 0 500 340" role="img" aria-label="Schéma original du musée, illustration conceptuelle" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M28 27h32m-32 0v32m444-32h-32m32 0v32M28 313h32m-32 0v-32m444 32h-32m32 0v-32" opacity=".5"/>
    {shapes[kind] ?? shapes.orbit}
  </svg>;
}

export function Artwork({ name, className = '' }) {
  const asset = art[name];
  return <figure className={'museum-art museum-art-' + (name ?? 'orbit') + ' ' + className}>
    {asset ? <><img src={asset.src} alt={asset.alt} decoding="async" /><Credit asset={asset} /></> :
      <><Illustration kind={name} /><figcaption className="museum-credit">Illustration conceptuelle · Horizon 2046</figcaption></>}
  </figure>;
}
