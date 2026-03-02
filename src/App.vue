<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";

const router = useRouter();
const isMainWindow = ref(true);
const isTauri = ref(false);
const windowTitle = ref("");

const windowConfigs = {
  dashboard: {
    label: "dashboard",
    title: "Dashboard",
    url: "/dashboard",
    width: 900,
    height: 600,
    route: "/dashboard",
  },
  braindump: {
    label: "braindump",
    title: "Brain Dump",
    url: "/braindump",
    width: 900,
    height: 650,
    route: "/braindump",
  },
  timer: {
    label: "timer",
    title: "Timer",
    url: "/timer",
    width: 720,
    height: 620,
    route: "/timer",
  },
  todo: {
    label: "todo",
    title: "To-Do List",
    url: "/todo",
    width: 900,
    height: 700,
    route: "/todo",
  },
};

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
      <div class="topbar-container">
        <ul class="topbar-menu">
          <li>
            <button
              type="button"
              class="menu-link"
              data-tauri-drag-region="false"
              @click="openWindow('dashboard')"
            >
              Dashboard
            </button>
          </li>
          <li>
            <button
              type="button"
              class="menu-link"
              data-tauri-drag-region="false"
              @click="openWindow('braindump')"
            >
              Brain Dump
            </button>
          </li>
          <li>
            <button
              type="button"
              class="menu-link"
              data-tauri-drag-region="false"
              @click="openWindow('timer')"
            >
              Timer
            </button>
          </li>
          <li>
            <button
              type="button"
              class="menu-link"
              data-tauri-drag-region="false"
              @click="openWindow('todo')"
            >
              To-Do List
            </button>
          </li>
        </ul>
      </div>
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
.child-window-header {
  position: sticky;
  top: 0;
  z-index: 999;
  background: var(--card-bg);
  border-bottom: 1px solid var(--card-border);
  backdrop-filter: blur(10px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  user-select: none;
  -webkit-app-region: drag;
  cursor: move;
  padding: 12px 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.child-window-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--ink);
  font-family: "Fraunces", serif;
  letter-spacing: 0.02em;
}
</style>
