import * as Y from 'yjs'
import type { DiagramElement } from '../types/elements'

export function elementToYMap(_ydoc: Y.Doc, element: DiagramElement): Y.Map<unknown> {
  // Initialize with entries — Y.Map constructor accepts iterable of [key, value]
  const entries: [string, unknown][] = Object.entries(element)
  return new Y.Map<unknown>(entries)
}

export function yMapToElement(ymap: Y.Map<unknown>): DiagramElement {
  const obj: Record<string, unknown> = {}
  ymap.forEach((value, key) => { obj[key] = value })
  return obj as unknown as DiagramElement
}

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

export function addElementToYDoc(
  ydoc: Y.Doc,
  yElements: Y.Map<Y.Map<unknown>>,
  element: DiagramElement,
): void {
  yElements.set(element.id, elementToYMap(ydoc, element))
}

export function removeElementsFromYDoc(
  yElements: Y.Map<Y.Map<unknown>>,
  ids: string[],
): void {
  for (const id of ids) { yElements.delete(id) }
}

export function hydrateStoreFromYDoc(
  yElements: Y.Map<Y.Map<unknown>>,
): Record<string, DiagramElement> {
  const elements: Record<string, DiagramElement> = {}
  yElements.forEach((ymap, key) => { elements[key] = yMapToElement(ymap) })
  return elements
}

export function setupYjsObserver(
  yElements: Y.Map<Y.Map<unknown>>,
  onUpdate: (elements: Record<string, DiagramElement>) => void,
): () => void {
  const handler = () => { onUpdate(hydrateStoreFromYDoc(yElements)) }
  yElements.observeDeep(handler)
  return () => yElements.unobserveDeep(handler)
}
