import { useState } from 'react'
import type { ExportFormat, ExportScale, PdfPageSize } from '../../engine/export'

interface ExportDialogProps {
  open: boolean
  onClose: () => void
  onExport: (format: ExportFormat, scale: ExportScale, pageSize: PdfPageSize) => void
}

export function ExportDialog({ open, onClose, onExport }: ExportDialogProps) {
  const [format, setFormat] = useState<ExportFormat>('png')
  const [scale, setScale] = useState<ExportScale>(2)
  const [pageSize, setPageSize] = useState<PdfPageSize>('a4')

  if (!open) return null

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <h3>Export Diagram</h3>
          <button className="dialog-close" onClick={onClose}>x</button>
        </div>
        <div className="dialog-body">
          <div className="props-section">
            <div className="props-label">Format</div>
            <div className="export-options">
              {(['png', 'svg', 'pdf'] as ExportFormat[]).map((f) => (
                <button key={f} className={`toolbar-btn ${format === f ? 'active' : ''}`}
                  onClick={() => setFormat(f)}>{f.toUpperCase()}</button>
              ))}
            </div>
          </div>
          {format !== 'svg' && (
            <div className="props-section">
              <div className="props-label">Scale</div>
              <div className="export-options">
                {([1, 2, 3] as ExportScale[]).map((s) => (
                  <button key={s} className={`toolbar-btn ${scale === s ? 'active' : ''}`}
                    onClick={() => setScale(s)}>{s}x</button>
                ))}
              </div>
            </div>
          )}
          {format === 'pdf' && (
            <div className="props-section">
              <div className="props-label">Page Size</div>
              <div className="export-options">
                {(['a4', 'a3', 'letter'] as PdfPageSize[]).map((ps) => (
                  <button key={ps} className={`toolbar-btn ${pageSize === ps ? 'active' : ''}`}
                    onClick={() => setPageSize(ps)}>{ps.toUpperCase()}</button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="dialog-footer">
          <button className="toolbar-btn" onClick={onClose}>Cancel</button>
          <button className="toolbar-btn active" onClick={() => { onExport(format, scale, pageSize); onClose() }}>Export</button>
        </div>
      </div>
    </div>
  )
}
