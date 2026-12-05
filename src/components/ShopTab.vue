<script setup lang="ts">
import { ref } from 'vue'
import { balance, deleteReward, newId, redeem, saveReward, store, type HistoryEntry, type Reward } from '../store'
import { cancelLongPress, startLongPress } from '../longPress'
import EditDialog, { type EditValues } from './EditDialog.vue'

const emit = defineEmits<{ redeemed: [entry: HistoryEntry] }>()

const draftReward = ref<Reward | null>(null)
const draftIsNew = ref(true)

function openNewReward() {
  draftIsNew.value = true
  draftReward.value = { id: newId(), title: '', cost: 100, note: '' }
}

function openEditReward(reward: Reward) {
  draftIsNew.value = false
  draftReward.value = { ...reward }
}

function onSave(values: EditValues) {
  if (draftReward.value) {
    saveReward({ ...draftReward.value, title: values.title, cost: values.amount, note: values.note })
  }
  draftReward.value = null
}

function confirmDelete(reward: Reward) {
  if (window.confirm('Delete "' + reward.title + '"?\nPast redemptions stay in History.')) {
    deleteReward(reward.id)
  }
}

/** How far the balance gets towards the cost, 0–100. */
function progressPercent(reward: Reward): number {
  if (balance.value <= 0) {
    return 0
  }
  return Math.min(100, Math.floor((balance.value / reward.cost) * 100))
}

function confirmRedeem(reward: Reward) {
  const balanceAfter = balance.value - reward.cost
  const question =
    'Redeem "' + reward.title + '" for ' + reward.cost.toLocaleString() + ' pts?\n' +
    'Your balance goes from ' + balance.value.toLocaleString() + ' to ' + balanceAfter.toLocaleString() + '.'
  if (!window.confirm(question)) {
    return
  }
  const entry = redeem(reward)
  if (entry) {
    emit('redeemed', entry)
  }
}
</script>

<template>
  <section class="shop">
    <h2>Reward shop</h2>

    <p v-if="store.rewards.length === 0" class="empty-note">
      Your shop is empty. Tap + to add a reward, like "Headphones = 5,000 pts".
    </p>

    <ul v-else class="card-list">
      <li
        v-for="reward in store.rewards"
        :key="reward.id"
        class="card reward-card"
        :class="{ affordable: balance >= reward.cost }"
        @pointerdown="startLongPress($event, () => openEditReward(reward))"
        @pointerup="cancelLongPress"
        @pointerleave="cancelLongPress"
        @pointercancel="cancelLongPress"
        @contextmenu.prevent
      >
        <div class="reward-top">
          <div class="reward-text">
            <p class="reward-title">{{ reward.title }}</p>
            <p class="reward-cost">{{ reward.cost.toLocaleString() }}<span class="reward-cost-unit"> pts</span></p>
            <p v-if="reward.note" class="reward-note">{{ reward.note }}</p>
          </div>
          <button class="icon-button edit-button" :aria-label="'Edit ' + reward.title" @click="openEditReward(reward)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4.5 19.5l1-4.4L15.6 5a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.9 18.5z" />
              <path d="M13.6 7l3.4 3.4" />
            </svg>
          </button>
          <button class="icon-button delete-button" :aria-label="'Delete ' + reward.title" @click="confirmDelete(reward)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4.8 6.8h14.4M9.8 6.6V4.9h4.4v1.7" />
              <path d="M6.6 7l.9 12.1a1.6 1.6 0 0 0 1.6 1.5h5.8a1.6 1.6 0 0 0 1.6-1.5L17.4 7" />
              <path d="M10.3 10.6l.2 6.3M13.7 10.6l-.2 6.3" />
            </svg>
          </button>
        </div>

        <div
          class="progress"
          role="progressbar"
          :aria-label="'Progress towards ' + reward.title"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="progressPercent(reward)"
        >
          <div class="progress-fill" :style="{ width: progressPercent(reward) + '%' }"></div>
        </div>

        <div class="reward-bottom">
          <p class="reward-status">
            <template v-if="balance >= reward.cost">Ready to redeem!</template>
            <template v-else>{{ (reward.cost - balance).toLocaleString() }} pts to go</template>
          </p>
          <button class="redeem-button" :disabled="balance < reward.cost" @click="confirmRedeem(reward)">
            Redeem
          </button>
        </div>
      </li>
    </ul>

    <button class="add-button" aria-label="Add reward" @click="openNewReward">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5.2v13.6M5.2 12h13.6" />
      </svg>
    </button>

    <EditDialog
      v-if="draftReward"
      kind="reward"
      :is-new="draftIsNew"
      :initial="{ title: draftReward.title, amount: draftReward.cost, repeat: 'once', note: draftReward.note }"
      @save="onSave"
      @close="draftReward = null"
    />
  </section>
</template>

<style scoped>
/* Bottom padding keeps the last card clear of the floating + button. */
.shop {
  padding-bottom: 88px;
}

.reward-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 6px 12px 16px;
}

.reward-top {
  display: flex;
  align-items: flex-start;
  gap: 2px;
}

.reward-text {
  flex: 1;
  min-width: 0;
  padding-top: 6px;
}

.reward-title {
  font-size: 1.35rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.reward-note {
  margin-top: 2px;
  font-size: 1.05rem;
  color: var(--ink-soft);
  overflow-wrap: anywhere;
}

.reward-cost {
  margin-top: 2px;
  font-family: var(--heading-font);
  font-size: 1.1rem;
  font-weight: 800;
}

.reward-cost-unit {
  font-size: 0.85rem;
  font-weight: 400;
  color: var(--ink-soft);
}

/* Diagonal crayon stripes in the fill; it turns green once the reward is affordable. */
.progress {
  height: 16px;
  margin-right: 10px;
  overflow: hidden;
  background: var(--paper-shade);
  border: 2px solid var(--ink);
  border-radius: 999px;
}

.progress-fill {
  height: 100%;
  background: repeating-linear-gradient(-45deg, var(--crayon-yellow) 0 6px, #f5c53f 6px 12px);
  transition: width 0.3s ease-out;
}

.affordable .progress-fill {
  background: repeating-linear-gradient(-45deg, #6cc17e 0 6px, var(--crayon-green) 6px 12px);
}

.reward-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-right: 10px;
}

.reward-status {
  font-size: 1.1rem;
  color: var(--ink-soft);
}

.affordable .reward-status {
  color: var(--crayon-green);
}

.redeem-button {
  flex-shrink: 0;
  padding: 0 22px;
  font-size: 1.05rem;
  background: var(--crayon-yellow);
  border: 2.5px solid var(--ink);
  border-radius: var(--sketchy-radius);
  box-shadow: 3px 3px 0 var(--ink);
}

.redeem-button:active:not(:disabled) {
  transform: translate(2px, 2px);
  box-shadow: 1px 1px 0 var(--ink);
}

.redeem-button:disabled {
  color: var(--ink-soft);
  background: var(--paper-shade);
  border-color: var(--ink-soft);
  box-shadow: none;
  cursor: not-allowed;
}
</style>
