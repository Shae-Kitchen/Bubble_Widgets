<script setup>
import { ref, computed, onMounted, watch } from "vue";

console.log("[To-do.vue] Loading To-Do List widget...");

// Core task state and input fields.
const tasks = ref([]);
const newTaskText = ref("");
const newTaskPriority = ref("medium");
const newTaskEstimate = ref(15);
const newTaskCategory = ref("");

// UI state for tabs, sorting, and focus/edit mode.
const viewMode = ref("active"); // active, completed, all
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

  // Filter by status
  if (viewMode.value === "active") {
    filtered = filtered.filter((t) => !t.completed);
  } else if (viewMode.value === "completed") {
    filtered = filtered.filter((t) => t.completed);
  }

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
      <!-- Header -->
      <div class="header">
        <h1>✅ To-Do List</h1>
        <p class="subtitle">Break it down • Track progress • Celebrate wins</p>

        <!-- Stats -->
        <div class="stats-card">
          <div class="stat-item">
            <span class="stat-value">{{ completionStats.completed }}</span>
            <span class="stat-label">Completed</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat-item">
            <span class="stat-value">{{
              completionStats.total - completionStats.completed
            }}</span>
            <span class="stat-label">Remaining</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat-item wide">
            <div class="progress-bar">
              <div
                class="progress-fill"
                :style="{ width: completionStats.percentage + '%' }"
              ></div>
            </div>
            <span class="progress-text"
              >{{ completionStats.percentage }}% Complete</span
            >
          </div>
        </div>
      </div>

      <!-- Add Task Form -->
      <div class="add-task-section">
        <input
          v-model="newTaskText"
          type="text"
          placeholder="What needs to be done?"
          class="task-input"
          @keyup.enter="addTask"
        />

        <div class="task-options">
          <select v-model="newTaskPriority" class="priority-select">
            <option value="urgent">🔥 Urgent</option>
            <option value="high">⚡ High</option>
            <option value="medium">⭐ Medium</option>
            <option value="low">🌱 Low</option>
          </select>

          <input
            v-model.number="newTaskEstimate"
            type="number"
            min="5"
            step="5"
            class="estimate-input"
            placeholder="15"
          />
          <span class="estimate-label">min</span>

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

          <button @click="addTask" class="btn btn-primary">➕ Add Task</button>
        </div>
      </div>

      <!-- Filters & View Controls -->
      <div class="controls-bar">
        <div class="view-tabs">
          <button
            @click="viewMode = 'active'"
            :class="['tab-btn', { active: viewMode === 'active' }]"
          >
            📋 Active ({{ tasks.filter((t) => !t.completed).length }})
          </button>
          <button
            @click="viewMode = 'completed'"
            :class="['tab-btn', { active: viewMode === 'completed' }]"
          >
            ✅ Done ({{ tasks.filter((t) => t.completed).length }})
          </button>
          <button
            @click="viewMode = 'all'"
            :class="['tab-btn', { active: viewMode === 'all' }]"
          >
            📂 All
          </button>
        </div>

        <div class="sort-controls">
          <select v-model="sortBy" class="sort-select">
            <option value="priority">Sort: Priority</option>
            <option value="due">Sort: Due Date</option>
            <option value="created">Sort: Recent</option>
            <option value="alphabetical">Sort: A-Z</option>
          </select>

          <button
            v-if="tasks.some((t) => t.completed)"
            @click="clearCompleted"
            class="btn-small"
          >
            🗑️ Clear Done
          </button>
        </div>
      </div>

      <!-- Category Filter -->
      <div class="category-filter" v-if="allCategories.length > 0">
        <button
          @click="filterCategory = null"
          :class="['category-chip', { active: !filterCategory }]"
        >
          All
        </button>
        <button
          v-for="cat in allCategories"
          :key="cat"
          @click="filterCategory = cat"
          :class="['category-chip', { active: filterCategory === cat }]"
        >
          {{ cat }}
        </button>
      </div>

      <!-- Focus Mode Display -->
      <div v-if="focusedTask" class="focus-card">
        <div class="focus-header">
          <h3>🎯 Currently Focusing On:</h3>
          <button @click="focusTaskId = null" class="btn-small">
            Exit Focus
          </button>
        </div>
        <div class="focus-task">
          <div
            class="task-priority-badge"
            :style="{
              background: priorityColors[focusedTask.priority].bg,
              borderColor: priorityColors[focusedTask.priority].border,
            }"
          >
            {{ priorityColors[focusedTask.priority].emoji }}
          </div>
          <h2>{{ focusedTask.text }}</h2>
          <p v-if="focusedTask.estimate" class="focus-estimate">
            ⏱️ Estimated: {{ estimateToString(focusedTask.estimate) }}
          </p>

          <!-- Subtasks in focus mode -->
          <div
            v-if="focusedTask.subtasks && focusedTask.subtasks.length > 0"
            class="focus-subtasks"
          >
            <h4>Steps:</h4>
            <div
              v-for="subtask in focusedTask.subtasks"
              :key="subtask.id"
              class="focus-subtask"
            >
              <input
                type="checkbox"
                :checked="subtask.completed"
                @change="toggleSubtask(focusedTask.id, subtask.id)"
                class="subtask-checkbox"
              />
              <span :class="{ completed: subtask.completed }">{{
                subtask.text
              }}</span>
            </div>
          </div>

          <button
            @click="toggleTask(focusedTask.id)"
            class="btn btn-primary"
            style="margin-top: 20px"
          >
            ✓ Mark Complete
          </button>
        </div>
      </div>

      <!-- Tasks List -->
      <div class="tasks-list">
        <div v-if="filteredTasks.length === 0" class="empty-state">
          <p v-if="viewMode === 'completed'">🎉 No completed tasks yet</p>
          <p v-else-if="searchQuery || filterCategory">
            No tasks match your filters
          </p>
          <p v-else>📝 No tasks yet. Add one above to get started!</p>
        </div>

        <div
          v-for="task in filteredTasks"
          :key="task.id"
          :class="[
            'task-card',
            {
              completed: task.completed,
              focused: task.id === focusTaskId,
            },
          ]"
          :style="{
            borderLeftColor: priorityColors[task.priority].border,
            borderLeftWidth: '4px',
          }"
        >
          <!-- Task Header -->
          <div class="task-header">
            <input
              type="checkbox"
              :checked="task.completed"
              @change="toggleTask(task.id)"
              class="task-checkbox"
            />

            <div class="task-content">
              <div class="task-main">
                <span :class="['task-text', { completed: task.completed }]">
                  {{ task.text }}
                </span>
                <div class="task-badges">
                  <span v-if="task.category" class="badge category-badge">
                    {{ task.category }}
                  </span>
                  <span
                    v-if="showEstimates && task.estimate"
                    class="badge estimate-badge"
                  >
                    ⏱️ {{ estimateToString(task.estimate) }}
                  </span>
                  <span
                    class="badge priority-badge"
                    :style="{
                      background: priorityColors[task.priority].bg,
                      color: priorityColors[task.priority].border,
                    }"
                  >
                    {{ priorityColors[task.priority].emoji }}
                  </span>
                </div>
              </div>

              <!-- Progress bar for tasks with subtasks -->
              <div
                v-if="task.subtasks && task.subtasks.length > 0"
                class="task-progress"
              >
                <div class="mini-progress-bar">
                  <div
                    class="mini-progress-fill"
                    :style="{ width: getProgressPercentage(task) + '%' }"
                  ></div>
                </div>
                <span class="progress-label">
                  {{ task.subtasks.filter((st) => st.completed).length }}/{{
                    task.subtasks.length
                  }}
                  steps
                </span>
              </div>

              <!-- Subtasks -->
              <div
                v-if="task.subtasks && task.subtasks.length > 0"
                class="subtasks-list"
              >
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
                  <span :class="{ completed: subtask.completed }">{{
                    subtask.text
                  }}</span>
                </div>
              </div>
            </div>

            <!-- Actions -->
            <div class="task-actions">
              <button
                @click="setFocusTask(task.id)"
                class="btn-icon"
                :title="task.id === focusTaskId ? 'Unfocus' : 'Focus on this'"
              >
                {{ task.id === focusTaskId ? "🎯" : "👁️" }}
              </button>
              <button
                @click="addSubtask(task.id)"
                class="btn-icon"
                title="Add sub-step"
              >
                ➕
              </button>
              <button
                @click="deleteTask(task.id)"
                class="btn-icon"
                title="Delete"
              >
                🗑️
              </button>
            </div>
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

/* Stats Card */
.stats-card {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 16px 24px;
  background: linear-gradient(
    135deg,
    rgba(28, 154, 160, 0.1),
    rgba(212, 101, 60, 0.1)
  );
  border-radius: 16px;
  border: 1px solid var(--card-border);
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stat-item.wide {
  flex: 1;
}

.stat-value {
  font-size: 1.8rem;
  font-weight: 700;
  color: var(--accent-2);
  font-family: "Space Grotesk", monospace;
}

.stat-label {
  font-size: 0.8rem;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.stat-divider {
  width: 1px;
  height: 40px;
  background: var(--card-border);
}

.progress-bar {
  width: 100%;
  height: 12px;
  background: rgba(0, 0, 0, 0.1);
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 4px;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--accent-2), var(--accent));
  transition: width 300ms ease;
  border-radius: 12px;
}

.progress-text {
  font-size: 0.8rem;
  color: var(--muted);
  font-weight: 600;
}

/* Add Task Section */
.add-task-section {
  margin-bottom: 24px;
  padding: 20px;
  background: var(--input-bg);
  border-radius: 16px;
  border: 2px dashed var(--card-border);
}

.task-input {
  width: 100%;
  padding: 14px 16px;
  border-radius: 12px;
  border: 2px solid var(--input-border);
  background: white;
  font-size: 1rem;
  font-family: inherit;
  margin-bottom: 12px;
  transition: border-color 200ms ease;
}

.task-input:focus {
  outline: none;
  border-color: var(--accent-2);
}

.task-options {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}

.priority-select,
.sort-select {
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background: white;
  font-family: inherit;
  cursor: pointer;
  font-size: 0.9rem;
}

.estimate-input {
  width: 70px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background: white;
  font-family: inherit;
}

.estimate-label {
  font-size: 0.9rem;
  color: var(--muted);
  margin-right: 8px;
}

.category-input {
  flex: 1;
  min-width: 120px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background: white;
  font-family: inherit;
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
  font-size: 1.1rem;
  transition: transform 150ms ease;
}

.btn-icon:hover {
  transform: scale(1.2);
}

/* Controls Bar */
.controls-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  gap: 16px;
  flex-wrap: wrap;
}

.view-tabs {
  display: flex;
  gap: 8px;
}

.tab-btn {
  padding: 8px 16px;
  border-radius: 10px;
  border: 1px solid var(--card-border);
  background: var(--input-bg);
  color: var(--ink);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 150ms ease;
}

.tab-btn.active {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

.sort-controls {
  display: flex;
  gap: 8px;
  align-items: center;
}

/* Category Filter */
.category-filter {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.category-chip {
  padding: 6px 14px;
  border-radius: 16px;
  border: 1px solid var(--card-border);
  background: var(--input-bg);
  color: var(--ink);
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 150ms ease;
}

.category-chip.active {
  background: var(--accent-2);
  color: white;
  border-color: var(--accent-2);
}

/* Focus Card */
.focus-card {
  margin-bottom: 24px;
  padding: 24px;
  background: linear-gradient(
    135deg,
    rgba(212, 101, 60, 0.1),
    rgba(28, 154, 160, 0.1)
  );
  border-radius: 16px;
  border: 2px solid var(--accent);
}

.focus-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.focus-header h3 {
  margin: 0;
  font-size: 1rem;
  color: var(--ink);
}

.focus-task h2 {
  margin: 16px 0;
  font-size: 1.5rem;
  color: var(--ink);
}

.focus-estimate {
  color: var(--muted);
  margin: 8px 0;
}

.focus-subtasks {
  margin-top: 20px;
}

.focus-subtasks h4 {
  margin: 0 0 12px 0;
  font-size: 0.9rem;
  color: var(--muted);
  text-transform: uppercase;
}

.focus-subtask {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  background: white;
  border-radius: 8px;
  margin-bottom: 8px;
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
  font-size: 1.1rem;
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

.task-card.focused {
  border-color: var(--accent);
  background: rgba(212, 101, 60, 0.05);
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

.task-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.mini-progress-bar {
  flex: 1;
  height: 6px;
  background: rgba(0, 0, 0, 0.1);
  border-radius: 6px;
  overflow: hidden;
}

.mini-progress-fill {
  height: 100%;
  background: var(--accent-2);
  transition: width 300ms ease;
}

.progress-label {
  font-size: 0.75rem;
  color: var(--muted);
  white-space: nowrap;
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

.task-priority-badge {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  border: 2px solid;
  margin-bottom: 12px;
}

/* Responsive */
@media (max-width: 640px) {
  .todo-container {
    padding: 20px;
  }

  .stats-card {
    flex-direction: column;
    gap: 12px;
  }

  .stat-divider {
    display: none;
  }

  .controls-bar {
    flex-direction: column;
    align-items: stretch;
  }

  .view-tabs {
    width: 100%;
    justify-content: space-between;
  }

  .task-options {
    flex-direction: column;
    align-items: stretch;
  }

  .btn {
    width: 100%;
  }
}
</style>
