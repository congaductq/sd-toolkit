import { useEditorStore } from '../../hooks/useEditorStore'
import type { ToolType } from '../../types/elements'

interface ShapeOption {
  type: ToolType
  label: string
  icon: string
  shortcut: string
}

const shapes: ShapeOption[] = [
  { type: 'rect', label: 'Rectangle', icon: '▭', shortcut: 'R' },
  { type: 'circle', label: 'Circle', icon: '○', shortcut: 'O' },
  { type: 'text', label: 'Text', icon: 'T', shortcut: 'T' },
  { type: 'line', label: 'Line', icon: '╱', shortcut: 'L' },
  { type: 'connector', label: 'Connector', icon: '→', shortcut: 'C' },
]

export function ShapePalette() {
  const activeTool = useEditorStore((s) => s.activeTool)
  const setActiveTool = useEditorStore((s) => s.setActiveTool)

  return (
    <aside className="shape-palette">
      <div className="palette-header">Shapes</div>
      <div className="palette-grid">
        {shapes.map((shape) => (
          <button key={shape.type} className={`palette-item ${activeTool === shape.type ? 'active' : ''}`}
            onClick={() => setActiveTool(shape.type)} title={`${shape.label} (${shape.shortcut})`}>
            <span className="palette-icon">{shape.icon}</span>
            <span className="palette-label">{shape.label}</span>
            <span className="palette-shortcut">{shape.shortcut}</span>
          </button>
        ))}
      </div>
    </aside>
  )
}
