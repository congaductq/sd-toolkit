import type { BaseElement, AnchorPoint, Point } from '../types/elements'

export function getAnchorPosition(element: BaseElement, anchor: AnchorPoint): Point {
  const { x, y, width, height } = element
  switch (anchor) {
    case 'top': return { x: x + width / 2, y }
    case 'bottom': return { x: x + width / 2, y: y + height }
    case 'left': return { x, y: y + height / 2 }
    case 'right': return { x: x + width, y: y + height / 2 }
    case 'center': return { x: x + width / 2, y: y + height / 2 }
  }
}

export function computeStraightPath(source: BaseElement, sourceAnchor: AnchorPoint, target: BaseElement, targetAnchor: AnchorPoint): Point[] {
  return [getAnchorPosition(source, sourceAnchor), getAnchorPosition(target, targetAnchor)]
}

export function computeOrthogonalPath(source: BaseElement, sourceAnchor: AnchorPoint, target: BaseElement, targetAnchor: AnchorPoint): Point[] {
  const start = getAnchorPosition(source, sourceAnchor)
  const end = getAnchorPosition(target, targetAnchor)
  const points: Point[] = [start]
  const isHorizontalStart = sourceAnchor === 'left' || sourceAnchor === 'right'
  const isHorizontalEnd = targetAnchor === 'left' || targetAnchor === 'right'

  if (isHorizontalStart && isHorizontalEnd) {
    const midX = (start.x + end.x) / 2
    points.push({ x: midX, y: start.y })
    points.push({ x: midX, y: end.y })
  } else if (!isHorizontalStart && !isHorizontalEnd) {
    const midY = (start.y + end.y) / 2
    points.push({ x: start.x, y: midY })
    points.push({ x: end.x, y: midY })
  } else if (isHorizontalStart) {
    points.push({ x: end.x, y: start.y })
  } else {
    points.push({ x: start.x, y: end.y })
  }
  points.push(end)
  return points
}

export function computeCurvedPath(source: BaseElement, sourceAnchor: AnchorPoint, target: BaseElement, targetAnchor: AnchorPoint): Point[] {
  const start = getAnchorPosition(source, sourceAnchor)
  const end = getAnchorPosition(target, targetAnchor)
  const dx = end.x - start.x
  const dy = end.y - start.y
  const offset = Math.max(Math.abs(dx), Math.abs(dy)) * 0.4
  const isHorizontalStart = sourceAnchor === 'left' || sourceAnchor === 'right'
  const isHorizontalEnd = targetAnchor === 'left' || targetAnchor === 'right'
  const startDir = sourceAnchor === 'left' ? -1 : sourceAnchor === 'right' ? 1 : 0
  const endDir = targetAnchor === 'left' ? -1 : targetAnchor === 'right' ? 1 : 0
  const startDirY = sourceAnchor === 'top' ? -1 : sourceAnchor === 'bottom' ? 1 : 0
  const endDirY = targetAnchor === 'top' ? -1 : targetAnchor === 'bottom' ? 1 : 0

  const cp1: Point = {
    x: start.x + (isHorizontalStart ? startDir * offset : 0),
    y: start.y + (!isHorizontalStart ? startDirY * offset : 0),
  }
  const cp2: Point = {
    x: end.x + (isHorizontalEnd ? endDir * offset : 0),
    y: end.y + (!isHorizontalEnd ? endDirY * offset : 0),
  }
  return [start, cp1, cp2, end]
}
