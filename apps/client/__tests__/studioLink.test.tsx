import { describe, expect, it } from 'vitest'
import { studioUrl } from '@/components/edit/EditToolbar'

// 편집 모드 [스튜디오에서 열기] (T-383, 스튜디오 기획 6장) — 지금 보는 페이지 주소를 넘긴다
describe('studioUrl', () => {
  it.each([
    [undefined, 'home'],
    [[], 'home'],
    [['about'], 'about'],
    [['about', 'team'], 'about%2Fteam'],
    ['notice', 'notice'],
    [['%EC%86%8C%EA%B0%9C'], '%EC%86%8C%EA%B0%9C'],
  ])('%j → ?page=%s', (path, page) => {
    expect(studioUrl(path)).toMatch(new RegExp(`/admin/pages/_design\\?page=${page}$`))
  })
})
