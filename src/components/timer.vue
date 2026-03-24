<script setup>
import { ref, computed, watch } from "vue";
import { useWindowResize } from "../composables/useWindowResize";
import { useTimerState } from "../composables/useTimerState";
import { formatTime } from "../utils/timeFormat";
import { validateTimerMinutes } from "../utils/timeValidation";
import { Play, Pause, RefreshCw, Plus } from "lucide-vue-next";

console.log("[Timer.vue] Loading Timer widget...");

// Auto-resize window to fit content
useWindowResize({
  minWidth: 350,
  minHeight: 300,
  maxWidth: 450,
  maxHeight: 400,
  padding: 40,
});

// Timer state and control functions
const { totalSeconds, isRunning, startTimer, pauseTimer, resetTimer } =
  useTimerState();

// UI state
const minutesInput = ref("");
const inputError = ref("");
const formattedTimeInput = ref("");
const isEditingFormattedTime = ref(false);

// Computed display values
const formattedTime = computed(() => {
  return formatTime(totalSeconds.value, "mm:ss");
});

// Timer functions
function addMinute() {
  totalSeconds.value += 60;
}

function toggleTimer() {
  if (isRunning.value) {
    pauseTimer();
    return;
  }

  startTimer();
}

function setTimerFromFormattedTime(inputValue) {
  const trimmed = String(inputValue || "").trim();

  // Accepts MM:SS with numeric values only.
  if (!/^\d{1,3}:\d{1,2}$/.test(trimmed)) {
    inputError.value = "Use MM:SS format with numbers only";
    console.log("[Timer] Invalid formatted time input. Task aborted.");
    return false;
  }

  const [minsRaw, secsRaw] = trimmed.split(":");
  const mins = Number(minsRaw);
  const secs = Number(secsRaw);

  if (!Number.isFinite(mins) || !Number.isFinite(secs)) {
    inputError.value = "Time must contain numeric values only";
    console.log("[Timer] Non-numeric formatted time detected. Task aborted.");
    return false;
  }

  if (secs < 0 || secs > 59) {
    inputError.value = "Seconds must be between 00 and 59";
    console.log("[Timer] Invalid seconds range. Task aborted.");
    return false;
  }

  totalSeconds.value = mins * 60 + secs;
  inputError.value = "";
  return true;
}

function commitFormattedTime() {
  const isValid = setTimerFromFormattedTime(formattedTimeInput.value);
  isEditingFormattedTime.value = false;

  if (!isValid) {
    formattedTimeInput.value = formattedTime.value;
    return;
  }

  formattedTimeInput.value = formattedTime.value;
}

function setTimerMinutesFromInput(inputValue) {
  const validation = validateTimerMinutes(inputValue);

  if (!validation.isValid) {
    inputError.value = validation.error;
    return;
  }

  // Set timer and clear input
  totalSeconds.value = validation.value * 60;
  minutesInput.value = "";
  inputError.value = "";
}

watch(
  totalSeconds,
  () => {
    if (!isEditingFormattedTime.value) {
      formattedTimeInput.value = formattedTime.value;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="timer-container" data-tauri-drag-region>
    <input
      id="formatted-time-input"
      v-model="formattedTimeInput"
      type="text"
      inputmode="numeric"
      class="timer-display timer-display-input"
      @focus="isEditingFormattedTime = true"
      @blur="commitFormattedTime"
      @keyup.enter="commitFormattedTime"
      data-tauri-drag-region="false"
    />

    <div class="timer-controls">
      <button
        @click="toggleTimer"
        class="u-btn u-btn-accent"
        data-tauri-drag-region="false"
      >
        <Pause v-if="isRunning" />
        <Play v-else />
      </button>

      <button
        @click="resetTimer"
        class="u-btn u-btn-sm u-btn-surface"
        data-tauri-drag-region="false"
      >
        <RefreshCw />
      </button>

      <button
        @click="addMinute"
        class="u-btn u-btn-sm u-btn-surface"
        data-tauri-drag-region="false"
      >
        <Plus />
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Make interactive elements non-draggable */
button,
input,
textarea,
select {
  -webkit-app-region: no-drag;
}

.timer-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--widget-gradient-main);
  min-height: 100%;
  gap: 24px;
  -webkit-app-region: drag;
}

.timer-display {
  font-size: 4rem;
  font-weight: bold;
  font-family: "Courier New", monospace;
  color: var(--widget-text);
  background: rgba(0, 0, 0, 0.2);
  padding: 30px 50px;
  border-radius: 20px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  letter-spacing: 0.1em;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
}

.timer-display-input {
  width: 100%;
  max-width: 260px;
  border: 1px solid var(--widget-border-2);
}

.timer-controls {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}

.timer-input-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  max-width: 300px;
}

.timer-input-section label {
  color: var(--widget-text);
  font-size: 0.9rem;
  font-weight: 500;
}

.input-group {
  display: flex;
  gap: 8px;
  width: 100%;
  justify-content: center;
}

.minutes-input {
  font-size: 1rem;
  flex: 1;
  max-width: 150px;
}

@media (max-width: 640px) {
  .timer-display {
    font-size: 3rem;
    padding: 20px 40px;
  }
}
</style>
