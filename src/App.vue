<script setup lang="ts">
import { computed, ref } from 'vue'
import TasksTab from './components/TasksTab.vue'
import ShopTab from './components/ShopTab.vue'
import HistoryTab from './components/HistoryTab.vue'
import { balance, store, undoBlockedMessage, undoEntry, type HistoryEntry } from './store'

type TabName = 'tasks' | 'shop' | 'history'

const activeTab = ref<TabName>('tasks')

const toastEntry = ref<HistoryEntry | null>(null)
let toastTimer = 0

function showToast(entry: HistoryEntry) {
  toastEntry.value = entry
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastEntry.value = null
  }, 5000)
}

function undoFromToast() {
  const entry = toastEntry.value
  if (entry === null) {
    return
  }
  const blocked = undoBlockedMessage(entry)
  if (blocked) {
    window.alert(blocked)
  } else {
    undoEntry(entry.id)
  }
  toastEntry.value = null
}

// Hide the toast early if its entry was undone another way, e.g. by unticking the task.
const toastVisible = computed(() => {
  const entry = toastEntry.value
  if (entry === null) {
    return false
  }
  return store.history.some((existing) => existing.id === entry.id)
})
</script>

<template>
  <div class="app">
    <header class="app-header">
      <h1 class="app-title">Reward Economy</h1>
      <p class="balance">
        <svg class="balance-star" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 16.9 6.3 20l1.4-6.3-4.8-4.3 6.4-.7z" />
        </svg>
        <span class="balance-number">{{ balance.toLocaleString() }}</span>
        <span class="balance-unit">pts</span>
      </p>
    </header>

    <main class="app-main">
      <TasksTab v-if="activeTab === 'tasks'" @completed="showToast" />
      <ShopTab v-else-if="activeTab === 'shop'" @redeemed="showToast" />
      <HistoryTab v-else />
    </main>

    <div class="toast-area" aria-live="polite">
      <Transition name="toast">
        <div v-if="toastVisible && toastEntry" class="toast">
          <p class="toast-text">
            <strong v-if="toastEntry.points === 0">Done!</strong>
            <strong v-else>{{ toastEntry.points > 0 ? '+' : '−' }}{{ Math.abs(toastEntry.points).toLocaleString() }} pts</strong>
            {{ toastEntry.title }}
          </p>
          <button class="toast-undo" @click="undoFromToast">Undo</button>
        </div>
      </Transition>
    </div>

    <nav class="tab-bar">
      <button
        class="tab-button"
        :class="{ active: activeTab === 'tasks' }"
        :aria-current="activeTab === 'tasks' ? 'page' : undefined"
        @click="activeTab = 'tasks'"
      >
        <span class="tab-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6.2 4.6c3.9-.5 8-.4 11.8.1.4 5.2.3 10.4-.1 15.6-3.9.4-7.9.4-11.8 0-.4-5.2-.3-10.5.1-15.7z" />
            <path d="M8.6 12.6l2.5 2.6 4.8-5.6" />
          </svg>
        </span>
        <span>Tasks</span>
      </button>

      <button
        class="tab-button"
        :class="{ active: activeTab === 'shop' }"
        :aria-current="activeTab === 'shop' ? 'page' : undefined"
        @click="activeTab = 'shop'"
      >
        <span class="tab-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4.4 10.2c5-.3 10.1-.3 15.2 0-.2 3.4-.2 6.8 0 10.1-5.1.3-10.1.3-15.2 0 .2-3.3.2-6.7 0-10.1z" />
            <path d="M3.4 7c5.7-.3 11.4-.3 17.2 0v3.2c-5.8.2-11.5.2-17.2 0z" />
            <path d="M12 7v13.3" />
            <path d="M12 7c-1.6-3.4-5.4-3.6-5-1.2.3 1.4 2.6 1.3 5 1.2zM12 7c1.6-3.4 5.4-3.6 5-1.2-.3 1.4-2.6 1.3-5 1.2z" />
          </svg>
        </span>
        <span>Shop</span>
      </button>

      <button
        class="tab-button"
        :class="{ active: activeTab === 'history' }"
        :aria-current="activeTab === 'history' ? 'page' : undefined"
        @click="activeTab = 'history'"
      >
        <span class="tab-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3.7c4.8-.1 8.4 3.6 8.3 8.4-.1 4.7-3.7 8.2-8.4 8.1-4.6-.1-8.1-3.7-8-8.3.1-4.6 3.5-8.1 8.1-8.2z" />
            <path d="M12 7.6V12l3.1 2.1" />
          </svg>
        </span>
        <span>History</span>
      </button>
    </nav>
  </div>
</template>

<style scoped>
.app {
  min-height: 100dvh;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(env(safe-area-inset-top) + 12px) 16px 12px;
  background: var(--paper-shade);
  border-bottom: 3px solid var(--ink);
}

.app-title {
  font-size: 1.3rem;
}

.balance {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 14px 4px 10px;
  font-family: var(--heading-font);
  background: var(--crayon-yellow);
  border: 3px solid var(--ink);
  border-radius: var(--sketchy-radius);
  box-shadow: 3px 3px 0 var(--ink);
  transform: rotate(-2deg);
}

.balance-star {
  width: 24px;
  height: 24px;
  fill: var(--crayon-orange);
  stroke: var(--ink);
  stroke-width: 1.6;
  stroke-linejoin: round;
}

.balance-number {
  font-size: 1.6rem;
  font-weight: 800;
  line-height: 1;
}

.balance-unit {
  font-size: 0.95rem;
}

/* Left padding keeps text to the right of the red margin line drawn in style.css. */
.app-main {
  padding: 20px 16px calc(var(--tab-bar-height) + env(safe-area-inset-bottom) + 24px) 48px;
}

/* Right edge stops short of the floating + button (64px wide, 20px from the edge). */
.toast-area {
  position: fixed;
  left: 16px;
  right: 100px;
  bottom: calc(var(--tab-bar-height) + env(safe-area-inset-bottom) + 24px);
  z-index: 30;
  max-width: 440px;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 14px;
  color: var(--paper);
  background: var(--ink);
  border-radius: var(--sketchy-radius);
  box-shadow: 3px 3px 0 var(--crayon-yellow);
  pointer-events: auto;
}

.toast-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 1.15rem;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.toast-text strong {
  font-family: var(--heading-font);
  font-weight: 800;
  color: var(--crayon-yellow);
}

.toast-undo {
  flex-shrink: 0;
  padding: 0 12px;
  font-size: 1rem;
  color: var(--crayon-yellow);
  background: none;
  border: none;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.2s, transform 0.2s;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(16px);
}

.tab-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  display: flex;
  height: calc(var(--tab-bar-height) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--paper-shade);
  border-top: 3px solid var(--ink);
}

.tab-button {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: none;
  background: none;
  color: var(--ink-soft);
  font-size: 0.95rem;
}

.tab-button.active {
  color: var(--ink);
}

.tab-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 32px;
  border-radius: var(--sketchy-radius);
  transition: background-color 0.15s, transform 0.15s;
}

.tab-button.active .tab-icon {
  background: var(--crayon-yellow);
  transform: rotate(-3deg);
}

.tab-icon svg {
  width: 26px;
  height: 26px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
