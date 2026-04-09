import { describe, it, expect } from 'vitest'
import { screenToCanvas, canvasToScreen, zoomAtPoint, fitToElements } from '../../engine/viewport'
import type { BaseElement } from '../../types/elements'

function makeElement(id: string, x: number, y: number, w: number, h: number): BaseElement {
  return {
    id, type: 'rect', x, y, width: w, height: h,
    rotation: 0, opacity: 1, locked: false, visible: true, zIndex: 0,
    style: { fill: '#000', stroke: '#000', strokeWidth: 1 }, metadata: {},
  }
}

describe('screenToCanvas', () => {
  it('converts screen coordinates to canvas coordinates', () => {
    const result = screenToCanvas({ x: 150, y: 100 }, { x: 50, y: 50, zoom: 1 })
    expect(result).toEqual({ x: 100, y: 50 })
  })
  it('accounts for zoom', () => {
    const result = screenToCanvas({ x: 100, y: 100 }, { x: 0, y: 0, zoom: 2 })
    expect(result).toEqual({ x: 50, y: 50 })
  })
})

describe('canvasToScreen', () => {
  it('converts canvas coordinates to screen coordinates', () => {
    const result = canvasToScreen({ x: 100, y: 50 }, { x: 50, y: 50, zoom: 1 })
    expect(result).toEqual({ x: 150, y: 100 })
  })
})

describe('zoomAtPoint', () => {
  it('zooms in while keeping the point stationary', () => {
    const viewport = { x: 0, y: 0, zoom: 1 }
    const newViewport = zoomAtPoint(viewport, { x: 200, y: 200 }, 1.1)
    expect(newViewport.zoom).toBeCloseTo(1.1)
    const canvasBefore = screenToCanvas({ x: 200, y: 200 }, viewport)
    const canvasAfter = screenToCanvas({ x: 200, y: 200 }, newViewport)
    expect(canvasAfter.x).toBeCloseTo(canvasBefore.x)
    expect(canvasAfter.y).toBeCloseTo(canvasBefore.y)
  })
  it('clamps zoom to min/max', () => {
    const viewport = { x: 0, y: 0, zoom: 1 }
    const tooSmall = zoomAtPoint(viewport, { x: 0, y: 0 }, 0.005)
    expect(tooSmall.zoom).toBeGreaterThanOrEqual(0.1)
    const tooBig = zoomAtPoint(viewport, { x: 0, y: 0 }, 100)
    expect(tooBig.zoom).toBeLessThanOrEqual(10)
  })
})

describe('fitToElements', () => {
  it('computes viewport to fit all elements with padding', () => {
    const elements: Record<string, BaseElement> = {
      a: makeElement('a', 100, 100, 200, 200),
      b: makeElement('b', 500, 500, 100, 100),
    }
    const vp = fitToElements(elements, 800, 600, 40)
    expect(vp.zoom).toBeGreaterThan(0)
    expect(vp.zoom).toBeLessThanOrEqual(1)
  })
  it('returns default viewport when no elements', () => {
    const vp = fitToElements({}, 800, 600, 40)
    expect(vp).toEqual({ x: 0, y: 0, zoom: 1 })
  })
})
