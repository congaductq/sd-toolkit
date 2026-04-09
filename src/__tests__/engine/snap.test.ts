import { describe, it, expect } from 'vitest'
import { snapToGrid, findAlignmentGuides, type AlignmentGuide } from '../../engine/snap'
import type { BaseElement } from '../../types/elements'

function makeElement(id: string, x: number, y: number, w: number, h: number): BaseElement {
  return {
    id, type: 'rect', x, y, width: w, height: h,
    rotation: 0, opacity: 1, locked: false, visible: true, zIndex: 0,
    style: { fill: '#000', stroke: '#000', strokeWidth: 1 }, metadata: {},
  }
}

describe('snapToGrid', () => {
  it('snaps coordinates to nearest grid point', () => {
    expect(snapToGrid(13, 10)).toBe(10)
    expect(snapToGrid(17, 10)).toBe(20)
    expect(snapToGrid(15, 10)).toBe(20)
    expect(snapToGrid(0, 10)).toBe(0)
  })

  it('works with different grid sizes', () => {
    expect(snapToGrid(7, 5)).toBe(5)
    expect(snapToGrid(23, 20)).toBe(20)
  })
})

describe('findAlignmentGuides', () => {
  const others: Record<string, BaseElement> = {
    b: makeElement('b', 200, 100, 100, 80),
    c: makeElement('c', 50, 300, 120, 60),
  }

  it('finds vertical center alignment', () => {
    const moving = makeElement('a', 200, 0, 100, 80)
    const guides = findAlignmentGuides(moving, others, 5)
    const centerGuide = guides.find((g) => g.type === 'vertical' && g.position === 250)
    expect(centerGuide).toBeTruthy()
  })

  it('finds horizontal top alignment', () => {
    const moving = makeElement('a', 0, 100, 80, 60)
    const guides = findAlignmentGuides(moving, others, 5)
    const topGuide = guides.find((g) => g.type === 'horizontal' && g.position === 100)
    expect(topGuide).toBeTruthy()
  })

  it('returns empty when nothing aligns within threshold', () => {
    const moving = makeElement('a', 500, 500, 50, 50)
    const guides = findAlignmentGuides(moving, others, 5)
    expect(guides).toEqual([])
  })

  it('returns snapped position in guide', () => {
    const moving = makeElement('a', 198, 0, 100, 80)
    const guides = findAlignmentGuides(moving, others, 5)
    const leftGuide = guides.find((g) => g.type === 'vertical' && g.position === 200)
    expect(leftGuide).toBeTruthy()
    expect(leftGuide!.snapTo).toBe(200)
  })
})
