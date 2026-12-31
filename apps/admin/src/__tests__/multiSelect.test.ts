import { beforeEach, describe, expect, it } from 'vitest'
import { parseMoves } from '@/lib/fieldMove'
import { useDesignStore } from '@/stores/designStore'

const asSel = (sectionId: string) => (field: string | null) => ({ sectionId, field })

describe('여러 개 고르기 (T-408a)', () => {
  beforeEach(() => {
    useDesignStore.getState().select({ sectionId: null, field: null })
    useDesignStore.setState({ multi: [] })
  })

  it('Shift — 같은 섹션이면 더하고 빼고, 하나만 남으면 그 칸 하나 고르기, 다른 섹션이면 새로', () => {
    const s = useDesignStore.getState()
    s.select({ sectionId: 'a', field: 'title' }, 'canvas', null, 'title')
    s.toggleMulti('a', 'desc', asSel('a'))
    expect(useDesignStore.getState().multi).toEqual(['title', 'desc'])
    expect(useDesignStore.getState().exactField).toBe('title')
    s.toggleMulti('a', 'btn', asSel('a'))
    s.toggleMulti('a', 'title', asSel('a'))
    expect(useDesignStore.getState().multi).toEqual(['desc', 'btn'])
    expect(useDesignStore.getState().exactField).toBe('desc')
    s.toggleMulti('a', 'btn', asSel('a'))
    expect(useDesignStore.getState().multi).toEqual([])
    expect(useDesignStore.getState().selection).toEqual({ sectionId: 'a', field: 'desc' })
    s.toggleMulti('a', 'btn', asSel('a'))
    s.toggleMulti('b', 'x', asSel('b'))
    expect(useDesignStore.getState().multi).toEqual([])
    expect(useDesignStore.getState().selection).toEqual({ sectionId: 'b', field: 'x' })
    // 다른 것을 고르면 비운다
    s.toggleMulti('b', 'y', asSel('b'))
    expect(useDesignStore.getState().multi).toHaveLength(2)
    s.select({ sectionId: 'b', field: null })
    expect(useDesignStore.getState().multi).toEqual([])
  })

  it('캔버스가 돌려준 여러 칸 거리 — 이상한 칸 · 너무 먼 거리는 빼고, 이름 모르는 동작은 받지 않는다', () => {
    const value = JSON.stringify({
      device: 'mobile',
      action: 'v',
      moves: [
        { field: 'title', x: 0, y: 12 },
        { field: 'BAD"]', x: 0, y: 1 },
        { field: 'desc', x: 0, y: 99999 },
        { field: 'items.0.title', x: 3, y: 4 },
      ],
    })
    expect(parseMoves(value)).toEqual({
      device: 'mobile',
      action: 'v',
      moves: [
        { field: 'title', x: 0, y: 12 },
        { field: 'items.0.title', x: 3, y: 4 },
      ],
    })
    expect(
      parseMoves(JSON.stringify({ action: 'spin', moves: [{ field: 'a', x: 1, y: 1 }] }))
    ).toBeNull()
    expect(parseMoves(JSON.stringify({ action: 'l', moves: [] }))).toBeNull()
    expect(parseMoves('not json')).toBeNull()
  })
})
