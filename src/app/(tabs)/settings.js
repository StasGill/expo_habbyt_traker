import { useMemo } from 'react';
import {
  ScrollView,
  StatusBar,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import useTranslation from '../../i18n/useTranslation';

export default function SettingsScreen() {
  const { colors, isDark, setThemeMode } = useTheme();
  const { languagePreference, setLanguage, t } = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const languageOptions = [
    { value: 'system', label: t('languageSystem') },
    { value: 'ru', label: t('languageRussian') },
    { value: 'en', label: t('languageEnglish') },
    { value: 'uk', label: t('languageUkrainian') },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.brand}>🌱 РИТМ</Text>
        <Text style={styles.title}>{t('settingsTitle')}</Text>
        <Text style={styles.subtitle}>
          {t('settingsSubtitle')}
        </Text>

        <Text style={styles.sectionTitle}>{t('appearance')}</Text>
        <View style={[styles.card, styles.themeCard]}>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{t('darkTheme')}</Text>
            <Text style={styles.cardDescription}>
              {t('themeDescription')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('darkTheme')}
            ios_backgroundColor={colors.borderStrong}
            onValueChange={(enabled) =>
              setThemeMode(enabled ? 'dark' : 'light')
            }
            thumbColor={colors.onAccent}
            trackColor={{
              false: colors.borderStrong,
              true: colors.accentStrong,
            }}
            value={isDark}
          />
        </View>

        <Text style={styles.sectionTitle}>{t('languageTitle')}</Text>
        <View style={[styles.card, styles.languageCard]}>
          <Text style={styles.languageHint}>{t('languageHint')}</Text>
          {languageOptions.map((option, index) => {
            const isSelected = languagePreference === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                onPress={() => setLanguage(option.value)}
                style={[
                  styles.languageOption,
                  index < languageOptions.length - 1 &&
                    styles.languageOptionDivider,
                ]}
              >
                <Text style={styles.languageOptionText}>{option.label}</Text>
                <View
                  style={[
                    styles.languageRadio,
                    isSelected && styles.languageRadioSelected,
                  ]}
                >
                  {isSelected ? <View style={styles.languageRadioDot} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>{t('timerSettings')}</Text>
        <View style={styles.card}>
          <Text style={styles.cardIcon}>🔔</Text>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{t('timerSignalTitle')}</Text>
            <Text style={styles.cardDescription}>
            {t('timerSignalDescription')}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t('dataSettings')}</Text>
        <View style={styles.card}>
          <Text style={styles.cardIcon}>🔒</Text>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{t('localStorageTitle')}</Text>
            <Text style={styles.cardDescription}>
            {t('localStorageDescription')}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 62,
    paddingBottom: 32,
  },
  brand: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3,
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '700',
    marginTop: 28,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 10,
    marginTop: 30,
    textTransform: 'uppercase',
  },
  card: {
    alignItems: 'flex-start',
    backgroundColor: colors.elevated,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 14,
    padding: 18,
  },
  themeCard: {
    alignItems: 'center',
  },
  languageCard: {
    flexDirection: 'column',
    gap: 0,
    paddingVertical: 8,
  },
  languageHint: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    paddingBottom: 8,
    paddingTop: 6,
  },
  languageOption: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 46,
    paddingVertical: 8,
  },
  languageOptionDivider: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  languageOptionText: {
    color: colors.text,
    fontSize: 14,
  },
  languageRadio: {
    alignItems: 'center',
    borderColor: colors.borderStrong,
    borderRadius: 10,
    borderWidth: 2,
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  languageRadioSelected: {
    borderColor: colors.accent,
  },
  languageRadioDot: {
    backgroundColor: colors.accent,
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  cardIcon: {
    fontSize: 22,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  cardDescription: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },
});
