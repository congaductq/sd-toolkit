import { useRef } from 'react'
import type { StoreApi } from 'zustand'
import { createEditorStore, type EditorStore } from './stores/editor-store'
import { EditorStoreContext } from './hooks/useEditorStore'
import { Canvas } from './components/Canvas/Canvas'
import { Toolbar } from './components/Toolbar/Toolbar'
import { ShapePalette } from './components/ShapePalette/ShapePalette'
import { PropertiesPanel } from './components/PropertiesPanel/PropertiesPanel'
import './App.css'

export default function App() {
  const storeRef = useRef<StoreApi<EditorStore> | null>(null)
  if (!storeRef.current) {
    storeRef.current = createEditorStore()
  }

  return (
    <EditorStoreContext.Provider value={storeRef.current}>
      <div className="app">
        <Toolbar />
        <div className="workspace">
          <ShapePalette />
          <main className="canvas-area">
            <Canvas />
          </main>
          <PropertiesPanel />
        </div>
      </div>
    </EditorStoreContext.Provider>
  )
}
