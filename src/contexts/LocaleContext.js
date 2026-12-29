import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocales } from 'expo-localization';
import {
  getSupportedLanguage,
  translate,
} from '../i18n/translations';

const LANGUAGE_STORAGE_KEY = '@little-steps/language-v1';
const LANGUAGE_PREFERENCES = ['system', 'ru', 'en', 'uk'];
const LocaleContext = createContext(null);

export function LocaleProvider({ children }) {
  const locales = useLocales();
  const systemLanguage = getSupportedLanguage(locales);
  const [languagePreference, setLanguagePreference] = useState('system');
  const [isLanguageReady, setIsLanguageReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      .then((savedPreference) => {
        if (
          isMounted &&
          LANGUAGE_PREFERENCES.includes(savedPreference)
        ) {
          setLanguagePreference(savedPreference);
        }
      })
      .catch((error) => {
        console.error('Unable to load the saved language preference.', error);
        if (isMounted) {
          Alert.alert(
            translate(systemLanguage, 'languageLoadErrorTitle'),
            translate(systemLanguage, 'languageLoadErrorBody'),
          );
        }
      })
      .finally(() => {
        if (isMounted) setIsLanguageReady(true);
      });

    return () => {
      isMounted = false;
    };
  }, [systemLanguage]);

  const setLanguage = useCallback(
    (nextPreference) => {
      if (!LANGUAGE_PREFERENCES.includes(nextPreference)) {
        throw new Error(`Unsupported language preference: ${nextPreference}`);
      }

      setLanguagePreference(nextPreference);
      AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, nextPreference).catch(
        (error) => {
          console.error('Unable to save the selected language.', error);
          const language =
            nextPreference === 'system' ? systemLanguage : nextPreference;
          Alert.alert(
            translate(language, 'languageSaveErrorTitle'),
            translate(language, 'languageSaveErrorBody'),
          );
        },
      );
    },
    [systemLanguage],
  );

  const language =
    languagePreference === 'system' ? systemLanguage : languagePreference;
  const value = useMemo(
    () => ({
      language,
      languagePreference,
      systemLanguage,
      isLanguageReady,
      setLanguage,
    }),
    [
      isLanguageReady,
      language,
      languagePreference,
      setLanguage,
      systemLanguage,
    ],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale must be used inside LocaleProvider.');
  return context;
}
