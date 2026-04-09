import { useRef, useCallback, useState, useEffect } from 'react'
import { Stage, Layer } from 'react-konva'
import type Konva from 'konva'
import { useEditorStore } from '../../hooks/useEditorStore'
import { screenToCanvas, zoomAtPoint } from '../../engine/viewport'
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
      setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: viewport.zoom })
    },
    [viewport, setViewport],
  )

  const handleMouseUp = useCallback(() => { isPanning.current = false }, [])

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

  const handleDragMove = useCallback((_id: string, _x: number, _y: number) => {}, [])

  const handleDragEnd = useCallback(
    (id: string, x: number, y: number) => { updateElement(id, { x, y }) },
    [updateElement],
  )

  const sortedElements = Object.values(elements)
    .filter((el) => el.visible && el.type !== 'connector')
    .sort((a, b) => a.zIndex - b.zIndex)

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
      <Stage ref={stageRef} width={stageSize.width} height={stageSize.height}
        onWheel={handleWheel} onClick={handleStageClick}
        onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp}
        style={{ cursor: activeTool === 'pan' ? 'grab' : 'default' }}>
        <Layer x={viewport.x} y={viewport.y} scaleX={viewport.zoom} scaleY={viewport.zoom}>
          <Grid viewport={viewport} stageWidth={stageSize.width / viewport.zoom}
            stageHeight={stageSize.height / viewport.zoom} gridSize={gridSize} enabled={gridEnabled} />
          {sortedElements.map((el) => (
            <CanvasElement key={el.id} element={el} isSelected={selectedIds.has(el.id)}
              onSelect={handleSelect} onDragStart={handleDragStart}
              onDragMove={handleDragMove} onDragEnd={handleDragEnd} />
          ))}
        </Layer>
      </Stage>
    </div>
  )
}
