import { useLocalSearchParams, useRouter } from 'expo-router';
import TimerScreenView from '../components/TimerScreenView';
import useHabitTimer from '../hooks/useHabitTimer';
import useTranslation from '../i18n/useTranslation';
import { DEFAULT_TIMER_DURATION_MINUTES } from '../lib/habitStorage';

const getParam = (value) => (Array.isArray(value) ? value[0] : value);

export default function TimerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams();
  const habitId = getParam(params.habitId);
  const habitTitle = getParam(params.title) || t('habitFallback');
  const habitEmoji = getParam(params.icon) || '✨';
  const notificationWasScheduled =
    getParam(params.notificationScheduled) === 'true';
  const requestedDuration = Number(getParam(params.durationMinutes));
  const durationMinutes =
    Number.isInteger(requestedDuration) &&
    requestedDuration >= 1 &&
    requestedDuration <= 1440
      ? requestedDuration
      : DEFAULT_TIMER_DURATION_MINUTES;
  const startedAt = Number(getParam(params.startedAt));
  const timer = useHabitTimer({
    durationMinutes,
    habitId,
    habitTitle,
    notificationWasScheduled,
    startedAt,
    t,
  });

  const minutes = Math.floor(timer.secondsRemaining / 60);
  const seconds = timer.secondsRemaining % 60;

  return (
    <TimerScreenView
      habitEmoji={habitEmoji}
      habitTitle={habitTitle}
      hapticFailed={timer.hapticFailed}
      minutes={minutes}
      notificationStatus={timer.notificationStatus}
      onBack={() => router.back()}
      onRetrySave={timer.saveCompletion}
      progress={timer.progress}
      seconds={seconds}
      status={timer.status}
      t={t}
    />
  );
}
