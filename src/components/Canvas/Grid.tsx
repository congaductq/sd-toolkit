import React from 'react'
import { Line } from 'react-konva'
import type { Viewport } from '../../engine/viewport'

interface GridProps {
  viewport: Viewport
  stageWidth: number
  stageHeight: number
  gridSize: number
  enabled: boolean
}

export function Grid({ viewport, stageWidth, stageHeight, gridSize, enabled }: GridProps) {
  if (!enabled) return null

  const lines: React.JSX.Element[] = []
  const scaledGrid = gridSize * viewport.zoom

  if (scaledGrid < 5) return null

  const offsetX = viewport.x % scaledGrid
  const offsetY = viewport.y % scaledGrid

  for (let x = offsetX; x < stageWidth; x += scaledGrid) {
    lines.push(
      <Line key={`v-${x}`} points={[x, 0, x, stageHeight]} stroke="#313244" strokeWidth={0.5} listening={false} />,
    )
  }

  for (let y = offsetY; y < stageHeight; y += scaledGrid) {
    lines.push(
      <Line key={`h-${y}`} points={[0, y, stageWidth, y]} stroke="#313244" strokeWidth={0.5} listening={false} />,
    )
  }

  return <>{lines}</>
}
