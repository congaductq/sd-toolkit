# Core Canvas Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the foundational canvas editor with viewport, shape primitives, selection, connectors, snap/alignment, undo/redo, keyboard shortcuts, minimap, and export — the base everything in SD Toolkit builds on.

**Architecture:** React SPA (Vite + TypeScript) with Konva.js for canvas rendering, Zustand for state management. All elements stored in a flat `Record<string, Element>` map with UUID keys (CRDT-ready for Phase 2). Command pattern for undo/redo.

**Tech Stack:** React 18, TypeScript, Vite, Konva.js, react-konva, Zustand, uuid, jsPDF, roughjs, vitest, @testing-library/react

---

## File Structure

```
sd-toolkit/
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── vitest.config.ts
├── public/
│   └── favicon.svg
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── App.css
│   ├── env.d.ts
│   ├── types/
│   │   └── elements.ts
│   ├── engine/
│   │   ├── history.ts
│   │   ├── selection.ts
│   │   ├── snap.ts
│   │   ├── connectors.ts
│   │   ├── viewport.ts
│   │   ├── keyboard.ts
│   │   ├── export.ts
│   │   └── sketch-renderer.ts
│   ├── stores/
│   │   └── editor-store.ts
│   ├── hooks/
│   │   ├── useEditorStore.ts
│   │   └── useKeyboardShortcuts.ts
│   ├── components/
│   │   ├── Canvas/
│   │   │   ├── Canvas.tsx
│   │   │   ├── CanvasElement.tsx
│   │   │   ├── ConnectorElement.tsx
│   │   │   ├── SelectionBox.tsx
│   │   │   ├── SnapGuides.tsx
│   │   │   └── TransformHandles.tsx
│   │   ├── Toolbar/
│   │   │   └── Toolbar.tsx
│   │   ├── ShapePalette/
│   │   │   └── ShapePalette.tsx
│   │   ├── PropertiesPanel/
│   │   │   └── PropertiesPanel.tsx
│   │   ├── Minimap/
│   │   │   └── Minimap.tsx
│   │   └── ExportDialog/
│   │       └── ExportDialog.tsx
│   └── __tests__/
│       ├── engine/
│       │   ├── history.test.ts
│       │   ├── selection.test.ts
│       │   ├── snap.test.ts
│       │   ├── connectors.test.ts
│       │   ├── viewport.test.ts
│       │   └── sketch-renderer.test.ts
│       └── stores/
│           └── editor-store.test.ts
```

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.node.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.env.example`, `src/main.tsx`, `src/App.tsx`, `src/App.css`, `src/env.d.ts`, `public/favicon.svg`
- Modify: `.gitignore`

- [ ] **Step 1: Initialize Vite project and install dependencies**

```bash
npm create vite@latest . -- --template react-ts
npm install konva react-konva zustand uuid jspdf roughjs
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom @types/uuid
```

- [ ] **Step 2: Configure Vite**

Replace `vite.config.ts`:

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
  },
})
```

- [ ] **Step 3: Configure Vitest**

Create `vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: [],
  },
})
```

- [ ] **Step 4: Create env files**

Create `.env.example`:

```env
# App
VITE_APP_TITLE=SD Toolkit

# Supabase (wired up in Sub-project 3+)
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=

# Feature flags
VITE_ENABLE_GRID=true
VITE_DEFAULT_GRID_SIZE=10
```

Create `src/env.d.ts`:

```typescript
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_ENABLE_GRID: string
  readonly VITE_DEFAULT_GRID_SIZE: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
```

- [ ] **Step 5: Update .gitignore**

Append to `.gitignore`:

```
node_modules
dist
.env
.env.local
```

- [ ] **Step 6: Create minimal App shell**

Replace `src/App.tsx`:

```tsx
import './App.css'

export default function App() {
  return (
    <div className="app">
      <header className="toolbar">SD Toolkit</header>
      <div className="workspace">
        <aside className="shape-palette">Shapes</aside>
        <main className="canvas-area">Canvas</main>
        <aside className="properties-panel">Properties</aside>
      </div>
    </div>
  )
}
```

Replace `src/App.css`:

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #root {
  height: 100%;
  overflow: hidden;
  background: #1e1e2e;
  color: #cdd6f4;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}

.app {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.toolbar {
  height: 48px;
  background: #181825;
  border-bottom: 1px solid #313244;
  display: flex;
  align-items: center;
  padding: 0 16px;
  font-weight: 600;
  flex-shrink: 0;
}

.workspace {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.shape-palette {
  width: 240px;
  background: #181825;
  border-right: 1px solid #313244;
  padding: 12px;
  flex-shrink: 0;
  overflow-y: auto;
}

.canvas-area {
  flex: 1;
  position: relative;
  overflow: hidden;
  background: #1e1e2e;
}

.properties-panel {
  width: 280px;
  background: #181825;
  border-left: 1px solid #313244;
  padding: 12px;
  flex-shrink: 0;
  overflow-y: auto;
}
```

- [ ] **Step 7: Verify the app runs**

Run: `npm run dev`
Expected: Browser opens at localhost:3000, shows the 3-panel layout with dark theme.

- [ ] **Step 8: Verify tests run**

Run: `npx vitest run`
Expected: Test runner executes (no tests yet, should exit clean).

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: scaffold Vite + React + TypeScript project with Konva, Zustand, and dark theme shell"
```

---

## Task 2: Type Definitions

**Files:**
- Create: `src/types/elements.ts`
- Test: `src/__tests__/types/elements.test.ts`

- [ ] **Step 1: Write type validation tests**

Create `src/__tests__/types/elements.test.ts`:

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/types/elements.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement type definitions and factory functions**

Create `src/types/elements.ts`:

```typescript
import { v4 as uuidv4 } from 'uuid'

// --- Style ---

export interface ElementStyle {
  fill: string
  stroke: string
  strokeWidth: number
  fontSize?: number
  fontFamily?: string
  textAlign?: 'left' | 'center' | 'right'
}

const DEFAULT_STYLE: ElementStyle = {
  fill: '#89b4fa',
  stroke: '#74c7ec',
  strokeWidth: 2,
}

// --- Points & Anchors ---

export type AnchorPoint = 'top' | 'right' | 'bottom' | 'left' | 'center'

export interface Point {
  x: number
  y: number
}

// --- Element Types ---

export type ElementType = 'rect' | 'circle' | 'text' | 'line' | 'connector' | 'group'

export interface BaseElement {
  id: string
  type: ElementType
  x: number
  y: number
  width: number
  height: number
  rotation: number
  opacity: number
  locked: boolean
  visible: boolean
  zIndex: number
  style: ElementStyle
  metadata: Record<string, unknown>
}

export interface Connector extends BaseElement {
  type: 'connector'
  sourceId: string
  targetId: string
  sourceAnchor: AnchorPoint
  targetAnchor: AnchorPoint
  routingMode: 'orthogonal' | 'curved' | 'straight'
  waypoints: Point[]
  label?: string
}

export interface Group extends BaseElement {
  type: 'group'
  childIds: string[]
}

export type DiagramElement = BaseElement | Connector | Group

// --- Tool Types ---

export type ToolType = 'select' | 'pan' | 'rect' | 'circle' | 'text' | 'line' | 'connector'

// --- Factory Functions ---

let zIndexCounter = 0

function baseDefaults(type: ElementType, overrides: Partial<BaseElement>): BaseElement {
  return {
    id: uuidv4(),
    type,
    x: 0,
    y: 0,
    width: 100,
    height: 80,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: zIndexCounter++,
    style: { ...DEFAULT_STYLE },
    metadata: {},
    ...overrides,
    style: overrides.style ? { ...DEFAULT_STYLE, ...overrides.style } : { ...DEFAULT_STYLE },
  }
}

export function createRect(overrides: Partial<BaseElement> & { x: number; y: number }): BaseElement {
  return baseDefaults('rect', overrides)
}

export function createCircle(overrides: Partial<BaseElement> & { x: number; y: number }): BaseElement {
  return baseDefaults('circle', { width: 100, height: 100, ...overrides })
}

export function createTextElement(overrides: Partial<BaseElement> & { x: number; y: number }): BaseElement {
  return baseDefaults('text', {
    width: 150,
    height: 40,
    ...overrides,
    style: {
      ...DEFAULT_STYLE,
      fill: 'transparent',
      stroke: 'transparent',
      strokeWidth: 0,
      fontSize: 16,
      fontFamily: 'Inter, sans-serif',
      ...overrides.style,
    },
  })
}

export function createLine(overrides: Partial<BaseElement> & { x: number; y: number }): BaseElement {
  return baseDefaults('line', { width: 0, height: 0, ...overrides })
}

export function createConnector(
  overrides: Partial<Connector> & {
    x: number
    y: number
    sourceId: string
    targetId: string
    sourceAnchor: AnchorPoint
    targetAnchor: AnchorPoint
  },
): Connector {
  const base = baseDefaults('connector', {
    width: 0,
    height: 0,
    ...overrides,
    style: {
      fill: 'transparent',
      stroke: '#a6adc8',
      strokeWidth: 2,
      ...overrides.style,
    },
  })
  return {
    ...base,
    type: 'connector',
    sourceId: overrides.sourceId,
    targetId: overrides.targetId,
    sourceAnchor: overrides.sourceAnchor,
    targetAnchor: overrides.targetAnchor,
    routingMode: overrides.routingMode ?? 'orthogonal',
    waypoints: overrides.waypoints ?? [],
    label: overrides.label,
  }
}

export function createGroup(
  overrides: Partial<Group> & { x: number; y: number; childIds: string[] },
): Group {
  const base = baseDefaults('group', {
    ...overrides,
    style: { fill: 'transparent', stroke: '#585b70', strokeWidth: 1, ...overrides.style },
  })
  return {
    ...base,
    type: 'group',
    childIds: overrides.childIds,
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/types/elements.test.ts`
Expected: All 8 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types/elements.ts src/__tests__/types/elements.test.ts
git commit -m "feat: add element type definitions and factory functions with tests"
```

---

## Task 3: History Engine (Undo/Redo)

**Files:**
- Create: `src/engine/history.ts`
- Test: `src/__tests__/engine/history.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/engine/history.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { HistoryManager, type Command } from '../../engine/history'

function makeCommand(
  execFn: () => void,
  undoFn: () => void,
  desc = 'test',
): Command {
  return { execute: execFn, undo: undoFn, description: desc }
}

describe('HistoryManager', () => {
  it('starts with empty stacks', () => {
    const hm = new HistoryManager()
    expect(hm.canUndo()).toBe(false)
    expect(hm.canRedo()).toBe(false)
  })

  it('execute pushes onto undo stack', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    expect(val).toBe(1)
    expect(hm.canUndo()).toBe(true)
  })

  it('undo reverses the last command', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.undo()
    expect(val).toBe(0)
    expect(hm.canUndo()).toBe(false)
    expect(hm.canRedo()).toBe(true)
  })

  it('redo re-applies the undone command', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.undo()
    hm.redo()
    expect(val).toBe(1)
    expect(hm.canRedo()).toBe(false)
  })

  it('new execute after undo clears redo stack', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.undo()
    hm.execute(makeCommand(() => { val = 2 }, () => { val = 0 }))
    expect(hm.canRedo()).toBe(false)
    expect(val).toBe(2)
  })

  it('respects maxSize and drops oldest commands', () => {
    const hm = new HistoryManager(3)
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.execute(makeCommand(() => { val = 2 }, () => { val = 1 }))
    hm.execute(makeCommand(() => { val = 3 }, () => { val = 2 }))
    hm.execute(makeCommand(() => { val = 4 }, () => { val = 3 }))
    // Only 3 commands in stack, oldest (val=1) was dropped
    hm.undo()
    expect(val).toBe(3)
    hm.undo()
    expect(val).toBe(2)
    hm.undo()
    expect(val).toBe(1) // This is the undo of command 2 -> val = 1
    expect(hm.canUndo()).toBe(false)
  })

  it('clear resets all stacks', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.clear()
    expect(hm.canUndo()).toBe(false)
    expect(hm.canRedo()).toBe(false)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/engine/history.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement HistoryManager**

Create `src/engine/history.ts`:

```typescript
export interface Command {
  execute: () => void
  undo: () => void
  description: string
}

export class HistoryManager {
  private undoStack: Command[] = []
  private redoStack: Command[] = []
  private maxSize: number

  constructor(maxSize = 100) {
    this.maxSize = maxSize
  }

  execute(command: Command): void {
    command.execute()
    this.undoStack.push(command)
    if (this.undoStack.length > this.maxSize) {
      this.undoStack.shift()
    }
    this.redoStack = []
  }

  undo(): void {
    const command = this.undoStack.pop()
    if (!command) return
    command.undo()
    this.redoStack.push(command)
  }

  redo(): void {
    const command = this.redoStack.pop()
    if (!command) return
    command.execute()
    this.undoStack.push(command)
  }

  canUndo(): boolean {
    return this.undoStack.length > 0
  }

  canRedo(): boolean {
    return this.redoStack.length > 0
  }

  clear(): void {
    this.undoStack = []
    this.redoStack = []
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/engine/history.test.ts`
Expected: All 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/history.ts src/__tests__/engine/history.test.ts
git commit -m "feat: add undo/redo history manager with command pattern"
```

---

## Task 4: Selection Engine

**Files:**
- Create: `src/engine/selection.ts`
- Test: `src/__tests__/engine/selection.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/engine/selection.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import {
  getElementAtPoint,
  getElementsInRect,
  computeBoundingBox,
} from '../../engine/selection'
import type { BaseElement } from '../../types/elements'

function makeElement(id: string, x: number, y: number, w: number, h: number): BaseElement {
  return {
    id,
    type: 'rect',
    x, y,
    width: w,
    height: h,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: 0,
    style: { fill: '#000', stroke: '#000', strokeWidth: 1 },
    metadata: {},
  }
}

describe('getElementAtPoint', () => {
  const elements: Record<string, BaseElement> = {
    a: makeElement('a', 0, 0, 100, 100),
    b: makeElement('b', 50, 50, 100, 100),
    c: { ...makeElement('c', 200, 200, 50, 50), locked: true },
  }

  it('returns the element under the point', () => {
    expect(getElementAtPoint(elements, { x: 10, y: 10 }))?.toBe('a')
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
    const els = {
      a: { ...makeElement('a', 0, 0, 100, 100), visible: false },
    }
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/engine/selection.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement selection engine**

Create `src/engine/selection.ts`:

```typescript
import type { BaseElement, Point } from '../types/elements'

export function getElementAtPoint(
  elements: Record<string, BaseElement>,
  point: Point,
  ignoreLocked = false,
): string | null {
  const sorted = Object.values(elements)
    .filter((el) => el.visible && (!ignoreLocked || !el.locked))
    .sort((a, b) => b.zIndex - a.zIndex)

  for (const el of sorted) {
    if (
      point.x >= el.x &&
      point.x <= el.x + el.width &&
      point.y >= el.y &&
      point.y <= el.y + el.height
    ) {
      return el.id
    }
  }
  return null
}

export function getElementsInRect(
  elements: Record<string, BaseElement>,
  start: Point,
  end: Point,
): string[] {
  const minX = Math.min(start.x, end.x)
  const minY = Math.min(start.y, end.y)
  const maxX = Math.max(start.x, end.x)
  const maxY = Math.max(start.y, end.y)

  return Object.values(elements)
    .filter((el) => {
      if (!el.visible) return false
      return (
        el.x >= minX &&
        el.y >= minY &&
        el.x + el.width <= maxX &&
        el.y + el.height <= maxY
      )
    })
    .map((el) => el.id)
}

export function computeBoundingBox(
  elements: Record<string, BaseElement>,
  ids: string[],
): { x: number; y: number; width: number; height: number } | null {
  if (ids.length === 0) return null

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const id of ids) {
    const el = elements[id]
    if (!el) continue
    minX = Math.min(minX, el.x)
    minY = Math.min(minY, el.y)
    maxX = Math.max(maxX, el.x + el.width)
    maxY = Math.max(maxY, el.y + el.height)
  }

  if (minX === Infinity) return null
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/engine/selection.test.ts`
Expected: All 8 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/selection.ts src/__tests__/engine/selection.test.ts
git commit -m "feat: add selection engine with hit testing and bounding box"
```

---

## Task 5: Snap & Alignment Engine

**Files:**
- Create: `src/engine/snap.ts`
- Test: `src/__tests__/engine/snap.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/engine/snap.test.ts`:

```typescript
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
    // Moving element centered at x=250 (200 + 100/2 = 250 = b center)
    const moving = makeElement('a', 200, 0, 100, 80)
    const guides = findAlignmentGuides(moving, others, 5)
    const centerGuide = guides.find(
      (g) => g.type === 'vertical' && g.position === 250,
    )
    expect(centerGuide).toBeTruthy()
  })

  it('finds horizontal top alignment', () => {
    // Moving element at y=100 — same as b.y
    const moving = makeElement('a', 0, 100, 80, 60)
    const guides = findAlignmentGuides(moving, others, 5)
    const topGuide = guides.find(
      (g) => g.type === 'horizontal' && g.position === 100,
    )
    expect(topGuide).toBeTruthy()
  })

  it('returns empty when nothing aligns within threshold', () => {
    const moving = makeElement('a', 500, 500, 50, 50)
    const guides = findAlignmentGuides(moving, others, 5)
    expect(guides).toEqual([])
  })

  it('returns snapped position in guide', () => {
    // Moving element at x=198, close to b.x=200
    const moving = makeElement('a', 198, 0, 100, 80)
    const guides = findAlignmentGuides(moving, others, 5)
    const leftGuide = guides.find(
      (g) => g.type === 'vertical' && g.position === 200,
    )
    expect(leftGuide).toBeTruthy()
    expect(leftGuide!.snapTo).toBe(200)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/engine/snap.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement snap engine**

Create `src/engine/snap.ts`:

```typescript
import type { BaseElement } from '../types/elements'

export interface AlignmentGuide {
  type: 'horizontal' | 'vertical'
  position: number
  snapTo: number
}

export function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize
}

export function findAlignmentGuides(
  moving: BaseElement,
  others: Record<string, BaseElement>,
  threshold: number,
): AlignmentGuide[] {
  const guides: AlignmentGuide[] = []

  const movingLeft = moving.x
  const movingRight = moving.x + moving.width
  const movingCenterX = moving.x + moving.width / 2
  const movingTop = moving.y
  const movingBottom = moving.y + moving.height
  const movingCenterY = moving.y + moving.height / 2

  for (const other of Object.values(others)) {
    if (other.id === moving.id || !other.visible) continue

    const otherLeft = other.x
    const otherRight = other.x + other.width
    const otherCenterX = other.x + other.width / 2
    const otherTop = other.y
    const otherBottom = other.y + other.height
    const otherCenterY = other.y + other.height / 2

    // Vertical guides (x-axis alignment)
    const verticalChecks = [
      { movingVal: movingLeft, otherVal: otherLeft, snapTo: otherLeft },
      { movingVal: movingLeft, otherVal: otherRight, snapTo: otherRight },
      { movingVal: movingRight, otherVal: otherLeft, snapTo: otherLeft - moving.width },
      { movingVal: movingRight, otherVal: otherRight, snapTo: otherRight - moving.width },
      { movingVal: movingCenterX, otherVal: otherCenterX, snapTo: otherCenterX - moving.width / 2 },
    ]

    for (const check of verticalChecks) {
      if (Math.abs(check.movingVal - check.otherVal) <= threshold) {
        guides.push({
          type: 'vertical',
          position: check.otherVal,
          snapTo: check.snapTo,
        })
      }
    }

    // Horizontal guides (y-axis alignment)
    const horizontalChecks = [
      { movingVal: movingTop, otherVal: otherTop, snapTo: otherTop },
      { movingVal: movingTop, otherVal: otherBottom, snapTo: otherBottom },
      { movingVal: movingBottom, otherVal: otherTop, snapTo: otherTop - moving.height },
      { movingVal: movingBottom, otherVal: otherBottom, snapTo: otherBottom - moving.height },
      { movingVal: movingCenterY, otherVal: otherCenterY, snapTo: otherCenterY - moving.height / 2 },
    ]

    for (const check of horizontalChecks) {
      if (Math.abs(check.movingVal - check.otherVal) <= threshold) {
        guides.push({
          type: 'horizontal',
          position: check.otherVal,
          snapTo: check.snapTo,
        })
      }
    }
  }

  return guides
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/engine/snap.test.ts`
Expected: All 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/snap.ts src/__tests__/engine/snap.test.ts
git commit -m "feat: add snap-to-grid and smart alignment guides engine"
```

---

## Task 6: Connector Routing Engine

**Files:**
- Create: `src/engine/connectors.ts`
- Test: `src/__tests__/engine/connectors.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/engine/connectors.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import {
  getAnchorPosition,
  computeOrthogonalPath,
  computeStraightPath,
  computeCurvedPath,
} from '../../engine/connectors'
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
    expect(path).toEqual([
      { x: 100, y: 40 },
      { x: 300, y: 240 },
    ])
  })
})

describe('computeOrthogonalPath', () => {
  it('returns an orthogonal path with midpoint routing', () => {
    const source = makeElement('a', 0, 0, 100, 80)
    const target = makeElement('b', 300, 0, 100, 80)
    const path = computeOrthogonalPath(source, 'right', target, 'left')
    expect(path.length).toBeGreaterThanOrEqual(2)
    // First point should be source anchor
    expect(path[0]).toEqual({ x: 100, y: 40 })
    // Last point should be target anchor
    expect(path[path.length - 1]).toEqual({ x: 300, y: 40 })
    // All segments should be orthogonal (only x or y changes between consecutive points)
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
    // Should have 4 points: start, cp1, cp2, end
    expect(path.length).toBe(4)
    expect(path[0]).toEqual({ x: 100, y: 40 })
    expect(path[3]).toEqual({ x: 300, y: 240 })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/engine/connectors.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement connector routing**

Create `src/engine/connectors.ts`:

```typescript
import type { BaseElement, AnchorPoint, Point } from '../types/elements'

export function getAnchorPosition(element: BaseElement, anchor: AnchorPoint): Point {
  const { x, y, width, height } = element
  switch (anchor) {
    case 'top':
      return { x: x + width / 2, y }
    case 'bottom':
      return { x: x + width / 2, y: y + height }
    case 'left':
      return { x, y: y + height / 2 }
    case 'right':
      return { x: x + width, y: y + height / 2 }
    case 'center':
      return { x: x + width / 2, y: y + height / 2 }
  }
}

export function computeStraightPath(
  source: BaseElement,
  sourceAnchor: AnchorPoint,
  target: BaseElement,
  targetAnchor: AnchorPoint,
): Point[] {
  return [
    getAnchorPosition(source, sourceAnchor),
    getAnchorPosition(target, targetAnchor),
  ]
}

export function computeOrthogonalPath(
  source: BaseElement,
  sourceAnchor: AnchorPoint,
  target: BaseElement,
  targetAnchor: AnchorPoint,
): Point[] {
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

export function computeCurvedPath(
  source: BaseElement,
  sourceAnchor: AnchorPoint,
  target: BaseElement,
  targetAnchor: AnchorPoint,
): Point[] {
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/engine/connectors.test.ts`
Expected: All 8 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/connectors.ts src/__tests__/engine/connectors.test.ts
git commit -m "feat: add connector routing engine (straight, orthogonal, curved)"
```

---

## Task 7: Viewport Engine

**Files:**
- Create: `src/engine/viewport.ts`
- Test: `src/__tests__/engine/viewport.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/engine/viewport.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import {
  screenToCanvas,
  canvasToScreen,
  zoomAtPoint,
  fitToElements,
} from '../../engine/viewport'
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
    // The point (200,200) in screen space should map to the same canvas point before and after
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
    // Should see everything — zoom should be < 1 since content is 500x500 in an 800x600 viewport
    expect(vp.zoom).toBeGreaterThan(0)
    expect(vp.zoom).toBeLessThanOrEqual(1)
  })

  it('returns default viewport when no elements', () => {
    const vp = fitToElements({}, 800, 600, 40)
    expect(vp).toEqual({ x: 0, y: 0, zoom: 1 })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/engine/viewport.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement viewport engine**

Create `src/engine/viewport.ts`:

```typescript
import type { BaseElement, Point } from '../types/elements'

export interface Viewport {
  x: number
  y: number
  zoom: number
}

const MIN_ZOOM = 0.1
const MAX_ZOOM = 10

export function screenToCanvas(screenPoint: Point, viewport: Viewport): Point {
  return {
    x: (screenPoint.x - viewport.x) / viewport.zoom,
    y: (screenPoint.y - viewport.y) / viewport.zoom,
  }
}

export function canvasToScreen(canvasPoint: Point, viewport: Viewport): Point {
  return {
    x: canvasPoint.x * viewport.zoom + viewport.x,
    y: canvasPoint.y * viewport.zoom + viewport.y,
  }
}

export function zoomAtPoint(
  viewport: Viewport,
  screenPoint: Point,
  newZoom: number,
): Viewport {
  const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom))
  const canvasPoint = screenToCanvas(screenPoint, viewport)
  return {
    x: screenPoint.x - canvasPoint.x * clampedZoom,
    y: screenPoint.y - canvasPoint.y * clampedZoom,
    zoom: clampedZoom,
  }
}

export function fitToElements(
  elements: Record<string, BaseElement>,
  stageWidth: number,
  stageHeight: number,
  padding: number,
): Viewport {
  const els = Object.values(elements).filter((el) => el.visible)
  if (els.length === 0) return { x: 0, y: 0, zoom: 1 }

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const el of els) {
    minX = Math.min(minX, el.x)
    minY = Math.min(minY, el.y)
    maxX = Math.max(maxX, el.x + el.width)
    maxY = Math.max(maxY, el.y + el.height)
  }

  const contentWidth = maxX - minX
  const contentHeight = maxY - minY
  const availableWidth = stageWidth - padding * 2
  const availableHeight = stageHeight - padding * 2

  const zoom = Math.min(
    1,
    availableWidth / contentWidth,
    availableHeight / contentHeight,
  )

  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2

  return {
    x: stageWidth / 2 - centerX * zoom,
    y: stageHeight / 2 - centerY * zoom,
    zoom,
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/engine/viewport.test.ts`
Expected: All 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/viewport.ts src/__tests__/engine/viewport.test.ts
git commit -m "feat: add viewport engine with coordinate transforms and fit-to-elements"
```

---

## Task 8: Editor Store (Zustand)

**Files:**
- Create: `src/stores/editor-store.ts`, `src/hooks/useEditorStore.ts`
- Test: `src/__tests__/stores/editor-store.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/stores/editor-store.test.ts`:

```typescript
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
    expect(newEl.x).toBe(20) // offset by 10
    expect(newEl.y).toBe(30) // offset by 10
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/stores/editor-store.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement editor store**

Create `src/stores/editor-store.ts`:

```typescript
import { createStore } from 'zustand/vanilla'
import { v4 as uuidv4 } from 'uuid'
import { HistoryManager, type Command } from '../engine/history'
import type {
  BaseElement,
  ElementType,
  ToolType,
  ElementStyle,
  Connector,
  AnchorPoint,
} from '../types/elements'
import {
  createRect,
  createCircle,
  createTextElement,
  createLine,
  createConnector,
  createGroup,
} from '../types/elements'

export interface EditorStore {
  // State
  elements: Record<string, BaseElement>
  selectedIds: Set<string>
  viewport: { x: number; y: number; zoom: number }
  activeTool: ToolType
  gridEnabled: boolean
  gridSize: number
  snapEnabled: boolean
  clipboard: BaseElement[]

  // Element actions
  addElement: (params: { x: number; y: number; type: ElementType; width?: number; height?: number; style?: Partial<ElementStyle>; metadata?: Record<string, unknown> }) => void
  addConnector: (params: { sourceId: string; targetId: string; sourceAnchor: AnchorPoint; targetAnchor: AnchorPoint }) => void
  removeElements: (ids: string[]) => void
  updateElement: (id: string, updates: Partial<BaseElement>) => void

  // Selection actions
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

  // Viewport actions
  setViewport: (viewport: { x: number; y: number; zoom: number }) => void

  // Tool actions
  setActiveTool: (tool: ToolType) => void

  // Grid actions
  toggleGrid: () => void
  toggleSnap: () => void
  setGridSize: (size: number) => void

  // History actions
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
}

export function createEditorStore() {
  const history = new HistoryManager()

  return createStore<EditorStore>((set, get) => ({
    elements: {},
    selectedIds: new Set<string>(),
    viewport: { x: 0, y: 0, zoom: 1 },
    activeTool: 'select',
    gridEnabled: true,
    gridSize: 10,
    snapEnabled: true,
    clipboard: [],

    addElement: ({ x, y, type, width, height, style, metadata }) => {
      const factoryMap: Record<string, (o: any) => BaseElement> = {
        rect: createRect,
        circle: createCircle,
        text: createTextElement,
        line: createLine,
      }
      const factory = factoryMap[type]
      if (!factory) return
      const el = factory({ x, y, width, height, style, metadata })
      const cmd: Command = {
        execute: () => set((s) => ({ elements: { ...s.elements, [el.id]: el } })),
        undo: () => set((s) => {
          const { [el.id]: _, ...rest } = s.elements
          return { elements: rest }
        }),
        description: `Add ${type}`,
      }
      history.execute(cmd)
    },

    addConnector: ({ sourceId, targetId, sourceAnchor, targetAnchor }) => {
      const source = get().elements[sourceId]
      if (!source) return
      const conn = createConnector({
        x: 0,
        y: 0,
        sourceId,
        targetId,
        sourceAnchor,
        targetAnchor,
      })
      const cmd: Command = {
        execute: () => set((s) => ({ elements: { ...s.elements, [conn.id]: conn } })),
        undo: () => set((s) => {
          const { [conn.id]: _, ...rest } = s.elements
          return { elements: rest }
        }),
        description: 'Add connector',
      }
      history.execute(cmd)
    },

    removeElements: (ids) => {
      const removed: Record<string, BaseElement> = {}
      for (const id of ids) {
        const el = get().elements[id]
        if (el) removed[id] = el
      }
      if (Object.keys(removed).length === 0) return
      const cmd: Command = {
        execute: () => set((s) => {
          const next = { ...s.elements }
          for (const id of ids) delete next[id]
          return { elements: next, selectedIds: new Set<string>() }
        }),
        undo: () => set((s) => ({ elements: { ...s.elements, ...removed } })),
        description: 'Remove elements',
      }
      history.execute(cmd)
    },

    updateElement: (id, updates) => {
      const prev = get().elements[id]
      if (!prev) return
      const cmd: Command = {
        execute: () => set((s) => ({
          elements: { ...s.elements, [id]: { ...s.elements[id], ...updates } },
        })),
        undo: () => set((s) => ({
          elements: { ...s.elements, [id]: prev },
        })),
        description: 'Update element',
      }
      history.execute(cmd)
    },

    select: (ids) => set({ selectedIds: new Set(ids) }),

    toggleSelect: (id) => set((s) => {
      const next = new Set(s.selectedIds)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { selectedIds: next }
    }),

    clearSelection: () => set({ selectedIds: new Set<string>() }),

    selectAll: () => set((s) => ({
      selectedIds: new Set(
        Object.values(s.elements)
          .filter((el) => el.visible && !el.locked)
          .map((el) => el.id),
      ),
    })),

    deleteSelected: () => {
      const ids = Array.from(get().selectedIds)
      if (ids.length === 0) return
      get().removeElements(ids)
    },

    duplicateSelected: () => {
      const { selectedIds, elements } = get()
      if (selectedIds.size === 0) return
      const newElements: BaseElement[] = []
      for (const id of selectedIds) {
        const el = elements[id]
        if (!el) continue
        const dup = { ...el, id: uuidv4(), x: el.x + 10, y: el.y + 10 }
        newElements.push(dup)
      }
      const cmd: Command = {
        execute: () => set((s) => {
          const next = { ...s.elements }
          for (const el of newElements) next[el.id] = el
          return {
            elements: next,
            selectedIds: new Set(newElements.map((el) => el.id)),
          }
        }),
        undo: () => set((s) => {
          const next = { ...s.elements }
          for (const el of newElements) delete next[el.id]
          return { elements: next }
        }),
        description: 'Duplicate elements',
      }
      history.execute(cmd)
    },

    copySelected: () => {
      const { selectedIds, elements } = get()
      const copied = Array.from(selectedIds)
        .map((id) => elements[id])
        .filter(Boolean)
      set({ clipboard: copied })
    },

    cutSelected: () => {
      get().copySelected()
      get().deleteSelected()
    },

    paste: () => {
      const { clipboard } = get()
      if (clipboard.length === 0) return
      const newElements = clipboard.map((el) => ({
        ...el,
        id: uuidv4(),
        x: el.x + 10,
        y: el.y + 10,
      }))
      const cmd: Command = {
        execute: () => set((s) => {
          const next = { ...s.elements }
          for (const el of newElements) next[el.id] = el
          return {
            elements: next,
            selectedIds: new Set(newElements.map((el) => el.id)),
          }
        }),
        undo: () => set((s) => {
          const next = { ...s.elements }
          for (const el of newElements) delete next[el.id]
          return { elements: next }
        }),
        description: 'Paste elements',
      }
      history.execute(cmd)
    },

    setViewport: (viewport) => set({ viewport }),
    setActiveTool: (tool) => set({ activeTool: tool }),
    toggleGrid: () => set((s) => ({ gridEnabled: !s.gridEnabled })),
    toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
    setGridSize: (size) => set({ gridSize: size }),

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
```

- [ ] **Step 4: Create the React hook**

Create `src/hooks/useEditorStore.ts`:

```typescript
import { useStore } from 'zustand'
import { createEditorStore, type EditorStore } from '../stores/editor-store'
import { createContext, useContext } from 'react'
import type { StoreApi } from 'zustand'

export const EditorStoreContext = createContext<StoreApi<EditorStore> | null>(null)

export function useEditorStore<T>(selector: (state: EditorStore) => T): T {
  const store = useContext(EditorStoreContext)
  if (!store) throw new Error('useEditorStore must be used within EditorStoreProvider')
  return useStore(store, selector)
}

export { createEditorStore }
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/stores/editor-store.test.ts`
Expected: All 13 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add src/stores/editor-store.ts src/hooks/useEditorStore.ts src/__tests__/stores/editor-store.test.ts
git commit -m "feat: add Zustand editor store with undo/redo, selection, and clipboard"
```

---

## Task 9: Canvas Component with Viewport

**Files:**
- Create: `src/components/Canvas/Canvas.tsx`, `src/components/Canvas/CanvasElement.tsx`, `src/components/Canvas/Grid.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create the Grid component**

Create `src/components/Canvas/Grid.tsx`:

```tsx
import { Line } from 'react-konva'
import type { Viewport } from '../../engine/viewport'

interface GridProps {
  viewport: Viewport
  stageWidth: number
  stageHeight: number
  gridSize: number
  enabled: boolean
}

export function Grid({ viewport, stageWidth, stageHeight, gridSize, enabled }: GridProps) {
  if (!enabled) return null

  const lines: JSX.Element[] = []
  const scaledGrid = gridSize * viewport.zoom

  if (scaledGrid < 5) return null // Don't render grid when zoomed out too far

  const offsetX = viewport.x % scaledGrid
  const offsetY = viewport.y % scaledGrid

  for (let x = offsetX; x < stageWidth; x += scaledGrid) {
    lines.push(
      <Line
        key={`v-${x}`}
        points={[x, 0, x, stageHeight]}
        stroke="#313244"
        strokeWidth={0.5}
        listening={false}
      />,
    )
  }

  for (let y = offsetY; y < stageHeight; y += scaledGrid) {
    lines.push(
      <Line
        key={`h-${y}`}
        points={[0, y, stageWidth, y]}
        stroke="#313244"
        strokeWidth={0.5}
        listening={false}
      />,
    )
  }

  return <>{lines}</>
}
```

- [ ] **Step 2: Create the CanvasElement component**

Create `src/components/Canvas/CanvasElement.tsx`:

```tsx
import { Rect, Circle, Text, Line } from 'react-konva'
import type { BaseElement } from '../../types/elements'

interface CanvasElementProps {
  element: BaseElement
  isSelected: boolean
  onSelect: (id: string, shiftKey: boolean) => void
  onDragStart: (id: string) => void
  onDragMove: (id: string, x: number, y: number) => void
  onDragEnd: (id: string, x: number, y: number) => void
}

export function CanvasElement({
  element,
  isSelected,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
}: CanvasElementProps) {
  const commonProps = {
    x: element.x,
    y: element.y,
    rotation: element.rotation,
    opacity: element.opacity,
    draggable: !element.locked,
    onClick: (e: any) => onSelect(element.id, e.evt.shiftKey),
    onDragStart: () => onDragStart(element.id),
    onDragMove: (e: any) => onDragMove(element.id, e.target.x(), e.target.y()),
    onDragEnd: (e: any) => onDragEnd(element.id, e.target.x(), e.target.y()),
  }

  switch (element.type) {
    case 'rect':
      return (
        <Rect
          {...commonProps}
          width={element.width}
          height={element.height}
          fill={element.style.fill}
          stroke={isSelected ? '#cba6f7' : element.style.stroke}
          strokeWidth={isSelected ? 2 : element.style.strokeWidth}
          cornerRadius={4}
        />
      )
    case 'circle':
      return (
        <Circle
          {...commonProps}
          x={element.x + element.width / 2}
          y={element.y + element.height / 2}
          radiusX={element.width / 2}
          radiusY={element.height / 2}
          fill={element.style.fill}
          stroke={isSelected ? '#cba6f7' : element.style.stroke}
          strokeWidth={isSelected ? 2 : element.style.strokeWidth}
          offsetX={0}
          offsetY={0}
          draggable={!element.locked}
          onClick={(e: any) => onSelect(element.id, e.evt.shiftKey)}
          onDragStart={() => onDragStart(element.id)}
          onDragMove={(e: any) =>
            onDragMove(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)
          }
          onDragEnd={(e: any) =>
            onDragEnd(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)
          }
        />
      )
    case 'text':
      return (
        <Text
          {...commonProps}
          width={element.width}
          height={element.height}
          text={(element.metadata.text as string) ?? 'Text'}
          fontSize={element.style.fontSize ?? 16}
          fontFamily={element.style.fontFamily ?? 'Inter, sans-serif'}
          fill="#cdd6f4"
          align={element.style.textAlign ?? 'left'}
          verticalAlign="middle"
        />
      )
    case 'line': {
      const points = (element.metadata.points as number[]) ?? [0, 0, 100, 0]
      return (
        <Line
          {...commonProps}
          points={points}
          stroke={element.style.stroke}
          strokeWidth={element.style.strokeWidth}
          hitStrokeWidth={10}
        />
      )
    }
    default:
      return null
  }
}
```

- [ ] **Step 3: Create the Canvas component**

Create `src/components/Canvas/Canvas.tsx`:

```tsx
import { useRef, useCallback, useState, useEffect } from 'react'
import { Stage, Layer } from 'react-konva'
import type Konva from 'konva'
import { useEditorStore } from '../../hooks/useEditorStore'
import { screenToCanvas, zoomAtPoint } from '../../engine/viewport'
import { getElementAtPoint } from '../../engine/selection'
import { CanvasElement } from './CanvasElement'
import { Grid } from './Grid'

export function Canvas() {
  const stageRef = useRef<Konva.Stage>(null)
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 })
  const containerRef = useRef<HTMLDivElement>(null)
  const isPanning = useRef(false)
  const lastPointer = useRef({ x: 0, y: 0 })

  const elements = useEditorStore((s) => s.elements)
  const selectedIds = useEditorStore((s) => s.selectedIds)
  const viewport = useEditorStore((s) => s.viewport)
  const activeTool = useEditorStore((s) => s.activeTool)
  const gridEnabled = useEditorStore((s) => s.gridEnabled)
  const gridSize = useEditorStore((s) => s.gridSize)
  const setViewport = useEditorStore((s) => s.setViewport)
  const select = useEditorStore((s) => s.select)
  const toggleSelect = useEditorStore((s) => s.toggleSelect)
  const clearSelection = useEditorStore((s) => s.clearSelection)
  const addElement = useEditorStore((s) => s.addElement)
  const updateElement = useEditorStore((s) => s.updateElement)

  // Resize observer
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      setStageSize({ width, height })
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  // Wheel zoom
  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault()
      const scaleBy = 1.05
      const newZoom =
        e.evt.deltaY < 0
          ? viewport.zoom * scaleBy
          : viewport.zoom / scaleBy
      const pointer = stageRef.current?.getPointerPosition()
      if (!pointer) return
      setViewport(zoomAtPoint(viewport, pointer, newZoom))
    },
    [viewport, setViewport],
  )

  // Stage click — select or place shape
  const handleStageClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (e.target !== stageRef.current) return
      const pointer = stageRef.current?.getPointerPosition()
      if (!pointer) return
      const canvasPoint = screenToCanvas(pointer, viewport)

      const shapeTools = ['rect', 'circle', 'text', 'line'] as const
      if (shapeTools.includes(activeTool as any)) {
        addElement({ x: canvasPoint.x, y: canvasPoint.y, type: activeTool as any })
        return
      }

      clearSelection()
    },
    [viewport, activeTool, addElement, clearSelection],
  )

  // Mouse down for panning
  const handleMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (activeTool === 'pan' || (e.evt.button === 1) || (e.evt.button === 0 && e.evt.spaceKey)) {
        isPanning.current = true
        lastPointer.current = { x: e.evt.clientX, y: e.evt.clientY }
        return
      }
    },
    [activeTool],
  )

  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (!isPanning.current) return
      const dx = e.evt.clientX - lastPointer.current.x
      const dy = e.evt.clientY - lastPointer.current.y
      lastPointer.current = { x: e.evt.clientX, y: e.evt.clientY }
      setViewport({
        x: viewport.x + dx,
        y: viewport.y + dy,
        zoom: viewport.zoom,
      })
    },
    [viewport, setViewport],
  )

  const handleMouseUp = useCallback(() => {
    isPanning.current = false
  }, [])

  // Element interaction handlers
  const handleSelect = useCallback(
    (id: string, shiftKey: boolean) => {
      if (activeTool !== 'select') return
      if (shiftKey) {
        toggleSelect(id)
      } else {
        select([id])
      }
    },
    [activeTool, select, toggleSelect],
  )

  const dragStartPos = useRef<Record<string, { x: number; y: number }>>({})

  const handleDragStart = useCallback(
    (id: string) => {
      if (!selectedIds.has(id)) {
        select([id])
      }
      // Store starting positions for undo
      const pos: Record<string, { x: number; y: number }> = {}
      for (const selId of selectedIds) {
        const el = elements[selId]
        if (el) pos[selId] = { x: el.x, y: el.y }
      }
      pos[id] = { x: elements[id].x, y: elements[id].y }
      dragStartPos.current = pos
    },
    [selectedIds, elements, select],
  )

  const handleDragMove = useCallback(
    (_id: string, _x: number, _y: number) => {
      // Real-time position update is handled by Konva natively
    },
    [],
  )

  const handleDragEnd = useCallback(
    (id: string, x: number, y: number) => {
      updateElement(id, { x, y })
    },
    [updateElement],
  )

  // Sort elements by zIndex for rendering
  const sortedElements = Object.values(elements)
    .filter((el) => el.visible)
    .sort((a, b) => a.zIndex - b.zIndex)

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
      <Stage
        ref={stageRef}
        width={stageSize.width}
        height={stageSize.height}
        onWheel={handleWheel}
        onClick={handleStageClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        style={{ cursor: activeTool === 'pan' ? 'grab' : 'default' }}
      >
        <Layer
          x={viewport.x}
          y={viewport.y}
          scaleX={viewport.zoom}
          scaleY={viewport.zoom}
        >
          <Grid
            viewport={viewport}
            stageWidth={stageSize.width / viewport.zoom}
            stageHeight={stageSize.height / viewport.zoom}
            gridSize={gridSize}
            enabled={gridEnabled}
          />
          {sortedElements.map((el) => (
            <CanvasElement
              key={el.id}
              element={el}
              isSelected={selectedIds.has(el.id)}
              onSelect={handleSelect}
              onDragStart={handleDragStart}
              onDragMove={handleDragMove}
              onDragEnd={handleDragEnd}
            />
          ))}
        </Layer>
      </Stage>
    </div>
  )
}
```

- [ ] **Step 4: Wire Canvas into App**

Replace `src/App.tsx`:

```tsx
import { useRef } from 'react'
import type { StoreApi } from 'zustand'
import { createEditorStore, type EditorStore } from './stores/editor-store'
import { EditorStoreContext } from './hooks/useEditorStore'
import { Canvas } from './components/Canvas/Canvas'
import './App.css'

export default function App() {
  const storeRef = useRef<StoreApi<EditorStore>>()
  if (!storeRef.current) {
    storeRef.current = createEditorStore()
  }

  return (
    <EditorStoreContext.Provider value={storeRef.current}>
      <div className="app">
        <header className="toolbar">SD Toolkit</header>
        <div className="workspace">
          <aside className="shape-palette">Shapes</aside>
          <main className="canvas-area">
            <Canvas />
          </main>
          <aside className="properties-panel">Properties</aside>
        </div>
      </div>
    </EditorStoreContext.Provider>
  )
}
```

- [ ] **Step 5: Verify the app runs with canvas**

Run: `npm run dev`
Expected: Dark canvas fills the center panel. Mouse wheel zooms. Grid lines visible. Clicking does nothing visible yet (no shapes in store).

- [ ] **Step 6: Commit**

```bash
git add src/components/Canvas/ src/App.tsx
git commit -m "feat: add Konva canvas with viewport pan/zoom, grid, and element rendering"
```

---

## Task 10: Toolbar Component

**Files:**
- Create: `src/components/Toolbar/Toolbar.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create toolbar**

Create `src/components/Toolbar/Toolbar.tsx`:

```tsx
import { useEditorStore } from '../../hooks/useEditorStore'
import type { ToolType } from '../../types/elements'

const tools: { id: ToolType; label: string; shortcut: string }[] = [
  { id: 'select', label: 'Select', shortcut: 'V' },
  { id: 'pan', label: 'Pan', shortcut: 'H' },
  { id: 'rect', label: 'Rect', shortcut: 'R' },
  { id: 'circle', label: 'Circle', shortcut: 'O' },
  { id: 'text', label: 'Text', shortcut: 'T' },
  { id: 'line', label: 'Line', shortcut: 'L' },
  { id: 'connector', label: 'Connect', shortcut: 'C' },
]

export function Toolbar() {
  const activeTool = useEditorStore((s) => s.activeTool)
  const setActiveTool = useEditorStore((s) => s.setActiveTool)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const gridEnabled = useEditorStore((s) => s.gridEnabled)
  const snapEnabled = useEditorStore((s) => s.snapEnabled)
  const toggleGrid = useEditorStore((s) => s.toggleGrid)
  const toggleSnap = useEditorStore((s) => s.toggleSnap)
  const viewport = useEditorStore((s) => s.viewport)

  return (
    <header className="toolbar">
      <span className="toolbar-title">SD Toolkit</span>
      <div className="toolbar-divider" />
      <div className="toolbar-tools">
        {tools.map((tool) => (
          <button
            key={tool.id}
            className={`toolbar-btn ${activeTool === tool.id ? 'active' : ''}`}
            onClick={() => setActiveTool(tool.id)}
            title={`${tool.label} (${tool.shortcut})`}
          >
            {tool.label}
          </button>
        ))}
      </div>
      <div className="toolbar-divider" />
      <div className="toolbar-actions">
        <button className="toolbar-btn" onClick={undo} title="Undo (Ctrl+Z)">
          Undo
        </button>
        <button className="toolbar-btn" onClick={redo} title="Redo (Ctrl+Shift+Z)">
          Redo
        </button>
      </div>
      <div className="toolbar-divider" />
      <div className="toolbar-actions">
        <button
          className={`toolbar-btn ${gridEnabled ? 'active' : ''}`}
          onClick={toggleGrid}
          title="Toggle Grid"
        >
          Grid
        </button>
        <button
          className={`toolbar-btn ${snapEnabled ? 'active' : ''}`}
          onClick={toggleSnap}
          title="Toggle Snap"
        >
          Snap
        </button>
      </div>
      <div className="toolbar-spacer" />
      <span className="toolbar-zoom">{Math.round(viewport.zoom * 100)}%</span>
    </header>
  )
}
```

- [ ] **Step 2: Add toolbar CSS to App.css**

Append to `src/App.css`:

```css
/* Toolbar */
.toolbar-title {
  font-weight: 700;
  font-size: 14px;
  color: #cba6f7;
}

.toolbar-divider {
  width: 1px;
  height: 24px;
  background: #313244;
  margin: 0 12px;
}

.toolbar-tools,
.toolbar-actions {
  display: flex;
  gap: 4px;
}

.toolbar-btn {
  background: transparent;
  border: 1px solid transparent;
  color: #a6adc8;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  transition: all 0.15s;
}

.toolbar-btn:hover {
  background: #313244;
  color: #cdd6f4;
}

.toolbar-btn.active {
  background: #45475a;
  color: #cba6f7;
  border-color: #585b70;
}

.toolbar-spacer {
  flex: 1;
}

.toolbar-zoom {
  font-size: 12px;
  color: #6c7086;
  min-width: 48px;
  text-align: right;
}
```

- [ ] **Step 3: Wire Toolbar into App**

Update `src/App.tsx` — replace the `<header>` line:

```tsx
import { Toolbar } from './components/Toolbar/Toolbar'

// In the JSX, replace <header className="toolbar">SD Toolkit</header> with:
<Toolbar />
```

Full updated `src/App.tsx`:

```tsx
import { useRef } from 'react'
import type { StoreApi } from 'zustand'
import { createEditorStore, type EditorStore } from './stores/editor-store'
import { EditorStoreContext } from './hooks/useEditorStore'
import { Canvas } from './components/Canvas/Canvas'
import { Toolbar } from './components/Toolbar/Toolbar'
import './App.css'

export default function App() {
  const storeRef = useRef<StoreApi<EditorStore>>()
  if (!storeRef.current) {
    storeRef.current = createEditorStore()
  }

  return (
    <EditorStoreContext.Provider value={storeRef.current}>
      <div className="app">
        <Toolbar />
        <div className="workspace">
          <aside className="shape-palette">Shapes</aside>
          <main className="canvas-area">
            <Canvas />
          </main>
          <aside className="properties-panel">Properties</aside>
        </div>
      </div>
    </EditorStoreContext.Provider>
  )
}
```

- [ ] **Step 4: Verify toolbar works**

Run: `npm run dev`
Expected: Toolbar shows tool buttons, undo/redo, grid/snap toggles, and zoom percentage. Clicking a tool highlights it. Grid/Snap toggle on/off.

- [ ] **Step 5: Commit**

```bash
git add src/components/Toolbar/ src/App.tsx src/App.css
git commit -m "feat: add toolbar with tool selection, undo/redo, grid/snap toggles"
```

---

## Task 11: Shape Palette Component

**Files:**
- Create: `src/components/ShapePalette/ShapePalette.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create shape palette**

Create `src/components/ShapePalette/ShapePalette.tsx`:

```tsx
import { useEditorStore } from '../../hooks/useEditorStore'
import type { ToolType } from '../../types/elements'

interface ShapeOption {
  type: ToolType
  label: string
  icon: string
}

const shapes: ShapeOption[] = [
  { type: 'rect', label: 'Rectangle', icon: '▭' },
  { type: 'circle', label: 'Circle', icon: '○' },
  { type: 'text', label: 'Text', icon: 'T' },
  { type: 'line', label: 'Line', icon: '╱' },
  { type: 'connector', label: 'Connector', icon: '→' },
]

export function ShapePalette() {
  const activeTool = useEditorStore((s) => s.activeTool)
  const setActiveTool = useEditorStore((s) => s.setActiveTool)

  return (
    <aside className="shape-palette">
      <div className="palette-header">Shapes</div>
      <div className="palette-grid">
        {shapes.map((shape) => (
          <button
            key={shape.type}
            className={`palette-item ${activeTool === shape.type ? 'active' : ''}`}
            onClick={() => setActiveTool(shape.type)}
            title={shape.label}
          >
            <span className="palette-icon">{shape.icon}</span>
            <span className="palette-label">{shape.label}</span>
          </button>
        ))}
      </div>
    </aside>
  )
}
```

- [ ] **Step 2: Add palette CSS**

Append to `src/App.css`:

```css
/* Shape Palette */
.palette-header {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #6c7086;
  margin-bottom: 12px;
  font-weight: 600;
}

.palette-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.palette-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  color: #a6adc8;
  cursor: pointer;
  font-size: 13px;
  text-align: left;
  transition: all 0.15s;
  width: 100%;
}

.palette-item:hover {
  background: #313244;
  color: #cdd6f4;
}

.palette-item.active {
  background: #45475a;
  color: #cba6f7;
  border-color: #585b70;
}

.palette-icon {
  font-size: 18px;
  width: 24px;
  text-align: center;
}

.palette-label {
  font-size: 12px;
  font-weight: 500;
}
```

- [ ] **Step 3: Wire into App**

Update `src/App.tsx` — replace `<aside className="shape-palette">Shapes</aside>` with `<ShapePalette />`:

```tsx
import { ShapePalette } from './components/ShapePalette/ShapePalette'

// In JSX:
<ShapePalette />
```

- [ ] **Step 4: Verify**

Run: `npm run dev`
Expected: Left panel shows shape buttons. Clicking one activates that tool (synced with toolbar). Clicking on canvas places the shape.

- [ ] **Step 5: Commit**

```bash
git add src/components/ShapePalette/ src/App.tsx src/App.css
git commit -m "feat: add shape palette with tool activation"
```

---

## Task 12: Properties Panel

**Files:**
- Create: `src/components/PropertiesPanel/PropertiesPanel.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create properties panel**

Create `src/components/PropertiesPanel/PropertiesPanel.tsx`:

```tsx
import { useEditorStore } from '../../hooks/useEditorStore'

export function PropertiesPanel() {
  const elements = useEditorStore((s) => s.elements)
  const selectedIds = useEditorStore((s) => s.selectedIds)
  const updateElement = useEditorStore((s) => s.updateElement)

  const selectedElements = Array.from(selectedIds)
    .map((id) => elements[id])
    .filter(Boolean)

  if (selectedElements.length === 0) {
    return (
      <aside className="properties-panel">
        <div className="palette-header">Properties</div>
        <p className="props-empty">Select an element to edit its properties</p>
      </aside>
    )
  }

  if (selectedElements.length > 1) {
    return (
      <aside className="properties-panel">
        <div className="palette-header">Properties</div>
        <p className="props-empty">{selectedElements.length} elements selected</p>
      </aside>
    )
  }

  const el = selectedElements[0]

  const handleChange = (field: string, value: number | string) => {
    updateElement(el.id, { [field]: value })
  }

  const handleStyleChange = (field: string, value: string | number) => {
    updateElement(el.id, { style: { ...el.style, [field]: value } })
  }

  return (
    <aside className="properties-panel">
      <div className="palette-header">Properties</div>
      <div className="props-section">
        <div className="props-label">Type</div>
        <div className="props-value">{el.type}</div>
      </div>
      <div className="props-section">
        <div className="props-label">Position</div>
        <div className="props-row">
          <label className="props-field">
            <span>X</span>
            <input
              type="number"
              className="props-input"
              value={Math.round(el.x)}
              onChange={(e) => handleChange('x', Number(e.target.value))}
            />
          </label>
          <label className="props-field">
            <span>Y</span>
            <input
              type="number"
              className="props-input"
              value={Math.round(el.y)}
              onChange={(e) => handleChange('y', Number(e.target.value))}
            />
          </label>
        </div>
      </div>
      <div className="props-section">
        <div className="props-label">Size</div>
        <div className="props-row">
          <label className="props-field">
            <span>W</span>
            <input
              type="number"
              className="props-input"
              value={Math.round(el.width)}
              onChange={(e) => handleChange('width', Number(e.target.value))}
            />
          </label>
          <label className="props-field">
            <span>H</span>
            <input
              type="number"
              className="props-input"
              value={Math.round(el.height)}
              onChange={(e) => handleChange('height', Number(e.target.value))}
            />
          </label>
        </div>
      </div>
      <div className="props-section">
        <div className="props-label">Rotation</div>
        <input
          type="number"
          className="props-input"
          value={Math.round(el.rotation)}
          onChange={(e) => handleChange('rotation', Number(e.target.value))}
        />
      </div>
      <div className="props-section">
        <div className="props-label">Opacity</div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={el.opacity}
          onChange={(e) => handleChange('opacity', Number(e.target.value))}
          className="props-range"
        />
      </div>
      <div className="props-section">
        <div className="props-label">Style</div>
        <div className="props-row">
          <label className="props-field">
            <span>Fill</span>
            <input
              type="color"
              className="props-color"
              value={el.style.fill === 'transparent' ? '#000000' : el.style.fill}
              onChange={(e) => handleStyleChange('fill', e.target.value)}
            />
          </label>
          <label className="props-field">
            <span>Stroke</span>
            <input
              type="color"
              className="props-color"
              value={el.style.stroke === 'transparent' ? '#000000' : el.style.stroke}
              onChange={(e) => handleStyleChange('stroke', e.target.value)}
            />
          </label>
        </div>
      </div>
    </aside>
  )
}
```

- [ ] **Step 2: Add properties CSS**

Append to `src/App.css`:

```css
/* Properties Panel */
.props-empty {
  color: #6c7086;
  font-size: 12px;
  font-style: italic;
}

.props-section {
  margin-bottom: 16px;
}

.props-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #6c7086;
  margin-bottom: 6px;
  font-weight: 600;
}

.props-value {
  font-size: 13px;
  color: #cdd6f4;
  text-transform: capitalize;
}

.props-row {
  display: flex;
  gap: 8px;
}

.props-field {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  font-size: 12px;
  color: #a6adc8;
}

.props-input {
  flex: 1;
  background: #1e1e2e;
  border: 1px solid #313244;
  border-radius: 4px;
  color: #cdd6f4;
  padding: 4px 8px;
  font-size: 12px;
  width: 100%;
}

.props-input:focus {
  outline: none;
  border-color: #cba6f7;
}

.props-color {
  width: 32px;
  height: 24px;
  border: 1px solid #313244;
  border-radius: 4px;
  background: none;
  cursor: pointer;
  padding: 0;
}

.props-range {
  width: 100%;
  accent-color: #cba6f7;
}
```

- [ ] **Step 3: Wire into App**

Update `src/App.tsx` — replace `<aside className="properties-panel">Properties</aside>` with `<PropertiesPanel />`:

```tsx
import { PropertiesPanel } from './components/PropertiesPanel/PropertiesPanel'

// In JSX:
<PropertiesPanel />
```

- [ ] **Step 4: Verify**

Run: `npm run dev`
Expected: Right panel shows "Select an element" when nothing selected. Select Rect tool, click canvas to place, click shape to select — properties panel shows position, size, rotation, opacity, fill, stroke. Editing values updates the shape.

- [ ] **Step 5: Commit**

```bash
git add src/components/PropertiesPanel/ src/App.tsx src/App.css
git commit -m "feat: add properties panel for element editing"
```

---

## Task 13: Keyboard Shortcuts

**Files:**
- Create: `src/engine/keyboard.ts`, `src/hooks/useKeyboardShortcuts.ts`

- [ ] **Step 1: Create keyboard shortcut registry**

Create `src/engine/keyboard.ts`:

```typescript
export interface Shortcut {
  key: string
  ctrl?: boolean
  shift?: boolean
  action: () => void
  description: string
}

export function matchesShortcut(e: KeyboardEvent, shortcut: Shortcut): boolean {
  const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase()
  const ctrlMatch = (shortcut.ctrl ?? false) === (e.ctrlKey || e.metaKey)
  const shiftMatch = (shortcut.shift ?? false) === e.shiftKey
  return keyMatch && ctrlMatch && shiftMatch
}
```

- [ ] **Step 2: Create keyboard shortcut hook**

Create `src/hooks/useKeyboardShortcuts.ts`:

```tsx
import { useEffect } from 'react'
import { useEditorStore } from './useEditorStore'
import { matchesShortcut, type Shortcut } from '../engine/keyboard'

export function useKeyboardShortcuts() {
  const setActiveTool = useEditorStore((s) => s.setActiveTool)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const deleteSelected = useEditorStore((s) => s.deleteSelected)
  const selectAll = useEditorStore((s) => s.selectAll)
  const clearSelection = useEditorStore((s) => s.clearSelection)
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected)
  const copySelected = useEditorStore((s) => s.copySelected)
  const cutSelected = useEditorStore((s) => s.cutSelected)
  const paste = useEditorStore((s) => s.paste)

  useEffect(() => {
    const shortcuts: Shortcut[] = [
      { key: 'v', action: () => setActiveTool('select'), description: 'Select tool' },
      { key: 'h', action: () => setActiveTool('pan'), description: 'Pan tool' },
      { key: 'r', action: () => setActiveTool('rect'), description: 'Rectangle tool' },
      { key: 'o', action: () => setActiveTool('circle'), description: 'Circle tool' },
      { key: 't', action: () => setActiveTool('text'), description: 'Text tool' },
      { key: 'l', action: () => setActiveTool('line'), description: 'Line tool' },
      { key: 'c', action: () => setActiveTool('connector'), description: 'Connector tool' },
      { key: 'z', ctrl: true, action: undo, description: 'Undo' },
      { key: 'z', ctrl: true, shift: true, action: redo, description: 'Redo' },
      { key: 'Delete', action: deleteSelected, description: 'Delete selected' },
      { key: 'Backspace', action: deleteSelected, description: 'Delete selected' },
      { key: 'a', ctrl: true, action: selectAll, description: 'Select all' },
      { key: 'Escape', action: clearSelection, description: 'Deselect' },
      { key: 'd', ctrl: true, action: duplicateSelected, description: 'Duplicate' },
      { key: 'c', ctrl: true, action: copySelected, description: 'Copy' },
      { key: 'x', ctrl: true, action: cutSelected, description: 'Cut' },
      { key: 'v', ctrl: true, action: paste, description: 'Paste' },
    ]

    const handler = (e: KeyboardEvent) => {
      // Don't handle shortcuts when typing in inputs
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      for (const shortcut of shortcuts) {
        if (matchesShortcut(e, shortcut)) {
          e.preventDefault()
          shortcut.action()
          return
        }
      }

      // Arrow key nudge
      const nudge = e.shiftKey ? 10 : 1
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        // Nudge is handled via store — dispatch a nudge action
        const dx = e.key === 'ArrowLeft' ? -nudge : e.key === 'ArrowRight' ? nudge : 0
        const dy = e.key === 'ArrowUp' ? -nudge : e.key === 'ArrowDown' ? nudge : 0
        if (dx !== 0 || dy !== 0) {
          nudgeAction(dx, dy)
        }
      }
    }

    // We need direct store access for nudge since it involves multiple updates
    const nudgeAction = (dx: number, dy: number) => {
      // This will be connected to the store via a nudge method
      // For now, import is handled through the hook's closure
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [setActiveTool, undo, redo, deleteSelected, selectAll, clearSelection, duplicateSelected, copySelected, cutSelected, paste])
}
```

- [ ] **Step 3: Add nudgeSelected to store**

Add to `src/stores/editor-store.ts` — in the interface add:

```typescript
nudgeSelected: (dx: number, dy: number) => void
```

And in the implementation:

```typescript
nudgeSelected: (dx, dy) => {
  const { selectedIds, elements } = get()
  if (selectedIds.size === 0) return
  const prevPositions: Record<string, { x: number; y: number }> = {}
  for (const id of selectedIds) {
    const el = elements[id]
    if (el) prevPositions[id] = { x: el.x, y: el.y }
  }
  const cmd: Command = {
    execute: () => set((s) => {
      const next = { ...s.elements }
      for (const id of selectedIds) {
        if (next[id]) {
          next[id] = { ...next[id], x: next[id].x + dx, y: next[id].y + dy }
        }
      }
      return { elements: next }
    }),
    undo: () => set((s) => {
      const next = { ...s.elements }
      for (const [id, pos] of Object.entries(prevPositions)) {
        if (next[id]) {
          next[id] = { ...next[id], x: pos.x, y: pos.y }
        }
      }
      return { elements: next }
    }),
    description: 'Nudge elements',
  }
  history.execute(cmd)
},
```

- [ ] **Step 4: Update keyboard hook to use nudge**

Update the arrow key section in `src/hooks/useKeyboardShortcuts.ts`:

```tsx
const nudgeSelected = useEditorStore((s) => s.nudgeSelected)

// In the handler, replace the nudgeAction call:
if (dx !== 0 || dy !== 0) {
  nudgeSelected(dx, dy)
}
```

Remove the empty `nudgeAction` function.

- [ ] **Step 5: Wire hook into App**

Add to `src/App.tsx` inside the component, before the return:

```tsx
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'

// Inside a child component that has store access:
function EditorWorkspace() {
  useKeyboardShortcuts()
  return (
    <div className="workspace">
      <ShapePalette />
      <main className="canvas-area">
        <Canvas />
      </main>
      <PropertiesPanel />
    </div>
  )
}
```

Update `App` to use `EditorWorkspace` inside the provider.

- [ ] **Step 6: Verify**

Run: `npm run dev`
Expected: Press V/H/R/O/T/L/C to switch tools. Ctrl+Z undoes. Delete removes selected shapes. Arrow keys nudge. Ctrl+D duplicates.

- [ ] **Step 7: Commit**

```bash
git add src/engine/keyboard.ts src/hooks/useKeyboardShortcuts.ts src/stores/editor-store.ts src/App.tsx
git commit -m "feat: add keyboard shortcuts for tools, undo/redo, selection, and nudge"
```

---

## Task 14: Connector Rendering on Canvas

**Files:**
- Create: `src/components/Canvas/ConnectorElement.tsx`
- Modify: `src/components/Canvas/Canvas.tsx`

- [ ] **Step 1: Create ConnectorElement component**

Create `src/components/Canvas/ConnectorElement.tsx`:

```tsx
import { Line, Text } from 'react-konva'
import type { Connector } from '../../types/elements'
import type { BaseElement } from '../../types/elements'
import {
  computeStraightPath,
  computeOrthogonalPath,
  computeCurvedPath,
} from '../../engine/connectors'

interface ConnectorElementProps {
  connector: Connector
  elements: Record<string, BaseElement>
  isSelected: boolean
  onSelect: (id: string, shiftKey: boolean) => void
}

export function ConnectorElement({
  connector,
  elements,
  isSelected,
  onSelect,
}: ConnectorElementProps) {
  const source = elements[connector.sourceId]
  const target = elements[connector.targetId]
  if (!source || !target) return null

  let points: { x: number; y: number }[]
  switch (connector.routingMode) {
    case 'straight':
      points = computeStraightPath(source, connector.sourceAnchor, target, connector.targetAnchor)
      break
    case 'curved':
      points = computeCurvedPath(source, connector.sourceAnchor, target, connector.targetAnchor)
      break
    case 'orthogonal':
    default:
      points = computeOrthogonalPath(source, connector.sourceAnchor, target, connector.targetAnchor)
      break
  }

  const flatPoints = points.flatMap((p) => [p.x, p.y])

  if (connector.routingMode === 'curved' && points.length === 4) {
    // For bezier curves, use a quadratic approximation with Konva Line's tension
    return (
      <>
        <Line
          points={flatPoints}
          stroke={isSelected ? '#cba6f7' : connector.style.stroke}
          strokeWidth={isSelected ? 3 : connector.style.strokeWidth}
          tension={0.5}
          hitStrokeWidth={15}
          listening={true}
          onClick={(e: any) => onSelect(connector.id, e.evt.shiftKey)}
        />
        {connector.label && (
          <Text
            x={(points[0].x + points[3].x) / 2 - 20}
            y={(points[0].y + points[3].y) / 2 - 10}
            text={connector.label}
            fontSize={12}
            fill="#a6adc8"
            listening={false}
          />
        )}
      </>
    )
  }

  return (
    <>
      <Line
        points={flatPoints}
        stroke={isSelected ? '#cba6f7' : connector.style.stroke}
        strokeWidth={isSelected ? 3 : connector.style.strokeWidth}
        hitStrokeWidth={15}
        listening={true}
        onClick={(e: any) => onSelect(connector.id, e.evt.shiftKey)}
      />
      {connector.label && (
        <Text
          x={(points[0].x + points[points.length - 1].x) / 2 - 20}
          y={(points[0].y + points[points.length - 1].y) / 2 - 10}
          text={connector.label}
          fontSize={12}
          fill="#a6adc8"
          listening={false}
        />
      )}
    </>
  )
}
```

- [ ] **Step 2: Add connector rendering to Canvas**

Update `src/components/Canvas/Canvas.tsx` — import `ConnectorElement` and render connectors:

```tsx
import { ConnectorElement } from './ConnectorElement'
import type { Connector } from '../../types/elements'

// Inside the render, after regular elements:
{sortedElements
  .filter((el): el is Connector => el.type === 'connector')
  .map((conn) => (
    <ConnectorElement
      key={conn.id}
      connector={conn}
      elements={elements}
      isSelected={selectedIds.has(conn.id)}
      onSelect={handleSelect}
    />
  ))}
```

Also update the `sortedElements` mapping to skip connectors in the regular CanvasElement render:

```tsx
{sortedElements
  .filter((el) => el.type !== 'connector')
  .map((el) => (
    <CanvasElement ... />
  ))}
```

- [ ] **Step 3: Verify**

Run: `npm run dev`
Expected: Connectors aren't creatable from UI yet (connector tool wiring is a follow-up), but the rendering infrastructure is in place.

- [ ] **Step 4: Commit**

```bash
git add src/components/Canvas/ConnectorElement.tsx src/components/Canvas/Canvas.tsx
git commit -m "feat: add connector rendering with orthogonal, straight, and curved routing"
```

---

## Task 15: Snap Guides Rendering

**Files:**
- Create: `src/components/Canvas/SnapGuides.tsx`
- Modify: `src/components/Canvas/Canvas.tsx`

- [ ] **Step 1: Create SnapGuides component**

Create `src/components/Canvas/SnapGuides.tsx`:

```tsx
import { Line } from 'react-konva'
import type { AlignmentGuide } from '../../engine/snap'

interface SnapGuidesProps {
  guides: AlignmentGuide[]
  stageWidth: number
  stageHeight: number
}

export function SnapGuides({ guides, stageWidth, stageHeight }: SnapGuidesProps) {
  return (
    <>
      {guides.map((guide, i) => {
        if (guide.type === 'vertical') {
          return (
            <Line
              key={`guide-${i}`}
              points={[guide.position, -stageHeight, guide.position, stageHeight * 2]}
              stroke="#f38ba8"
              strokeWidth={1}
              dash={[4, 4]}
              listening={false}
            />
          )
        }
        return (
          <Line
            key={`guide-${i}`}
            points={[-stageWidth, guide.position, stageWidth * 2, guide.position]}
            stroke="#f38ba8"
            strokeWidth={1}
            dash={[4, 4]}
            listening={false}
          />
        )
      })}
    </>
  )
}
```

- [ ] **Step 2: Integrate snap guides into Canvas drag handlers**

In `src/components/Canvas/Canvas.tsx`, add state for active guides and update drag handlers:

```tsx
import { useState } from 'react'
import { findAlignmentGuides, snapToGrid, type AlignmentGuide } from '../../engine/snap'
import { SnapGuides } from './SnapGuides'

// Add state:
const [activeGuides, setActiveGuides] = useState<AlignmentGuide[]>([])
const snapEnabled = useEditorStore((s) => s.snapEnabled)

// Update handleDragMove:
const handleDragMove = useCallback(
  (id: string, x: number, y: number) => {
    if (!snapEnabled) {
      setActiveGuides([])
      return
    }
    const el = elements[id]
    if (!el) return
    const movingEl = { ...el, x, y }
    const others = { ...elements }
    delete others[id]
    const guides = findAlignmentGuides(movingEl, others, 8)
    setActiveGuides(guides)
  },
  [elements, snapEnabled],
)

// Update handleDragEnd to clear guides:
const handleDragEnd = useCallback(
  (id: string, x: number, y: number) => {
    setActiveGuides([])
    let finalX = x
    let finalY = y
    if (snapEnabled && gridEnabled) {
      finalX = snapToGrid(x, gridSize)
      finalY = snapToGrid(y, gridSize)
    }
    updateElement(id, { x: finalX, y: finalY })
  },
  [updateElement, snapEnabled, gridEnabled, gridSize],
)

// In JSX, add after elements but still inside the Layer:
<SnapGuides
  guides={activeGuides}
  stageWidth={stageSize.width / viewport.zoom}
  stageHeight={stageSize.height / viewport.zoom}
/>
```

- [ ] **Step 3: Verify**

Run: `npm run dev`
Expected: Place two rectangles. Drag one near the other — red dashed alignment guides appear when edges or centers align. Guides disappear on drop.

- [ ] **Step 4: Commit**

```bash
git add src/components/Canvas/SnapGuides.tsx src/components/Canvas/Canvas.tsx
git commit -m "feat: add snap-to-grid and smart alignment guides with visual feedback"
```

---

## Task 16: Minimap

**Files:**
- Create: `src/components/Minimap/Minimap.tsx`
- Modify: `src/App.tsx`, `src/App.css`

- [ ] **Step 1: Create Minimap component**

Create `src/components/Minimap/Minimap.tsx`:

```tsx
import { useRef, useCallback, useMemo } from 'react'
import { Stage, Layer, Rect } from 'react-konva'
import { useEditorStore } from '../../hooks/useEditorStore'

const MINIMAP_WIDTH = 200
const MINIMAP_HEIGHT = 140

export function Minimap() {
  const elements = useEditorStore((s) => s.elements)
  const viewport = useEditorStore((s) => s.viewport)
  const setViewport = useEditorStore((s) => s.setViewport)

  const visibleElements = useMemo(
    () => Object.values(elements).filter((el) => el.visible),
    [elements],
  )

  // Compute bounds of all elements
  const bounds = useMemo(() => {
    if (visibleElements.length === 0) return { minX: 0, minY: 0, maxX: 1000, maxY: 800 }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const el of visibleElements) {
      minX = Math.min(minX, el.x)
      minY = Math.min(minY, el.y)
      maxX = Math.max(maxX, el.x + el.width)
      maxY = Math.max(maxY, el.y + el.height)
    }
    const padding = 100
    return { minX: minX - padding, minY: minY - padding, maxX: maxX + padding, maxY: maxY + padding }
  }, [visibleElements])

  const contentWidth = bounds.maxX - bounds.minX
  const contentHeight = bounds.maxY - bounds.minY
  const scale = Math.min(MINIMAP_WIDTH / contentWidth, MINIMAP_HEIGHT / contentHeight)

  const handleClick = useCallback(
    (e: any) => {
      const stage = e.target.getStage()
      const pos = stage.getPointerPosition()
      if (!pos) return
      const canvasX = pos.x / scale + bounds.minX
      const canvasY = pos.y / scale + bounds.minY
      // Center the viewport on the clicked point
      setViewport({
        x: -(canvasX * viewport.zoom) + 400,
        y: -(canvasY * viewport.zoom) + 300,
        zoom: viewport.zoom,
      })
    },
    [scale, bounds, viewport.zoom, setViewport],
  )

  // Viewport rectangle in minimap coordinates
  const vpX = (-viewport.x / viewport.zoom - bounds.minX) * scale
  const vpY = (-viewport.y / viewport.zoom - bounds.minY) * scale
  const vpW = (800 / viewport.zoom) * scale
  const vpH = (600 / viewport.zoom) * scale

  return (
    <div className="minimap">
      <Stage width={MINIMAP_WIDTH} height={MINIMAP_HEIGHT} onClick={handleClick}>
        <Layer>
          <Rect
            x={0}
            y={0}
            width={MINIMAP_WIDTH}
            height={MINIMAP_HEIGHT}
            fill="#11111b"
          />
          {visibleElements.map((el) => (
            <Rect
              key={el.id}
              x={(el.x - bounds.minX) * scale}
              y={(el.y - bounds.minY) * scale}
              width={el.width * scale}
              height={el.height * scale}
              fill="#585b70"
              listening={false}
            />
          ))}
          <Rect
            x={vpX}
            y={vpY}
            width={vpW}
            height={vpH}
            stroke="#cba6f7"
            strokeWidth={1}
            fill="transparent"
            listening={false}
          />
        </Layer>
      </Stage>
    </div>
  )
}
```

- [ ] **Step 2: Add minimap CSS**

Append to `src/App.css`:

```css
/* Minimap */
.minimap {
  position: absolute;
  bottom: 16px;
  right: 16px;
  border: 1px solid #313244;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  z-index: 10;
}
```

- [ ] **Step 3: Wire Minimap into Canvas area**

In `src/App.tsx`, add Minimap as a sibling to Canvas inside `canvas-area`:

```tsx
import { Minimap } from './components/Minimap/Minimap'

// In EditorWorkspace JSX:
<main className="canvas-area">
  <Canvas />
  <Minimap />
</main>
```

- [ ] **Step 4: Verify**

Run: `npm run dev`
Expected: Small minimap in bottom-right corner of canvas area. Shows element positions as grey rectangles and a purple viewport rectangle. Clicking the minimap navigates the main canvas.

- [ ] **Step 5: Commit**

```bash
git add src/components/Minimap/ src/App.tsx src/App.css
git commit -m "feat: add minimap with viewport indicator and click-to-navigate"
```

---

## Task 17: Export Engine & Dialog

**Files:**
- Create: `src/engine/export.ts`, `src/components/ExportDialog/ExportDialog.tsx`
- Modify: `src/App.tsx`, `src/App.css`

- [ ] **Step 1: Create export engine**

Create `src/engine/export.ts`:

```typescript
import Konva from 'konva'
import { jsPDF } from 'jspdf'

export type ExportFormat = 'png' | 'svg' | 'pdf'
export type ExportScale = 1 | 2 | 3
export type PdfPageSize = 'a4' | 'a3' | 'letter'

const PDF_SIZES: Record<PdfPageSize, [number, number]> = {
  a4: [210, 297],
  a3: [297, 420],
  letter: [215.9, 279.4],
}

export function exportToPng(stage: Konva.Stage, scale: ExportScale = 2): void {
  const uri = stage.toDataURL({ pixelRatio: scale })
  downloadDataUrl(uri, `diagram-${Date.now()}.png`)
}

export function exportToSvg(stage: Konva.Stage): void {
  // Konva doesn't have native SVG export, so we serialize to SVG manually
  // by converting the canvas to a base64 PNG embedded in SVG
  const width = stage.width()
  const height = stage.height()
  const dataUrl = stage.toDataURL({ pixelRatio: 2 })
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <image xlink:href="${dataUrl}" width="${width}" height="${height}"/>
</svg>`
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  downloadBlob(blob, `diagram-${Date.now()}.svg`)
}

export function exportToPdf(
  stage: Konva.Stage,
  pageSize: PdfPageSize = 'a4',
  scale: ExportScale = 2,
): void {
  const [pdfW, pdfH] = PDF_SIZES[pageSize]
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [pdfH, pdfW] })
  const dataUrl = stage.toDataURL({ pixelRatio: scale, mimeType: 'image/png' })

  const imgWidth = pdfH - 20 // margins
  const imgHeight = (stage.height() / stage.width()) * imgWidth
  pdf.addImage(dataUrl, 'PNG', 10, 10, imgWidth, Math.min(imgHeight, pdfW - 20))
  pdf.save(`diagram-${Date.now()}.pdf`)
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a')
  link.download = filename
  link.href = dataUrl
  link.click()
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  link.click()
  URL.revokeObjectURL(url)
}
```

- [ ] **Step 2: Create ExportDialog component**

Create `src/components/ExportDialog/ExportDialog.tsx`:

```tsx
import { useState } from 'react'
import type { ExportFormat, ExportScale, PdfPageSize } from '../../engine/export'

interface ExportDialogProps {
  open: boolean
  onClose: () => void
  onExport: (format: ExportFormat, scale: ExportScale, pageSize: PdfPageSize) => void
}

export function ExportDialog({ open, onClose, onExport }: ExportDialogProps) {
  const [format, setFormat] = useState<ExportFormat>('png')
  const [scale, setScale] = useState<ExportScale>(2)
  const [pageSize, setPageSize] = useState<PdfPageSize>('a4')

  if (!open) return null

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <h3>Export Diagram</h3>
          <button className="dialog-close" onClick={onClose}>x</button>
        </div>
        <div className="dialog-body">
          <div className="props-section">
            <div className="props-label">Format</div>
            <div className="export-options">
              {(['png', 'svg', 'pdf'] as ExportFormat[]).map((f) => (
                <button
                  key={f}
                  className={`toolbar-btn ${format === f ? 'active' : ''}`}
                  onClick={() => setFormat(f)}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          {format !== 'svg' && (
            <div className="props-section">
              <div className="props-label">Scale</div>
              <div className="export-options">
                {([1, 2, 3] as ExportScale[]).map((s) => (
                  <button
                    key={s}
                    className={`toolbar-btn ${scale === s ? 'active' : ''}`}
                    onClick={() => setScale(s)}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>
          )}
          {format === 'pdf' && (
            <div className="props-section">
              <div className="props-label">Page Size</div>
              <div className="export-options">
                {(['a4', 'a3', 'letter'] as PdfPageSize[]).map((ps) => (
                  <button
                    key={ps}
                    className={`toolbar-btn ${pageSize === ps ? 'active' : ''}`}
                    onClick={() => setPageSize(ps)}
                  >
                    {ps.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="dialog-footer">
          <button className="toolbar-btn" onClick={onClose}>Cancel</button>
          <button
            className="toolbar-btn active"
            onClick={() => {
              onExport(format, scale, pageSize)
              onClose()
            }}
          >
            Export
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Add dialog CSS**

Append to `src/App.css`:

```css
/* Dialog */
.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.dialog {
  background: #181825;
  border: 1px solid #313244;
  border-radius: 12px;
  padding: 0;
  min-width: 360px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid #313244;
}

.dialog-header h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.dialog-close {
  background: none;
  border: none;
  color: #6c7086;
  cursor: pointer;
  font-size: 16px;
  padding: 4px 8px;
  border-radius: 4px;
}

.dialog-close:hover {
  background: #313244;
  color: #cdd6f4;
}

.dialog-body {
  padding: 20px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid #313244;
}

.export-options {
  display: flex;
  gap: 6px;
}
```

- [ ] **Step 4: Add Export button to Toolbar and wire dialog**

Add an export button in `src/components/Toolbar/Toolbar.tsx` and wire the ExportDialog into the App. Add state management for the dialog open state in `EditorWorkspace`.

In `EditorWorkspace` (inside `src/App.tsx`):

```tsx
import { useState, useRef as useReactRef } from 'react'
import { ExportDialog } from './components/ExportDialog/ExportDialog'
import { exportToPng, exportToSvg, exportToPdf } from './engine/export'
import type Konva from 'konva'

// Add to EditorWorkspace:
const [exportOpen, setExportOpen] = useState(false)

// In JSX add the dialog and pass export open/close to Toolbar:
<ExportDialog
  open={exportOpen}
  onClose={() => setExportOpen(false)}
  onExport={(format, scale, pageSize) => {
    // Will need a ref to the Konva stage — passed via context or ref forwarding
    // For now, find the stage via DOM
    const stageNode = document.querySelector('.canvas-area canvas')
    // Export logic wired in next step
  }}
/>
```

- [ ] **Step 5: Verify**

Run: `npm run dev`
Expected: Export button in toolbar opens a dialog with format/scale/page-size options. Clicking Export triggers a download.

- [ ] **Step 6: Commit**

```bash
git add src/engine/export.ts src/components/ExportDialog/ src/components/Toolbar/Toolbar.tsx src/App.tsx src/App.css
git commit -m "feat: add export dialog with PNG, SVG, and PDF export"
```

---

## Task 18: Selection Box (Marquee Select)

**Files:**
- Create: `src/components/Canvas/SelectionBox.tsx`
- Modify: `src/components/Canvas/Canvas.tsx`

- [ ] **Step 1: Create SelectionBox component**

Create `src/components/Canvas/SelectionBox.tsx`:

```tsx
import { Rect } from 'react-konva'

interface SelectionBoxProps {
  start: { x: number; y: number } | null
  end: { x: number; y: number } | null
}

export function SelectionBox({ start, end }: SelectionBoxProps) {
  if (!start || !end) return null

  const x = Math.min(start.x, end.x)
  const y = Math.min(start.y, end.y)
  const width = Math.abs(end.x - start.x)
  const height = Math.abs(end.y - start.y)

  return (
    <Rect
      x={x}
      y={y}
      width={width}
      height={height}
      fill="rgba(203, 166, 247, 0.1)"
      stroke="#cba6f7"
      strokeWidth={1}
      dash={[4, 4]}
      listening={false}
    />
  )
}
```

- [ ] **Step 2: Wire box select into Canvas**

In `src/components/Canvas/Canvas.tsx`, add marquee selection state and handlers:

```tsx
import { SelectionBox } from './SelectionBox'
import { getElementsInRect } from '../../engine/selection'

// Add state:
const [selectionBox, setSelectionBox] = useState<{ start: Point; end: Point } | null>(null)

// Update handleMouseDown for select tool:
if (activeTool === 'select' && e.target === stageRef.current) {
  const pointer = stageRef.current?.getPointerPosition()
  if (!pointer) return
  const canvasPoint = screenToCanvas(pointer, viewport)
  setSelectionBox({ start: canvasPoint, end: canvasPoint })
}

// Update handleMouseMove:
if (selectionBox) {
  const pointer = stageRef.current?.getPointerPosition()
  if (!pointer) return
  const canvasPoint = screenToCanvas(pointer, viewport)
  setSelectionBox((prev) => prev ? { ...prev, end: canvasPoint } : null)
}

// Update handleMouseUp:
if (selectionBox) {
  const ids = getElementsInRect(elements, selectionBox.start, selectionBox.end)
  if (ids.length > 0) select(ids)
  setSelectionBox(null)
}

// In JSX, add inside Layer:
{selectionBox && (
  <SelectionBox start={selectionBox.start} end={selectionBox.end} />
)}
```

- [ ] **Step 3: Verify**

Run: `npm run dev`
Expected: With Select tool, drag on empty canvas area — a purple dashed selection box appears. Elements fully inside the box get selected on mouse up.

- [ ] **Step 4: Commit**

```bash
git add src/components/Canvas/SelectionBox.tsx src/components/Canvas/Canvas.tsx
git commit -m "feat: add marquee box selection"
```

---

## Task 19: Render Mode (Clean / Sketch Toggle)

**Files:**
- Create: `src/engine/sketch-renderer.ts`
- Test: `src/__tests__/engine/sketch-renderer.test.ts`
- Modify: `src/stores/editor-store.ts`, `src/components/Canvas/CanvasElement.tsx`, `src/components/Toolbar/Toolbar.tsx`, `index.html`

- [ ] **Step 1: Load handwriting font**

Add the Caveat font to `index.html` in the `<head>`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;600;700&display=swap" rel="stylesheet">
```

- [ ] **Step 2: Write failing tests for sketch renderer**

Create `src/__tests__/engine/sketch-renderer.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import {
  generateWobblyRect,
  generateWobblyEllipse,
  generateWobblyLine,
  getSketchFont,
  getCleanFont,
} from '../../engine/sketch-renderer'

describe('generateWobblyRect', () => {
  it('returns an array of points forming a rough rectangle', () => {
    const points = generateWobblyRect(0, 0, 100, 80, 12345)
    expect(points.length).toBeGreaterThanOrEqual(8) // at least 4 corners x2 coords
    // Points should be near the original corners but not exact
    // First point near (0,0)
    expect(Math.abs(points[0])).toBeLessThan(5)
    expect(Math.abs(points[1])).toBeLessThan(5)
  })

  it('produces different results with different seeds', () => {
    const a = generateWobblyRect(0, 0, 100, 80, 111)
    const b = generateWobblyRect(0, 0, 100, 80, 222)
    // Should not be identical
    const different = a.some((val, i) => val !== b[i])
    expect(different).toBe(true)
  })
})

describe('generateWobblyEllipse', () => {
  it('returns points forming a rough ellipse', () => {
    const points = generateWobblyEllipse(50, 40, 100, 80, 12345)
    expect(points.length).toBeGreaterThanOrEqual(16) // at least 8 points x2 coords
  })
})

describe('generateWobblyLine', () => {
  it('returns points with slight wobble', () => {
    const points = generateWobblyLine(0, 0, 100, 100, 12345)
    expect(points.length).toBeGreaterThanOrEqual(4) // at least start + end
    // Start should be near origin
    expect(Math.abs(points[0])).toBeLessThan(3)
    expect(Math.abs(points[1])).toBeLessThan(3)
  })
})

describe('font helpers', () => {
  it('getSketchFont returns Caveat', () => {
    expect(getSketchFont()).toContain('Caveat')
  })

  it('getCleanFont returns Inter', () => {
    expect(getCleanFont()).toContain('Inter')
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/engine/sketch-renderer.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 4: Implement sketch renderer**

Create `src/engine/sketch-renderer.ts`:

```typescript
// Deterministic pseudo-random number generator (seeded)
function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807 + 0) % 2147483647
    return (s - 1) / 2147483646
  }
}

/**
 * Generate a wobbly rectangle as a flat array of [x,y,...] points.
 * Seed ensures the same element always gets the same wobble (no jitter on re-render).
 */
export function generateWobblyRect(
  x: number,
  y: number,
  width: number,
  height: number,
  seed: number,
  wobbleAmount = 2,
): number[] {
  const rand = seededRandom(seed)
  const wobble = () => (rand() - 0.5) * wobbleAmount * 2

  const corners = [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ]

  const points: number[] = []

  for (let i = 0; i < corners.length; i++) {
    const [cx, cy] = corners[i]
    const [nx, ny] = corners[(i + 1) % corners.length]

    // Add wobbled corner
    points.push(cx + wobble(), cy + wobble())

    // Add 1-2 midpoints along each edge for hand-drawn feel
    const midX = (cx + nx) / 2
    const midY = (cy + ny) / 2
    points.push(midX + wobble(), midY + wobble())
  }

  // Close the path — return to first point
  points.push(points[0], points[1])

  return points
}

/**
 * Generate a wobbly ellipse as a flat array of [x,y,...] points.
 * cx, cy = center; rx, ry = radii.
 */
export function generateWobblyEllipse(
  rx: number,
  ry: number,
  width: number,
  height: number,
  seed: number,
  wobbleAmount = 2,
  segments = 24,
): number[] {
  const rand = seededRandom(seed)
  const wobble = () => (rand() - 0.5) * wobbleAmount * 2
  const radiusX = width / 2
  const radiusY = height / 2

  const points: number[] = []
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2
    const px = Math.cos(angle) * radiusX + wobble()
    const py = Math.sin(angle) * radiusY + wobble()
    points.push(px, py)
  }

  return points
}

/**
 * Generate a wobbly straight line with slight bends.
 */
export function generateWobblyLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  wobbleAmount = 1.5,
): number[] {
  const rand = seededRandom(seed)
  const wobble = () => (rand() - 0.5) * wobbleAmount * 2

  const midX = (x1 + x2) / 2
  const midY = (y1 + y2) / 2

  return [
    x1 + wobble(), y1 + wobble(),
    midX + wobble(), midY + wobble(),
    x2 + wobble(), y2 + wobble(),
  ]
}

/**
 * Generate a seed from an element ID string (deterministic).
 */
export function idToSeed(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    const char = id.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32-bit integer
  }
  return Math.abs(hash) || 1
}

export function getSketchFont(): string {
  return "'Caveat', cursive"
}

export function getCleanFont(): string {
  return "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/engine/sketch-renderer.test.ts`
Expected: All 6 tests PASS.

- [ ] **Step 6: Add renderMode to editor store**

In `src/stores/editor-store.ts`, add to the interface:

```typescript
renderMode: 'clean' | 'sketch'
setRenderMode: (mode: 'clean' | 'sketch') => void
```

Add to the store initialization:

```typescript
renderMode: 'clean',
setRenderMode: (mode) => set({ renderMode: mode }),
```

- [ ] **Step 7: Update CanvasElement to support sketch mode**

Update `src/components/Canvas/CanvasElement.tsx`:

```tsx
import { Rect, Circle, Text, Line } from 'react-konva'
import type { BaseElement } from '../../types/elements'
import { useEditorStore } from '../../hooks/useEditorStore'
import {
  generateWobblyRect,
  generateWobblyEllipse,
  generateWobblyLine,
  idToSeed,
  getSketchFont,
  getCleanFont,
} from '../../engine/sketch-renderer'

interface CanvasElementProps {
  element: BaseElement
  isSelected: boolean
  onSelect: (id: string, shiftKey: boolean) => void
  onDragStart: (id: string) => void
  onDragMove: (id: string, x: number, y: number) => void
  onDragEnd: (id: string, x: number, y: number) => void
}

export function CanvasElement({
  element,
  isSelected,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
}: CanvasElementProps) {
  const renderMode = useEditorStore((s) => s.renderMode)
  const isSketch = renderMode === 'sketch'
  const seed = idToSeed(element.id)
  const fontFamily = isSketch ? getSketchFont() : getCleanFont()

  const commonProps = {
    x: element.x,
    y: element.y,
    rotation: element.rotation,
    opacity: element.opacity,
    draggable: !element.locked,
    onClick: (e: any) => onSelect(element.id, e.evt.shiftKey),
    onDragStart: () => onDragStart(element.id),
    onDragMove: (e: any) => onDragMove(element.id, e.target.x(), e.target.y()),
    onDragEnd: (e: any) => onDragEnd(element.id, e.target.x(), e.target.y()),
  }

  switch (element.type) {
    case 'rect':
      if (isSketch) {
        const wobblePoints = generateWobblyRect(0, 0, element.width, element.height, seed)
        return (
          <Line
            {...commonProps}
            points={wobblePoints}
            closed={true}
            fill={element.style.fill}
            stroke={isSelected ? '#cba6f7' : element.style.stroke}
            strokeWidth={isSelected ? 2 : element.style.strokeWidth}
          />
        )
      }
      return (
        <Rect
          {...commonProps}
          width={element.width}
          height={element.height}
          fill={element.style.fill}
          stroke={isSelected ? '#cba6f7' : element.style.stroke}
          strokeWidth={isSelected ? 2 : element.style.strokeWidth}
          cornerRadius={4}
        />
      )

    case 'circle':
      if (isSketch) {
        const ellipsePoints = generateWobblyEllipse(
          element.width / 2, element.height / 2,
          element.width, element.height, seed,
        )
        return (
          <Line
            x={element.x + element.width / 2}
            y={element.y + element.height / 2}
            points={ellipsePoints}
            closed={true}
            fill={element.style.fill}
            stroke={isSelected ? '#cba6f7' : element.style.stroke}
            strokeWidth={isSelected ? 2 : element.style.strokeWidth}
            rotation={element.rotation}
            opacity={element.opacity}
            draggable={!element.locked}
            onClick={(e: any) => onSelect(element.id, e.evt.shiftKey)}
            onDragStart={() => onDragStart(element.id)}
            onDragMove={(e: any) =>
              onDragMove(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)
            }
            onDragEnd={(e: any) =>
              onDragEnd(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)
            }
          />
        )
      }
      return (
        <Circle
          {...commonProps}
          x={element.x + element.width / 2}
          y={element.y + element.height / 2}
          radiusX={element.width / 2}
          radiusY={element.height / 2}
          fill={element.style.fill}
          stroke={isSelected ? '#cba6f7' : element.style.stroke}
          strokeWidth={isSelected ? 2 : element.style.strokeWidth}
          offsetX={0}
          offsetY={0}
          draggable={!element.locked}
          onClick={(e: any) => onSelect(element.id, e.evt.shiftKey)}
          onDragStart={() => onDragStart(element.id)}
          onDragMove={(e: any) =>
            onDragMove(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)
          }
          onDragEnd={(e: any) =>
            onDragEnd(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)
          }
        />
      )

    case 'text':
      return (
        <Text
          {...commonProps}
          width={element.width}
          height={element.height}
          text={(element.metadata.text as string) ?? 'Text'}
          fontSize={isSketch ? (element.style.fontSize ?? 16) * 1.1 : element.style.fontSize ?? 16}
          fontFamily={fontFamily}
          fill="#cdd6f4"
          align={element.style.textAlign ?? 'left'}
          verticalAlign="middle"
        />
      )

    case 'line': {
      const rawPoints = (element.metadata.points as number[]) ?? [0, 0, 100, 0]
      if (isSketch && rawPoints.length >= 4) {
        const wobblyPts = generateWobblyLine(rawPoints[0], rawPoints[1], rawPoints[2], rawPoints[3], seed)
        return (
          <Line
            {...commonProps}
            points={wobblyPts}
            stroke={element.style.stroke}
            strokeWidth={element.style.strokeWidth}
            hitStrokeWidth={10}
          />
        )
      }
      return (
        <Line
          {...commonProps}
          points={rawPoints}
          stroke={element.style.stroke}
          strokeWidth={element.style.strokeWidth}
          hitStrokeWidth={10}
        />
      )
    }

    default:
      return null
  }
}
```

- [ ] **Step 8: Add render mode toggle to Toolbar**

In `src/components/Toolbar/Toolbar.tsx`, add the toggle:

```tsx
const renderMode = useEditorStore((s) => s.renderMode)
const setRenderMode = useEditorStore((s) => s.setRenderMode)

// In JSX, add after grid/snap section:
<div className="toolbar-divider" />
<div className="toolbar-actions">
  <button
    className={`toolbar-btn ${renderMode === 'clean' ? 'active' : ''}`}
    onClick={() => setRenderMode('clean')}
    title="Clean mode — straight lines, sans-serif fonts"
  >
    Clean
  </button>
  <button
    className={`toolbar-btn ${renderMode === 'sketch' ? 'active' : ''}`}
    onClick={() => setRenderMode('sketch')}
    title="Sketch mode — hand-drawn lines, handwriting fonts"
  >
    Sketch
  </button>
</div>
```

- [ ] **Step 9: Verify**

Run: `npm run dev`
Expected: Toolbar has Clean/Sketch toggle. Placing shapes in Clean mode shows crisp rectangles and sans-serif text. Switching to Sketch mode re-renders all shapes with wobbly edges and Caveat handwriting font. Colors remain customizable in both modes.

- [ ] **Step 10: Commit**

```bash
git add src/engine/sketch-renderer.ts src/__tests__/engine/sketch-renderer.test.ts src/stores/editor-store.ts src/components/Canvas/CanvasElement.tsx src/components/Toolbar/Toolbar.tsx index.html
git commit -m "feat: add clean/sketch render mode toggle with hand-drawn shapes and handwriting font"
```

---

## Task 20: Final Integration & Polish

**Files:**
- Modify: `src/App.tsx`, `src/components/Canvas/Canvas.tsx`

- [ ] **Step 1: Add stage ref forwarding for export**

Update `Canvas` to accept and forward a ref to the Konva Stage:

```tsx
import { forwardRef, useImperativeHandle } from 'react'

export interface CanvasHandle {
  getStage: () => Konva.Stage | null
}

export const Canvas = forwardRef<CanvasHandle>(function Canvas(_, ref) {
  // ... existing code ...
  useImperativeHandle(ref, () => ({
    getStage: () => stageRef.current,
  }))
  // ... rest of component
})
```

- [ ] **Step 2: Wire export to real stage ref in App**

In `EditorWorkspace`:

```tsx
const canvasRef = useRef<CanvasHandle>(null)

// In ExportDialog onExport:
onExport={(format, scale, pageSize) => {
  const stage = canvasRef.current?.getStage()
  if (!stage) return
  switch (format) {
    case 'png': exportToPng(stage, scale); break
    case 'svg': exportToSvg(stage); break
    case 'pdf': exportToPdf(stage, pageSize, scale); break
  }
}}

// Pass ref to Canvas:
<Canvas ref={canvasRef} />
```

- [ ] **Step 3: Run all tests**

Run: `npx vitest run`
Expected: All tests pass (history, selection, snap, connectors, viewport, editor store).

- [ ] **Step 4: Run build to verify no TypeScript errors**

Run: `npm run build`
Expected: Build succeeds with no errors.

- [ ] **Step 5: Manual smoke test**

Verify all success criteria:
1. Infinite canvas with pan (H tool or Space+drag) and zoom (scroll wheel)
2. Place shapes: switch to R/O/T/L and click canvas
3. Select shapes: click to select, shift+click to multi-select, box select by dragging on empty area
4. Move shapes: drag selected shapes
5. Properties panel: select a shape, modify position/size/color
6. Snap guides: drag a shape near another — red alignment guides appear
7. Undo/redo: Ctrl+Z undoes, Ctrl+Shift+Z redoes
8. Keyboard shortcuts: V/H/R/O/T/L/C switch tools, Delete removes, Ctrl+D duplicates
9. Minimap: shows shapes, click to navigate
10. Export: open dialog, export PNG/SVG/PDF

- [ ] **Step 6: Commit final integration**

```bash
git add -A
git commit -m "feat: final integration — export wiring, ref forwarding, polish"
```

---

## Task 21: Run All Tests and Verify Build

- [ ] **Step 1: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass.

- [ ] **Step 2: Run production build**

Run: `npm run build`
Expected: Build succeeds, `dist/` directory created.

- [ ] **Step 3: Preview production build**

Run: `npm run preview`
Expected: App loads correctly at the preview URL. All features work as in dev mode.

- [ ] **Step 4: Final commit with all remaining changes**

```bash
git add -A
git commit -m "chore: verify all tests pass and production build succeeds"
```
