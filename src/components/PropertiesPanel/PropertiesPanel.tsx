import { useEditorStore } from '../../hooks/useEditorStore'

export function PropertiesPanel() {
  const elements = useEditorStore((s) => s.elements)
  const selectedIds = useEditorStore((s) => s.selectedIds)
  const updateElement = useEditorStore((s) => s.updateElement)

  const selectedElements = Array.from(selectedIds).map((id) => elements[id]).filter(Boolean)

  if (selectedElements.length === 0) {
    return (
      <aside className="properties-panel">
        <div className="palette-header">Properties</div>
        <p className="props-empty">Select an element to edit its properties</p>
      </aside>
    )
  }

  if (selectedElements.length > 1) {
    return (
      <aside className="properties-panel">
        <div className="palette-header">Properties</div>
        <p className="props-empty">{selectedElements.length} elements selected</p>
      </aside>
    )
  }

  const el = selectedElements[0]

  const handleChange = (field: string, value: number | string) => {
    updateElement(el.id, { [field]: value })
  }

  const handleStyleChange = (field: string, value: string | number) => {
    updateElement(el.id, { style: { ...el.style, [field]: value } })
  }

  return (
    <aside className="properties-panel">
      <div className="palette-header">Properties</div>
      <div className="props-section">
        <div className="props-label">Type</div>
        <div className="props-value">{el.type}</div>
      </div>
      <div className="props-section">
        <div className="props-label">Position</div>
        <div className="props-row">
          <label className="props-field">
            <span>X</span>
            <input type="number" className="props-input" value={Math.round(el.x)}
              onChange={(e) => handleChange('x', Number(e.target.value))} />
          </label>
          <label className="props-field">
            <span>Y</span>
            <input type="number" className="props-input" value={Math.round(el.y)}
              onChange={(e) => handleChange('y', Number(e.target.value))} />
          </label>
        </div>
      </div>
      <div className="props-section">
        <div className="props-label">Size</div>
        <div className="props-row">
          <label className="props-field">
            <span>W</span>
            <input type="number" className="props-input" value={Math.round(el.width)}
              onChange={(e) => handleChange('width', Number(e.target.value))} />
          </label>
          <label className="props-field">
            <span>H</span>
            <input type="number" className="props-input" value={Math.round(el.height)}
              onChange={(e) => handleChange('height', Number(e.target.value))} />
          </label>
        </div>
      </div>
      <div className="props-section">
        <div className="props-label">Rotation</div>
        <input type="number" className="props-input" value={Math.round(el.rotation)}
          onChange={(e) => handleChange('rotation', Number(e.target.value))} />
      </div>
      <div className="props-section">
        <div className="props-label">Opacity</div>
        <input type="range" min={0} max={1} step={0.01} value={el.opacity}
          onChange={(e) => handleChange('opacity', Number(e.target.value))} className="props-range" />
      </div>
      <div className="props-section">
        <div className="props-label">Style</div>
        <div className="props-row">
          <label className="props-field">
            <span>Fill</span>
            <input type="color" className="props-color"
              value={el.style.fill === 'transparent' ? '#000000' : el.style.fill}
              onChange={(e) => handleStyleChange('fill', e.target.value)} />
          </label>
          <label className="props-field">
            <span>Stroke</span>
            <input type="color" className="props-color"
              value={el.style.stroke === 'transparent' ? '#000000' : el.style.stroke}
              onChange={(e) => handleStyleChange('stroke', e.target.value)} />
          </label>
        </div>
      </div>
    </aside>
  )
}
