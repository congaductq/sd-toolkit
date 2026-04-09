import { useRef } from 'react'
import type { StoreApi } from 'zustand'
import { createEditorStore, type EditorStore } from './stores/editor-store'
import { EditorStoreContext } from './hooks/useEditorStore'
import { Canvas } from './components/Canvas/Canvas'
import './App.css'

export default function App() {
  const storeRef = useRef<StoreApi<EditorStore> | null>(null)
  if (!storeRef.current) {
    storeRef.current = createEditorStore()
  }

  return (
    <EditorStoreContext.Provider value={storeRef.current}>
      <div className="app">
        <header className="toolbar">SD Toolkit</header>
        <div className="workspace">
          <aside className="shape-palette">Shapes</aside>
          <main className="canvas-area">
            <Canvas />
          </main>
          <aside className="properties-panel">Properties</aside>
        </div>
      </div>
    </EditorStoreContext.Provider>
  )
}
