export const STORAGE_KEY = '@little-steps/habits-v1';
export const DEFAULT_TIMER_DURATION_MINUTES = 20;

let pendingTimerExit = null;

export const registerPendingTimerExit = (promise) => {
  pendingTimerExit = promise;
};

export const clearPendingTimerExit = (promise) => {
  if (pendingTimerExit === promise) pendingTimerExit = null;
};

export const waitForPendingTimerExit = async () => {
  if (pendingTimerExit) await pendingTimerExit;
};

export const dateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
