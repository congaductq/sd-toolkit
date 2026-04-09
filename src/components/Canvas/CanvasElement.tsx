import { Rect, Circle, Text, Line } from 'react-konva'
import type { BaseElement } from '../../types/elements'

interface CanvasElementProps {
  element: BaseElement
  isSelected: boolean
  onSelect: (id: string, shiftKey: boolean) => void
  onDragStart: (id: string) => void
  onDragMove: (id: string, x: number, y: number) => void
  onDragEnd: (id: string, x: number, y: number) => void
}

export function CanvasElement({
  element, isSelected, onSelect, onDragStart, onDragMove, onDragEnd,
}: CanvasElementProps) {
  const commonProps = {
    x: element.x,
    y: element.y,
    rotation: element.rotation,
    opacity: element.opacity,
    draggable: !element.locked,
    onClick: (e: any) => onSelect(element.id, e.evt.shiftKey),
    onDragStart: () => onDragStart(element.id),
    onDragMove: (e: any) => onDragMove(element.id, e.target.x(), e.target.y()),
    onDragEnd: (e: any) => onDragEnd(element.id, e.target.x(), e.target.y()),
  }

  switch (element.type) {
    case 'rect':
      return (
        <Rect {...commonProps} width={element.width} height={element.height}
          fill={element.style.fill} stroke={isSelected ? '#cba6f7' : element.style.stroke}
          strokeWidth={isSelected ? 2 : element.style.strokeWidth} cornerRadius={4} />
      )
    case 'circle':
      return (
        <Circle {...commonProps}
          x={element.x + element.width / 2} y={element.y + element.height / 2}
          radiusX={element.width / 2} radiusY={element.height / 2}
          fill={element.style.fill} stroke={isSelected ? '#cba6f7' : element.style.stroke}
          strokeWidth={isSelected ? 2 : element.style.strokeWidth}
          offsetX={0} offsetY={0} draggable={!element.locked}
          onClick={(e: any) => onSelect(element.id, e.evt.shiftKey)}
          onDragStart={() => onDragStart(element.id)}
          onDragMove={(e: any) => onDragMove(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)}
          onDragEnd={(e: any) => onDragEnd(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)}
        />
      )
    case 'text':
      return (
        <Text {...commonProps} width={element.width} height={element.height}
          text={(element.metadata.text as string) ?? 'Text'}
          fontSize={element.style.fontSize ?? 16}
          fontFamily={element.style.fontFamily ?? 'Inter, sans-serif'}
          fill="#cdd6f4" align={element.style.textAlign ?? 'left'} verticalAlign="middle" />
      )
    case 'line': {
      const points = (element.metadata.points as number[]) ?? [0, 0, 100, 0]
      return (
        <Line {...commonProps} points={points} stroke={element.style.stroke}
          strokeWidth={element.style.strokeWidth} hitStrokeWidth={10} />
      )
    }
    default:
      return null
  }
}
