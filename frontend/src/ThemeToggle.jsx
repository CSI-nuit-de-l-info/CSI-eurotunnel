import React, { useEffect, useState } from 'react';
import { readStorage, saveStorage } from '../museum.js';

export function ThemeToggle() {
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

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f7f6f0' : '#10131a';
  }, [theme]);

  return <button className="theme-toggle" type="button" aria-pressed={theme === 'dark'}
    onClick={() => {
      const next = theme === 'dark' ? 'light' : 'dark';
      saveStorage('horizon2046-theme', next);
      setTheme(next);
    }}>
    <span aria-hidden="true">{theme === 'dark' ? '☾' : '☀'}</span> Mode sombre
  </button>;
}
