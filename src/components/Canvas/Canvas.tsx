import { useRef, useCallback, useState, useEffect, forwardRef, useImperativeHandle } from 'react'
import { Stage, Layer, Rect, Line } from 'react-konva'
import type Konva from 'konva'

export interface CanvasHandle {
  getStage: () => Konva.Stage | null
}
import { useEditorStore } from '../../hooks/useEditorStore'
import { screenToCanvas, zoomAtPoint } from '../../engine/viewport'
import { CanvasElement } from './CanvasElement'
import { Grid } from './Grid'
import { ConnectorElement } from './ConnectorElement'
import { SnapGuides } from './SnapGuides'
import { SelectionBox } from './SelectionBox'
import { TransformHandler } from './TransformHandler'
import { AnchorPoints } from './AnchorPoints'
import { findAlignmentGuides, snapToGrid } from '../../engine/snap'
import { getElementsInRect } from '../../engine/selection'
import { getAnchorPosition } from '../../engine/connectors'
import type { AlignmentGuide } from '../../engine/snap'
import type { Connector, BaseElement, AnchorPoint } from '../../types/elements'

export const Canvas = forwardRef<CanvasHandle>(function Canvas(_, ref) {
  const stageRef = useRef<Konva.Stage>(null)
  useImperativeHandle(ref, () => ({ getStage: () => stageRef.current }))
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 })
  const containerRef = useRef<HTMLDivElement>(null)
  const isPanning = useRef(false)
  const lastPointer = useRef({ x: 0, y: 0 })

  // Snap guides state
  const [activeGuides, setActiveGuides] = useState<AlignmentGuide[]>([])

  // Marquee selection state
  const isMarquee = useRef(false)
  const [marqueeStart, setMarqueeStart] = useState<{ x: number; y: number } | null>(null)
  const [marqueeEnd, setMarqueeEnd] = useState<{ x: number; y: number } | null>(null)
  const marqueeStartCanvas = useRef<{ x: number; y: number } | null>(null)

  // Drag-to-draw state
  const drawingRef = useRef<{ id: string; startX: number; startY: number } | null>(null)

  // Connector tool state (legacy click-click)
  const [connectorSource, setConnectorSource] = useState<string | null>(null)

  // Anchor drag-to-connect state
  const [connectingFrom, setConnectingFrom] = useState<{ elementId: string; anchor: AnchorPoint } | null>(null)
  const [connectingPreview, setConnectingPreview] = useState<{ x: number; y: number } | null>(null)
  const connectingFromRef = useRef<{ elementId: string; anchor: AnchorPoint } | null>(null)

  // Hover state for anchor point display
  const [hoveredElementId, setHoveredElementId] = useState<string | null>(null)

  // Inline text editing state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')

  // Selected nodes for transformer
  const [selectedNodes, setSelectedNodes] = useState<Konva.Node[]>([])

  const elements = useEditorStore((s) => s.elements)
  const selectedIds = useEditorStore((s) => s.selectedIds)
  const viewport = useEditorStore((s) => s.viewport)
  const activeTool = useEditorStore((s) => s.activeTool)
  const gridEnabled = useEditorStore((s) => s.gridEnabled)
  const gridSize = useEditorStore((s) => s.gridSize)
  const snapEnabled = useEditorStore((s) => s.snapEnabled)
  const canvasWidth = useEditorStore((s) => s.canvasWidth)
  const canvasHeight = useEditorStore((s) => s.canvasHeight)
  const setViewport = useEditorStore((s) => s.setViewport)
  const select = useEditorStore((s) => s.select)
  const toggleSelect = useEditorStore((s) => s.toggleSelect)
  const clearSelection = useEditorStore((s) => s.clearSelection)
  const setActiveTool = useEditorStore((s) => s.setActiveTool)
  const addElement = useEditorStore((s) => s.addElement)
  const addConnector = useEditorStore((s) => s.addConnector)
  const updateElement = useEditorStore((s) => s.updateElement)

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

  // Collect selected nodes for transformer
  useEffect(() => {
    if (!stageRef.current) return
    const nodes = Array.from(selectedIds)
      .map(id => stageRef.current!.findOne('#' + id))
      .filter(Boolean) as Konva.Node[]
    setSelectedNodes(nodes)
  }, [selectedIds, elements])

  // Reset connector source when tool changes
  useEffect(() => {
    if (activeTool !== 'connector') {
      setConnectorSource(null)
    }
  }, [activeTool])

  // Clamp viewport so workspace stays mostly in view
  const clampViewport = useCallback(
    (vp: { x: number; y: number; zoom: number }) => {
      const margin = 200 // allow some overscroll
      const scaledW = canvasWidth * vp.zoom
      const scaledH = canvasHeight * vp.zoom
      const minX = stageSize.width - scaledW - margin
      const minY = stageSize.height - scaledH - margin
      const maxX = margin
      const maxY = margin
      return {
        x: Math.min(maxX, Math.max(minX, vp.x)),
        y: Math.min(maxY, Math.max(minY, vp.y)),
        zoom: vp.zoom,
      }
    },
    [canvasWidth, canvasHeight, stageSize],
  )

  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault()
      const scaleBy = 1.05
      const newZoom = e.evt.deltaY < 0 ? viewport.zoom * scaleBy : viewport.zoom / scaleBy
      const pointer = stageRef.current?.getPointerPosition()
      if (!pointer) return
      const newVp = zoomAtPoint(viewport, pointer, newZoom)
      setViewport(clampViewport(newVp))
    },
    [viewport, setViewport, clampViewport],
  )

  const handleStageClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (e.target !== stageRef.current) return
      if (isMarquee.current) return
      if (drawingRef.current) return
      // Click on empty canvas while connector tool active: cancel connector source
      if (activeTool === 'connector') {
        setConnectorSource(null)
        return
      }
      clearSelection()
    },
    [activeTool, clearSelection],
  )

  const handleMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (activeTool === 'pan' || e.evt.button === 1) {
        isPanning.current = true
        lastPointer.current = { x: e.evt.clientX, y: e.evt.clientY }
        return
      }
      // Drag-to-draw shapes
      const shapeTools = ['rect', 'circle', 'text', 'line'] as const
      if (shapeTools.includes(activeTool as any) && e.target === stageRef.current) {
        const pointer = stageRef.current?.getPointerPosition()
        if (!pointer) return
        const canvasPoint = screenToCanvas(pointer, viewport)
        const newId = addElement({ x: canvasPoint.x, y: canvasPoint.y, type: activeTool as any, width: 2, height: 2 })
        if (newId) {
          drawingRef.current = { id: newId, startX: canvasPoint.x, startY: canvasPoint.y }
        }
        return
      }
      // Start marquee selection when clicking on empty canvas with select tool
      if (activeTool === 'select' && e.target === stageRef.current) {
        const pointer = stageRef.current?.getPointerPosition()
        if (!pointer) return
        const canvasPoint = screenToCanvas(pointer, viewport)
        isMarquee.current = true
        marqueeStartCanvas.current = canvasPoint
        setMarqueeStart(canvasPoint)
        setMarqueeEnd(canvasPoint)
      }
    },
    [activeTool, viewport, addElement],
  )

  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (isPanning.current) {
        const dx = e.evt.clientX - lastPointer.current.x
        const dy = e.evt.clientY - lastPointer.current.y
        lastPointer.current = { x: e.evt.clientX, y: e.evt.clientY }
        const newVp = { x: viewport.x + dx, y: viewport.y + dy, zoom: viewport.zoom }
        setViewport(clampViewport(newVp))
        return
      }
      // Drag-to-draw: resize shape while drawing
      if (drawingRef.current) {
        const pointer = stageRef.current?.getPointerPosition()
        if (!pointer) return
        const canvasPoint = screenToCanvas(pointer, viewport)
        const { startX, startY, id } = drawingRef.current
        const x = Math.min(canvasPoint.x, startX)
        const y = Math.min(canvasPoint.y, startY)
        const w = Math.max(10, Math.abs(canvasPoint.x - startX))
        const h = Math.max(10, Math.abs(canvasPoint.y - startY))
        updateElement(id, { x, y, width: w, height: h })
        return
      }
      if (isMarquee.current) {
        const pointer = stageRef.current?.getPointerPosition()
        if (!pointer) return
        const canvasPoint = screenToCanvas(pointer, viewport)
        setMarqueeEnd(canvasPoint)
        return
      }
      // Update anchor drag preview
      if (connectingFromRef.current) {
        const pointer = stageRef.current?.getPointerPosition()
        if (!pointer) return
        const canvasPoint = screenToCanvas(pointer, viewport)
        setConnectingPreview(canvasPoint)
      }
    },
    [viewport, setViewport, clampViewport, updateElement],
  )

  const handleMouseUp = useCallback(
    (_e: Konva.KonvaEventObject<MouseEvent>) => {
      isPanning.current = false

      // Finalize drag-to-draw
      if (drawingRef.current) {
        const { id } = drawingRef.current
        select([id])
        setActiveTool('select')
        drawingRef.current = null
        return
      }

      // Handle anchor drag-to-connect release
      if (connectingFromRef.current) {
        const pointer = stageRef.current?.getPointerPosition()
        if (pointer) {
          const canvasPoint = screenToCanvas(pointer, viewport)
          // Find which element (if any) is under the pointer
          const nonConnectors = Object.values(elements).filter(
            (el) => el.visible && el.type !== 'connector' && el.id !== connectingFromRef.current!.elementId
          ) as BaseElement[]

          let targetId: string | null = null
          let targetAnchor: AnchorPoint = 'left'
          let minDist = 20 // snap radius in canvas units

          for (const el of nonConnectors) {
            const anchors: AnchorPoint[] = ['top', 'right', 'bottom', 'left']
            for (const anchor of anchors) {
              const pos = getAnchorPosition(el, anchor)
              const dist = Math.hypot(canvasPoint.x - pos.x, canvasPoint.y - pos.y)
              if (dist < minDist) {
                minDist = dist
                targetId = el.id
                targetAnchor = anchor
              }
            }
          }

          if (targetId) {
            addConnector({
              x: 0,
              y: 0,
              sourceId: connectingFromRef.current.elementId,
              targetId,
              sourceAnchor: connectingFromRef.current.anchor,
              targetAnchor,
            })
          }
        }
        connectingFromRef.current = null
        setConnectingFrom(null)
        setConnectingPreview(null)
        return
      }

      if (isMarquee.current && marqueeStartCanvas.current && marqueeEnd) {
        const ids = getElementsInRect(elements, marqueeStartCanvas.current, marqueeEnd)
        if (ids.length > 0) {
          select(ids)
        } else {
          clearSelection()
        }
      }
      isMarquee.current = false
      marqueeStartCanvas.current = null
      setMarqueeStart(null)
      setMarqueeEnd(null)
    },
    [elements, marqueeEnd, select, clearSelection, viewport, addConnector, setActiveTool],
  )

  const handleSelect = useCallback(
    (id: string, shiftKey: boolean) => {
      if (activeTool === 'connector') {
        if (!connectorSource) {
          setConnectorSource(id)
          select([id])
        } else if (connectorSource !== id) {
          addConnector({
            x: 0,
            y: 0,
            sourceId: connectorSource,
            targetId: id,
            sourceAnchor: 'right',
            targetAnchor: 'left',
          })
          setConnectorSource(null)
          clearSelection()
        }
        return
      }
      if (activeTool !== 'select') return
      if (shiftKey) toggleSelect(id)
      else select([id])
    },
    [activeTool, connectorSource, select, toggleSelect, clearSelection, addConnector],
  )

  const handleDragStart = useCallback(
    (id: string) => { if (!selectedIds.has(id)) select([id]) },
    [selectedIds, select],
  )

  const handleDragMove = useCallback(
    (id: string, x: number, y: number) => {
      if (!snapEnabled) return
      const movingEl = elements[id]
      if (!movingEl) return
      const others = Object.fromEntries(
        Object.entries(elements).filter(([eid]) => eid !== id)
      ) as Record<string, BaseElement>
      const tentativeEl = { ...movingEl, x, y }
      const guides = findAlignmentGuides(tentativeEl, others, 8)
      setActiveGuides(guides)
    },
    [elements, snapEnabled],
  )

  const handleDragEnd = useCallback(
    (id: string, x: number, y: number) => {
      setActiveGuides([])
      let finalX = x
      let finalY = y
      if (gridEnabled && snapEnabled) {
        finalX = snapToGrid(x, gridSize)
        finalY = snapToGrid(y, gridSize)
      }
      updateElement(id, { x: finalX, y: finalY })
    },
    [updateElement, gridEnabled, snapEnabled, gridSize],
  )

  const handleTransformEnd = useCallback(
    (id: string, attrs: { x: number; y: number; width: number; height: number; rotation: number }) => {
      updateElement(id, attrs)
    },
    [updateElement],
  )

  const handleDoubleClick = useCallback(
    (id: string) => {
      const el = elements[id]
      if (!el) return
      setEditingId(id)
      // For connectors, edit the label field; for all other types edit metadata.text
      if (el.type === 'connector') {
        const connector = el as Connector
        setEditText(connector.label ?? '')
      } else {
        setEditText((el.metadata.text as string) ?? '')
      }
    },
    [elements],
  )

  const commitEdit = useCallback(() => {
    if (!editingId) return
    const el = elements[editingId]
    if (el) {
      if (el.type === 'connector') {
        updateElement(editingId, { label: editText } as any)
      } else {
        updateElement(editingId, { metadata: { ...el.metadata, text: editText } })
      }
    }
    setEditingId(null)
    setEditText('')
  }, [editingId, editText, elements, updateElement])

  // Compute textarea overlay position for inline editing
  const getEditOverlayStyle = (): React.CSSProperties => {
    if (!editingId || !stageRef.current) return { display: 'none' }
    const el = elements[editingId]
    if (!el) return { display: 'none' }
    // Convert canvas coordinates to screen coordinates
    const screenX = el.x * viewport.zoom + viewport.x
    const screenY = el.y * viewport.zoom + viewport.y
    const screenW = Math.max(el.width * viewport.zoom, 100)
    const screenH = Math.max(el.height * viewport.zoom, 40)
    return {
      position: 'absolute',
      left: screenX,
      top: screenY,
      width: screenW,
      height: screenH,
      zIndex: 10,
      background: 'rgba(30,30,46,0.95)',
      border: '2px solid #cba6f7',
      borderRadius: 4,
      color: '#cdd6f4',
      fontSize: (el.style.fontSize ?? 16) * viewport.zoom,
      fontFamily: el.style.fontFamily ?? 'Inter, sans-serif',
      padding: 4,
      resize: 'none',
      outline: 'none',
      boxSizing: 'border-box' as const,
      textAlign: (el.type === 'text' ? (el.style.textAlign ?? 'left') : 'center') as React.CSSProperties['textAlign'],
      display: 'flex',
      alignItems: el.type === 'text' ? 'flex-start' : 'center',
      justifyContent: el.type === 'text' ? 'flex-start' : 'center',
    }
  }

  const handleAnchorDragStart = useCallback(
    (elementId: string, anchor: AnchorPoint) => {
      const from = { elementId, anchor }
      connectingFromRef.current = from
      setConnectingFrom(from)
      // Get initial preview position from the anchor itself
      const el = elements[elementId] as BaseElement | undefined
      if (el) {
        const pos = getAnchorPosition(el, anchor)
        setConnectingPreview(pos)
      }
    },
    [elements],
  )

  const sortedElements = Object.values(elements)
    .filter((el) => el.visible && el.type !== 'connector')
    .sort((a, b) => a.zIndex - b.zIndex)

  const connectors = Object.values(elements)
    .filter((el) => el.visible && el.type === 'connector') as Connector[]

  const nonConnectorElements = Object.fromEntries(
    Object.entries(elements).filter(([, el]) => el.type !== 'connector')
  ) as Record<string, BaseElement>

  // Elements that should show anchor points: hovered or selected (select tool only)
  const anchorEligibleIds = new Set<string>()
  if (activeTool === 'select' || connectingFrom !== null) {
    if (hoveredElementId) anchorEligibleIds.add(hoveredElementId)
    selectedIds.forEach((id) => anchorEligibleIds.add(id))
  }

  // Preview line for anchor drag-to-connect
  const sourceAnchorPos = connectingFrom
    ? (() => {
        const el = elements[connectingFrom.elementId] as BaseElement | undefined
        return el ? getAnchorPosition(el, connectingFrom.anchor) : null
      })()
    : null

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Stage ref={stageRef} width={stageSize.width} height={stageSize.height}
        onWheel={handleWheel} onClick={handleStageClick}
        onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp}
        style={{ cursor: connectingFrom ? 'crosshair' : activeTool === 'pan' ? 'grab' : activeTool === 'connector' ? 'crosshair' : 'default' }}>
        <Layer x={viewport.x} y={viewport.y} scaleX={viewport.zoom} scaleY={viewport.zoom}>
          {/* Workspace boundary — white artboard on dark background */}
          <Rect
            x={0}
            y={0}
            width={canvasWidth}
            height={canvasHeight}
            fill="#ffffff"
            stroke="#45475a"
            strokeWidth={1 / viewport.zoom}
            listening={false}
            shadowColor="rgba(0,0,0,0.4)"
            shadowBlur={20 / viewport.zoom}
            shadowOffsetX={4 / viewport.zoom}
            shadowOffsetY={4 / viewport.zoom}
          />
          {/* Grid */}
          <Grid
            viewport={viewport}
            stageWidth={canvasWidth}
            stageHeight={canvasHeight}
            gridSize={gridSize}
            enabled={gridEnabled}
          />
          {connectors.map((connector) => (
            <ConnectorElement
              key={connector.id}
              connector={connector}
              elements={nonConnectorElements}
              isSelected={selectedIds.has(connector.id)}
              onSelect={handleSelect}
            />
          ))}
          {sortedElements.map((el) => (
            <CanvasElement key={el.id} element={el as BaseElement} isSelected={selectedIds.has(el.id)}
              onSelect={handleSelect} onDragStart={handleDragStart}
              onDragMove={handleDragMove} onDragEnd={handleDragEnd}
              onDoubleClick={handleDoubleClick}
              onMouseEnter={() => setHoveredElementId(el.id)}
              onMouseLeave={() => setHoveredElementId((prev) => prev === el.id ? null : prev)}
            />
          ))}
          {/* Anchor points for hovered/selected elements */}
          {sortedElements
            .filter((el) => anchorEligibleIds.has(el.id))
            .map((el) => (
              <AnchorPoints
                key={`anchors-${el.id}`}
                element={el as BaseElement}
                onDragStart={handleAnchorDragStart}
              />
            ))}
          {/* Preview line while dragging from anchor */}
          {connectingFrom && sourceAnchorPos && connectingPreview && (
            <Line
              points={[sourceAnchorPos.x, sourceAnchorPos.y, connectingPreview.x, connectingPreview.y]}
              stroke="#cba6f7"
              strokeWidth={2 / viewport.zoom}
              dash={[6 / viewport.zoom, 3 / viewport.zoom]}
              listening={false}
            />
          )}
          <SnapGuides
            guides={activeGuides}
            stageWidth={stageSize.width / viewport.zoom}
            stageHeight={stageSize.height / viewport.zoom}
          />
          <SelectionBox start={marqueeStart} end={marqueeEnd} />
          <TransformHandler selectedNodes={selectedNodes} onTransformEnd={handleTransformEnd} />
        </Layer>
      </Stage>
      {/* Inline text editing overlay */}
      {editingId && (
        <textarea
          autoFocus
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              commitEdit()
            }
            if (e.key === 'Escape') {
              setEditingId(null)
              setEditText('')
            }
          }}
          style={getEditOverlayStyle() as React.CSSProperties}
        />
      )}
      {/* Connector source indicator (legacy click-click mode) */}
      {connectorSource && (
        <div style={{
          position: 'absolute',
          bottom: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          background: '#313244',
          color: '#cba6f7',
          padding: '4px 12px',
          borderRadius: 6,
          fontSize: 12,
          pointerEvents: 'none',
          zIndex: 20,
        }}>
          Click a target shape to complete connection
        </div>
      )}
    </div>
  )
})
