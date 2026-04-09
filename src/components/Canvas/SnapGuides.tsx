import { Line } from 'react-konva'
import type { AlignmentGuide } from '../../engine/snap'

interface SnapGuidesProps {
  guides: AlignmentGuide[]
  stageWidth: number
  stageHeight: number
}

export function SnapGuides({ guides, stageWidth, stageHeight }: SnapGuidesProps) {
  return (
    <>
      {guides.map((guide, i) => {
        if (guide.type === 'vertical') {
          return (
            <Line key={`guide-${i}`} points={[guide.position, -stageHeight, guide.position, stageHeight * 2]}
              stroke="#f38ba8" strokeWidth={1} dash={[4, 4]} listening={false} />
          )
        }
        return (
          <Line key={`guide-${i}`} points={[-stageWidth, guide.position, stageWidth * 2, guide.position]}
            stroke="#f38ba8" strokeWidth={1} dash={[4, 4]} listening={false} />
        )
      })}
    </>
  )
}
