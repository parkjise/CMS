import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { ApplyConfirmDialog } from '@/components/templates/ApplyConfirmDialog'
import KeepStyleOption from '@/components/templates/KeepStyleOption'
import {
  useApplyTemplate,
  type SwitchStyleMove,
  type TemplateItem,
} from '@/hooks/useTemplates'
import { renderWithQuery } from './renderWithQuery'
import { server } from './server'

const BASE = 'http://localhost:8000/api'

const code: TemplateItem = {
  id: 'tpl-oliva',
  template_type: 'GENERAL',
  name: '올리바',
  description: '',
  thumbnail_url: '',
  css_variables: {},
  section_layouts: [],
  is_active: true,
  min_plan: 'FREE',
  locked: false,
  renderer: 'code',
  code: 'TPL_OLIVA',
  has_sample_content: true,
}

const styles: SwitchStyleMove[] = [
  {
    section_id: 's1',
    page_key: 'about',
    page_title: '회사소개',
    label: '상단',
    kept_count: 3,
    dropped: [
      {
        device: 'pc',
        key: 'textColor',
        reason: 'contrast',
        message: '배경이 바뀌어 글자가 안 보일 수 있어요',
      },
      {
        device: 'mobile',
        key: 'columns',
        reason: 'shape',
        message: '블록 모양이 달라 옮기지 않아요',
      },
      // 글자 스타일 (T-378b) — 기기 대신 'text', 칸 경로
      {
        device: 'text',
        key: 'slides.0.title',
        reason: 'text',
        message: '글자마다 정한 글꼴 · 크기 · 색은 새 템플릿 글 칸과 달라 옮기지 않아요',
      },
      // 애니메이션 (T-409) — 다른 종류 블록이면 칸 애니메이션은 못 옮김
      {
        device: 'anim',
        key: 'slides.0.title',
        reason: 'anim',
        message: '글 · 사진 애니메이션은 블록 모양이 달라 옮기지 않아요',
      },
      { device: 'link', key: 'slides.0.title', reason: 'link', message: '글 · 사진에 단 링크는 새 템플릿에서 다시 달아요' },
    ],
  },
  { section_id: 's2', page_key: 'home', page_title: '홈', label: '소개', kept_count: 2, dropped: [] },
]

const detailWith = (moves: SwitchStyleMove[]) => ({
  summary: {
    kept: 0,
    new_block: 0,
    sample: 0,
    common_planned: 0,
    review: 0,
    pages_kept: 0,
    pages_common: 0,
    pages_new: 0,
    menu_kept: 0,
    menu_dropped: 0,
    menu_new: 0,
    blocking: 0,
  },
  menu_saved: false,
  menu_carried: false,
  pages: [],
  new_pages: [],
  menu: [],
  flags: [],
  styles: moves,
})

const open = (onConfirm = vi.fn()) => {
  renderWithQuery(
    <ApplyConfirmDialog template={code} isApplying={false} onConfirm={onConfirm} onClose={vi.fn()} />,
  )
  return onConfirm
}

describe('내가 정한 디자인 유지 (T-373)', () => {
  it('기본은 꺼짐 — 계산을 읽지 않고 새 템플릿 디자인으로 적용한다', async () => {
    const calls = vi.fn()
    server.use(
      http.get(`${BASE}/v1/templates/tpl-oliva/switch-detail`, () => {
        calls()
        return HttpResponse.json({ success: true, data: detailWith(styles) })
      }),
    )
    const user = userEvent.setup()
    const onConfirm = open()
    const box = screen.getByRole('checkbox', { name: /내가 정한 디자인 유지/ })
    expect(box).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: '적용하기' }))
    expect(onConfirm).toHaveBeenCalledWith('keep', false)
    expect(calls).not.toHaveBeenCalled()
  })

  it('켜면 옮길 블록 수와 못 옮기는 값을 이유와 함께 보여 주고, 켠 채로 적용한다', async () => {
    server.use(
      http.get(`${BASE}/v1/templates/tpl-oliva/switch-detail`, () =>
        HttpResponse.json({ success: true, data: detailWith(styles) }),
      ),
    )
    const user = userEvent.setup()
    const onConfirm = open()
    await user.click(screen.getByRole('checkbox', { name: /내가 정한 디자인 유지/ }))
    expect(await screen.findByText('블록 2개의 디자인을 옮겨요.')).toBeInTheDocument()
    expect(screen.getByText('옮기지 못하는 값')).toBeInTheDocument()
    expect(screen.getByText('회사소개 · 상단')).toBeInTheDocument()
    expect(screen.getByText('PC 글자색 — 배경이 바뀌어 글자가 안 보일 수 있어요')).toBeInTheDocument()
    expect(screen.getByText('휴대폰 칸 수 — 블록 모양이 달라 옮기지 않아요')).toBeInTheDocument()
    expect(
      screen.getByText('글자 슬라이드 1 · 제목 — 글자마다 정한 글꼴 · 크기 · 색은 새 템플릿 글 칸과 달라 옮기지 않아요'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('애니메이션 슬라이드 1 · 제목 — 글 · 사진 애니메이션은 블록 모양이 달라 옮기지 않아요'),
    ).toBeInTheDocument()
    expect(screen.getByText('링크 슬라이드 1 · 제목 — 글 · 사진에 단 링크는 새 템플릿에서 다시 달아요')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '적용하기' }))
    expect(onConfirm).toHaveBeenCalledWith('keep', true)
  })

  it('샘플로 교체를 고르면 고를 수 없고, 유지는 보내지 않는다', async () => {
    const user = userEvent.setup()
    const onConfirm = open()
    await user.click(screen.getByRole('radio', { name: /템플릿 샘플로 교체/ }))
    expect(screen.queryByRole('checkbox', { name: /내가 정한 디자인 유지/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: '샘플로 교체하기' }))
    expect(onConfirm).toHaveBeenCalledWith('replace_with_sample', false)
  })

  it('직접 바꾼 디자인이 없으면 그렇게 알려 준다', () => {
    render(<KeepStyleOption checked onChange={vi.fn()} styles={[]} />)
    expect(screen.getByText('직접 바꾼 블록 디자인이 없어요.')).toBeInTheDocument()
  })

  it('계산 중에는 확인하고 있다고 보여 준다', () => {
    render(<KeepStyleOption checked onChange={vi.fn()} loading />)
    expect(screen.getByText(/옮길 디자인을 확인하고 있어요/)).toBeInTheDocument()
  })

  it('적용 요청에 keep_style 을 담는다 — 샘플로 교체면 false', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post(`${BASE}/v1/templates/apply`, async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json({ success: true, data: {} })
      }),
    )
    const client = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useApplyTemplate(), { wrapper })
    await act(() => result.current.mutateAsync({ templateId: 't1', keepStyle: true }))
    await act(() =>
      result.current.mutateAsync({
        templateId: 't1',
        contentMode: 'replace_with_sample',
        keepStyle: true,
      }),
    )
    await waitFor(() => expect(bodies).toHaveLength(2))
    expect(bodies[0]).toMatchObject({ content_mode: 'keep', keep_style: true })
    expect(bodies[1]).toMatchObject({ content_mode: 'replace_with_sample', keep_style: false })
  })
})
