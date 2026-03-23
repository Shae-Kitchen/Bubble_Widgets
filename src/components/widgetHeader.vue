<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps({
  viewMode: {
    type: String,
    default: "freeform",
  },
  promptsEnabled: {
    type: Boolean,
    default: true,
  },
  notes: {
    type: String,
    default: "",
  },
  moodOptions: {
    type: Array,
    default: () => [],
  },
  textSize: {
    type: String,
    default: "medium",
  },
  lineSpacing: {
    type: String,
    default: "normal",
  },
  autoSaveEnabled: {
    type: Boolean,
    default: true,
  },
  showSettings: {
    type: Boolean,
    default: false,
  },
  selectedMood: {
    type: String,
    default: null,
  },
  currentPrompt: {
    type: String,
    default: "",
  },
  distractionFreeMode: {
    type: Boolean,
    default: false,
  },
  timedMode: {
    type: Boolean,
    default: false,
  },
  timerMinutes: {
    type: Number,
    default: 5,
  },
});

const emit = defineEmits([
  "update:showSettings",
  "update:selectedMood",
  "update:currentPrompt",
  "update:distractionFreeMode",
  "update:timedMode",
  "update:timerMinutes",
  "update:textSize",
  "update:lineSpacing",
  "update:autoSaveEnabled",
  "update:promptsEnabled",
  "apply-prompt",
  "save-note",
]);

const writingPrompts = [
  "What's taking up the most mental space right now?",
  "Three things I need to remember today:",
  "Something that's bothering me:",
  "Ideas that popped into my head:",
  "Tasks I keep forgetting:",
  "What would make today easier?",
  "Random thoughts that won't go away:",
  "Things I'm avoiding (and why):",
  "What do I need help with?",
  "Quick wins I can do right now:",
];

const timeRemaining = ref(0);
let timedWritingInterval = null;

const timedDisplayTime = computed(() => {
  const mins = Math.floor(timeRemaining.value / 60);
  const secs = timeRemaining.value % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
});

function getRandomPrompt() {
  const randomIndex = Math.floor(Math.random() * writingPrompts.length);
  const prompt = writingPrompts[randomIndex];
  emit("update:currentPrompt", prompt);
  emit("apply-prompt", prompt);
}

function selectMood(mood) {
  emit("update:selectedMood", mood);
}

function toggleSettings() {
  emit("update:showSettings", !props.showSettings);
}

function setTextSize(value) {
  emit("update:textSize", value);
}

function setLineSpacing(value) {
  emit("update:lineSpacing", value);
}

function setAutoSaveEnabled(value) {
  emit("update:autoSaveEnabled", value);
}

function setPromptsEnabled(value) {
  emit("update:promptsEnabled", value);
}

function setTimerMinutes(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return;
  emit("update:timerMinutes", Math.min(60, Math.max(1, Math.round(parsed))));
}

function enterFocusMode() {
  emit("update:distractionFreeMode", true);
}

function exitFocusMode() {
  emit("update:distractionFreeMode", false);
}

function stopTimedWriting() {
  emit("update:timedMode", false);

  if (timedWritingInterval) {
    clearInterval(timedWritingInterval);
    timedWritingInterval = null;
  }

  emit("save-note");
}

function startTimedWriting() {
  if (props.timedMode) {
    stopTimedWriting();
    return;
  }

  emit("update:timedMode", true);
  timeRemaining.value = props.timerMinutes * 60;

  timedWritingInterval = setInterval(() => {
    timeRemaining.value--;

    if (timeRemaining.value <= 0) {
      stopTimedWriting();
      alert("⏰ Time's up! Great work! Your thoughts have been captured.");
    }
  }, 1000);
}

onMounted(() => {
  if (props.promptsEnabled && !props.notes && !props.currentPrompt) {
    getRandomPrompt();
  }
});

onBeforeUnmount(() => {
  if (timedWritingInterval) {
    clearInterval(timedWritingInterval);
  }
});
</script>

<template>
  <div class="widget-header-container">
    <div v-if="viewMode === 'freeform'">
      <div
        class="prompt-section"
        v-if="promptsEnabled && currentPrompt && !notes"
      >
        <p class="prompt-text">💭 {{ currentPrompt }}</p>
        <button
          @click="getRandomPrompt"
          class="btn-small widget-btn-small"
          data-tauri-drag-region="false"
        >
          🔄 New Prompt
        </button>
      </div>

      <div class="mood-selector" v-if="!distractionFreeMode">
        <span class="mood-label">How are you feeling?</span>
        <button
          v-for="mood in moodOptions"
          :key="mood"
          @click="selectMood(mood)"
          :class="[
            'mood-btn',
            'widget-icon-hover',
            { selected: selectedMood === mood },
          ]"
          data-tauri-drag-region="false"
        >
          {{ mood }}
        </button>
      </div>

      <div class="timed-writing-bar" v-if="timedMode">
        <span class="timer-display">⏱️ {{ timedDisplayTime }}</span>
        <button
          @click="stopTimedWriting"
          class="btn-small widget-btn-small"
          data-tauri-drag-region="false"
        >
          Stop & Save
        </button>
      </div>

      <div class="quick-actions" v-if="!distractionFreeMode">
        <button
          @click="getRandomPrompt"
          class="btn-small widget-btn-small"
          data-tauri-drag-region="false"
        >
          💡 Get Prompt
        </button>
        <button
          @click="enterFocusMode"
          class="btn-small widget-btn-small"
          data-tauri-drag-region="false"
        >
          🎯 Focus Mode
        </button>
        <button
          @click="toggleSettings"
          class="btn-small widget-btn-small"
          data-tauri-drag-region="false"
        >
          ⚙️ Settings
        </button>
      </div>
    </div>

    <div v-if="showSettings && !distractionFreeMode" class="settings-panel">
      <h3>⚙️ Customization</h3>

      <div class="setting-group">
        <label>Text Size</label>
        <div class="button-group">
          <button
            @click="setTextSize('small')"
            :class="['widget-filter-pill', { active: textSize === 'small' }]"
            data-tauri-drag-region="false"
          >
            Small
          </button>
          <button
            @click="setTextSize('medium')"
            :class="['widget-filter-pill', { active: textSize === 'medium' }]"
            data-tauri-drag-region="false"
          >
            Medium
          </button>
          <button
            @click="setTextSize('large')"
            :class="['widget-filter-pill', { active: textSize === 'large' }]"
            data-tauri-drag-region="false"
          >
            Large
          </button>
          <button
            @click="setTextSize('xl')"
            :class="['widget-filter-pill', { active: textSize === 'xl' }]"
            data-tauri-drag-region="false"
          >
            XL
          </button>
        </div>
      </div>

      <div class="setting-group">
        <label>Timed Writing Duration</label>
        <input
          :value="timerMinutes"
          @input="setTimerMinutes($event.target.value)"
          type="number"
          min="1"
          max="60"
          class="number-input"
          data-tauri-drag-region="false"
        />
        <span class="setting-hint">minutes</span>
      </div>

      <div class="setting-group">
        <label>Line Spacing</label>
        <div class="button-group">
          <button
            @click="setLineSpacing('tight')"
            :class="['widget-filter-pill', { active: lineSpacing === 'tight' }]"
            data-tauri-drag-region="false"
          >
            Tight
          </button>
          <button
            @click="setLineSpacing('normal')"
            :class="[
              'widget-filter-pill',
              { active: lineSpacing === 'normal' },
            ]"
            data-tauri-drag-region="false"
          >
            Normal
          </button>
          <button
            @click="setLineSpacing('relaxed')"
            :class="[
              'widget-filter-pill',
              { active: lineSpacing === 'relaxed' },
            ]"
            data-tauri-drag-region="false"
          >
            Relaxed
          </button>
        </div>
      </div>

      <div class="setting-group checkbox">
        <label>
          <input
            type="checkbox"
            :checked="autoSaveEnabled"
            @change="setAutoSaveEnabled($event.target.checked)"
            data-tauri-drag-region="false"
          />
          Auto-save while typing
        </label>
      </div>

      <div class="setting-group checkbox">
        <label>
          <input
            type="checkbox"
            :checked="promptsEnabled"
            @change="setPromptsEnabled($event.target.checked)"
            data-tauri-drag-region="false"
          />
          Show writing prompts
        </label>
      </div>

      <p class="setting-hint">
        💡 Focus Mode removes all UI distractions for pure writing flow
      </p>
    </div>

    <div v-if="distractionFreeMode" class="distraction-free-overlay">
      <button
        @click="exitFocusMode"
        class="exit-focus-btn"
        data-tauri-drag-region="false"
      >
        ← Exit Focus Mode
      </button>
    </div>

    <button
      v-if="viewMode === 'freeform' && !distractionFreeMode"
      @click="startTimedWriting"
      class="floating-timed-btn"
      :class="{ active: timedMode }"
      data-tauri-drag-region="false"
    >
      {{ timedMode ? "⏸️ Stop" : "⏱️ Timed" }}
    </button>
  </div>
</template>

<style scoped>
.widget-header-container {
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: var(--widget-gradient-main);
  padding: 20px;
  box-sizing: border-box;
}

.prompt-section {
  background: var(--widget-surface-2);
  padding: 16px 20px;
  border-radius: 16px;
  margin-bottom: 16px;
  border: 1px dashed var(--widget-border-3);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.prompt-text {
  margin: 0;
  font-size: 1rem;
  color: var(--widget-text);
  font-style: italic;
  flex: 1;
}

.mood-selector {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--widget-surface-1);
  border-radius: 12px;
  flex-wrap: wrap;
}

.mood-label {
  font-size: 0.85rem;
  color: var(--widget-text-soft);
  font-weight: 500;
}

.mood-btn {
  padding: 8px 12px;
  border-radius: 8px;
  border: 2px solid transparent;
  background: var(--widget-surface-3);
  font-size: 1.5rem;
  cursor: pointer;
  transition: all 150ms ease;
}

.mood-btn:hover {
  background: var(--widget-surface-5);
}

.mood-btn.selected {
  border-color: rgba(255, 255, 255, 0.6);
  background: var(--widget-surface-5);
  transform: scale(1.15);
}

.timed-writing-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: rgba(0, 0, 0, 0.3);
  color: var(--widget-text);
  border-radius: 12px;
  margin-bottom: 16px;
  font-weight: 600;
  border: 1px solid var(--widget-border-1);
}

.timer-display {
  font-size: 1.2rem;
  font-family: "Space Grotesk", monospace;
  color: var(--widget-text);
}

.quick-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--widget-border-1);
  flex-wrap: wrap;
  justify-content: center;
}

.btn-small {
  font-size: 0.85rem;
}

.settings-panel {
  margin-top: 24px;
  padding: 20px;
  background: var(--widget-surface-1);
  border-radius: 16px;
  border: 1px solid var(--widget-border-1);
}

.settings-panel h3 {
  margin: 0 0 16px 0;
  font-size: 1.1rem;
  color: var(--widget-text);
}

.setting-group {
  margin-bottom: 16px;
}

.setting-group label {
  display: block;
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--widget-text-soft);
  margin-bottom: 8px;
}

.setting-group.checkbox label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.setting-group.checkbox input {
  cursor: pointer;
}

.button-group {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.button-group button {
  font-size: 0.85rem;
}

.number-input {
  width: 80px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--widget-border-1);
  background: var(--widget-overlay-2);
  color: var(--widget-text);
  font-family: inherit;
}

.setting-hint {
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.6);
  font-style: italic;
  margin-top: 8px;
  display: block;
}

.distraction-free-overlay {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 1000;
}

.exit-focus-btn {
  padding: 12px 24px;
  border-radius: 24px;
  border: 1px solid var(--widget-border-2);
  background: var(--widget-surface-2);
  color: var(--widget-text);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  transition: all 200ms ease;
  backdrop-filter: blur(10px);
}

.exit-focus-btn:hover {
  background: var(--widget-surface-4);
  color: var(--widget-text);
  border-color: var(--widget-border-4);
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
}

.floating-timed-btn {
  position: fixed;
  bottom: 20px;
  right: 20px;
  padding: 10px 16px;
  border-radius: 12px;
  border: 1px solid var(--widget-border-2);
  background: var(--widget-surface-2);
  color: var(--widget-text);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 200ms ease;
  backdrop-filter: blur(10px);
  z-index: 900;
}

.floating-timed-btn:hover {
  background: var(--widget-surface-4);
  transform: translateY(-1px);
}

.floating-timed-btn.active {
  background: var(--widget-surface-5);
  border-color: var(--widget-border-4);
}
</style>
