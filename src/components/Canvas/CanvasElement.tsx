import { Rect, Circle, Text, Line, Group } from 'react-konva'
import type { BaseElement } from '../../types/elements'
import { useEditorStore } from '../../hooks/useEditorStore'
import {
  generateWobblyRect,
  generateWobblyEllipse,
  generateWobblyLine,
  idToSeed,
  getSketchFont,
  getCleanFont,
} from '../../engine/sketch-renderer'

interface CanvasElementProps {
  element: BaseElement
  isSelected: boolean
  onSelect: (id: string, shiftKey: boolean) => void
  onDragStart: (id: string) => void
  onDragMove: (id: string, x: number, y: number) => void
  onDragEnd: (id: string, x: number, y: number) => void
  onDoubleClick?: (id: string) => void
  onMouseEnter?: () => void
  onMouseLeave?: () => void
}

export function CanvasElement({
  element, isSelected, onSelect, onDragStart, onDragMove, onDragEnd, onDoubleClick, onMouseEnter, onMouseLeave,
}: CanvasElementProps) {
  const renderMode = useEditorStore((s) => s.renderMode)
  const isSketch = renderMode === 'sketch'

  const commonProps = {
    id: element.id,
    x: element.x,
    y: element.y,
    rotation: element.rotation,
    opacity: element.opacity,
    draggable: !element.locked,
    onClick: (e: any) => onSelect(element.id, e.evt.shiftKey),
    onDblClick: () => onDoubleClick?.(element.id),
    onDragStart: () => onDragStart(element.id),
    onDragMove: (e: any) => onDragMove(element.id, e.target.x(), e.target.y()),
    onDragEnd: (e: any) => onDragEnd(element.id, e.target.x(), e.target.y()),
    onMouseEnter: () => onMouseEnter?.(),
    onMouseLeave: () => onMouseLeave?.(),
  }

  const strokeColor = isSelected ? '#cba6f7' : element.style.stroke
  const strokeWidth = isSelected ? 2 : element.style.strokeWidth
  const labelText = (element.metadata.text as string) ?? ''
  const fontFamily = isSketch ? getSketchFont() : getCleanFont()

  // Render a centered label inside shapes
  const renderLabel = (offsetX = 0, offsetY = 0) => {
    if (!labelText) return null
    return (
      <Text
        x={element.x + offsetX}
        y={element.y + offsetY}
        width={element.width}
        height={element.height}
        text={labelText}
        fontSize={isSketch ? 15 : 14}
        fontFamily={fontFamily}
        fill="#212529"
        align="center"
        verticalAlign="middle"
        listening={false}
      />
    )
  }

  switch (element.type) {
    case 'rect': {
      if (isSketch) {
        const seed = idToSeed(element.id)
        const points = generateWobblyRect(0, 0, element.width, element.height, seed)
        return (
          <Group>
            <Line {...commonProps} points={points} closed tension={0.3}
              fill={element.style.fill} stroke={strokeColor} strokeWidth={strokeWidth} />
            {renderLabel()}
          </Group>
        )
      }
      return (
        <Group>
          <Rect {...commonProps} width={element.width} height={element.height}
            fill={element.style.fill} stroke={strokeColor}
            strokeWidth={strokeWidth} cornerRadius={4} />
          {renderLabel()}
        </Group>
      )
    }
    case 'circle': {
      if (isSketch) {
        const seed = idToSeed(element.id)
        const points = generateWobblyEllipse(
          element.width / 2, element.height / 2,
          element.width, element.height, seed,
        )
        return (
          <Group>
            <Line
              id={element.id}
              x={element.x + element.width / 2} y={element.y + element.height / 2}
              rotation={element.rotation} opacity={element.opacity}
              draggable={!element.locked}
              onClick={(e: any) => onSelect(element.id, e.evt.shiftKey)}
              onDblClick={() => onDoubleClick?.(element.id)}
              onDragStart={() => onDragStart(element.id)}
              onDragMove={(e: any) => onDragMove(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)}
              onDragEnd={(e: any) => onDragEnd(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)}
              points={points} closed tension={0.3}
              fill={element.style.fill} stroke={strokeColor} strokeWidth={strokeWidth} />
            {renderLabel()}
          </Group>
        )
      }
      return (
        <Group>
          <Circle
            id={element.id}
            x={element.x + element.width / 2} y={element.y + element.height / 2}
            radiusX={element.width / 2} radiusY={element.height / 2}
            fill={element.style.fill} stroke={strokeColor}
            strokeWidth={strokeWidth}
            rotation={element.rotation} opacity={element.opacity}
            offsetX={0} offsetY={0} draggable={!element.locked}
            onClick={(e: any) => onSelect(element.id, e.evt.shiftKey)}
            onDblClick={() => onDoubleClick?.(element.id)}
            onDragStart={() => onDragStart(element.id)}
            onDragMove={(e: any) => onDragMove(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)}
            onDragEnd={(e: any) => onDragEnd(element.id, e.target.x() - element.width / 2, e.target.y() - element.height / 2)}
          />
          {renderLabel()}
        </Group>
      )
    }
    case 'text': {
      const baseFontSize = element.style.fontSize ?? 16
      const fontSize = isSketch ? baseFontSize * 1.1 : baseFontSize
      const textFontFamily = isSketch ? getSketchFont() : (element.style.fontFamily ?? getCleanFont())
      return (
        <Text {...commonProps} width={element.width} height={element.height}
          text={(element.metadata.text as string) ?? 'Text'}
          fontSize={fontSize}
          fontFamily={textFontFamily}
          fill="#212529" align={element.style.textAlign ?? 'left'} verticalAlign="middle" />
      )
    }
    case 'line': {
      const rawPoints = (element.metadata.points as number[]) ?? [0, 0, 100, 0]
      if (isSketch && rawPoints.length >= 4) {
        const seed = idToSeed(element.id)
        const x1 = rawPoints[0], y1 = rawPoints[1]
        const x2 = rawPoints[rawPoints.length - 2], y2 = rawPoints[rawPoints.length - 1]
        const points = generateWobblyLine(x1, y1, x2, y2, seed)
        return (
          <Line {...commonProps} points={points} tension={0.3} stroke={strokeColor}
            strokeWidth={strokeWidth} hitStrokeWidth={10} />
        )
      }
      return (
        <Line {...commonProps} points={rawPoints} stroke={strokeColor}
          strokeWidth={strokeWidth} hitStrokeWidth={10} />
      )
    }
    default:
      return null
  }
}
