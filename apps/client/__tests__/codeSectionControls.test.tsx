import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CodeSectionControls } from '@/components/edit/CodeSectionControls'
import { codeSectionControls } from '@/lib/codeSectionControls'
import { useEditStore } from '@/lib/editStore'
import { useClientAuthStore } from '@/lib/authStore'
import type { ResolvedSection } from '@/templates/shared/contracts'

// 코드형 템플릿 편집 모드 섹션 위/아래 · 숨기기 (T-308, 기획서 11.12)

const patchMock = vi.fn()
vi.mock('@/lib/api', () => ({
  authApi: { patch: (...args: unknown[]) => patchMock(...args) },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const SECTIONS = [
  { id: 'a', label: '메인 비주얼', display_order: 0, mobileHidden: false, connected: false },
  { id: 'b', label: '대표 메뉴', display_order: 1, mobileHidden: true, connected: true },
  { id: 'c', label: '공지', display_order: 2, mobileHidden: false, connected: false },
]

/** 템플릿 마크업 — 섹션 맨 바깥 data-section-root, 게시판은 display: contents 감싸개 */
const Page = () => (
  <main>
    <section data-section-root="a">메인</section>
    <span data-mobile-hide="" hidden aria-hidden="true" />
    <section data-section-root="b">메뉴</section>
    <div data-section-root="c" style={{ display: 'contents' }}>
      <section>공지 목록</section>
    </div>
    <CodeSectionControls sections={SECTIONS} />
  </main>
)

const order = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-section-wrapper]')).map(
    (el) => el.dataset.sectionWrapper
  )

describe('CodeSectionControls', () => {
  beforeEach(() => {
    patchMock.mockReset()
    patchMock.mockResolvedValue({ data: { success: true, data: null } })
    useEditStore.setState({ isEditMode: false, pendingChanges: {}, isDirty: false })
    useClientAuthStore.setState({
      user: null,
      isLoggedIn: false,
      flags: { DRAG_SECTION_ORDER: true },
    } as never)
  })
  afterEach(() => cleanup())

  it('편집 모드가 아니면 표식도 컨트롤도 없다', () => {
    render(<Page />)
    expect(screen.queryByRole('toolbar')).toBeNull()
    expect(order()).toEqual([])
  })

  it('편집 모드면 섹션마다 컨트롤 — display: contents 감싸개는 첫 요소에', async () => {
    render(<Page />)
    act(() => {
      useClientAuthStore.setState({ isLoggedIn: true })
      useEditStore.setState({ isEditMode: true })
    })
    expect(
      await screen.findByRole('toolbar', { name: '메인 비주얼 섹션 컨트롤' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('toolbar', { name: '공지 섹션 컨트롤' }).closest('section')?.textContent
    ).toContain('공지 목록')
    expect(order()).toEqual(['a', 'b', 'c'])
    expect(screen.getByText('📱 휴대폰에서 숨김')).toBeInTheDocument()
    // 데이터 연결한 블록은 배지 (T-310)
    expect(screen.getByRole('toolbar', { name: '대표 메뉴 섹션 컨트롤' })).toHaveTextContent('콘텐츠에 연결됨')
    expect(screen.getByRole('toolbar', { name: '메인 비주얼 섹션 컨트롤' })).not.toHaveTextContent('콘텐츠에 연결됨')
  })

  it('아래로 — 표식을 건너뛰어 다음 섹션과 바꾸고 순서를 저장한다', async () => {
    render(<Page />)
    act(() => {
      useClientAuthStore.setState({ isLoggedIn: true })
      useEditStore.setState({ isEditMode: true })
    })
    const bar = await screen.findByRole('toolbar', { name: '메인 비주얼 섹션 컨트롤' })
    await waitFor(() =>
      expect(bar.querySelector('[aria-label="섹션 아래로 이동"]')).not.toBeDisabled()
    )
    fireEvent.click(bar.querySelector('[aria-label="섹션 아래로 이동"]')!)
    await waitFor(() => expect(patchMock).toHaveBeenCalled())
    expect(order()).toEqual(['b', 'a', 'c'])
    expect(patchMock).toHaveBeenCalledWith('/sections/order', {
      sections: [
        { id: 'b', display_order: 0 },
        { id: 'a', display_order: 1 },
        { id: 'c', display_order: 2 },
      ],
    })
  })

  it('편집 모드를 끝내면 표식을 지운다', async () => {
    render(<Page />)
    act(() => {
      useClientAuthStore.setState({ isLoggedIn: true })
      useEditStore.setState({ isEditMode: true })
    })
    await screen.findAllByRole('toolbar')
    act(() => useEditStore.setState({ isEditMode: false }))
    await waitFor(() => expect(order()).toEqual([]))
  })

  it('컨트롤 목록은 사업체 섹션만 (샘플 자리 제외)', () => {
    const resolved = [
      {
        section: {
          id: 'x',
          section_type: 'INTRO',
          label: '소개',
          display_order: 3,
          is_active: true,
          settings: [],
        },
        editable: true,
        sampleKeys: [],
      },
      {
        section: {
          id: 'sample:home:INTRO:0',
          section_type: 'INTRO',
          label: '샘플',
          display_order: 0,
          is_active: true,
          settings: [],
        },
        editable: false,
        sampleKeys: [],
      },
    ] as unknown as ResolvedSection[]
    expect(codeSectionControls(resolved)).toEqual([
      { id: 'x', label: '소개', display_order: 3, mobileHidden: false, connected: false },
    ])
  })
})
