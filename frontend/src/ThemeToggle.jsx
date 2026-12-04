import React, { useEffect, useLayoutEffect, useState } from 'react';
import { readStorage, saveStorage } from '../museum.js';

export function ThemeToggle({ override = null, locale = 'fr' }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: light)');
    function followSystem(event) {
      const saved = readStorage('horizon2046-theme', null);
      if (saved !== 'light' && saved !== 'dark') setTheme(event.matches ? 'light' : 'dark');
    }
    media.addEventListener('change', followSystem);
    return () => media.removeEventListener('change', followSystem);
  }, []);

  useLayoutEffect(() => {
    const effective = override ?? theme;
    document.documentElement.dataset.theme = effective;
    document.querySelector('meta[name="theme-color"]').content = effective === 'light' ? '#f2f4f8' : '#070b16';
  }, [theme, override]);

  const next = theme === 'dark' ? 'light' : 'dark';
  const french = locale !== 'en';
  const label = next === 'light' ? (french ? 'Thème clair' : 'Light theme') : (french ? 'Thème sombre' : 'Dark theme');
  const action = override ? (french ? `Préférence après le tunnel : ${label}` : `Preference after the tunnel: ${label}`)
    : french ? `Activer le ${label.toLocaleLowerCase('fr')}` : `Activate ${label.toLocaleLowerCase('en')}`;

  return <button className="theme-toggle" type="button" aria-label={action} title={action}
    onClick={() => {
      saveStorage('horizon2046-theme', next);
      setTheme(next);
    }}>
    <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>{' '}
    {override ? action : label}
  </button>;
}
