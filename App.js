import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import { cancelScheduledNotificationAsync } from 'expo-notifications';
import { useTheme } from './src/contexts/ThemeContext';
import useTranslation from './src/i18n/useTranslation';
import {
  pluralizeDays,
  pluralizeHabits,
  translations,
} from './src/i18n/translations';
import {
  dateKey,
  DEFAULT_TIMER_DURATION_MINUTES,
  STORAGE_KEY,
  waitForPendingTimerExit,
} from './src/lib/habitStorage';
const COLORS = ['#E8B56B', '#93B9A5', '#B4A3D2', '#E38F79', '#82AFC4'];
const EMOJI_OPTIONS = [
  '✨',
  '💧',
  '📖',
  '🏃',
  '✍️',
  '🧘',
  '🌱',
  '🎨',
  '🎵',
  '💪',
  '🧹',
  '🌙',
];

const shiftDate = (date, amount) => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

const createInitialHabits = (t) => {
  const today = new Date();
  const recentDates = (count) =>
    Array.from({ length: count }, (_, index) =>
      dateKey(shiftDate(today, -index)),
    );

  return [
    {
      id: 'water',
      title: t('sampleWaterTitle'),
      detail: t('sampleWaterDetail'),
      icon: '💧',
      color: COLORS[0],
      completedDates: recentDates(2),
    },
    {
      id: 'reading',
      title: t('sampleReadTitle'),
      detail: t('sampleReadDetail'),
      icon: '📖',
      color: COLORS[1],
      completedDates: recentDates(1),
    },
    {
      id: 'movement',
      title: t('sampleMoveTitle'),
      detail: t('sampleMoveDetail'),
      icon: '🏃',
      color: COLORS[2],
      completedDates: [],
    },
    {
      id: 'journal',
      title: t('sampleJournalTitle'),
      detail: t('sampleJournalDetail'),
      icon: '✍️',
      color: COLORS[3],
      completedDates: recentDates(3),
    },
  ];
};

const SAMPLE_HABIT_TRANSLATIONS = {
  water: ['sampleWaterTitle', 'sampleWaterDetail'],
  reading: ['sampleReadTitle', 'sampleReadDetail'],
  movement: ['sampleMoveTitle', 'sampleMoveDetail'],
  journal: ['sampleJournalTitle', 'sampleJournalDetail'],
};

const localizeSampleHabits = (habits, t) =>
  habits.map((habit) => {
    const translationKeys = SAMPLE_HABIT_TRANSLATIONS[habit.id];
    if (!translationKeys) return habit;

    const [titleKey, detailKey] = translationKeys;
    const isUneditedSample = Object.values(translations).some(
      (dictionary) =>
        habit.title === dictionary[titleKey] &&
        habit.detail === dictionary[detailKey],
    );
    if (!isUneditedSample) return habit;

    const title = t(titleKey);
    const detail = t(detailKey);
    return habit.title === title && habit.detail === detail
      ? habit
      : { ...habit, title, detail };
  });

const getStreak = (completedDates) => {
  const completed = new Set(completedDates);
  let date = new Date();
  if (!completed.has(dateKey(date))) date = shiftDate(date, -1);

  let streak = 0;
  while (completed.has(dateKey(date))) {
    streak += 1;
    date = shiftDate(date, -1);
  }
  return streak;
};

const hasTimerDetails = (habit) =>
  Number.isFinite(habit.timerStartedAt) &&
  Number.isInteger(habit.timerDurationMinutes) &&
  habit.timerDurationMinutes >= 1 &&
  habit.timerDurationMinutes <= 1440;

const hasPausedTimer = (habit) =>
  hasTimerDetails(habit) &&
  Number.isInteger(habit.timerPausedRemainingSeconds) &&
  habit.timerPausedRemainingSeconds > 0;

const hasTimer = (habit) => hasTimerDetails(habit) && !hasPausedTimer(habit);

const getHabitTimerDuration = (habit) =>
  Number.isInteger(habit.durationMinutes) &&
  habit.durationMinutes >= 1 &&
  habit.durationMinutes <= 1440
    ? habit.durationMinutes
    : DEFAULT_TIMER_DURATION_MINUTES;

export default function App() {
  const router = useRouter();
  const { colors, isDark, isThemeReady } = useTheme();
  const { isLanguageReady, language, strings, t } = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const routeParams = useLocalSearchParams();
  const requestedAddHabit = Array.isArray(routeParams.addHabitRequest)
    ? routeParams.addHabitRequest[0]
    : routeParams.addHabitRequest;
  const [habits, setHabits] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isAddModalVisible, setAddModalVisible] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState(EMOJI_OPTIONS[0]);
  const [durationInput, setDurationInput] = useState('');
  const [editingHabitId, setEditingHabitId] = useState(null);
  const [showStartupSplash, setShowStartupSplash] = useState(true);
  const durationInputRef = useRef(null);
  const habitsRef = useRef(habits);
  const announcedTimerKeys = useRef(new Set());
  const [isReady, setIsReady] = useState(false);

  useFocusEffect(
    useCallback(() => {
    if (!isLanguageReady) return undefined;

    let isMounted = true;

    const loadHabits = async () => {
      try {
        await waitForPendingTimerExit();
        const savedHabits = await AsyncStorage.getItem(STORAGE_KEY);
        if (!isMounted) return;
        if (savedHabits) {
          const parsedHabits = JSON.parse(savedHabits);
          if (Array.isArray(parsedHabits)) {
            setHabits(localizeSampleHabits(parsedHabits, t));
          } else {
            setHabits(createInitialHabits(t));
          }
        } else {
          setHabits(createInitialHabits(t));
        }
      } catch {
        if (isMounted) {
          setHabits(createInitialHabits(t));
          Alert.alert(t('loadHabitsErrorTitle'), t('loadHabitsErrorBody'));
        }
      } finally {
        if (isMounted) setIsReady(true);
      }
    };

    loadHabits();
    return () => {
      isMounted = false;
    };
    }, [isLanguageReady, t]),
  );

  useEffect(() => {
    if (!isReady) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(habits)).catch(() => {
      Alert.alert(t('saveErrorTitle'), t('tryAgain'));
    });
  }, [habits, isReady, t]);

  useEffect(() => {
    if (!isReady || !isThemeReady || !isLanguageReady) return undefined;
    if (Platform.OS !== 'web') SplashScreen.hide();

    const timeoutId = setTimeout(() => setShowStartupSplash(false), 700);
    return () => clearTimeout(timeoutId);
  }, [isLanguageReady, isReady, isThemeReady]);

  useEffect(() => {
    habitsRef.current = habits;
  }, [habits]);

  useFocusEffect(
    useCallback(() => {
      const updateTimers = () => {
        const now = Date.now();

        const expiredTimers = habitsRef.current.filter(
          (habit) =>
            hasTimer(habit) &&
            now >= habit.timerStartedAt + habit.timerDurationMinutes * 60_000,
        );
        if (expiredTimers.length === 0) return;

        const today = dateKey(new Date(now));
        const expiredTimerKeys = new Set(
          expiredTimers.map((habit) => `${habit.id}:${habit.timerStartedAt}`),
        );

        expiredTimers.forEach((habit) => {
          const timerKey = `${habit.id}:${habit.timerStartedAt}`;
          if (announcedTimerKeys.current.has(timerKey)) return;
          announcedTimerKeys.current.add(timerKey);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
            (error) => {
              console.error('Unable to play the timer completion haptic.', error);
              Alert.alert(t('hapticErrorTitle'), t('habitMarkedComplete'));
            },
          );
        });

        setHabits((currentHabits) =>
          currentHabits.map((habit) => {
            const timerKey = `${habit.id}:${habit.timerStartedAt}`;
            if (!expiredTimerKeys.has(timerKey) || !hasTimer(habit)) return habit;

            const completedDates = Array.isArray(habit.completedDates)
              ? habit.completedDates
              : [];
            return {
              ...habit,
              completedDates: completedDates.includes(today)
                ? completedDates
                : [...completedDates, today],
              timerStartedAt: null,
              timerDurationMinutes: null,
              timerPausedRemainingSeconds: null,
              timerNotificationScheduled: false,
              timerNotificationId: null,
            };
          }),
        );
      };

      const intervalId = setInterval(updateTimers, 1000);
      return () => clearInterval(intervalId);
    }, [t]),
  );

  const weekDays = useMemo(() => {
    const today = new Date();
    const mondayOffset = (today.getDay() + 6) % 7;
    const monday = shiftDate(today, -mondayOffset);
    return Array.from({ length: 7 }, (_, index) => shiftDate(monday, index));
  }, []);

  const selectedKey = dateKey(selectedDate);
  const completedCount = habits.filter((habit) =>
    habit.completedDates.includes(selectedKey),
  ).length;
  const progress = habits.length ? completedCount / habits.length : 0;
  const isToday = selectedKey === dateKey(new Date());
  const dateLabel = isToday
    ? t('today')
    : t('dateLabel', {
        day: selectedDate.getDate(),
        month: strings.months[selectedDate.getMonth()],
      });

  const toggleHabit = (habitId) => {
    const key = selectedKey;
    const habitToToggle = habits.find((habit) => habit.id === habitId);
    const shouldStopTimer =
      key === dateKey(new Date()) &&
      habitToToggle &&
      (hasTimer(habitToToggle) || hasPausedTimer(habitToToggle));
    if (shouldStopTimer) {
      if (habitToToggle.timerNotificationId) {
        cancelScheduledNotificationAsync(habitToToggle.timerNotificationId).catch(
          (error) => console.error('Unable to cancel the habit timer notification.', error),
        );
      }
      announcedTimerKeys.current.delete(
        `${habitToToggle.id}:${habitToToggle.timerStartedAt}`,
      );
    }

    setHabits((currentHabits) =>
      currentHabits.map((habit) => {
        if (habit.id !== habitId) return habit;
        const completedDates = Array.isArray(habit.completedDates)
          ? habit.completedDates
          : [];
        const isCompleted = completedDates.includes(key);
        return {
          ...habit,
          completedDates: isCompleted
            ? completedDates.filter((date) => date !== key)
            : [...completedDates, key],
          ...(shouldStopTimer
            ? {
                timerStartedAt: null,
                timerDurationMinutes: null,
                timerPausedRemainingSeconds: null,
                timerNotificationScheduled: false,
                timerNotificationId: null,
              }
            : {}),
        };
      }),
    );
  };

  const startHabitTimer = async (habit) => {
    let currentHabits = habitsRef.current;
    let timerHabit = currentHabits.find((item) => item.id === habit.id);
    try {
      const savedHabits = await AsyncStorage.getItem(STORAGE_KEY);
      if (savedHabits) {
        const parsedHabits = JSON.parse(savedHabits);
        if (!Array.isArray(parsedHabits)) {
          throw new Error('Не удалось прочитать список привычек.');
        }
        currentHabits = parsedHabits;
        timerHabit = currentHabits.find((item) => item.id === habit.id);
        habitsRef.current = currentHabits;
        setHabits(currentHabits);
      }
    } catch {
      Alert.alert(t('startTimerErrorTitle'), t('tryAgain'));
      return;
    }

    if (!timerHabit) return;
    const now = Date.now();
    const timerIsPaused = hasPausedTimer(timerHabit);
    const timerIsActive =
      hasTimer(timerHabit) &&
      now < timerHabit.timerStartedAt + timerHabit.timerDurationMinutes * 60_000;
    const timerDuration =
      timerIsActive || timerIsPaused
        ? timerHabit.timerDurationMinutes
        : getHabitTimerDuration(timerHabit);
    const pausedRemainingSeconds = timerIsPaused
      ? Math.min(
          timerHabit.timerPausedRemainingSeconds,
          timerDuration * 60,
        )
      : null;
    const startedAt = timerIsActive
      ? timerHabit.timerStartedAt
      : timerIsPaused
        ? now - (timerDuration * 60 - pausedRemainingSeconds) * 1000
        : now;

    if (!timerIsActive && timerHabit.timerNotificationId) {
      try {
        await cancelScheduledNotificationAsync(timerHabit.timerNotificationId);
      } catch (error) {
        console.error('Unable to cancel the previous habit timer notification.', error);
        Alert.alert(
          t('resumeTimerErrorTitle'),
          t('cancelOldNotificationError'),
        );
        return;
      }
    }

    if (!timerIsActive) {
      const previousTimerExpired =
        hasTimer(timerHabit) &&
        now >= timerHabit.timerStartedAt + timerHabit.timerDurationMinutes * 60_000;
      const today = dateKey(new Date(now));
      const updatedHabits = currentHabits.map((item) => {
        if (item.id !== timerHabit.id) return item;
        const completedDates = Array.isArray(item.completedDates)
          ? item.completedDates
          : [];
        return {
          ...item,
          completedDates:
            previousTimerExpired && !completedDates.includes(today)
              ? [...completedDates, today]
              : completedDates,
          timerStartedAt: startedAt,
          timerDurationMinutes: timerDuration,
          timerPausedRemainingSeconds: null,
          timerNotificationScheduled: false,
          timerNotificationId: null,
        };
      });

      try {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHabits));
        setHabits(updatedHabits);
      } catch {
        Alert.alert(t('startTimerErrorTitle'), t('tryAgain'));
        return;
      }
      announcedTimerKeys.current.delete(`${timerHabit.id}:${startedAt}`);
    }

    router.push({
      pathname: '/timer',
      params: {
        habitId: timerHabit.id,
        title: timerHabit.title,
        icon: timerHabit.icon || '✨',
        durationMinutes: String(timerDuration),
        startedAt: String(startedAt),
        notificationScheduled:
          timerIsActive && timerHabit.timerNotificationScheduled
            ? 'true'
            : 'false',
      },
    });
  };

  const openAddHabit = useCallback(() => {
    setEditingHabitId(null);
    setNewHabitName('');
    setSelectedEmoji(EMOJI_OPTIONS[0]);
    setDurationInput('');
    setAddModalVisible(true);
  }, []);

  useEffect(() => {
    if (!isReady || !requestedAddHabit) return;
    openAddHabit();
    router.setParams({ addHabitRequest: undefined });
  }, [isReady, openAddHabit, requestedAddHabit, router]);

  const openEditHabit = (habit) => {
    setEditingHabitId(habit.id);
    setNewHabitName(habit.title);
    setSelectedEmoji(habit.icon || EMOJI_OPTIONS[0]);
    setDurationInput(habit.durationMinutes ? String(habit.durationMinutes) : '');
    setAddModalVisible(true);
  };

  const closeHabitForm = () => {
    setAddModalVisible(false);
    setEditingHabitId(null);
    setNewHabitName('');
    setSelectedEmoji(EMOJI_OPTIONS[0]);
    setDurationInput('');
  };

  const showHabitActions = (habit) => {
    Alert.alert(t('habitActionTitle'), habit.title, [
      { text: t('edit'), onPress: () => openEditHabit(habit) },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(
            t('deleteHabitTitle'),
            t('deleteHabitBody', { title: habit.title }),
            [
              { text: t('cancel'), style: 'cancel' },
              {
                text: t('delete'),
                style: 'destructive',
                onPress: () => {
                  if (habit.timerNotificationId) {
                    cancelScheduledNotificationAsync(habit.timerNotificationId).catch(
                      (error) =>
                        console.error(
                          'Unable to cancel the habit timer notification.',
                          error,
                        ),
                    );
                  }
                  announcedTimerKeys.current.delete(
                    `${habit.id}:${habit.timerStartedAt}`,
                  );
                  setHabits((currentHabits) =>
                    currentHabits.filter((item) => item.id !== habit.id),
                  );
                },
              },
            ],
          ),
      },
      { text: t('cancel'), style: 'cancel' },
    ]);
  };

  const saveHabit = () => {
    const title = newHabitName.trim();
    if (!title) return;

    const trimmedDuration = durationInput.trim();
    const durationMinutes = trimmedDuration ? Number(trimmedDuration) : null;
    if (
      durationMinutes !== null &&
      (!Number.isInteger(durationMinutes) ||
        durationMinutes < 1 ||
        durationMinutes > 1440)
    ) {
      Alert.alert(t('durationInvalidTitle'), t('durationInvalidBody'));
      return;
    }

    if (editingHabitId) {
      setHabits((currentHabits) =>
        currentHabits.map((habit) =>
          habit.id === editingHabitId
            ? { ...habit, title, durationMinutes, icon: selectedEmoji }
            : habit,
        ),
      );
    } else {
      setHabits((currentHabits) => [
        {
          id: `${Date.now()}`,
          title,
          detail: t('newHabitDetail'),
          durationMinutes,
          icon: selectedEmoji,
          color: COLORS[currentHabits.length % COLORS.length],
          completedDates: [],
        },
        ...currentHabits,
      ]);
    }
    closeHabitForm();
  };

  if (showStartupSplash) {
    return (
      <View style={styles.startupSplash}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={colors.background}
        />
        <View style={styles.startupMark}>
          <Text style={styles.startupEmoji}>🌱</Text>
        </View>
        <Text style={styles.startupBrand}>РИТМ</Text>
        <Text style={styles.startupTagline}>{t('splashTagline')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.greeting}>{t('greeting')}</Text>

        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View>
              <Text style={styles.progressEyebrow}>{t('progressEyebrow')}</Text>
              <Text style={styles.progressTitle}>
                {t('progressCount', {
                  completed: completedCount,
                  total: habits.length,
                  habits: pluralizeHabits(language, habits.length),
                })}
              </Text>
            </View>
            <View style={styles.progressBadge}>
              <Text style={styles.progressPercent}>{Math.round(progress * 100)}%</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, { width: `${progress * 100}%` }]}
            />
          </View>
          <Text style={styles.progressCaption}>
            {completedCount === habits.length && habits.length > 0
              ? t('progressDone')
              : t('progressContinue')}
          </Text>
        </View>

        <View style={styles.weekHeader}>
          <Text style={styles.sectionTitle}>{t('weekTitle')}</Text>
          <Text style={styles.weekHint}>{t('weekHint')}</Text>
        </View>
        <View style={styles.weekRow}>
          {weekDays.map((day, index) => {
            const key = dateKey(day);
            const doneForDay = habits.filter((habit) =>
              habit.completedDates.includes(key),
            ).length;
            const selected = key === selectedKey;
            const currentDay = key === dateKey(new Date());
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={t('weekdayAccessibility', {
                  weekday: strings.weekdays[index],
                  day: day.getDate(),
                  month: strings.months[day.getMonth()],
                })}
                accessibilityState={{ selected }}
                onPress={() => setSelectedDate(day)}
                style={[styles.dayItem, selected && styles.dayItemSelected]}
              >
                <Text style={[styles.dayName, selected && styles.dayNameSelected]}>
                  {strings.weekdays[index]}
                </Text>
                <Text style={[styles.dayNumber, selected && styles.dayNumberSelected]}>
                  {day.getDate()}
                </Text>
                <View
                  style={[
                    styles.dayDot,
                    doneForDay > 0 && styles.dayDotDone,
                    selected && styles.dayDotSelected,
                    currentDay && doneForDay === 0 && styles.dayDotToday,
                  ]}
                />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.habitsHeader}>
          <View>
            <Text style={styles.sectionTitle}>{dateLabel}</Text>
            <Text style={styles.habitsSubtitle}>
              {isToday ? t('habitsToday') : t('habitsPast')}
            </Text>
            <Text style={styles.habitsHint}>{t('holdHabitHint')}</Text>
          </View>
          <Text style={styles.countPill}>
            {completedCount}/{habits.length}
          </Text>
        </View>

        <View style={styles.habitList}>
          {habits.map((habit) => {
            const completedDates = Array.isArray(habit.completedDates)
              ? habit.completedDates
              : [];
            const isCompleted = completedDates.includes(selectedKey);
            const streak = getStreak(completedDates);
            return (
              <View key={habit.id} style={styles.habitCard}>
                <Pressable
                  accessibilityHint={t('holdHabitHint')}
                  delayLongPress={500}
                  onPress={() => startHabitTimer(habit)}
                  onLongPress={() => showHabitActions(habit)}
                  style={styles.habitCardMain}
                >
                  <View
                    style={[
                      styles.habitIcon,
                      { backgroundColor: `${habit.color}30` },
                    ]}
                  >
                    <Text style={styles.habitEmoji}>{habit.icon}</Text>
                  </View>
                  <View style={styles.habitInfo}>
                    <Text
                      style={[
                        styles.habitTitle,
                        isCompleted && styles.habitTitleDone,
                      ]}
                    >
                      {habit.title}
                    </Text>
                    {/* <Text style={styles.habitDetail}>{habit.detail}</Text> */}
                    {habit.durationMinutes ? (
                      <Text style={styles.habitDuration}>
                        ⏱ {habit.durationMinutes} {t('durationShort')}
                      </Text>
                    ) : null}
                    <Text style={styles.streak}>
                      🔥{' '}
                      {streak > 0
                        ? t('streakCount', {
                            count: streak,
                            days: pluralizeDays(language, streak),
                          })
                        : t('streakStart')}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${t(isCompleted ? 'markDone' : 'markIncomplete')}: ${habit.title}`}
                    accessibilityState={{ checked: isCompleted }}
                    onPress={() => toggleHabit(habit.id)}
                    style={({ pressed }) => [
                      styles.checkButton,
                      isCompleted && styles.checkButtonDone,
                      pressed && styles.pressed,
                    ]}
                  >
                    {isCompleted ? <Text style={styles.checkmark}>✓</Text> : null}
                  </Pressable>
                </Pressable>
                {hasPausedTimer(habit) ? (
                  <Text style={styles.timerPausedLabel}>
                    {t('pausedTimer', {
                      minutes: Math.ceil(habit.timerPausedRemainingSeconds / 60),
                    })}
                  </Text>
                ) : null}
              </View>
            );
          })}
          {habits.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🌿</Text>
              <Text style={styles.emptyTitle}>{t('emptyTitle')}</Text>
              <Text style={styles.emptyText}>{t('emptyText')}</Text>
            </View>
          ) : null}
        </View>

        {/* <Pressable
          accessibilityRole="button"
          onPress={openAddHabit}
          style={({ pressed }) => [styles.addHabitLink, pressed && styles.pressed]}
        >
          <Text style={styles.addHabitLinkText}>＋  {t('addHabit')}</Text>
        </Pressable>
        <Text style={styles.footer}>{t('footer')}</Text> */}
      </ScrollView>

      <Modal
        animationType="fade"
        transparent
        visible={isAddModalVisible}
        onRequestClose={closeHabitForm}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalKeyboardAvoiding}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('dismissHabitForm')}
              onPress={closeHabitForm}
              style={styles.modalBackdropDismiss}
            />
            <ScrollView
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={styles.modalFormScrollView}
            >
              <View style={styles.modalCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('close')}
                  onPress={closeHabitForm}
                  style={styles.modalClose}
                >
                  <Text style={styles.modalCloseText}>×</Text>
                </Pressable>
                <Text style={styles.modalEyebrow}>
                  {editingHabitId ? t('editing') : t('newHabit')}
                </Text>
                <Text style={styles.modalTitle}>
                  {editingHabitId ? t('editHabitTitle') : t('newHabitTitle')}
                </Text>
                <Text style={styles.emojiLabel}>{t('chooseEmoji')}</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.emojiPicker}
                >
                  {EMOJI_OPTIONS.map((emoji) => {
                    const isSelected = selectedEmoji === emoji;
                    return (
                      <Pressable
                        key={emoji}
                        accessibilityRole="button"
                        accessibilityLabel={t('chooseEmojiAccessibility', {
                          emoji,
                        })}
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => setSelectedEmoji(emoji)}
                        style={[
                          styles.emojiOption,
                          isSelected && styles.emojiOptionSelected,
                        ]}
                      >
                        <Text style={styles.emojiOptionText}>{emoji}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <TextInput
                  autoFocus
                  maxLength={50}
                  onChangeText={setNewHabitName}
                  onSubmitEditing={() => durationInputRef.current?.focus()}
                  placeholder={t('habitNamePlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="next"
                  style={styles.input}
                  value={newHabitName}
                />
                <TextInput
                  accessibilityLabel={t('durationAccessibility')}
                  keyboardType="number-pad"
                  maxLength={4}
                  onChangeText={(value) =>
                    setDurationInput(value.replace(/[^0-9]/g, ''))
                  }
                  onSubmitEditing={saveHabit}
                  placeholder={t('durationPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  ref={durationInputRef}
                  returnKeyType="done"
                  style={styles.input}
                  value={durationInput}
                />
                <Text style={styles.durationHint}>
                  {t('durationHint')}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={!newHabitName.trim()}
                  onPress={saveHabit}
                  style={({ pressed }) => [
                    styles.saveButton,
                    !newHabitName.trim() && styles.saveButtonDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.saveButtonText}>
                    {editingHabitId
                      ? t('saveChanges')
                      : t('createHabitButton')}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  startupSplash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  startupMark: {
    width: 82,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: 28,
    marginBottom: 18,
  },
  startupEmoji: {
    fontSize: 40,
  },
  startupBrand: {
    color: colors.accent,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 4,
  },
  startupTagline: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 8,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 62,
    paddingBottom: 44,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  brand: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3,
  },
  headerDate: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 5,
    textTransform: 'capitalize',
  },
  addButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 44,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 16,
  },
  addButtonText: {
    color: colors.accent,
    fontSize: 27,
    fontWeight: '400',
    lineHeight: 30,
  },
  greeting: {
    color: colors.textStrong,
    fontSize: 30,
    lineHeight: 39,
    fontWeight: '700',
    letterSpacing: -1,
  },
  intro: {
    marginTop: 10,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 290,
  },
  progressCard: {
    marginTop: 25,
    backgroundColor: colors.progressCard,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 19,
  },
  progressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressEyebrow: {
    color: colors.progressMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.7,
  },
  progressTitle: {
    color: colors.onAccent,
    fontSize: 19,
    fontWeight: '600',
    marginTop: 6,
  },
  progressBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressPercent: {
    color: colors.onAccent,
    fontSize: 12,
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    backgroundColor: colors.progressTrack,
    borderRadius: 5,
    marginTop: 16,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.gold,
    borderRadius: 5,
  },
  progressCaption: {
    color: colors.progressMuted,
    fontSize: 12,
    marginTop: 11,
  },
  weekHeader: {
    marginTop: 28,
    marginBottom: 13,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 18,
  },
  weekHint: {
    color: colors.textFaint,
    fontSize: 10,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayItem: {
    width: 42,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 15,
  },
  dayItemSelected: {
    backgroundColor: colors.surfaceSelected,
  },
  dayName: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  dayNameSelected: {
    color: colors.accentLight,
  },
  dayNumber: {
    color: colors.textStrong,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 7,
  },
  dayNumberSelected: {
    color: colors.accent,
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'transparent',
    marginTop: 7,
  },
  dayDotDone: {
    backgroundColor: colors.gold,
  },
  dayDotSelected: {
    backgroundColor: colors.accent,
  },
  dayDotToday: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  habitsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 14,
  },
  habitsSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  habitsHint: {
    color: colors.textFaint,
    fontSize: 9,
    marginTop: 4,
  },
  countPill: {
    color: colors.accentLight,
    backgroundColor: colors.accentSoft,
    borderRadius: 20,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '700',
  },
  habitList: {
    gap: 10,
  },
  habitCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  habitCardMain: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
  },
  timerPausedLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    marginTop: 6,
  },
  habitIcon: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    marginRight: 12,
  },
  habitEmoji: {
    fontSize: 22,
  },
  habitInfo: {
    flex: 1,
  },
  habitTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  habitTitleDone: {
    color: colors.textSecondary,
  },
  habitDetail: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  habitDuration: {
    color: colors.accentLight,
    fontSize: 12,
    marginTop: 4,
  },
  streak: {
    color: colors.warning,
    fontSize: 12,
    marginTop: 7,
  },
  checkButton: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkButtonDone: {
    backgroundColor: colors.accentStrong,
    borderColor: colors.accentStrong,
  },
  checkmark: {
    color: colors.onAccent,
    fontWeight: '800',
    fontSize: 16,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 28,
  },
  emptyEmoji: {
    fontSize: 28,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 10,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 5,
    textAlign: 'center',
  },
  addHabitLink: {
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginTop: 13,
  },
  addHabitLinkText: {
    color: colors.accentLight,
    fontSize: 13,
    fontWeight: '700',
  },
  footer: {
    textAlign: 'center',
    color: colors.textFaint,
    fontSize: 9,
    letterSpacing: 1.5,
    marginTop: 16,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 20,
    backgroundColor: colors.overlay,
  },
  modalBackdropDismiss: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  modalFormScrollView: {
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: '100%',
  },
  modalKeyboardAvoiding: {
    flex: 1,
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: colors.elevated,
    borderRadius: 25,
    padding: 23,
  },
  modalClose: {
    position: 'absolute',
    top: 12,
    right: 16,
    zIndex: 1,
    padding: 4,
  },
  modalCloseText: {
    color: colors.textSecondary,
    fontSize: 28,
  },
  modalEyebrow: {
    color: colors.accentLight,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.6,
    marginTop: 8,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    marginTop: 9,
  },
  emojiLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 19,
  },
  emojiPicker: {
    gap: 8,
    paddingVertical: 9,
  },
  emojiOption: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
  },
  emojiOptionSelected: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.accentLight,
  },
  emojiOptionText: {
    fontSize: 22,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: colors.textPrimary,
    fontSize: 14,
    marginTop: 20,
  },
  durationHint: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 7,
    marginLeft: 4,
  },
  saveButton: {
    backgroundColor: colors.accentStrong,
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 15,
    marginTop: 12,
  },
  saveButtonDisabled: {
    backgroundColor: colors.disabled,
  },
  saveButtonText: {
    color: colors.onAccent,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.76,
  },
});
