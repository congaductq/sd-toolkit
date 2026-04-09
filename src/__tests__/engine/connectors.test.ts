import { describe, it, expect } from 'vitest'
import { getAnchorPosition, computeOrthogonalPath, computeStraightPath, computeCurvedPath } from '../../engine/connectors'
import type { BaseElement } from '../../types/elements'

function makeElement(id: string, x: number, y: number, w: number, h: number): BaseElement {
  return {
    id, type: 'rect', x, y, width: w, height: h,
    rotation: 0, opacity: 1, locked: false, visible: true, zIndex: 0,
    style: { fill: '#000', stroke: '#000', strokeWidth: 1 }, metadata: {},
  }
}

describe('getAnchorPosition', () => {
  const el = makeElement('a', 100, 200, 80, 60)

  it('returns top center', () => {
    expect(getAnchorPosition(el, 'top')).toEqual({ x: 140, y: 200 })
  })
  it('returns bottom center', () => {
    expect(getAnchorPosition(el, 'bottom')).toEqual({ x: 140, y: 260 })
  })
  it('returns left center', () => {
    expect(getAnchorPosition(el, 'left')).toEqual({ x: 100, y: 230 })
  })
  it('returns right center', () => {
    expect(getAnchorPosition(el, 'right')).toEqual({ x: 180, y: 230 })
  })
  it('returns element center', () => {
    expect(getAnchorPosition(el, 'center')).toEqual({ x: 140, y: 230 })
  })
})

describe('computeStraightPath', () => {
  it('returns two-point path from source to target', () => {
    const source = makeElement('a', 0, 0, 100, 80)
    const target = makeElement('b', 300, 200, 100, 80)
    const path = computeStraightPath(source, 'right', target, 'left')
    expect(path).toEqual([{ x: 100, y: 40 }, { x: 300, y: 240 }])
  })
})

describe('computeOrthogonalPath', () => {
  it('returns an orthogonal path with midpoint routing', () => {
    const source = makeElement('a', 0, 0, 100, 80)
    const target = makeElement('b', 300, 0, 100, 80)
    const path = computeOrthogonalPath(source, 'right', target, 'left')
    expect(path.length).toBeGreaterThanOrEqual(2)
    expect(path[0]).toEqual({ x: 100, y: 40 })
    expect(path[path.length - 1]).toEqual({ x: 300, y: 40 })
    for (let i = 1; i < path.length; i++) {
      const dx = path[i].x - path[i - 1].x
      const dy = path[i].y - path[i - 1].y
      expect(dx === 0 || dy === 0).toBe(true)
    }
  })
})

describe('computeCurvedPath', () => {
  it('returns control points for a bezier curve', () => {
    const source = makeElement('a', 0, 0, 100, 80)
    const target = makeElement('b', 300, 200, 100, 80)
    const path = computeCurvedPath(source, 'right', target, 'left')
    expect(path.length).toBe(4)
    expect(path[0]).toEqual({ x: 100, y: 40 })
    expect(path[3]).toEqual({ x: 300, y: 240 })
  })
})
