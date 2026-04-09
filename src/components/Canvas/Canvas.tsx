import { useRef, useCallback, useState, useEffect, forwardRef, useImperativeHandle } from 'react'
import { Stage, Layer } from 'react-konva'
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
import { findAlignmentGuides, snapToGrid } from '../../engine/snap'
import { getElementsInRect } from '../../engine/selection'
import type { AlignmentGuide } from '../../engine/snap'
import type { Connector, BaseElement } from '../../types/elements'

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

  // Connector tool state
  const [connectorSource, setConnectorSource] = useState<string | null>(null)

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
  const setViewport = useEditorStore((s) => s.setViewport)
  const select = useEditorStore((s) => s.select)
  const toggleSelect = useEditorStore((s) => s.toggleSelect)
  const clearSelection = useEditorStore((s) => s.clearSelection)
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

  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault()
      const scaleBy = 1.05
      const newZoom = e.evt.deltaY < 0 ? viewport.zoom * scaleBy : viewport.zoom / scaleBy
      const pointer = stageRef.current?.getPointerPosition()
      if (!pointer) return
      setViewport(zoomAtPoint(viewport, pointer, newZoom))
    },
    [viewport, setViewport],
  )

  const handleStageClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (e.target !== stageRef.current) return
      if (isMarquee.current) return
      const pointer = stageRef.current?.getPointerPosition()
      if (!pointer) return
      const canvasPoint = screenToCanvas(pointer, viewport)
      const shapeTools = ['rect', 'circle', 'text', 'line'] as const
      if (shapeTools.includes(activeTool as any)) {
        addElement({ x: canvasPoint.x, y: canvasPoint.y, type: activeTool as any })
        return
      }
      // Click on empty canvas while connector tool active: cancel connector source
      if (activeTool === 'connector') {
        setConnectorSource(null)
        return
      }
      clearSelection()
    },
    [viewport, activeTool, addElement, clearSelection],
  )

  const handleMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (activeTool === 'pan' || e.evt.button === 1) {
        isPanning.current = true
        lastPointer.current = { x: e.evt.clientX, y: e.evt.clientY }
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
    [activeTool, viewport],
  )

  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (isPanning.current) {
        const dx = e.evt.clientX - lastPointer.current.x
        const dy = e.evt.clientY - lastPointer.current.y
        lastPointer.current = { x: e.evt.clientX, y: e.evt.clientY }
        setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: viewport.zoom })
        return
      }
      if (isMarquee.current) {
        const pointer = stageRef.current?.getPointerPosition()
        if (!pointer) return
        const canvasPoint = screenToCanvas(pointer, viewport)
        setMarqueeEnd(canvasPoint)
      }
    },
    [viewport, setViewport],
  )

  const handleMouseUp = useCallback(() => {
    isPanning.current = false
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
  }, [elements, marqueeEnd, select, clearSelection])

  const handleSelect = useCallback(
    (id: string, shiftKey: boolean) => {
      if (activeTool === 'connector') {
        if (!connectorSource) {
          // First shape clicked: set as source, visually highlight
          setConnectorSource(id)
          select([id])
        } else if (connectorSource !== id) {
          // Second shape clicked: create connector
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
      setEditText((el.metadata.text as string) ?? '')
    },
    [elements],
  )

  const commitEdit = useCallback(() => {
    if (!editingId) return
    const el = elements[editingId]
    if (el) {
      updateElement(editingId, { metadata: { ...el.metadata, text: editText } })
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
    const screenW = el.width * viewport.zoom
    const screenH = el.height * viewport.zoom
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
      boxSizing: 'border-box',
    }
  }

  const sortedElements = Object.values(elements)
    .filter((el) => el.visible && el.type !== 'connector')
    .sort((a, b) => a.zIndex - b.zIndex)

  const connectors = Object.values(elements)
    .filter((el) => el.visible && el.type === 'connector') as Connector[]

  const nonConnectorElements = Object.fromEntries(
    Object.entries(elements).filter(([, el]) => el.type !== 'connector')
  ) as Record<string, BaseElement>

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Stage ref={stageRef} width={stageSize.width} height={stageSize.height}
        onWheel={handleWheel} onClick={handleStageClick}
        onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp}
        style={{ cursor: activeTool === 'pan' ? 'grab' : activeTool === 'connector' ? 'crosshair' : 'default' }}>
        <Layer x={viewport.x} y={viewport.y} scaleX={viewport.zoom} scaleY={viewport.zoom}>
          <Grid viewport={viewport} stageWidth={stageSize.width / viewport.zoom}
            stageHeight={stageSize.height / viewport.zoom} gridSize={gridSize} enabled={gridEnabled} />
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
            <CanvasElement key={el.id} element={el} isSelected={selectedIds.has(el.id)}
              onSelect={handleSelect} onDragStart={handleDragStart}
              onDragMove={handleDragMove} onDragEnd={handleDragEnd}
              onDoubleClick={handleDoubleClick} />
          ))}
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
      {/* Connector source indicator */}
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
