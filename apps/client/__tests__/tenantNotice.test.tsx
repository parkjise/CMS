import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { noticeIds } from '@/templates/shared/notice/registry'
import { Notice } from '@/templates/shared/notice/Notice'
import { TenantNotice } from '@/templates/shared/notice/TenantNotice'
import type { PublicPost, PublicPostList } from '@cms/types'
import type { PublicSection } from '@/lib/publicSite.types'

const sampleSection: PublicSection = {
  id: 'sec-notice-1',
  section_type: 'BOARD',
  label: '공지사항',
  display_order: 1,
  is_active: true,
  settings: [{ field_key: 'title', field_value: '센터 공지', value_type: 'STRING' }],
}

const samplePosts: PublicPostList = {
  has_posts: true,
  items: [
    {
      id: 'post-1',
      title: '시스템 점검 안내',
      published_at: '2026-12-20T09:00:00Z',
      is_pinned: true,
      has_attachments: true,
    },
    {
      id: 'post-2',
      title: '연말 휴무 공지',
      published_at: '2026-12-15T09:00:00Z',
      is_pinned: false,
      has_attachments: false,
    },
  ],
  total: 2,
  page: 1,
  size: 10,
}

const sampleDetail: PublicPost = {
  id: 'post-1',
  title: '시스템 점검 안내',
  published_at: '2026-12-20T09:00:00Z',
  is_pinned: true,
  body: [{ type: 'paragraph', text: '상세 본문 첫 번째 문단입니다.' }],
  fields: [],
  attachments: [{ id: 'att-1', name: 'schedule.pdf', url: '/files/schedule.pdf', size: 1024, content_type: 'application/pdf' }],
  prev_id: null,
  next_id: 'post-2',
}

describe('공통 공지사항 컴포넌트 (리스트·뷰·쓰기 세트)', () => {
  it.each([...noticeIds])('%s 리스트·뷰·쓰기 3종 화면 전환 및 CMS 데이터 연결', (variant) => {
    const hrefFor = (extra?: { id?: string; q?: string; p?: number; write?: boolean }) =>
      extra?.write ? '/myshop/notice/write' : extra?.id ? `/myshop/notice/${extra.id}` : '/myshop/notice'

    const { rerender, container } = render(
      <TenantNotice
        variant={variant}
        section={sampleSection}
        tenantSlug="myshop"
        editable={false}
        page={1}
        posts={samplePosts}
        hrefFor={hrefFor}
        canWrite
      />
    )

    expect(container.querySelector(`[data-tenant-notice="${variant}"][data-notice-screen="list"]`)).toBeTruthy()
    expect(screen.getByText('시스템 점검 안내').closest('a')).toHaveAttribute('href', '/myshop/notice/post-1')
    expect(screen.getByText('글쓰기').closest('a')).toHaveAttribute('href', '/myshop/notice/write')

    rerender(
      <TenantNotice
        variant={variant}
        section={sampleSection}
        tenantSlug="myshop"
        editable={false}
        page={1}
        detailId="post-1"
        postDetail={sampleDetail}
        hrefFor={hrefFor}
      />
    )
    expect(container.querySelector(`[data-notice-screen="view"]`)).toBeTruthy()
    expect(screen.getByText('상세 본문 첫 번째 문단입니다.')).toBeTruthy()
    expect(screen.getByText('schedule.pdf').closest('a')).toHaveAttribute('href', '/files/schedule.pdf')
    expect(screen.getByText('목록으로').closest('a')).toHaveAttribute('href', '/myshop/notice')

    rerender(
      <TenantNotice
        variant={variant}
        section={sampleSection}
        tenantSlug="myshop"
        editable={false}
        page={1}
        detailId="write"
        hrefFor={hrefFor}
      />
    )
    expect(container.querySelector(`[data-notice-screen="write"]`)).toBeTruthy()
    expect(screen.getByPlaceholderText('공지 제목을 입력하세요')).toBeTruthy()
  })

  it('쓰기 화면 유효성 검사 및 등록 콜백을 처리한다', () => {
    const onSubmitWrite = vi.fn()
    render(
      <Notice
        variant="NOTICE001"
        screen="write"
        items={[]}
        onSubmitWrite={onSubmitWrite}
      />
    )

    fireEvent.click(screen.getByText('등록하기'))
    expect(screen.getByRole('alert')).toHaveTextContent('제목을 입력해 주세요.')
    expect(onSubmitWrite).not.toHaveBeenCalled()

    fireEvent.change(screen.getByPlaceholderText('공지 제목을 입력하세요'), {
      target: { value: '신규 공지 제목' },
    })
    fireEvent.change(screen.getByPlaceholderText('안내할 내용을 입력하세요'), {
      target: { value: '신규 본문 내용' },
    })
    fireEvent.click(screen.getByText('등록하기'))
    expect(onSubmitWrite).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '신규 공지 제목',
        body: '신규 본문 내용',
      })
    )
  })

  it('검색 결과 없음 및 빈 목록 상태를 표시한다', () => {
    const { rerender } = render(<Notice variant="NOTICE002" screen="list" items={[]} keyword="없는검색어" />)
    expect(screen.getByText('검색 결과가 없습니다.')).toBeTruthy()

    rerender(<Notice variant="NOTICE003" screen="list" items={[]} emptyText="공지가 비어 있습니다." />)
    expect(screen.getByText('공지가 비어 있습니다.')).toBeTruthy()
  })
})
