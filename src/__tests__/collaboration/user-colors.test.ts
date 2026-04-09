import { describe, it, expect } from 'vitest'
import { getUserColor, USER_COLORS } from '../../collaboration/user-colors'

describe('getUserColor', () => {
  it('returns a color from the palette', () => {
    const color = getUserColor('user-123')
    expect(USER_COLORS).toContain(color)
  })

  it('returns the same color for the same userId', () => {
    const a = getUserColor('user-abc')
    const b = getUserColor('user-abc')
    expect(a).toBe(b)
  })

  it('returns different colors for different userIds', () => {
    const colors = new Set([
      getUserColor('alice'),
      getUserColor('bob'),
      getUserColor('charlie'),
      getUserColor('dave'),
    ])
    expect(colors.size).toBeGreaterThanOrEqual(2)
  })
})
