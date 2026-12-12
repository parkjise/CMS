import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PreviewBanner } from '@/components/preview/PreviewBanner'

describe('PreviewBanner (T-057)', () => {
  it('미리보기 모드 안내를 표시한다', () => {
    render(<PreviewBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('미리보기 모드')
    expect(screen.getByText(/적용되지 않았습니다/)).toBeInTheDocument()
  })

  it('템플릿 이름이 주어지면 함께 표시한다', () => {
    render(<PreviewBanner templateName="모던 미니멀" />)
    expect(screen.getByRole('status')).toHaveTextContent('모던 미니멀')
  })

  it('저장 전 미리보기는 반영 전 · 10분 안내 (T-206)', () => {
    render(<PreviewBanner draft templateName="모던" />)
    const banner = screen.getByRole('status')
    expect(banner).toHaveTextContent('저장 전 미리보기')
    expect(banner).toHaveTextContent('10분')
    expect(banner).not.toHaveTextContent('모던')
  })

  it('지금 적용 중인 템플릿이면 그렇게 알린다 (T-317)', () => {
    render(<PreviewBanner templateName="다이나" applied />)
    const banner = screen.getByRole('status')
    expect(banner).toHaveTextContent('지금 홈페이지에 적용 중인 템플릿')
    expect(banner).not.toHaveTextContent('아직 적용되지 않았습니다')
  })

  it('예시 내용 / 내 내용 전환 링크 — 지금 보는 쪽 표시 (T-317)', () => {
    render(
      <PreviewBanner
        templateName="다이나"
        contentLinks={{
          current: 'mine',
          sampleHref: '/shop/preview?tpl=TPL_DYNA',
          mineHref: '/shop/preview?tpl=TPL_DYNA&content=mine',
        }}
      />,
    )
    const sample = screen.getByRole('link', { name: '예시 내용' })
    const mine = screen.getByRole('link', { name: '내 내용' })
    expect(sample).toHaveAttribute('href', '/shop/preview?tpl=TPL_DYNA')
    expect(mine).toHaveAttribute('href', '/shop/preview?tpl=TPL_DYNA&content=mine')
    expect(mine).toHaveAttribute('aria-current', 'page')
    expect(sample).not.toHaveAttribute('aria-current')
  })

  it('전환 링크가 없으면 보이지 않는다', () => {
    render(<PreviewBanner templateName="모던" />)
    expect(screen.queryByRole('navigation', { name: '미리보기 내용' })).toBeNull()
  })

  it('배너 높이를 --preview-bar-h 로 알린다 — 고정 헤더가 그만큼 내려온다 (T-317)', () => {
    const { unmount } = render(<PreviewBanner templateName="올리바" />)
    expect(document.documentElement.style.getPropertyValue('--preview-bar-h')).toMatch(/px$/)
    unmount()
    expect(document.documentElement.style.getPropertyValue('--preview-bar-h')).toBe('')
  })
})
