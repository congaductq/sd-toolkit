import { Circle } from 'react-konva'
import type { BaseElement, AnchorPoint } from '../../types/elements'
import { getAnchorPosition } from '../../engine/connectors'

interface AnchorPointsProps {
  element: BaseElement
  onDragStart: (elementId: string, anchor: AnchorPoint) => void
}

export function AnchorPoints({ element, onDragStart }: AnchorPointsProps) {
  const anchors: AnchorPoint[] = ['top', 'right', 'bottom', 'left']

  return (
    <>
      {anchors.map((anchor) => {
        const pos = getAnchorPosition(element, anchor)
        return (
          <Circle
            key={anchor}
            x={pos.x}
            y={pos.y}
            radius={7}
            fill="#cba6f7"
            stroke="#181825"
            strokeWidth={2}
            hitStrokeWidth={10}
            onMouseDown={(e: any) => {
              e.cancelBubble = true
              if (e.evt) e.evt.stopPropagation()
              onDragStart(element.id, anchor)
            }}
            onMouseEnter={(e: any) => {
              const stage = e.target.getStage()
              if (stage) stage.container().style.cursor = 'crosshair'
            }}
            onMouseLeave={(e: any) => {
              const stage = e.target.getStage()
              if (stage) stage.container().style.cursor = 'default'
            }}
            listening={true}
          />
        )
      })}
    </>
  )
}
