import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'

export interface YjsConnection {
  ydoc: Y.Doc
  provider: WebsocketProvider
  yElements: Y.Map<Y.Map<unknown>>
  undoManager: Y.UndoManager
  destroy: () => void
}

export function createYjsConnection(documentId: string): YjsConnection {
  const wsUrl = import.meta.env.VITE_YJS_WEBSOCKET_URL || 'ws://localhost:4444'
  const ydoc = new Y.Doc()
  const yElements = ydoc.getMap('elements') as Y.Map<Y.Map<unknown>>
  const provider = new WebsocketProvider(wsUrl, documentId, ydoc)
  const undoManager = new Y.UndoManager(yElements, {
    trackedOrigins: new Set([null]),
  })

  const destroy = () => {
    undoManager.destroy()
    provider.disconnect()
    ydoc.destroy()
  }

  return { ydoc, provider, yElements, undoManager, destroy }
}
