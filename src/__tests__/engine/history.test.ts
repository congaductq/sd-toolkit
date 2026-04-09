import { describe, it, expect } from 'vitest'
import { HistoryManager, type Command } from '../../engine/history'

function makeCommand(execFn: () => void, undoFn: () => void, desc = 'test'): Command {
  return { execute: execFn, undo: undoFn, description: desc }
}

describe('HistoryManager', () => {
  it('starts with empty stacks', () => {
    const hm = new HistoryManager()
    expect(hm.canUndo()).toBe(false)
    expect(hm.canRedo()).toBe(false)
  })

  it('execute pushes onto undo stack', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    expect(val).toBe(1)
    expect(hm.canUndo()).toBe(true)
  })

  it('undo reverses the last command', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.undo()
    expect(val).toBe(0)
    expect(hm.canUndo()).toBe(false)
    expect(hm.canRedo()).toBe(true)
  })

  it('redo re-applies the undone command', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.undo()
    hm.redo()
    expect(val).toBe(1)
    expect(hm.canRedo()).toBe(false)
  })

  it('new execute after undo clears redo stack', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.undo()
    hm.execute(makeCommand(() => { val = 2 }, () => { val = 0 }))
    expect(hm.canRedo()).toBe(false)
    expect(val).toBe(2)
  })

  it('respects maxSize and drops oldest commands', () => {
    const hm = new HistoryManager(3)
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.execute(makeCommand(() => { val = 2 }, () => { val = 1 }))
    hm.execute(makeCommand(() => { val = 3 }, () => { val = 2 }))
    hm.execute(makeCommand(() => { val = 4 }, () => { val = 3 }))
    hm.undo()
    expect(val).toBe(3)
    hm.undo()
    expect(val).toBe(2)
    hm.undo()
    expect(val).toBe(1)
    expect(hm.canUndo()).toBe(false)
  })

  it('clear resets all stacks', () => {
    const hm = new HistoryManager()
    let val = 0
    hm.execute(makeCommand(() => { val = 1 }, () => { val = 0 }))
    hm.clear()
    expect(hm.canUndo()).toBe(false)
    expect(hm.canRedo()).toBe(false)
  })
})
