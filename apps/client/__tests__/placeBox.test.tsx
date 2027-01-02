import { render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hostSelector, isPlaced, livePlaceCss, placeCss, placedMinHeight, placeFitX, readPlace } from '@/lib/placeBox'
import { PlacedLayer, fitPlaced } from '@/components/design/PlacedLayer'
import { splitPlaced } from '@/templates/CodeTemplateRenderer'
import type { ResolvedSection } from '@/templates/shared/contracts'

const PARENT = '11111111-1111-4111-8111-111111111111'
const CHILD = '22222222-2222-4222-8222-222222222222'
const OTHER = '33333333-3333-4333-8333-333333333333'
const MEDIA = '(max-width: 767px)'

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect

const resolved = (id: string, extra: Record<string, unknown> = {}): ResolvedSection => ({
  section: { id, section_type: 'CONTENT_BLOCK', label: id, display_order: 0, is_active: true, settings: [], ...extra },
  editable: true,
  sampleKeys: [],
})

describe('얹은 자리 읽기 (T-384b)', () => {
  it('PC 자리가 있어야 얹는다 — 범위 밖 · 소수 · 작은 폭은 버린다', () => {
    expect(readPlace({ place: { pc: { x: 600, y: 40, w: 240 } } })).toEqual({ pc: { x: 600, y: 40, w: 240 } })
    expect(readPlace({ place: { pc: { x: 1441, y: 0 } } })).toBeNull()
    expect(readPlace({ place: { pc: { x: 1.5, y: 0 } } })).toBeNull()
    expect(readPlace({ place: { mobile: { x: 0, y: 0 } } })).toBeNull()
    expect(readPlace({ place: { pc: { x: 0, y: 0, w: 4 } } })).toEqual({ pc: { x: 0, y: 0 } })
    expect(readPlace(null)).toBeNull()
  })

  it('상위가 이 페이지에 그려질 때만 얹는다', () => {
    const style = { place: { pc: { x: 0, y: 0 } } }
    const drawn = new Set([PARENT, CHILD])
    expect(isPlaced({ id: CHILD, parent_section_id: PARENT, style }, drawn)).toBe(true)
    expect(isPlaced({ id: CHILD, parent_section_id: OTHER, style }, drawn)).toBe(false)
    expect(isPlaced({ id: CHILD, parent_section_id: PARENT }, drawn)).toBe(false)
    expect(isPlaced({ id: CHILD, parent_section_id: CHILD, style }, drawn)).toBe(false)
  })

  it('차례대로 그릴 섹션과 얹을 요소로 나눈다 — 얹은 요소 위에 얹은 것은 차례대로', () => {
    const place = { place: { pc: { x: 0, y: 0 } } }
    const { sections, placed } = splitPlaced([
      resolved(PARENT),
      resolved(CHILD, { parent_section_id: PARENT, style: place }),
      resolved(OTHER, { parent_section_id: CHILD, style: place }),
    ])
    expect(placed.map((s) => s.section.id)).toEqual([CHILD])
    expect(sections.map((s) => s.section.id)).toEqual([PARENT, OTHER])
  })
})

describe('얹은 자리 CSS', () => {
  it('가로는 섹션 폭 비율, 세로는 px — 휴대폰 자동은 화면 폭 비율로 줄인다', () => {
    const css = placeCss(CHILD, PARENT, { pc: { x: 720, y: 40, w: 240 } }, MEDIA)
    expect(css).toContain(`${hostSelector(PARENT)}{position:relative}`)
    expect(css).toContain(`[data-placed="${CHILD}"]{position:absolute;left:50%;top:40px;width:240px;max-width:calc(100% - 32px);margin:0;z-index:2}`)
    expect(css).toContain(`@media ${MEDIA}{[data-placed="${CHILD}"]{position:absolute;left:50%;top:calc(100vw * 40 / 1440);width:240px`)
    expect(css).toContain('translate:var(--place-fit-x, 0px) 0')
  })

  it('휴대폰에서 따로 놓은 자리는 px 그대로, 폭이 없으면 내용만큼', () => {
    const css = placeCss(CHILD, PARENT, { pc: { x: 0, y: 0 }, mobile: { x: 20, y: 300, h: 48 } }, MEDIA)
    expect(css).toContain('width:max-content')
    expect(css).toContain('top:300px;width:max-content;max-width:calc(100% - 32px);height:48px;margin:0;z-index:2;left:20px')
  })

  it('id 형식이 아니면 CSS 를 만들지 않는다', () => {
    expect(placeCss('x"]{}', PARENT, { pc: { x: 0, y: 0 } }, MEDIA)).toBe('')
    expect(placeCss(CHILD, PARENT, null, MEDIA)).toBe('')
  })

  it('화면 맞춤 · 섹션 높이', () => {
    expect(placeFitX(300, 100, 390)).toBe(-26)
    expect(placeFitX(4, 100, 390)).toBe(12)
    expect(placeFitX(40, 500, 390)).toBe(-24)
    expect(placeFitX(40, 100, 390)).toBe(0)
    expect(placedMinHeight([120, 380.2])).toBe(397)
    expect(placedMinHeight([])).toBe(0)
    // 템플릿이 원래 더 높게 그린 섹션(루마 메인 비주얼 등)은 덮지 않는다 (T-384c)
    expect(placedMinHeight([120, 380.2], 900)).toBe(0)
    expect(placedMinHeight([120, 380.2], 300)).toBe(397)
  })
})

describe('PlacedLayer', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    document.getElementById('cms-placed-host')?.remove()
  })

  it('상위 섹션 상자 안에 넣고, 섹션 높이를 늘린다', async () => {
    document.body.innerHTML = `<section data-section-root="${PARENT}"></section>`
    const host = document.querySelector('section')!
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(rect(0, 100, 1440, 200))
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this === host ? rect(0, 100, 1440, 200) : rect(600, 400, 240, 50)
    })
    render(
      <PlacedLayer childId={CHILD} parentId={PARENT}>
        <h2>얹은 제목</h2>
      </PlacedLayer>,
    )
    await waitFor(() => expect(host.querySelector(`[data-placed="${CHILD}"] h2`)?.textContent).toBe('얹은 제목'))
    // 아래 끝 450 - 섹션 위 100 + 여백 16
    await waitFor(() =>
      expect(document.getElementById('cms-placed-host')?.textContent).toBe(`${hostSelector(PARENT)}{min-height:366px}`),
    )
    vi.restoreAllMocks()
  })

  it('상위 섹션이 없으면 그리지 않는다', () => {
    const { container } = render(
      <PlacedLayer childId={CHILD} parentId={PARENT}>
        <h2>얹은 제목</h2>
      </PlacedLayer>,
    )
    expect(container.innerHTML).toBe('')
    expect(document.body.textContent).not.toContain('얹은 제목')
  })

  it('휴대폰 폭에서 섹션 밖으로 나가면 안으로 당긴다', () => {
    const host = document.createElement('section')
    const box = document.createElement('div')
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(rect(0, 0, 390, 400))
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(rect(300, 10, 100, 30))
    fitPlaced(box, host, 390)
    expect(box.style.getPropertyValue('--place-fit-x')).toBe('-26px')
    fitPlaced(box, host, 1440)
    expect(box.style.getPropertyValue('--place-fit-x')).toBe('')
  })
})

describe('판 바로 보기 자리 (T-416 H2)', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })
  const style = { place: { pc: { x: 426, y: 409, w: 240 } } }

  it('상자가 붙기 전에도 서버 스타일 태그의 상위 섹션으로 자리 CSS 를 만든다', () => {
    // 판이 막 열렸을 때 — 상자(data-placed)는 아직 없고 스타일 태그만 있다
    const tag = document.createElement('style')
    tag.setAttribute('data-section-style', CHILD)
    tag.setAttribute('data-placed-parent', PARENT)
    document.body.appendChild(tag)
    expect(livePlaceCss(document, CHILD, style)).toBe(placeCss(CHILD, PARENT, readPlace(style), MEDIA))
    expect(livePlaceCss(document, CHILD, style)).toContain('top:409px')
  })

  it('얹은 요소가 아니면 빈 값', () => {
    const tag = document.createElement('style')
    tag.setAttribute('data-section-style', OTHER)
    document.body.appendChild(tag)
    expect(livePlaceCss(document, OTHER, style)).toBe('')
  })
})
