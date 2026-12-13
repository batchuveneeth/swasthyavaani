/**
 * Makes the phone's own Back button (and the browser's) do the same as the on-screen one.
 * While a screen has somewhere to go back to, one extra history entry sits on top; Back uses it up.
 */
let handler: (() => void) | null = null
let armedPath = ''

function arm(): void {
  if (!handler) return
  armedPath = window.location.pathname
  const state = window.history.state as Record<string, unknown> | null
  if (!state?.svBack) window.history.pushState({ ...state, svBack: true }, '')
}

window.addEventListener('popstate', () => {
  if (!handler || window.location.pathname !== armedPath) return
  handler()
  setTimeout(arm, 0) // still on a screen with a Back button: ready for the next press
})

export function setBackHandler(next: () => void): () => void {
  handler = next
  arm()
  return () => {
    if (handler === next) handler = null
  }
}
