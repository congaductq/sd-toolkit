import { Rect } from 'react-konva'

interface SelectionBoxProps {
  start: { x: number; y: number } | null
  end: { x: number; y: number } | null
}

export function SelectionBox({ start, end }: SelectionBoxProps) {
  if (!start || !end) return null
  const x = Math.min(start.x, end.x)
  const y = Math.min(start.y, end.y)
  const width = Math.abs(end.x - start.x)
  const height = Math.abs(end.y - start.y)

  return (
    <Rect x={x} y={y} width={width} height={height}
      fill="rgba(203, 166, 247, 0.1)" stroke="#cba6f7" strokeWidth={1} dash={[4, 4]} listening={false} />
  )
}
