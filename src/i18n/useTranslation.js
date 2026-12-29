import { useCallback } from 'react';
import { useLocale } from '../contexts/LocaleContext';
import { translate, translations } from './translations';

export default function useTranslation() {
  const locale = useLocale();
  const { language } = locale;
  const t = useCallback(
    (key, params) => translate(language, key, params),
    [language],
  );

  return { ...locale, strings: translations[language], t };
}
