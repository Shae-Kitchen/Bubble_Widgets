<template>
  <div class="dashboard-wrap" data-tauri-drag-region>
    <div class="dashboard-card">
      <h1>Dashboard</h1>
      <p>Your widget hub is ready.</p>
      <ul>
        <li>Brain Dump</li>
        <li>Timer</li>
        <li>To-Do List</li>
        <li>List Maker</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.dashboard-wrap {
  min-height: 100%;
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--widget-gradient-main);
}

.dashboard-card {
  width: min(520px, 100%);
  border-radius: 16px;
  padding: 24px;
  background: rgba(255, 255, 255, 0.14);
  color: var(--widget-text);
  border: 1px solid rgba(255, 255, 255, 0.25);
}

h1 {
  margin: 0 0 8px;
}

p {
  margin: 0 0 12px;
  opacity: 0.95;
}

ul {
  margin: 0;
  padding-left: 20px;
}
</style>
