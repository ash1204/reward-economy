import { computed, reactive, watch } from 'vue'

export type Repeat = 'once' | 'daily' | 'weekdays' | 'weekends'

export interface Task {
  id: string
  title: string
  points: number
  repeat: Repeat
  lastDoneOn: string | null // "YYYY-MM-DD"
}

/** A task the user must do a number of times before a reward unlocks. */
export interface Requirement {
  taskId: string
  times: number
  since: string // when the requirement was added; only completions after it count
}

export interface Reward {
  id: string
  title: string
  cost: number
  note: string // optional price or link, just for the user
  requirements: Requirement[]
}

export interface HistoryEntry {
  id: string
  kind: 'earn' | 'redeem'
  title: string
  points: number // negative for a redeem
  taskId: string | null
  rewardId: string | null // set on a redeem
  at: string
}

export interface AppData {
  tasks: Task[]
  rewards: Reward[]
  history: HistoryEntry[]
}

export const repeatLabels: Record<Repeat, string> = {
  once: 'Once',
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekends: 'Weekends',
}

const STORAGE_KEY = 'reward-economy'

/** Data saved before unlock tasks existed has no requirements or rewardId; fills in the defaults. */
function addMissingFields(data: AppData) {
  for (const reward of data.rewards) {
    if (reward.requirements === undefined) reward.requirements = []
  }
  for (const entry of data.history) {
    if (entry.rewardId === undefined) entry.rewardId = null
  }
}

function loadData(): AppData {
  const data: AppData = { tasks: [], rewards: [], history: [] }
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === null) {
    return data
  }
  try {
    const parsed = JSON.parse(saved)
    if (Array.isArray(parsed.tasks)) data.tasks = parsed.tasks
    if (Array.isArray(parsed.rewards)) data.rewards = parsed.rewards
    if (Array.isArray(parsed.history)) data.history = parsed.history
    addMissingFields(data)
  } catch {
    // Keep the unreadable text under another key so the next save doesn't wipe it.
    localStorage.setItem(STORAGE_KEY + '-unreadable', saved)
  }
  return data
}

export const store = reactive<AppData>(loadData())

watch(store, () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
})

export const balance = computed(() => {
  let total = 0
  for (const entry of store.history) {
    total += entry.points
  }
  return total
})

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

/** The date in the phone's own time zone, as "YYYY-MM-DD". */
export function localDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return date.getFullYear() + '-' + month + '-' + day
}

/** Adds the task, or replaces the stored task with the same id. */
export function saveTask(task: Task) {
  const index = store.tasks.findIndex((existing) => existing.id === task.id)
  if (index === -1) {
    store.tasks.push(task)
  } else {
    store.tasks[index] = task
  }
}

/** Removes the task, and takes it off every reward's unlock list. Points already earned from it stay in the history. */
export function deleteTask(taskId: string) {
  const index = store.tasks.findIndex((task) => task.id === taskId)
  if (index !== -1) {
    store.tasks.splice(index, 1)
  }
  for (const reward of store.rewards) {
    reward.requirements = reward.requirements.filter((requirement) => requirement.taskId !== taskId)
  }
}

/** Marks the task done today and logs the points earned. */
export function completeTask(task: Task): HistoryEntry {
  const now = new Date()
  task.lastDoneOn = localDateString(now)
  const entry: HistoryEntry = {
    id: newId(),
    kind: 'earn',
    title: task.title,
    points: task.points,
    taskId: task.id,
    rewardId: null,
    at: now.toISOString(),
  }
  store.history.push(entry)
  return entry
}

/** Adds the reward, or replaces the stored reward with the same id. */
export function saveReward(reward: Reward) {
  const index = store.rewards.findIndex((existing) => existing.id === reward.id)
  if (index === -1) {
    store.rewards.push(reward)
  } else {
    store.rewards[index] = reward
  }
}

/** Removes the reward from the shop. Past redemptions stay in the history. */
export function deleteReward(rewardId: string) {
  const index = store.rewards.findIndex((reward) => reward.id === rewardId)
  if (index !== -1) {
    store.rewards.splice(index, 1)
  }
}

export interface RequirementProgress {
  title: string
  done: number // capped at times
  times: number
}

/**
 * For each task the reward needs: how often it was done since the requirement was added
 * or since the reward was last redeemed, whichever is later.
 */
export function requirementProgress(reward: Reward): RequirementProgress[] {
  let lastRedeemedAt = ''
  for (const entry of store.history) {
    if (entry.rewardId === reward.id && entry.at > lastRedeemedAt) {
      lastRedeemedAt = entry.at
    }
  }
  const progress: RequirementProgress[] = []
  for (const requirement of reward.requirements) {
    const countFrom = requirement.since > lastRedeemedAt ? requirement.since : lastRedeemedAt
    let done = 0
    for (const entry of store.history) {
      if (entry.kind === 'earn' && entry.taskId === requirement.taskId && entry.at > countFrom) {
        done++
      }
    }
    const task = store.tasks.find((existing) => existing.id === requirement.taskId)
    progress.push({
      title: task ? task.title : 'Deleted task',
      done: Math.min(done, requirement.times),
      times: requirement.times,
    })
  }
  return progress
}

/** True when every task the reward needs has been done enough times (or it needs none). */
export function isUnlocked(reward: Reward): boolean {
  for (const item of requirementProgress(reward)) {
    if (item.done < item.times) {
      return false
    }
  }
  return true
}

/** Spends the reward's cost and logs it. Returns null, and changes nothing, if the balance is too low or it is locked. */
export function redeem(reward: Reward): HistoryEntry | null {
  if (balance.value < reward.cost || !isUnlocked(reward)) {
    return null
  }
  const entry: HistoryEntry = {
    id: newId(),
    kind: 'redeem',
    title: reward.title,
    points: -reward.cost,
    taskId: null,
    rewardId: reward.id,
    at: new Date().toISOString(),
  }
  store.history.push(entry)
  return entry
}

/** Why the entry can't be undone, or null if it can. Taking back earned points may not leave the balance below zero. */
export function undoBlockedMessage(entry: HistoryEntry): string | null {
  const balanceAfter = balance.value - entry.points
  if (entry.points <= 0 || balanceAfter >= 0) {
    return null
  }
  return (
    'Can\'t undo "' + entry.title + '".\n' +
    'Taking back its ' + entry.points.toLocaleString() + ' pts would leave your balance at ' +
    balanceAfter.toLocaleString() + ', because some of them were already spent.\n' +
    'Undo a redeemed reward in History first, then try again.'
  )
}

/**
 * Removes a history entry, unless undoBlockedMessage says no. A task it completed goes back
 * to its previous completion date, or to not done.
 */
export function undoEntry(entryId: string) {
  const index = store.history.findIndex((entry) => entry.id === entryId)
  const entry = store.history[index]
  if (!entry || undoBlockedMessage(entry) !== null) {
    return
  }
  const [removed] = store.history.splice(index, 1)
  if (!removed || removed.taskId === null) {
    return
  }
  const task = store.tasks.find((existing) => existing.id === removed.taskId)
  if (!task) {
    return
  }
  let latestAt: string | null = null
  for (const entry of store.history) {
    if (entry.taskId === task.id && (latestAt === null || entry.at > latestAt)) {
      latestAt = entry.at
    }
  }
  task.lastDoneOn = latestAt === null ? null : localDateString(new Date(latestAt))
}

const BACKUP_APP_NAME = 'reward-economy'
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** All the app's data as the text of a backup file. */
export function exportBackup(): string {
  const backup = {
    app: BACKUP_APP_NAME,
    version: 2,
    exportedAt: new Date().toISOString(),
    tasks: store.tasks,
    rewards: store.rewards,
    history: store.history,
  }
  return JSON.stringify(backup, null, 2)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPositiveNumber(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/**
 * Checks a backup file's text item by item; TypeScript types can't do this for data read at run time.
 * Returns the data, or a sentence saying what is wrong with the file.
 */
export function readBackup(text: string): AppData | string {
  let backup: unknown
  try {
    backup = JSON.parse(text)
  } catch {
    return "It isn't a backup file (the text isn't valid JSON)."
  }
  if (!isRecord(backup) || backup.app !== BACKUP_APP_NAME) {
    return "It isn't a Reward Economy backup file."
  }
  const { tasks, rewards, history } = backup
  if (!Array.isArray(tasks) || !Array.isArray(rewards) || !Array.isArray(history)) {
    return 'The file is missing its tasks, rewards or history list.'
  }
  const repeatNames = Object.keys(repeatLabels)
  for (let i = 0; i < tasks.length; i++) {
    const task: unknown = tasks[i]
    const valid =
      isRecord(task) &&
      typeof task.id === 'string' &&
      typeof task.title === 'string' &&
      typeof task.points === 'number' &&
      Number.isFinite(task.points) &&
      task.points >= 0 &&
      typeof task.repeat === 'string' &&
      repeatNames.includes(task.repeat) &&
      (task.lastDoneOn === null || (typeof task.lastDoneOn === 'string' && DATE_PATTERN.test(task.lastDoneOn)))
    if (!valid) {
      return 'Task ' + (i + 1) + ' in the file is damaged or from an older version of the app.'
    }
  }
  for (let i = 0; i < rewards.length; i++) {
    const reward: unknown = rewards[i]
    // Backups from before unlock tasks existed have no requirements list.
    const requirements = isRecord(reward) ? reward.requirements : undefined
    let requirementsValid = requirements === undefined || Array.isArray(requirements)
    if (Array.isArray(requirements)) {
      for (const requirement of requirements) {
        if (
          !isRecord(requirement) ||
          typeof requirement.taskId !== 'string' ||
          !isPositiveNumber(requirement.times) ||
          typeof requirement.since !== 'string' ||
          Number.isNaN(Date.parse(requirement.since))
        ) {
          requirementsValid = false
        }
      }
    }
    const valid =
      isRecord(reward) &&
      typeof reward.id === 'string' &&
      typeof reward.title === 'string' &&
      isPositiveNumber(reward.cost) &&
      typeof reward.note === 'string' &&
      requirementsValid
    if (!valid) {
      return 'Reward ' + (i + 1) + ' in the file is damaged.'
    }
  }
  for (let i = 0; i < history.length; i++) {
    const entry: unknown = history[i]
    const valid =
      isRecord(entry) &&
      typeof entry.id === 'string' &&
      (entry.kind === 'earn' || entry.kind === 'redeem') &&
      typeof entry.title === 'string' &&
      typeof entry.points === 'number' &&
      Number.isFinite(entry.points) &&
      (entry.taskId === null || typeof entry.taskId === 'string') &&
      (entry.rewardId === undefined || entry.rewardId === null || typeof entry.rewardId === 'string') &&
      typeof entry.at === 'string' &&
      !Number.isNaN(Date.parse(entry.at))
    if (!valid) {
      return 'History entry ' + (i + 1) + ' in the file is damaged.'
    }
  }
  const data = { tasks, rewards, history } as AppData
  addMissingFields(data)
  return data
}

/** Replaces all the app's data with a backup's, as checked by readBackup. */
export function restoreBackup(data: AppData) {
  store.tasks = data.tasks
  store.rewards = data.rewards
  store.history = data.history
}

// Ask the browser not to evict this site's storage when the device runs low on space.
if (navigator.storage && navigator.storage.persisted) {
  navigator.storage.persisted().then((alreadyPersisted) => {
    if (!alreadyPersisted) navigator.storage.persist()
  })
}
