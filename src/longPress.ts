let longPressTimer = 0

/** Calls onLongPress once the pointer has been held down for 550 ms. Presses that start on a button are ignored. */
export function startLongPress(event: PointerEvent, onLongPress: () => void) {
  if (event.target instanceof Element && event.target.closest('button')) {
    return
  }
  window.clearTimeout(longPressTimer)
  longPressTimer = window.setTimeout(onLongPress, 550)
}

/** Wire to pointerup, pointerleave and pointercancel; the phone fires pointercancel when a scroll starts. */
export function cancelLongPress() {
  window.clearTimeout(longPressTimer)
}
