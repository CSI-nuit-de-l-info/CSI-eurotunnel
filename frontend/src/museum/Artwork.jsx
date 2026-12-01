import React from 'react';
import { art } from './art.js';

export function Credit({ asset }) {
  return <figcaption className="museum-credit">{asset.caption} · <a href={asset.url}>{asset.credit}</a></figcaption>;
}

function Illustration({ kind }) {
  const shapes = {
    refuge: <><path fill="#243851" d="M0 306 125 124 196 230 293 69 500 302V340H0Z"/><path fill="#324a5b" d="M0 315 110 237 200 274 328 157 500 301V340H0Z"/><path d="M165 273l81-32 76-51 101-20" strokeDasharray="5 6"/><path fill="#dafa9d" d="M300 209v-27l20-16 20 16v25h-40Z"/><circle cx="423" cy="170" r="12"/></>,
    cooling: <><path fill="#223f49" d="M58 288 270 173 449 254 242 325Z"/><path fill="#46777c" d="M123 206v-79l75-40 79 39v78l-79 44Z"/><path fill="#72a99d" d="M198 164 277 126v78l-79 44Z"/><path d="M198 164 123 127m75 37v84m71-10 78-43 62 29-74 43Zm67-70v-39m-16 17h31"/><circle cx="374" cy="86" r="27"/></>,
    atlas: <><path fill="#214a53" d="M2 226 242 102 498 208 260 334Z"/><path fill="#7ca897" d="M2 226 242 102l83 34-49 30 29 31-85 47-26 43Z"/><path d="M228 275 399 185m-132 114 180-95M214 241l136-71" opacity=".5"/><path d="M308 215l44-48 49 44" strokeDasharray="3 5"/><circle cx="308" cy="215" r="11" fill="#dafa9d"/><circle cx="352" cy="167" r="7"/><circle cx="401" cy="211" r="7"/></>,
    biology: <><path d="M65 229C135 95 214 264 284 127S406 143 446 81" strokeWidth="8" opacity=".75"/><path d="M95 226C165 92 244 261 314 124S436 140 476 78" opacity=".6"/><circle cx="128" cy="152" r="40"/><circle cx="335" cy="224" r="64" fill="currentColor" fillOpacity=".12"/><circle cx="335" cy="224" r="22"/></>,
    compute: <><path d="M105 56h290v228H105z M105 112h290m-290 56h290m-290 56h290M178 56v228m72-228v228m72-228v228"/><circle cx="178" cy="112" r="17" fill="currentColor"/><circle cx="322" cy="224" r="17"/><circle cx="250" cy="168" r="17" fill="currentColor"/></>,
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

export function Artwork({ name, className = '', loading }) {
  const asset = art[name];
  return <figure className={'museum-art museum-art-' + (name ?? 'orbit') + ' ' + className}>
    {asset ? <><img src={asset.src} alt={asset.alt} decoding="async" loading={loading} /><Credit asset={asset} /></> :
      <><Illustration kind={name} /><figcaption className="museum-credit">Illustration conceptuelle · Horizon 2046</figcaption></>}
  </figure>;
}
