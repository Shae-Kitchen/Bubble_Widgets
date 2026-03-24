<template>
  <div class="content">
    <div class="timer-container">
      <h1>Welcome to Bubble Widgets!</h1>
      <p>This is the Dashboard of our amazing application.</p>
    </div>
  </div>
</template>
<style scoped>
.content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(24px, 4vw, 56px);
}

.timer-container {
  width: min(500px, 100%);
  text-align: center;
  padding: clamp(32px, 6vw, 48px);
  border-radius: 28px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow: var(--shadow);
  backdrop-filter: blur(10px);
}

h1 {
  font-family: "Fraunces", serif;
  font-size: clamp(2rem, 4vw, 2.5rem);
  margin: 0 0 32px 0;
  color: var(--ink);
}

p {
  margin: 0;
  color: var(--muted);
}
</style>
