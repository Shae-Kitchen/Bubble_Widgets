<script setup>
import { ref, computed, onUnmounted, onMounted } from "vue";
import { formatTime } from "../utils/timeFormat";

console.log("[Timer.vue] Script setup executing");

const totalSeconds = ref(0);
const isRunning = ref(false);
let intervalId = null;

const displayTime = computed(() => {
  return formatTime(totalSeconds.value, "mm:ss");
});

function startPause() {
  if (isRunning.value) {
    clearInterval(intervalId);
    isRunning.value = false;
  } else {
    isRunning.value = true;
    intervalId = setInterval(() => {
      totalSeconds.value++;
    }, 1000);
  }
}

function reset() {
  clearInterval(intervalId);
  isRunning.value = false;
  totalSeconds.value = 0;
}

function setPreset(mins) {
  if (!isRunning.value) {
    totalSeconds.value = mins * 60;
  }
}

onMounted(() => {
  console.log("[Timer.vue] Component mounted successfully!");
  console.log("[Timer.vue] Current time display:", displayTime.value);
});

onUnmounted(() => {
  console.log("[Timer.vue] Component unmounting");
  if (intervalId) {
    clearInterval(intervalId);
  }
});
</script>

<template>
  <div class="content">
    <div class="timer-container">
     

      <div class="timer-display">
        {{ displayTime }}
      </div>

      <div class="timer-controls">
        <button @click="startPause" class="u-btn u-btn-lg u-btn-accent">
          {{ isRunning ? "Pause" : "Start" }}
        </button>
        <button @click="reset" class="u-btn u-btn-lg u-btn-surface">
          Reset
        </button>
      </div>

      <div class="timer-presets">
        <h3>Quick Presets</h3>
        <div class="preset-buttons">
          <button
            @click="setPreset(5)"
            class="u-btn u-btn-sm u-btn-surface"
            :disabled="isRunning"
          >
            5 min
          </button>
          <button
            @click="setPreset(10)"
            class="u-btn u-btn-sm u-btn-surface"
            :disabled="isRunning"
          >
            10 min
          </button>
          <button
            @click="setPreset(25)"
            class="u-btn u-btn-sm u-btn-surface"
            :disabled="isRunning"
          >
            25 min
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(24px, 4vw, 56px);
}

.timer-container {
  width: min(500px, 100%);
  text-align: center;
  padding: clamp(32px, 6vw, 48px);
  border-radius: 28px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow: var(--shadow);
  backdrop-filter: blur(10px);
}

h1 {
  font-family: "Fraunces", serif;
  font-size: clamp(2rem, 4vw, 2.5rem);
  margin: 0 0 32px 0;
  color: var(--ink);
}

.timer-display {
  font-size: clamp(4rem, 10vw, 6rem);
  font-weight: 600;
  font-family: "Space Grotesk", monospace;
  color: var(--accent);
  margin: 32px 0;
  padding: 24px;
  background: var(--input-bg);
  border-radius: 16px;
  border: 1px solid var(--input-border);
  box-shadow: var(--input-shadow);
}

.timer-controls {
  display: flex;
  gap: 16px;
  justify-content: center;
  margin-top: 32px;
}

.timer-presets {
  margin-top: 40px;
  padding-top: 32px;
  border-top: 1px solid var(--card-border);
}

.timer-presets h3 {
  font-size: 1rem;
  font-weight: 600;
  color: var(--muted);
  margin: 0 0 16px 0;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.preset-buttons {
  display: flex;
  gap: 12px;
  justify-content: center;
}
</style>
