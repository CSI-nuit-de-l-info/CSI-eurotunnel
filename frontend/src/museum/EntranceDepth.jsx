import React from 'react';
import { MuseumLink } from './Links.jsx';

const rings = [
  [286, 245, 42, 53, .48], [302, 238, 67, 84, .57],
  [317, 231, 102, 127, .73], [330, 224, 147, 178, 1],
];

const sparks = Array.from({ length: 44 }, (_, index) => {
  const angle = index * 2.39996;
  const distance = 37 + index * 4.45;
  return [318 + Math.cos(angle) * distance * 1.36, 226 + Math.sin(angle) * distance, index % 7 === 0 ? 2 : .83];
});

export function EntranceDepth({ navigate }) {
  function drift(event) {
    if (event.pointerType !== 'mouse' || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const scene = event.currentTarget.parentElement;
    const bounds = scene.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    scene.style.setProperty('--px', x * 22 + 'px');
    scene.style.setProperty('--py', y * 18 + 'px');
  }

  return <>
    <div className="entrance-backdrop" aria-hidden="true"><div className="hero-sky" /></div>
    <div className="entrance-pointer" aria-hidden="true" onPointerMove={drift} />
    <div className="entrance-portal" aria-hidden="true">
      <svg viewBox="0 0 660 470" fill="none">
        <defs>
          <radialGradient id="portal-air">
            <stop stopColor="#111d34" stopOpacity=".98"/>
            <stop offset=".34" stopColor="#314467" stopOpacity=".94"/>
            <stop offset=".55" stopColor="#5fa8ba" stopOpacity=".36"/>
            <stop offset=".75" stopColor="#669ca7" stopOpacity=".13"/>
            <stop offset="1" stopColor="#627895" stopOpacity="0"/>
          </radialGradient>
          <radialGradient id="portal-core">
            <stop stopColor="#f7ffe1"/>
            <stop offset=".15" stopColor="#d4f9cc" stopOpacity=".8"/>
            <stop offset=".55" stopColor="#76d7ce" stopOpacity=".26"/>
            <stop offset="1" stopColor="#76d7ce" stopOpacity="0"/>
          </radialGradient>
          <linearGradient id="portal-metal" x1="0" x2="1" y2="1">
            <stop stopColor="#4e738a"/>
            <stop offset=".3" stopColor="#e5f8bf"/>
            <stop offset=".53" stopColor="#4b7d8e"/>
            <stop offset=".78" stopColor="#152124"/>
            <stop offset="1" stopColor="#f7be83"/>
          </linearGradient>
          <linearGradient id="portal-light" x1="0" x2="1" y2="1">
            <stop stopColor="#fbe2ad"/>
            <stop offset=".23" stopColor="#fbffc7"/>
            <stop offset=".5" stopColor="#8de3cb"/>
            <stop offset=".74" stopColor="#3e6d90"/>
            <stop offset="1" stopColor="#ffd294"/>
          </linearGradient>
        </defs>
        <ellipse cx="328" cy="228" rx="315" ry="220" fill="url(#portal-air)"/>
        <g fill="#e7facf">{sparks.map(([x,y,r], index) =>
          <circle key={index} cx={x} cy={y} r={r} opacity={index % 3 === 0 ? .74 : .29}/>)}</g>
        <g stroke="#ace8ce" strokeOpacity=".2">
          <path d="M222 77 271 198m142-129-92 127m164 134-170-70M247 404l33-131M172 270l82-20M489 173l-164 57"/>
          <path d="M201 130 270 216m192 134-135-79M358 407l-61-124M497 238l-164 12"/>
        </g>
        <ellipse cx="283" cy="244" rx="72" ry="86" fill="url(#portal-core)"/>
        {rings.map(([x,y,rx,ry,opacity]) => <g key={rx} transform={`rotate(20 ${x} ${y})`} opacity={opacity}>
          <ellipse cx={x+8} cy={y+4} rx={rx} ry={ry} stroke="#142633" strokeWidth="15"/>
          <ellipse cx={x+4} cy={y+2} rx={rx} ry={ry} stroke="url(#portal-metal)" strokeWidth="13"/>
          <ellipse cx={x} cy={y} rx={rx} ry={ry} stroke="#a8fbcb" strokeOpacity=".24" strokeWidth="21"/>
          <ellipse cx={x} cy={y} rx={rx} ry={ry} stroke="url(#portal-light)" strokeWidth="5"/>
          <ellipse cx={x-2} cy={y-2} rx={rx+1} ry={ry+1} stroke="#ecffe0" strokeOpacity=".77" strokeWidth="1.2"/>
        </g>)}
        <path d="M202 109c46-62 110-80 169-70M473 269c-17 65-63 118-110 140" stroke="#efffce" strokeWidth="2" strokeLinecap="round" opacity=".8"/>
        <path d="M187 359l73-49m164-197 79-52m-45 299 72 37" stroke="#f6deb5" strokeLinecap="round" opacity=".35"/>
      </svg>
    </div>
    <MuseumLink className="portal-entry" route={{ page: 'timeline' }} navigate={navigate} onPointerMove={drift}>
      <span className="portal-entry-icon" aria-hidden="true">↗</span><span>Entrer dans le portail</span>
    </MuseumLink>
  </>;
}
