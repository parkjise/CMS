import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { ApplyConfirmDialog } from '@/components/templates/ApplyConfirmDialog'
import type { TemplateItem, TemplateSwitchDetail } from '@/hooks/useTemplates'
import { renderWithQuery } from './renderWithQuery'
import { server } from './server'

const BASE = 'http://localhost:8000/api'

const code: TemplateItem = {
  id: 'tpl-dyna',
  template_type: 'GENERAL',
  name: '다이나',
  description: '',
  thumbnail_url: '',
  css_variables: {},
  section_layouts: [],
  is_active: true,
  min_plan: 'FREE',
  locked: false,
  renderer: 'code',
  code: 'TPL_DYNA',
  has_sample_content: true,
}

const detail: TemplateSwitchDetail = {
  summary: {
    kept: 1,
    new_block: 1,
    sample: 3,
    common_planned: 1,
    review: 1,
    pages_kept: 1,
    pages_common: 1,
    pages_new: 1,
    menu_kept: 2,
    menu_dropped: 1,
    menu_new: 1,
    blocking: 0,
  },
  menu_saved: true,
  menu_carried: true,
  pages: [
    {
      page_key: 'home',
      title: '홈',
      result: 'kept',
      reason: '그대로예요.',
      sections: [
        {
          id: 's1',
          label: '메인 비주얼',
          section_type: 'HERO_SLIDER',
          edited_count: 2,
          bound: false,
          result: 'new_block',
          reason: '고친 글 · 사진을 새 템플릿의 같은 블록으로 옮겨요.',
        },
        {
          id: 's2',
          label: '연혁',
          section_type: 'CONTENT_BLOCK',
          edited_count: 0,
          bound: true,
          result: 'review',
          reason: '연결한 콘텐츠는 새 블록에 다시 연결해야 해요.',
        },
      ],
    },
    {
      page_key: 'story',
      title: '이야기',
      result: 'common_planned',
      reason: '새 템플릿에 없는 페이지라 지금은 보관돼요.',
      sections: [],
    },
  ],
  new_pages: [{ page_key: 'about', title: '회사소개' }],
  menu: [
    {
      label: '가게 소식',
      type: 'page',
      target: 'notice',
      depth: 0,
      visible: true,
      result: 'kept',
      reason: '',
    },
    {
      label: '이야기',
      type: 'page',
      target: 'story',
      depth: 0,
      visible: true,
      result: 'dropped',
      reason: '새 템플릿에 없는 페이지라 메뉴에서 빠져요.',
    },
    {
      label: '회사소개',
      type: 'page',
      target: 'about',
      depth: 0,
      visible: true,
      result: 'new',
      reason: '',
    },
  ],
  flags: [{ page_key: 'story', title: '이야기', kind: 'noindex', note: '', kept: false }],
}

const open = () =>
  renderWithQuery(
    <ApplyConfirmDialog template={code} isApplying={false} onConfirm={vi.fn()} onClose={vi.fn()} />
  )

describe('템플릿 전환 바뀌는 내용 (T-354)', () => {
  it('누르기 전에는 계산하지 않고, 펼치면 요약 · 페이지 · 메뉴 · 설정을 보여 준다', async () => {
    const calls = vi.fn()
    server.use(
      http.get(`${BASE}/v1/templates/tpl-dyna/switch-detail`, () => {
        calls()
        return HttpResponse.json({ success: true, data: detail })
      })
    )
    const user = userEvent.setup()
    open()
    expect(calls).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: '바뀌는 내용 자세히 보기' }))
    expect(await screen.findByText(/메뉴 2개 유지 · 1개 빠짐 · 새 메뉴 1개/)).toBeInTheDocument()
    expect(screen.getByText(/블록 7개 중 그대로 1/)).toBeInTheDocument()
    expect(screen.getByText('메인 비주얼')).toBeInTheDocument()
    expect(screen.getByText('연결한 콘텐츠는 새 블록에 다시 연결해야 해요.')).toBeInTheDocument()
    expect(screen.getAllByText('확인 필요').length).toBeGreaterThan(0)
    expect(screen.getByText(/새 템플릿 예시로 시작하는 페이지: 회사소개/)).toBeInTheDocument()
    expect(screen.getByText(/고친 메뉴를 옮겨요/)).toBeInTheDocument()
    expect(screen.getByText('이야기 · 검색 제외')).toBeInTheDocument()
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it('주소 충돌이 있으면 적용할 수 없다고 알린다', async () => {
    server.use(
      http.get(`${BASE}/v1/templates/tpl-dyna/switch-detail`, () =>
        HttpResponse.json({
          success: true,
          data: { ...detail, summary: { ...detail.summary, blocking: 1 } },
        })
      )
    )
    const user = userEvent.setup()
    open()
    await user.click(screen.getByRole('button', { name: '바뀌는 내용 자세히 보기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('주소가 겹쳐')
  })

  it('공통 페이지 · 제외 후보, 막힌 블록은 이유와 칸 이름까지 (T-359c)', async () => {
    server.use(
      http.get(`${BASE}/v1/templates/tpl-dyna/switch-detail`, () =>
        HttpResponse.json({
          success: true,
          data: {
            ...detail,
            summary: { ...detail.summary, pages_excluded: 1, blocking: 1 },
            pages: [
              ...detail.pages,
              {
                page_key: 'recruit',
                title: '채용',
                result: 'excluded',
                reason: '예시 그대로라 빠져요.',
                sections: [],
              },
            ],
            excluded_pages: [{ page_key: 'recruit', title: '채용' }],
            blocked: [
              {
                section_id: 'v1',
                page_key: 'home',
                label: '소개 영상',
                section_type: 'VIDEO_PLAYLIST',
                fields: ['videos'],
                reason: 'values',
              },
            ],
          },
        })
      )
    )
    const user = userEvent.setup()
    open()
    await user.click(screen.getByRole('button', { name: '바뀌는 내용 자세히 보기' }))
    expect(await screen.findByText(/공통 페이지 1개 · 제외 후보 1개/)).toBeInTheDocument()
    // 페이지 결과는 '공통 페이지', 블록 결과는 '공통 블록'
    expect(screen.getByText('공통 페이지')).toBeInTheDocument()
    expect(screen.getAllByText('제외 후보').length).toBeGreaterThan(0)
    expect(screen.getByText(/예시 그대로라 빠지는 페이지\(제외 후보\): 채용/)).toBeInTheDocument()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('그대로 보여 줄 수 없는 블록')
    expect(alert).toHaveTextContent('소개 영상')
    expect(alert).toHaveTextContent('/home')
    expect(alert).toHaveTextContent('영상')
    // 막힌 블록만 있으면 주소 충돌 안내는 없다
    expect(screen.queryByText(/주소가 겹쳐/)).toBeNull()
  })

  it('못 불러오면 안내만 하고 적용은 그대로 할 수 있다', async () => {
    server.use(
      http.get(`${BASE}/v1/templates/tpl-dyna/switch-detail`, () =>
        HttpResponse.json({ success: false }, { status: 500 })
      )
    )
    const user = userEvent.setup()
    open()
    await user.click(screen.getByRole('button', { name: '바뀌는 내용 자세히 보기' }))
    expect(await screen.findByText(/불러오지 못했어요/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '적용하기' })).toBeEnabled()
  })

  it('새 사업체 · 샘플로 교체에서는 펼쳐 보기가 없다', () => {
    renderWithQuery(
      <ApplyConfirmDialog
        template={code}
        fresh
        isApplying={false}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />
    )
    expect(
      screen.queryByRole('button', { name: '바뀌는 내용 자세히 보기' })
    ).not.toBeInTheDocument()
  })
})
