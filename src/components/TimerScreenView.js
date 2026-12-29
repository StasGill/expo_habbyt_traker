import { useMemo } from 'react';
import {
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

export default function TimerScreenView({
  habitEmoji,
  habitTitle,
  hapticFailed,
  minutes,
  notificationStatus,
  onBack,
  onRetrySave,
  progress,
  seconds,
  status,
  t,
}) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.screen}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <Pressable
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
      >
        <Text style={styles.backText}>{t('back')}</Text>
      </Pressable>

      <View style={styles.content}>
        <Text style={styles.eyebrow}>{t('timerEyebrow')}</Text>
        <View style={styles.timerFace}>
          <Text style={styles.timerCaption}>
            {status === 'completed'
              ? t('timerCompletedCaption')
              : t('timerRemainingCaption')}
          </Text>
          <Text style={styles.timerDigits}>
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </Text>
          <Text style={styles.timerUnit}>{t('timerUnits')}</Text>
        </View>
        <View style={styles.habitEmojiCircle}>
          <Text style={styles.habitEmoji}>{habitEmoji}</Text>
        </View>
        <Text style={styles.habitTitle}>{habitTitle}</Text>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>

        {status === 'completed' ? (
          <View style={styles.result}>
            <Text style={styles.resultEmoji}>🌱</Text>
            <Text style={styles.resultTitle}>{t('habitCompleted')}</Text>
            <Text style={styles.resultText}>{t('timerSuccess')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onBack}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryButtonText}>{t('returnToHabits')}</Text>
            </Pressable>
          </View>
        ) : status === 'error' ? (
          <View style={styles.result}>
            <Text style={styles.resultTitle}>{t('timerNotificationTitle')}</Text>
            <Text style={styles.resultText}>{t('timerFailed')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onRetrySave}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryButtonText}>{t('retrySave')}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.statusMessages}>
            <Text style={styles.encouragement}>
              {status === 'saving' ? t('saving') : t('encouragement')}
            </Text>
            {notificationStatus === 'denied' ||
            notificationStatus === 'error' ||
            notificationStatus === 'unavailable' ? (
              <Text style={styles.signalWarning}>
                {notificationStatus === 'denied'
                  ? t('notificationPermissionWarning')
                  : t('notificationUnavailableWarning')}
              </Text>
            ) : null}
            {hapticFailed ? (
              <Text style={styles.signalWarning}>
                {t('hapticUnavailableWarning')}
              </Text>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 22,
      paddingTop: 62,
      paddingBottom: 32,
    },
    backButton: {
      alignSelf: 'flex-start',
      paddingVertical: 8,
      paddingRight: 12,
    },
    backText: {
      color: colors.accent,
      fontSize: 15,
      fontWeight: '600',
    },
    content: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingBottom: 36,
    },
    eyebrow: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 2,
    },
    habitEmojiCircle: {
      width: 64,
      height: 64,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceMuted,
      borderRadius: 32,
      marginTop: 16,
    },
    habitEmoji: {
      fontSize: 32,
    },
    habitTitle: {
      color: colors.text,
      fontSize: 25,
      fontWeight: '700',
      textAlign: 'center',
      marginTop: 10,
    },
    timerFace: {
      width: 250,
      height: 250,
      borderRadius: 125,
      borderColor: colors.borderStrong,
      borderWidth: 9,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 42,
    },
    timerCaption: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 2,
    },
    timerDigits: {
      color: colors.accent,
      fontSize: 54,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      marginTop: 8,
    },
    timerUnit: {
      color: colors.textFaint,
      fontSize: 11,
      marginTop: 3,
    },
    progressTrack: {
      width: '100%',
      maxWidth: 310,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.surfaceMuted,
      overflow: 'hidden',
      marginTop: 30,
    },
    progressFill: {
      height: '100%',
      borderRadius: 4,
      backgroundColor: colors.gold,
    },
    encouragement: {
      color: colors.textSecondary,
      fontSize: 13,
      textAlign: 'center',
      marginTop: 24,
    },
    statusMessages: {
      alignItems: 'center',
      width: '100%',
    },
    signalWarning: {
      color: colors.warning,
      fontSize: 11,
      lineHeight: 16,
      textAlign: 'center',
      marginTop: 10,
      maxWidth: 290,
    },
    result: {
      alignItems: 'center',
      width: '100%',
      marginTop: 24,
    },
    resultEmoji: {
      fontSize: 31,
    },
    resultTitle: {
      color: colors.accent,
      fontSize: 20,
      fontWeight: '700',
      textAlign: 'center',
      marginTop: 5,
    },
    resultText: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 19,
      textAlign: 'center',
      marginTop: 7,
      maxWidth: 290,
    },
    primaryButton: {
      width: '100%',
      maxWidth: 310,
      alignItems: 'center',
      backgroundColor: colors.accentStrong,
      paddingVertical: 15,
      borderRadius: 16,
      marginTop: 18,
    },
    primaryButtonText: {
      color: colors.onAccent,
      fontSize: 14,
      fontWeight: '700',
    },
    pressed: {
      opacity: 0.76,
    },
  });
