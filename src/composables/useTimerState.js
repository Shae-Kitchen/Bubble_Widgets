import { ref, onBeforeUnmount } from "vue";

/**
 * Composable for managing timer state and basic timer operations
 * @param {object} options - Configuration options
 * @param {number} options.initialSeconds - Initial timer value in seconds (default: 0)
 * @param {boolean} options.autoCleanup - Automatically cleanup intervals on unmount (default: true)
 * @returns {object} Timer state and control functions
 */
export function useTimerState(options = {}) {
  const { initialSeconds = 0, autoCleanup = true } = options;

  // State
  const totalSeconds = ref(initialSeconds);
  const isRunning = ref(false);
  let intervalId = null;

  /**
   * Start the timer countdown
   * @param {function} onTick - Optional callback on each second tick
   * @param {function} onComplete - Optional callback when timer reaches 0
   */
  function startTimer(onTick, onComplete) {
    if (isRunning.value) return;

    isRunning.value = true;
    intervalId = setInterval(() => {
      if (totalSeconds.value > 0) {
        totalSeconds.value--;
        if (onTick) onTick(totalSeconds.value);
      } else {
        pauseTimer();
        if (onComplete) onComplete();
      }
    }, 1000);
  }

  /**
   * Pause the timer
   */
  function pauseTimer() {
    isRunning.value = false;
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  /**
   * Reset timer to initial value
   */
  function resetTimer() {
    pauseTimer();
    totalSeconds.value = initialSeconds;
  }

  /**
   * Set timer to specific number of seconds
   * @param {number} seconds - Total seconds to set
   */
  function setTimerSeconds(seconds) {
    pauseTimer();
    totalSeconds.value = Math.max(0, seconds);
  }

  /**
   * Set timer to specific number of minutes
   * @param {number} minutes - Total minutes to set
   */
  function setTimerMinutes(minutes) {
    setTimerSeconds(minutes * 60);
  }

  /**
   * Add seconds to the timer
   * @param {number} seconds - Seconds to add
   */
  function addSeconds(seconds) {
    totalSeconds.value += seconds;
  }

  /**
   * Add minutes to the timer
   * @param {number} minutes - Minutes to add
   */
  function addMinutes(minutes) {
    addSeconds(minutes * 60);
  }

  /**
   * Cleanup on unmount
   */
  if (autoCleanup) {
    onBeforeUnmount(() => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    });
  }

  return {
    // State
    totalSeconds,
    isRunning,

    // Control functions
    startTimer,
    pauseTimer,
    resetTimer,
    setTimerSeconds,
    setTimerMinutes,
    addSeconds,
    addMinutes,

    // Cleanup (manual - only needed if autoCleanup is false)
    cleanup: () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    },
  };
}
