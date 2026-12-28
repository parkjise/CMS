import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import axios from 'axios'
import type { PublicPage, PublicSite } from '@/lib/publicSite.types'

// 템플릿 전환안 미리보기 (T-361) — 전환안대로 바꾼 내 홈페이지 · 미리보기에서 보내기 막기

const { fetchTransitionPreview, renderer } = vi.hoisted(() => ({
  fetchTransitionPreview: vi.fn<(slug: string, token: string) => Promise<PublicSite | null>>(),
  renderer: vi.fn(),
}))
vi.mock('@/lib/publicSite', () => ({
  fetchTransitionPreview: (slug: string, token: string) => fetchTransitionPreview(slug, token),
  fetchSectionDraft: vi.fn(),
  fetchPublicSite: vi.fn(),
  fetchTemplatePreview: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))
vi.mock('@/templates/CodeTemplateRenderer', () => ({
  CodeTemplateRenderer: (props: { pageKey: string; previewQuery: string }) => {
    renderer(props)
    return <div data-testid="code-template">{props.pageKey}</div>
  },
}))
vi.mock('@/components/layout/Navbar', () => ({ Navbar: () => null }))
vi.mock('@/components/layout/Footer', () => ({ Footer: () => null }))

import TemplatePreviewPage from '@/app/[tenant_slug]/preview/page'
import { PREVIEW_BLOCKED, PreviewBlockedError, guardPreviewSends } from '@/lib/previewGuard'

const page = (key: string, over: Partial<PublicPage> = {}): PublicPage => ({
  page_key: key,
  title: key,
  origin: 'TEMPLATE',
  parent_key: null,
  show_in_menu: true,
  is_public: true,
  seo_title: null,
  seo_description: null,
  og_image_url: null,
  noindex: false,
  ...over,
})

const site = (pages: PublicPage[]) =>
  ({
    tenant: {
      id: 't',
      slug: 'demo',
      name: '데모',
      template_type: 'GENERAL',
      plan_type: 'STANDARD',
    },
    sections: [],
    seo_settings: null,
    sns_settings: null,
    template: { renderer: 'code', code: 'TPL_DYNA' },
    boards: [],
    pages,
  }) as unknown as PublicSite

type AsyncElement = { type: (props: unknown) => Promise<React.ReactElement>; props: unknown }
const open = async (pageKey?: string) => {
  const el = (await TemplatePreviewPage({
    params: Promise.resolve({ tenant_slug: 'demo' }),
    searchParams: Promise.resolve({ plan: 'tok', v: '3', page: pageKey }),
  })) as unknown as AsyncElement
  return await el.type(el.props)
}

beforeEach(() => vi.clearAllMocks())

describe('전환안 미리보기 화면 (T-361)', () => {
  it('전환안대로 바꾼 사이트를 내 내용으로 · 버전과 보내지 않음 안내', async () => {
    fetchTransitionPreview.mockResolvedValue(site([]))
    render(await open())
    expect(fetchTransitionPreview).toHaveBeenCalledWith('demo', 'tok')
    expect(screen.getByTestId('code-template')).toHaveTextContent('home')
    const props = renderer.mock.calls[0][0] as { previewQuery: string; contentSource: string }
    expect(props.previewQuery).toBe('plan=tok&v=3')
    expect(props.contentSource).toBe('tenant')
    expect(screen.getByRole('status')).toHaveTextContent('전환안 미리보기 · 버전 3')
    expect(screen.getByRole('status')).toHaveTextContent('실제로 보내지 않아요')
  })

  it('고르지 않은 새 예시 페이지는 그리지 않고 안내', async () => {
    fetchTransitionPreview.mockResolvedValue(site([page('business', { is_public: false })]))
    render(await open('business'))
    expect(screen.queryByTestId('code-template')).toBeNull()
    expect(screen.getByText(/고르기 전까지는 공개되지 않아요/)).toBeInTheDocument()
  })

  it('시간이 지났거나 바뀐 전환안은 다시 불러오라고 안내', async () => {
    fetchTransitionPreview.mockResolvedValue(null)
    render(await open())
    expect(screen.getByText(/\[다시 불러오기\]/)).toBeInTheDocument()
  })

  it('없는 주소는 404', async () => {
    fetchTransitionPreview.mockResolvedValue(site([]))
    await expect(open('nope')).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

describe('미리보기에서 보내기 막기 (T-361)', () => {
  const at = (path: string) => window.history.replaceState(null, '', path)
  afterEach(() => at('/'))

  const client = () => {
    const sent: string[] = []
    const instance = axios.create({
      adapter: async (config) => {
        sent.push(`${config.method} ${config.url}`)
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config }
      },
    })
    guardPreviewSends(instance)
    return { instance, sent }
  }

  it('미리보기 주소에서는 보내는 요청을 서버에 닿기 전에 막는다', async () => {
    at('/demo/preview?plan=tok')
    const { instance, sent } = client()
    await expect(instance.post('/inquiries', {})).rejects.toBeInstanceOf(PreviewBlockedError)
    await expect(instance.put('/reservations/1', {})).rejects.toThrow(PREVIEW_BLOCKED)
    await instance.get('/site/demo')
    expect(sent).toEqual(['get /site/demo'])
  })

  it('실제 홈페이지에서는 그대로 보낸다', async () => {
    at('/demo/contact')
    const { instance, sent } = client()
    await instance.post('/inquiries', {})
    expect(sent).toEqual(['post /inquiries'])
  })
})
