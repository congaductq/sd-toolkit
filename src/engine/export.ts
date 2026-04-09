import Konva from 'konva'
import { jsPDF } from 'jspdf'

export type ExportFormat = 'png' | 'svg' | 'pdf'
export type ExportScale = 1 | 2 | 3
export type PdfPageSize = 'a4' | 'a3' | 'letter'

const PDF_SIZES: Record<PdfPageSize, [number, number]> = {
  a4: [210, 297],
  a3: [297, 420],
  letter: [215.9, 279.4],
}

export function exportToPng(stage: Konva.Stage, scale: ExportScale = 2): void {
  const uri = stage.toDataURL({ pixelRatio: scale })
  downloadDataUrl(uri, `diagram-${Date.now()}.png`)
}

export function exportToSvg(stage: Konva.Stage): void {
  const width = stage.width()
  const height = stage.height()
  const dataUrl = stage.toDataURL({ pixelRatio: 2 })
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <image xlink:href="${dataUrl}" width="${width}" height="${height}"/>
</svg>`
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  downloadBlob(blob, `diagram-${Date.now()}.svg`)
}

export function exportToPdf(stage: Konva.Stage, pageSize: PdfPageSize = 'a4', scale: ExportScale = 2): void {
  const [pdfW, pdfH] = PDF_SIZES[pageSize]
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [pdfH, pdfW] })
  const dataUrl = stage.toDataURL({ pixelRatio: scale, mimeType: 'image/png' })
  const imgWidth = pdfH - 20
  const imgHeight = (stage.height() / stage.width()) * imgWidth
  pdf.addImage(dataUrl, 'PNG', 10, 10, imgWidth, Math.min(imgHeight, pdfW - 20))
  pdf.save(`diagram-${Date.now()}.pdf`)
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a')
  link.download = filename
  link.href = dataUrl
  link.click()
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  link.click()
  URL.revokeObjectURL(url)
}
