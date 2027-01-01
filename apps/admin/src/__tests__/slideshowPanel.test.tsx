import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SlideshowSec } from '@/components/design/SlideshowSec'
import { parseBoardLayout } from '@/lib/boardLayout'
import {
  type Slideshow,
  type SlideshowKey,
  SLIDESHOW_KEYS,
  hasSlideshow,
  parseSlideshowInfo,
  resetSlideshow,
  setSlideHeight,
  setSlideshow,
} from '@/lib/slideshow'
import type { DraftSection } from '@/hooks/usePageDraft'
import type { SectionStyle } from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'

const SID = '11111111-2222-3333-4444-555555555555'
const section = {
  id: SID,
  label: '메인 비주얼',
  section_type: 'HERO_SLIDER',
  settings: [],
} as unknown as DraftSection
const BASE: Slideshow = {
  fx: 'slide',
  speed: 600,
  auto: 5,
  pause: true,
  drag: true,
  loop: true,
  arrows: 'bottom',
  pager: 'dots',
  play: true,
}

const setup = (style: SectionStyle = {}, show: SlideshowKey[] = SLIDESHOW_KEYS) => {
  const onChange = vi.fn()
  const view = render(
    <SlideshowSec section={section} style={style} onChange={onChange} info={{ show, base: BASE }} />
  )
  return { onChange, view }
}

describe('슬라이드 설정 값 (T-412b)', () => {
  it('바꾼 값만 남기고, 처음대로는 설정 · 모든 기기 높이를 지운다', () => {
    const a = setSlideshow({}, { fx: 'fade' })
    expect(a).toEqual({ slideshow: { fx: 'fade' } })
    expect(setSlideshow(a, { fx: undefined })).toEqual({})
    const h = setSlideHeight({ pc: { paddingTop: 20 } }, 'mobile', 0)
    expect(h).toEqual({ pc: { paddingTop: 20 }, mobile: { slideHeight: 0 } })
    expect(hasSlideshow(h)).toBe(true)
    expect(resetSlideshow({ ...h, slideshow: { auto: 3 } })).toEqual({ pc: { paddingTop: 20 } })
    expect(hasSlideshow({ pc: { paddingTop: 20 } })).toBe(false)
  })

  it('판이 보낸 표시는 아는 값만 받는다', () => {
    expect(
      parseSlideshowInfo({ show: ['fx', 'evil', 'height'], base: { fx: 'cube', speed: 700 } })
    ).toEqual({
      show: ['fx', 'height'],
      base: { speed: 700 },
    })
    expect(parseSlideshowInfo({ show: [] })).toBeNull()
    const layout = parseBoardLayout(
      JSON.stringify({
        width: 1440,
        height: 3000,
        viewport: 900,
        sections: [
          {
            id: SID,
            type: 'HERO_SLIDER',
            box: { top: 0, left: 0, width: 1440, height: 900 },
            slideshow: { show: ['auto', 'loop'], base: { auto: 3 } },
          },
        ],
        fields: [],
        header: null,
        footer: null,
        floating: [],
      })
    )
    expect(layout?.sections[0].slideshow).toEqual({ show: ['auto', 'loop'], base: { auto: 3 } })
  })
})

describe('슬라이드 설정 창 (T-412b)', () => {
  afterEach(() => useDesignStore.getState().reset())

  it('처음 값을 보여 주고, 효과 · 빠르기 · 저절로 · 표시를 바꾼다', async () => {
    const { onChange } = setup()
    expect(screen.getByRole('button', { name: '옆으로 밀기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await userEvent.click(screen.getByRole('button', { name: '돌려 넘기기' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { slideshow: { fx: 'flip' } },
      'slideshow.fx',
      '메인 비주얼 · 슬라이드 효과 돌려 넘기기'
    )
    const speed = screen.getByLabelText('넘어가는 빠르기')
    fireEvent.change(speed, { target: { value: '1200' } })
    fireEvent.blur(speed)
    expect(onChange).toHaveBeenLastCalledWith(
      { slideshow: { speed: 1200 } },
      'slideshow.speed',
      expect.stringContaining('1.2초')
    )
    await userEvent.click(screen.getByRole('button', { name: '양옆' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { slideshow: { arrows: 'side' } },
      'slideshow.arrows',
      expect.any(String)
    )
    await userEvent.click(screen.getByRole('button', { name: '숫자 1/3' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { slideshow: { pager: 'number' } },
      'slideshow.pager',
      expect.any(String)
    )
    await userEvent.click(screen.getByRole('button', { name: '저절로 넘기기' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { slideshow: { auto: 0 } },
      'slideshow.auto',
      '메인 비주얼 · 슬라이드 저절로 넘기기 끄기'
    )
  })

  it('저절로 끄면 몇 초 · 멈추기 · 재생 단추 대신 안내', () => {
    setup({ slideshow: { auto: 0 } })
    expect(screen.queryByLabelText('몇 초마다')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '마우스 올리면 멈추기' })).not.toBeInTheDocument()
    expect(screen.getByText(/저절로 넘기기를 켜면 재생/)).toBeInTheDocument()
  })

  it('높이는 고치는 기기에만 — 화면 가득 · 정한 높이', async () => {
    useDesignStore.setState({ device: 'mobile' })
    const { onChange, view } = setup()
    expect(screen.getByText('높이 · 휴대폰')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '화면 가득' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { mobile: { slideHeight: 0 } },
      'mobile.slideHeight',
      expect.any(String)
    )
    view.rerender(
      <SlideshowSec
        section={section}
        style={{ mobile: { slideHeight: 500 } }}
        onChange={onChange}
        info={{ show: SLIDESHOW_KEYS, base: BASE }}
      />
    )
    const h = screen.getByLabelText('높이')
    expect(h).toHaveValue(500)
    fireEvent.change(h, { target: { value: '720' } })
    fireEvent.blur(h)
    expect(onChange).toHaveBeenLastCalledWith(
      { mobile: { slideHeight: 720 } },
      'mobile.slideHeight',
      expect.stringContaining('720px')
    )
    await userEvent.click(screen.getByRole('button', { name: '템플릿 처음대로' }))
    expect(onChange).toHaveBeenLastCalledWith(
      {},
      'slideshow.reset',
      '메인 비주얼 · 슬라이드 템플릿 처음대로'
    )
  })

  it('바뀔 때 글 — 나타날 때 효과만, 차례로 · 하나씩 늦게', async () => {
    const { onChange } = setup()
    await userEvent.click(screen.getByRole('button', { name: /글 애니메이션/ }))
    expect(screen.getByRole('button', { name: '제목 · 설명 · 단추가 차례로' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('하나씩 늦게 막대'), { target: { value: '300' } })
    await userEvent.click(screen.getByRole('button', { name: '적용' }))
    const [after, key] = onChange.mock.calls.at(-1)!
    expect(key).toBe('slideshow.text')
    expect(after.slideshow).toMatchObject({ text: { kind: 'enter' }, textGap: 300 })
  })

  it('템플릿이 연 값만 — 브랜드 소개 사진은 넘기기 값만', () => {
    setup({}, ['speed', 'auto', 'pause', 'drag', 'loop'])
    expect(screen.queryByRole('group', { name: '넘기기 효과' })).not.toBeInTheDocument()
    expect(screen.queryByText('표시')).not.toBeInTheDocument()
    expect(screen.queryByText(/높이 ·/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('넘어가는 빠르기')).toBeInTheDocument()
  })
})
