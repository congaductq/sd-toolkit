import { useRef, useEffect } from 'react'
import { Transformer } from 'react-konva'
import type Konva from 'konva'

interface TransformHandlerProps {
  selectedNodes: Konva.Node[]
  onTransformEnd: (id: string, attrs: { x: number; y: number; width: number; height: number; rotation: number }) => void
}

export function TransformHandler({ selectedNodes, onTransformEnd }: TransformHandlerProps) {
  const trRef = useRef<Konva.Transformer>(null)

  useEffect(() => {
    if (!trRef.current) return
    trRef.current.nodes(selectedNodes)
    trRef.current.getLayer()?.batchDraw()
  }, [selectedNodes])

  return (
    <Transformer
      ref={trRef}
      enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
      boundBoxFunc={(oldBox, newBox) => {
        if (newBox.width < 10 || newBox.height < 10) return oldBox
        return newBox
      }}
      onTransformEnd={(e) => {
        const node = e.target
        const id = node.id()
        const scaleX = node.scaleX()
        const scaleY = node.scaleY()
        node.scaleX(1)
        node.scaleY(1)
        onTransformEnd(id, {
          x: node.x(),
          y: node.y(),
          width: Math.max(10, node.width() * scaleX),
          height: Math.max(10, node.height() * scaleY),
          rotation: node.rotation(),
        })
      }}
    />
  )
}
