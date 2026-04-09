import type { BaseElement, Point } from '../types/elements'

export interface Viewport {
  x: number
  y: number
  zoom: number
}

const MIN_ZOOM = 0.1
const MAX_ZOOM = 10

export function screenToCanvas(screenPoint: Point, viewport: Viewport): Point {
  return {
    x: (screenPoint.x - viewport.x) / viewport.zoom,
    y: (screenPoint.y - viewport.y) / viewport.zoom,
  }
}

export function canvasToScreen(canvasPoint: Point, viewport: Viewport): Point {
  return {
    x: canvasPoint.x * viewport.zoom + viewport.x,
    y: canvasPoint.y * viewport.zoom + viewport.y,
  }
}

export function zoomAtPoint(viewport: Viewport, screenPoint: Point, newZoom: number): Viewport {
  const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom))
  const canvasPoint = screenToCanvas(screenPoint, viewport)
  return {
    x: screenPoint.x - canvasPoint.x * clampedZoom,
    y: screenPoint.y - canvasPoint.y * clampedZoom,
    zoom: clampedZoom,
  }
}

export function fitToElements(elements: Record<string, BaseElement>, stageWidth: number, stageHeight: number, padding: number): Viewport {
  const els = Object.values(elements).filter((el) => el.visible)
  if (els.length === 0) return { x: 0, y: 0, zoom: 1 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const el of els) {
    minX = Math.min(minX, el.x)
    minY = Math.min(minY, el.y)
    maxX = Math.max(maxX, el.x + el.width)
    maxY = Math.max(maxY, el.y + el.height)
  }
  const contentWidth = maxX - minX
  const contentHeight = maxY - minY
  const availableWidth = stageWidth - padding * 2
  const availableHeight = stageHeight - padding * 2
  const zoom = Math.min(1, availableWidth / contentWidth, availableHeight / contentHeight)
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  return {
    x: stageWidth / 2 - centerX * zoom,
    y: stageHeight / 2 - centerY * zoom,
    zoom,
  }
}
