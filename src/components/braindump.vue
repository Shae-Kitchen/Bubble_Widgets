<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { useWindowResize } from "../composables/useWindowResize";
import WidgetHeader from "./widgetHeader.vue";

console.log("[Braindump.vue] Loading Brain Dump widget...");

const props = defineProps({
  externalSearchQuery: {
    type: String,
    default: null,
  },
  externalSortBy: {
    type: String,
    default: null,
  },
  useSharedControls: {
    type: Boolean,
    default: false,
  },
});

// Auto-resize window to fit content
useWindowResize({
  minWidth: 800,
  minHeight: 600,
  maxWidth: 1000,
  maxHeight: 900,
  padding: 40,
});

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

// Focus and header controls are now managed by WidgetHeader.
const distractionFreeMode = ref(false);
const timedMode = ref(false);
const timerMinutes = ref(5);

// Filtering, search, and sorting settings for entry list.
const filterTag = ref(null);
const searchQuery = ref("");
const sortBy = ref("recent"); // recent, alphabetical, mood

const braindumpSortOptions = ["recent", "alphabetical"];

watch(
  () => props.externalSearchQuery,
  (value) => {
    if (typeof value === "string" && value !== searchQuery.value) {
      searchQuery.value = value;
    }
  },
  { immediate: true },
);

watch(
  () => props.externalSortBy,
  (value) => {
    if (
      typeof value === "string" &&
      braindumpSortOptions.includes(value) &&
      value !== sortBy.value
    ) {
      sortBy.value = value;
    }
  },
  { immediate: true },
);

// ADHD-friendly customization controls.
const textSize = ref("medium"); // small, medium, large, xl
const lineSpacing = ref("normal"); // tight, normal, relaxed
const promptsEnabled = ref(true);

// Mood tracking state remains in the parent for save/load operations.
const moodOptions = ["���", "���", "���", "���", "���", "���", "���"];
const selectedMood = ref(null);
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

// Apply a prompt selected in WidgetHeader.
function applyPrompt(prompt) {
  currentPrompt.value = prompt;
  notes.value = `${prompt}\n\n`;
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

onMounted(() => {
  console.log("[Braindump.vue] Brain Dump mounted!");
  loadFromStorage();
});
</script>

<template>
  <div
    class="content braindump-content"
    :class="{ 'distraction-free': distractionFreeMode }"
    data-tauri-drag-region
  >
    <div class="braindump-container widget-glass-container">
      <!-- Header -->
      <div class="header" v-if="!distractionFreeMode">
        <h1>��� Brain Dump</h1>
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
            ��� Entries
          </button>
        </div>
      </div>

      <!-- Freeform Writing Mode -->
      <div v-if="viewMode === 'freeform'" class="freeform-section">
        <WidgetHeader
          :view-mode="viewMode"
          :notes="notes"
          :mood-options="moodOptions"
          v-model:prompts-enabled="promptsEnabled"
          v-model:text-size="textSize"
          v-model:line-spacing="lineSpacing"
          v-model:auto-save-enabled="autoSaveEnabled"
          v-model:show-settings="showSettings"
          v-model:selected-mood="selectedMood"
          v-model:current-prompt="currentPrompt"
          v-model:distraction-free-mode="distractionFreeMode"
          v-model:timed-mode="timedMode"
          v-model:timer-minutes="timerMinutes"
          @apply-prompt="applyPrompt"
          @save-note="saveNote"
        />

        <!-- Main Textarea -->
        <textarea
          v-model="notes"
          :placeholder="
            currentPrompt ||
            'Let your thoughts flow freely... Use #tags to categorize (e.g., #todo #idea #worry)'
          "
          class="braindump-textarea widget-input-base"
          :class="[`size-${textSize}`, `spacing-${lineSpacing}`]"
          :disabled="distractionFreeMode && !timedMode"
        ></textarea>

        <!-- Stats & Actions Bar -->
        <div class="stats-bar" v-if="!distractionFreeMode">
          <div class="stats">
            <span>{{ wordCount }} words</span>
            <span>{{ characterCount }} chars</span>
            <span v-if="lastSaved" class="last-saved">
              ��� {{ formatTimestamp(lastSaved) }}
            </span>
          </div>

          <div class="actions">
            <button
              @click="saveNote()"
              class="btn btn-primary widget-btn-base widget-btn-primary"
              :disabled="!notes.trim()"
            >
              ��� Save Entry
            </button>
            <button
              @click="clearCurrent"
              class="btn btn-secondary widget-btn-base widget-btn-secondary"
              :disabled="!notes"
            >
              ���️ Clear
            </button>
          </div>
        </div>
      </div>

      <!-- Entries List Mode -->
      <div v-if="viewMode === 'list'" class="entries-section">
        <!-- Search & Filter Bar -->
        <div class="filter-bar">
          <template v-if="!useSharedControls">
            <input
              v-model="searchQuery"
              type="text"
              placeholder="��� Search entries..."
              class="search-input widget-input-base widget-search-control"
            />

            <select
              v-model="sortBy"
              class="sort-select widget-input-base widget-sort-control"
            >
              <option value="recent">Most Recent</option>
              <option value="alphabetical">A-Z</option>
            </select>
          </template>

          <button
            @click="exportAll"
            class="btn-small widget-btn-small"
            v-if="entries.length > 0"
          >
            ��� Export All
          </button>
        </div>

        <!-- Tags Filter -->
        <div class="tags-filter" v-if="allTags.length > 0">
          <span class="tags-label">Filter by tag:</span>
          <button
            @click="filterTag = null"
            :class="['tag-btn', 'widget-filter-pill', { active: !filterTag }]"
          >
            All
          </button>
          <button
            v-for="tag in allTags"
            :key="tag"
            @click="filterTag = tag"
            :class="[
              'tag-btn',
              'widget-filter-pill',
              { active: filterTag === tag },
            ]"
          >
            #{{ tag }}
          </button>
        </div>

        <!-- Entries List -->
        <div class="entries-list">
          <div v-if="filteredEntries.length === 0" class="empty-state">
            <p>��� No entries yet</p>
            <button
              @click="viewMode = 'freeform'"
              class="btn btn-primary widget-btn-base widget-btn-primary"
            >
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
                <button
                  @click="loadEntry(entry)"
                  class="btn-icon widget-icon-hover"
                  title="Edit"
                >
                  ✏️
                </button>
                <button
                  @click="copyToClipboard(entry.text)"
                  class="btn-icon widget-icon-hover"
                  title="Copy"
                >
                  ���
                </button>
                <button
                  @click="deleteEntry(entry.id)"
                  class="btn-icon widget-icon-hover"
                  title="Delete"
                >
                  ���️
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
    </div>
  </div>
</template>
