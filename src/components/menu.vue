<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  isRegistered as isHotkeyRegistered,
  register as registerHotkey,
  unregister as unregisterHotkey,
} from "@tauri-apps/plugin-global-shortcut";
import { readText as readClipboardText } from "@tauri-apps/plugin-clipboard-manager";
import { useWindowResize } from "../composables/useWindowResize";
import {
  Brain,
  CircleCheck,
  TimerReset,
  SmilePlus,
  LayoutDashboard,
  ClipboardCheck,
  ListTodo,
} from "lucide-vue-next";
import Dashboard from "./dashboard.vue";

const router = useRouter();
const isMainWindow = ref(true);
const isTauri = ref(false);
const windowTitle = ref("");
const HOTKEY_COMBO = "Ctrl+Shift+V";
const HOTKEY_CANDIDATES = [
  HOTKEY_COMBO,
  "Control+Shift+V",
  "CommandOrControl+Shift+V",
];
const LISTMAKER_STORAGE_KEY = "listmaker_items";
const registeredHotkeyCombo = ref("");

// Auto-resize main menu window to fit buttons
useWindowResize({
  minWidth: 100,
  minHeight: 100,
  maxWidth: 500,
  maxHeight: 600,
  padding: 0,
  observeChanges: true,
});

const windowConfigs = {
  braindump: {
    label: "braindump",
    title: "Brain Dump",
    url: "/braindump",
    width: 950,
    height: 750,
    route: "/braindump",
  },
  timer: {
    label: "timer",
    title: "Timer",
    url: "/timer",
    width: 400,
    height: 400,
    route: "/timer",
  },
  todo: {
    label: "todo",
    title: "To-Do List",
    url: "/todo",
    width: 700,
    height: 600,
    route: "/todo",
  },
  widgetHeader: {
    label: "widgetHeader",
    title: "Widget Header",
    url: "/widgetheader",
    width: 500,
    height: 300,
    route: "/widgetheader",
  },
  dashboard: {
    label: "dashboard",
    title: "Dashboard",
    url: "/dashboard",
    width: 500,
    height: 300,
    route: "/dashboard",
  },
  taskmanager: {
    label: "taskmanager",
    title: "Task Manager",
    url: "/taskmanager",
    width: 980,
    height: 760,
    route: "/taskmanager",
  },
  listmaker: {
    label: "listmaker",
    title: "List Maker",
    url: "/listmaker",
    width: 760,
    height: 620,
    route: "/listmaker",
  },
};

function parseListmakerItems(raw) {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendClipboardTextToListmaker(clipboardText) {
  const text = String(clipboardText || "").trim();
  if (!text) return false;

  const items = parseListmakerItems(localStorage.getItem(LISTMAKER_STORAGE_KEY));
  console.log("[Hotkey][Connectivity] Preparing append", {
    textLength: text.length,
    previousCount: items.length,
  });

  items.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    text,
    completed: false,
    createdAt: Date.now(),
  });

  localStorage.setItem(LISTMAKER_STORAGE_KEY, JSON.stringify(items));
  console.log("[Hotkey][Connectivity] Storage write complete", {
    newCount: items.length,
    storageKey: LISTMAKER_STORAGE_KEY,
  });
  return true;
}

async function registerClipboardHotkey() {
  if (!isTauri.value || !isMainWindow.value) return;

  try {
    for (const combo of HOTKEY_CANDIDATES) {
      console.log("[Hotkey][Connectivity] Trying registration", { combo });
      try {
        const alreadyRegistered = await isHotkeyRegistered(combo);
        if (alreadyRegistered) {
          registeredHotkeyCombo.value = combo;
          console.log("[Hotkey][Connectivity] Combo already registered", {
            combo,
          });
          return;
        }

        await registerHotkey(combo, async () => {
          console.log("[Hotkey][Connectivity] Shortcut callback fired", {
            combo,
          });
          try {
            const clipboardText = await readClipboardText();
            console.log("[Hotkey][Connectivity] Clipboard read success", {
              hasText: Boolean(String(clipboardText || "").trim()),
            });
            const added = appendClipboardTextToListmaker(clipboardText);
            if (added) {
              console.log("[Hotkey] Added clipboard text to Listmaker");
            } else {
              console.log(
                "[Hotkey][Connectivity] Clipboard was empty; skipped add",
              );
            }
          } catch (error) {
            console.warn("[Hotkey] Failed to read clipboard text", error);
          }
        });

        registeredHotkeyCombo.value = combo;
        console.log("[Hotkey][Connectivity] Registration success", { combo });
        return;
      } catch (comboError) {
        console.warn("[Hotkey][Connectivity] Registration attempt failed", {
          combo,
          comboError,
        });
      }
    }

    console.warn("[Hotkey] Failed to register any combo variant", {
      candidates: HOTKEY_CANDIDATES,
    });
  } catch (error) {
    console.warn("[Hotkey] Registration failed", error);
  }
}

onMounted(async () => {
  console.log("App.vue mounted");

  // Detect if we're running in Tauri by trying to use the API
  try {
    const current = getCurrentWebviewWindow();
    console.log("Successfully got current webview window");
    console.log("Current window label:", current.label);

    isTauri.value = true;
    isMainWindow.value = current.label === "main";
    console.log("isTauri: true");
    console.log("isMainWindow set to:", isMainWindow.value);

    // If this is a non-main window, navigate to the correct route based on label
    if (!isMainWindow.value) {
      // Set window title from config
      const config = Object.values(windowConfigs).find(
        (cfg) => cfg.label === current.label,
      );
      if (config) {
        windowTitle.value = config.title;
      }
      console.log(
        "Non-main window detected, navigating to route for label:",
        current.label,
      );

      if (config && config.route) {
        console.log("Found config for", current.label, ":", config);
        console.log(
          "Available routes:",
          router.getRoutes().map((r) => r.path),
        );
        console.log("Attempting to navigate to route:", config.route);

        try {
          await router.push({ path: config.route });
          console.log("Successfully navigated to:", config.route);
          console.log(
            "Current route after navigation:",
            router.currentRoute.value.path,
          );
        } catch (navError) {
          console.error("Navigation error:", navError);
        }
      } else {
        console.warn("No config found for window label:", current.label);
      }
    }
  } catch (error) {
    console.log("Not in Tauri environment:", error);
    isTauri.value = false;
    isMainWindow.value = true;
  }

  await registerClipboardHotkey();
});

onUnmounted(async () => {
  if (!isTauri.value || !isMainWindow.value) return;

  try {
    const comboToUnregister = registeredHotkeyCombo.value || HOTKEY_COMBO;
    const alreadyRegistered = await isHotkeyRegistered(comboToUnregister);
    if (alreadyRegistered) {
      await unregisterHotkey(comboToUnregister);
      console.log("[Hotkey][Connectivity] Unregistered combo", {
        combo: comboToUnregister,
      });
    }
  } catch (error) {
    console.warn("[Hotkey] Failed to unregister", error);
  }
});

async function openWindow(key) {
  console.log("openWindow called with key:", key);

  if (!isTauri.value) {
    console.log("Not in Tauri environment, aborting");
    return;
  }

  const config = windowConfigs[key];
  if (!config) {
    console.warn(`Window config not found for key: ${key}`);
    return;
  }

  try {
    console.log(
      `[openWindow] Attempting to create window: ${config.label} with URL: ${config.url}`,
    );
    console.log("[openWindow] Invoke parameters:", {
      label: config.label,
      title: config.title,
      url: config.url,
      width: config.width,
      height: config.height,
    });

    console.log("[openWindow] Calling invoke now...");
    const result = await invoke("create_window", {
      label: config.label,
      title: config.title,
      url: config.url,
      width: config.width,
      height: config.height,
    });
    console.log("[openWindow] Invoke completed! Result:", result);
    console.log(`[openWindow] Window created successfully: ${config.label}`);
  } catch (error) {
    console.error(
      `[openWindow] ERROR Failed to create window '${config.label}':`,
      error,
    );
    console.error("[openWindow] Error details:", JSON.stringify(error));
  }
}
</script>

<template>
  <div v-if="isMainWindow" class="launcher">
    <!-- Main window launcher -->
    <nav class="topbar" data-tauri-drag-region>
      <ul class="topbar-menu">
        <li>
          <button
            type="button"
            class="menu-link"
            data-tauri-drag-region="false"
            @click="openWindow('timer')"
          >
            <TimerReset :size="20" />
          </button>
        </li>
        <li>
          <button
            type="button"
            class="menu-link"
            data-tauri-drag-region="false"
            @click="openWindow('widgetHeader')"
          >
            <SmilePlus :size="20" />
          </button>
        </li>
        <li>
          <button
            type="button"
            class="menu-link"
            data-tauri-drag-region="false"
            @click="openWindow('taskmanager')"
          >
            <ClipboardCheck :size="20" />
          </button>
        </li>
        <li>
          <button
            type="button"
            class="menu-link"
            data-tauri-drag-region="false"
            @click="openWindow('dashboard')"
          >
            <LayoutDashboard :size="20" />
          </button>
        </li>
        <li>
          <button
            type="button"
            class="menu-link"
            data-tauri-drag-region="false"
            @click="openWindow('listmaker')"
          >
            <ListTodo :size="20" />
          </button>
        </li>
      </ul>
    </nav>
  </div>
  <main v-else class="window-content">
    <!-- Child window draggable header -->
    <div class="child-window-header" data-tauri-drag-region>
      <h2 class="child-window-title">{{ windowTitle }}</h2>
    </div>

    <!-- Child window content -->
    <router-view v-slot="{ Component }">
      <component :is="Component" v-if="Component" />
      <div v-else style="padding: 20px; color: red">
        <p>
          No component loaded. Current route:
          {{ router.currentRoute.value.path }}
        </p>
      </div>
    </router-view>
  </main>
</template>

<style scoped>
:global(html),
:global(body),
:global(#app) {
  margin: 0;
  padding: 0;
}

/* Main Launcher Window */
.launcher {
  -webkit-app-region: drag;
  width: fit-content;
  height: fit-content;
  display: flex;
  flex-direction: column;
  background: var(--widget-gradient-main);
  overflow: hidden;
  padding: 20px;
}

.topbar {
  width: fit-content;
  height: fit-content;
  display: flex;
  align-items: center;
  justify-content: center;
}

.topbar-menu {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: fit-content;
}

.menu-link {
  -webkit-app-region: no-drag;
  width: fit-content;
  padding: 16px 24px;
  background: rgba(255, 255, 255, 0.95);
  border: none;
  border-radius: 12px;
  font-size: 1.1rem;
  font-weight: 600;
  color: #333;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  font-family: inherit;
  display: flex;
  justify-content: center;
  align-items: center;
}

.menu-link:hover {
  background: white;
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
}

.menu-link:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

/* Child Window Styles */
.window-content {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.window-content > * {
  flex-shrink: 0;
}

.child-window-header {
  -webkit-app-region: drag;
  background: var(--widget-gradient-main);
  padding: 12px 20px;
  color: var(--widget-text);
  text-align: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.child-window-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 600;
}

/* Responsive */
@media (max-width: 640px) {
  .launcher {
    padding: 16px;
  }

  .menu-link {
    padding: 14px 20px;
    font-size: 1rem;
  }
}
</style>
