import { useRef, useState } from 'react'
import type { StoreApi } from 'zustand'
import { createEditorStore, type EditorStore } from './stores/editor-store'
import { EditorStoreContext } from './hooks/useEditorStore'
import { Canvas } from './components/Canvas/Canvas'
import type { CanvasHandle } from './components/Canvas/Canvas'
import { Toolbar } from './components/Toolbar/Toolbar'
import { ShapePalette } from './components/ShapePalette/ShapePalette'
import { LayersPanel } from './components/LayersPanel/LayersPanel'
import { PropertiesPanel } from './components/PropertiesPanel/PropertiesPanel'
import { Minimap } from './components/Minimap/Minimap'
import { ExportDialog } from './components/ExportDialog/ExportDialog'
import { exportToPng, exportToSvg, exportToPdf } from './engine/export'
import type { ExportFormat, ExportScale, PdfPageSize } from './engine/export'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import './App.css'

function AppInner() {
  useKeyboardShortcuts()
  const [exportOpen, setExportOpen] = useState(false)
  const canvasRef = useRef<CanvasHandle>(null)

  const handleExport = (format: ExportFormat, scale: ExportScale, pageSize: PdfPageSize) => {
    const stage = canvasRef.current?.getStage()
    if (!stage) return
    switch (format) {
      case 'png': exportToPng(stage, scale); break
      case 'svg': exportToSvg(stage); break
      case 'pdf': exportToPdf(stage, pageSize, scale); break
    }
  }

  return (
    <div className="app">
      <Toolbar onExport={() => setExportOpen(true)} />
      <div className="workspace">
        <div className="left-panel">
          <ShapePalette />
          <LayersPanel />
        </div>
        <main className="canvas-area">
          <Canvas ref={canvasRef} />
          <Minimap />
        </main>
        <PropertiesPanel />
      </div>
      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        onExport={handleExport}
      />
    </div>
  )
}

export default function App() {
  const storeRef = useRef<StoreApi<EditorStore> | null>(null)
  if (!storeRef.current) {
    storeRef.current = createEditorStore()
  }

  return (
    <EditorStoreContext.Provider value={storeRef.current}>
      <AppInner />
    </EditorStoreContext.Provider>
  )
}
