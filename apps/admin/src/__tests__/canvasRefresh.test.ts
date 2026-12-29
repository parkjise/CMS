import { describe, expect, it } from 'vitest'
import { canvasPath } from '@/components/design/CanvasFrame'
import { useDesignStore } from '@/stores/designStore'

describe('캔버스 다시 불러오지 않기', () => {
  it('저장 뒤 맞추기는 안에서 바꾸기, 저장 실패만 처음부터 다시', () => {
    const before = useDesignStore.getState()
    useDesignStore.getState().reloadCanvas()
    expect(useDesignStore.getState().canvasRefresh).toBe(before.canvasRefresh + 1)
    expect(useDesignStore.getState().canvasVersion).toBe(before.canvasVersion)
    useDesignStore.getState().remountCanvas()
    expect(useDesignStore.getState().canvasVersion).toBe(before.canvasVersion + 1)
  })

  it('캔버스 안에서 옮길 경로 — 주소에서 경로와 물음표 뒤만', () => {
    expect(canvasPath('https://site.mycms.uk/hana/preview?draft=t&page=about&design=1')).toBe(
      '/hana/preview?draft=t&page=about&design=1'
    )
    expect(canvasPath('잘못된 주소')).toBe('')
  })
})
