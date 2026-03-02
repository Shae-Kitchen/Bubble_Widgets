<script setup>
import { ref, computed, watch, onMounted } from "vue";

console.log("[Braindump.vue] Loading Brain Dump widget...");

// Core state for current note, saved entries, and persistence flags.
const notes = ref("");
const entries = ref([]);
const currentEntry = ref({
  id: null,
  text: "",
  timestamp: null,
  tags: [],
  mood: null,
});
const autoSaveEnabled = ref(true);
const lastSaved = ref(null);

// View modes and UI toggles.
const viewMode = ref("freeform"); // freeform, list, timeline
const showArchive = ref(false);
const showSettings = ref(false);

// Filtering, search, and sorting settings for entry list.
const filterTag = ref(null);
const searchQuery = ref("");
const sortBy = ref("recent"); // recent, alphabetical, mood

// ADHD-friendly customization and focus mode controls.
const textSize = ref("medium"); // small, medium, large, xl
const lineSpacing = ref("normal"); // tight, normal, relaxed
const distractionFreeMode = ref(false);
const timedMode = ref(false);
const timerMinutes = ref(5);
const promptsEnabled = ref(true);

// Mood tracking options for entries.
const moodOptions = ["😊", "😐", "😔", "😤", "😰", "🤔", "🎉"];
const selectedMood = ref(null);

// Writing prompts to reduce activation energy.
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

const currentPrompt = ref("");

// Derived list based on filters and sort order.
const filteredEntries = computed(() => {
  let filtered = [...entries.value];

  // Filter by tag
  if (filterTag.value) {
    filtered = filtered.filter((e) => e.tags.includes(filterTag.value));
  }

  // Filter by search
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    filtered = filtered.filter((e) => e.text.toLowerCase().includes(query));
  }

  // Sort
  if (sortBy.value === "recent") {
    filtered.sort((a, b) => b.timestamp - a.timestamp);
  } else if (sortBy.value === "alphabetical") {
    filtered.sort((a, b) => a.text.localeCompare(b.text));
  }

  return filtered;
});

// Unique tags extracted from all entries.
const allTags = computed(() => {
  const tagSet = new Set();
  entries.value.forEach((entry) => {
    entry.tags.forEach((tag) => tagSet.add(tag));
  });
  return Array.from(tagSet);
});

// Live counters for the current note.
const characterCount = computed(() => notes.value.length);
const wordCount = computed(() => {
  const words = notes.value.trim().split(/\s+/);
  return notes.value.trim() ? words.length : 0;
});

// Extract #tags from text for lightweight organization.
function extractTags(text) {
  const tagPattern = /#(\w+)/g;
  const matches = [...text.matchAll(tagPattern)];
  return matches.map((m) => m[1]);
}

// Auto-save drafts while typing when enabled.
watch(notes, (newValue) => {
  if (autoSaveEnabled.value && newValue.trim()) {
    saveNote(true);
  }
});

// Persist the current note into history and local storage.
function saveNote(isAutoSave = false) {
  if (!notes.value.trim()) return;

  const tags = extractTags(notes.value);

  const entry = {
    id: Date.now(),
    text: notes.value,
    timestamp: new Date(),
    tags: tags,
    mood: selectedMood.value,
    mode: viewMode.value,
  };

  entries.value.unshift(entry);

  if (!isAutoSave) {
    notes.value = "";
    selectedMood.value = null;
    console.log("[Braindump] Entry saved:", entry);
  }

  lastSaved.value = new Date();

  // Save to localStorage
  saveToStorage();
}

// Persist entries and user settings into localStorage.
function saveToStorage() {
  try {
    localStorage.setItem("braindump_entries", JSON.stringify(entries.value));
    localStorage.setItem(
      "braindump_settings",
      JSON.stringify({
        textSize: textSize.value,
        lineSpacing: lineSpacing.value,
        autoSaveEnabled: autoSaveEnabled.value,
      }),
    );
  } catch (e) {
    console.error("[Braindump] Failed to save to storage:", e);
  }
}

// Restore entries and settings from localStorage.
function loadFromStorage() {
  try {
    const savedEntries = localStorage.getItem("braindump_entries");
    if (savedEntries) {
      entries.value = JSON.parse(savedEntries);
      console.log("[Braindump] Loaded", entries.value.length, "entries");
    }

    const savedSettings = localStorage.getItem("braindump_settings");
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      textSize.value = settings.textSize || "medium";
      lineSpacing.value = settings.lineSpacing || "normal";
      autoSaveEnabled.value = settings.autoSaveEnabled ?? true;
    }
  } catch (e) {
    console.error("[Braindump] Failed to load from storage:", e);
  }
}

// Clear the editor without touching saved entries.
function clearCurrent() {
  notes.value = "";
  selectedMood.value = null;
  currentPrompt.value = "";
}

// Remove a saved entry by id.
function deleteEntry(id) {
  entries.value = entries.value.filter((e) => e.id !== id);
  saveToStorage();
}

// Load an entry back into the editor for editing.
function loadEntry(entry) {
  notes.value = entry.text;
  selectedMood.value = entry.mood;
  viewMode.value = "freeform";
}

// Pick a random prompt and prefill the editor.
function getRandomPrompt() {
  const randomIndex = Math.floor(Math.random() * writingPrompts.length);
  currentPrompt.value = writingPrompts[randomIndex];
  notes.value = currentPrompt.value + "\n\n";
}

// Copy an entry's text to the clipboard.
function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    console.log("[Braindump] Copied to clipboard");
  });
}

// Export all entries to a plaintext file.
function exportAll() {
  const exportData = entries.value
    .map((e) => {
      return `[${new Date(e.timestamp).toLocaleString()}] ${e.mood || ""}\n${e.text}\nTags: ${e.tags.join(", ")}\n\n---\n\n`;
    })
    .join("");

  const blob = new Blob([exportData], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `braindump-export-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// Format timestamps into human-friendly relative time.
function formatTimestamp(date) {
  const d = new Date(date);
  const now = new Date();
  const diffMs = now - d;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return d.toLocaleDateString();
}

// Timed writing mode with a countdown and auto-save on finish.
let timedWritingInterval = null;
const timeRemaining = ref(0);

function startTimedWriting() {
  if (!timedMode.value) {
    timedMode.value = true;
    timeRemaining.value = timerMinutes.value * 60;

    timedWritingInterval = setInterval(() => {
      timeRemaining.value--;

      if (timeRemaining.value <= 0) {
        stopTimedWriting();
        alert("⏰ Time's up! Great work! Your thoughts have been captured.");
      }
    }, 1000);

    console.log(
      "[Braindump] Started timed writing:",
      timerMinutes.value,
      "minutes",
    );
  } else {
    stopTimedWriting();
  }
}

// Stop timed writing and save the current note.
function stopTimedWriting() {
  timedMode.value = false;
  clearInterval(timedWritingInterval);
  saveNote();
}

const timedDisplayTime = computed(() => {
  const mins = Math.floor(timeRemaining.value / 60);
  const secs = timeRemaining.value % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
});

onMounted(() => {
  console.log("[Braindump.vue] Brain Dump mounted!");
  loadFromStorage();

  if (promptsEnabled.value) {
    getRandomPrompt();
  }
});
</script>

<template>
  <div class="content" :class="{ 'distraction-free': distractionFreeMode }">
    <div class="braindump-container">
      <!-- Header -->
      <div class="header" v-if="!distractionFreeMode">
        <h1>🧠 Brain Dump</h1>
        <p class="subtitle">
          Capture thoughts without judgment • Use #tags to organize
        </p>

        <!-- View Mode Switcher -->
        <div class="view-switcher">
          <button
            @click="viewMode = 'freeform'"
            :class="['view-btn', { active: viewMode === 'freeform' }]"
          >
            ✍️ Freeform
          </button>
          <button
            @click="viewMode = 'list'"
            :class="['view-btn', { active: viewMode === 'list' }]"
          >
            📝 Entries
          </button>
        </div>
      </div>

      <!-- Freeform Writing Mode -->
      <div v-if="viewMode === 'freeform'" class="freeform-section">
        <!-- Writing Prompt -->
        <div
          class="prompt-section"
          v-if="promptsEnabled && currentPrompt && !notes"
        >
          <p class="prompt-text">💭 {{ currentPrompt }}</p>
          <button @click="getRandomPrompt" class="btn-small">
            🔄 New Prompt
          </button>
        </div>

        <!-- Mood Selector -->
        <div class="mood-selector" v-if="!distractionFreeMode">
          <span class="mood-label">How are you feeling?</span>
          <button
            v-for="mood in moodOptions"
            :key="mood"
            @click="selectedMood = mood"
            :class="['mood-btn', { selected: selectedMood === mood }]"
          >
            {{ mood }}
          </button>
        </div>

        <!-- Timed Writing Timer -->
        <div class="timed-writing-bar" v-if="timedMode">
          <span class="timer-display">⏱️ {{ timedDisplayTime }}</span>
          <button @click="stopTimedWriting" class="btn-small">
            Stop & Save
          </button>
        </div>

        <!-- Main Textarea -->
        <textarea
          v-model="notes"
          :placeholder="
            currentPrompt ||
            'Let your thoughts flow freely... Use #tags to categorize (e.g., #todo #idea #worry)'
          "
          class="braindump-textarea"
          :class="[`size-${textSize}`, `spacing-${lineSpacing}`]"
          :disabled="distractionFreeMode && !timedMode"
        ></textarea>

        <!-- Stats & Actions Bar -->
        <div class="stats-bar" v-if="!distractionFreeMode">
          <div class="stats">
            <span>{{ wordCount }} words</span>
            <span>{{ characterCount }} chars</span>
            <span v-if="lastSaved" class="last-saved">
              💾 {{ formatTimestamp(lastSaved) }}
            </span>
          </div>

          <div class="actions">
            <button
              @click="saveNote()"
              class="btn btn-primary"
              :disabled="!notes.trim()"
            >
              💾 Save Entry
            </button>
            <button
              @click="clearCurrent"
              class="btn btn-secondary"
              :disabled="!notes"
            >
              🗑️ Clear
            </button>
            <button
              @click="startTimedWriting"
              class="btn btn-secondary"
              :class="{ active: timedMode }"
            >
              {{ timedMode ? "⏸️ Stop" : "⏱️ Timed" }}
            </button>
          </div>
        </div>

        <!-- Quick Actions -->
        <div class="quick-actions" v-if="!distractionFreeMode">
          <button @click="getRandomPrompt" class="btn-small">
            💡 Get Prompt
          </button>
          <button @click="distractionFreeMode = true" class="btn-small">
            🎯 Focus Mode
          </button>
          <button @click="showSettings = !showSettings" class="btn-small">
            ⚙️ Settings
          </button>
        </div>
      </div>

      <!-- Distraction-Free Overlay -->
      <div v-if="distractionFreeMode" class="distraction-free-overlay">
        <button @click="distractionFreeMode = false" class="exit-focus-btn">
          ← Exit Focus Mode
        </button>
      </div>

      <!-- Entries List Mode -->
      <div v-if="viewMode === 'list'" class="entries-section">
        <!-- Search & Filter Bar -->
        <div class="filter-bar">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="🔍 Search entries..."
            class="search-input"
          />

          <select v-model="sortBy" class="sort-select">
            <option value="recent">Most Recent</option>
            <option value="alphabetical">A-Z</option>
          </select>

          <button
            @click="exportAll"
            class="btn-small"
            v-if="entries.length > 0"
          >
            📤 Export All
          </button>
        </div>

        <!-- Tags Filter -->
        <div class="tags-filter" v-if="allTags.length > 0">
          <span class="tags-label">Filter by tag:</span>
          <button
            @click="filterTag = null"
            :class="['tag-btn', { active: !filterTag }]"
          >
            All
          </button>
          <button
            v-for="tag in allTags"
            :key="tag"
            @click="filterTag = tag"
            :class="['tag-btn', { active: filterTag === tag }]"
          >
            #{{ tag }}
          </button>
        </div>

        <!-- Entries List -->
        <div class="entries-list">
          <div v-if="filteredEntries.length === 0" class="empty-state">
            <p>📭 No entries yet</p>
            <button @click="viewMode = 'freeform'" class="btn btn-primary">
              Start Writing
            </button>
          </div>

          <div
            v-for="entry in filteredEntries"
            :key="entry.id"
            class="entry-card"
          >
            <div class="entry-header">
              <span class="entry-mood" v-if="entry.mood">{{ entry.mood }}</span>
              <span class="entry-timestamp">{{
                formatTimestamp(entry.timestamp)
              }}</span>
              <div class="entry-actions">
                <button @click="loadEntry(entry)" class="btn-icon" title="Edit">
                  ✏️
                </button>
                <button
                  @click="copyToClipboard(entry.text)"
                  class="btn-icon"
                  title="Copy"
                >
                  📋
                </button>
                <button
                  @click="deleteEntry(entry.id)"
                  class="btn-icon"
                  title="Delete"
                >
                  🗑️
                </button>
              </div>
            </div>

            <p class="entry-text">{{ entry.text }}</p>

            <div class="entry-tags" v-if="entry.tags.length > 0">
              <span
                v-for="tag in entry.tags"
                :key="tag"
                class="entry-tag"
                @click="filterTag = tag"
              >
                #{{ tag }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Settings Panel -->
      <div v-if="showSettings && !distractionFreeMode" class="settings-panel">
        <h3>⚙️ Customization</h3>

        <div class="setting-group">
          <label>Text Size</label>
          <div class="button-group">
            <button
              @click="textSize = 'small'"
              :class="{ active: textSize === 'small' }"
            >
              Small
            </button>
            <button
              @click="textSize = 'medium'"
              :class="{ active: textSize === 'medium' }"
            >
              Medium
            </button>
            <button
              @click="textSize = 'large'"
              :class="{ active: textSize === 'large' }"
            >
              Large
            </button>
            <button
              @click="textSize = 'xl'"
              :class="{ active: textSize === 'xl' }"
            >
              XL
            </button>
          </div>
        </div>

        <div class="setting-group">
          <label>Line Spacing</label>
          <div class="button-group">
            <button
              @click="lineSpacing = 'tight'"
              :class="{ active: lineSpacing === 'tight' }"
            >
              Tight
            </button>
            <button
              @click="lineSpacing = 'normal'"
              :class="{ active: lineSpacing === 'normal' }"
            >
              Normal
            </button>
            <button
              @click="lineSpacing = 'relaxed'"
              :class="{ active: lineSpacing === 'relaxed' }"
            >
              Relaxed
            </button>
          </div>
        </div>

        <div class="setting-group">
          <label>Timed Writing Duration</label>
          <input
            v-model.number="timerMinutes"
            type="number"
            min="1"
            max="60"
            class="number-input"
          />
          <span class="setting-hint">minutes</span>
        </div>

        <div class="setting-group checkbox">
          <label>
            <input type="checkbox" v-model="autoSaveEnabled" />
            Auto-save while typing
          </label>
        </div>

        <div class="setting-group checkbox">
          <label>
            <input type="checkbox" v-model="promptsEnabled" />
            Show writing prompts
          </label>
        </div>

        <p class="setting-hint">
          💡 Focus Mode removes all UI distractions for pure writing flow
        </p>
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
  transition: all 300ms ease;
}

.content.distraction-free {
  padding: 0;
  background: #fafaf9;
}

.braindump-container {
  width: min(900px, 100%);
  padding: clamp(24px, 4vw, 40px);
  border-radius: 24px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow: var(--shadow);
  backdrop-filter: blur(10px);
}

.distraction-free .braindump-container {
  width: 100%;
  max-width: 750px;
  margin: 0 auto;
  border: none;
  box-shadow: none;
  background: transparent;
  padding: 10vh 5vw;
}

/* Header */
.header {
  text-align: center;
  margin-bottom: 32px;
}

h1 {
  font-family: "Fraunces", serif;
  font-size: clamp(1.8rem, 4vw, 2.2rem);
  margin: 0 0 8px 0;
  color: var(--ink);
}

.subtitle {
  color: var(--muted);
  font-size: 0.9rem;
  margin: 0 0 20px 0;
}

/* View Switcher */
.view-switcher {
  display: flex;
  gap: 8px;
  justify-content: center;
  margin-top: 16px;
}

.view-btn {
  padding: 8px 20px;
  border-radius: 20px;
  border: 1px solid var(--card-border);
  background: var(--input-bg);
  color: var(--ink);
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 200ms ease;
}

.view-btn.active {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

.view-btn:hover:not(.active) {
  border-color: var(--accent-2);
}

/* Prompt Section */
.prompt-section {
  background: rgba(28, 154, 160, 0.08);
  padding: 16px 20px;
  border-radius: 16px;
  margin-bottom: 16px;
  border: 1px dashed var(--accent-2);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.prompt-text {
  margin: 0;
  font-size: 1rem;
  color: var(--ink);
  font-style: italic;
  flex: 1;
}

/* Mood Selector */
.mood-selector {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--input-bg);
  border-radius: 12px;
  flex-wrap: wrap;
}

.mood-label {
  font-size: 0.85rem;
  color: var(--muted);
  font-weight: 500;
}

.mood-btn {
  padding: 8px 12px;
  border-radius: 8px;
  border: 2px solid transparent;
  background: white;
  font-size: 1.5rem;
  cursor: pointer;
  transition: all 150ms ease;
}

.mood-btn:hover {
  transform: scale(1.1);
}

.mood-btn.selected {
  border-color: var(--accent-2);
  background: rgba(28, 154, 160, 0.1);
  transform: scale(1.15);
}

/* Timed Writing Bar */
.timed-writing-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: linear-gradient(135deg, #d4653c, #e07449);
  color: white;
  border-radius: 12px;
  margin-bottom: 16px;
  font-weight: 600;
}

.timer-display {
  font-size: 1.2rem;
  font-family: "Space Grotesk", monospace;
}

/* Textarea */
.braindump-textarea {
  width: 100%;
  min-height: 350px;
  padding: 20px;
  border-radius: 16px;
  border: 1px solid var(--input-border);
  background: var(--input-bg);
  color: var(--ink);
  font-family: "Space Grotesk", sans-serif;
  resize: vertical;
  box-shadow: var(--input-shadow);
  transition: all 200ms ease;
}

.distraction-free .braindump-textarea {
  min-height: 60vh;
  border: none;
  background: transparent;
  box-shadow: none;
  padding: 0;
}

.braindump-textarea::placeholder {
  color: var(--placeholder);
}

.braindump-textarea:focus {
  outline: none;
  border-color: var(--accent-2);
  box-shadow: var(--ring);
}

.distraction-free .braindump-textarea:focus {
  box-shadow: none;
}

/* Text Size Variants */
.size-small {
  font-size: 0.9rem;
}

.size-medium {
  font-size: 1rem;
}

.size-large {
  font-size: 1.15rem;
}

.size-xl {
  font-size: 1.3rem;
}

/* Line Spacing Variants */
.spacing-tight {
  line-height: 1.4;
}

.spacing-normal {
  line-height: 1.6;
}

.spacing-relaxed {
  line-height: 2;
}

/* Stats Bar */
.stats-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  gap: 16px;
  flex-wrap: wrap;
}

.stats {
  display: flex;
  gap: 16px;
  font-size: 0.85rem;
  color: var(--muted);
}

.last-saved {
  color: var(--accent-2);
  font-weight: 500;
}

.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

/* Buttons */
.btn {
  padding: 10px 20px;
  border-radius: 10px;
  border: none;
  font-size: 0.9rem;
  font-weight: 600;
  font-family: "Space Grotesk", sans-serif;
  cursor: pointer;
  transition: all 200ms ease;
}

.btn-primary {
  background: var(--accent);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #e07449;
  transform: translateY(-1px);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  background: var(--card-bg);
  color: var(--ink);
  border: 1px solid var(--card-border);
}

.btn-secondary:hover {
  background: var(--input-bg);
  transform: translateY(-1px);
}

.btn-secondary.active {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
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

.btn-icon {
  padding: 4px 8px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 1rem;
  transition: transform 150ms ease;
}

.btn-icon:hover {
  transform: scale(1.2);
}

/* Quick Actions */
.quick-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--card-border);
  flex-wrap: wrap;
  justify-content: center;
}

/* Distraction-Free Mode */
.distraction-free-overlay {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 1000;
}

.exit-focus-btn {
  padding: 12px 24px;
  border-radius: 24px;
  border: 1px solid var(--card-border);
  background: var(--card-bg);
  color: var(--ink);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: var(--shadow);
  transition: all 200ms ease;
}

.exit-focus-btn:hover {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

/* Entries Section */
.entries-section {
  margin-top: 24px;
}

.filter-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.search-input {
  flex: 1;
  min-width: 200px;
  padding: 10px 16px;
  border-radius: 10px;
  border: 1px solid var(--input-border);
  background: var(--input-bg);
  font-family: inherit;
}

.search-input:focus {
  outline: none;
  border-color: var(--accent-2);
}

.sort-select {
  padding: 10px 16px;
  border-radius: 10px;
  border: 1px solid var(--input-border);
  background: var(--input-bg);
  font-family: inherit;
  cursor: pointer;
}

/* Tags Filter */
.tags-filter {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
  align-items: center;
}

.tags-label {
  font-size: 0.85rem;
  color: var(--muted);
  font-weight: 500;
}

.tag-btn {
  padding: 6px 12px;
  border-radius: 16px;
  border: 1px solid var(--card-border);
  background: var(--input-bg);
  color: var(--ink);
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 150ms ease;
}

.tag-btn.active {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

.tag-btn:hover:not(.active) {
  border-color: var(--accent-2);
}

/* Entries List */
.entries-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.empty-state {
  text-align: center;
  padding: 48px 24px;
  color: var(--muted);
}

.entry-card {
  padding: 16px 20px;
  background: var(--input-bg);
  border-radius: 12px;
  border: 1px solid var(--card-border);
  transition: all 200ms ease;
}

.entry-card:hover {
  border-color: var(--accent-2);
  box-shadow: 0 4px 12px rgba(28, 154, 160, 0.1);
}

.entry-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.entry-mood {
  font-size: 1.3rem;
}

.entry-timestamp {
  font-size: 0.85rem;
  color: var(--muted);
  flex: 1;
}

.entry-actions {
  display: flex;
  gap: 4px;
}

.entry-text {
  margin: 0 0 12px 0;
  line-height: 1.6;
  white-space: pre-wrap;
  color: var(--ink);
}

.entry-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.entry-tag {
  padding: 4px 10px;
  border-radius: 12px;
  background: rgba(28, 154, 160, 0.1);
  color: var(--accent-2);
  font-size: 0.8rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 150ms ease;
}

.entry-tag:hover {
  background: var(--accent-2);
  color: white;
}

/* Settings Panel */
.settings-panel {
  margin-top: 24px;
  padding: 20px;
  background: rgba(28, 154, 160, 0.05);
  border-radius: 16px;
}

.settings-panel h3 {
  margin: 0 0 16px 0;
  font-size: 1.1rem;
  color: var(--ink);
}

.setting-group {
  margin-bottom: 16px;
}

.setting-group label {
  display: block;
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--ink);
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
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background: white;
  color: var(--ink);
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 150ms ease;
}

.button-group button.active {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

.button-group button:hover:not(.active) {
  border-color: var(--accent-2);
}

.number-input {
  width: 80px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--input-border);
  background: white;
  font-family: inherit;
}

.setting-hint {
  font-size: 0.85rem;
  color: var(--muted);
  font-style: italic;
  margin-top: 8px;
  display: block;
}

/* Responsive */
@media (max-width: 640px) {
  .braindump-container {
    padding: 20px;
  }

  .stats-bar {
    flex-direction: column;
    align-items: stretch;
  }

  .actions {
    width: 100%;
  }

  .btn {
    flex: 1;
  }

  .mood-selector {
    justify-content: center;
  }
}
</style>
