<script setup>
import { ref, computed, onUnmounted } from "vue";
import { useWindowResize } from "../composables/useWindowResize";

console.log("[Timer.vue] Loading Timer widget...");

// Auto-resize window to fit content
useWindowResize({
  minWidth: 350,
  minHeight: 300,
  maxWidth: 450,
  maxHeight: 400,
  padding: 40,
});

// Timer state
const totalSeconds = ref(0); // Total seconds on the timer
const isRunning = ref(false);
let intervalId = null;

// Computed display values
const displayHours = computed(() => {
  return Math.floor(totalSeconds.value / 3600);
});

const displayMinutes = computed(() => {
  return Math.floor((totalSeconds.value % 3600) / 60);
});

const displaySeconds = computed(() => {
  return totalSeconds.value % 60;
});

const formattedTime = computed(() => {
  const h = String(displayHours.value).padStart(2, "0");
  const m = String(displayMinutes.value).padStart(2, "0");
  const s = String(displaySeconds.value).padStart(2, "0");
  return `${h}:${m}:${s}`;
});

// Timer functions
function startTimer() {
  if (isRunning.value) return;

  isRunning.value = true;
  intervalId = setInterval(() => {
    if (totalSeconds.value > 0) {
      totalSeconds.value--;
    } else {
      pauseTimer();
      // Optional: play a sound or show notification when timer reaches 0
      console.log("[Timer] Time's up!");
    }
  }, 1000);
}

function pauseTimer() {
  isRunning.value = false;
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

function addMinute() {
  totalSeconds.value += 60;
}

function resetTimer() {
  pauseTimer();
  totalSeconds.value = 0;
}

// Cleanup on unmount
onUnmounted(() => {
  if (intervalId) {
    clearInterval(intervalId);
  }
});
</script>

<template>
  <div class="timer-container" data-tauri-drag-region>
    <div class="timer-display" data-tauri-drag-region>
      {{ formattedTime }}
    </div>

    <div class="timer-controls">
      <button
        @click="startTimer"
        :disabled="isRunning"
        class="control-btn play-btn"
        :class="{ disabled: isRunning }"
        data-tauri-drag-region="false"
      >
        ▶️ Play
      </button>

      <button
        @click="pauseTimer"
        :disabled="!isRunning"
        class="control-btn pause-btn"
        :class="{ disabled: !isRunning }"
        data-tauri-drag-region="false"
      >
        ⏸️ Pause
      </button>

      <button
        @click="addMinute"
        class="control-btn add-btn"
        data-tauri-drag-region="false"
      >
        +1 Min
      </button>
    </div>

    <button
      @click="resetTimer"
      class="reset-btn"
      data-tauri-drag-region="false"
    >
      Reset
    </button>
  </div>
</template>

<style scoped>
/* Make container draggable */
.timer-container {
  -webkit-app-region: drag;
}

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
  padding: 40px;
  background: var(--widget-gradient-main);
  min-height: 100%;
  gap: 24px;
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

.timer-controls {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}

.control-btn {
  padding: 12px 24px;
  font-size: 1.1rem;
  font-weight: 600;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  font-family: inherit;
}

.play-btn {
  background: #10b981;
  color: var(--widget-text);
}

.play-btn:hover:not(.disabled) {
  background: #059669;
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.3);
}

.pause-btn {
  background: #f59e0b;
  color: var(--widget-text);
}

.pause-btn:hover:not(.disabled) {
  background: #d97706;
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.3);
}

.add-btn {
  background: #3b82f6;
  color: var(--widget-text);
}

.add-btn:hover {
  background: #2563eb;
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.3);
}

.control-btn.disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.reset-btn {
  padding: 8px 20px;
  font-size: 0.9rem;
  font-weight: 500;
  background: var(--widget-surface-3);
  color: var(--widget-text);
  border: 1px solid var(--widget-border-2);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
}

.reset-btn:hover {
  background: var(--widget-surface-5);
  transform: translateY(-1px);
}

@media (max-width: 640px) {
  .timer-display {
    font-size: 3rem;
    padding: 20px 40px;
  }

  .control-btn {
    padding: 10px 20px;
    font-size: 1rem;
  }
}
</style>
