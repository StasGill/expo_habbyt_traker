import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { setNotificationHandler } from 'expo-notifications';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as RouterThemeProvider,
} from 'expo-router';
import { Platform } from 'react-native';
import { LocaleProvider } from '../contexts/LocaleContext';
import { ThemeProvider, useTheme } from '../contexts/ThemeContext';

if (Platform.OS !== 'web') {
  SplashScreen.preventAutoHideAsync().catch((error) => {
    console.error('Unable to hold the native splash screen.', error);
  });
}

setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function AppStack() {
  const { colors, isDark } = useTheme();
  const [fontsLoaded, fontError] = useFonts(Ionicons.font);

  useEffect(() => {
    if (fontError) console.error('Unable to load navigation icon fonts.', fontError);
  }, [fontError]);

  if (!fontsLoaded && !fontError) return null;

  const baseNavigationTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseNavigationTheme,
    colors: {
      ...baseNavigationTheme.colors,
      background: colors.background,
      card: colors.background,
    },
  };

  return (
    <RouterThemeProvider value={navigationTheme}>
      <Stack
        initialRouteName="(tabs)"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="timer" />
      </Stack>
    </RouterThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <AppStack />
      </ThemeProvider>
    </LocaleProvider>
  );
}
