import { useMemo } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import useTranslation from '../i18n/useTranslation';

export default function BottomNavigation({ state, insets }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const selectedTab = state.routes[state.index]?.name;

  const requestNewHabit = () => {
    router.navigate({
      pathname: '/',
      params: { addHabitRequest: String(Date.now()) },
    });
  };

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(insets?.bottom ?? 0, 8) },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('navHome')}
        accessibilityState={{ selected: selectedTab === 'index' }}
        onPress={() => router.navigate('/')}
        style={styles.item}
      >
        <Ionicons
          color={selectedTab === 'index' ? colors.accent : colors.textFaint}
          name={selectedTab === 'index' ? 'home' : 'home-outline'}
          size={23}
        />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('navAdd')}
        onPress={requestNewHabit}
        style={styles.item}
      >
        <View style={styles.addButton}>
          <Ionicons color={colors.onAccent} name="add" size={28} />
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('navSettings')}
        accessibilityState={{ selected: selectedTab === 'settings' }}
        onPress={() => router.navigate('/settings')}
        style={styles.item}
      >
        <Ionicons
          color={selectedTab === 'settings' ? colors.accent : colors.textFaint}
          name={selectedTab === 'settings' ? 'settings' : 'settings-outline'}
          size={22}
        />
      </Pressable>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: colors.elevated,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  item: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 52,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.accentStrong,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
});
