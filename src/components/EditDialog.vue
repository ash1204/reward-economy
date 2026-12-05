<script lang="ts">
import type { Repeat } from '../store'

/** The form's fields. A task uses title, amount (its points) and repeat; a reward uses title, amount (its cost) and note. */
export interface EditValues {
  title: string
  amount: number
  repeat: Repeat
  note: string
}
</script>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { repeatLabels } from '../store'

const props = defineProps<{ kind: 'task' | 'reward'; isNew: boolean; initial: EditValues }>()
const emit = defineEmits<{ save: [values: EditValues]; close: [] }>()

const repeatChoices: Repeat[] = ['once', 'daily', 'weekdays', 'weekends']

const isTask = props.kind === 'task'
const heading = (props.isNew ? 'New ' : 'Edit ') + props.kind
const submitLabel = props.isNew ? 'Add ' + props.kind : 'Save'

const dialogElement = ref<HTMLDialogElement | null>(null)
const title = ref(props.initial.title)
const amount = ref(props.initial.amount)
const repeat = ref(props.initial.repeat)
const note = ref(props.initial.note)

onMounted(() => {
  dialogElement.value?.showModal()
})

function submit() {
  const cleanTitle = title.value.trim()
  if (cleanTitle === '') {
    title.value = ''
    return
  }
  emit('save', { title: cleanTitle, amount: Math.round(amount.value), repeat: repeat.value, note: note.value.trim() })
}
</script>

<template>
  <!-- @click.self fires only on the backdrop, because the form covers the whole dialog box. -->
  <dialog ref="dialogElement" class="edit-dialog" @close="emit('close')" @click.self="emit('close')">
    <form class="edit-form" @submit.prevent="submit">
      <h2>{{ heading }}</h2>

      <label class="field">
        <span class="field-label">{{ isTask ? "What's the task?" : "What's the reward?" }}</span>
        <input
          v-model="title"
          class="text-input"
          type="text"
          required
          maxlength="80"
          autofocus
          :placeholder="isTask ? 'e.g. Read for 30 minutes' : 'e.g. Headphones'"
        />
      </label>

      <label class="field">
        <span class="field-label">{{ isTask ? 'Points' : 'Cost in points' }}</span>
        <input
          v-model.number="amount"
          class="text-input points-input"
          type="number"
          required
          min="1"
          max="1000000"
          step="1"
          inputmode="numeric"
        />
      </label>

      <fieldset v-if="isTask" class="field">
        <legend class="field-label">Repeats</legend>
        <div class="repeat-choices">
          <label v-for="choice in repeatChoices" :key="choice" class="repeat-choice">
            <input v-model="repeat" type="radio" name="repeat" :value="choice" />
            <span>{{ repeatLabels[choice] }}</span>
          </label>
        </div>
      </fieldset>

      <label v-else class="field">
        <span class="field-label">Note <span class="optional">(optional)</span></span>
        <input
          v-model="note"
          class="text-input note-input"
          type="text"
          maxlength="200"
          placeholder="e.g. price or where to buy it"
        />
      </label>

      <div class="dialog-buttons">
        <button type="button" class="secondary-button" @click="emit('close')">Cancel</button>
        <button type="submit" class="primary-button">{{ submitLabel }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.edit-dialog {
  width: min(92vw, 420px);
  padding: 0;
  color: var(--ink);
  background: var(--paper);
  border: 3px solid var(--ink);
  border-radius: var(--sketchy-radius);
  box-shadow: 5px 5px 0 var(--ink);
}

.edit-dialog::backdrop {
  background: rgba(47, 58, 86, 0.45);
}

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 22px 20px 20px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  border: none;
}

.field-label {
  padding: 0;
  font-family: var(--heading-font);
  font-size: 1rem;
}

.text-input {
  width: 100%;
  min-height: var(--tap-size);
  padding: 6px 12px;
  font-family: var(--body-font);
  font-size: 1.3rem;
  color: var(--ink);
  background: var(--card);
  border: 2.5px solid var(--ink);
  border-radius: 12px 5px 14px 6px / 6px 14px 5px 12px;
}

.text-input:focus {
  outline: 3px dashed var(--crayon-blue);
  outline-offset: 2px;
}

.points-input {
  width: 9rem;
}

.note-input {
  font-size: 1.15rem;
}

.optional {
  font-size: 0.85rem;
  color: var(--ink-soft);
}

.repeat-choices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

/* The real radio stays in the page for keyboard and screen readers; the span is what shows. */
.repeat-choice input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.repeat-choice span {
  display: grid;
  place-items: center;
  min-width: 84px;
  min-height: var(--tap-size);
  padding: 0 14px;
  font-family: var(--heading-font);
  background: var(--card);
  border: 2.5px solid var(--ink);
  border-radius: 999px;
  cursor: pointer;
}

.repeat-choice input:checked + span {
  background: var(--crayon-yellow);
  box-shadow: 2px 2px 0 var(--ink);
}

.repeat-choice input:focus-visible + span {
  outline: 3px dashed var(--crayon-blue);
  outline-offset: 2px;
}

.dialog-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 4px;
}

.primary-button,
.secondary-button {
  padding: 0 20px;
  font-size: 1.05rem;
  border: 2.5px solid var(--ink);
  border-radius: var(--sketchy-radius);
}

.primary-button {
  background: var(--crayon-yellow);
  box-shadow: 3px 3px 0 var(--ink);
}

.primary-button:active {
  transform: translate(2px, 2px);
  box-shadow: 1px 1px 0 var(--ink);
}

.secondary-button {
  background: var(--card);
}
</style>
