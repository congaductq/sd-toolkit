function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807 + 0) % 2147483647
    return (s - 1) / 2147483646
  }
}

export function generateWobblyRect(x: number, y: number, width: number, height: number, seed: number, wobbleAmount = 1.2): number[] {
  const rand = seededRandom(seed)
  const wobble = () => (rand() - 0.5) * wobbleAmount * 2
  const corners = [[x, y], [x + width, y], [x + width, y + height], [x, y + height]]
  const points: number[] = []

  for (let i = 0; i < corners.length; i++) {
    const [cx, cy] = corners[i]
    const [nx, ny] = corners[(i + 1) % corners.length]
    // Start point with slight wobble
    points.push(cx + wobble() * 0.5, cy + wobble() * 0.5)
    // 3 intermediate points along each edge
    for (let t = 1; t <= 3; t++) {
      const frac = t / 4
      const mx = cx + (nx - cx) * frac
      const my = cy + (ny - cy) * frac
      points.push(mx + wobble(), my + wobble())
    }
  }
  // Close
  points.push(points[0], points[1])
  return points
}

export function generateWobblyEllipse(_rx: number, _ry: number, width: number, height: number, seed: number, wobbleAmount = 1, segments = 36): number[] {
  const rand = seededRandom(seed)
  const wobble = () => (rand() - 0.5) * wobbleAmount * 2
  const radiusX = width / 2
  const radiusY = height / 2
  const points: number[] = []
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2
    points.push(Math.cos(angle) * radiusX + wobble(), Math.sin(angle) * radiusY + wobble())
  }
  return points
}

export function generateWobblyLine(x1: number, y1: number, x2: number, y2: number, seed: number, wobbleAmount = 0.8): number[] {
  const rand = seededRandom(seed)
  const wobble = () => (rand() - 0.5) * wobbleAmount * 2
  const points: number[] = [x1 + wobble() * 0.3, y1 + wobble() * 0.3]
  // Add 3 intermediate points
  for (let t = 1; t <= 3; t++) {
    const frac = t / 4
    points.push(
      x1 + (x2 - x1) * frac + wobble(),
      y1 + (y2 - y1) * frac + wobble()
    )
  }
  points.push(x2 + wobble() * 0.3, y2 + wobble() * 0.3)
  return points
}

export function idToSeed(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i)
    hash = hash & hash
  }
  return Math.abs(hash) || 1
}

export function getSketchFont(): string {
  return "'Caveat', cursive"
}

export function getCleanFont(): string {
  return "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
}
