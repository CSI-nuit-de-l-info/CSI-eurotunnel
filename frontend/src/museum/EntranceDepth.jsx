import React from 'react';

export function EntranceDepth() {
  function drift(event) {
    if (event.pointerType !== 'mouse' || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const bounds = event.currentTarget.parentElement.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    event.currentTarget.parentElement.style.setProperty('--px', x * 28 + 'px');
    event.currentTarget.parentElement.style.setProperty('--py', y * 22 + 'px');
  }
  return <>
    <div className="hero-sky" aria-hidden="true" />
    <div className="entrance-portal" aria-hidden="true"><svg viewBox="0 0 320 320" fill="none" stroke="#dafa9d">
      <circle cx="160" cy="160" r="116" opacity=".52"/><circle cx="160" cy="160" r="126" strokeDasharray="1 7" opacity=".62"/>
      <circle cx="160" cy="160" r="105" strokeDasharray="110 38 35 50" opacity=".42"/>
      <path d="M160 18v25m0 235v25M18 160h25m235 0h25M61 61l17 17m164 164 17 17M259 61l-17 17M78 242l-17 17" opacity=".55"/>
      <path d="M60 99h13m-6-6v12m191 77h13m-7-6v12M121 63h8m-4-4v8m81 181h13m-6-6v12" opacity=".8"/>
    </svg></div>
    <div className="entrance-pointer" aria-hidden="true" onPointerMove={drift} />
  </>;
}
