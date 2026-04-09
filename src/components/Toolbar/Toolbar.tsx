import { useEditorStore } from '../../hooks/useEditorStore'
import type { ToolType } from '../../types/elements'

const tools: { id: ToolType; label: string; shortcut: string }[] = [
  { id: 'select', label: 'Select', shortcut: 'V' },
  { id: 'pan', label: 'Pan', shortcut: 'H' },
  { id: 'rect', label: 'Rect', shortcut: 'R' },
  { id: 'circle', label: 'Circle', shortcut: 'O' },
  { id: 'text', label: 'Text', shortcut: 'T' },
  { id: 'line', label: 'Line', shortcut: 'L' },
  { id: 'connector', label: 'Connect', shortcut: 'C' },
]

export function Toolbar() {
  const activeTool = useEditorStore((s) => s.activeTool)
  const setActiveTool = useEditorStore((s) => s.setActiveTool)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const gridEnabled = useEditorStore((s) => s.gridEnabled)
  const snapEnabled = useEditorStore((s) => s.snapEnabled)
  const toggleGrid = useEditorStore((s) => s.toggleGrid)
  const toggleSnap = useEditorStore((s) => s.toggleSnap)
  const viewport = useEditorStore((s) => s.viewport)

  return (
    <header className="toolbar">
      <span className="toolbar-title">SD Toolkit</span>
      <div className="toolbar-divider" />
      <div className="toolbar-tools">
        {tools.map((tool) => (
          <button key={tool.id} className={`toolbar-btn ${activeTool === tool.id ? 'active' : ''}`}
            onClick={() => setActiveTool(tool.id)} title={`${tool.label} (${tool.shortcut})`}>
            {tool.label}
          </button>
        ))}
      </div>
      <div className="toolbar-divider" />
      <div className="toolbar-actions">
        <button className="toolbar-btn" onClick={undo} title="Undo (Ctrl+Z)">Undo</button>
        <button className="toolbar-btn" onClick={redo} title="Redo (Ctrl+Shift+Z)">Redo</button>
      </div>
      <div className="toolbar-divider" />
      <div className="toolbar-actions">
        <button className={`toolbar-btn ${gridEnabled ? 'active' : ''}`} onClick={toggleGrid} title="Toggle Grid">Grid</button>
        <button className={`toolbar-btn ${snapEnabled ? 'active' : ''}`} onClick={toggleSnap} title="Toggle Snap">Snap</button>
      </div>
      <div className="toolbar-spacer" />
      <span className="toolbar-zoom">{Math.round(viewport.zoom * 100)}%</span>
    </header>
  )
}
