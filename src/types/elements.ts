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
  fill: '#f8f9fa',
  stroke: '#495057',
  strokeWidth: 1.5,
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
  const { style: styleOverride, ...rest } = overrides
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
    style: styleOverride ? { ...DEFAULT_STYLE, ...styleOverride } : { ...DEFAULT_STYLE },
    metadata: {},
    ...rest,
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
      stroke: '#495057',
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
