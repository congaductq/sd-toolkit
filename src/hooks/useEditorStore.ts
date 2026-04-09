import { useStore } from 'zustand'
import { createEditorStore, type EditorStore } from '../stores/editor-store'
import { createContext, useContext } from 'react'
import type { StoreApi } from 'zustand'

export const EditorStoreContext = createContext<StoreApi<EditorStore> | null>(null)

export function useEditorStore<T>(selector: (state: EditorStore) => T): T {
  const store = useContext(EditorStoreContext)
  if (!store) throw new Error('useEditorStore must be used within EditorStoreProvider')
  return useStore(store, selector)
}

export { createEditorStore }
