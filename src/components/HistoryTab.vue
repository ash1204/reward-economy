<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  exportBackup,
  localDateString,
  readBackup,
  restoreBackup,
  store,
  undoBlockedMessage,
  undoEntry,
  type HistoryEntry,
} from '../store'

interface Day {
  date: string
  label: string
  entries: HistoryEntry[]
}

const totals = computed(() => {
  let earned = 0
  let spent = 0
  for (const entry of store.history) {
    if (entry.points >= 0) {
      earned += entry.points
    } else {
      spent -= entry.points
    }
  }
  return { earned, spent }
})

// Newest first, grouped under the local day each entry happened on.
const days = computed(() => {
  const now = new Date()
  const today = localDateString(now)
  const yesterdayDate = new Date(now)
  yesterdayDate.setDate(now.getDate() - 1)
  const yesterday = localDateString(yesterdayDate)

  const newestFirst = [...store.history].sort((a, b) => b.at.localeCompare(a.at))
  const result: Day[] = []
  for (const entry of newestFirst) {
    const happenedAt = new Date(entry.at)
    const date = localDateString(happenedAt)
    let day = result[result.length - 1]
    if (!day || day.date !== date) {
      let label = happenedAt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
      if (date === today) {
        label = 'Today'
      } else if (date === yesterday) {
        label = 'Yesterday'
      }
      day = { date, label, entries: [] }
      result.push(day)
    }
    day.entries.push(entry)
  }
  return result
})

function timeOf(entry: HistoryEntry): string {
  return new Date(entry.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

function pointsText(entry: HistoryEntry): string {
  if (entry.points === 0) {
    return '✓' // a reminder task, worth no points
  }
  const sign = entry.points > 0 ? '+' : '−'
  return sign + Math.abs(entry.points).toLocaleString()
}

function confirmUndo(entry: HistoryEntry) {
  const blocked = undoBlockedMessage(entry)
  if (blocked) {
    window.alert(blocked)
    return
  }
  const amount = Math.abs(entry.points).toLocaleString()
  let question = 'Undo redeeming "' + entry.title + '"?\nThe ' + amount + ' pts go back to your balance.'
  if (entry.kind === 'earn' && entry.points === 0) {
    question = 'Undo "' + entry.title + '"?'
  } else if (entry.kind === 'earn') {
    question = 'Undo "' + entry.title + '"?\nThe ' + amount + ' pts come off your balance.'
  }
  if (window.confirm(question)) {
    undoEntry(entry.id)
  }
}

const fileInput = ref<HTMLInputElement | null>(null)

function downloadBackup() {
  const file = new Blob([exportBackup()], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'reward-economy-backup-' + localDateString(new Date()) + '.json'
  link.click()
  // Free the file's memory once the browser has had time to start the download.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

function countOf(count: number, singular: string, plural: string): string {
  return count + ' ' + (count === 1 ? singular : plural)
}

async function onFileChosen() {
  const input = fileInput.value
  const file = input?.files?.[0]
  if (!input || !file) {
    return
  }
  input.value = '' // so choosing the same file again still fires "change"
  const result = readBackup(await file.text())
  if (typeof result === 'string') {
    window.alert("This file can't be imported. " + result)
    return
  }
  const question =
    'Replace everything in the app with this backup?\n' +
    'It has ' + countOf(result.tasks.length, 'task', 'tasks') + ', ' +
    countOf(result.rewards.length, 'reward', 'rewards') + ' and ' +
    countOf(result.history.length, 'history entry', 'history entries') + '.\n' +
    'What is in the app now will be lost, so export it first if you want to keep it.'
  if (window.confirm(question)) {
    restoreBackup(result)
  }
}
</script>

<template>
  <section class="history">
    <h2>History</h2>

    <p v-if="store.history.length === 0" class="empty-note">Nothing earned or spent yet.</p>

    <template v-else>
      <div class="totals">
        <p class="total earned">
          <span class="total-label">Earned</span>
          <span class="total-value">{{ totals.earned > 0 ? '+' : '' }}{{ totals.earned.toLocaleString() }}</span>
        </p>
        <p class="total spent">
          <span class="total-label">Spent</span>
          <span class="total-value">{{ totals.spent > 0 ? '−' : '' }}{{ totals.spent.toLocaleString() }}</span>
        </p>
      </div>

      <template v-for="day in days" :key="day.date">
        <h3 class="day-heading">{{ day.label }}</h3>
        <ul class="entry-list">
          <li v-for="entry in day.entries" :key="entry.id" class="entry" :class="entry.kind">
            <span class="entry-points">{{ pointsText(entry) }}</span>
            <div class="entry-text">
              <p class="entry-title">{{ entry.title }}</p>
              <p class="entry-meta">{{ entry.kind === 'earn' ? 'Task done' : 'Reward redeemed' }} · {{ timeOf(entry) }}</p>
            </div>
            <button class="undo-button" :aria-label="'Undo ' + entry.title" @click="confirmUndo(entry)">Undo</button>
          </li>
        </ul>
      </template>
    </template>

    <div class="backup">
      <h3 class="backup-heading">Backup</h3>
      <p class="backup-note">
        Everything is saved only on this phone. Export a backup now and then and keep the file somewhere safe,
        like Google Drive. Import puts a backup back, for example on a new phone.
      </p>
      <div class="backup-buttons">
        <button class="backup-button" @click="downloadBackup">Export backup</button>
        <button class="backup-button" @click="fileInput?.click()">Import backup</button>
        <input ref="fileInput" class="file-input" type="file" accept=".json,application/json" hidden @change="onFileChosen" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.history {
  padding-bottom: 24px;
}

.totals {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}

.total {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 8px 14px;
  border: 2.5px solid var(--ink);
  border-radius: var(--sketchy-radius);
  box-shadow: 2px 3px 0 var(--ink);
}

.total.earned {
  background: #d3f0da;
}

.total.spent {
  background: #ffe1cb;
}

.total-label {
  font-family: var(--heading-font);
  font-size: 0.9rem;
}

.total-value {
  font-family: var(--heading-font);
  font-size: 1.6rem;
  font-weight: 800;
  line-height: 1.2;
}

.day-heading {
  margin-top: 24px;
  font-size: 1.1rem;
  color: var(--ink-soft);
}

.entry-list {
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}

.entry {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
  border-bottom: 2px dashed #e8dcc0;
}

/* min-width keeps the titles lined up whatever the size of the number. */
.entry-points {
  flex-shrink: 0;
  min-width: 4.5rem;
  padding: 2px 8px;
  font-family: var(--heading-font);
  font-size: 1rem;
  font-weight: 800;
  text-align: center;
  border: 2px solid var(--ink);
  border-radius: 999px;
}

.entry.earn .entry-points {
  background: #d3f0da;
}

.entry.redeem .entry-points {
  background: #ffe1cb;
}

.entry-text {
  flex: 1;
  min-width: 0;
}

.entry-title {
  font-size: 1.2rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.entry-meta {
  font-size: 0.95rem;
  color: var(--ink-soft);
}

.backup {
  margin-top: 36px;
  padding: 14px 16px 16px;
  background: var(--paper-shade);
  border: 2.5px dashed var(--ink-soft);
  border-radius: var(--sketchy-radius);
}

.backup-heading {
  font-size: 1.15rem;
}

.backup-note {
  margin-top: 6px;
  font-size: 1.05rem;
  line-height: 1.35;
  color: var(--ink-soft);
}

.backup-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 14px;
}

.backup-button {
  padding: 0 16px;
  font-size: 1rem;
  background: var(--card);
  border: 2.5px solid var(--ink);
  border-radius: var(--sketchy-radius);
  box-shadow: 2px 2px 0 var(--ink);
}

.backup-button:active {
  transform: translate(2px, 2px);
  box-shadow: none;
}

.undo-button {
  flex-shrink: 0;
  padding: 0 6px;
  font-size: 0.95rem;
  color: var(--ink-soft);
  background: none;
  border: none;
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
