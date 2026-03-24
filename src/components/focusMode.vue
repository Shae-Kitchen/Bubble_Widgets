<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { formatTime } from "../utils/timeFormat";
import { validateTimerMinutes } from "../utils/timeValidation";

const distractionFreeMode = ref(false);
const timedMode = ref(false);
const timerMinutes = ref(5);
const timeRemaining = ref(0);
let timedWritingInterval = null;

const timedDisplayTime = computed(() => {
  return formatTime(timeRemaining.value, "mm:ss");
});

function enterFocusMode() {
  distractionFreeMode.value = true;
}

function exitFocusMode() {
  distractionFreeMode.value = false;
}

function setTimerMinutes(value) {
  const validation = validateTimerMinutes(value, 1, 60);
  if (!validation.isValid) return;
  timerMinutes.value = validation.value;
}

function startTimedWriting() {
  if (timedMode.value) {
    stopTimedWritingAndSave();
    return;
  }

  timedMode.value = true;
  timeRemaining.value = timerMinutes.value * 60;

  timedWritingInterval = setInterval(() => {
    timeRemaining.value--;

    if (timeRemaining.value <= 0) {
      stopTimedWritingAndSave();
      alert("⏰ Time's up! Great work! Your thoughts have been captured.");
    }
  }, 1000);
}

function stopTimedWriting() {
  timedMode.value = false;
  if (timedWritingInterval) {
    clearInterval(timedWritingInterval);
    timedWritingInterval = null;
  }
}

function stopTimedWritingAndSave() {
  stopTimedWriting();
  emit("save-note");
}

onBeforeUnmount(() => {
  if (timedWritingInterval) {
    clearInterval(timedWritingInterval);
  }
});

const emit = defineEmits(["save-note"]);
</script>

<template>
  <slot
    :distractionFreeMode="distractionFreeMode"
    :timedMode="timedMode"
    :timerMinutes="timerMinutes"
    :timedDisplayTime="timedDisplayTime"
    :enterFocusMode="enterFocusMode"
    :exitFocusMode="exitFocusMode"
    :setTimerMinutes="setTimerMinutes"
    :startTimedWriting="startTimedWriting"
    :stopTimedWriting="stopTimedWritingAndSave"
  />

  <div v-if="distractionFreeMode" class="distraction-free-overlay">
    <button @click="exitFocusMode" class="exit-focus-btn">
      ← Exit Focus Mode
    </button>
  </div>
</template>

<style scoped>
.distraction-free-overlay {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 1000;
}

.exit-focus-btn {
  padding: 12px 24px;
  border-radius: 24px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.15);
  color: white;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  transition: all var(--widget-transition);
  backdrop-filter: blur(10px);
}

.exit-focus-btn:hover {
  background: rgba(255, 255, 255, 0.25);
  color: white;
  border-color: rgba(255, 255, 255, 0.5);
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
}
</style>
