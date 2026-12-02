import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import type { TranslationDetail, TranslationRow } from '@/hooks/useContentTranslations'
import { ContentTranslationEditPage } from '@/pages/ContentTranslationEditPage'
import { ContentTranslationsPage } from '@/pages/ContentTranslationsPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'

// 다국어 콘텐츠 — 번역 상태 · 좌우 비교 · 변경 비교 · AI 번역 초안 (T-285, CM-08 ②)

const { get, put, post, del, toastSuccess, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post, delete: del } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const locales = {
  enabled: true,
  default_locale: 'ko',
  locales: [
    {
      code: 'ko',
      label: '한국어',
      is_default: true,
      is_on: true,
      home_page_id: null,
      home_public: false,
      page_count: 0,
    },
    {
      code: 'en',
      label: 'English',
      is_default: false,
      is_on: true,
      home_page_id: 'h',
      home_public: true,
      page_count: 1,
    },
    {
      code: 'ja',
      label: '日本語',
      is_default: false,
      is_on: false,
      home_page_id: null,
      home_public: false,
      page_count: 0,
    },
  ],
}

const rows: TranslationRow[] = [
  {
    item_id: 'i1',
    title: '임플란트',
    status: 'PUBLISHED',
    translation: null,
    needs_update: false,
    changed: [],
  },
  {
    item_id: 'i2',
    title: '미백',
    status: 'PUBLISHED',
    translation: {
      id: 't2',
      title: 'Whitening',
      status: 'PUBLISHED',
      updated_at: '2026-12-02T00:00:00Z',
    },
    needs_update: true,
    changed: ['제목'],
  },
  {
    item_id: 'i3',
    title: '스케일링',
    status: 'DRAFT',
    translation: {
      id: 't3',
      title: 'Scaling',
      status: 'DRAFT',
      updated_at: '2026-12-02T00:00:00Z',
    },
    needs_update: false,
    changed: [],
  },
]

const detail: TranslationDetail = {
  locale: 'en',
  label: 'English',
  type_id: 'type-1',
  fields: [{ field_key: 'tagline', label: '한 줄 소개', field_type: 'TEXT', is_required: false }],
  original: {
    id: 'i2',
    title: '미백 상담',
    summary: '하얀 치아',
    body: [],
    data: { tagline: '자신 있는 미소', price: 100 },
    status: 'PUBLISHED',
    seo: {},
    updated_at: '2026-12-02T00:00:00Z',
  },
  translation: {
    id: 't2',
    title: 'Whitening',
    summary: 'White teeth',
    body: [],
    data: { tagline: 'Confident smile', price: 100 },
    status: 'PUBLISHED',
    seo: {},
    updated_at: '2026-12-01T00:00:00Z',
  },
  needs_update: true,
  changes: [{ key: 'title', label: '제목', before: '미백', after: '미백 상담' }],
}

beforeEach(() => {
  for (const fn of [get, put, post, del, toastSuccess, toastError]) fn.mockReset()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } } as never)
  useFeatureStore.setState({
    loaded: true,
    flags: { AI_SITE_ASSIST: true, CONTENT_MANAGE: true },
  } as never)
  get.mockImplementation((url: string) => {
    if (url === '/v1/site-settings/locales') return Promise.resolve({ data: { data: locales } })
    if (url === '/v1/contents/types')
      return Promise.resolve({
        data: { data: { enabled: true, types: [{ id: 'type-1', name: '서비스' }] } },
      })
    if (url === '/v1/contents/translations') return Promise.resolve({ data: { data: rows } })
    if (url.includes('/translations/')) return Promise.resolve({ data: { data: detail } })
    return Promise.resolve({ data: { data: [] } })
  })
  put.mockResolvedValue({ data: { data: { ...detail, needs_update: false, changes: [] } } })
})

const renderAt = (url: string) =>
  renderWithQuery(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin/contents/translations" element={<ContentTranslationsPage />} />
        <Route
          path="/admin/contents/translations/:itemId/:locale"
          element={<ContentTranslationEditPage />}
        />
      </Routes>
    </MemoryRouter>
  )

describe('다국어 콘텐츠 목록', () => {
  it('켠 언어만 탭으로, 원문마다 번역 상태 · 바뀐 곳', async () => {
    renderAt('/admin/contents/translations')
    const list = await screen.findByRole('list', { name: '번역 목록' })
    expect(screen.getByRole('tablist', { name: '언어' })).toHaveTextContent('English')
    expect(screen.getByRole('tablist', { name: '언어' })).not.toHaveTextContent('日本語')
    expect(get).toHaveBeenCalledWith('/v1/contents/translations', {
      params: { type_id: 'type-1', locale: 'en' },
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      '원문 3개 · 공개 0 · 초안 1 · 갱신 필요 1 · 번역 없음 1'
    )
    const items = within(list).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('번역 없음')
    expect(within(items[0]).getByRole('link', { name: '번역하기' })).toHaveAttribute(
      'href',
      '/admin/contents/translations/i1/en'
    )
    expect(items[1]).toHaveTextContent('바뀐 곳: 제목')
    expect(within(items[1]).getByRole('link', { name: '갱신하기' })).toBeInTheDocument()
  })

  it('언어가 꺼져 있으면 안내', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: { data: url === '/v1/site-settings/locales' ? { ...locales, enabled: false } : [] },
      })
    )
    renderAt('/admin/contents/translations')
    expect(await screen.findByRole('note')).toHaveTextContent('다국어 페이지 기능이 꺼져 있어요')
  })
})

describe('번역 좌우 비교', () => {
  it('원문 · 번역을 나란히, 원문 변경 비교 · AI 초안 · 공개', { timeout: 15000 }, async () => {
    post.mockResolvedValue({
      data: {
        data: {
          result: {
            title: 'Whitening consult',
            summary: 'Bright smile',
            body: [],
            fields: { tagline: 'Big smile' },
          },
          usage: { used: 1, limit: 20, remaining: 19 },
        },
      },
    })
    const user = userEvent.setup()
    renderAt('/admin/contents/translations/i2/en')
    expect(await screen.findByRole('heading', { name: '미백 상담' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('번역한 뒤 원문이 바뀌었어요 — 제목')
    const compare = screen.getByLabelText('원문 변경 비교')
    expect(compare).toHaveTextContent('미백')
    expect(compare).toHaveTextContent('미백 상담')
    expect(screen.getByText('자신 있는 미소')).toBeInTheDocument()
    expect(screen.getByLabelText('제목 (English)')).toHaveValue('Whitening')

    await user.click(screen.getByRole('button', { name: 'AI 번역' }))
    await waitFor(() =>
      expect(screen.getByLabelText('제목 (English)')).toHaveValue('Whitening consult')
    )
    expect(post).toHaveBeenCalledWith('/v1/ai/assist/content_translate', {
      item_id: 'i2',
      locale: 'en',
    })
    expect(screen.getByLabelText('한 줄 소개 (English)')).toHaveValue('Big smile')

    await user.click(screen.getByRole('button', { name: '공개' }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/v1/contents/items/i2/translations/en', {
        title: 'Whitening consult',
        summary: 'Bright smile',
        body: [],
        data: { tagline: 'Big smile' },
        status: 'PUBLISHED',
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith('번역을 공개했어요.')
  })
})
