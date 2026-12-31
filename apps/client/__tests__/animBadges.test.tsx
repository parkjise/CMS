import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { AnimBadges } from '@/components/design/AnimBadges'
import { DESIGN_SOURCE } from '@/lib/designBridge'

const SID = '11111111-2222-3333-4444-555555555555'

describe('판 애니메이션 표시 (T-409b)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('효과가 달린 요소 오른쪽 위에 ✦ · ↕, 디자인을 받으면 다시 찾는다', async () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
    document.body.innerHTML = `
      <h2 data-section-id="${SID}" data-field="title" style='--cms-anim:"enter up view 700 0 out mid once"'>제목</h2>
      <img data-section-id="${SID}" data-field="image" style='--cms-anim:"scroll grow 40 up 1"' alt="">
      <p data-section-id="${SID}" data-field="desc">설명</p>`
    for (const el of Array.from(document.querySelectorAll('[data-field]'))) {
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        top: 100,
        left: 20,
        width: 300,
        height: 40,
        right: 320,
        bottom: 140,
        x: 20,
        y: 100,
        toJSON: () => ({}),
      })
    }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const { container } = render(<AnimBadges />, { container: host })
    const marks = () =>
      Array.from(container.querySelectorAll('[data-design-anim]')).map(
        (x) => `${x.getAttribute('data-design-anim')}:${x.textContent}`
      )
    expect(marks()).toEqual(['enter:✦', 'scroll:↕'])
    // 관리자가 설명 칸에 효과를 단 디자인을 보낸다
    ;(document.querySelector('[data-field="desc"]') as HTMLElement).style.setProperty(
      '--cms-anim',
      '"enter fade load 700 0 out mid once"'
    )
    // 다시 찾기 한 번만 바로 (자리 따라가기는 다음 화면이라 부르지 않는다)
    vi.mocked(window.requestAnimationFrame).mockImplementationOnce((cb) => {
      cb(0)
      return 0
    })
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { source: DESIGN_SOURCE, type: 'style', sectionId: SID },
        })
      )
    })
    expect(marks()).toEqual(['enter:✦', 'scroll:↕', 'enter:✦'])
  })
})
