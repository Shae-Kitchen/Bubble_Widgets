<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useWindowResize } from "../composables/useWindowResize";
import {
  Check,
  Circle,
  Download,
  GripVertical,
  ListTodo,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-vue-next";

const STORAGE_KEY = "listmaker_items";

const items = ref([]);
const newItemText = ref("");
const editingItemId = ref(null);
const editingText = ref("");
const draggedItemId = ref(null);
const statusMessage = ref("");

function handleStorageSync(event) {
  if (event.key !== STORAGE_KEY) return;
  console.log("[ListMaker][Connectivity] Storage event received", {
    key: event.key,
    oldValueLength: event.oldValue ? event.oldValue.length : 0,
    newValueLength: event.newValue ? event.newValue.length : 0,
  });
  loadFromStorage();
  console.log("[ListMaker][Connectivity] Local items refreshed", {
    itemCount: items.value.length,
  });
  statusMessage.value = "List updated from global hotkey.";
}

useWindowResize({
  minWidth: 460,
  minHeight: 380,
  maxWidth: 860,
  maxHeight: 760,
  padding: 20,
  observeChanges: true,
});

const completedCount = computed(
  () => items.value.filter((item) => item.completed).length,
);
const pendingCount = computed(() => items.value.length - completedCount.value);

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;

    items.value = parsed
      .map((item) => ({
        id: Number(item?.id) || Date.now() + Math.floor(Math.random() * 1000),
        text: String(item?.text || "").trim(),
        completed: Boolean(item?.completed),
        createdAt: Number(item?.createdAt) || Date.now(),
      }))
      .filter((item) => item.text.length > 0);
  } catch (error) {
    console.error("[ListMaker] Failed to load from localStorage", error);
  }
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.value));
}

function addItem() {
  const text = newItemText.value.trim();
  if (!text) return;

  items.value.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    text,
    completed: false,
    createdAt: Date.now(),
  });

  newItemText.value = "";
  statusMessage.value = "Item added.";
  saveToStorage();
}

function toggleItem(itemId) {
  const item = items.value.find((entry) => entry.id === itemId);
  if (!item) return;

  item.completed = !item.completed;
  statusMessage.value = item.completed
    ? "Item marked complete."
    : "Item reopened.";
  saveToStorage();
}

function startEditing(item) {
  editingItemId.value = item.id;
  editingText.value = item.text;
}

function cancelEditing() {
  editingItemId.value = null;
  editingText.value = "";
}

function saveEdit(itemId) {
  const text = editingText.value.trim();
  if (!text) return;

  const item = items.value.find((entry) => entry.id === itemId);
  if (!item) return;

  item.text = text;
  editingItemId.value = null;
  editingText.value = "";
  statusMessage.value = "Item updated.";
  saveToStorage();
}

function deleteItem(itemId) {
  items.value = items.value.filter((item) => item.id !== itemId);
  if (editingItemId.value === itemId) {
    cancelEditing();
  }

  statusMessage.value = "Item deleted.";
  saveToStorage();
}

function clearCompleted() {
  if (completedCount.value === 0) return;

  items.value = items.value.filter((item) => !item.completed);
  statusMessage.value = "Completed items cleared.";
  saveToStorage();
}

function onDragStart(itemId, event) {
  draggedItemId.value = itemId;

  if (!event.dataTransfer) return;

  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", String(itemId));
}

function onDragOver(event) {
  event.preventDefault();

  if (!event.dataTransfer) return;
  event.dataTransfer.dropEffect = "move";
}

function onDrop(targetItemId) {
  const sourceItemId = draggedItemId.value;
  draggedItemId.value = null;

  if (!sourceItemId || sourceItemId === targetItemId) return;

  const sourceIndex = items.value.findIndex((item) => item.id === sourceItemId);
  const targetIndex = items.value.findIndex((item) => item.id === targetItemId);

  if (sourceIndex === -1 || targetIndex === -1) return;

  const [movedItem] = items.value.splice(sourceIndex, 1);
  items.value.splice(targetIndex, 0, movedItem);

  statusMessage.value = "Items reordered.";
  saveToStorage();
}

function onDragEnd() {
  draggedItemId.value = null;
}

function exportAsTxt() {
  const payload = {
    exportedAt: new Date().toISOString(),
    itemCount: items.value.length,
    items: items.value,
  };

  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const date = new Date().toISOString().slice(0, 10);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = `listmaker-export-${date}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  statusMessage.value = "Exported as TXT file.";
}

onMounted(() => {
  loadFromStorage();
  window.addEventListener("storage", handleStorageSync);
  console.log("[ListMaker][Connectivity] Storage listener attached");
});

onUnmounted(() => {
  window.removeEventListener("storage", handleStorageSync);
  console.log("[ListMaker][Connectivity] Storage listener removed");
});
</script>

<template>
  <section class="listmaker-root" data-tauri-drag-region>
    <header class="listmaker-header" data-tauri-drag-region>
        <h1>TBG</h1>
      <div class="stats" data-tauri-drag-region="false">
              <button
        class="widget-btn-base widget-btn-primary"
        type="button"
        @click="addItem"
      >
        <Plus :size="16" />
      </button>
      <button
        class="widget-btn-base widget-btn-secondary"
        type="button"
        :disabled="items.length === 0"
        @click="exportAsTxt"
      >
        <Download :size="16" />
      </button>
      <button
        class="widget-btn-base widget-btn-secondary"
        type="button"
        :disabled="completedCount === 0"
        @click="clearCompleted"
      >
        <Trash2 :size="16" />
      </button>
       <!-- <span>{{ pendingCount }} pending</span> -->
       <!-- <span>{{ completedCount }} complete</span> -->
      </div>
    </header>

    <div class="composer" data-tauri-drag-region="false">
      <input
        v-model="newItemText"
        class="widget-input-base composer-input"
        type="text"
        placeholder="Add a new list item"
        @keydown.enter.prevent="addItem"
      />
    </div>

    <p v-if="statusMessage" class="status">{{ statusMessage }}</p>

    <ul v-if="items.length" class="list" data-tauri-drag-region="false">
      <li
        v-for="item in items"
        :key="item.id"
        class="list-item"
        draggable="true"
        @dragstart="onDragStart(item.id, $event)"
        @dragover="onDragOver"
        @drop="onDrop(item.id)"
        @dragend="onDragEnd"
      >
        <button
          class="icon-btn"
          type="button"
          :aria-label="item.completed ? 'Mark incomplete' : 'Mark complete'"
          @click="toggleItem(item.id)"
        >
          <Check v-if="item.completed" :size="18" />
          <Circle v-else :size="18" />
        </button>

        <div class="item-body">
          <template v-if="editingItemId === item.id">
            <input
              v-model="editingText"
              class="widget-input-base edit-input"
              type="text"
              @keydown.enter.prevent="saveEdit(item.id)"
              @keydown.esc.prevent="cancelEditing"
            />
          </template>
          <template v-else>
            <p :class="['item-text', { done: item.completed }]">
              {{ item.text }}
            </p>
          </template>
        </div>

        <div class="item-actions">
          <template v-if="editingItemId === item.id">
            <button
              class="icon-btn"
              type="button"
              :disabled="!editingText.trim()"
              aria-label="Save item"
              @click="saveEdit(item.id)"
            >
              <Save :size="16" />
            </button>
            <button
              class="icon-btn"
              type="button"
              aria-label="Cancel edit"
              @click="cancelEditing"
            >
              <X :size="16" />
            </button>
          </template>

          <template v-else>
            <button
              class="icon-btn"
              type="button"
              aria-label="Edit item"
              @click="startEditing(item)"
            >
              <Pencil :size="16" />
            </button>
            <button
              class="icon-btn"
              type="button"
              aria-label="Delete item"
              @click="deleteItem(item.id)"
            >
              <Trash2 :size="16" />
            </button>
          </template>

          <span class="drag-handle" aria-label="Drag to reorder">
            <GripVertical :size="16" />
          </span>
        </div>
      </li>
    </ul>

    <div v-else class="empty-state" data-tauri-drag-region="false">
      <p>No items yet. Start by adding your first checklist item.</p>
    </div>
  </section>
</template>

<style scoped>
.listmaker-root {
  min-height: 100vh;
  padding: 18px;
  background: var(--widget-gradient-main);
  color: var(--widget-text);
  font-family: var(--widget-font-ui);
}

.listmaker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.title-wrap h1 {
  margin: 0;
  font-size: 1.2rem;
  font-family: var(--widget-font-display);
  text-align: left;
}

.stats {
  display: flex;
  gap: 8px;
}

.stats span {
  border: 1px solid var(--widget-border-2);
  background: var(--widget-surface-2);
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.8rem;
}

.composer {
  display: grid;
  grid-template-columns: 1fr auto auto auto;
  gap: 8px;
  margin-bottom: 10px;
}

.composer-input {
  border-radius: 10px;
  padding: 10px 12px;
}

.status {
  margin: 0 0 10px;
  font-size: 0.85rem;
  color: var(--widget-text-muted);
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}

.list-item {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--widget-border-1);
  background: var(--widget-surface-2);
  border-radius: 12px;
  padding: 10px;
}

.item-body {
  min-width: 0;
}

.item-text {
  margin: 0;
  color: var(--widget-text);
  overflow-wrap: anywhere;
}

.item-text.done {
  text-decoration: line-through;
  opacity: 0.7;
}

.edit-input {
  width: 100%;
  border-radius: 8px;
  padding: 8px;
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--widget-border-2);
  background: var(--widget-surface-1);
  color: var(--widget-text);
  border-radius: 8px;
  width: 30px;
  height: 30px;
  cursor: pointer;
}

.icon-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.drag-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0.8;
}

.empty-state {
  border: 1px dashed var(--widget-border-3);
  border-radius: 12px;
  padding: 20px;
  text-align: center;
  background: var(--widget-surface-1);
}

.empty-state p {
  margin: 0;
  color: var(--widget-text-muted);
}

@media (max-width: 800px) {
  .composer {
    grid-template-columns: 1fr 1fr;
  }

  .composer-input {
    grid-column: 1 / -1;
  }
}

@media (max-width: 500px) {
  .listmaker-root {
    padding: 12px;
  }

  .listmaker-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .stats {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .composer {
    grid-template-columns: 1fr;
  }

  .item-actions {
    gap: 2px;
  }
}
</style>


<!-- I was thinking of adding in buttons that imput the text into an external API call to either a research focused AI or a dictionary of some sort. Need to research potentialsl APIs and how to integrate them. -->