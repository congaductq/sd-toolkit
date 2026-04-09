export interface Shortcut {
  key: string
  ctrl?: boolean
  shift?: boolean
  action: () => void
  description: string
}

export function matchesShortcut(e: KeyboardEvent, shortcut: Shortcut): boolean {
  const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase()
  const ctrlMatch = (shortcut.ctrl ?? false) === (e.ctrlKey || e.metaKey)
  const shiftMatch = (shortcut.shift ?? false) === e.shiftKey
  return keyMatch && ctrlMatch && shiftMatch
}
