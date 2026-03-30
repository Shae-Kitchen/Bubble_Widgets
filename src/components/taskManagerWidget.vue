<script setup>
import { computed, ref } from "vue";
import Braindump from "./braindump.vue";
import Todo from "./to-do.vue";

const activeView = ref("todo");
const sharedSearchQuery = ref("");
const todoSortBy = ref("priority");
const braindumpSortBy = ref("recent");

const sortOptions = computed(() => {
  if (activeView.value === "todo") {
    return [
      { value: "priority", label: "Priority" },
      { value: "due", label: "Due Date" },
      { value: "created", label: "Newest" },
      { value: "alphabetical", label: "A-Z" },
    ];
  }

  return [
    { value: "recent", label: "Most Recent" },
    { value: "alphabetical", label: "A-Z" },
  ];
});

const activeSortValue = computed({
  get() {
    return activeView.value === "todo"
      ? todoSortBy.value
      : braindumpSortBy.value;
  },
  set(value) {
    if (activeView.value === "todo") {
      todoSortBy.value = value;
      return;
    }

    braindumpSortBy.value = value;
  },
});

function switchView(view) {
  activeView.value = view;
}
</script>

<template>
  <div class="task-manager-shell">
    <header class="task-manager-header" data-tauri-drag-region>
      <div class="view-switch" data-tauri-drag-region="false">
        <button
          @click="switchView('todo')"
          :class="['widget-filter-pill', { active: activeView === 'todo' }]"
        >
          Tasks
        </button>
        <button
          @click="switchView('braindump')"
          :class="[
            'widget-filter-pill',
            { active: activeView === 'braindump' },
          ]"
        >
          Brain Dump
        </button>
      </div>

      <div class="shared-filters" data-tauri-drag-region="false">
        <input
          v-model="sharedSearchQuery"
          type="text"
          :placeholder="
            activeView === 'todo' ? 'Search tasks...' : 'Search entries...'
          "
          class="widget-input-base widget-search-control"
        />
        <select
          v-model="activeSortValue"
          class="widget-input-base widget-sort-control"
        >
          <option
            v-for="opt in sortOptions"
            :key="opt.value"
            :value="opt.value"
          >
            {{ opt.label }}
          </option>
        </select>
      </div>
    </header>

    <section class="task-manager-content">
      <Todo
        v-if="activeView === 'todo'"
        :external-search-query="sharedSearchQuery"
        :external-sort-by="todoSortBy"
        :use-shared-controls="true"
      />
      <Braindump
        v-else
        :external-search-query="sharedSearchQuery"
        :external-sort-by="braindumpSortBy"
        :use-shared-controls="true"
      />
    </section>
  </div>
</template>

<style scoped>
.task-manager-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px;
  background: var(--widget-gradient-main);
  color: var(--widget-text);
  font-family: var(--widget-font-ui);
  box-sizing: border-box;
}

.task-manager-header {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  border: 1px solid var(--widget-border-1);
  border-radius: 12px;
  background: var(--widget-surface-1);
}

.view-switch {
  display: flex;
  gap: 8px;
}

.view-switch :deep(button) {
  border-radius: 999px;
}

.shared-filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.shared-filters input {
  min-width: 220px;
}

.task-manager-content {
  flex: 1;
  min-height: 0;
  border: 1px solid var(--widget-border-1);
  border-radius: 12px;
  background: var(--widget-surface-1);
  overflow: hidden;
}

@media (max-width: 640px) {
  .task-manager-shell {
    padding: 12px;
  }

  .task-manager-header {
    flex-direction: column;
    align-items: stretch;
  }

  .shared-filters {
    width: 100%;
  }

  .shared-filters input,
  .shared-filters select {
    width: 100%;
  }
}
</style>
