<script setup>
import { ref, computed, onUnmounted, onMounted, watch } from "vue";

console.log("[Timer.vue] Focus Timer loading...");

// Core timer state for countdown, progress, and interval control.
const totalSeconds = ref(0);
const originalSeconds = ref(0);
const elapsedSeconds = ref(0);
const isRunning = ref(false);
const isShrunk = ref(false);
let intervalId = null;

// Task management for current task and generated subtasks.
const currentTask = ref("");
const subtasks = ref([]);
const currentSubtaskIndex = ref(0);
const taskHistory = ref([]);

// Placeholder state for future scheduling/timeline features.
const scheduledTasks = ref([]);
const currentTime = new Date();

// Notification settings and hyperfocus override.
const notificationIntensity = ref("medium"); // low, medium, high
const breakHyperfocus = ref(false);

// UI toggle state for panels and views.
const showTaskBreakdown = ref(false);
const showSettings = ref(false);
const showTimeline = ref(false);

// Time display for the timer face.
const minutes = computed(() => Math.floor(elapsedSeconds.value / 60));
const seconds = computed(() => elapsedSeconds.value % 60);

const displayTime = computed(() => {
  const m = String(minutes.value).padStart(2, "0");
  const s = String(seconds.value).padStart(2, "0");
  return `${m}:${s}`;
});

// Percentage for the visual progress ring.
const progress = computed(() => {
  if (originalSeconds.value === 0) return 0;
  return (
    ((originalSeconds.value - elapsedSeconds.value) / originalSeconds.value) *
    100
  );
});

const progressDegrees = computed(() => {
  return (progress.value / 100) * 360;
});

// Task icons mapping used by generated subtasks.
const taskIcons = {
  clean: "🧹",
  wash: "🧼",
  organize: "📦",
  cook: "🍳",
  write: "✍️",
  read: "📖",
  exercise: "🏃",
  rest: "😌",
  focus: "🎯",
  default: "⏱️",
};

// AI-powered task decomposition (simulated heuristics).
function decomposeTask(taskName) {
  console.log("[Timer] Decomposing task:", taskName);
  const taskLower = taskName.toLowerCase();

  // Simulated AI task breakdown patterns
  if (taskLower.includes("clean") && taskLower.includes("kitchen")) {
    return [
      { name: "Clear countertops", duration: 5, icon: "🧹" },
      { name: "Load dishwasher", duration: 5, icon: "🍽️" },
      { name: "Wipe surfaces", duration: 5, icon: "🧼" },
      { name: "Sweep floor", duration: 5, icon: "🧹" },
      { name: "Take out trash", duration: 3, icon: "🗑️" },
    ];
  } else if (taskLower.includes("laundry")) {
    return [
      { name: "Sort clothes", duration: 5, icon: "👕" },
      { name: "Load washer", duration: 3, icon: "🧺" },
      { name: "Add detergent", duration: 2, icon: "🧼" },
      { name: "Start cycle", duration: 1, icon: "▶️" },
    ];
  } else if (taskLower.includes("study") || taskLower.includes("work")) {
    return [
      { name: "Gather materials", duration: 5, icon: "📚" },
      { name: "Review outline", duration: 5, icon: "📝" },
      { name: "Deep focus block", duration: 25, icon: "🎯" },
      { name: "Quick review", duration: 5, icon: "✅" },
    ];
  } else {
    // Generic breakdown
    const totalMinutes = Math.max(15, Math.ceil(taskName.length / 2) * 5);
    const steps = Math.ceil(totalMinutes / 5);
    return Array.from({ length: steps }, (_, i) => ({
      name: `Step ${i + 1}: ${taskName}`,
      duration: 5,
      icon: taskIcons.default,
    }));
  }
}

// Generate subtasks, show the checklist, and set first duration.
function breakDownTask() {
  if (!currentTask.value.trim()) return;

  const breakdown = decomposeTask(currentTask.value);
  subtasks.value = breakdown.map((task, idx) => ({
    ...task,
    id: Date.now() + idx,
    completed: false,
  }));

  currentSubtaskIndex.value = 0;
  showTaskBreakdown.value = true;

  // Set timer to first subtask duration
  if (subtasks.value.length > 0) {
    setDuration(subtasks.value[0].duration);
  }
}

// Set the timer duration in minutes (when not running).
function setDuration(minutes) {
  if (isRunning.value) return;

  totalSeconds.value = minutes * 60;
  originalSeconds.value = minutes * 60;
  elapsedSeconds.value = 0;
  isShrunk.value = false;
}

// Shrink interval toggles between full duration and 5 minutes.
function shrinkInterval() {
  if (isRunning.value) return;

  if (!isShrunk.value && totalSeconds.value > 300) {
    // Save original duration
    originalSeconds.value = totalSeconds.value;
    // Shrink to 5 minutes
    totalSeconds.value = 300;
    isShrunk.value = true;
    console.log("[Timer] Shrunk interval to 5 minutes");
  } else if (isShrunk.value) {
    // Restore original duration
    totalSeconds.value = originalSeconds.value;
    isShrunk.value = false;
    console.log("[Timer] Restored original duration");
  }
  elapsedSeconds.value = 0;
}

// Start or pause the countdown interval.
function startPause() {
  if (isRunning.value) {
    clearInterval(intervalId);
    isRunning.value = false;
    console.log("[Timer] Paused");
  } else {
    if (totalSeconds.value === 0) {
      console.log("[Timer] No time set");
      return;
    }

    isRunning.value = true;
    console.log("[Timer] Started");

    intervalId = setInterval(() => {
      elapsedSeconds.value++;

      if (elapsedSeconds.value >= totalSeconds.value) {
        completeTimer();
      }
    }, 1000);
  }
}

// Handle timer completion and subtask progression.
function completeTimer() {
  clearInterval(intervalId);
  isRunning.value = false;

  // Mark current subtask as complete
  if (
    subtasks.value.length > 0 &&
    currentSubtaskIndex.value < subtasks.value.length
  ) {
    subtasks.value[currentSubtaskIndex.value].completed = true;

    // Move to next subtask
    if (currentSubtaskIndex.value < subtasks.value.length - 1) {
      currentSubtaskIndex.value++;
      const nextTask = subtasks.value[currentSubtaskIndex.value];
      setDuration(nextTask.duration);

      // Auto-start next task after notification
      setTimeout(() => {
        triggerNotification(`Next: ${nextTask.name}`, "medium");
      }, 500);
    } else {
      // All subtasks complete
      triggerNotification("All tasks complete! 🎉", "high");
      taskHistory.value.push({
        task: currentTask.value,
        completedAt: new Date(),
        subtasks: subtasks.value.length,
      });
    }
  } else {
    triggerNotification("Time's up!", notificationIntensity.value);
  }

  elapsedSeconds.value = 0;
}

// Trigger notifications based on intensity and hyperfocus mode.
function triggerNotification(message, intensity) {
  console.log(`[Timer] Notification [${intensity}]:`, message);

  // Different notification styles based on intensity
  if (intensity === "high" && breakHyperfocus.value) {
    // Full-screen takeover
    showFullScreenAlert(message);
  } else if (intensity === "medium") {
    // Standard browser notification
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Focus Timer", { body: message });
    }
  } else {
    // Subtle audio chime (would need audio implementation)
    console.log("[Timer] 🔔 Subtle chime");
  }
}

// Full-screen alert used for high-intensity notifications.
function showFullScreenAlert(message) {
  // Create full-screen overlay
  const overlay = document.createElement("div");
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: rgba(212, 101, 60, 0.98);
    z-index: 99999;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    animation: pulse 1s ease-in-out infinite;
  `;

  const text = document.createElement("h1");
  text.style.cssText = `
    color: white;
    font-size: 4rem;
    font-family: 'Fraunces', serif;
    text-align: center;
    margin: 0;
  `;
  text.textContent = message;

  const button = document.createElement("button");
  button.textContent = "Acknowledge ✓";
  button.style.cssText = `
    margin-top: 2rem;
    padding: 1.5rem 3rem;
    font-size: 1.5rem;
    background: white;
    color: var(--accent);
    border: none;
    border-radius: 16px;
    cursor: pointer;
    font-weight: 600;
  `;

  button.onclick = () => document.body.removeChild(overlay);

  overlay.appendChild(text);
  overlay.appendChild(button);
  document.body.appendChild(overlay);

  // Auto-remove after 10 seconds if not acknowledged
  setTimeout(() => {
    if (document.body.contains(overlay)) {
      document.body.removeChild(overlay);
    }
  }, 10000);
}

// Reset the timer state but keep the current task.
function reset() {
  clearInterval(intervalId);
  isRunning.value = false;
  elapsedSeconds.value = 0;
  isShrunk.value = false;
  console.log("[Timer] Reset");
}

// Skip to the next subtask and reset the timer.
function skipToNext() {
  if (currentSubtaskIndex.value < subtasks.value.length - 1) {
    subtasks.value[currentSubtaskIndex.value].completed = true;
    currentSubtaskIndex.value++;
    const nextTask = subtasks.value[currentSubtaskIndex.value];
    setDuration(nextTask.duration);
    reset();
  }
}

onMounted(() => {
  console.log("[Timer.vue] Focus Timer mounted!");

  // Request notification permission
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
});

onUnmounted(() => {
  console.log("[Timer.vue] Unmounting");
  if (intervalId) {
    clearInterval(intervalId);
  }
});
</script>

<template>
  <div class="content">
    <div class="timer-container">
      <h1>🎯 Focus Timer</h1>
      <p class="timer-subtitle">ADHD/Autism-Friendly Task Management</p>

      <!-- Task Input Section -->
      <div class="task-input-section" v-if="!showTaskBreakdown">
        <input
          v-model="currentTask"
          type="text"
          placeholder="What task needs doing? (e.g., 'Clean the Kitchen')"
          class="task-input"
          @keyup.enter="breakDownTask"
        />
        <button @click="breakDownTask" class="btn btn-primary">
          ✨ Break It Down
        </button>
      </div>

      <!-- Subtask Checklist -->
      <div class="subtask-section" v-if="subtasks.length > 0">
        <div class="task-header">
          <h2>{{ currentTask }}</h2>
          <button
            @click="
              showTaskBreakdown = false;
              subtasks = [];
            "
            class="btn-small"
          >
            ← New Task
          </button>
        </div>

        <div class="subtask-list">
          <div
            v-for="(subtask, idx) in subtasks"
            :key="subtask.id"
            :class="[
              'subtask-item',
              {
                active: idx === currentSubtaskIndex,
                completed: subtask.completed,
                upcoming: idx > currentSubtaskIndex,
              },
            ]"
          >
            <span class="subtask-icon">{{ subtask.icon }}</span>
            <span class="subtask-name">{{ subtask.name }}</span>
            <span class="subtask-duration">{{ subtask.duration }}m</span>
            <span v-if="subtask.completed" class="check">✓</span>
          </div>
        </div>
      </div>

      <!-- Visual Time Timer (Time Timer style) -->
      <div class="time-timer-wrapper">
        <svg class="time-timer" viewBox="0 0 200 200">
          <!-- Background circle -->
          <circle
            cx="100"
            cy="100"
            r="90"
            fill="transparent"
            stroke="#e0e0e0"
            stroke-width="20"
          />

          <!-- Progress circle (shrinking red disk) -->
          <circle
            cx="100"
            cy="100"
            r="90"
            fill="transparent"
            :stroke="isRunning ? '#d4653c' : '#1c9aa0'"
            stroke-width="20"
            stroke-linecap="round"
            :stroke-dasharray="`${2 * Math.PI * 90}`"
            :stroke-dashoffset="`${2 * Math.PI * 90 * (1 - progress / 100)}`"
            transform="rotate(-90 100 100)"
            class="progress-circle"
          />

          <!-- Center time display -->
          <text
            x="100"
            y="105"
            text-anchor="middle"
            class="timer-text"
            :class="{ shrunk: isShrunk }"
          >
            {{ displayTime }}
          </text>
        </svg>

        <div v-if="isShrunk" class="shrink-badge">🔽 Shrunk to 5min</div>
      </div>

      <!-- Shrink Interval Feature -->
      <div class="shrink-section" v-if="totalSeconds > 300 && !isRunning">
        <button @click="shrinkInterval" class="btn-shrink">
          {{ isShrunk ? "↔️ Restore Full Time" : "🔽 Shrink to 5 Min Start" }}
        </button>
        <p class="shrink-hint">
          Feeling overwhelmed? Start with just 5 minutes to break task paralysis
        </p>
      </div>

      <!-- Timer Controls -->
      <div class="timer-controls">
        <button @click="startPause" class="btn btn-primary">
          {{ isRunning ? "⏸ Pause" : "▶️ Start" }}
        </button>
        <button @click="reset" class="btn btn-secondary">🔄 Reset</button>
        <button
          v-if="
            subtasks.length > 0 && currentSubtaskIndex < subtasks.length - 1
          "
          @click="skipToNext"
          class="btn btn-secondary"
        >
          ⏭️ Skip
        </button>
      </div>

      <!-- Quick Presets (if no subtasks) -->
      <div class="timer-presets" v-if="subtasks.length === 0">
        <h3>Quick Start</h3>
        <div class="preset-buttons">
          <button
            @click="setDuration(5)"
            class="btn-preset"
            :disabled="isRunning"
          >
            5 min
          </button>
          <button
            @click="setDuration(10)"
            class="btn-preset"
            :disabled="isRunning"
          >
            10 min
          </button>
          <button
            @click="setDuration(25)"
            class="btn-preset"
            :disabled="isRunning"
          >
            25 min (Pomodoro)
          </button>
          <button
            @click="setDuration(45)"
            class="btn-preset"
            :disabled="isRunning"
          >
            45 min
          </button>
        </div>
      </div>

      <!-- Notification Settings -->
      <div class="settings-section">
        <button @click="showSettings = !showSettings" class="btn-small">
          {{ showSettings ? "▼" : "▶" }} Notification Settings
        </button>

        <div v-if="showSettings" class="settings-panel">
          <label class="setting-item">
            <span>Alert Intensity:</span>
            <select v-model="notificationIntensity" class="setting-select">
              <option value="low">🔕 Subtle (gentle chime)</option>
              <option value="medium">🔔 Standard (notification)</option>
              <option value="high">📢 High (alert)</option>
            </select>
          </label>

          <label class="setting-item checkbox">
            <input type="checkbox" v-model="breakHyperfocus" />
            <span>Break Hyperfocus Mode (full-screen takeover)</span>
          </label>

          <p class="setting-hint">
            💡 High intensity + Hyperfocus mode creates impossible-to-miss
            alerts
          </p>
        </div>
      </div>

      <!-- Task History -->
      <div class="history-section" v-if="taskHistory.length > 0">
        <h3>📊 Completed Today</h3>
        <div class="history-list">
          <div
            v-for="(item, idx) in taskHistory"
            :key="idx"
            class="history-item"
          >
            <span class="history-icon">✅</span>
            <span class="history-task">{{ item.task }}</span>
            <span class="history-count">{{ item.subtasks }} steps</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.content {
  flex: 1;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: clamp(16px, 3vw, 32px);
  overflow-y: auto;
  max-height: 100vh;
}

.timer-container {
  width: min(650px, 100%);
  padding: clamp(24px, 4vw, 40px);
  border-radius: 24px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow: var(--shadow);
  backdrop-filter: blur(10px);
}

h1 {
  font-family: "Fraunces", serif;
  font-size: clamp(1.8rem, 4vw, 2.2rem);
  margin: 0 0 8px 0;
  color: var(--ink);
  text-align: center;
}

.timer-subtitle {
  text-align: center;
  color: var(--muted);
  font-size: 0.9rem;
  margin: 0 0 24px 0;
}

/* Task Input */
.task-input-section {
  margin-bottom: 24px;
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.task-input {
  flex: 1;
  min-width: 250px;
  padding: 12px 16px;
  border-radius: 12px;
  border: 2px solid var(--input-border);
  background: var(--input-bg);
  font-size: 1rem;
  font-family: inherit;
  transition: border-color 200ms ease;
}

.task-input:focus {
  outline: none;
  border-color: var(--accent-2);
}

/* Subtask Section */
.task-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.task-header h2 {
  font-size: 1.3rem;
  margin: 0;
  color: var(--ink);
}

.subtask-section {
  margin-bottom: 24px;
}

.subtask-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.subtask-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 12px;
  background: var(--input-bg);
  border: 2px solid transparent;
  transition: all 200ms ease;
}

.subtask-item.active {
  border-color: var(--accent);
  background: rgba(212, 101, 60, 0.08);
  font-weight: 600;
}

.subtask-item.completed {
  opacity: 0.6;
  text-decoration: line-through;
}

.subtask-item.upcoming {
  opacity: 0.5;
}

.subtask-icon {
  font-size: 1.5rem;
}

.subtask-name {
  flex: 1;
}

.subtask-duration {
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 500;
}

.check {
  color: #22c55e;
  font-size: 1.3rem;
  font-weight: bold;
}

/* Time Timer Visual */
.time-timer-wrapper {
  position: relative;
  width: min(280px, 100%);
  margin: 32px auto;
}

.time-timer {
  width: 100%;
  height: auto;
  filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.1));
}

.progress-circle {
  transition:
    stroke-dashoffset 1s linear,
    stroke 300ms ease;
}

.timer-text {
  font-size: 2.5rem;
  font-weight: 700;
  font-family: "Space Grotesk", monospace;
  fill: var(--ink);
}

.timer-text.shrunk {
  fill: var(--accent-2);
}

.shrink-badge {
  position: absolute;
  top: -12px;
  right: -12px;
  background: var(--accent-2);
  color: white;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.8rem;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(28, 154, 160, 0.3);
}

/* Shrink Interval Section */
.shrink-section {
  text-align: center;
  margin: 24px 0;
  padding: 16px;
  background: rgba(28, 154, 160, 0.08);
  border-radius: 16px;
  border: 1px dashed var(--accent-2);
}

.btn-shrink {
  padding: 12px 24px;
  border-radius: 12px;
  border: 2px solid var(--accent-2);
  background: white;
  color: var(--accent-2);
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 200ms ease;
}

.btn-shrink:hover {
  background: var(--accent-2);
  color: white;
  transform: translateY(-2px);
}

.shrink-hint {
  margin: 8px 0 0 0;
  font-size: 0.85rem;
  color: var(--muted);
  font-style: italic;
}

/* Timer Controls */
.timer-controls {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-top: 24px;
  flex-wrap: wrap;
}

.btn {
  padding: 14px 28px;
  border-radius: 12px;
  border: none;
  font-size: 1rem;
  font-weight: 600;
  font-family: "Space Grotesk", sans-serif;
  cursor: pointer;
  transition: all 200ms ease;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.btn-primary {
  background: var(--accent);
  color: white;
}

.btn-primary:hover {
  background: #e07449;
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(212, 101, 60, 0.3);
}

.btn-primary:active {
  transform: translateY(0);
}

.btn-secondary {
  background: var(--card-bg);
  color: var(--ink);
  border: 1px solid var(--card-border);
}

.btn-secondary:hover {
  background: var(--input-bg);
  transform: translateY(-2px);
}

.btn-small {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background: var(--input-bg);
  color: var(--ink);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 150ms ease;
}

.btn-small:hover {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

/* Presets */
.timer-presets {
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid var(--card-border);
}

.timer-presets h3 {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--muted);
  margin: 0 0 12px 0;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  text-align: center;
}

.preset-buttons {
  display: flex;
  gap: 8px;
  justify-content: center;
  flex-wrap: wrap;
}

.btn-preset {
  padding: 10px 18px;
  border-radius: 8px;
  border: 1px solid var(--input-border);
  background: var(--input-bg);
  color: var(--ink);
  font-size: 0.9rem;
  font-weight: 500;
  font-family: "Space Grotesk", sans-serif;
  cursor: pointer;
  transition: all 150ms ease;
}

.btn-preset:hover:not(:disabled) {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
  transform: translateY(-1px);
}

.btn-preset:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Settings Section */
.settings-section {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--card-border);
}

.settings-panel {
  margin-top: 16px;
  padding: 16px;
  background: rgba(28, 154, 160, 0.05);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.setting-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 0.9rem;
}

.setting-item.checkbox {
  cursor: pointer;
}

.setting-item.checkbox input {
  cursor: pointer;
}

.setting-select {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--input-border);
  background: white;
  font-family: inherit;
  cursor: pointer;
}

.setting-hint {
  font-size: 0.85rem;
  color: var(--muted);
  margin: 8px 0 0 0;
  font-style: italic;
}

/* History Section */
.history-section {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--card-border);
}

.history-section h3 {
  font-size: 1rem;
  margin: 0 0 12px 0;
  color: var(--ink);
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: rgba(34, 197, 94, 0.08);
  border-radius: 8px;
  font-size: 0.9rem;
}

.history-icon {
  font-size: 1.2rem;
}

.history-task {
  flex: 1;
  font-weight: 500;
}

.history-count {
  color: var(--muted);
  font-size: 0.85rem;
}

/* Animations */
@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.8;
  }
}

/* Responsive */
@media (max-width: 540px) {
  .timer-container {
    padding: 20px;
  }

  .task-input-section {
    flex-direction: column;
  }

  .task-input {
    min-width: 100%;
  }

  .timer-controls {
    flex-direction: column;
  }

  .btn {
    width: 100%;
  }
}
</style>
