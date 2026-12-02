import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { PublicContentItem, User } from '@cms/types'
import { ContentList } from '@/components/sections/ContentList'
import { contentOptions } from '@/lib/publicContents'
import type { PublicSection } from '@/lib/publicSite.types'
import { isThemeRenderable } from '@/lib/themeSections'
import { useClientAuthStore } from '@/lib/authStore'

// 테마형 콘텐츠 연결 섹션 (T-258, 콘텐츠 관리 기획서 5장)

const { fetchContentItems } = vi.hoisted(() => ({ fetchContentItems: vi.fn() }))
vi.mock('@/lib/publicContents', async (original) => ({
  ...(await original<typeof import('@/lib/publicContents')>()),
  fetchContentItems,
}))

afterEach(cleanup)
beforeEach(() => fetchContentItems.mockReset())

const section = (values: Record<string, string>): PublicSection => ({
  id: 'sec-content',
  section_type: 'CONTENT_LIST',
  label: '콘텐츠',
  display_order: 0,
  is_active: true,
  page_key: 'home',
  settings: Object.entries(values).map(([field_key, field_value]) => ({
    field_key,
    field_value,
    value_type: 'STRING',
  })) as PublicSection['settings'],
})

const item = (over: Partial<PublicContentItem>): PublicContentItem => ({
  id: 'i1',
  title: '항목',
  summary: '',
  thumbnail: null,
  body: null,
  fields: [],
  published_at: '2026-11-20T00:00:00Z',
  ...over,
})

const admin = (role: User['role']): User => ({
  id: 'u1',
  tenant_id: 'tenant-1',
  email: 'a@example.com',
  role,
  last_login_at: null,
  is_active: true,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
})

const renderSection = async (values: Record<string, string>) => {
  const ui = await ContentList({ section: section(values), tenantSlug: 'demo' })
  return ui ? render(ui) : null
}

describe('contentOptions', () => {
  it('모르는 값 · 너무 큰 개수는 기본값으로', () => {
    expect(
      contentOptions(
        section({ content_type: 't1', display_mode: 'GRID', sort: 'x', item_count: '99' })
      )
    ).toMatchObject({ typeId: 't1', mode: 'CARD', sort: 'order', count: 24 })
    expect(contentOptions(section({})).count).toBe(6)
  })

  it('테마형이 그릴 수 있는 섹션이다', () => {
    expect(isThemeRenderable(section({}))).toBe(true)
  })
})

describe('ContentList', () => {
  it('유형이 없으면 그리지 않고 요청도 하지 않는다', async () => {
    expect(await renderSection({ section_title: '팀' })).toBeNull()
    expect(fetchContentItems).not.toHaveBeenCalled()
  })

  it('조건을 그대로 보내고 카드에 칸 · 요약 · 링크를 보여 준다', async () => {
    fetchContentItems.mockResolvedValue([
      item({
        title: '김원장',
        summary: '20년 경력',
        thumbnail: 'https://cdn.example.com/a.webp',
        fields: [
          { key: 'role', label: '직책', field_type: 'TEXT', value: '대표원장' },
          { key: 'link', label: '링크', field_type: 'URL', value: 'https://example.com' },
        ],
      }),
    ])
    await renderSection({
      section_title: '의료진',
      content_type: 't-team',
      category_id: 'c1',
      tag_id: 'g1',
      item_count: '8',
      sort: 'title',
    })
    expect(fetchContentItems).toHaveBeenCalledWith('demo', 't-team', {
      limit: 8,
      sort: 'title',
      category: 'c1',
      tag: 'g1',
      body: false,
    })
    expect(screen.getByText('의료진')).toBeInTheDocument()
    expect(screen.getByText('대표원장')).toBeInTheDocument()
    expect(screen.getByText('20년 경력')).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://example.com')
  })

  it('FAQ 는 본문을 받아 펼친다', async () => {
    fetchContentItems.mockResolvedValue([
      item({
        title: '주차 되나요?',
        body: [{ type: 'paragraph', content: [{ type: 'text', text: '건물 지하에 있어요.' }] }],
      }),
    ])
    await renderSection({ content_type: 't-faq', display_mode: 'FAQ' })
    expect(fetchContentItems.mock.calls[0][2]).toMatchObject({ body: true })
    expect(screen.getByText('주차 되나요?')).toBeInTheDocument()
    expect(screen.getByText('건물 지하에 있어요.')).toBeInTheDocument()
  })

  it('서식 글 칸 — 카드 줄은 글자만, FAQ 답변 아래는 서식 그대로 (T-277)', async () => {
    const rich = {
      key: 'intro',
      label: '소개',
      field_type: 'RICH_TEXT' as const,
      value: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: '굵은 소개', marks: [{ type: 'bold' }] }],
        },
      ],
    }
    fetchContentItems.mockResolvedValue([item({ title: '서비스', fields: [rich] })])
    await renderSection({ content_type: 't1' })
    expect(screen.getByText('굵은 소개')).toBeInTheDocument()
    expect(document.querySelector('strong')).toBeNull()
    cleanup()
    fetchContentItems.mockResolvedValue([item({ title: '질문', fields: [rich] })])
    await renderSection({ content_type: 't1', display_mode: 'FAQ' })
    const block = document.querySelector(`[data-media-field="intro"]`)
    expect(block).toHaveTextContent('소개')
    expect(block?.querySelector('strong')).toHaveTextContent('굵은 소개')
  })

  it('동영상 · 파일 칸 — 줄 글은 이름만, FAQ 답변 아래 재생 · 내려받기 (T-277)', async () => {
    const fields = [
      {
        key: 'video',
        label: '소개 영상',
        field_type: 'VIDEO' as const,
        value: 'https://youtu.be/dQw4w9WgXcQ',
      },
      {
        key: 'clip',
        label: '짧은 영상',
        field_type: 'VIDEO' as const,
        value: 'https://cdn.example.com/a.mp4',
      },
      {
        key: 'doc',
        label: '안내서',
        field_type: 'FILE' as const,
        value: { name: '안내.pdf', url: 'https://cdn.example.com/f/1.pdf', size: 2048 },
      },
    ]
    fetchContentItems.mockResolvedValue([item({ title: '서비스', fields })])
    await renderSection({ content_type: 't1' })
    expect(screen.getByText('영상 · 영상 · 안내.pdf')).toBeInTheDocument()
    expect(document.querySelector('iframe')).toBeNull()
    cleanup()
    fetchContentItems.mockResolvedValue([item({ title: '질문', fields })])
    await renderSection({ content_type: 't1', display_mode: 'FAQ' })
    expect(document.querySelector('iframe')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0'
    )
    expect(document.querySelector('video')).toHaveAttribute('src', 'https://cdn.example.com/a.mp4')
    expect(screen.getByRole('link', { name: /안내\.pdf/ })).toHaveAttribute(
      'href',
      'https://cdn.example.com/f/1.pdf'
    )
    expect(screen.getByText('(2KB)')).toBeInTheDocument()
  })

  it('콘텐츠 참조 · 반복 그룹 칸 — 줄 글은 제목 · 줄 수, FAQ 답변 아래 펼친다 (T-278)', async () => {
    const fields = [
      {
        key: 'doctors',
        label: '담당 의료진',
        field_type: 'REFERENCE' as const,
        value: [
          {
            id: 'd1',
            title: '김원장',
            summary: '교정',
            thumbnail: 'https://cdn.example.com/k.jpg',
          },
          { id: 'd2', title: '이원장', summary: '', thumbnail: null },
        ],
      },
      {
        key: 'steps',
        label: '진행 단계',
        field_type: 'GROUP' as const,
        value: [
          [
            { key: 'name', label: '단계', field_type: 'TEXT' as const, value: '상담' },
            { key: 'free', label: '무료', field_type: 'BOOLEAN' as const, value: true },
          ],
          [{ key: 'name', label: '단계', field_type: 'TEXT' as const, value: '시술' }],
        ],
      },
    ]
    fetchContentItems.mockResolvedValue([item({ title: '치과', fields })])
    await renderSection({ content_type: 't1' })
    expect(screen.getByText('김원장, 이원장 · 2개')).toBeInTheDocument()
    cleanup()
    fetchContentItems.mockResolvedValue([item({ title: '질문', fields })])
    await renderSection({ content_type: 't1', display_mode: 'FAQ' })
    const refs = document.querySelector('[data-media-field="doctors"]')
    expect(refs).toHaveTextContent('김원장')
    expect(refs).toHaveTextContent('이원장')
    const steps = document.querySelector('[data-media-field="steps"]')
    expect(steps?.querySelectorAll('li')).toHaveLength(2)
    expect(steps).toHaveTextContent('단계 상담')
    expect(steps).toHaveTextContent('무료 예')
  })

  it('연혁은 연도 · 월 칸을 앞에 둔다', async () => {
    fetchContentItems.mockResolvedValue([
      item({
        title: '개원',
        fields: [
          { key: 'year', label: '연도', field_type: 'NUMBER', value: 2010 },
          { key: 'month', label: '월', field_type: 'NUMBER', value: 3 },
        ],
      }),
    ])
    await renderSection({ content_type: 't-history', display_mode: 'TIMELINE' })
    expect(screen.getByText('2010.03')).toBeInTheDocument()
  })

  it('로고 줄은 사진을 로고로, 링크 칸이 있으면 연다', async () => {
    fetchContentItems.mockResolvedValue([
      item({
        title: '가나상사',
        thumbnail: 'https://cdn.example.com/logo.webp',
        fields: [{ key: 'link', label: '링크', field_type: 'URL', value: 'https://gana.example' }],
      }),
      item({ id: 'i2', title: '다라전자' }),
    ])
    await renderSection({ content_type: 't-partner', display_mode: 'LOGO' })
    expect(screen.getByRole('link', { name: '가나상사' })).toHaveAttribute(
      'href',
      'https://gana.example'
    )
    expect(screen.getByText('다라전자')).toBeInTheDocument()
  })

  it('콘텐츠가 없으면 문구가 있을 때만 그린다', async () => {
    fetchContentItems.mockResolvedValue([])
    expect(await renderSection({ content_type: 't1' })).toBeNull()
    await renderSection({ content_type: 't1', empty_text: '곧 소개할게요' })
    expect(screen.getByText('곧 소개할게요')).toBeInTheDocument()
  })

  it('사업체가 없거나 요청이 실패하면 그리지 않는다', async () => {
    fetchContentItems.mockResolvedValue('ERROR')
    expect(await renderSection({ content_type: 't1', empty_text: '문구' })).toBeNull()
  })
})

// T-261 — 스위치 꺼짐 · 유형 없음은 관리자에게만 안내, 미리보기는 초안도 함께
describe('ContentList 관리자 안내 · 초안 미리보기', () => {
  afterEach(() =>
    useClientAuthStore.setState({ user: null, isLoggedIn: false, siteTenantId: null })
  )

  it('방문자에게는 안내도 그리지 않는다', async () => {
    fetchContentItems.mockResolvedValue('FEATURE_OFF')
    await renderSection({ content_type: 't1' })
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
  })

  it.each([
    ['FEATURE_OFF', '콘텐츠 관리 기능이 꺼져 있어'],
    ['TYPE_MISSING', '연결한 콘텐츠 유형을 찾을 수 없어'],
    ['TYPE_INACTIVE', '연결한 콘텐츠 유형을 꺼 둬서'],
  ] as const)('관리자에게는 %s 이유를 보여 준다', async (reason, text) => {
    useClientAuthStore.setState({ isLoggedIn: true, user: admin('TENANT_ADMIN') })
    fetchContentItems.mockResolvedValue(reason)
    await renderSection({ content_type: 't1' })
    expect(screen.getByRole('note')).toHaveTextContent(text)
    expect(screen.getByRole('note')).toHaveTextContent('관리자에게만 보이는 안내')
  })

  it('보기 전용 계정 · 다른 사업체 관리자에게는 안내하지 않는다', async () => {
    fetchContentItems.mockResolvedValue('FEATURE_OFF')
    useClientAuthStore.setState({ isLoggedIn: true, user: admin('TENANT_VIEWER') })
    await renderSection({ content_type: 't1' })
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    cleanup()
    useClientAuthStore.setState({
      isLoggedIn: true,
      user: admin('TENANT_ADMIN'),
      siteTenantId: 'other-tenant',
    })
    await renderSection({ content_type: 't1' })
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
  })

  it('미리보기 토큰을 보내고 초안에 표시를 붙인다', async () => {
    fetchContentItems.mockResolvedValue([
      item({ title: '공개 항목' }),
      item({ id: 'i2', title: '초안 항목', is_draft: true, published_at: null }),
    ])
    const ui = await ContentList({
      section: section({ content_type: 't1' }),
      tenantSlug: 'demo',
      draftToken: 'tok',
    })
    render(ui!)
    expect(fetchContentItems.mock.calls[0][2]).toMatchObject({ draft: 'tok' })
    expect(screen.getAllByText('초안')).toHaveLength(1)
    expect(screen.getByText('초안 항목').closest('h3')).toHaveTextContent('초안')
  })

  it('콘텐츠 미리보기 — 지금 고치는 항목에 표시를 붙인다 (T-279)', async () => {
    fetchContentItems.mockResolvedValue([
      item({ id: 'i3', title: '고친 제목', is_draft: true, is_preview: true, published_at: null }),
      item({ title: '공개 항목' }),
    ])
    const ui = await ContentList({
      section: section({ content_type: 't1' }),
      tenantSlug: 'demo',
      draftToken: 'tok',
    })
    render(ui!)
    expect(screen.getByText('고친 제목').closest('h3')).toHaveTextContent('고치는 중')
    expect(screen.queryByText('초안')).not.toBeInTheDocument()
  })

  it('미리보기가 아니면 토큰을 보내지 않는다', async () => {
    fetchContentItems.mockResolvedValue([item({})])
    await renderSection({ content_type: 't1' })
    expect(fetchContentItems.mock.calls[0][2]).not.toHaveProperty('draft')
  })
})

describe('ContentList — 언어 페이지 (T-285)', () => {
  it('언어 페이지 섹션은 그 언어 번역을 달라고 한다', async () => {
    fetchContentItems.mockResolvedValue([item({ title: 'Implant' })])
    const ui = await ContentList({
      section: { ...section({ content_type: 'type-1' }), page_key: 'en/services' },
      tenantSlug: 'demo',
    })
    if (ui) render(ui)
    expect(fetchContentItems).toHaveBeenCalledWith(
      'demo',
      'type-1',
      expect.objectContaining({ locale: 'en' })
    )
    expect(screen.getByText('Implant')).toBeInTheDocument()
  })
})
