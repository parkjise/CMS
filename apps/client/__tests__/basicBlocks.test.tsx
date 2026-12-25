import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { PublicSection } from '@/lib/publicSite.types'
import { nearestRatio, pick, radiusOf, sizeAfterDrag } from '@/lib/basicBlock'
import { designMessage } from '@/lib/designBridge'
import { CommonBlock } from '@/templates/shared/common/CommonBlock'
import { BasicHandles, handleTarget } from '@/components/design/BasicHandles'

// 기본 블록 버튼 · 구분선 · 이미지 (T-378c, 스튜디오 기획 4장)

afterEach(cleanup)

const section = (settings: Record<string, string>, id = 's-basic'): PublicSection =>
  ({
    id,
    section_type: 'CONTENT_BLOCK',
    label: '기본',
    display_order: 0,
    is_active: true,
    page_key: 'about',
    settings: Object.entries(settings).map(([field_key, field_value]) => ({
      field_key,
      field_value,
      value_type: 'STRING',
    })),
  }) as unknown as PublicSection

const draw = (settings: Record<string, string>, editable = false) =>
  render(
    <div data-template="">
      <div data-section-root="s-basic">
        <CommonBlock section={section(settings)} editable={editable} tenantSlug="demo" />
      </div>
    </div>
  )

describe('기본 블록 그리기', () => {
  it('버튼 — 크기 · 폭 · 모양, 모르는 값은 처음 값으로', () => {
    const { container } = draw({
      layout: 'common-button',
      button_label: '상담 신청',
      button_url: 'tel:0212345678',
      button_size: 'xl',
      button_width: 'full',
      button_shape: 'outline',
    })
    const row = container.querySelector('[data-basic-button]')!
    expect(row).toHaveAttribute('data-size', 'xl')
    expect(row).toHaveAttribute('data-width', 'full')
    const link = screen.getByRole('link', { name: '상담 신청' })
    expect(link).toHaveAttribute('href', 'tel:0212345678')
    // 테두리 모양 — 보조 버튼 모양
    expect(link.className).toContain('cb-button--secondary')
    cleanup()
    const again = draw({
      layout: 'common-button',
      button_label: '보기',
      button_url: '/',
      button_size: 'huge',
    })
    expect(again.container.querySelector('[data-basic-button]')).toHaveAttribute('data-size', 'md')
    expect(screen.getByRole('link', { name: '보기' }).className).toContain('cb-button--primary')
  })

  it('구분선 — 두께 · 길이', () => {
    const { container } = draw({
      layout: 'common-divider',
      divider_weight: 'thick',
      divider_length: 'short',
    })
    const hr = container.querySelector('hr.cb-divider')!
    expect(hr).toHaveAttribute('data-weight', 'thick')
    expect(hr).toHaveAttribute('data-length', 'short')
  })

  it('이미지 — 비율 · 폭 · 보일 부분 · 모서리 · 설명, 스튜디오가 사진 칸으로 고른다', () => {
    const { container } = draw({
      layout: 'common-image',
      image_url: 'https://img.test/a.webp',
      image_alt: '진료실',
      caption: '넓은 진료실',
      photo_ratio: '16:9',
      photo_width: 'small',
      photo_focus: 'top',
      photo_radius: '24',
    })
    const frame = container.querySelector<HTMLElement>('[data-basic-image]')!
    expect(frame).toHaveAttribute('data-ratio', '16:9')
    expect(frame).toHaveAttribute('data-focus', 'top')
    expect(frame).toHaveAttribute('data-field', 'image_url')
    expect(frame).toHaveAttribute('data-editable', 'image')
    expect(frame.style.borderRadius).toBe('24px')
    expect(container.querySelector('figure')).toHaveAttribute('data-width', 'small')
    expect(screen.getByRole('img', { name: '진료실' })).toBeInTheDocument()
    expect(screen.getByText('넓은 진료실')).toBeInTheDocument()
  })

  it('사진 없는 이미지 — 방문자에게는 빈 틀만, 설명 칸도 없다', () => {
    const { container } = draw({ layout: 'common-image', image_url: '', caption: '' })
    expect(container.querySelector('.cb-image__frame.is-empty')).not.toBeNull()
    expect(screen.queryByText('사진을 넣어 주세요')).toBeNull()
    expect(container.querySelector('figcaption')).toBeNull()
  })
})

describe('기본 블록 도우미', () => {
  it('가까운 비율 · 끈 거리만큼 크기 · 모서리 범위', () => {
    expect(nearestRatio(1600, 900)).toBe('16:9')
    expect(nearestRatio(400, 400)).toBe('1:1')
    expect(nearestRatio(300, 420)).toBe('3:4')
    expect(nearestRatio(400, 310)).toBe('4:3')
    expect(nearestRatio(0, 10)).toBe('4:3')
    expect(sizeAfterDrag('md', 45)).toBe('lg')
    expect(sizeAfterDrag('md', 200)).toBe('xl')
    expect(sizeAfterDrag('md', -45)).toBe('sm')
    expect(sizeAfterDrag('sm', -500)).toBe('sm')
    expect(sizeAfterDrag('md', 20)).toBe('md')
    expect(radiusOf('99')).toBe(40)
    expect(radiusOf('x')).toBe(0)
    expect(pick(['a', 'b'] as const, 'c', 'a')).toBe('a')
  })
})

describe('캔버스 손잡이 (T-378c)', () => {
  const rect = (el: Element, box: { top: number; left: number; width: number; height: number }) =>
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
      ...box,
      right: box.left + box.width,
      bottom: box.top + box.height,
      x: box.left,
      y: box.top,
      toJSON: () => ({}),
    } as DOMRect)

  it('버튼 — 오른쪽 손잡이를 끌면 한 단계씩 미리 바뀌고, 놓으면 칸 값을 보낸다', () => {
    const { container } = draw({
      layout: 'common-button',
      button_label: '보기',
      button_url: '/',
      button_size: 'md',
    })
    const row = container.querySelector<HTMLElement>('[data-basic-button]')!
    rect(row.querySelector('.cb-button')!, { top: 100, left: 100, width: 120, height: 48 })
    expect(handleTarget(document, 's-basic')?.kind).toBe('button')
    const post = vi.fn()
    render(<BasicHandles sectionId="s-basic" post={post} />)
    const handle = screen.getByRole('button', { name: /버튼 크기 바꾸기/ })
    fireEvent.pointerDown(handle, { clientX: 224, clientY: 124, pointerId: 1 })
    fireEvent.pointerMove(handle, { clientX: 270, clientY: 124, pointerId: 1 })
    expect(row).toHaveAttribute('data-size', 'lg')
    expect(screen.getByRole('status')).toHaveTextContent('크게')
    fireEvent.pointerUp(handle, { clientX: 270, clientY: 124, pointerId: 1 })
    expect(post).toHaveBeenCalledWith(
      designMessage('setting', 's-basic', 'button_size', { value: 'lg' })
    )
  })

  it('이미지 — 아래 손잡이를 끌면 가까운 비율, 그대로 놓으면 보내지 않는다', () => {
    const { container } = draw({
      layout: 'common-image',
      image_url: 'https://img.test/a.webp',
      photo_ratio: '4:3',
    })
    const frame = container.querySelector<HTMLElement>('[data-basic-image]')!
    rect(frame, { top: 0, left: 0, width: 400, height: 300 })
    const post = vi.fn()
    render(<BasicHandles sectionId="s-basic" post={post} />)
    const handle = screen.getByRole('button', { name: /사진 비율 바꾸기/ })
    fireEvent.pointerDown(handle, { clientX: 200, clientY: 304, pointerId: 1 })
    fireEvent.pointerUp(handle, { clientX: 200, clientY: 306, pointerId: 1 })
    expect(post).not.toHaveBeenCalled()
    fireEvent.pointerDown(handle, { clientX: 200, clientY: 304, pointerId: 1 })
    fireEvent.pointerMove(handle, { clientX: 200, clientY: 404, pointerId: 1 })
    expect(frame).toHaveAttribute('data-ratio', '1:1')
    fireEvent.pointerUp(handle, { clientX: 200, clientY: 404, pointerId: 1 })
    expect(post).toHaveBeenCalledWith(
      designMessage('setting', 's-basic', 'photo_ratio', { value: '1:1' })
    )
  })

  it('기본 블록이 아니면 손잡이가 없다', () => {
    draw({ layout: 'common-heading', title: '제목' })
    expect(handleTarget(document, 's-basic')).toBeNull()
    render(<BasicHandles sectionId="s-basic" post={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /바꾸기/ })).toBeNull()
  })
})

describe('공통 블록 섹션 표시 (T-378c)', () => {
  it('맨 바깥에 data-section-root — 캔버스가 고르고 삽입선을 단다', () => {
    const { container } = render(
      <CommonBlock section={section({ layout: 'common-heading', title: '제목' }, 's-x')} editable={false} tenantSlug="demo" />,
    )
    expect(container.querySelector('[data-common-block]')).toHaveAttribute('data-section-root', 's-x')
  })
})
