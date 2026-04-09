# SD Toolkit — Sub-project 2: Real-time Collaboration Layer

**Date:** 2026-04-09
**Status:** Draft
**Depends on:** Sub-project 1 (Core Canvas Engine) — complete

## Overview

Add real-time collaboration to SD Toolkit so multiple banking solution architects can simultaneously edit the same diagram. Full Figma-style experience: live cursors with usernames, colored selection outlines per user, presence indicators, and conflict-free concurrent editing via CRDTs.

## Architecture

### System Overview

```
┌─────────────────────────────────────────────────────┐
│  Browser (React SPA)                                │
│                                                     │
│  ┌──────────┐   ┌───────────────┐   ┌───────────┐  │
│  │ Zustand   │◄──│ Yjs Y.Doc     │──►│ Awareness │  │
│  │ Store     │   │ (shared map)  │   │ (cursors) │  │
│  └──────────┘   └───────┬───────┘   └─────┬─────┘  │
│                         │                  │        │
└─────────────────────────┼──────────────────┼────────┘
                          │ WebSocket        │ Supabase
                          │ (Yjs sync)       │ Realtime
                          ▼                  ▼
              ┌──────────────────┐   ┌──────────────┐
              │  y-websocket     │   │  Supabase    │
              │  (VPS: Fly.io)   │   │  Realtime    │
              │                  │   │  Broadcast   │
              │  ┌────────────┐  │   └──────────────┘
              │  │ LevelDB    │  │
              │  │ (hot cache)│  │
              │  └─────┬──────┘  │
              │        │ periodic│
              │        ▼ snapshot│
              │  ┌────────────┐  │
              │  │ Supabase   │  │
              │  │ PostgreSQL │  │
              │  └────────────┘  │
              └──────────────────┘
```

### Component Responsibilities

- **Yjs Y.Doc:** Source of truth for document state. A CRDT shared document containing a `Y.Map` that mirrors the Zustand `elements` map. Handles conflict resolution automatically.
- **y-websocket server:** Syncs Yjs updates between all connected clients via WebSocket. Persists to LevelDB (hot cache) and periodically snapshots to Supabase PostgreSQL (durability).
- **Supabase Realtime Broadcast:** Handles ephemeral awareness data — cursor positions, user info, selection state. No persistence needed.
- **Zustand store:** Observes the Y.Doc and updates React state on changes. In collaborative mode, element mutations go through Yjs instead of directly to Zustand.

## Tech Stack

- **Yjs** — CRDT library for collaborative editing
- **y-websocket** — Official Yjs WebSocket provider (client + server)
- **y-leveldb** — LevelDB persistence adapter for y-websocket
- **Supabase Realtime** — Broadcast channel for awareness (cursors, presence)
- **Node.js** — y-websocket server runtime
- **Docker** — Server containerization for VPS deployment (Fly.io)

## Data Flow

### Local edit
```
User action → Store action → Y.Doc mutation → Yjs observer → Zustand update → React re-render
                                    │
                                    └──► y-websocket → other clients
```

### Remote edit
```
y-websocket update → Y.Doc updated → Yjs observer → Zustand update → React re-render
```

### Yjs document structure

```typescript
const ydoc = new Y.Doc()
const yElements = ydoc.getMap('elements')  // Y.Map<string, Y.Map>

// Each element is a nested Y.Map so individual property changes don't conflict
// e.g., user A moves element while user B changes its color — both merge cleanly
yElements.set('uuid-123', new Y.Map([
  ['type', 'rect'],
  ['x', 100],
  ['y', 200],
  ['width', 150],
  ['height', 80],
  ['rotation', 0],
  ['opacity', 1],
  ['locked', false],
  ['visible', true],
  ['zIndex', 0],
  ['style', { fill: '#f8f9fa', stroke: '#495057', strokeWidth: 1.5 }],
  ['metadata', { text: 'Payment Service' }],
  // Connector-specific fields (if type === 'connector'):
  ['sourceId', 'uuid-456'],
  ['targetId', 'uuid-789'],
  ['sourceAnchor', 'right'],
  ['targetAnchor', 'left'],
  ['routingMode', 'orthogonal'],
  ['waypoints', []],
  ['label', 'API Call'],
]))
```

**Why nested Y.Map per element:** If two users edit different properties of the same element simultaneously (e.g., one moves it, another changes color), both changes merge without conflict. A flat `Y.Map<string, JSON>` would cause last-write-wins on the entire element object.

## Awareness (Cursors & Presence)

### Supabase Realtime Broadcast

One broadcast channel per document: `doc:{documentId}`

Each client broadcasts at ~50ms intervals while cursor moves, and on selection change:

```typescript
{
  userId: string       // unique per user
  userName: string     // display name
  color: string        // deterministic color assigned per user
  cursor: {            // null if cursor is off-canvas
    x: number          // canvas coordinates
    y: number
  } | null
  selectedIds: string[] // IDs of elements the user has selected
}
```

### User colors

Deterministic color assignment from a palette of 12 high-contrast colors, assigned by hashing the userId. Colors are consistent across sessions.

```typescript
const USER_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
  '#14b8a6', '#f43f5e', '#6366f1', '#a855f7',
]

function getUserColor(userId: string): string {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i)
    hash = hash & hash
  }
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length]
}
```

### Remote cursors on canvas

- Rendered in a dedicated Konva `<Layer>` on top of elements
- Each remote cursor is a colored arrow/pointer SVG + username label
- Position is smoothly interpolated (lerp at 60fps) to avoid network jitter
- Cursors fade after 5 seconds of no movement, disappear after 10 seconds

### Presence bar in toolbar

- Row of colored circles with user initials in the toolbar
- Tooltip shows full username
- Your own indicator is always shown (with "(you)" label)
- Max 8 visible + "+N" overflow indicator

### Colored selection outlines

- When a remote user has elements selected, those elements show a colored border matching the user's color
- Displayed as a thin dashed outline outside the normal selection highlight
- Only visible for remote users' selections, not your own

## Frontend Integration

### New files

```
src/
├── collaboration/
│   ├── yjs-provider.ts       # Y.Doc setup, WebSocket connection to y-websocket
│   ├── yjs-store-sync.ts     # Bidirectional sync between Y.Doc and Zustand store
│   ├── awareness.ts          # Supabase Realtime awareness (cursors, presence)
│   └── user-colors.ts        # Deterministic color assignment per user
├── components/
│   ├── Cursors/
│   │   └── RemoteCursors.tsx  # Render other users' cursors on canvas
│   └── Presence/
│       └── PresenceBar.tsx    # User avatars in toolbar
```

### Store changes

The editor store gains:
- `collaborative: boolean` — toggle between local and collaborative mode
- `documentId: string | null` — the current document being edited
- `remoteUsers: Map<string, RemoteUser>` — connected users' awareness state

When `collaborative` is true:
- Element mutations (`addElement`, `updateElement`, `removeElements`, `duplicateSelected`, `paste`) write to the Y.Doc via `yjs-store-sync.ts`. The Yjs observer callback then updates Zustand state.
- Undo/redo uses `Y.UndoManager` instead of the current `HistoryManager`. Y.UndoManager tracks only the local user's changes and undoes them correctly in a shared context.

When `collaborative` is false:
- Everything works exactly as SP1 — no regression. The current `HistoryManager` handles undo/redo. No network connections.

### yjs-store-sync.ts

The core sync module:

```typescript
// Zustand → Yjs: called by store actions in collaborative mode
function applyLocalChange(yElements: Y.Map, elementId: string, changes: Partial<Element>): void

// Yjs → Zustand: observer callback
function observeYjsChanges(yElements: Y.Map, setStoreState: Function): void

// Hydrate: load full Y.Doc state into Zustand store on connect
function hydrateStoreFromYDoc(yElements: Y.Map): Record<string, Element>

// Serialize: convert Zustand element to Y.Map entries
function elementToYMap(element: Element): Y.Map

// Deserialize: convert Y.Map entries to Zustand element
function yMapToElement(yMap: Y.Map): Element
```

### Connection lifecycle

1. User opens a document URL (e.g., `/doc/{documentId}`)
2. `yjs-provider.ts` creates `Y.Doc`, connects `WebsocketProvider` to y-websocket server
3. Initial sync — y-websocket sends full doc state, Yjs observer hydrates Zustand store
4. Awareness channel joins — Supabase Realtime Broadcast, starts sending cursor/selection
5. User edits — mutations go through Y.Doc, synced to all clients automatically
6. On disconnect — awareness channel leaves (cursor disappears for others), y-websocket handles cleanup
7. On reconnect — Yjs syncs missed updates, awareness re-broadcasts

## y-websocket Server

### Directory structure

```
server/
├── package.json
├── Dockerfile
├── .env.example
├── src/
│   ├── index.ts                  # y-websocket server entry point
│   └── supabase-persistence.ts   # Periodic snapshot to Supabase PostgreSQL
```

### Server entry point

Standard y-websocket with LevelDB persistence + Supabase snapshot background job:

- Listens on configurable PORT (default 4444)
- LevelDB stores Yjs doc state at `LEVELDB_PATH`
- Every `SNAPSHOT_INTERVAL_MS` (default 60s), dirty docs are encoded via `Y.encodeStateAsUpdate()` and upserted to Supabase PostgreSQL
- On startup, if a doc is requested and not in LevelDB, load from Supabase snapshot

### Supabase PostgreSQL schema

```sql
CREATE TABLE document_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id TEXT NOT NULL UNIQUE,
  yjs_state BYTEA NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_document_snapshots_doc_id ON document_snapshots(document_id);
```

### Server config

```env
PORT=4444
LEVELDB_PATH=./yjs-data
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_KEY=xxx
SNAPSHOT_INTERVAL_MS=60000
```

### Dockerfile

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY src/ ./src/
EXPOSE 4444
CMD ["node", "src/index.js"]
```

### Deployment

- Deploy to Fly.io via `fly launch` + `fly deploy`
- Single instance is sufficient for initial use (y-websocket scales to ~100 concurrent connections per instance)
- Fly.io supports WebSocket natively, auto-sleep when idle

## Client Configuration

```env
# .env (frontend)
VITE_APP_TITLE=SD Toolkit
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=xxx
VITE_YJS_WEBSOCKET_URL=wss://sd-toolkit-yjs.fly.dev
```

## Out of Scope

- Authentication (Sub-project 4) — for now, users are identified by a randomly generated userId stored in localStorage with a user-chosen display name
- Document CRUD / project management (Sub-project 3) — for now, a single hardcoded document ID for testing
- Permission system (owner/editor/viewer) — Sub-project 4
- Offline-first with sync queue — future enhancement

## Success Criteria

1. Two browsers can open the same document URL and see each other's changes in real-time
2. Adding/moving/resizing/deleting elements syncs to all connected clients within ~100ms
3. Live colored cursors with usernames appear on the canvas for all connected users
4. Presence bar in toolbar shows all connected users with colored indicators
5. Selection outlines are colored per-user so you can see what others have selected
6. Undo/redo works correctly per-user in collaborative mode (Y.UndoManager)
7. Offline/local mode still works exactly as before (no regression)
8. y-websocket server persists docs to LevelDB and snapshots to Supabase PostgreSQL
9. Reconnecting after disconnect re-syncs cleanly without data loss
10. Server deploys to a VPS via Docker
