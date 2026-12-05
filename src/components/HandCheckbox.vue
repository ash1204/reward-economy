<script setup lang="ts">
defineProps<{ checked: boolean; draw: boolean; label: string }>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    role="checkbox"
    class="hand-checkbox"
    :class="{ checked, draw }"
    :aria-checked="checked"
    :aria-label="label"
    @click="emit('toggle')"
  >
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path class="box" d="M7.5 8.2c8.4-1.1 16.8-.9 25.3-.3.9 8.2.7 16.5.2 24.7-8.4.8-16.9.6-25.4.1-.7-8.2-.8-16.3-.1-24.5z" />
      <!-- pathLength="1" lets the dash values below be 0–1 whatever the tick's real length is. -->
      <path class="tick" pathLength="1" d="M11.5 20.5c2.4 2.2 4.4 4.6 6.3 7.4 3.4-6.3 7.6-12 13.6-17.4" />
    </svg>
  </button>
</template>

<style scoped>
.hand-checkbox {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: var(--tap-size);
  height: var(--tap-size);
  padding: 0;
  background: none;
  border: none;
}

.hand-checkbox svg {
  width: 40px;
  height: 40px;
  overflow: visible;
  transition: transform 0.1s;
}

.hand-checkbox:active svg {
  transform: scale(0.9);
}

.box {
  fill: var(--card);
  stroke: var(--ink);
  stroke-width: 2.6;
  stroke-linejoin: round;
}

/* The tick is one dash as long as the whole path; offset 1 hides it, offset 0 shows it.
   opacity: 0 is needed too, or the round line cap leaves a dot where the hidden dash ends. */
.tick {
  fill: none;
  stroke: var(--crayon-green);
  stroke-width: 4.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  opacity: 0;
}

.checked .tick {
  stroke-dashoffset: 0;
  opacity: 1;
}

.draw .tick {
  animation: draw-tick 0.45s ease-out;
}

@keyframes draw-tick {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
</style>
