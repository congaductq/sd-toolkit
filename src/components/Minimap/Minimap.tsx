import { useCallback, useMemo } from 'react'
import { Stage, Layer, Rect } from 'react-konva'
import { useEditorStore } from '../../hooks/useEditorStore'

const MINIMAP_WIDTH = 200
const MINIMAP_HEIGHT = 140

export function Minimap() {
  const elements = useEditorStore((s) => s.elements)
  const viewport = useEditorStore((s) => s.viewport)
  const setViewport = useEditorStore((s) => s.setViewport)

  const visibleElements = useMemo(
    () => Object.values(elements).filter((el) => el.visible),
    [elements],
  )

  const bounds = useMemo(() => {
    if (visibleElements.length === 0) return { minX: 0, minY: 0, maxX: 1000, maxY: 800 }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const el of visibleElements) {
      minX = Math.min(minX, el.x)
      minY = Math.min(minY, el.y)
      maxX = Math.max(maxX, el.x + el.width)
      maxY = Math.max(maxY, el.y + el.height)
    }
    const padding = 100
    return { minX: minX - padding, minY: minY - padding, maxX: maxX + padding, maxY: maxY + padding }
  }, [visibleElements])

  const contentWidth = bounds.maxX - bounds.minX
  const contentHeight = bounds.maxY - bounds.minY
  const scale = Math.min(MINIMAP_WIDTH / contentWidth, MINIMAP_HEIGHT / contentHeight)

  const handleClick = useCallback(
    (e: any) => {
      const stage = e.target.getStage()
      const pos = stage.getPointerPosition()
      if (!pos) return
      const canvasX = pos.x / scale + bounds.minX
      const canvasY = pos.y / scale + bounds.minY
      setViewport({
        x: -(canvasX * viewport.zoom) + 400,
        y: -(canvasY * viewport.zoom) + 300,
        zoom: viewport.zoom,
      })
    },
    [scale, bounds, viewport.zoom, setViewport],
  )

  const vpX = (-viewport.x / viewport.zoom - bounds.minX) * scale
  const vpY = (-viewport.y / viewport.zoom - bounds.minY) * scale
  const vpW = (800 / viewport.zoom) * scale
  const vpH = (600 / viewport.zoom) * scale

  return (
    <div className="minimap">
      <Stage width={MINIMAP_WIDTH} height={MINIMAP_HEIGHT} onClick={handleClick}>
        <Layer>
          <Rect x={0} y={0} width={MINIMAP_WIDTH} height={MINIMAP_HEIGHT} fill="#11111b" />
          {visibleElements.map((el) => (
            <Rect key={el.id} x={(el.x - bounds.minX) * scale} y={(el.y - bounds.minY) * scale}
              width={el.width * scale} height={el.height * scale} fill="#585b70" listening={false} />
          ))}
          <Rect x={vpX} y={vpY} width={vpW} height={vpH}
            stroke="#cba6f7" strokeWidth={1} fill="transparent" listening={false} />
        </Layer>
      </Stage>
    </div>
  )
}
