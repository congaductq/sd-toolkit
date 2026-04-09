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
            radius={5}
            fill="#cba6f7"
            stroke="#181825"
            strokeWidth={1.5}
            onMouseDown={(e) => {
              e.cancelBubble = true
              onDragStart(element.id, anchor)
            }}
            style={{ cursor: 'crosshair' }}
            listening={true}
          />
        )
      })}
    </>
  )
}
