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
      if (activeTool !== 'select') return
      if (shiftKey) toggleSelect(id)
      else select([id])
    },
    [activeTool, select, toggleSelect],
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

  const sortedElements = Object.values(elements)
    .filter((el) => el.visible && el.type !== 'connector')
    .sort((a, b) => a.zIndex - b.zIndex)

  const connectors = Object.values(elements)
    .filter((el) => el.visible && el.type === 'connector') as Connector[]

  const nonConnectorElements = Object.fromEntries(
    Object.entries(elements).filter(([, el]) => el.type !== 'connector')
  ) as Record<string, BaseElement>

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
      <Stage ref={stageRef} width={stageSize.width} height={stageSize.height}
        onWheel={handleWheel} onClick={handleStageClick}
        onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp}
        style={{ cursor: activeTool === 'pan' ? 'grab' : 'default' }}>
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
              onDragMove={handleDragMove} onDragEnd={handleDragEnd} />
          ))}
          <SnapGuides
            guides={activeGuides}
            stageWidth={stageSize.width / viewport.zoom}
            stageHeight={stageSize.height / viewport.zoom}
          />
          <SelectionBox start={marqueeStart} end={marqueeEnd} />
        </Layer>
      </Stage>
    </div>
  )
})
