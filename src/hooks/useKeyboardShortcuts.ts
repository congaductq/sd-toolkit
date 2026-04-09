import { useEffect } from 'react'
import { useEditorStore } from './useEditorStore'
import { matchesShortcut, type Shortcut } from '../engine/keyboard'

export function useKeyboardShortcuts() {
  const setActiveTool = useEditorStore((s) => s.setActiveTool)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)
  const selectAll = useEditorStore((s) => s.selectAll)
  const clearSelection = useEditorStore((s) => s.clearSelection)
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected)
  const copySelected = useEditorStore((s) => s.copySelected)
  const cutSelected = useEditorStore((s) => s.cutSelected)
  const paste = useEditorStore((s) => s.paste)
  const fitToScreen = useEditorStore((s) => s.fitToScreen)

  useEffect(() => {
    const shortcuts: Shortcut[] = [
      { key: '1', ctrl: true, action: fitToScreen, description: 'Fit to screen' },
      { key: 'v', action: () => setActiveTool('select'), description: 'Select tool' },
      { key: 'h', action: () => setActiveTool('pan'), description: 'Pan tool' },
      { key: 'r', action: () => setActiveTool('rect'), description: 'Rectangle tool' },
      { key: 'o', action: () => setActiveTool('circle'), description: 'Circle tool' },
      { key: 't', action: () => setActiveTool('text'), description: 'Text tool' },
      { key: 'l', action: () => setActiveTool('line'), description: 'Line tool' },
      { key: 'c', action: () => setActiveTool('connector'), description: 'Connector tool' },
      { key: 'z', ctrl: true, action: undo, description: 'Undo' },
      { key: 'z', ctrl: true, shift: true, action: redo, description: 'Redo' },
      { key: 'Delete', action: deleteSelected, description: 'Delete selected' },
      { key: 'Backspace', action: deleteSelected, description: 'Delete selected' },
      { key: 'a', ctrl: true, action: selectAll, description: 'Select all' },
      { key: 'Escape', action: clearSelection, description: 'Deselect' },
      { key: 'd', ctrl: true, action: duplicateSelected, description: 'Duplicate' },
      { key: 'c', ctrl: true, action: copySelected, description: 'Copy' },
      { key: 'x', ctrl: true, action: cutSelected, description: 'Cut' },
      { key: 'v', ctrl: true, action: paste, description: 'Paste' },
    ]

    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      for (const shortcut of shortcuts) {
        if (matchesShortcut(e, shortcut)) {
          e.preventDefault()
          shortcut.action()
          return
        }
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [setActiveTool, undo, redo, deleteSelected, selectAll, clearSelection, duplicateSelected, copySelected, cutSelected, paste, fitToScreen])
}
