import { describe, it, expect } from 'vitest'
import * as Y from 'yjs'
import {
  elementToYMap,
  yMapToElement,
  applyLocalChange,
  hydrateStoreFromYDoc,
  setupYjsObserver,
  addElementToYDoc,
  removeElementsFromYDoc,
} from '../../collaboration/yjs-store-sync'
import type { BaseElement } from '../../types/elements'

function makeElement(id: string, overrides: Partial<BaseElement> = {}): BaseElement {
  return {
    id, type: 'rect', x: 100, y: 200, width: 150, height: 80,
    rotation: 0, opacity: 1, locked: false, visible: true, zIndex: 0,
    style: { fill: '#f8f9fa', stroke: '#495057', strokeWidth: 1.5 },
    metadata: {},
    ...overrides,
  }
}

describe('elementToYMap + yMapToElement (round-trip via doc)', () => {
  it('converts a BaseElement to Y.Map and back with all fields', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>
    const el = makeElement('test-1', { x: 50, metadata: { text: 'Hello' } })
    // Add to doc so Y.Map is integrated
    addElementToYDoc(ydoc, yElements, el)
    const ymap = yElements.get('test-1') as Y.Map<unknown>
    expect(ymap.get('id')).toBe('test-1')
    expect(ymap.get('type')).toBe('rect')
    expect(ymap.get('x')).toBe(50)
    expect(ymap.get('metadata')).toEqual({ text: 'Hello' })

    // Round-trip back
    const result = yMapToElement(ymap)
    expect(result.id).toBe('test-1')
    expect(result.type).toBe('rect')
    expect(result.x).toBe(50)
    expect(result.style).toEqual({ fill: '#f8f9fa', stroke: '#495057', strokeWidth: 1.5 })
  })
})

describe('applyLocalChange', () => {
  it('updates specific fields on an existing Y.Map element', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>
    const el = makeElement('test-3')
    yElements.set('test-3', elementToYMap(ydoc, el))
    applyLocalChange(yElements, 'test-3', { x: 300, y: 400 })
    const ymap = yElements.get('test-3') as Y.Map<unknown>
    expect(ymap.get('x')).toBe(300)
    expect(ymap.get('y')).toBe(400)
    expect(ymap.get('width')).toBe(150)
  })
})

describe('addElementToYDoc', () => {
  it('adds an element to the Y.Doc', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>
    const el = makeElement('add-1')
    addElementToYDoc(ydoc, yElements, el)
    expect(yElements.has('add-1')).toBe(true)
    expect((yElements.get('add-1') as Y.Map<unknown>).get('type')).toBe('rect')
  })
})

describe('removeElementsFromYDoc', () => {
  it('removes elements from the Y.Doc', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>
    addElementToYDoc(ydoc, yElements, makeElement('rm-1'))
    addElementToYDoc(ydoc, yElements, makeElement('rm-2'))
    removeElementsFromYDoc(yElements, ['rm-1'])
    expect(yElements.has('rm-1')).toBe(false)
    expect(yElements.has('rm-2')).toBe(true)
  })
})

describe('hydrateStoreFromYDoc', () => {
  it('converts all Y.Map elements to a Record', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>
    addElementToYDoc(ydoc, yElements, makeElement('a'))
    addElementToYDoc(ydoc, yElements, makeElement('b', { type: 'circle' }))
    const result = hydrateStoreFromYDoc(yElements)
    expect(Object.keys(result)).toContain('a')
    expect(Object.keys(result)).toContain('b')
    expect(result['a'].type).toBe('rect')
    expect(result['b'].type).toBe('circle')
  })
})

describe('setupYjsObserver', () => {
  it('calls the callback when elements are added', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>
    const updates: Record<string, any>[] = []
    setupYjsObserver(yElements, (elements) => { updates.push({ ...elements }) })
    ydoc.transact(() => { addElementToYDoc(ydoc, yElements, makeElement('new-el')) })
    expect(updates.length).toBe(1)
    expect(updates[0]['new-el']).toBeDefined()
  })

  it('calls the callback when elements are removed', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>
    addElementToYDoc(ydoc, yElements, makeElement('del-el'))
    const updates: Record<string, any>[] = []
    setupYjsObserver(yElements, (elements) => { updates.push({ ...elements }) })
    ydoc.transact(() => { yElements.delete('del-el') })
    expect(updates.length).toBe(1)
    expect(updates[0]['del-el']).toBeUndefined()
  })
})
