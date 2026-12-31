import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AnimSec } from '@/components/design/AnimSec'
import { animSummary, readAnim, setAnim } from '@/lib/fieldAnim'
import type { SectionStyle } from '@/lib/styleSchema'

const setup = (style: SectionStyle = {}) => {
  const onChange = vi.fn()
  render(
    <div className="fg-panel">
      <AnimSec
        path="main_title"
        name="큰 제목"
        sectionLabel="메인 비주얼"
        sample="안녕하세요"
        style={style}
        onChange={onChange}
      />
    </div>
  )
  return onChange
}

describe('애니메이션 값 (T-409b)', () => {
  it('읽기 · 바꾸기 · 없애기 — 다 없애면 anim 칸째 뺀다', () => {
    const one = setAnim(
      { pc: { paddingTop: 40 } },
      'title',
      readAnim({ kind: 'enter', fx: 'fade' })
    )
    expect(one.anim?.title).toMatchObject({ kind: 'enter', fx: 'fade', dur: 700 })
    expect(setAnim(one, 'title', null)).toEqual({ pc: { paddingTop: 40 } })
    expect(readAnim({ kind: 'enter', fx: 'spin' })).toBeNull()
    expect(readAnim({ kind: 'scroll', sfx: 'grow', amt: 500 })).toMatchObject({ amt: 100 })
    expect(animSummary(null)).toBe('없음')
    expect(animSummary(readAnim({ kind: 'enter', fx: 'up', dur: 900 }))).toBe(
      '아래에서 위로 · 0.9초'
    )
    expect(animSummary(readAnim({ kind: 'scroll', sfx: 'parallax', amt: 40 }))).toBe(
      '↕ 천천히 따라오기 · 세기 40%'
    )
  })
})

describe('애니메이션 설정 창', () => {
  it('단추에 지금 효과, 열면 처음은 아래에서 위로 — 효과에 마우스를 올리면 미리보기가 그 효과로', async () => {
    setup()
    const btn = screen.getByRole('button', { name: /애니메이션 설정/ })
    expect(btn).toHaveTextContent('없음')
    await userEvent.click(btn)
    const dialog = screen.getByTestId('anim-dialog')
    expect(screen.getByText('애니메이션 설정 · 큰 제목')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '아래에서 위로' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(screen.getByTestId('anim-stage')).toHaveAttribute('data-fx', 'up')
    expect(screen.getByTestId('anim-stage')).toHaveTextContent('안녕하세요')
    fireEvent.mouseEnter(within(dialog).getByRole('button', { name: '톡 튀어나오기' }))
    expect(screen.getByTestId('anim-stage')).toHaveAttribute('data-fx', 'pop')
    fireEvent.mouseLeave(within(dialog).getByRole('group', { name: '효과' }))
    expect(screen.getByTestId('anim-stage')).toHaveAttribute('data-fx', 'up')
    // 처음엔 없앨 것이 없다
    expect(within(dialog).queryByRole('button', { name: '애니메이션 없애기' })).toBeNull()
  })

  it('고르고 값을 바꿔 [적용] — 한 번에 저장 (되돌리기 이름 · 키)', async () => {
    const onChange = setup({ pc: { paddingTop: 40 } })
    await userEvent.click(screen.getByRole('button', { name: /애니메이션 설정/ }))
    const dialog = screen.getByTestId('anim-dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: '글자가 써지듯' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '페이지 열릴 때' }))
    fireEvent.change(within(dialog).getByRole('slider', { name: '길이 막대' }), {
      target: { value: '1200' },
    })
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: '움직임' }),
      'bounce'
    )
    await userEvent.click(within(dialog).getByRole('button', { name: '길게' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '볼 때마다' }))
    expect(onChange).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: '적용' }))
    expect(onChange).toHaveBeenCalledWith(
      {
        pc: { paddingTop: 40 },
        anim: {
          main_title: {
            kind: 'enter',
            fx: 'type',
            trigger: 'load',
            dur: 1200,
            delay: 0,
            ease: 'bounce',
            dist: 'long',
            repeat: 'every',
          },
        },
      },
      'anim.main_title',
      '메인 비주얼 · 큰 제목 애니메이션 글자가 써지듯'
    )
    expect(screen.queryByTestId('anim-dialog')).toBeNull()
  })

  it('스크롤에 맞춰 — 효과 6가지 · 세기 · 방향 · 부드럽게, 적용하면 그 값만', async () => {
    const onChange = setup()
    await userEvent.click(screen.getByRole('button', { name: /애니메이션 설정/ }))
    const dialog = screen.getByTestId('anim-dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: '스크롤에 맞춰' }))
    expect(within(dialog).getAllByRole('button', { pressed: false }).length).toBeGreaterThan(0)
    expect(
      within(within(dialog).getByRole('group', { name: '효과' })).getAllByRole('button')
    ).toHaveLength(6)
    await userEvent.click(within(dialog).getByRole('button', { name: '살짝 돌아가기' }))
    fireEvent.change(within(dialog).getByRole('slider', { name: '세기 막대' }), {
      target: { value: '80' },
    })
    await userEvent.click(within(dialog).getByRole('button', { name: '왼쪽으로' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '부드럽게 따라오기' }))
    expect(screen.getByTestId('anim-stage')).toHaveAttribute('data-fx', 'rotate')
    await userEvent.click(within(dialog).getByRole('button', { name: '적용' }))
    expect(onChange.mock.calls[0][0]).toEqual({
      anim: { main_title: { kind: 'scroll', sfx: 'rotate', amt: 80, sdir: 'left', smooth: false } },
    })
  })

  it('있는 효과는 그대로 열리고, [애니메이션 없애기] · [취소]', async () => {
    const style: SectionStyle = {
      anim: { main_title: { kind: 'scroll', sfx: 'grow', amt: 60, sdir: 'up', smooth: true } },
    }
    const onChange = setup(style)
    expect(screen.getByRole('button', { name: /애니메이션 설정/ })).toHaveTextContent(
      '↕ 들어올수록 커지기 · 세기 60%'
    )
    await userEvent.click(screen.getByRole('button', { name: /애니메이션 설정/ }))
    let dialog = screen.getByTestId('anim-dialog')
    expect(within(dialog).getByRole('button', { name: '들어올수록 커지기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await userEvent.click(within(dialog).getByRole('button', { name: '취소' }))
    expect(onChange).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /애니메이션 설정/ }))
    dialog = screen.getByTestId('anim-dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: '애니메이션 없애기' }))
    expect(onChange).toHaveBeenCalledWith(
      {},
      'anim.main_title',
      '메인 비주얼 · 큰 제목 애니메이션 없애기'
    )
  })
})
