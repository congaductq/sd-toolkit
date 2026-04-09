import { createStore } from 'zustand/vanilla'
import { v4 as uuidv4 } from 'uuid'
import { HistoryManager } from '../engine/history'
import { fitToElements } from '../engine/viewport'
import {
  createRect,
  createCircle,
  createTextElement,
  createLine,
  createConnector,
  type BaseElement,
  type DiagramElement,
  type ElementType,
  type ToolType,
  type AnchorPoint,
} from '../types/elements'

// --- Types ---

export interface Viewport {
  x: number
  y: number
  zoom: number
}

type AddElementOptions = {
  x: number
  y: number
  type: ElementType
  [key: string]: unknown
}

type AddConnectorOptions = {
  x: number
  y: number
  sourceId: string
  targetId: string
  sourceAnchor: AnchorPoint
  targetAnchor: AnchorPoint
  [key: string]: unknown
}

export interface EditorStore {
  // State
  elements: Record<string, DiagramElement>
  selectedIds: Set<string>
  viewport: Viewport
  activeTool: ToolType
  gridEnabled: boolean
  snapEnabled: boolean
  gridSize: number
  clipboard: DiagramElement[]
  canvasWidth: number
  canvasHeight: number

  // Element CRUD
  addElement: (opts: AddElementOptions) => string
  addConnector: (opts: AddConnectorOptions) => void
  removeElements: (ids: string[]) => void
  updateElement: (id: string, changes: Partial<DiagramElement>) => void

  // Selection
  select: (ids: string[]) => void
  toggleSelect: (id: string) => void
  clearSelection: () => void
  selectAll: () => void
  deleteSelected: () => void
  duplicateSelected: () => void

  // Clipboard
  copySelected: () => void
  cutSelected: () => void
  paste: () => void

  // Viewport
  setViewport: (viewport: Viewport) => void
  fitToScreen: () => void

  // Tool
  setActiveTool: (tool: ToolType) => void

  // Grid
  toggleGrid: () => void
  toggleSnap: () => void
  setGridSize: (size: number) => void

  // Canvas size
  setCanvasSize: (width: number, height: number) => void

  // Render mode
  renderMode: 'clean' | 'sketch'
  setRenderMode: (mode: 'clean' | 'sketch') => void

  // History
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
}

// --- Factory helper ---

function createElement(opts: AddElementOptions): DiagramElement {
  const { type, x, y, ...rest } = opts
  switch (type) {
    case 'rect':
      return createRect({ x, y, ...rest } as Partial<BaseElement> & { x: number; y: number })
    case 'circle':
      return createCircle({ x, y, ...rest } as Partial<BaseElement> & { x: number; y: number })
    case 'text':
      return createTextElement({ x, y, ...rest } as Partial<BaseElement> & { x: number; y: number })
    case 'line':
      return createLine({ x, y, ...rest } as Partial<BaseElement> & { x: number; y: number })
    default:
      return createRect({ x, y, ...rest } as Partial<BaseElement> & { x: number; y: number })
  }
}

// --- Store factory ---

export function createEditorStore() {
  const history = new HistoryManager()

  return createStore<EditorStore>((set, get) => ({
    // Initial state
    elements: {},
    selectedIds: new Set<string>(),
    viewport: { x: 0, y: 0, zoom: 1 },
    activeTool: 'select',
    gridEnabled: true,
    snapEnabled: true,
    gridSize: 20,
    clipboard: [],
    renderMode: 'clean',
    canvasWidth: 2000,
    canvasHeight: 1500,

    // Element CRUD
    addElement: (opts: AddElementOptions) => {
      const element = createElement(opts)
      history.execute({
        description: `Add ${opts.type}`,
        execute: () => {
          set((state) => ({
            elements: { ...state.elements, [element.id]: element },
          }))
        },
        undo: () => {
          set((state) => {
            const { [element.id]: _removed, ...rest } = state.elements
            return { elements: rest }
          })
        },
      })
      return element.id
    },

    addConnector: (opts: AddConnectorOptions) => {
      const { x, y, sourceId, targetId, sourceAnchor, targetAnchor, ...rest } = opts
      const connector = createConnector({
        x,
        y,
        sourceId,
        targetId,
        sourceAnchor,
        targetAnchor,
        ...rest,
      })
      history.execute({
        description: 'Add connector',
        execute: () => {
          set((state) => ({
            elements: { ...state.elements, [connector.id]: connector },
          }))
        },
        undo: () => {
          set((state) => {
            const { [connector.id]: _removed, ...rest } = state.elements
            return { elements: rest }
          })
        },
      })
    },

    removeElements: (ids: string[]) => {
      const snapshot = ids.reduce<Record<string, DiagramElement>>((acc, id) => {
        const el = get().elements[id]
        if (el) acc[id] = el
        return acc
      }, {})

      history.execute({
        description: 'Remove elements',
        execute: () => {
          set((state) => {
            const elements = { ...state.elements }
            ids.forEach((id) => delete elements[id])
            return { elements }
          })
        },
        undo: () => {
          set((state) => ({
            elements: { ...state.elements, ...snapshot },
          }))
        },
      })
    },

    updateElement: (id: string, changes: Partial<DiagramElement>) => {
      const previous = get().elements[id]
      if (!previous) return

      history.execute({
        description: 'Update element',
        execute: () => {
          set((state) => ({
            elements: {
              ...state.elements,
              [id]: { ...state.elements[id], ...changes },
            },
          }))
        },
        undo: () => {
          set((state) => ({
            elements: {
              ...state.elements,
              [id]: previous,
            },
          }))
        },
      })
    },

    // Selection (no history)
    select: (ids: string[]) => {
      set({ selectedIds: new Set(ids) })
    },

    toggleSelect: (id: string) => {
      set((state) => {
        const next = new Set(state.selectedIds)
        if (next.has(id)) {
          next.delete(id)
        } else {
          next.add(id)
        }
        return { selectedIds: next }
      })
    },

    clearSelection: () => {
      set({ selectedIds: new Set() })
    },

    selectAll: () => {
      const visibleIds = Object.values(get().elements)
        .filter((el) => el.visible)
        .map((el) => el.id)
      set({ selectedIds: new Set(visibleIds) })
    },

    deleteSelected: () => {
      const ids = [...get().selectedIds]
      if (ids.length === 0) return
      get().removeElements(ids)
      set({ selectedIds: new Set() })
    },

    duplicateSelected: () => {
      const { elements, selectedIds } = get()
      const selected = [...selectedIds].map((id) => elements[id]).filter(Boolean)
      if (selected.length === 0) return

      const duplicates = selected.map((el) => ({
        ...el,
        id: uuidv4(),
        x: el.x + 10,
        y: el.y + 10,
      }))

      history.execute({
        description: 'Duplicate elements',
        execute: () => {
          set((state) => {
            const newElements = { ...state.elements }
            duplicates.forEach((el) => {
              newElements[el.id] = el
            })
            return {
              elements: newElements,
              selectedIds: new Set(duplicates.map((el) => el.id)),
            }
          })
        },
        undo: () => {
          set((state) => {
            const elements = { ...state.elements }
            duplicates.forEach((el) => delete elements[el.id])
            return {
              elements,
              selectedIds: new Set(selected.map((el) => el.id)),
            }
          })
        },
      })
    },

    // Clipboard (no history for copy, history for cut/paste)
    copySelected: () => {
      const { elements, selectedIds } = get()
      const copied = [...selectedIds].map((id) => elements[id]).filter(Boolean)
      set({ clipboard: copied })
    },

    cutSelected: () => {
      const { elements, selectedIds } = get()
      const cut = [...selectedIds].map((id) => elements[id]).filter(Boolean)
      set({ clipboard: cut })
      const ids = [...selectedIds]
      get().removeElements(ids)
      set({ selectedIds: new Set() })
    },

    paste: () => {
      const { clipboard } = get()
      if (clipboard.length === 0) return

      const pasted = clipboard.map((el) => ({
        ...el,
        id: uuidv4(),
        x: el.x + 10,
        y: el.y + 10,
      }))

      history.execute({
        description: 'Paste elements',
        execute: () => {
          set((state) => {
            const newElements = { ...state.elements }
            pasted.forEach((el) => {
              newElements[el.id] = el
            })
            return {
              elements: newElements,
              selectedIds: new Set(pasted.map((el) => el.id)),
            }
          })
        },
        undo: () => {
          set((state) => {
            const elements = { ...state.elements }
            pasted.forEach((el) => delete elements[el.id])
            return { elements, selectedIds: new Set() }
          })
        },
      })
    },

    // Viewport (no history)
    setViewport: (viewport: Viewport) => {
      set({ viewport })
    },

    fitToScreen: () => {
      const state = get()
      const els = Object.values(state.elements).filter((el) => el.visible && el.type !== 'connector') as import('../types/elements').BaseElement[]
      if (els.length === 0) {
        set({ viewport: { x: 0, y: 0, zoom: 1 } })
        return
      }
      const stageW = state.canvasWidth
      const stageH = state.canvasHeight
      const vp = fitToElements(
        Object.fromEntries(els.map((el) => [el.id, el])),
        stageW,
        stageH,
        60,
      )
      set({ viewport: vp })
    },

    // Tool (no history)
    setActiveTool: (tool: ToolType) => {
      set({ activeTool: tool })
    },

    // Render mode (no history)
    setRenderMode: (mode) => set({ renderMode: mode }),

    // Grid (no history)
    toggleGrid: () => {
      set((state) => ({ gridEnabled: !state.gridEnabled }))
    },

    toggleSnap: () => {
      set((state) => ({ snapEnabled: !state.snapEnabled }))
    },

    setGridSize: (size: number) => {
      set({ gridSize: size })
    },

    // Canvas size (no history)
    setCanvasSize: (width: number, height: number) => {
      set({ canvasWidth: width, canvasHeight: height })
    },

    // History
    undo: () => {
      history.undo()
    },

    redo: () => {
      history.redo()
    },

    canUndo: () => history.canUndo(),

    canRedo: () => history.canRedo(),
  }))
}
