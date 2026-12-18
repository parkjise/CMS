import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import { PublishControls } from '@/components/pages/PublishControls'
import type { Page } from '@/hooks/usePages'
import { useNavVisibility } from '@/lib/navItems'
import { TeamPage } from '@/pages/TeamPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'

// 팀 역할 · 승인 흐름 (T-286, CM-07 ① · G-3)

const { get, put, post, patch, del, toastSuccess, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post, patch, delete: del } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const approval = (over = {}) => ({
  enabled: false,
  role: 'TENANT_ADMIN',
  can_publish: true,
  can_review: true,
  is_admin: true,
  ...over,
})

const members = [
  {
    id: 'u-admin',
    email: 'owner@example.com',
    role: 'TENANT_ADMIN',
    role_label: '관리자',
    is_active: true,
    last_login_at: '2026-12-01T00:00:00Z',
    created_at: '2026-11-01T00:00:00Z',
  },
  {
    id: 'u-editor',
    email: 'writer@example.com',
    role: 'TENANT_EDITOR',
    role_label: '작성자',
    is_active: true,
    last_login_at: null,
    created_at: '2026-11-02T00:00:00Z',
  },
]

beforeEach(() => {
  for (const fn of [get, put, post, patch, del, toastSuccess, toastError]) fn.mockReset()
  useAuthStore.setState({ user: { id: 'u-admin', role: 'TENANT_ADMIN' } } as never)
  useFeatureStore.setState({
    loaded: true,
    flags: { CONTENT_MANAGE: true, SECTION_EDITOR: true },
  } as never)
  get.mockImplementation((url: string) =>
    Promise.resolve({ data: { data: url === '/v1/team/approval' ? approval() : members } })
  )
})

describe('팀원 · 권한 화면', () => {
  it(
    '승인 흐름을 켜고, 팀원을 추가하면 임시 비밀번호를 한 번 보여 준다',
    { timeout: 15000 },
    async () => {
      put.mockResolvedValue({ data: { data: approval({ enabled: true }) } })
      post.mockResolvedValue({
        data: {
          data: {
            member: { ...members[1], id: 'u-new', email: 'new@example.com' },
            temp_password: 'Tmp-1234',
          },
        },
      })
      const user = userEvent.setup()
      renderWithQuery(<TeamPage />)
      const list = await screen.findByRole('list', { name: '팀원' })
      // 역할 안내는 제목 있는 카드 (T-342)
      const roles = screen.getByRole('region', { name: '역할별로 할 수 있는 일' })
      expect(within(roles).getAllByRole('term')).toHaveLength(5)
      // 나는 역할을 못 바꾼다
      expect(within(list).getByRole('combobox', { name: 'owner@example.com 역할' })).toBeDisabled()
      expect(within(list).getByRole('combobox', { name: 'writer@example.com 역할' })).toHaveValue(
        'TENANT_EDITOR'
      )

      await user.click(screen.getByRole('checkbox', { name: /승인 흐름/ }))
      await waitFor(() => expect(put).toHaveBeenCalledWith('/v1/team/approval', { enabled: true }))
      expect(toastSuccess).toHaveBeenCalledWith('승인 흐름을 켰어요.')

      await user.click(screen.getByRole('button', { name: '팀원 추가' }))
      const dialog = await screen.findByRole('dialog')
      await user.type(within(dialog).getByLabelText('이메일'), 'new@example.com')
      await user.selectOptions(within(dialog).getByRole('combobox'), 'TENANT_PUBLISHER')
      await user.click(within(dialog).getByRole('button', { name: '추가' }))
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith('/v1/team/members', {
          email: 'new@example.com',
          role: 'TENANT_PUBLISHER',
        })
      )
      expect(await screen.findByLabelText('임시 비밀번호')).toHaveTextContent(
        'new@example.com / Tmp-1234'
      )
    }
  )

  it('역할 바꾸기 · 지우기', async () => {
    patch.mockResolvedValue({ data: { data: null } })
    del.mockResolvedValue({ data: { data: null } })
    const user = userEvent.setup()
    renderWithQuery(<TeamPage />)
    const list = await screen.findByRole('list', { name: '팀원' })
    await user.selectOptions(
      within(list).getByRole('combobox', { name: 'writer@example.com 역할' }),
      'TENANT_REVIEWER'
    )
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/v1/team/members/u-editor', { role: 'TENANT_REVIEWER' })
    )
    await user.click(within(list).getByRole('button', { name: '지우기' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/v1/team/members/u-editor'))
  })
})

describe('역할별 메뉴', () => {
  it('콘텐츠 역할은 콘텐츠 · 페이지 · 게시판 · 문의만, 팀원 메뉴는 관리자만', () => {
    useAuthStore.setState({ user: { id: 'u-editor', role: 'TENANT_EDITOR' } } as never)
    const editor = renderHook(() => useNavVisibility()).result.current
    expect(editor('/admin/contents')).toBe(true)
    expect(editor('/admin/pages')).toBe(true)
    expect(editor('/admin/inquiries')).toBe(true)
    expect(editor('/admin/site')).toBe(false)
    expect(editor('/admin/billing')).toBe(false)
    expect(editor('/admin/team')).toBe(false)
    useAuthStore.setState({ user: { id: 'u-admin', role: 'TENANT_ADMIN' } } as never)
    const admin = renderHook(() => useNavVisibility()).result.current
    expect(admin('/admin/team')).toBe(true)
    expect(admin('/admin/billing')).toBe(true)
  })
})

describe('발행 버튼', () => {
  const page = {
    id: 'p1',
    page_key: 'about',
    title: '소개',
    publish_status: 'changed',
  } as unknown as Page

  it('승인 흐름이면 작성자는 발행 대신 검토 요청', async () => {
    useAuthStore.setState({ user: { id: 'u-editor', role: 'TENANT_EDITOR' } } as never)
    get.mockResolvedValue({
      data: {
        data: approval({
          enabled: true,
          role: 'TENANT_EDITOR',
          can_publish: false,
          is_admin: false,
        }),
      },
    })
    renderWithQuery(
      <MemoryRouter>
        <PublishControls page={page} />
      </MemoryRouter>
    )
    // 발행 대신 검토 요청 (T-287)
    expect(await screen.findByRole('button', { name: '검토 요청' })).toBeInTheDocument()
    expect(screen.queryByTitle('저장한 초안을 홈페이지에 공개해요')).not.toBeInTheDocument()
  })

  it('발행자는 발행할 수 있다', async () => {
    useAuthStore.setState({ user: { id: 'u-pub', role: 'TENANT_PUBLISHER' } } as never)
    get.mockResolvedValue({
      data: {
        data: approval({
          enabled: true,
          role: 'TENANT_PUBLISHER',
          can_publish: true,
          is_admin: false,
        }),
      },
    })
    renderWithQuery(
      <MemoryRouter>
        <PublishControls page={page} />
      </MemoryRouter>
    )
    expect(await screen.findByTitle('저장한 초안을 홈페이지에 공개해요')).toBeInTheDocument()
  })

  it('좁은 화면용 [더 보기] — 보조 버튼을 메뉴로 묶고 [발행]은 밖에 (T-351)', async () => {
    const user = userEvent.setup()
    useAuthStore.setState({ user: { id: 'u-admin', role: 'TENANT_ADMIN' } } as never)
    get.mockResolvedValue({ data: { data: approval() } })
    renderWithQuery(
      <MemoryRouter>
        <PublishControls page={page} size="sm" collapseOnMobile />
      </MemoryRouter>
    )
    const more = await screen.findByRole('button', { name: '더 보기' })
    const menu = document.getElementById('publish-more-p1') as HTMLElement
    expect(more).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveClass('hidden', 'sm:contents')
    expect(within(menu).getByRole('button', { name: '발행 이력' })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: '버전' })).toBeInTheDocument()
    expect(within(menu).queryByTitle('저장한 초안을 홈페이지에 공개해요')).toBeNull()
    expect(await screen.findByTitle('저장한 초안을 홈페이지에 공개해요')).toBeInTheDocument()

    await user.click(more)
    expect(more).toHaveAttribute('aria-expanded', 'true')
    expect(menu).toHaveClass('flex')
    await user.keyboard('{Escape}')
    expect(more).toHaveAttribute('aria-expanded', 'false')
  })
})
