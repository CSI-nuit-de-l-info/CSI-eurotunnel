import React, { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { readStorage, saveStorage } from '../../museum.js';

const storageKey = 'horizon2046-locale';
const supported = value => value === 'fr' || value === 'en';

function languageTools(locale) {
  const tag = locale === 'en' ? 'en-GB' : 'fr-FR';
  return {
    t(french, english) {
      if (french && typeof french === 'object') return french[locale] ?? french.fr;
      return locale === 'en' ? english ?? french : french;
    },
    formatDate(value, options) {
      return new Intl.DateTimeFormat(tag, options).format(value);
    },
    formatNumber(value, options) {
      return new Intl.NumberFormat(tag, options).format(value);
    },
  };
}

const LocaleContext = createContext({
  locale: 'fr',
  preference: 'fr',
  overridden: false,
  setPreference: () => {},
  ...languageTools('fr'),
});

export function LocaleProvider({ override, children }) {
  const [preference, updatePreference] = useState(() => {
    const saved = readStorage(storageKey, null);
    return saved?.version === 1 && supported(saved.preference) ? saved.preference : 'fr';
  });
  const setPreference = useCallback(value => {
    if (!supported(value)) return;
    updatePreference(value);
    saveStorage(storageKey, { version: 1, preference: value });
  }, []);
  const overridden = supported(override);
  const locale = overridden ? override : preference;

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo(() => ({
    locale, preference, overridden, setPreference, ...languageTools(locale),
  }), [locale, preference, overridden, setPreference]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}
