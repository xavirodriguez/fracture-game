import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import {
  DEFAULT_LOCALE,
  formatText,
  getIntlLocale,
  getMessages,
  setCurrentLocale,
  type FractureLocale,
  type FractureMessages,
} from '../fracture/i18n';

interface I18nContextValue {
  locale: FractureLocale;
  intlLocale: string;
  messages: FractureMessages;
  setLocale: (locale: FractureLocale) => void;
  fmt: (template: string, params: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  intlLocale: getIntlLocale(DEFAULT_LOCALE),
  messages: getMessages(DEFAULT_LOCALE),
  setLocale: () => undefined,
  fmt: formatText,
});

interface I18nProviderProps {
  locale: FractureLocale;
  onChangeLocale: (locale: FractureLocale) => void;
  children: ReactNode;
}

export function I18nProvider({ locale, onChangeLocale, children }: I18nProviderProps) {
  // Sincronización inmediata para renderers, simulación y helpers headless
  setCurrentLocale(locale);

  useEffect(() => {
    setCurrentLocale(locale);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      const desc = getMessages(locale).meta.description;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', desc);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', desc);
    }
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      intlLocale: getIntlLocale(locale),
      messages: getMessages(locale),
      setLocale: onChangeLocale,
      fmt: formatText,
    }),
    [locale, onChangeLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
