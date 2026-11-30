import { useSyncExternalStore } from 'react'

// Which movie is under the crosshair, as an index into the catalogue. It changes constantly while
// the visitor looks around, so it is kept outside React's state: only the label that shows it
// is redrawn when it changes, not the whole store.
export function createAimStore() {
  let value: number | null = null
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next: number | null) {
      if (next === value) return
      value = next
      listeners.forEach((listener) => listener())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type AimStore = ReturnType<typeof createAimStore>

export const useAimed = (store: AimStore) => useSyncExternalStore(store.subscribe, store.get, () => null)
