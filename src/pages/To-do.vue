<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";

console.log("[To-do.vue] Loading To-Do List widget...");

// Core task state and input fields.
const tasks = ref([]);
const newTaskText = ref("");
const newTaskPriority = ref("medium");
const newTaskEstimate = ref(15);
const newTaskCategory = ref("");

// UI state for tabs, sorting, and focus/edit mode.
const viewMode = ref("input"); // input, filters
const sortBy = ref("priority"); // priority, due, created, alphabetical
const showCompleted = ref(false);
const focusTaskId = ref(null);
const editingTaskId = ref(null);

// Filters for category and search.
const filterCategory = ref(null);
const searchQuery = ref("");

// User settings for estimates and auto-breakdown.
const showEstimates = ref(true);
const autoBreakdown = ref(true);
const celebrateCompletion = ref(true);
const isGeneratingTasks = ref(false);
const aiErrorMessage = ref("");

// Priority color and emoji mapping used in UI badges.
const priorityColors = {
  urgent: { bg: "rgba(239, 68, 68, 0.1)", border: "#ef4444", emoji: "🔥" },
  high: { bg: "rgba(249, 115, 22, 0.1)", border: "#f97316", emoji: "⚡" },
  medium: { bg: "rgba(234, 179, 8, 0.1)", border: "#eab308", emoji: "⭐" },
  low: { bg: "rgba(34, 197, 94, 0.1)", border: "#22c55e", emoji: "🌱" },
};

// Suggested categories for input autocomplete.
const categories = ref(["Work", "Personal", "Home", "Health", "Finance"]);

// Filtered and sorted task list for display.
const filteredTasks = computed(() => {
  let filtered = [...tasks.value];

  // Filter by status - always show active tasks in main view
  filtered = filtered.filter((t) => !t.completed);

  // Filter by category
  if (filterCategory.value) {
    filtered = filtered.filter((t) => t.category === filterCategory.value);
  }

  // Filter by search
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    filtered = filtered.filter(
      (t) =>
        t.text.toLowerCase().includes(query) ||
        (t.subtasks &&
          t.subtasks.some((st) => st.text.toLowerCase().includes(query))),
    );
  }

  // Sort
  filtered.sort((a, b) => {
    if (sortBy.value === "priority") {
      const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    } else if (sortBy.value === "due") {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    } else if (sortBy.value === "created") {
      return b.createdAt - a.createdAt;
    } else {
      return a.text.localeCompare(b.text);
    }
  });

  return filtered;
});

// All categories currently in use.
const allCategories = computed(() => {
  const cats = new Set(categories.value);
  tasks.value.forEach((task) => {
    if (task.category) cats.add(task.category);
  });
  return Array.from(cats);
});

// Summary stats for progress card.
const completionStats = computed(() => {
  const total = tasks.value.length;
  const completed = tasks.value.filter((t) => t.completed).length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { total, completed, percentage };
});

// Task currently in focus mode.
const focusedTask = computed(() => {
  return tasks.value.find((t) => t.id === focusTaskId.value);
});

// Task creation and mutations.
function addTask() {
  if (!newTaskText.value.trim()) return;

  const task = {
    id: Date.now(),
    text: newTaskText.value.trim(),
    completed: false,
    priority: newTaskPriority.value,
    estimate: newTaskEstimate.value,
    category: newTaskCategory.value || null,
    createdAt: Date.now(),
    completedAt: null,
    dueDate: null,
    subtasks: [],
    notes: "",
  };

  // Auto-breakdown if task seems complex
  if (autoBreakdown.value && shouldBreakdown(task.text)) {
    task.subtasks = generateSubtasks(task.text);
  }

  tasks.value.unshift(task);

  // Reset form
  newTaskText.value = "";
  newTaskPriority.value = "medium";
  newTaskEstimate.value = 15;

  saveToStorage();
  console.log("[To-do] Task added:", task);
}

function splitCommaSeparatedTasks(text) {
  return String(text || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function createTaskFromAIItem(item, fallbackText) {
  const safeText = String(item?.text || fallbackText || "").trim();
  if (!safeText) return null;

  const safePriority = ["urgent", "high", "medium", "low"].includes(
    item?.priority,
  )
    ? item.priority
    : "medium";

  const parsedEstimate = Number(item?.estimate);
  const safeEstimate =
    Number.isFinite(parsedEstimate) && parsedEstimate > 0
      ? Math.round(parsedEstimate)
      : 15;

  const safeCategory =
    typeof item?.category === "string" && item.category.trim()
      ? item.category.trim()
      : null;

  const safeSubtasks = Array.isArray(item?.subtasks)
    ? item.subtasks
        .map((subtask, index) => {
          const subtaskText = String(subtask || "").trim();
          if (!subtaskText) return null;
          return {
            id: Date.now() + index + Math.floor(Math.random() * 1000),
            text: subtaskText,
            completed: false,
          };
        })
        .filter(Boolean)
    : [];

  return {
    id: Date.now() + Math.floor(Math.random() * 100000),
    text: safeText,
    completed: false,
    priority: safePriority,
    estimate: safeEstimate,
    category: safeCategory,
    createdAt: Date.now(),
    completedAt: null,
    dueDate: null,
    subtasks: safeSubtasks,
    notes: "",
  };
}

async function generateTasksWithAI() {
  const sourceText = newTaskText.value.trim();
  if (!sourceText) return;

  isGeneratingTasks.value = true;
  aiErrorMessage.value = "";

  try {
    const parsed = await invoke("generate_tasks_with_ai", {
      input: sourceText,
    });

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("LLM did not return any tasks.");
    }

    const generatedTasks = parsed
      .flatMap((item) => {
        const baseText = item?.text || sourceText;
        const splitTasks = splitCommaSeparatedTasks(baseText);

        if (!splitTasks.length) {
          const fallbackTask = createTaskFromAIItem(item, sourceText);
          return fallbackTask ? [fallbackTask] : [];
        }

        return splitTasks
          .map((taskText) =>
            createTaskFromAIItem(
              {
                ...item,
                text: taskText,
              },
              taskText,
            ),
          )
          .filter(Boolean);
      })
      .filter(Boolean);

    if (!generatedTasks.length) {
      throw new Error("Generated tasks were empty after validation.");
    }

    generatedTasks
      .slice()
      .reverse()
      .forEach((task) => {
        tasks.value.unshift(task);
        if (task.category && !categories.value.includes(task.category)) {
          categories.value.push(task.category);
        }
      });

    newTaskText.value = "";
    saveToStorage();
  } catch (error) {
    console.error("[To-do] AI generation failed:", error);
    aiErrorMessage.value =
      (typeof error === "string" && error) ||
      error?.message ||
      "Failed to generate tasks.";
  } finally {
    isGeneratingTasks.value = false;
  }
}

// Heuristic check for tasks that benefit from subtasks.
function shouldBreakdown(text) {
  const complexWords = [
    "clean",
    "organize",
    "plan",
    "prepare",
    "finish",
    "complete",
    "project",
  ];
  const textLower = text.toLowerCase();
  return (
    complexWords.some((word) => textLower.includes(word)) || text.length > 40
  );
}

// Generate subtasks based on simple keyword patterns.
function generateSubtasks(taskText) {
  // Simple heuristic-based subtask generation
  const textLower = taskText.toLowerCase();

  if (textLower.includes("clean")) {
    return [
      {
        id: Date.now() + 1,
        text: "Gather cleaning supplies",
        completed: false,
      },
      { id: Date.now() + 2, text: "Remove clutter", completed: false },
      { id: Date.now() + 3, text: "Clean surfaces", completed: false },
      { id: Date.now() + 4, text: "Final inspection", completed: false },
    ];
  } else if (textLower.includes("organize")) {
    return [
      { id: Date.now() + 1, text: "Sort items", completed: false },
      { id: Date.now() + 2, text: "Decide what to keep", completed: false },
      { id: Date.now() + 3, text: "Arrange by category", completed: false },
    ];
  } else if (textLower.includes("project") || textLower.includes("plan")) {
    return [
      { id: Date.now() + 1, text: "Define goal", completed: false },
      { id: Date.now() + 2, text: "List requirements", completed: false },
      { id: Date.now() + 3, text: "Create action steps", completed: false },
      { id: Date.now() + 4, text: "Set deadlines", completed: false },
    ];
  }

  return [];
}

// Toggle task completion and optionally celebrate.
function toggleTask(taskId) {
  const task = tasks.value.find((t) => t.id === taskId);
  if (!task) return;

  task.completed = !task.completed;
  task.completedAt = task.completed ? Date.now() : null;

  if (task.completed && celebrateCompletion.value) {
    celebrateTask(task.text);
  }

  saveToStorage();
}

// Toggle a subtask and auto-complete parent if needed.
function toggleSubtask(taskId, subtaskId) {
  const task = tasks.value.find((t) => t.id === taskId);
  if (!task) return;

  const subtask = task.subtasks.find((st) => st.id === subtaskId);
  if (subtask) {
    subtask.completed = !subtask.completed;

    // Auto-complete parent if all subtasks done
    if (task.subtasks.every((st) => st.completed)) {
      task.completed = true;
      task.completedAt = Date.now();

      if (celebrateCompletion.value) {
        celebrateTask(task.text);
      }
    }

    saveToStorage();
  }
}

// Celebrate with a notification when enabled.
function celebrateTask(taskText) {
  const messages = [
    "🎉 Awesome! Task complete!",
    "✨ Great job! Keep it up!",
    "🌟 You did it! Well done!",
    "🎊 Task crushed! You're amazing!",
    "🏆 Victory! Task completed!",
  ];

  const message = messages[Math.floor(Math.random() * messages.length)];

  // Simple alert for now (could be replaced with toast notification)
  setTimeout(() => {
    if (window.Notification && Notification.permission === "granted") {
      new Notification(message, { body: `"${taskText}"` });
    }
  }, 100);
}

// Delete a task after user confirmation.
function deleteTask(taskId) {
  if (confirm("Delete this task?")) {
    tasks.value = tasks.value.filter((t) => t.id !== taskId);
    saveToStorage();
  }
}

// Add a quick subtask via prompt.
function addSubtask(taskId) {
  const task = tasks.value.find((t) => t.id === taskId);
  if (!task) return;

  const subtaskText = prompt("Add a sub-step:");
  if (subtaskText && subtaskText.trim()) {
    task.subtasks.push({
      id: Date.now(),
      text: subtaskText.trim(),
      completed: false,
    });
    saveToStorage();
  }
}

// Toggle focus mode for a specific task.
function setFocusTask(taskId) {
  focusTaskId.value = focusTaskId.value === taskId ? null : taskId;
}

// Remove all completed tasks.
function clearCompleted() {
  if (confirm("Clear all completed tasks?")) {
    tasks.value = tasks.value.filter((t) => !t.completed);
    saveToStorage();
  }
}

// Update a task's priority.
function setPriority(taskId, priority) {
  const task = tasks.value.find((t) => t.id === taskId);
  if (task) {
    task.priority = priority;
    saveToStorage();
  }
}

// Format minutes into a readable string.
function estimateToString(minutes) {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

// Compute subtask completion percentage.
function getProgressPercentage(task) {
  if (!task.subtasks || task.subtasks.length === 0) return 0;
  const completed = task.subtasks.filter((st) => st.completed).length;
  return Math.round((completed / task.subtasks.length) * 100);
}

// Persist tasks to localStorage.
function saveToStorage() {
  try {
    localStorage.setItem("todo_tasks", JSON.stringify(tasks.value));
  } catch (e) {
    console.error("[To-do] Failed to save:", e);
  }
}

// Restore tasks from localStorage.
function loadFromStorage() {
  try {
    const saved = localStorage.getItem("todo_tasks");
    if (saved) {
      tasks.value = JSON.parse(saved);
      console.log("[To-do] Loaded", tasks.value.length, "tasks");
    }
  } catch (e) {
    console.error("[To-do] Failed to load:", e);
  }
}

onMounted(() => {
  console.log("[To-do.vue] To-Do List mounted!");
  loadFromStorage();

  // Request notification permission
  if (window.Notification && Notification.permission === "default") {
    Notification.requestPermission();
  }
});
</script>

<template>
  <div class="content">
    <div class="todo-container">
      <!-- Main Input View -->
      <div v-if="viewMode === 'input'" class="input-view">
        <!-- Header -->
        <div class="header">
          <h1>✅ Taskmaster</h1>
          <p class="subtitle">Capture • Organize • Complete</p>
        </div>

        <!-- Task Input Textarea -->
        <textarea
          v-model="newTaskText"
          placeholder="What needs to be done? Start typing..."
          class="task-input-textarea"
          @keydown.ctrl.enter="addTask"
          @keydown.meta.enter="addTask"
        ></textarea>

        <!-- Task Options -->
        <div class="task-options">
          <select v-model="newTaskPriority" class="priority-select">
            <option value="urgent">🔥 Urgent</option>
            <option value="high">⚡ High</option>
            <option value="medium">⭐ Medium</option>
            <option value="low">🌱 Low</option>
          </select>

          <div class="estimate-group">
            <input
              v-model.number="newTaskEstimate"
              type="number"
              min="5"
              step="5"
              class="estimate-input"
              placeholder="15"
            />
            <span class="estimate-label">min</span>
          </div>

          <input
            v-model="newTaskCategory"
            type="text"
            list="categories"
            placeholder="Category"
            class="category-input"
          />
          <datalist id="categories">
            <option v-for="cat in categories" :key="cat" :value="cat">
              {{ cat }}
            </option>
          </datalist>

          <button
            @click="generateTasksWithAI"
            class="btn btn-secondary"
            :disabled="isGeneratingTasks || !newTaskText.trim()"
          >
            {{ isGeneratingTasks ? "Generating..." : "Add Task" }}
          </button>
          <button @click="viewMode = 'filters'" class="btn btn-secondary">
            Filters
          </button>
        </div>

        <p v-if="aiErrorMessage" class="ai-feedback error">
          {{ aiErrorMessage }}
        </p>
        <p v-else-if="isGeneratingTasks" class="ai-feedback">
          AI is organizing your tasks...
        </p>

        <!-- Tasks List -->
        <div class="tasks-list">
          <div v-if="filteredTasks.length === 0" class="empty-state">
            No active tasks. Add one to get started!
          </div>

          <div v-for="task in filteredTasks" :key="task.id" class="task-card">
            <div class="task-header">
              <input
                type="checkbox"
                :checked="task.completed"
                @change="toggleTask(task.id)"
                class="task-checkbox"
              />
              <div class="task-content">
                <div class="task-main">
                  <span
                    class="task-text"
                    :class="{ completed: task.completed }"
                  >
                    {{ task.text }}
                  </span>
                  <div class="task-badges">
                    <span v-if="task.category" class="badge category-badge">
                      {{ task.category }}
                    </span>
                    <span v-if="showEstimates" class="badge estimate-badge">
                      {{ estimateToString(task.estimate) }}
                    </span>
                    <span
                      class="badge priority-badge"
                      :style="{
                        background: priorityColors[task.priority].bg,
                        borderColor: priorityColors[task.priority].border,
                        color: priorityColors[task.priority].border,
                      }"
                    >
                      {{ priorityColors[task.priority].emoji }}
                      {{ task.priority }}
                    </span>
                  </div>
                </div>

                <!-- Subtasks -->
                <div v-if="task.subtasks.length > 0" class="subtasks-list">
                  <div
                    v-for="subtask in task.subtasks"
                    :key="subtask.id"
                    class="subtask-item"
                  >
                    <input
                      type="checkbox"
                      :checked="subtask.completed"
                      @change="toggleSubtask(task.id, subtask.id)"
                      class="subtask-checkbox"
                    />
                    <span :class="{ completed: subtask.completed }">
                      {{ subtask.text }}
                    </span>
                  </div>
                </div>
              </div>
              <div class="task-actions">
                <button
                  @click="addSubtask(task.id)"
                  class="btn-icon"
                  title="Add subtask"
                >
                  ➕
                </button>
                <button
                  @click="deleteTask(task.id)"
                  class="btn-icon"
                  title="Delete task"
                >
                  🗑️
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Filters View -->
      <div v-if="viewMode === 'filters'" class="filters-view">
        <div class="filters-header">
          <h2>Filter & Sort Tasks</h2>
          <button @click="viewMode = 'input'" class="btn-icon close-btn">
            ✕
          </button>
        </div>

        <!-- Category Filter -->
        <div class="filter-section">
          <h3>Category</h3>
          <button
            @click="filterCategory = null"
            :class="['filter-btn', { active: !filterCategory }]"
          >
            All Categories
          </button>
          <button
            v-for="cat in allCategories"
            :key="cat"
            @click="filterCategory = cat"
            :class="['filter-btn', { active: filterCategory === cat }]"
          >
            {{ cat }}
          </button>
        </div>

        <!-- Sort Options -->
        <div class="filter-section">
          <h3>Sort By</h3>
          <select v-model="sortBy" class="sort-select">
            <option value="priority">Priority</option>
            <option value="due">Due Date</option>
            <option value="created">Newest First</option>
            <option value="alphabetical">Alphabetical</option>
          </select>
        </div>

        <!-- Search -->
        <div class="filter-section">
          <h3>Search</h3>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Find tasks..."
            class="search-input"
          />
        </div>

        <!-- Display Options -->
        <div class="filter-section">
          <h3>Options</h3>
          <label class="checkbox-label">
            <input type="checkbox" v-model="showEstimates" />
            Show time estimates
          </label>
          <label class="checkbox-label">
            <input type="checkbox" v-model="autoBreakdown" />
            Auto-break complex tasks
          </label>
          <label class="checkbox-label">
            <input type="checkbox" v-model="celebrateCompletion" />
            Celebrate completions
          </label>
        </div>

        <!-- Clear Actions -->
        <div class="filter-section">
          <h3>Actions</h3>
          <button @click="clearCompleted" class="btn btn-secondary">
            Clear Completed Tasks
          </button>
        </div>

        <button @click="viewMode = 'input'" class="btn btn-primary back-btn">
          Back to Tasks
        </button>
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

.todo-container {
  width: min(900px, 100%);
  padding: clamp(24px, 4vw, 40px);
  border-radius: 24px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow: var(--shadow);
  backdrop-filter: blur(10px);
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

/* Input View */
.input-view {
  display: flex;
  flex-direction: column;
}

/* Task Input Textarea - Braindump Style */
.task-input-textarea {
  width: 100%;
  min-height: 350px;
  padding: 20px;
  border-radius: 16px;
  border: 1px solid var(--input-border);
  background: var(--input-bg);
  color: var(--ink);
  font-family: "Space Grotesk", sans-serif;
  font-size: 1rem;
  line-height: 1.6;
  resize: vertical;
  box-shadow: var(--input-shadow);
  transition: all 200ms ease;
  margin-bottom: 16px;
}

.task-input-textarea::placeholder {
  color: var(--placeholder);
}

.task-input-textarea:focus {
  outline: none;
  border-color: var(--accent-2);
  box-shadow: var(--ring);
}

/* Task Options */
.task-options {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 24px;
}

.priority-select,
.sort-select {
  padding: 10px 16px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background: white;
  font-family: inherit;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 500;
}

.estimate-group {
  display: flex;
  align-items: center;
  gap: 4px;
}

.estimate-input {
  width: 70px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background: white;
  font-family: inherit;
  font-size: 0.9rem;
}

.estimate-label {
  font-size: 0.85rem;
  color: var(--muted);
  font-weight: 500;
  white-space: nowrap;
}

.category-input {
  flex: 0 1 150px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background: white;
  font-family: inherit;
  font-size: 0.9rem;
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

.btn-primary:hover {
  background: #e07449;
  transform: translateY(-1px);
}

.btn-secondary {
  background: var(--input-bg);
  color: var(--ink);
  border: 1px solid var(--card-border);
}

.btn-secondary:hover {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn:disabled:hover {
  transform: none;
}

.btn-icon {
  padding: 4px 8px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 1.2rem;
  transition: transform 150ms ease;
}

.btn-icon:hover {
  transform: scale(1.2);
}

/* Tasks List */
.tasks-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-state {
  text-align: center;
  padding: 48px 24px;
  color: var(--muted);
  font-size: 1rem;
}

.task-card {
  padding: 16px;
  background: var(--input-bg);
  border-radius: 12px;
  border: 1px solid var(--card-border);
  border-left-width: 4px;
  transition: all 200ms ease;
}

.task-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.task-card.completed {
  opacity: 0.6;
}

.task-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.task-checkbox {
  margin-top: 4px;
  width: 20px;
  height: 20px;
  cursor: pointer;
}

.task-content {
  flex: 1;
}

.task-main {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 8px;
}

.task-text {
  font-size: 1rem;
  color: var(--ink);
  font-weight: 500;
  flex: 1;
}

.task-text.completed {
  text-decoration: line-through;
  opacity: 0.6;
}

.task-badges {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.badge {
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
}

.category-badge {
  background: rgba(28, 154, 160, 0.1);
  color: var(--accent-2);
}

.estimate-badge {
  background: rgba(234, 179, 8, 0.1);
  color: #eab308;
}

.priority-badge {
  border: 1px solid currentColor;
}

.subtasks-list {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.subtask-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: white;
  border-radius: 8px;
  font-size: 0.9rem;
}

.subtask-checkbox {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.subtask-item span.completed {
  text-decoration: line-through;
  opacity: 0.6;
}

.task-actions {
  display: flex;
  gap: 4px;
  align-items: flex-start;
}

.ai-feedback {
  margin: -8px 0 18px 2px;
  font-size: 0.85rem;
  color: var(--muted);
}

.ai-feedback.error {
  color: #b91c1c;
}

/* Filters View */
.filters-view {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.filters-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.filters-header h2 {
  margin: 0;
  font-size: 1.5rem;
  color: var(--ink);
}

.filters-header .close-btn {
  font-size: 1.5rem;
}

.filter-section {
  padding-bottom: 16px;
  border-bottom: 1px solid var(--card-border);
}

.filter-section h3 {
  margin: 0 0 12px 0;
  font-size: 0.95rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--muted);
  font-weight: 600;
}

.filter-btn {
  padding: 8px 16px;
  margin-right: 8px;
  margin-bottom: 8px;
  border-radius: 20px;
  border: 1px solid var(--card-border);
  background: var(--input-bg);
  color: var(--ink);
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 150ms ease;
}

.filter-btn:hover {
  border-color: var(--accent-2);
}

.filter-btn.active {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

.search-input {
  width: 100%;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid var(--input-border);
  background: white;
  font-family: inherit;
  font-size: 0.95rem;
  transition: border-color 200ms ease;
}

.search-input:focus {
  outline: none;
  border-color: var(--accent-2);
}

.sort-select {
  width: 100%;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  cursor: pointer;
  font-size: 0.95rem;
  color: var(--ink);
}

.checkbox-label input {
  cursor: pointer;
}

.back-btn {
  width: 100%;
  margin-top: 16px;
}

/* Responsive */
@media (max-width: 640px) {
  .todo-container {
    padding: 20px;
  }

  .task-input-textarea {
    min-height: 300px;
  }

  .task-options {
    flex-direction: column;
    align-items: stretch;
  }

  .btn {
    flex: 1;
  }

  .estimate-group {
    width: 100%;
  }

  .estimate-input {
    flex: 1;
  }

  .category-input {
    flex: 1;
  }

  .filter-btn {
    margin-right: 4px;
  }
}
</style>
