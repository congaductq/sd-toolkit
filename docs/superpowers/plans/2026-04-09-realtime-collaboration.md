# Real-time Collaboration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add real-time collaboration to SD Toolkit — multiple users editing the same diagram simultaneously with live cursors, presence indicators, and CRDT-based conflict resolution.

**Architecture:** Yjs CRDT for document sync via y-websocket server (Node.js + LevelDB + Supabase PostgreSQL snapshots). Supabase Realtime Broadcast for awareness (cursors, presence). Zustand store bridges Yjs ↔ React. Collaborative mode is opt-in — local mode works unchanged.

**Tech Stack:** Yjs, y-websocket, y-leveldb, @supabase/supabase-js, Node.js, Docker, LevelDB

---

## File Structure

```
sd-toolkit/
├── server/                            # y-websocket server (separate Node.js project)
│   ├── package.json
│   ├── tsconfig.json
│   ├── Dockerfile
│   ├── .env.example
│   └── src/
│       ├── index.ts                   # Server entry point
│       └── supabase-persistence.ts    # Periodic snapshot to Supabase PostgreSQL
├── src/
│   ├── collaboration/
│   │   ├── yjs-provider.ts            # Y.Doc setup, WebSocket connection
│   │   ├── yjs-store-sync.ts          # Bidirectional Y.Doc ↔ Zustand sync
│   │   ├── awareness.ts              # Supabase Realtime awareness (cursors, presence)
│   │   ├── user-colors.ts            # Deterministic color assignment
│   │   └── user-identity.ts          # LocalStorage userId + display name
│   ├── components/
│   │   ├── Cursors/
│   │   │   └── RemoteCursors.tsx      # Render remote cursors on canvas
│   │   └── Presence/
│   │       └── PresenceBar.tsx        # User avatars in toolbar
│   ├── stores/
│   │   └── editor-store.ts           # Modified: add collaborative mode
│   └── __tests__/
│       └── collaboration/
│           ├── yjs-store-sync.test.ts
│           └── user-colors.test.ts
├── .env.example                       # Updated with new vars
```

---

## Task 1: User Identity & Colors

**Files:**
- Create: `src/collaboration/user-identity.ts`
- Create: `src/collaboration/user-colors.ts`
- Test: `src/__tests__/collaboration/user-colors.test.ts`

- [ ] **Step 1: Write failing tests for user colors**

Create `src/__tests__/collaboration/user-colors.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { getUserColor, USER_COLORS } from '../../collaboration/user-colors'

describe('getUserColor', () => {
  it('returns a color from the palette', () => {
    const color = getUserColor('user-123')
    expect(USER_COLORS).toContain(color)
  })

  it('returns the same color for the same userId', () => {
    const a = getUserColor('user-abc')
    const b = getUserColor('user-abc')
    expect(a).toBe(b)
  })

  it('returns different colors for different userIds', () => {
    const colors = new Set([
      getUserColor('alice'),
      getUserColor('bob'),
      getUserColor('charlie'),
      getUserColor('dave'),
    ])
    // At least 2 distinct colors out of 4 users
    expect(colors.size).toBeGreaterThanOrEqual(2)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/collaboration/user-colors.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement user-colors.ts**

Create `src/collaboration/user-colors.ts`:

```typescript
export const USER_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
  '#14b8a6', '#f43f5e', '#6366f1', '#a855f7',
]

export function getUserColor(userId: string): string {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i)
    hash = hash & hash
  }
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length]
}
```

- [ ] **Step 4: Implement user-identity.ts**

Create `src/collaboration/user-identity.ts`:

```typescript
import { v4 as uuidv4 } from 'uuid'

const USER_ID_KEY = 'sd-toolkit-user-id'
const USER_NAME_KEY = 'sd-toolkit-user-name'

export function getUserId(): string {
  let id = localStorage.getItem(USER_ID_KEY)
  if (!id) {
    id = uuidv4()
    localStorage.setItem(USER_ID_KEY, id)
  }
  return id
}

export function getUserName(): string {
  return localStorage.getItem(USER_NAME_KEY) || 'Anonymous'
}

export function setUserName(name: string): void {
  localStorage.setItem(USER_NAME_KEY, name)
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/collaboration/user-colors.test.ts`
Expected: All 3 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add src/collaboration/user-colors.ts src/collaboration/user-identity.ts src/__tests__/collaboration/user-colors.test.ts
git commit -m "feat: add user identity (localStorage) and deterministic color assignment"
```

---

## Task 2: Yjs ↔ Zustand Sync Engine

**Files:**
- Create: `src/collaboration/yjs-store-sync.ts`
- Test: `src/__tests__/collaboration/yjs-store-sync.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/collaboration/yjs-store-sync.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import * as Y from 'yjs'
import {
  elementToYMap,
  yMapToElement,
  applyLocalChange,
  hydrateStoreFromYDoc,
  setupYjsObserver,
} from '../../collaboration/yjs-store-sync'
import type { BaseElement } from '../../types/elements'

function makeElement(id: string, overrides: Partial<BaseElement> = {}): BaseElement {
  return {
    id,
    type: 'rect',
    x: 100,
    y: 200,
    width: 150,
    height: 80,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: 0,
    style: { fill: '#f8f9fa', stroke: '#495057', strokeWidth: 1.5 },
    metadata: {},
    ...overrides,
  }
}

describe('elementToYMap', () => {
  it('converts a BaseElement to a Y.Map with all fields', () => {
    const ydoc = new Y.Doc()
    const el = makeElement('test-1', { x: 50, metadata: { text: 'Hello' } })
    const ymap = elementToYMap(ydoc, el)
    expect(ymap.get('id')).toBe('test-1')
    expect(ymap.get('type')).toBe('rect')
    expect(ymap.get('x')).toBe(50)
    expect(ymap.get('metadata')).toEqual({ text: 'Hello' })
  })
})

describe('yMapToElement', () => {
  it('converts a Y.Map back to a BaseElement', () => {
    const ydoc = new Y.Doc()
    const el = makeElement('test-2')
    const ymap = elementToYMap(ydoc, el)
    const result = yMapToElement(ymap)
    expect(result.id).toBe('test-2')
    expect(result.type).toBe('rect')
    expect(result.x).toBe(100)
    expect(result.style).toEqual({ fill: '#f8f9fa', stroke: '#495057', strokeWidth: 1.5 })
  })
})

describe('applyLocalChange', () => {
  it('updates specific fields on an existing Y.Map element', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements')
    const el = makeElement('test-3')
    yElements.set('test-3', elementToYMap(ydoc, el))

    applyLocalChange(yElements, 'test-3', { x: 300, y: 400 })

    const ymap = yElements.get('test-3') as Y.Map<unknown>
    expect(ymap.get('x')).toBe(300)
    expect(ymap.get('y')).toBe(400)
    // Unchanged fields preserved
    expect(ymap.get('width')).toBe(150)
  })
})

describe('hydrateStoreFromYDoc', () => {
  it('converts all Y.Map elements to a Record', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements')
    yElements.set('a', elementToYMap(ydoc, makeElement('a')))
    yElements.set('b', elementToYMap(ydoc, makeElement('b', { type: 'circle' })))

    const result = hydrateStoreFromYDoc(yElements)
    expect(Object.keys(result)).toEqual(['a', 'b'])
    expect(result['a'].type).toBe('rect')
    expect(result['b'].type).toBe('circle')
  })
})

describe('setupYjsObserver', () => {
  it('calls the callback when elements are added', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements')
    const updates: Record<string, any>[] = []

    setupYjsObserver(yElements, (elements) => {
      updates.push({ ...elements })
    })

    ydoc.transact(() => {
      yElements.set('new-el', elementToYMap(ydoc, makeElement('new-el')))
    })

    expect(updates.length).toBe(1)
    expect(updates[0]['new-el']).toBeDefined()
    expect(updates[0]['new-el'].id).toBe('new-el')
  })

  it('calls the callback when elements are removed', () => {
    const ydoc = new Y.Doc()
    const yElements = ydoc.getMap('elements')
    yElements.set('del-el', elementToYMap(ydoc, makeElement('del-el')))

    const updates: Record<string, any>[] = []
    setupYjsObserver(yElements, (elements) => {
      updates.push({ ...elements })
    })

    ydoc.transact(() => {
      yElements.delete('del-el')
    })

    expect(updates.length).toBe(1)
    expect(updates[0]['del-el']).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/__tests__/collaboration/yjs-store-sync.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Install Yjs dependencies**

```bash
npm install yjs y-websocket
```

- [ ] **Step 4: Implement yjs-store-sync.ts**

Create `src/collaboration/yjs-store-sync.ts`:

```typescript
import * as Y from 'yjs'
import type { BaseElement, DiagramElement } from '../types/elements'

/**
 * Convert a Zustand element to a Yjs Y.Map.
 * Each property is stored as a separate Y.Map entry for fine-grained merging.
 */
export function elementToYMap(ydoc: Y.Doc, element: DiagramElement): Y.Map<unknown> {
  const ymap = new Y.Map<unknown>()
  for (const [key, value] of Object.entries(element)) {
    // Store objects (style, metadata) as plain JSON — they're small and rarely conflicting
    ymap.set(key, value)
  }
  return ymap
}

/**
 * Convert a Yjs Y.Map back to a Zustand element.
 */
export function yMapToElement(ymap: Y.Map<unknown>): DiagramElement {
  const obj: Record<string, unknown> = {}
  ymap.forEach((value, key) => {
    obj[key] = value
  })
  return obj as unknown as DiagramElement
}

/**
 * Apply a partial update to an existing element in the Y.Doc.
 * Only changed fields are written — this minimizes CRDT conflicts.
 */
export function applyLocalChange(
  yElements: Y.Map<Y.Map<unknown>>,
  elementId: string,
  changes: Partial<DiagramElement>,
): void {
  const ymap = yElements.get(elementId)
  if (!ymap) return
  for (const [key, value] of Object.entries(changes)) {
    ymap.set(key, value)
  }
}

/**
 * Add a new element to the Y.Doc.
 */
export function addElementToYDoc(
  ydoc: Y.Doc,
  yElements: Y.Map<Y.Map<unknown>>,
  element: DiagramElement,
): void {
  yElements.set(element.id, elementToYMap(ydoc, element))
}

/**
 * Remove elements from the Y.Doc.
 */
export function removeElementsFromYDoc(
  yElements: Y.Map<Y.Map<unknown>>,
  ids: string[],
): void {
  for (const id of ids) {
    yElements.delete(id)
  }
}

/**
 * Hydrate Zustand store from the full Y.Doc state.
 * Called on initial sync and reconnection.
 */
export function hydrateStoreFromYDoc(
  yElements: Y.Map<Y.Map<unknown>>,
): Record<string, DiagramElement> {
  const elements: Record<string, DiagramElement> = {}
  yElements.forEach((ymap, key) => {
    elements[key] = yMapToElement(ymap)
  })
  return elements
}

/**
 * Set up an observer on the Y.Doc elements map.
 * Calls the callback with the full elements Record whenever anything changes.
 */
export function setupYjsObserver(
  yElements: Y.Map<Y.Map<unknown>>,
  onUpdate: (elements: Record<string, DiagramElement>) => void,
): () => void {
  const handler = () => {
    onUpdate(hydrateStoreFromYDoc(yElements))
  }
  yElements.observeDeep(handler)
  return () => yElements.unobserveDeep(handler)
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/__tests__/collaboration/yjs-store-sync.test.ts`
Expected: All 5 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add src/collaboration/yjs-store-sync.ts src/__tests__/collaboration/yjs-store-sync.test.ts
git commit -m "feat: add Yjs ↔ Zustand sync engine with serialization and observer"
```

---

## Task 3: Yjs WebSocket Provider

**Files:**
- Create: `src/collaboration/yjs-provider.ts`
- Modify: `.env.example`

- [ ] **Step 1: Implement yjs-provider.ts**

Create `src/collaboration/yjs-provider.ts`:

```typescript
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'

export interface YjsConnection {
  ydoc: Y.Doc
  provider: WebsocketProvider
  yElements: Y.Map<Y.Map<unknown>>
  undoManager: Y.UndoManager
  destroy: () => void
}

/**
 * Create a Yjs connection for a document.
 * Connects to the y-websocket server and returns the Y.Doc + provider.
 */
export function createYjsConnection(documentId: string): YjsConnection {
  const wsUrl = import.meta.env.VITE_YJS_WEBSOCKET_URL || 'ws://localhost:4444'

  const ydoc = new Y.Doc()
  const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>

  const provider = new WebsocketProvider(wsUrl, documentId, ydoc)

  // UndoManager tracks only local changes for per-user undo
  const undoManager = new Y.UndoManager(yElements, {
    trackedOrigins: new Set([null]), // Track changes without a specific origin (local)
  })

  const destroy = () => {
    undoManager.destroy()
    provider.disconnect()
    ydoc.destroy()
  }

  return { ydoc, provider, yElements, undoManager, destroy }
}
```

- [ ] **Step 2: Update .env.example**

Append to `.env.example`:

```env

# Collaboration
VITE_YJS_WEBSOCKET_URL=ws://localhost:4444
```

Update `src/env.d.ts` — add to ImportMetaEnv:

```typescript
readonly VITE_YJS_WEBSOCKET_URL: string
```

- [ ] **Step 3: Commit**

```bash
git add src/collaboration/yjs-provider.ts .env.example src/env.d.ts
git commit -m "feat: add Yjs WebSocket provider with UndoManager"
```

---

## Task 4: Supabase Awareness (Cursors & Presence)

**Files:**
- Create: `src/collaboration/awareness.ts`

- [ ] **Step 1: Install Supabase client**

```bash
npm install @supabase/supabase-js
```

- [ ] **Step 2: Implement awareness.ts**

Create `src/collaboration/awareness.ts`:

```typescript
import { createClient, type RealtimeChannel } from '@supabase/supabase-js'
import { getUserColor } from './user-colors'

export interface RemoteUser {
  userId: string
  userName: string
  color: string
  cursor: { x: number; y: number } | null
  selectedIds: string[]
  lastSeen: number
}

export interface AwarenessState {
  userId: string
  userName: string
  color: string
  cursor: { x: number; y: number } | null
  selectedIds: string[]
}

export interface AwarenessConnection {
  broadcast: (state: Partial<AwarenessState>) => void
  destroy: () => void
}

/**
 * Set up Supabase Realtime Broadcast for awareness (cursors, presence).
 */
export function createAwarenessConnection(
  documentId: string,
  localUserId: string,
  localUserName: string,
  onRemoteUpdate: (users: Map<string, RemoteUser>) => void,
): AwarenessConnection {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    // No Supabase configured — return a no-op awareness
    return {
      broadcast: () => {},
      destroy: () => {},
    }
  }

  const supabase = createClient(supabaseUrl, supabaseKey)
  const remoteUsers = new Map<string, RemoteUser>()
  const localColor = getUserColor(localUserId)

  let localState: AwarenessState = {
    userId: localUserId,
    userName: localUserName,
    color: localColor,
    cursor: null,
    selectedIds: [],
  }

  const channel: RealtimeChannel = supabase.channel(`doc:${documentId}`, {
    config: { broadcast: { self: false } },
  })

  channel
    .on('broadcast', { event: 'awareness' }, ({ payload }) => {
      const data = payload as AwarenessState
      if (data.userId === localUserId) return

      remoteUsers.set(data.userId, {
        ...data,
        color: getUserColor(data.userId),
        lastSeen: Date.now(),
      })

      onRemoteUpdate(new Map(remoteUsers))
    })
    .on('broadcast', { event: 'leave' }, ({ payload }) => {
      const { userId } = payload as { userId: string }
      remoteUsers.delete(userId)
      onRemoteUpdate(new Map(remoteUsers))
    })
    .subscribe()

  // Clean up stale users every 10 seconds
  const cleanupInterval = setInterval(() => {
    const now = Date.now()
    let changed = false
    for (const [id, user] of remoteUsers) {
      if (now - user.lastSeen > 15000) {
        remoteUsers.delete(id)
        changed = true
      }
    }
    if (changed) onRemoteUpdate(new Map(remoteUsers))
  }, 10000)

  const broadcast = (partial: Partial<AwarenessState>) => {
    localState = { ...localState, ...partial }
    channel.send({
      type: 'broadcast',
      event: 'awareness',
      payload: localState,
    })
  }

  // Send presence heartbeat every 3 seconds
  const heartbeatInterval = setInterval(() => {
    broadcast({})
  }, 3000)

  const destroy = () => {
    clearInterval(cleanupInterval)
    clearInterval(heartbeatInterval)
    channel.send({
      type: 'broadcast',
      event: 'leave',
      payload: { userId: localUserId },
    })
    supabase.removeChannel(channel)
  }

  return { broadcast, destroy }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/collaboration/awareness.ts
git commit -m "feat: add Supabase Realtime awareness for cursors and presence"
```

---

## Task 5: Store Refactor — Collaborative Mode

**Files:**
- Modify: `src/stores/editor-store.ts`

- [ ] **Step 1: Read current store**

Read `src/stores/editor-store.ts` to understand the full current implementation before making changes.

- [ ] **Step 2: Add collaboration state and types to store interface**

Add these imports and types at the top of editor-store.ts:

```typescript
import type { RemoteUser } from '../collaboration/awareness'
```

Add to the EditorStore interface:

```typescript
// Collaboration
collaborative: boolean
documentId: string | null
remoteUsers: Map<string, RemoteUser>
yDoc: any | null  // Y.Doc reference (typed as any to avoid importing yjs in store)
yElements: any | null  // Y.Map reference

setCollaborative: (collaborative: boolean, documentId?: string) => void
setRemoteUsers: (users: Map<string, RemoteUser>) => void
setYjsRefs: (yDoc: any, yElements: any) => void
```

- [ ] **Step 3: Add collaboration state initialization**

In the store implementation, add initial state:

```typescript
collaborative: false,
documentId: null,
remoteUsers: new Map(),
yDoc: null,
yElements: null,
```

Add the setter implementations:

```typescript
setCollaborative: (collaborative, documentId) => set({ collaborative, documentId: documentId ?? null }),
setRemoteUsers: (users) => set({ remoteUsers: users }),
setYjsRefs: (yDoc, yElements) => set({ yDoc, yElements }),
```

- [ ] **Step 4: Modify element mutations for collaborative mode**

The key change: when `collaborative` is true, element mutations write to Y.Doc instead of directly to Zustand. The Yjs observer will then update Zustand.

For `addElement`: In collaborative mode, after creating the element, call `addElementToYDoc()` instead of the history command. The Yjs observer will update the store.

For `updateElement`: In collaborative mode, call `applyLocalChange()` instead of the history command.

For `removeElements`: In collaborative mode, call `removeElementsFromYDoc()`.

For undo/redo: In collaborative mode, use `yUndoManager.undo()` / `yUndoManager.redo()` instead of `history.undo()` / `history.redo()`.

The pattern for each mutation:

```typescript
addElement: (opts) => {
  const element = createElement(opts)
  const state = get()

  if (state.collaborative && state.yDoc && state.yElements) {
    // Collaborative mode: write to Y.Doc, observer updates store
    const { addElementToYDoc } = require('../collaboration/yjs-store-sync')
    addElementToYDoc(state.yDoc, state.yElements, element)
    return element.id
  }

  // Local mode: use HistoryManager as before
  const cmd = { /* existing command pattern */ }
  history.execute(cmd)
  return element.id
},
```

Apply this pattern to `addElement`, `addConnector`, `updateElement`, `removeElements`, `duplicateSelected`, and `paste`.

For undo/redo:

```typescript
undo: () => {
  const state = get()
  if (state.collaborative && state.yDoc) {
    // Y.UndoManager is stored on the yDoc — access it from the provider
    // This will be called from the collaboration hook which has the undoManager ref
    return
  }
  history.undo()
},
```

Actually, the undo/redo for collaborative mode should be handled by the collaboration hook that holds the `Y.UndoManager` reference. Add a `yUndoManager` ref to the store:

```typescript
yUndoManager: any | null
setYjsRefs: (yDoc: any, yElements: any, yUndoManager: any) => void
```

Then undo/redo becomes:

```typescript
undo: () => {
  const state = get()
  if (state.collaborative && state.yUndoManager) {
    state.yUndoManager.undo()
    return
  }
  history.undo()
},

redo: () => {
  const state = get()
  if (state.collaborative && state.yUndoManager) {
    state.yUndoManager.redo()
    return
  }
  history.redo()
},
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run`
Expected: All existing tests pass (local mode unchanged).

- [ ] **Step 6: Commit**

```bash
git add src/stores/editor-store.ts
git commit -m "feat: add collaborative mode to editor store with Yjs mutation path"
```

---

## Task 6: Collaboration Hook

**Files:**
- Create: `src/hooks/useCollaboration.ts`

- [ ] **Step 1: Implement the hook**

Create `src/hooks/useCollaboration.ts`:

```typescript
import { useEffect, useRef } from 'react'
import { useEditorStore } from './useEditorStore'
import { createYjsConnection, type YjsConnection } from '../collaboration/yjs-provider'
import {
  setupYjsObserver,
  hydrateStoreFromYDoc,
} from '../collaboration/yjs-store-sync'
import {
  createAwarenessConnection,
  type AwarenessConnection,
} from '../collaboration/awareness'
import { getUserId, getUserName } from '../collaboration/user-identity'

/**
 * Hook that manages the full collaboration lifecycle.
 * Call with a documentId to connect, or null to disconnect.
 */
export function useCollaboration(documentId: string | null) {
  const setCollaborative = useEditorStore((s) => s.setCollaborative)
  const setRemoteUsers = useEditorStore((s) => s.setRemoteUsers)
  const setYjsRefs = useEditorStore((s) => s.setYjsRefs)
  const selectedIds = useEditorStore((s) => s.selectedIds)
  const viewport = useEditorStore((s) => s.viewport)

  const yjsRef = useRef<YjsConnection | null>(null)
  const awarenessRef = useRef<AwarenessConnection | null>(null)

  // Connect/disconnect on documentId change
  useEffect(() => {
    if (!documentId) {
      // Disconnect
      yjsRef.current?.destroy()
      awarenessRef.current?.destroy()
      yjsRef.current = null
      awarenessRef.current = null
      setCollaborative(false)
      setYjsRefs(null, null, null)
      return
    }

    // Connect
    const userId = getUserId()
    const userName = getUserName()

    // 1. Set up Yjs
    const yjs = createYjsConnection(documentId)
    yjsRef.current = yjs

    // 2. Set store refs so mutations go through Y.Doc
    setYjsRefs(yjs.ydoc, yjs.yElements, yjs.undoManager)
    setCollaborative(true, documentId)

    // 3. Observe Y.Doc changes → update Zustand store
    const unobserve = setupYjsObserver(yjs.yElements, (elements) => {
      // Directly set elements in store (bypass history/yjs path)
      useEditorStore.getState?.()
      // We need direct store access — import the store
    })

    // Wait for initial sync, then hydrate
    yjs.provider.on('sync', (synced: boolean) => {
      if (synced) {
        const elements = hydrateStoreFromYDoc(yjs.yElements)
        // Set elements directly on the store
      }
    })

    // 4. Set up awareness
    const awareness = createAwarenessConnection(
      documentId,
      userId,
      userName,
      (users) => setRemoteUsers(users),
    )
    awarenessRef.current = awareness

    return () => {
      unobserve()
      yjs.destroy()
      awareness.destroy()
      setCollaborative(false)
      setYjsRefs(null, null, null)
    }
  }, [documentId, setCollaborative, setRemoteUsers, setYjsRefs])

  // Broadcast cursor position on mouse move
  const broadcastCursor = (canvasX: number, canvasY: number) => {
    awarenessRef.current?.broadcast({
      cursor: { x: canvasX, y: canvasY },
    })
  }

  // Broadcast selection changes
  useEffect(() => {
    awarenessRef.current?.broadcast({
      selectedIds: Array.from(selectedIds),
    })
  }, [selectedIds])

  // Clear cursor when mouse leaves canvas
  const clearCursor = () => {
    awarenessRef.current?.broadcast({ cursor: null })
  }

  return { broadcastCursor, clearCursor }
}
```

Note: The observer and hydration need direct store access. The implementer should use the store context or import `createEditorStore` and use `store.setState()` directly. The exact wiring depends on how the store is accessed — the implementer should read the existing `useEditorStore` hook and store setup in `App.tsx` to determine the best approach. The key requirement: `setupYjsObserver` callback must call `store.setState({ elements })` to update the store without going through the collaborative mutation path (avoid infinite loops).

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useCollaboration.ts
git commit -m "feat: add useCollaboration hook for full lifecycle management"
```

---

## Task 7: Remote Cursors Component

**Files:**
- Create: `src/components/Cursors/RemoteCursors.tsx`

- [ ] **Step 1: Implement RemoteCursors**

Create `src/components/Cursors/RemoteCursors.tsx`:

```tsx
import { useRef, useEffect, useState } from 'react'
import { Group, Line, Text, Rect } from 'react-konva'
import { useEditorStore } from '../../hooks/useEditorStore'
import type { RemoteUser } from '../../collaboration/awareness'

interface CursorProps {
  user: RemoteUser
}

function RemoteCursor({ user }: CursorProps) {
  const [pos, setPos] = useState(user.cursor)
  const targetRef = useRef(user.cursor)

  // Smooth interpolation (lerp)
  useEffect(() => {
    targetRef.current = user.cursor
  }, [user.cursor])

  useEffect(() => {
    let animId: number
    const animate = () => {
      setPos((prev) => {
        if (!targetRef.current) return null
        if (!prev) return targetRef.current
        return {
          x: prev.x + (targetRef.current.x - prev.x) * 0.3,
          y: prev.y + (targetRef.current.y - prev.y) * 0.3,
        }
      })
      animId = requestAnimationFrame(animate)
    }
    animId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animId)
  }, [])

  if (!pos) return null

  const elapsed = Date.now() - user.lastSeen
  const opacity = elapsed > 5000 ? Math.max(0, 1 - (elapsed - 5000) / 5000) : 1

  if (opacity <= 0) return null

  return (
    <Group x={pos.x} y={pos.y} opacity={opacity} listening={false}>
      {/* Cursor arrow */}
      <Line
        points={[0, 0, 0, 16, 4, 12, 10, 18, 12, 16, 6, 10, 12, 10]}
        fill={user.color}
        stroke="#fff"
        strokeWidth={0.5}
        closed
      />
      {/* Name label */}
      <Rect
        x={14}
        y={12}
        width={user.userName.length * 7 + 12}
        height={18}
        fill={user.color}
        cornerRadius={3}
      />
      <Text
        x={20}
        y={14}
        text={user.userName}
        fontSize={11}
        fontFamily="Inter, sans-serif"
        fill="#fff"
      />
    </Group>
  )
}

export function RemoteCursors() {
  const remoteUsers = useEditorStore((s) => s.remoteUsers)

  return (
    <>
      {Array.from(remoteUsers.values()).map((user) => (
        <RemoteCursor key={user.userId} user={user} />
      ))}
    </>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/Cursors/RemoteCursors.tsx
git commit -m "feat: add RemoteCursors component with smooth interpolation"
```

---

## Task 8: Presence Bar Component

**Files:**
- Create: `src/components/Presence/PresenceBar.tsx`

- [ ] **Step 1: Implement PresenceBar**

Create `src/components/Presence/PresenceBar.tsx`:

```tsx
import { useEditorStore } from '../../hooks/useEditorStore'
import { getUserId } from '../../collaboration/user-identity'
import { getUserColor } from '../../collaboration/user-colors'

export function PresenceBar() {
  const remoteUsers = useEditorStore((s) => s.remoteUsers)
  const collaborative = useEditorStore((s) => s.collaborative)

  if (!collaborative) return null

  const localUserId = getUserId()
  const localColor = getUserColor(localUserId)
  const remoteList = Array.from(remoteUsers.values())
  const maxVisible = 8
  const visible = remoteList.slice(0, maxVisible)
  const overflow = remoteList.length - maxVisible

  return (
    <div className="presence-bar">
      {/* Local user */}
      <div
        className="presence-avatar"
        style={{ backgroundColor: localColor }}
        title="You"
      >
        You
      </div>
      {/* Remote users */}
      {visible.map((user) => (
        <div
          key={user.userId}
          className="presence-avatar"
          style={{ backgroundColor: user.color }}
          title={user.userName}
        >
          {user.userName.slice(0, 2).toUpperCase()}
        </div>
      ))}
      {overflow > 0 && (
        <div className="presence-overflow">+{overflow}</div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Add CSS**

Append to `src/App.css`:

```css
/* Presence Bar */
.presence-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: 12px;
}

.presence-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 600;
  color: #fff;
  border: 2px solid #181825;
  flex-shrink: 0;
}

.presence-overflow {
  font-size: 11px;
  color: #6c7086;
  padding: 0 4px;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/Presence/PresenceBar.tsx src/App.css
git commit -m "feat: add PresenceBar component showing connected users"
```

---

## Task 9: Wire Collaboration into App & Canvas

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/Canvas/Canvas.tsx`
- Modify: `src/components/Toolbar/Toolbar.tsx`

- [ ] **Step 1: Wire useCollaboration hook into App**

In `src/App.tsx`, update `AppInner`:

```tsx
import { useCollaboration } from './hooks/useCollaboration'
import { PresenceBar } from './components/Presence/PresenceBar'

function AppInner() {
  useKeyboardShortcuts()
  const [exportOpen, setExportOpen] = useState(false)
  const canvasRef = useRef<CanvasHandle>(null)

  // For now, use a hardcoded document ID for testing
  // In SP3, this comes from URL routing
  const documentId = 'test-document'
  const { broadcastCursor, clearCursor } = useCollaboration(documentId)

  // Pass broadcastCursor and clearCursor to Canvas
  return (
    <div className="app">
      <Toolbar onExport={() => setExportOpen(true)} />
      <div className="workspace">
        <div className="left-panel">
          <ShapePalette />
          <LayersPanel />
        </div>
        <main className="canvas-area">
          <Canvas
            ref={canvasRef}
            onCursorMove={broadcastCursor}
            onCursorLeave={clearCursor}
          />
          <Minimap />
        </main>
        <PropertiesPanel />
      </div>
      <ExportDialog ... />
    </div>
  )
}
```

- [ ] **Step 2: Update Canvas to broadcast cursor and render remote cursors**

In `src/components/Canvas/Canvas.tsx`:

Add props to Canvas:
```typescript
interface CanvasProps {
  onCursorMove?: (x: number, y: number) => void
  onCursorLeave?: () => void
}
```

Update forwardRef signature to accept props.

In `handleMouseMove`, after existing logic, add:
```typescript
// Broadcast cursor position for collaboration
if (onCursorMove) {
  const pointer = stageRef.current?.getPointerPosition()
  if (pointer) {
    const canvasPoint = screenToCanvas(pointer, viewport)
    onCursorMove(canvasPoint.x, canvasPoint.y)
  }
}
```

Add `onMouseLeave` to the Stage:
```tsx
onMouseLeave={() => onCursorLeave?.()}
```

Import and render RemoteCursors in a new Layer on top:
```tsx
import { RemoteCursors } from './Cursors/RemoteCursors'

// In JSX, add a second Layer after the main one:
<Layer x={viewport.x} y={viewport.y} scaleX={viewport.zoom} scaleY={viewport.zoom}>
  <RemoteCursors />
</Layer>
```

- [ ] **Step 3: Add PresenceBar to Toolbar**

In `src/components/Toolbar/Toolbar.tsx`, add after the zoom display:

```tsx
import { PresenceBar } from '../Presence/PresenceBar'

// After <span className="toolbar-zoom">...
<PresenceBar />
```

- [ ] **Step 4: Add colored selection outlines for remote users**

In `src/components/Canvas/Canvas.tsx`, render remote selection outlines:

```tsx
import { Rect as KonvaRect } from 'react-konva'

// Inside the main Layer, after elements but before SnapGuides:
{Array.from(remoteUsers.values()).map((user) =>
  user.selectedIds.map((id) => {
    const el = elements[id]
    if (!el) return null
    return (
      <KonvaRect
        key={`remote-sel-${user.userId}-${id}`}
        x={el.x - 3}
        y={el.y - 3}
        width={el.width + 6}
        height={el.height + 6}
        stroke={user.color}
        strokeWidth={2}
        dash={[4, 4]}
        listening={false}
      />
    )
  })
)}
```

Read `remoteUsers` from the store:
```typescript
const remoteUsers = useEditorStore((s) => s.remoteUsers)
```

- [ ] **Step 5: Run build and tests**

Run: `npm run build` — zero errors
Run: `npx vitest run` — all tests pass

- [ ] **Step 6: Commit**

```bash
git add src/App.tsx src/components/Canvas/Canvas.tsx src/components/Toolbar/Toolbar.tsx
git commit -m "feat: wire collaboration into App, Canvas, and Toolbar"
```

---

## Task 10: y-websocket Server

**Files:**
- Create: `server/package.json`
- Create: `server/tsconfig.json`
- Create: `server/src/index.ts`
- Create: `server/src/supabase-persistence.ts`
- Create: `server/.env.example`
- Create: `server/Dockerfile`

- [ ] **Step 1: Initialize server project**

```bash
mkdir -p server/src
cd server
npm init -y
npm install y-websocket y-leveldb yjs ws dotenv @supabase/supabase-js
npm install -D typescript @types/node @types/ws
```

- [ ] **Step 2: Create server/tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*"]
}
```

- [ ] **Step 3: Create server/.env.example**

```env
PORT=4444
LEVELDB_PATH=./yjs-data
SUPABASE_URL=
SUPABASE_SERVICE_KEY=
SNAPSHOT_INTERVAL_MS=60000
```

- [ ] **Step 4: Implement supabase-persistence.ts**

Create `server/src/supabase-persistence.ts`:

```typescript
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import * as Y from 'yjs'

let supabase: SupabaseClient | null = null

function getSupabase(): SupabaseClient | null {
  if (supabase) return supabase
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_KEY
  if (!url || !key) return null
  supabase = createClient(url, key)
  return supabase
}

/**
 * Load a Yjs document state from Supabase PostgreSQL.
 * Returns null if no snapshot exists.
 */
export async function loadFromSupabase(documentId: string): Promise<Uint8Array | null> {
  const client = getSupabase()
  if (!client) return null

  const { data, error } = await client
    .from('document_snapshots')
    .select('yjs_state')
    .eq('document_id', documentId)
    .single()

  if (error || !data) return null

  // yjs_state is stored as base64 in PostgreSQL bytea
  const base64 = data.yjs_state
  if (typeof base64 === 'string') {
    return Uint8Array.from(Buffer.from(base64, 'base64'))
  }
  return null
}

/**
 * Save a Yjs document state to Supabase PostgreSQL.
 * Upserts the snapshot for the document.
 */
export async function saveToSupabase(documentId: string, ydoc: Y.Doc): Promise<void> {
  const client = getSupabase()
  if (!client) return

  const state = Y.encodeStateAsUpdate(ydoc)
  const base64 = Buffer.from(state).toString('base64')

  await client
    .from('document_snapshots')
    .upsert(
      {
        document_id: documentId,
        yjs_state: base64,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'document_id' },
    )
}

/**
 * Start periodic snapshot job.
 * Tracks dirty documents and snapshots them at the configured interval.
 */
export function startSnapshotJob(
  getDocs: () => Map<string, Y.Doc>,
  intervalMs: number,
): () => void {
  const dirtyDocs = new Set<string>()

  const interval = setInterval(async () => {
    const docs = getDocs()
    for (const [docName, ydoc] of docs) {
      if (dirtyDocs.has(docName)) {
        await saveToSupabase(docName, ydoc)
        dirtyDocs.delete(docName)
      }
    }
  }, intervalMs)

  return () => clearInterval(interval)
}
```

- [ ] **Step 5: Implement server/src/index.ts**

Create `server/src/index.ts`:

```typescript
import 'dotenv/config'
import { WebSocketServer } from 'ws'
import { setupWSConnection, docs } from 'y-websocket/bin/utils'
import { LeveldbPersistence } from 'y-leveldb'
import { loadFromSupabase, startSnapshotJob } from './supabase-persistence'
import * as Y from 'yjs'

const PORT = parseInt(process.env.PORT || '4444', 10)
const LEVELDB_PATH = process.env.LEVELDB_PATH || './yjs-data'
const SNAPSHOT_INTERVAL = parseInt(process.env.SNAPSHOT_INTERVAL_MS || '60000', 10)

// LevelDB persistence
const ldb = new LeveldbPersistence(LEVELDB_PATH)

// Override the default doc loading to check LevelDB first, then Supabase
const originalGetYDoc = (docName: string): Y.Doc => {
  const existingDoc = docs.get(docName)
  if (existingDoc) return existingDoc

  const ydoc = new Y.Doc()
  docs.set(docName, ydoc)

  // Load from LevelDB (async, but y-websocket handles pending state)
  ldb.getYDoc(docName).then((persistedDoc) => {
    const update = Y.encodeStateAsUpdate(persistedDoc)
    Y.applyUpdate(ydoc, update)
    persistedDoc.destroy()
  }).catch(async () => {
    // LevelDB miss — try Supabase
    const snapshot = await loadFromSupabase(docName)
    if (snapshot) {
      Y.applyUpdate(ydoc, snapshot)
    }
  })

  // Persist changes to LevelDB on update
  ydoc.on('update', (update: Uint8Array) => {
    ldb.storeUpdate(docName, update)
  })

  return ydoc
}

// WebSocket server
const wss = new WebSocketServer({ port: PORT })

wss.on('connection', (ws, req) => {
  setupWSConnection(ws, req, {
    docName: req.url?.slice(1) || 'default',
    gc: true,
  })
})

// Start periodic Supabase snapshots
const stopSnapshots = startSnapshotJob(() => docs, SNAPSHOT_INTERVAL)

console.log(`y-websocket server running on port ${PORT}`)
console.log(`LevelDB path: ${LEVELDB_PATH}`)
console.log(`Snapshot interval: ${SNAPSHOT_INTERVAL}ms`)

// Graceful shutdown
process.on('SIGTERM', () => {
  stopSnapshots()
  wss.close()
  process.exit(0)
})
```

- [ ] **Step 6: Create Dockerfile**

Create `server/Dockerfile`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY src/ ./src/
EXPOSE 4444
CMD ["node", "src/index.js"]
```

- [ ] **Step 7: Add build script to server/package.json**

Update `server/package.json` scripts:

```json
{
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "npx tsx src/index.ts"
  }
}
```

- [ ] **Step 8: Verify server compiles**

```bash
cd server && npx tsc --noEmit && cd ..
```

- [ ] **Step 9: Commit**

```bash
git add server/
git commit -m "feat: add y-websocket server with LevelDB + Supabase PostgreSQL persistence"
```

---

## Task 11: Integration Test & Verify Build

- [ ] **Step 1: Run frontend tests**

Run: `npx vitest run`
Expected: All tests pass (existing + new collaboration tests).

- [ ] **Step 2: Run frontend build**

Run: `npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Verify server compiles**

Run: `cd server && npx tsc --noEmit && cd ..`
Expected: No errors.

- [ ] **Step 4: Manual smoke test (two tabs)**

1. Start y-websocket server: `cd server && npx tsx src/index.ts`
2. Start frontend: `npm run dev`
3. Open two browser tabs to `localhost:3000`
4. In tab 1: add a rectangle, move it around
5. In tab 2: verify the rectangle appears and moves match
6. In tab 2: add a circle
7. In tab 1: verify the circle appears
8. Check presence bar shows two users
9. Check remote cursors appear on canvas
10. Check colored selection outlines

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "feat: complete real-time collaboration — Yjs sync, cursors, presence, y-websocket server"
```
