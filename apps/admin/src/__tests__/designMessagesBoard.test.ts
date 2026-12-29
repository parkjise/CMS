import { describe, expect, it } from 'vitest'
import { designMessage, MAX_EDIT_VALUE, parseDesignMessage } from '@/lib/designMessages'

// 디자인 판 모드 메시지 (T-405a) — 홈페이지 apps/client/lib/designBridge.ts 와 같은 규칙
describe('디자인 판 메시지', () => {
  it('자리(layout)는 긴 값도 받는다', () => {
    const long = JSON.stringify({ fields: 'x'.repeat(MAX_EDIT_VALUE + 100) })
    expect(parseDesignMessage(designMessage('layout', null, null, { value: long }))?.value).toBe(long)
  })

  it('다른 메시지는 지금 한도 그대로', () => {
    const long = 'x'.repeat(MAX_EDIT_VALUE + 1)
    expect(parseDesignMessage(designMessage('edit', 's1', 'title', { value: long }))?.value).toBeUndefined()
  })

  it('슬라이드 장 바꾸기(slide)를 알아본다', () => {
    const msg = parseDesignMessage(designMessage('slide', 's1', null, { value: '2' }))
    expect(msg).toMatchObject({ type: 'slide', sectionId: 's1', value: '2' })
  })
})
