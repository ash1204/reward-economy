<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  completeTask,
  deleteTask,
  localDateString,
  newId,
  repeatLabels,
  saveTask,
  store,
  undoBlockedMessage,
  undoEntry,
  type HistoryEntry,
  type Task,
} from '../store'
import { cancelLongPress, startLongPress } from '../longPress'
import EditDialog, { type EditValues } from './EditDialog.vue'
import HandCheckbox from './HandCheckbox.vue'

type SectionKey = 'open' | 'doneToday' | 'notToday' | 'completed'

const emit = defineEmits<{ completed: [entry: HistoryEntry] }>()

const sections: { key: SectionKey; heading: string }[] = [
  { key: 'open', heading: '' },
  { key: 'doneToday', heading: 'Done today' },
  { key: 'notToday', heading: 'Not today' },
  { key: 'completed', heading: 'Completed' },
]

const draftTask = ref<Task | null>(null)
const draftIsNew = ref(true)
const justCompletedId = ref<string | null>(null)
const now = ref(new Date())

// Re-read the date when the app comes back to the foreground, e.g. the next morning.
function refreshNow() {
  now.value = new Date()
}
onMounted(() => document.addEventListener('visibilitychange', refreshNow))
onUnmounted(() => document.removeEventListener('visibilitychange', refreshNow))

const groups = computed(() => {
  const today = localDateString(now.value)
  const weekday = now.value.getDay() // 0 = Sunday … 6 = Saturday
  const isWeekend = weekday === 0 || weekday === 6
  const result: Record<SectionKey, Task[]> = { open: [], doneToday: [], notToday: [], completed: [] }
  for (const task of store.tasks) {
    if (task.repeat === 'once') {
      if (task.lastDoneOn === null) {
        result.open.push(task)
      } else {
        result.completed.push(task)
      }
    } else if (task.lastDoneOn === today) {
      result.doneToday.push(task)
    } else if ((task.repeat === 'weekdays' && isWeekend) || (task.repeat === 'weekends' && !isWeekend)) {
      result.notToday.push(task)
    } else {
      result.open.push(task)
    }
  }
  return result
})

function onToggle(task: Task, isChecked: boolean) {
  if (!isChecked) {
    const entry = completeTask(task)
    justCompletedId.value = task.id
    emit('completed', entry)
    return
  }
  // Unticking undoes the task's most recent completion.
  for (let i = store.history.length - 1; i >= 0; i--) {
    const entry = store.history[i]
    if (entry && entry.taskId === task.id) {
      const blocked = undoBlockedMessage(entry)
      if (blocked) {
        window.alert(blocked)
      } else {
        undoEntry(entry.id)
      }
      return
    }
  }
}

function openNewTask() {
  draftIsNew.value = true
  draftTask.value = { id: newId(), title: '', points: 10, repeat: 'once', lastDoneOn: null }
}

function openEditTask(task: Task) {
  draftIsNew.value = false
  draftTask.value = { ...task }
}

function onSave(values: EditValues) {
  if (draftTask.value) {
    saveTask({ ...draftTask.value, title: values.title, points: values.amount, repeat: values.repeat })
  }
  draftTask.value = null
}

function confirmDelete(task: Task) {
  const usedBy: string[] = []
  for (const reward of store.rewards) {
    for (const requirement of reward.requirements) {
      if (requirement.taskId === task.id) {
        usedBy.push('"' + reward.title + '"')
      }
    }
  }
  let question = 'Delete "' + task.title + '"?\nPoints you already earned from it stay in History.'
  if (usedBy.length > 0) {
    question += '\nIt also comes off the unlock list of ' + usedBy.join(', ') + '.'
  }
  if (window.confirm(question)) {
    deleteTask(task.id)
  }
}
</script>

<template>
  <section class="tasks">
    <h2>Tasks</h2>

    <p v-if="store.tasks.length === 0" class="empty-note">No tasks yet. Tap + to add one.</p>
    <p v-else-if="groups.open.length === 0 && groups.doneToday.length > 0" class="empty-note">
      All done for today!
    </p>
    <p v-else-if="groups.open.length === 0" class="empty-note">Nothing on for today.</p>

    <template v-for="section in sections" :key="section.key">
      <template v-if="groups[section.key].length > 0">
        <h3 v-if="section.heading" class="group-heading">{{ section.heading }}</h3>
        <ul class="card-list" :class="'section-' + section.key">
          <li
            v-for="task in groups[section.key]"
            :key="task.id"
            class="card task-row"
            :class="{
              faded: section.key !== 'open',
              done: section.key === 'doneToday' || section.key === 'completed',
              'no-checkbox': section.key === 'notToday',
            }"
            @pointerdown="startLongPress($event, () => openEditTask(task))"
            @pointerup="cancelLongPress"
            @pointerleave="cancelLongPress"
            @pointercancel="cancelLongPress"
            @contextmenu.prevent
          >
            <HandCheckbox
              v-if="section.key !== 'notToday'"
              :checked="section.key !== 'open'"
              :draw="task.id === justCompletedId"
              :label="task.title"
              @toggle="onToggle(task, section.key !== 'open')"
            />
            <div class="task-text">
              <p class="task-title">{{ task.title }}</p>
              <p class="task-meta">
                <span class="repeat-badge" :class="task.repeat">{{ repeatLabels[task.repeat] }}</span>
                <span class="task-points">{{ task.points > 0 ? '+' + task.points.toLocaleString() + ' pts' : 'Reminder' }}</span>
              </p>
            </div>
            <button class="icon-button edit-button" :aria-label="'Edit ' + task.title" @click="openEditTask(task)">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4.5 19.5l1-4.4L15.6 5a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.9 18.5z" />
                <path d="M13.6 7l3.4 3.4" />
              </svg>
            </button>
            <button class="icon-button delete-button" :aria-label="'Delete ' + task.title" @click="confirmDelete(task)">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4.8 6.8h14.4M9.8 6.6V4.9h4.4v1.7" />
                <path d="M6.6 7l.9 12.1a1.6 1.6 0 0 0 1.6 1.5h5.8a1.6 1.6 0 0 0 1.6-1.5L17.4 7" />
                <path d="M10.3 10.6l.2 6.3M13.7 10.6l-.2 6.3" />
              </svg>
            </button>
          </li>
        </ul>
      </template>
    </template>

    <button class="add-button" aria-label="Add task" @click="openNewTask">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5.2v13.6M5.2 12h13.6" />
      </svg>
    </button>

    <EditDialog
      v-if="draftTask"
      kind="task"
      :is-new="draftIsNew"
      :initial="{ title: draftTask.title, amount: draftTask.points, repeat: draftTask.repeat, note: '', requirements: [] }"
      @save="onSave"
      @close="draftTask = null"
    />
  </section>
</template>

<style scoped>
/* Bottom padding keeps the last row clear of the floating + button. */
.tasks {
  padding-bottom: 88px;
}

.group-heading {
  margin-top: 28px;
  font-size: 1.15rem;
  color: var(--ink-soft);
}

.task-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 4px 6px 6px;
}

.task-row.no-checkbox {
  padding-left: 16px;
}

.task-row.faded {
  opacity: 0.6;
  box-shadow: none;
}

.task-row.done .task-title {
  text-decoration: line-through;
  text-decoration-thickness: 2px;
  text-decoration-color: var(--ink-soft);
}

.task-text {
  flex: 1;
  min-width: 0;
  padding: 4px 0;
}

.task-title {
  font-size: 1.3rem;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.task-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin-top: 4px;
}

.repeat-badge {
  padding: 1px 10px;
  font-family: var(--heading-font);
  font-size: 0.8rem;
  border: 2px solid var(--ink);
  border-radius: 999px;
}

.repeat-badge.once {
  background: #dbe9fb;
}

.repeat-badge.daily {
  background: #d3f0da;
}

.repeat-badge.weekdays {
  background: #ffe1cb;
}

.repeat-badge.weekends {
  background: #dccaf5;
}

.task-points {
  font-family: var(--heading-font);
  font-size: 1rem;
  font-weight: 800;
}
</style>
