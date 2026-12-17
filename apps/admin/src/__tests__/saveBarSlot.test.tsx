import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { SaveBar } from '@/components/site/SaveBar'
import { SaveBar as FormSaveBar } from '@/components/content/forms/HeroBannerForm'
import { SAVE_BAR_SLOT_ID } from '@/components/layout/saveBarSlot'
import { PageTitle } from '@/components/layout/PageTitle'

// 관리자 공통 화면 (T-337, 2026-12-17 사용자 요청) — 저장 막대는 화면 아래 고정 자리 · 도움말 넓게

vi.mock('@/hooks/useCanEdit', () => ({ useCanEdit: () => true }))

const Layout = ({ children }: { children: React.ReactNode }) => (
  <div>
    <main data-testid="content">{children}</main>
    <div id={SAVE_BAR_SLOT_ID} data-testid="slot" />
  </div>
)

describe('저장 막대 고정 자리 (T-337)', () => {
  afterEach(() => vi.useRealTimers())

  it('사이트 관리 저장 막대는 화면 아래 자리에 붙고, 문구 · 버튼이 그대로 동작한다', () => {
    const onSave = vi.fn()
    render(
      <Layout>
        <SaveBar dirty saving={false} onReset={vi.fn()} onSave={onSave} />
      </Layout>
    )
    const slot = screen.getByTestId('slot')
    expect(within(slot).getByRole('status')).toHaveTextContent('저장되지 않은 변경사항이 있습니다.')
    expect(within(screen.getByTestId('content')).queryByTestId('save-bar')).toBeNull()
    fireEvent.click(within(slot).getByRole('button', { name: '변경사항 저장' }))
    expect(onSave).toHaveBeenCalled()
  })

  it('레이아웃 밖에서는 제자리에 그린다', () => {
    render(<SaveBar dirty={false} saving={false} onReset={vi.fn()} onSave={vi.fn()} />)
    expect(screen.getByRole('status')).toHaveTextContent('모든 변경사항이 저장되었습니다.')
  })

  it('섹션 폼 저장 버튼은 아래 자리에서 form 속성으로 그 폼을 제출한다', () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    render(
      <Layout>
        <form onSubmit={onSubmit}>
          <input aria-label="제목" defaultValue="a" />
          <FormSaveBar isSaving={false} />
        </form>
      </Layout>
    )
    const button = within(screen.getByTestId('slot')).getByRole('button', { name: '변경사항 저장' })
    const form = screen.getByLabelText('제목').closest('form') as HTMLFormElement
    expect(button).toHaveAttribute('form', form.id)
    fireEvent.submit(form)
    expect(onSubmit).toHaveBeenCalled()
  })

  it('디자인 편집기 속성 패널 안 폼은 제자리에 둔다', () => {
    render(
      <Layout>
        <div data-save-bar-inline>
          <form>
            <FormSaveBar isSaving={false} />
          </form>
        </div>
      </Layout>
    )
    expect(within(screen.getByTestId('slot')).queryByRole('button')).toBeNull()
    expect(within(screen.getByTestId('content')).getByRole('button', { name: '변경사항 저장' })).toBeInTheDocument()
  })
})

describe('제목 도움말 (T-337)', () => {
  it('글이 길면 넓게 펼친다 — 최대 36rem', () => {
    render(<PageTitle title="SNS 설정" description="설명" />)
    expect(screen.getByRole('tooltip').className).toContain('max-w-[min(36rem,calc(100vw-3rem))]')
    expect(screen.getByRole('tooltip').className).toContain('w-max')
  })
})
