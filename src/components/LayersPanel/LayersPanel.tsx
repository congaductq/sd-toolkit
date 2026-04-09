import { useEditorStore } from '../../hooks/useEditorStore'

export function LayersPanel() {
  const elements = useEditorStore((s) => s.elements)
  const selectedIds = useEditorStore((s) => s.selectedIds)
  const select = useEditorStore((s) => s.select)
  const updateElement = useEditorStore((s) => s.updateElement)
  const removeElements = useEditorStore((s) => s.removeElements)

  const sortedElements = Object.values(elements).sort((a, b) => b.zIndex - a.zIndex)

  return (
    <div className="layers-panel">
      <div className="palette-header">Layers</div>
      <div className="layers-list">
        {sortedElements.map((el) => (
          <div
            key={el.id}
            className={`layer-item ${selectedIds.has(el.id) ? 'active' : ''}`}
            onClick={() => select([el.id])}
          >
            <span className="layer-icon">
              {el.type === 'rect' ? '▭' : el.type === 'circle' ? '○' : el.type === 'text' ? 'T' : el.type === 'line' ? '╱' : el.type === 'connector' ? '→' : '⊞'}
            </span>
            <span className="layer-name">
              {(el.metadata.text as string) || `${el.type} ${el.id.slice(0, 6)}`}
            </span>
            <button
              className="layer-visibility"
              onClick={(e) => { e.stopPropagation(); updateElement(el.id, { visible: !el.visible }) }}
            >
              {el.visible ? '👁' : '—'}
            </button>
            <button
              className="layer-visibility"
              onClick={(e) => { e.stopPropagation(); removeElements([el.id]) }}
              title="Delete"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
