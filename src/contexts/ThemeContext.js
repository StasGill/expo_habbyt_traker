import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useTranslation from '../i18n/useTranslation';

const THEME_STORAGE_KEY = '@little-steps/theme-v1';

const PALETTES = {
  light: {
    background: '#F6F5F0',
    elevated: '#F9F8F3',
    surface: '#FFFFFF',
    surfaceMuted: '#E8EDE5',
    surfaceSelected: '#E6ECE4',
    text: '#293A30',
    textStrong: '#26392F',
    textPrimary: '#303C33',
    textSecondary: '#83877D',
    textMuted: '#999B92',
    textFaint: '#A0A198',
    accent: '#315B48',
    accentStrong: '#315B48',
    accentLight: '#52715B',
    accentSoft: '#E8EDE5',
    accentPale: '#35624E',
    border: '#E6E7DF',
    borderStrong: '#D8DDD5',
    warning: '#9A7756',
    disabled: '#AAB8AC',
    progressCard: '#315B48',
    progressTrack: '#527460',
    progressMuted: '#D0DCCE',
    gold: '#D1AC69',
    overlay: 'rgba(27, 38, 31, 0.42)',
    onAccent: '#FFFFFF',
  },
  dark: {
    background: '#131A15',
    elevated: '#1C261F',
    surface: '#202B23',
    surfaceMuted: '#293A2E',
    surfaceSelected: '#2C3D31',
    text: '#E5EDE6',
    textStrong: '#F0F4EF',
    textPrimary: '#E0E9E1',
    textSecondary: '#B1BDB3',
    textMuted: '#A0ACA2',
    textFaint: '#8B978D',
    accent: '#91B99B',
    accentStrong: '#315B48',
    accentLight: '#91B99B',
    accentSoft: '#293A2E',
    accentPale: '#91B99B',
    border: '#3A493E',
    borderStrong: '#46564A',
    warning: '#D7AE78',
    disabled: '#506454',
    progressCard: '#223A2B',
    progressTrack: '#3A5442',
    progressMuted: '#CFD9D0',
    gold: '#D7B66B',
    overlay: 'rgba(0, 0, 0, 0.64)',
    onAccent: '#F5F8F4',
  },
};

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState('light');
  const [isThemeReady, setIsThemeReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((savedMode) => {
        if (isMounted && (savedMode === 'light' || savedMode === 'dark')) {
          setMode(savedMode);
        }
      })
      .catch((error) => {
        console.error('Unable to load the saved theme.', error);
        if (isMounted) {
          Alert.alert(
            t('themeLoadErrorTitle'),
            t('themeLoadErrorBody'),
          );
        }
      })
      .finally(() => {
        if (isMounted) setIsThemeReady(true);
      });

    return () => {
      isMounted = false;
    };
  }, [t]);

  const setThemeMode = useCallback((nextMode) => {
    if (nextMode !== 'light' && nextMode !== 'dark') {
      throw new Error(`Unsupported theme mode: ${nextMode}`);
    }

    setMode(nextMode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode).catch((error) => {
      console.error('Unable to save the selected theme.', error);
      Alert.alert(
        t('themeSaveErrorTitle'),
        t('themeSaveErrorBody'),
      );
    });
  }, [t]);

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === 'dark',
      isThemeReady,
      colors: PALETTES[mode],
      setThemeMode,
    }),
    [isThemeReady, mode, setThemeMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider.');
  return context;
}
