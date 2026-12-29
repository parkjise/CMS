import { beforeEach, describe, expect, it } from 'vitest'
import { useDesignStore } from '@/stores/designStore'

// 섹션 폼 · 페이지 설정 창 고친 표시를 따로 센다 (T-405c) — 둘이 함께 열려 있을 수 있어서
describe('고친 표시 — 섹션 폼 · 페이지 설정 창', () => {
  beforeEach(() => {
    useDesignStore.getState().reset()
    useDesignStore.setState({ pageSettingsFor: null })
  })
  const s = () => useDesignStore.getState()

  it('formDirty 는 둘 중 하나라도', () => {
    s().setSettingsDirty(true)
    s().setFormDirty(false)
    expect(s().formDirty).toBe(true)
    s().setSettingsDirty(false)
    expect(s().formDirty).toBe(false)
    s().setFormDirty(true)
    s().setSettingsDirty(false)
    expect(s().formDirty).toBe(true)
  })

  it('페이지 설정만 고친 채면 블록 고르기는 막지 않고, 창 닫기만 묻는다', () => {
    s().setPageSettingsFor('about')
    s().setSettingsDirty(true)
    s().select({ sectionId: 'hero', field: null }, 'canvas')
    expect(s().selection.sectionId).toBe('hero')
    expect(s().pendingMove).toBeNull()
    s().setPageSettingsFor(null)
    expect(s().pageSettingsFor).toBe('about')
    expect(s().pendingMove).toEqual({ pageSettingsFor: null })
    s().confirmMove()
    expect(s().pageSettingsFor).toBeNull()
    expect(s().settingsDirty).toBe(false)
  })

  it('섹션 폼을 버리고 옮겨도 페이지 설정 창 입력은 남는다', () => {
    s().setPageSettingsFor('about')
    s().setSettingsDirty(true)
    s().setFormDirty(true)
    s().select({ sectionId: 'hero', field: null }, 'canvas')
    expect(s().pendingMove?.selection?.sectionId).toBe('hero')
    s().confirmMove()
    expect(s().selection.sectionId).toBe('hero')
    expect(s().contentDirty).toBe(false)
    expect(s().settingsDirty).toBe(true)
    expect(s().formDirty).toBe(true)
  })

  it('확대 요청은 매번 새 번호', () => {
    s().requestZoom(2)
    const first = s().zoomRequest
    s().requestZoom(2)
    expect(s().zoomRequest?.seq).toBe((first?.seq ?? 0) + 1)
    expect(s().zoomRequest?.kind).toBe(2)
  })
})
