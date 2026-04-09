import { describe, it, expect } from 'vitest'
import { getElementAtPoint, getElementsInRect, computeBoundingBox } from '../../engine/selection'
import type { BaseElement } from '../../types/elements'

function makeElement(id: string, x: number, y: number, w: number, h: number): BaseElement {
  return {
    id, type: 'rect', x, y, width: w, height: h,
    rotation: 0, opacity: 1, locked: false, visible: true, zIndex: 0,
    style: { fill: '#000', stroke: '#000', strokeWidth: 1 }, metadata: {},
  }
}

describe('getElementAtPoint', () => {
  const elements: Record<string, BaseElement> = {
    a: makeElement('a', 0, 0, 100, 100),
    b: makeElement('b', 50, 50, 100, 100),
    c: { ...makeElement('c', 200, 200, 50, 50), locked: true },
  }

  it('returns the element under the point', () => {
    expect(getElementAtPoint(elements, { x: 10, y: 10 })).toBe('a')
  })

  it('returns topmost element when overlapping (highest zIndex)', () => {
    const els = {
      a: { ...makeElement('a', 0, 0, 100, 100), zIndex: 0 },
      b: { ...makeElement('b', 0, 0, 100, 100), zIndex: 1 },
    }
    expect(getElementAtPoint(els, { x: 10, y: 10 })).toBe('b')
  })

  it('returns null when no element at point', () => {
    expect(getElementAtPoint(elements, { x: 500, y: 500 })).toBeNull()
  })

  it('skips invisible elements', () => {
    const els = { a: { ...makeElement('a', 0, 0, 100, 100), visible: false } }
    expect(getElementAtPoint(els, { x: 10, y: 10 })).toBeNull()
  })

  it('skips locked elements when ignoreLocked is true', () => {
    expect(getElementAtPoint(elements, { x: 210, y: 210 }, true)).toBeNull()
  })
})

describe('getElementsInRect', () => {
  const elements: Record<string, BaseElement> = {
    a: makeElement('a', 10, 10, 50, 50),
    b: makeElement('b', 200, 200, 50, 50),
    c: makeElement('c', 30, 30, 20, 20),
  }

  it('returns elements fully inside the selection rect', () => {
    const result = getElementsInRect(elements, { x: 0, y: 0 }, { x: 100, y: 100 })
    expect(result).toContain('a')
    expect(result).toContain('c')
    expect(result).not.toContain('b')
  })

  it('returns empty array when nothing in rect', () => {
    const result = getElementsInRect(elements, { x: 300, y: 300 }, { x: 400, y: 400 })
    expect(result).toEqual([])
  })
})

describe('computeBoundingBox', () => {
  it('computes bounding box for a set of elements', () => {
    const elements: Record<string, BaseElement> = {
      a: makeElement('a', 10, 20, 50, 50),
      b: makeElement('b', 100, 100, 30, 30),
    }
    const box = computeBoundingBox(elements, ['a', 'b'])
    expect(box).toEqual({ x: 10, y: 20, width: 120, height: 110 })
  })

  it('returns null for empty selection', () => {
    expect(computeBoundingBox({}, [])).toBeNull()
  })
})
