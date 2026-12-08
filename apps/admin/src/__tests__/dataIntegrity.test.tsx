import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQuery } from './renderWithQuery'
import { useSharedBlockConfirm } from '@/components/contents/SharedBlockConfirm'
import { DataConnectionPanel } from '@/components/design/DataConnectionPanel'
import type { DataSourceView } from '@/hooks/useDataSource'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'
import { useFeatureStore } from '@/stores/featureStore'

// 원본 변경 경고 · 연결 해제(로컬 복사) · 공통 블록 영향 확인 (T-283, PM-05)

const { get, put, post, toastSuccess, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const connected: DataSourceView = {
  section_id: 's1',
  section_type: 'CARD_GRID',
  supported: true,
  widget: {
    label: '카드 그리드',
    repeat: true,
    slots: [{ key: 'title', label: '카드 제목', kind: 'text', required: true }],
  },
  data_source: {
    mode: 'content',
    source: { kind: 'content_type', id: 't1' },
    mapping: { title: 'field:gone' },
  },
  block_name: null,
  sources: [
    {
      kind: 'content_type',
      id: 't1',
      name: '서비스',
      is_active: true,
      fields: [{ key: 'title', label: '제목', kind: 'text', reason: null }],
      categories: [],
      sorts: ['order'],
      suggested_mapping: { title: 'title' },
    },
  ],
  problems: [
    {
      level: 'error',
      code: 'MAPPING_MISSING',
      message: "'카드 제목' 자리에 넣던 칸이 데이터에서 사라졌어요. 다시 골라 주세요.",
      field: 'mapping.title',
    },
    {
      level: 'warning',
      code: 'REF_EMPTY',
      message: '공개된 데이터가 없어 빈 결과(문구)가 보여요.',
      field: 'source',
    },
  ],
}

beforeEach(() => {
  for (const fn of [get, put, post, toastSuccess, toastError]) fn.mockReset()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } } as never)
  useFeatureStore.setState({ loaded: true, flags: { CONTENT_MANAGE: true } } as never)
})

describe('데이터 연결 — 원본 변경 경고 · 연결 해제', () => {
  const section = {
    id: 's1',
    section_type: 'CARD_GRID',
    label: '카드',
    is_active: true,
  } as unknown as DraftSection

  it('사라진 칸 · 빈 결과를 알리고, 사라진 칸은 다시 고르라고 한다', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({ data: { data: url.endsWith('/data-source') ? connected : [] } })
    )
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section} />)
    const list = await screen.findByRole('list', { name: '연결 문제' })
    expect(within(list).getByRole('alert')).toHaveTextContent('발행 전 고쳐야 해요')
    expect(within(list).getByRole('status')).toHaveTextContent('빈 결과')
    expect(
      screen.getByText('예전에 고른 칸이 데이터에서 사라졌어요. 다시 골라 주세요.')
    ).toBeInTheDocument()
  })

  it('연결 해제하고 이 위젯만 고치기 — 확인 뒤 복사', async () => {
    const reloadCanvas = vi.fn()
    useDesignStore.setState({ reloadCanvas } as never)
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: { data: url.endsWith('/data-source') ? { ...connected, problems: [] } : [] },
      })
    )
    post.mockResolvedValue({
      data: {
        data: {
          ...connected,
          problems: [],
          data_source: { ...connected.data_source, mode: 'manual' },
        },
      },
    })
    const user = userEvent.setup()
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section} />)
    await user.click(await screen.findByRole('button', { name: '연결 해제하고 이 위젯만 고치기' }))
    const ask = screen.getByRole('alertdialog', { name: '연결 해제 확인' })
    await user.click(within(ask).getByRole('button', { name: '복사하고 연결 해제' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/sections/s1/data-source/detach'))
    expect(toastSuccess).toHaveBeenCalledWith(
      '지금 보이는 데이터를 이 위젯에 복사하고 직접 입력으로 바꿨어요.'
    )
    await waitFor(() => expect(reloadCanvas).toHaveBeenCalled())
    expect(await screen.findByRole('radio', { name: '직접 입력' })).toBeChecked()
  })
})

describe('공통 블록 영향 확인', () => {
  const blocks = [
    {
      id: 'b1',
      name: '안내 문구',
      section_type: 'TEXT',
      type_label: '텍스트',
      settings: [],
      version: 1,
      updated_at: '2026-12-02T00:00:00Z',
      usage: [
        { section_id: 's1', label: '안내', page_key: 'home', is_active: true },
        { section_id: 's2', label: '안내', page_key: 'about', is_active: true },
        { section_id: 's3', label: '안내', page_key: 'faq', is_active: false },
      ],
    },
  ]

  function Harness({ blockId }: { blockId: string | null }) {
    const shared = useSharedBlockConfirm({ id: 's1', block_id: blockId })
    const [result, setResult] = useState('')
    return (
      <>
        <button type="button" onClick={async () => setResult(String(await shared.confirm()))}>
          저장
        </button>
        <output>{result}</output>
        {shared.dialog}
      </>
    )
  }

  beforeEach(() => {
    get.mockResolvedValue({ data: { data: blocks } })
    post.mockResolvedValue({ data: { data: null } })
  })

  it('이어지지 않은 섹션은 묻지 않는다', async () => {
    const user = userEvent.setup()
    renderWithQuery(<Harness blockId={null} />)
    await user.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByText('true')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it(
    '다른 곳 수 · 목록을 보여 주고 고른 대로 — 취소 · 모두 · 이 섹션만',
    { timeout: 15000 },
    async () => {
      const user = userEvent.setup()
      renderWithQuery(<Harness blockId="b1" />)
      await waitFor(() => expect(get).toHaveBeenCalled())
      await new Promise((r) => setTimeout(r, 0))

      await user.click(screen.getByRole('button', { name: '저장' }))
      const dialog = await screen.findByRole('dialog')
      expect(dialog).toHaveTextContent('다른 2곳도 함께 바뀌어요')
      expect(within(dialog).getByRole('list', { name: '함께 바뀌는 곳' })).toHaveTextContent(
        'faq · 안내 (숨김)'
      )
      await user.click(within(dialog).getByRole('button', { name: '취소' }))
      expect(await screen.findByText('false')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: '저장' }))
      await user.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: '3곳 모두 저장' })
      )
      expect(await screen.findByText('true')).toBeInTheDocument()
      expect(post).not.toHaveBeenCalled()

      await user.click(screen.getByRole('button', { name: '저장' }))
      await user.click(
        within(await screen.findByRole('dialog')).getByRole('button', {
          name: '연결 끊고 이 섹션만 저장',
        })
      )
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith('/v1/contents/blocks/unlink', { section_id: 's1' })
      )
      expect(toastSuccess).toHaveBeenCalledWith('연결을 끊었어요. 이 섹션만 바뀌어요.')
    }
  )
})
