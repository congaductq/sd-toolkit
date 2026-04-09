import { describe, it, expect, beforeEach } from 'vitest'
import { createEditorStore, type EditorStore } from '../../stores/editor-store'
import type { StoreApi } from 'zustand'

let store: StoreApi<EditorStore>

beforeEach(() => {
  store = createEditorStore()
})

describe('addElement', () => {
  it('adds an element to the store', () => {
    const { addElement } = store.getState()
    addElement({ x: 10, y: 20, type: 'rect' })
    const elements = store.getState().elements
    const ids = Object.keys(elements)
    expect(ids.length).toBe(1)
    expect(elements[ids[0]].type).toBe('rect')
    expect(elements[ids[0]].x).toBe(10)
  })
})

describe('removeElements', () => {
  it('removes elements by ids', () => {
    const { addElement } = store.getState()
    addElement({ x: 0, y: 0, type: 'rect' })
    addElement({ x: 50, y: 50, type: 'circle' })
    const ids = Object.keys(store.getState().elements)
    store.getState().removeElements([ids[0]])
    expect(Object.keys(store.getState().elements).length).toBe(1)
  })
})

describe('updateElement', () => {
  it('updates an element property', () => {
    const { addElement } = store.getState()
    addElement({ x: 10, y: 20, type: 'rect' })
    const id = Object.keys(store.getState().elements)[0]
    store.getState().updateElement(id, { x: 100 })
    expect(store.getState().elements[id].x).toBe(100)
  })
})

describe('selection', () => {
  it('selects a single element', () => {
    const { addElement } = store.getState()
    addElement({ x: 0, y: 0, type: 'rect' })
    const id = Object.keys(store.getState().elements)[0]
    store.getState().select([id])
    expect(store.getState().selectedIds).toEqual(new Set([id]))
  })

  it('toggleSelect adds/removes from selection', () => {
    const { addElement } = store.getState()
    addElement({ x: 0, y: 0, type: 'rect' })
    addElement({ x: 50, y: 50, type: 'rect' })
    const ids = Object.keys(store.getState().elements)
    store.getState().select([ids[0]])
    store.getState().toggleSelect(ids[1])
    expect(store.getState().selectedIds.size).toBe(2)
    store.getState().toggleSelect(ids[0])
    expect(store.getState().selectedIds.size).toBe(1)
    expect(store.getState().selectedIds.has(ids[1])).toBe(true)
  })

  it('clearSelection clears all', () => {
    const { addElement } = store.getState()
    addElement({ x: 0, y: 0, type: 'rect' })
    const id = Object.keys(store.getState().elements)[0]
    store.getState().select([id])
    store.getState().clearSelection()
    expect(store.getState().selectedIds.size).toBe(0)
  })

  it('selectAll selects all visible elements', () => {
    const { addElement } = store.getState()
    addElement({ x: 0, y: 0, type: 'rect' })
    addElement({ x: 50, y: 50, type: 'rect' })
    store.getState().selectAll()
    expect(store.getState().selectedIds.size).toBe(2)
  })
})

describe('viewport', () => {
  it('setViewport updates viewport', () => {
    store.getState().setViewport({ x: 100, y: 200, zoom: 2 })
    expect(store.getState().viewport).toEqual({ x: 100, y: 200, zoom: 2 })
  })
})

describe('activeTool', () => {
  it('setActiveTool changes the active tool', () => {
    store.getState().setActiveTool('pan')
    expect(store.getState().activeTool).toBe('pan')
  })
})

describe('undo/redo', () => {
  it('undo reverses addElement', () => {
    store.getState().addElement({ x: 10, y: 20, type: 'rect' })
    expect(Object.keys(store.getState().elements).length).toBe(1)
    store.getState().undo()
    expect(Object.keys(store.getState().elements).length).toBe(0)
  })

  it('redo re-applies addElement', () => {
    store.getState().addElement({ x: 10, y: 20, type: 'rect' })
    store.getState().undo()
    store.getState().redo()
    expect(Object.keys(store.getState().elements).length).toBe(1)
  })
})

describe('duplicateSelected', () => {
  it('duplicates selected elements with offset', () => {
    store.getState().addElement({ x: 10, y: 20, type: 'rect' })
    const id = Object.keys(store.getState().elements)[0]
    store.getState().select([id])
    store.getState().duplicateSelected()
    const elements = store.getState().elements
    expect(Object.keys(elements).length).toBe(2)
    const newEl = Object.values(elements).find((el) => el.id !== id)!
    expect(newEl.x).toBe(20)
    expect(newEl.y).toBe(30)
  })
})

describe('grid', () => {
  it('toggleGrid toggles grid state', () => {
    const initial = store.getState().gridEnabled
    store.getState().toggleGrid()
    expect(store.getState().gridEnabled).toBe(!initial)
  })

  it('toggleSnap toggles snap state', () => {
    const initial = store.getState().snapEnabled
    store.getState().toggleSnap()
    expect(store.getState().snapEnabled).toBe(!initial)
  })
})
