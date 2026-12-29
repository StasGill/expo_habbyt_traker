import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  IosAuthorizationStatus,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  SchedulableTriggerInputTypes,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { useFocusEffect, useNavigation } from 'expo-router';
import {
  clearPendingTimerExit,
  dateKey,
  registerPendingTimerExit,
  STORAGE_KEY,
} from '../lib/habitStorage';

const NOTIFICATION_CHANNEL_ID = 'habit-timer-custom-sound-v3';
const TIMER_NOTIFICATION_SOUND =
  Platform.OS === 'ios' ? 'notification_ios.wav' : 'notification.mp3';

const hasNotificationPermission = (permissions) =>
  permissions.granted ||
  (Platform.OS === 'ios' &&
    permissions.ios?.status === IosAuthorizationStatus.PROVISIONAL);

const readStoredHabits = async () => {
  const storedHabits = await AsyncStorage.getItem(STORAGE_KEY);
  if (!storedHabits) throw new Error('Список привычек не найден.');

  const habits = JSON.parse(storedHabits);
  if (!Array.isArray(habits)) {
    throw new Error('Не удалось прочитать список привычек.');
  }

  return habits;
};

export default function useHabitTimer({
  durationMinutes,
  habitId,
  habitTitle,
  notificationWasScheduled,
  startedAt,
  t,
}) {
  const navigation = useNavigation();
  const totalSeconds = durationMinutes * 60;
  const deadline = useRef(null);
  const [secondsRemaining, setSecondsRemaining] = useState(totalSeconds);
  const [status, setStatus] = useState('running');
  const [notificationStatus, setNotificationStatus] = useState(
    Platform.OS === 'web'
      ? 'unavailable'
      : notificationWasScheduled
        ? 'scheduled'
        : 'pending',
  );
  const [hapticFailed, setHapticFailed] = useState(false);
  const timerInterval = useRef(null);
  const isLeaving = useRef(false);
  const isFinished = useRef(false);
  const translation = useRef(t);
  const completionInFlight = useRef(null);

  useEffect(() => {
    translation.current = t;
  }, [t]);

  const saveCompletion = useCallback(() => {
    if (completionInFlight.current) return completionInFlight.current;
    setStatus('saving');

    const operation = (async () => {
      try {
        const habits = await readStoredHabits();
        const today = dateKey(new Date());
        let foundHabit = false;
        const updatedHabits = habits.map((habit) => {
          if (habit.id !== habitId) return habit;

          foundHabit = true;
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
        });

        if (!foundHabit) throw new Error('Эта привычка больше не существует.');
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHabits));
        setStatus('completed');
      } catch (error) {
        console.error('Unable to save the completed habit timer.', error);
        setStatus('error');
        Alert.alert(
          translation.current('timerSaveErrorTitle'),
          translation.current('timerSaveErrorBody'),
        );
      }
    })();

    completionInFlight.current = operation;
    operation.finally(() => {
      if (completionInFlight.current === operation) {
        completionInFlight.current = null;
      }
    });
    return operation;
  }, [habitId]);

  const finishTimer = useCallback(() => {
    if (isFinished.current) return;

    isFinished.current = true;
    setSecondsRemaining(0);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      (error) => {
        console.error('Unable to play the timer completion haptic.', error);
        setHapticFailed(true);
      },
    );
    saveCompletion();
  }, [saveCompletion]);

  const pauseTimer = useCallback(async () => {
    if (isFinished.current) {
      await completionInFlight.current;
      return;
    }
    if (
      !habitId ||
      !Number.isFinite(startedAt) ||
      deadline.current === null
    ) {
      return;
    }

    const pausedAt = Date.now();
    const remainingSeconds = Math.max(
      0,
      Math.ceil((deadline.current - pausedAt) / 1000),
    );
    if (remainingSeconds === 0) return;

    const habits = await readStoredHabits();
    const pausedStartedAt =
      pausedAt - (totalSeconds - remainingSeconds) * 1000;
    let notificationId = null;
    let matchedHabit = false;

    const updatedHabits = habits.map((habit) => {
      if (habit.id !== habitId || habit.timerStartedAt !== startedAt) {
        return habit;
      }

      matchedHabit = true;
      notificationId = habit.timerNotificationId || null;
      return {
        ...habit,
        timerStartedAt: pausedStartedAt,
        timerPausedRemainingSeconds: remainingSeconds,
        timerNotificationScheduled: false,
      };
    });

    if (!matchedHabit) return;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHabits));

    if (!notificationId) return;

    try {
      await cancelScheduledNotificationAsync(notificationId);
      const latestHabits = await readStoredHabits();
      const clearedNotificationHabits = latestHabits.map((habit) =>
        habit.id === habitId && habit.timerStartedAt === pausedStartedAt
          ? { ...habit, timerNotificationId: null }
          : habit,
      );
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(clearedNotificationHabits),
      );
    } catch (error) {
      console.error('Unable to cancel the paused timer notification.', error);
      Alert.alert(
        translation.current('timerPauseErrorTitle'),
        translation.current('timerPauseErrorBody'),
      );
    }
  }, [habitId, startedAt, totalSeconds]);

  useFocusEffect(
    useCallback(() => {
      let resolvePendingExit;
      const pendingExit = new Promise((resolve) => {
        resolvePendingExit = resolve;
      });
      let exitStarted = false;
      registerPendingTimerExit(pendingExit);

      const finishExit = () => {
        clearPendingTimerExit(pendingExit);
        resolvePendingExit();
      };

      const handleExit = () => {
        if (exitStarted) return;
        exitStarted = true;
        isLeaving.current = true;
        if (timerInterval.current !== null) {
          clearInterval(timerInterval.current);
          timerInterval.current = null;
        }

        pauseTimer()
          .catch((error) => {
            console.error('Unable to pause the habit timer before leaving.', error);
            Alert.alert(
              translation.current('timerExitErrorTitle'),
              translation.current('timerExitErrorBody'),
            );
          })
          .finally(finishExit);
      };

      const unsubscribe = navigation.addListener('beforeRemove', handleExit);
      return () => {
        unsubscribe();
        if (!exitStarted) finishExit();
      };
    }, [navigation, pauseTimer]),
  );

  useEffect(() => {
    if (deadline.current === null) {
      deadline.current =
        Number.isFinite(startedAt) && startedAt > 0
          ? startedAt + totalSeconds * 1000
          : Date.now() + totalSeconds * 1000;
    }

    const updateRemaining = () => {
      if (isLeaving.current || isFinished.current) return;

      const remaining = Math.max(
        0,
        Math.ceil((deadline.current - Date.now()) / 1000),
      );
      setSecondsRemaining(remaining);

      if (remaining === 0) {
        if (timerInterval.current !== null) {
          clearInterval(timerInterval.current);
          timerInterval.current = null;
        }
        finishTimer();
      }
    };

    updateRemaining();
    if (!isFinished.current) {
      timerInterval.current = setInterval(updateRemaining, 1000);
    }

    return () => {
      if (timerInterval.current !== null) {
        clearInterval(timerInterval.current);
        timerInterval.current = null;
      }
    };
  }, [finishTimer, startedAt, totalSeconds]);

  useEffect(() => {
    let isMounted = true;

    const scheduleCompletionSignal = async () => {
      try {
        if (
          Platform.OS === 'web' ||
          !isMounted ||
          isLeaving.current ||
          isFinished.current
        ) {
          return;
        }

        if (Platform.OS === 'android') {
          await setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
            name: translation.current('timerSignal'),
            importance: AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#315B48',
            sound: TIMER_NOTIFICATION_SOUND,
          });
        }

        let permissions = await getPermissionsAsync();
        if (!hasNotificationPermission(permissions)) {
          if (!isMounted || isLeaving.current || isFinished.current) return;
          permissions = await requestPermissionsAsync({
            ios: {
              allowAlert: true,
              allowBadge: false,
              allowSound: true,
            },
          });
        }

        if (!isMounted || isLeaving.current || isFinished.current) return;
        if (!hasNotificationPermission(permissions)) {
          setNotificationStatus('denied');
          return;
        }

        const notificationId = await scheduleNotificationAsync({
          content: {
            title: translation.current('timerNotificationTitle'),
            body: translation.current('timerNotificationBody', {
              title: habitTitle,
            }),
            sound: TIMER_NOTIFICATION_SOUND,
          },
          trigger: {
            type: SchedulableTriggerInputTypes.DATE,
            date: new Date(deadline.current),
            ...(Platform.OS === 'android'
              ? { channelId: NOTIFICATION_CHANNEL_ID }
              : {}),
          },
        });

        if (!isMounted || isLeaving.current || isFinished.current) {
          await cancelScheduledNotificationAsync(notificationId);
          return;
        }

        const habits = await readStoredHabits();
        let matchedHabit = false;
        const updatedHabits = habits.map((habit) => {
          if (habit.id !== habitId || habit.timerStartedAt !== startedAt) {
            return habit;
          }

          matchedHabit = true;
          return {
            ...habit,
            timerNotificationScheduled: true,
            timerNotificationId: notificationId,
          };
        });

        if (!matchedHabit) {
          await cancelScheduledNotificationAsync(notificationId);
          return;
        }

        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHabits));
        if (isMounted) setNotificationStatus('scheduled');
      } catch (error) {
        console.error('Unable to schedule the timer completion notification.', error);
        if (isMounted) setNotificationStatus('error');
      }
    };

    if (Platform.OS !== 'web' && !notificationWasScheduled) {
      scheduleCompletionSignal();
    }

    return () => {
      isMounted = false;
    };
  }, [habitId, habitTitle, notificationWasScheduled, startedAt]);

  return {
    hapticFailed,
    notificationStatus,
    progress: (totalSeconds - secondsRemaining) / totalSeconds,
    saveCompletion,
    secondsRemaining,
    status,
  };
}
