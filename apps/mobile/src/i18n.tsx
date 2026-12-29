import React, { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  DEFAULT_LOCALE,
  formatText,
  getIntlLocale,
  getMessages,
  setCurrentLocale,
  type FractureLocale,
  type FractureMessages,
} from './fractureCore';

interface MobileI18nContextValue {
  locale: FractureLocale;
  intlLocale: string;
  messages: FractureMessages;
  setLocale: (locale: FractureLocale) => void;
  fmt: (template: string, params: Record<string, string | number>) => string;
}

const MobileI18nContext = createContext<MobileI18nContextValue>({
  locale: DEFAULT_LOCALE,
  intlLocale: getIntlLocale(DEFAULT_LOCALE),
  messages: getMessages(DEFAULT_LOCALE),
  setLocale: () => undefined,
  fmt: formatText,
});

interface MobileI18nProviderProps {
  locale: FractureLocale;
  onChangeLocale: (locale: FractureLocale) => void;
  children: ReactNode;
}

export function MobileI18nProvider({
  locale,
  onChangeLocale,
  children,
}: MobileI18nProviderProps) {
  setCurrentLocale(locale);

  const value = useMemo<MobileI18nContextValue>(
    () => ({
      locale,
      intlLocale: getIntlLocale(locale),
      messages: getMessages(locale),
      setLocale: onChangeLocale,
      fmt: formatText,
    }),
    [locale, onChangeLocale],
  );

  return (
    <MobileI18nContext.Provider value={value}>
      {children}
    </MobileI18nContext.Provider>
  );
}

export function useMobileI18n(): MobileI18nContextValue {
  return useContext(MobileI18nContext);
}
