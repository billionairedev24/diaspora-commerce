import { type CatalogFile, createTranslator, type Locale, type Messages, messagesOf, type Translator, type Vars } from '@afrotransact/i18n';
import { useI18n } from '@afrotransact/i18n/react';
import { useMemo } from 'react';

import ar from './ar.json';
import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import yo from './yo.json';

/* The product builder carries its own catalogue (the Seller Center keys it uses), so the staff console shows it in every
   locale too. Seller Center keeps the same keys in its own catalogue. */

export type MessageKey = Exclude<keyof typeof en, '$meta'>;
export type { Translator, Vars };

export const BUILDER_CATALOGS: Record<Locale, CatalogFile> = { en, fr, es, ar, yo };
const EN = messagesOf(en) as Record<MessageKey, string>;

const cache = new Map<Locale, Messages>();
function messagesFor(locale: Locale): Messages | undefined {
  if (locale === 'en') return undefined;
  let m = cache.get(locale);
  if (!m) {
    m = messagesOf(BUILDER_CATALOGS[locale]);
    cache.set(locale, m);
  }
  return m;
}

export function builderTranslator(locale: Locale): Translator<MessageKey> {
  return createTranslator(EN, locale, messagesFor(locale));
}

/** The active locale's translator for the builder. */
export function useT(): Translator<MessageKey> {
  const { locale } = useI18n();
  return useMemo(() => builderTranslator(locale), [locale]);
}
