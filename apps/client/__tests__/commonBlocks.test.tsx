import { readFileSync } from 'fs'
import { resolve } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { PublicSection } from '@/lib/publicSite.types'
import { CommonBlock } from '@/templates/shared/common/CommonBlock'
import {
  DEFAULT_COMMON_STYLE,
  commonStyleCss,
  commonStyleOf,
  contrastRatio,
} from '@/templates/shared/common/commonStyle'
import { COMMON_LAYOUTS, isCommonLayout } from '@/templates/shared/common/layouts'
import { dynaManifest } from '@/templates/dyna/manifest'
import { lumaManifest } from '@/templates/luma/manifest'
import { olivaManifest } from '@/templates/oliva/manifest'

afterEach(cleanup)

const section = (settings: Record<string, string>): PublicSection =>
  ({
    id: 's-1',
    section_type: 'CONTENT_BLOCK',
    label: '공통',
    display_order: 0,
    is_active: true,
    page_key: 'about',
    settings: Object.entries(settings).map(([field_key, field_value]) => ({
      field_key,
      field_value,
      value_type: 'STRING',
    })),
  }) as unknown as PublicSection

const draw = (settings: Record<string, string>) =>
  render(<CommonBlock section={section(settings)} editable={false} tenantSlug="demo" />)

const BODY = JSON.stringify([
  {
    type: 'paragraph',
    content: [
      { type: 'text', text: '첫 문단 ' },
      { type: 'text', text: '굵게', marks: [{ type: 'bold' }] },
    ],
  },
  {
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: '안내 링크',
        marks: [{ type: 'link', attrs: { href: 'https://example.com', target: '_blank' } }],
      },
    ],
  },
  { type: 'paragraph', content: [{ type: 'text', text: '셋째 문단' }] },
])

describe('공통 블록 (T-356)', () => {
  it('배치 이름은 common- 으로 시작하고 그 밖은 그리지 않는다', () => {
    expect(COMMON_LAYOUTS.slice(0, 4)).toEqual(['common-heading', 'common-richtext', 'common-media', 'common-button'])
    expect(COMMON_LAYOUTS.every((l) => l.startsWith('common-'))).toBe(true)
    expect(isCommonLayout('corp-cards')).toBe(false)
    const { container } = draw({ layout: 'corp-cards', title: '전용 블록' })
    expect(container.innerHTML).toBe('')
  })

  it('제목 블록 — 작은 제목 · 제목(h2) · 부제목, 가운데 정렬', () => {
    const { container } = draw({
      layout: 'common-heading',
      eyebrow: 'ABOUT',
      title: '우리 회사를 소개합니다',
      subtitle: '30년 동안 쌓은 기술',
      align: 'center',
    })
    expect(screen.getByRole('heading', { level: 2, name: '우리 회사를 소개합니다' })).toBeInTheDocument()
    expect(screen.getByText('ABOUT')).toBeInTheDocument()
    expect(container.querySelector('.cb')).toHaveClass('cb--align-center')
  })

  it('서식 본문 — 문단 순서 · 강조 · 링크 · 새 창을 그대로', () => {
    const { container } = draw({ layout: 'common-richtext', title: '안내', body: BODY })
    const paragraphs = [...container.querySelectorAll('.cb-body p')].map((p) => p.textContent)
    expect(paragraphs).toEqual(['첫 문단 굵게', '안내 링크', '셋째 문단'])
    expect(container.querySelector('.cb-body strong')?.textContent).toBe('굵게')
    const link = screen.getByRole('link', { name: /안내 링크/ })
    expect(link).toHaveAttribute('href', 'https://example.com')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('사진과 글 — 대체 텍스트 · 사진 위치 · 버튼(새 창 안내)', () => {
    const { container } = draw({
      layout: 'common-media',
      image_url: '/uploads/factory.webp',
      image_alt: '송도 공장 전경',
      image_side: 'right',
      title: '스마트 공장',
      body: BODY,
      button_label: '자세히 보기',
      button_url: 'https://example.com/factory',
      button_new_window: 'true',
    })
    expect(screen.getByAltText('송도 공장 전경')).toBeInTheDocument()
    expect(container.querySelector('.cb-media')).toHaveClass('cb-media--reverse')
    const button = screen.getByRole('link', { name: /자세히 보기/ })
    expect(button).toHaveAttribute('target', '_blank')
    expect(button).toHaveAttribute('rel', 'noopener noreferrer')
    expect(button.textContent).toContain('(새 창)')
  })

  it('사진과 글 — 콘텐츠 연결로 받은 글자 본문은 빈 줄마다 문단, 회사명 · 이름 서명 줄 (T-367)', () => {
    const { container } = draw({
      layout: 'common-media',
      title: '대표 인사말',
      body: '첫 문단입니다.\n\n둘째 문단\n이어지는 줄',
      company: '다이나 주식회사',
      signer: '홍길동',
    })
    const paragraphs = [...container.querySelectorAll('.cb-body p')].map((p) => p.textContent)
    expect(paragraphs).toEqual(['첫 문단입니다.', '둘째 문단\n이어지는 줄'])
    expect(container.querySelector('.cb-byline')?.textContent).toBe('다이나 주식회사홍길동')
  })

  it('버튼 블록 — 안전한 주소만, 키보드로 갈 수 있는 링크', () => {
    draw({
      layout: 'common-button',
      button_label: '문의하기',
      button_url: '/inquiry',
      secondary_label: '위험',
      secondary_url: 'javascript:alert(1)',
    })
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute('href', '/inquiry')
    expect(links[0]).not.toHaveAttribute('target')
    expect(links[0].tabIndex).toBe(0)
  })
})

describe('템플릿 공통 스타일 (T-356)', () => {
  const manifests = [dynaManifest, olivaManifest, lumaManifest]

  it.each(manifests.map((m) => [m.key, m]))('%s — 글자 · 버튼 대비 4.5:1 이상', (_key, manifest) => {
    const style = commonStyleOf(manifest)
    expect(contrastRatio(style.text, style.background)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(style.on_primary, style.primary)).toBeGreaterThanOrEqual(4.5)
    // 보조 버튼 글자(강조색) · 흐린 글자(큰 글씨 부제목)는 3:1 이상
    expect(contrastRatio(style.primary, style.background)).toBeGreaterThanOrEqual(3)
    expect(contrastRatio(style.text_muted, style.background)).toBeGreaterThanOrEqual(3)
  })

  it('색 · 글꼴은 템플릿 토큰을 먼저 따르고, 빠진 값은 CMS 기본', () => {
    const css = commonStyleCss('dyna', commonStyleOf(dynaManifest))
    expect(css.startsWith("[data-template='dyna'] {")).toBe(true)
    expect(css).toContain('--cb-primary: var(--color-primary, #0064ff);')
    expect(css).toContain('--cb-content-width: 1200px;')
    expect(css).toContain(`--cb-button-weight: ${DEFAULT_COMMON_STYLE.button_weight};`)
    expect(css).toContain('--cb-columns: 3;')
  })

  it('CSS 에 넣을 수 없는 값은 기본값으로', () => {
    const css = commonStyleCss('x', { content_width: '100px; } body { display: none' })
    expect(css).toContain(`--cb-content-width: ${DEFAULT_COMMON_STYLE.content_width};`)
    expect(css).not.toContain('display: none')
  })

  it('공통 블록 스타일은 --cb 변수만 쓰고 초점 · 줄바꿈 · 넘침을 막는다', () => {
    const scss = readFileSync(resolve(__dirname, '../templates/shared/common/common.scss'), 'utf8')
    const used = [...scss.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1])
    expect(used.length).toBeGreaterThan(0)
    expect(used.every((name) => name.startsWith('--cb-'))).toBe(true)
    expect(scss).toContain(':focus-visible')
    expect(scss).toContain('word-break: keep-all')
    expect(scss).toContain('overflow-wrap: anywhere')
    expect(scss).toMatch(/img,\s*video,\s*iframe,\s*table \{\s*max-width: 100%;/)
  })
})
