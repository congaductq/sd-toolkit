import { describe, it, expect } from 'vitest'
import {
  createRect,
  createCircle,
  createTextElement,
  createLine,
  createConnector,
  createGroup,
  type BaseElement,
  type Connector,
  type Group,
} from '../../types/elements'

describe('element factory functions', () => {
  it('createRect returns a rect element with defaults', () => {
    const rect = createRect({ x: 10, y: 20 })
    expect(rect.type).toBe('rect')
    expect(rect.x).toBe(10)
    expect(rect.y).toBe(20)
    expect(rect.width).toBe(100)
    expect(rect.height).toBe(80)
    expect(rect.rotation).toBe(0)
    expect(rect.opacity).toBe(1)
    expect(rect.locked).toBe(false)
    expect(rect.visible).toBe(true)
    expect(rect.id).toBeTruthy()
    expect(rect.style.fill).toBeTruthy()
    expect(rect.style.stroke).toBeTruthy()
  })

  it('createRect accepts overrides', () => {
    const rect = createRect({ x: 0, y: 0, width: 200, height: 150, style: { fill: '#ff0000', stroke: '#000', strokeWidth: 2 } })
    expect(rect.width).toBe(200)
    expect(rect.height).toBe(150)
    expect(rect.style.fill).toBe('#ff0000')
  })

  it('createCircle returns a circle element', () => {
    const circle = createCircle({ x: 50, y: 50 })
    expect(circle.type).toBe('circle')
    expect(circle.width).toBe(100)
    expect(circle.height).toBe(100)
  })

  it('createTextElement returns a text element', () => {
    const text = createTextElement({ x: 0, y: 0, metadata: { text: 'Hello' } })
    expect(text.type).toBe('text')
    expect(text.metadata.text).toBe('Hello')
  })

  it('createLine returns a line element', () => {
    const line = createLine({ x: 0, y: 0, metadata: { points: [0, 0, 100, 100] } })
    expect(line.type).toBe('line')
    expect(line.metadata.points).toEqual([0, 0, 100, 100])
  })

  it('createConnector returns a connector element', () => {
    const conn = createConnector({
      x: 0,
      y: 0,
      sourceId: 'a',
      targetId: 'b',
      sourceAnchor: 'right',
      targetAnchor: 'left',
    })
    expect(conn.type).toBe('connector')
    expect(conn.sourceId).toBe('a')
    expect(conn.targetId).toBe('b')
    expect(conn.routingMode).toBe('orthogonal')
    expect(conn.waypoints).toEqual([])
  })

  it('createGroup returns a group element', () => {
    const group = createGroup({ x: 0, y: 0, childIds: ['a', 'b'] })
    expect(group.type).toBe('group')
    expect(group.childIds).toEqual(['a', 'b'])
  })

  it('all factory functions generate unique UUIDs', () => {
    const a = createRect({ x: 0, y: 0 })
    const b = createRect({ x: 0, y: 0 })
    expect(a.id).not.toBe(b.id)
  })
})
