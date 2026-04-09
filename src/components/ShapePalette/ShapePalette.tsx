import { useEditorStore } from '../../hooks/useEditorStore'
import type { ToolType } from '../../types/elements'

interface ShapeOption {
  type: ToolType
  label: string
  icon: string
}

const shapes: ShapeOption[] = [
  { type: 'rect', label: 'Rectangle', icon: '▭' },
  { type: 'circle', label: 'Circle', icon: '○' },
  { type: 'text', label: 'Text', icon: 'T' },
  { type: 'line', label: 'Line', icon: '╱' },
  { type: 'connector', label: 'Connector', icon: '→' },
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
            onClick={() => setActiveTool(shape.type)} title={shape.label}>
            <span className="palette-icon">{shape.icon}</span>
            <span className="palette-label">{shape.label}</span>
          </button>
        ))}
      </div>
    </aside>
  )
}
