import { describe, it, expect } from 'vitest'
import { generateWobblyRect, generateWobblyEllipse, generateWobblyLine, getSketchFont, getCleanFont } from '../../engine/sketch-renderer'

describe('generateWobblyRect', () => {
  it('returns points forming a rough rectangle', () => {
    const points = generateWobblyRect(0, 0, 100, 80, 12345)
    expect(points.length).toBeGreaterThanOrEqual(8)
    expect(Math.abs(points[0])).toBeLessThan(3)
    expect(Math.abs(points[1])).toBeLessThan(3)
  })
  it('produces different results with different seeds', () => {
    const a = generateWobblyRect(0, 0, 100, 80, 111)
    const b = generateWobblyRect(0, 0, 100, 80, 222)
    expect(a.some((val, i) => val !== b[i])).toBe(true)
  })
})

describe('generateWobblyEllipse', () => {
  it('returns points forming a rough ellipse', () => {
    const points = generateWobblyEllipse(50, 40, 100, 80, 12345)
    expect(points.length).toBeGreaterThanOrEqual(16)
  })
})

describe('generateWobblyLine', () => {
  it('returns points with slight wobble', () => {
    const points = generateWobblyLine(0, 0, 100, 100, 12345)
    expect(points.length).toBeGreaterThanOrEqual(4)
    expect(Math.abs(points[0])).toBeLessThan(2)
    expect(Math.abs(points[1])).toBeLessThan(2)
  })
})

describe('font helpers', () => {
  it('getSketchFont returns Caveat', () => { expect(getSketchFont()).toContain('Caveat') })
  it('getCleanFont returns Inter', () => { expect(getCleanFont()).toContain('Inter') })
})
