import { Line, Text } from 'react-konva'
import type { Connector, BaseElement } from '../../types/elements'
import { computeStraightPath, computeOrthogonalPath, computeCurvedPath } from '../../engine/connectors'

interface ConnectorElementProps {
  connector: Connector
  elements: Record<string, BaseElement>
  isSelected: boolean
  onSelect: (id: string, shiftKey: boolean) => void
}

export function ConnectorElement({ connector, elements, isSelected, onSelect }: ConnectorElementProps) {
  const source = elements[connector.sourceId]
  const target = elements[connector.targetId]
  if (!source || !target) return null

  let points: { x: number; y: number }[]
  switch (connector.routingMode) {
    case 'straight':
      points = computeStraightPath(source, connector.sourceAnchor, target, connector.targetAnchor)
      break
    case 'curved':
      points = computeCurvedPath(source, connector.sourceAnchor, target, connector.targetAnchor)
      break
    default:
      points = computeOrthogonalPath(source, connector.sourceAnchor, target, connector.targetAnchor)
  }

  const flatPoints = points.flatMap((p) => [p.x, p.y])

  return (
    <>
      <Line
        points={flatPoints}
        stroke={isSelected ? '#cba6f7' : connector.style.stroke}
        strokeWidth={isSelected ? 3 : connector.style.strokeWidth}
        tension={connector.routingMode === 'curved' ? 0.5 : 0}
        hitStrokeWidth={15}
        listening={true}
        onClick={(e: any) => onSelect(connector.id, e.evt.shiftKey)}
      />
      {connector.label && (
        <Text
          x={(points[0].x + points[points.length - 1].x) / 2 - 20}
          y={(points[0].y + points[points.length - 1].y) / 2 - 10}
          text={connector.label}
          fontSize={12}
          fill="#a6adc8"
          listening={false}
        />
      )}
    </>
  )
}
