import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import userEvent from '@testing-library/user-event'
import type { SnsSettings } from '@/hooks/useSns'

// SNS 설정 (AD-03) — 노출 위치 (T-038-A) · 새 채널 · 불러오기 실패 (T-330) ·
// SNS 기획서 v1.0 개선 (T-331): 스위치 없음, 채널 수, 되돌리기 · 삭제 확인, 변경 취소, 템플릿별 안내

const mutateAsync = vi.fn()
const testUrl = vi.fn()
const snsData = vi.fn()
const snsLoading = vi.fn(() => false)
const snsError = vi.fn(() => false)
const refetch = vi.fn()
const limit = vi.fn(() => ({ plan: 'BASIC', channel_limit: 2 }))
const templates = vi.fn<() => unknown>(() => undefined)
vi.mock('@/hooks/useSns', () => ({
  useSnsSettings: () => ({
    data: snsData(),
    isLoading: snsLoading(),
    isError: snsError(),
    refetch,
  }),
  useSnsLimit: () => ({ data: limit() }),
  useUpdateSns: () => ({ mutateAsync, isPending: false }),
  useTestSnsUrl: () => ({ mutateAsync: testUrl, isPending: false }),
}))
vi.mock('@/hooks/useTemplates', () => ({
  useTemplates: () => ({ data: templates() }),
}))
vi.mock('@/hooks/useNotificationSettings', () => ({
  useNotificationSettings: () => ({ data: undefined, isLoading: true }),
}))
vi.mock('@/components/sns/NotificationSettingsCard', () => ({
  NotificationSettingsCard: () => null,
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: vi.fn(), error: vi.fn() } }
})

import { SnsPage } from '@/pages/SnsPage'

const settings = (over: Partial<SnsSettings> = {}): SnsSettings => ({
  id: 's1',
  tenant_id: 't1',
  kakao_url: 'https://pf.kakao.com/_a',
  instagram_url: null,
  facebook_url: null,
  youtube_url: null,
  blog_url: null,
  naver_url: null,
  show_in_footer: true,
  show_floating: true,
  floating_position: 'BOTTOM_RIGHT',
  updated_at: '2026-10-28T00:00:00Z',
  ...over,
})

// 메뉴 이동 확인(useBlocker)은 데이터 라우터 안에서만 — 페이지 관리로 옮겨 볼 수 있게 (T-336)
let router: ReturnType<typeof createMemoryRouter>
const renderSns = () => {
  router = createMemoryRouter(
    [
      { path: '/admin/sns', element: <SnsPage /> },
      { path: '/admin/pages', element: <p>페이지 관리 화면</p> },
    ],
    { initialEntries: ['/admin/sns'] }
  )
  return render(<RouterProvider router={router} />)
}

const saveButton = () => screen.getByRole('button', { name: 'SNS 설정 저장' })

describe('SNS 설정', () => {
  beforeEach(() => {
    mutateAsync.mockReset().mockResolvedValue({})
    testUrl.mockReset()
    snsData.mockReset()
    snsLoading.mockReset().mockReturnValue(false)
    snsError.mockReset().mockReturnValue(false)
    refetch.mockReset()
    limit.mockReset().mockReturnValue({ plan: 'BASIC', channel_limit: 2 })
    templates.mockReset().mockReturnValue(undefined)
  })

  it('저장된 값이 오기 전에는 노출 위치를 바꿀 수 없다 (T-036-A)', () => {
    snsLoading.mockReturnValue(true)
    snsData.mockReturnValue(undefined)
    renderSns()
    expect(screen.getByRole('switch', { name: /푸터에 SNS 아이콘 표시/ })).toBeDisabled()
    expect(screen.getByRole('switch', { name: /카카오톡 플로팅 버튼/ })).toBeDisabled()
  })

  it('스위치 없이 입력칸 6개가 늘 보이고, 예시 주소는 흐린 글자', () => {
    snsData.mockReturnValue(null)
    renderSns()
    // 채널마다 켜고 끄는 스위치는 없다 — 스위치는 노출 위치 2개뿐
    expect(screen.getAllByRole('switch')).toHaveLength(2)
    for (const name of [
      '인스타그램',
      '페이스북',
      '유튜브',
      '네이버 블로그',
      '네이버 플레이스',
      '카카오톡 채널',
    ]) {
      expect(screen.getByLabelText(`${name} 주소`)).toHaveValue('')
    }
    expect(screen.getByLabelText('인스타그램 주소')).toHaveAttribute(
      'placeholder',
      'https://www.instagram.com/…'
    )
    expect(screen.getByText('0 / 2개')).toBeInTheDocument()
  })

  it('새 주소를 넣고 노출 위치를 바꿔 저장하면 함께 보낸다 (T-330)', async () => {
    const user = userEvent.setup()
    snsData.mockReturnValue(settings())
    renderSns()
    expect(saveButton()).toBeDisabled() // 고친 것이 없으면 저장 잠금
    await user.type(screen.getByLabelText('인스타그램 주소'), '  https://www.instagram.com/shop ')
    await user.click(screen.getByRole('switch', { name: /푸터에 SNS 아이콘 표시/ }))
    await user.click(screen.getByRole('button', { name: /좌측 하단/ }))
    expect(screen.getByText('2 / 2개')).toBeInTheDocument()
    await user.click(saveButton())
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        instagram_url: 'https://www.instagram.com/shop',
        kakao_url: 'https://pf.kakao.com/_a',
        facebook_url: '',
        show_in_footer: false,
        show_floating: true,
        floating_position: 'BOTTOM_LEFT',
      })
    )
  })

  it('한도를 넘으면 몇 개를 지울지 알려 주고 저장을 막는다 — 지우면 다시 저장 가능', async () => {
    const user = userEvent.setup()
    snsData.mockReturnValue(settings({ instagram_url: 'https://www.instagram.com/a' }))
    renderSns()
    await user.type(screen.getByLabelText('유튜브 주소'), 'https://www.youtube.com/@a')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'BASIC에서는 최대 2개까지 등록할 수 있습니다. 주소 1개를 지워 주세요.'
    )
    expect(saveButton()).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '인스타그램 삭제' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(saveButton()).toBeEnabled()
  })

  it('형식이 틀리면 칸을 벗어날 때 안내하고 테스트 · 열기 · 저장을 막는다', async () => {
    const user = userEvent.setup()
    snsData.mockReturnValue(settings())
    renderSns()
    await user.type(screen.getByLabelText('유튜브 주소'), 'youtube.com/abc')
    expect(screen.queryByText('https://를 포함한 전체 주소를 입력해 주세요.')).toBeNull()
    await user.tab()
    expect(screen.getByText('https://를 포함한 전체 주소를 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '유튜브 연결 테스트' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '유튜브 열기' })).toBeDisabled()
    expect(saveButton()).toBeDisabled()
  })

  it('지운 주소는 되돌리기로 돌아오고, 저장할 때 한 번 묻는다', async () => {
    const user = userEvent.setup()
    snsData.mockReturnValue(settings())
    renderSns()
    await user.click(screen.getByRole('button', { name: '카카오톡 채널 삭제' }))
    expect(
      screen.getByText(/저장하면 이 주소를 사용하는 홈페이지 링크가 삭제됩니다/)
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '되돌리기' }))
    expect(screen.getByLabelText('카카오톡 채널 주소')).toHaveValue('https://pf.kakao.com/_a')
    expect(saveButton()).toBeDisabled()

    await user.clear(screen.getByLabelText('카카오톡 채널 주소'))
    await user.click(saveButton())
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('카카오톡 채널 주소를 삭제합니다')
    expect(dialog).toHaveTextContent('카카오톡 상담 버튼')
    await user.click(within(dialog).getByRole('button', { name: '계속 편집' }))
    expect(mutateAsync).not.toHaveBeenCalled()
    await user.click(saveButton())
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '삭제 후 저장' })
    )
    expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ kakao_url: '' }))
  })

  it('변경 취소는 마지막 저장 상태로', async () => {
    const user = userEvent.setup()
    snsData.mockReturnValue(settings())
    renderSns()
    await user.type(screen.getByLabelText('페이스북 주소'), 'https://www.facebook.com/a')
    await user.click(screen.getByRole('switch', { name: /카카오톡 플로팅 버튼/ }))
    await user.click(screen.getByRole('button', { name: '변경 취소' }))
    expect(screen.getByLabelText('페이스북 주소')).toHaveValue('')
    expect(screen.getByRole('switch', { name: /카카오톡 플로팅 버튼/ })).toBeChecked()
    expect(screen.getByRole('button', { name: '변경 취소' })).toBeDisabled()
  })

  it('연결 테스트 — 응답 확인 / 확인 불가, 검사 중 주소를 바꾸면 늦은 결과는 버린다', async () => {
    const user = userEvent.setup()
    snsData.mockReturnValue(settings())
    renderSns()
    testUrl.mockResolvedValueOnce(true)
    await user.click(screen.getByRole('button', { name: '카카오톡 채널 연결 테스트' }))
    expect(await screen.findByText('응답 확인')).toBeInTheDocument()

    let resolveLate: (v: boolean) => void = () => {}
    testUrl.mockReturnValueOnce(new Promise<boolean>((r) => (resolveLate = r)))
    await user.type(screen.getByLabelText('카카오톡 채널 주소'), 'b')
    await user.click(screen.getByRole('button', { name: '카카오톡 채널 연결 테스트' }))
    await user.type(screen.getByLabelText('카카오톡 채널 주소'), 'c')
    resolveLate(false)
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.queryByText(/확인 불가/)).toBeNull()

    testUrl.mockResolvedValueOnce(false)
    await user.click(screen.getByRole('button', { name: '카카오톡 채널 연결 테스트' }))
    expect(await screen.findByText(/확인 불가/)).toBeInTheDocument()
  })

  it('카카오톡 주소 없이 상담 버튼을 켜 두면 안내', () => {
    snsData.mockReturnValue(settings({ kakao_url: null }))
    renderSns()
    expect(screen.getByRole('note')).toHaveTextContent(
      '카카오톡 채널 주소를 입력하면 상담 버튼이 표시됩니다.'
    )
  })

  it('상담 버튼을 끄면 위치 선택이 잠긴다', async () => {
    snsData.mockReturnValue(settings())
    renderSns()
    await userEvent.setup().click(screen.getByRole('switch', { name: /카카오톡 플로팅 버튼/ }))
    expect(screen.getByRole('button', { name: /좌측 하단/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /우측 하단/ })).toBeDisabled()
  })

  it('설정이 아직 없으면 기본값(모두 노출 · 우측 하단)', () => {
    snsData.mockReturnValue(null)
    renderSns()
    expect(screen.getByRole('switch', { name: /푸터에 SNS 아이콘 표시/ })).toBeChecked()
    expect(screen.getByRole('switch', { name: /카카오톡 플로팅 버튼/ })).toBeChecked()
    expect(screen.getByRole('button', { name: /우측 하단/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(screen.getByRole('button', { name: /좌측 하단/ })).toHaveAttribute(
      'aria-pressed',
      'false'
    )
  })

  it('다이나 — 빠른 메뉴 안이라 위치를 고르지 않고, 적용되는 곳을 알려 준다', () => {
    snsData.mockReturnValue(settings())
    templates.mockReturnValue({
      current_template_id: 'd',
      templates: [{ id: 'd', code: 'TPL_DYNA', renderer: 'code' }],
    })
    renderSns()
    expect(screen.getByText('푸터의 카카오톡 상담 버튼에 표시합니다.')).toBeInTheDocument()
    expect(screen.getByText('오른쪽 빠른 메뉴의 카카오톡 상담에 표시합니다.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: '버튼 위치' })).toBeNull()
    expect(screen.getByText(/위치를 고를 수 없어요/)).toBeInTheDocument()
  })

  it('루마 — 빠른 메뉴의 SNS 링크는 늘 보인다고 알려 준다 (T-343)', () => {
    snsData.mockReturnValue(settings())
    templates.mockReturnValue({
      current_template_id: 'l',
      templates: [{ id: 'l', code: 'TPL_LUMA', renderer: 'code' }],
    })
    renderSns()
    expect(
      screen.getByText(/빠른 메뉴의 네이버 · 인스타 · 유튜브 · 블로그 링크는/)
    ).toBeInTheDocument()
  })

  it('올리바 — 공통 상담 버튼이라 위치를 고른다', () => {
    snsData.mockReturnValue(settings())
    templates.mockReturnValue({
      current_template_id: 'o',
      templates: [{ id: 'o', code: 'TPL_OLIVA', renderer: 'code' }],
    })
    renderSns()
    expect(screen.getByText('화면 하단 카카오톡 상담 버튼에 표시합니다.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /좌측 하단/ })).toBeEnabled()
  })

  it('불러오지 못하면 빈 칸으로 저장하지 못하게 막고 다시 시도를 준다 (T-330)', async () => {
    snsError.mockReturnValue(true)
    snsData.mockReturnValue(undefined)
    renderSns()
    expect(screen.getByRole('alert')).toHaveTextContent('SNS 설정을 불러오지 못했습니다.')
    expect(saveButton()).toBeDisabled()
    expect(screen.queryByLabelText('인스타그램 주소')).toBeNull()
    await userEvent.setup().click(screen.getByRole('button', { name: '다시 시도' }))
    expect(refetch).toHaveBeenCalled()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  describe('홈페이지 미리보기 (T-333)', () => {
    it('저장 전 입력값으로 푸터 아이콘 · 카카오톡 버튼을 그린다 — 형식이 틀린 주소는 빼고', async () => {
      snsData.mockReturnValue(settings())
      renderSns()
      const user = userEvent.setup()
      const footer = () => screen.getByTestId('sns-preview-footer')
      expect(within(footer()).getByLabelText('미리보기: 카카오톡 채널')).toBeInTheDocument()
      expect(screen.getByTestId('sns-preview-bubble-right')).toBeInTheDocument()

      await user.type(screen.getByLabelText('유튜브 주소'), 'youtube')
      expect(within(footer()).queryByLabelText('미리보기: 유튜브')).toBeNull()
      await user.clear(screen.getByLabelText('유튜브 주소'))
      await user.type(screen.getByLabelText('유튜브 주소'), 'https://www.youtube.com/@a')
      expect(within(footer()).getByLabelText('미리보기: 유튜브')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /좌측 하단/ }))
      expect(screen.getByTestId('sns-preview-bubble-left')).toBeInTheDocument()

      await user.click(screen.getByRole('switch', { name: /푸터에 SNS 아이콘 표시/ }))
      expect(screen.queryByTestId('sns-preview-footer')).toBeNull()
      await user.click(screen.getByRole('switch', { name: /카카오톡 플로팅 버튼/ }))
      expect(screen.queryByTestId('sns-preview-bubble-left')).toBeNull()
    })

    it('PC · 모바일 폭을 바꿔 본다', async () => {
      snsData.mockReturnValue(settings())
      renderSns()
      await userEvent.setup().click(screen.getByRole('button', { name: '모바일 미리보기' }))
      expect(screen.getByRole('button', { name: '모바일 미리보기' })).toHaveAttribute(
        'aria-pressed',
        'true'
      )
      expect(screen.getByTestId('sns-preview-site')).toHaveClass('w-[176px]')
    })
  })

  describe('QA 2026-12-17 (T-336)', () => {
    it('저장하는 동안 더 고친 주소는 저장 응답이 와도 남고, 다시 저장할 수 있다', async () => {
      const user = userEvent.setup()
      snsData.mockReturnValue(settings())
      let finish: (v: unknown) => void = () => {}
      mutateAsync.mockReturnValueOnce(new Promise((r) => (finish = r)))
      renderSns()
      const ig = screen.getByLabelText('인스타그램 주소')
      await user.type(ig, 'https://example.com/qa-ig')
      await user.click(saveButton())
      await user.type(ig, '-fb')
      // 서버가 보낸 값으로 다시 불러온다 (저장 성공 뒤 목록 갱신)
      snsData.mockReturnValue(settings({ instagram_url: 'https://example.com/qa-ig' }))
      await act(async () => finish({}))
      expect(screen.getByLabelText('인스타그램 주소')).toHaveValue('https://example.com/qa-ig-fb')
      expect(saveButton()).toBeEnabled()
    })

    it('저장하지 않고 다른 메뉴로 가면 묻고, [계속 편집]이면 입력이 남는다', async () => {
      const user = userEvent.setup()
      snsData.mockReturnValue(settings())
      renderSns()
      await user.type(screen.getByLabelText('인스타그램 주소'), 'https://example.com/a')
      await act(async () => {
        await router.navigate('/admin/pages')
      })
      expect(screen.getByRole('dialog', { name: '저장하지 않은 변경사항' })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: '계속 편집' }))
      expect(screen.getByLabelText('인스타그램 주소')).toHaveValue('https://example.com/a')

      await act(async () => {
        await router.navigate('/admin/pages')
      })
      await user.click(screen.getByRole('button', { name: '저장하지 않고 이동' }))
      expect(await screen.findByText('페이지 관리 화면')).toBeInTheDocument()
    })

    it('검사 중 주소를 바꿨다가 원래 주소로 돌아오면 다시 검사할 수 있다', async () => {
      const user = userEvent.setup()
      snsData.mockReturnValue(settings())
      renderSns()
      let resolveLate: (v: boolean) => void = () => {}
      testUrl.mockReturnValueOnce(new Promise<boolean>((r) => (resolveLate = r)))
      const input = screen.getByLabelText('카카오톡 채널 주소')
      await user.click(screen.getByRole('button', { name: '카카오톡 채널 연결 테스트' }))
      await user.type(input, 'b')
      await act(async () => resolveLate(true))
      expect(screen.queryByText('응답 확인')).toBeNull()
      await user.type(input, '{Backspace}')
      const button = screen.getByRole('button', { name: '카카오톡 채널 연결 테스트' })
      expect(button).toBeEnabled()
      expect(button).toHaveTextContent('연결 테스트')
      testUrl.mockResolvedValueOnce(true)
      await user.click(button)
      expect(await screen.findByText('응답 확인')).toBeInTheDocument()
    })

    it('다이나 미리보기는 실제 푸터처럼 카카오톡만 그리고, 빠진 채널을 알려 준다', () => {
      snsData.mockReturnValue(settings({ instagram_url: 'https://example.com/ig' }))
      templates.mockReturnValue({
        current_template_id: 'd',
        templates: [{ id: 'd', code: 'TPL_DYNA', renderer: 'code' }],
      })
      renderSns()
      const footer = screen.getByTestId('sns-preview-footer')
      expect(within(footer).getByLabelText('미리보기: 카카오톡 채널')).toBeInTheDocument()
      expect(within(footer).queryByLabelText('미리보기: 인스타그램')).toBeNull()
      expect(screen.getByTestId('sns-preview-hidden')).toHaveTextContent(
        '지금 템플릿 푸터에는 인스타그램 아이콘이 없어 푸터에는 보이지 않아요.'
      )
    })
  })
})
