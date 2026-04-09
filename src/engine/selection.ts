import type { BaseElement, Point } from '../types/elements'

export function getElementAtPoint(
  elements: Record<string, BaseElement>,
  point: Point,
  ignoreLocked = false,
): string | null {
  const sorted = Object.values(elements)
    .filter((el) => el.visible && (!ignoreLocked || !el.locked))
    .sort((a, b) => b.zIndex - a.zIndex)

  for (const el of sorted) {
    if (point.x >= el.x && point.x <= el.x + el.width && point.y >= el.y && point.y <= el.y + el.height) {
      return el.id
    }
  }
  return null
}

export function getElementsInRect(
  elements: Record<string, BaseElement>,
  start: Point,
  end: Point,
): string[] {
  const minX = Math.min(start.x, end.x)
  const minY = Math.min(start.y, end.y)
  const maxX = Math.max(start.x, end.x)
  const maxY = Math.max(start.y, end.y)

  return Object.values(elements)
    .filter((el) => {
      if (!el.visible) return false
      return el.x >= minX && el.y >= minY && el.x + el.width <= maxX && el.y + el.height <= maxY
    })
    .map((el) => el.id)
}

export function computeBoundingBox(
  elements: Record<string, BaseElement>,
  ids: string[],
): { x: number; y: number; width: number; height: number } | null {
  if (ids.length === 0) return null
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const id of ids) {
    const el = elements[id]
    if (!el) continue
    minX = Math.min(minX, el.x)
    minY = Math.min(minY, el.y)
    maxX = Math.max(maxX, el.x + el.width)
    maxY = Math.max(maxY, el.y + el.height)
  }
  if (minX === Infinity) return null
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}
