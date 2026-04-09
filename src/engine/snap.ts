import type { BaseElement } from '../types/elements'

export interface AlignmentGuide {
  type: 'horizontal' | 'vertical'
  position: number
  snapTo: number
}

export function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize
}

export function findAlignmentGuides(
  moving: BaseElement,
  others: Record<string, BaseElement>,
  threshold: number,
): AlignmentGuide[] {
  const guides: AlignmentGuide[] = []
  const movingLeft = moving.x
  const movingRight = moving.x + moving.width
  const movingCenterX = moving.x + moving.width / 2
  const movingTop = moving.y
  const movingBottom = moving.y + moving.height
  const movingCenterY = moving.y + moving.height / 2

  for (const other of Object.values(others)) {
    if (other.id === moving.id || !other.visible) continue
    const otherLeft = other.x
    const otherRight = other.x + other.width
    const otherCenterX = other.x + other.width / 2
    const otherTop = other.y
    const otherBottom = other.y + other.height
    const otherCenterY = other.y + other.height / 2

    const verticalChecks = [
      { movingVal: movingLeft, otherVal: otherLeft, snapTo: otherLeft },
      { movingVal: movingLeft, otherVal: otherRight, snapTo: otherRight },
      { movingVal: movingRight, otherVal: otherLeft, snapTo: otherLeft - moving.width },
      { movingVal: movingRight, otherVal: otherRight, snapTo: otherRight - moving.width },
      { movingVal: movingCenterX, otherVal: otherCenterX, snapTo: otherCenterX - moving.width / 2 },
    ]
    for (const check of verticalChecks) {
      if (Math.abs(check.movingVal - check.otherVal) <= threshold) {
        guides.push({ type: 'vertical', position: check.otherVal, snapTo: check.snapTo })
      }
    }

    const horizontalChecks = [
      { movingVal: movingTop, otherVal: otherTop, snapTo: otherTop },
      { movingVal: movingTop, otherVal: otherBottom, snapTo: otherBottom },
      { movingVal: movingBottom, otherVal: otherTop, snapTo: otherTop - moving.height },
      { movingVal: movingBottom, otherVal: otherBottom, snapTo: otherBottom - moving.height },
      { movingVal: movingCenterY, otherVal: otherCenterY, snapTo: otherCenterY - moving.height / 2 },
    ]
    for (const check of horizontalChecks) {
      if (Math.abs(check.movingVal - check.otherVal) <= threshold) {
        guides.push({ type: 'horizontal', position: check.otherVal, snapTo: check.snapTo })
      }
    }
  }
  return guides
}
