# SD Toolkit — Sub-project 1: Core Canvas Engine

**Date:** 2026-04-09
**Status:** Draft

## Overview

SD Toolkit is a professional-grade, Figma-like diagramming tool for banking solution architects. It supports real-time collaboration, 7 diagram types, and is built with React (Vite), Konva.js, Supabase, and optionally Go for backend processing.

This spec covers **Sub-project 1: Core Canvas Engine** — the foundation canvas editor with viewport, selection, shape primitives, connectors, snap/alignment, undo/redo, keyboard shortcuts, and export.

## Phase 2 Note

**Sub-project 2 (Real-time Collaboration Layer)** begins immediately after Sub-project 1 is complete. It covers: Yjs CRDT integration, Supabase Realtime as WebSocket transport, live cursors, presence indicators, and conflict resolution. All architectural decisions in Sub-project 1 are made with this in mind (UUIDs for element IDs, flat element map for CRDT compatibility, Zustand store designed for external sync).

## Full Project Roadmap

1. **Core Canvas Engine** (this spec)
2. **Real-time Collaboration Layer** — Yjs + Supabase Realtime, live cursors, presence
3. **Data Model & Persistence** — Supabase schema, CRUD, auto-save, versioning
4. **Auth & Access Control** — Supabase Auth, project permissions (owner/editor/viewer)
5. **Diagram Type: Flowchart** — establishes the pattern for shape libraries
6. **Diagram Type: Context Diagram (C4 L1)** — system boundaries, external actors
7. **Diagram Type: Container Diagram (C4 L2)** — applications, databases, services
8. **Diagram Type: Sequence Diagram** — lifelines, messages, activation bars
9. **Diagram Type: Data Flow Diagram** — processes, data stores, data flows
10. **Diagram Type: Network/Infrastructure** — servers, firewalls, zones
11. **Diagram Type: ERD** — entities, attributes, relationships with cardinality
12. **Comments & Annotations** — comment threads pinned to diagram elements

## Tech Stack

- **Frontend:** React 18+ with TypeScript, Vite, deployed on Vercel
- **Canvas:** Konva.js + react-konva (HTML5 Canvas rendering)
- **State Management:** Zustand
- **Collaboration (Phase 2):** Yjs CRDT
- **Database:** Supabase (PostgreSQL + Auth + Realtime + Storage)
- **Backend (future):** Go — for heavy processing, PDF generation, custom WebSocket scaling
- **Configuration:** `.env` file with `.env.example` committed to repo

## Architecture

### System Architecture

```
Frontend (Vite + React SPA on Vercel)
├── Canvas Engine (Konva.js + react-konva)
│   └── Viewport, Selection, Snap/Align, Undo/Redo, Shortcuts
├── Collaboration Layer (Phase 2: Yjs CRDT)
│   └── Live Cursors, Presence, Conflict Resolution
├── Diagram Renderers (Phase 5-11)
│   └── Flowchart, C4 Context, C4 Container, Sequence, DFD, Network, ERD
└── UI Shell
    └── Toolbar, Shape Palette, Properties Panel, Layers, Minimap, Export

Supabase
├── Auth (email/password)
├── PostgreSQL (projects, diagrams, users)
├── Realtime (Yjs WebSocket transport)
├── Storage (exports, assets)
└── RLS (row-level security)

Go Backend (future)
├── Heavy processing
├── Custom WebSocket server
└── PDF generation
```

### Project Structure

```
src/
├── components/
│   ├── Canvas/           # Konva stage, viewport management
│   ├── Toolbar/          # Top toolbar (tools, zoom, undo/redo)
│   ├── ShapePalette/     # Left panel — draggable shape library
│   ├── PropertiesPanel/  # Right panel — selected element props
│   ├── Minimap/          # Bottom-right minimap
│   └── ExportDialog/     # Export options (PNG/SVG/PDF)
├── engine/
│   ├── scene-graph.ts    # Element tree, z-ordering, grouping
│   ├── selection.ts      # Single/multi/box selection logic
│   ├── snap.ts           # Grid snap + smart alignment guides
│   ├── connectors.ts     # Connector path routing (orthogonal/curved)
│   ├── history.ts        # Undo/redo command stack
│   ├── keyboard.ts       # Shortcut registry + handler
│   ├── export.ts         # PNG/SVG/PDF rendering
│   └── viewport.ts       # Pan, zoom, fit-to-screen
├── types/
│   └── elements.ts       # Shape/connector/group type definitions
├── stores/
│   └── editor-store.ts   # Zustand store — single source of truth
├── hooks/                # Custom React hooks for engine access
├── App.tsx
├── main.tsx
└── env.d.ts              # Typed env variables
```

## Data Model

### Element Types

```typescript
interface ElementStyle {
  fill: string
  stroke: string
  strokeWidth: number
  fontSize?: number
  fontFamily?: string
  textAlign?: 'left' | 'center' | 'right'
}

interface BaseElement {
  id: string              // UUID — collaboration-ready
  type: string            // 'rect' | 'circle' | 'text' | 'line' | 'connector' | 'group'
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
  metadata: Record<string, unknown>  // diagram-type-specific data
}

type AnchorPoint = 'top' | 'right' | 'bottom' | 'left' | 'center'

interface Point {
  x: number
  y: number
}

interface Connector extends BaseElement {
  type: 'connector'
  sourceId: string
  targetId: string
  sourceAnchor: AnchorPoint
  targetAnchor: AnchorPoint
  routingMode: 'orthogonal' | 'curved' | 'straight'
  waypoints: Point[]      // user-adjustable bend points
  label?: string
}

interface Group extends BaseElement {
  type: 'group'
  childIds: string[]
}
```

### Editor State

```typescript
type ToolType = 'select' | 'pan' | 'rect' | 'circle' | 'text' | 'line' | 'connector'

interface EditorState {
  elements: Record<string, BaseElement>  // flat map by ID
  selectedIds: Set<string>
  viewport: { x: number; y: number; zoom: number }
  activeTool: ToolType
  gridEnabled: boolean
  gridSize: number
  snapEnabled: boolean
  renderMode: 'clean' | 'sketch'
}
```

### Render Mode

A **global toggle** that switches between two paired rendering styles:

| | Clean Mode | Sketch Mode |
|---|---|---|
| **Shape edges** | Straight, precise lines | Hand-drawn, wobbly lines (roughjs-style) |
| **Fonts** | Clean sans-serif (Inter/Arial) | Handwriting font (Caveat/Virgil) |
| **Connectors** | Straight/orthogonal paths | Slightly wobbly paths |
| **Overall feel** | Professional/polished | Whiteboard/sketch |

- **Clean and sketch are paired** — shape style and font style always match. No mixing.
- Both modes support full color customization (fill, stroke, text color).
- The toggle lives in the toolbar and applies globally to all elements.
- Implementation: Clean mode uses Konva's native rendering. Sketch mode uses [roughjs](https://roughjs.com/) (via `rough` npm package) for shape rendering and loads a handwriting web font (Google Fonts: Caveat).
- Switching modes re-renders all elements — it's a visual toggle, not a data change. Element data stays the same; only rendering differs.

**Why flat map:** Fast lookup by ID (critical for connector resolution and future CRDT sync). Groups reference children by ID. Yjs maps naturally onto `Record<string, Element>`.

## State Management

Zustand store as single source of truth. Key design:

- **Command pattern for undo/redo:** Every mutation is a reversible command object with `execute()` and `undo()` methods. Commands are pushed onto a history stack.
- **Immutable updates:** Element modifications create new objects (spread + override), enabling efficient React re-rendering.
- **Derived state via selectors:** Selected elements, visible elements in viewport, etc. are computed from the store, not stored separately.

## Canvas Interactions

### Tools & Modes

| Shortcut | Tool | Behavior |
|----------|------|----------|
| V | Select | Click to select, drag to move, box-select for multi |
| H / Space+drag | Pan | Move viewport |
| R | Rectangle | Click to place, drag to size |
| O | Circle/Ellipse | Click to place, drag to size |
| T | Text | Click to place, double-click to edit inline |
| L | Line | Click start → click end |
| C | Connector | Click source anchor → click target anchor |

### Viewport

- Scroll wheel to zoom (centered on cursor position)
- Pinch-to-zoom on trackpad
- Ctrl+1: Fit-to-screen
- Ctrl+2: Zoom to selection
- Minimap in bottom-right shows full diagram; click to navigate

### Selection & Manipulation

- Click = select single element
- Shift+click = toggle element in selection
- Drag on empty space = box select
- Selected elements show 8 resize handles + rotation handle
- Multi-select shows bounding box with group resize
- Delete/Backspace = remove selected elements
- Ctrl+D = duplicate selection
- Ctrl+G = group selected, Ctrl+Shift+G = ungroup

### Snap & Alignment

- Snap-to-grid: toggleable, configurable grid size (default 10px)
- Smart guides: alignment lines appear when edges/centers align with nearby elements
- Distribute evenly: horizontal/vertical for multi-selection

### Keyboard Shortcuts

- Ctrl+Z / Ctrl+Shift+Z: undo/redo
- Ctrl+C / Ctrl+V / Ctrl+X: copy/paste/cut
- Ctrl+A: select all
- Arrow keys: nudge 1px (Shift+Arrow: 10px)
- Escape: deselect / cancel current operation
- Ctrl+S: save (no-op in SP1, wired up in SP3)

## Export

- **PNG:** Rasterize canvas at configurable resolution (1x, 2x, 3x)
- **SVG:** Vector export of all visible elements
- **PDF:** Via jsPDF or similar library, page-size options (A4, A3, Letter, custom)

All exports respect current viewport or can export full diagram.

## Configuration

`.env` file at project root:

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

`.env.example` is committed to the repo. `.env` is gitignored.

## Out of Scope

These are handled by later sub-projects:

- Real-time collaboration (Sub-project 2 — immediate next)
- Database persistence (Sub-project 3)
- Authentication (Sub-project 4)
- Diagram-specific shape libraries (Sub-projects 5-11)
- Comments/annotations (Sub-project 12)
- Go backend

## Success Criteria

Sub-project 1 is complete when:

1. A user can open the app and see an infinite canvas with pan/zoom
2. Shapes (rect, circle, text, line) can be placed, selected, moved, resized, rotated
3. Connectors link two shapes and auto-route when shapes move
4. Snap-to-grid and smart alignment guides work
5. Undo/redo works for all operations
6. All keyboard shortcuts listed above function correctly
7. Minimap reflects the canvas state and allows click-to-navigate
8. Export to PNG, SVG, and PDF produces correct output
9. The toolbar and properties panel are functional
10. Clean/Sketch render mode toggle works — shapes switch between straight edges and hand-drawn wobbly edges; fonts switch between clean sans-serif and handwriting (Caveat); colors work in both modes
11. The codebase is structured for easy addition of diagram types and collaboration
