/**
 * 스크롤 장면 · 페이지 전체 움직임 (T-415, 스튜디오 기획 16.5)
 */
import { describe, expect, it } from 'vitest'
import {
  countParts,
  countText,
  pageMotionAttr,
  pageMotionOf,
  parseSceneMark,
  readMotion,
  readSceneScroll,
  readScene,
  sceneCss,
  sceneMark,
  shownScene,
  smoothLerp,
  storedMotion,
  storedScene,
} from '@/lib/scrollScene'
import { findMotion, runScenes, sceneSignature, topSections } from '@/lib/sceneRunner'
import { sectionStyleCss } from '@/lib/widgetStyle'

const ID = '7f1c2a3b-0000-4000-8000-000000000001'

describe('섹션 장면 값', () => {
  it('서버와 같이 안 쓰는 값은 빼고 처음 값을 채운다', () => {
    expect(storedScene(readScene({ kind: 'pin' })!)).toEqual({ kind: 'pin', len: 2 })
    expect(storedScene(readScene({ kind: 'horizontal', len: 4, to: '#000' })!)).toEqual({
      kind: 'horizontal',
      len: 4,
    })
    expect(storedScene(readScene({ kind: 'bgchange', len: 3 })!)).toEqual({
      kind: 'bgchange',
      to: '#0f172a',
    })
    expect(storedScene(readScene({ kind: 'zoomout', mobile: true })!)).toEqual({
      kind: 'zoomout',
      len: 2,
      mobile: true,
    })
    expect(readScene({ kind: 'pin', len: 9 })!.len).toBe(5)
    expect(readScene({ kind: 'spin' })).toBeNull()
    expect(readScene(null)).toBeNull()
    expect(readScene({ kind: 'bgchange', to: 'red;x' })!.to).toBe('#0f172a')
  })

  it('표시는 섹션 맨 바깥에만 — 읽으면 같은 장면', () => {
    const scene = readScene({ kind: 'bgchange', to: '#112233' })!
    expect(parseSceneMark(`"${sceneMark(scene)}"`)).toEqual(scene)
    expect(parseSceneMark('"pin 9 0 #000000"')).toBeNull()
    expect(parseSceneMark('')).toBeNull()
    expect(sceneCss(ID, { kind: 'reveal' }, '.root')).toBe(
      '.root{--cms-scene:"reveal 2 0 #0f172a"}'
    )
    expect(sceneCss('bad id', { kind: 'reveal' }, '.root')).toBe('')
    expect(sceneCss(ID, { kind: 'nope' }, '.root')).toBe('')
    const css = sectionStyleCss(ID, { scene: { kind: 'pin', len: 3 } }, 'code')
    expect(css).toContain(`[data-section-root="${ID}"]`)
    expect(css).toContain('--cms-scene:"pin 3 0 #0f172a"')
  })

  it('휴대폰은 고정형을 서서히 나타나기로 — 휴대폰도 켜면 그대로', () => {
    const pin = readScene({ kind: 'pin' })!
    expect(shownScene(pin, false)).toBe('pin')
    expect(shownScene(pin, true)).toBe('fade')
    expect(shownScene({ ...pin, mobile: true }, true)).toBe('pin')
    expect(shownScene(readScene({ kind: 'horizontal' })!, true)).toBe('fade')
    expect(shownScene(readScene({ kind: 'reveal' })!, true)).toBe('reveal')
    expect(shownScene(readScene({ kind: 'count' })!, true)).toBe('count')
  })
})

describe('페이지 전체 움직임 값', () => {
  it('꺼진 값 · 안 쓰는 값은 빼고, 모르는 값은 꺼짐', () => {
    const m = readMotion({ smooth: true, progress: false, pcolor: '#000000', trans: 'spin' })
    expect(storedMotion(m)).toEqual({ smooth: true, smoothAmt: 50 })
    expect(storedMotion(readMotion({ progress: true, trans: 'stack', snap: true }))).toEqual({
      snap: true,
      progress: true,
      pcolor: '#2563eb',
      trans: 'stack',
    })
    expect(storedMotion(readMotion(null))).toEqual({})
  })

  it('페이지 루트 표시 — 움직임이 없으면 달지 않는다', () => {
    const pages = [
      { page_key: 'home', motion: { trans: 'fade' } },
      { page_key: 'about', motion: {} },
    ]
    expect(pageMotionAttr(pageMotionOf(pages, 'home'))).toBe('{"trans":"fade"}')
    expect(pageMotionAttr(pageMotionOf(pages, 'about'))).toBeUndefined()
    expect(pageMotionAttr(pageMotionOf(undefined, 'home'))).toBeUndefined()
  })

  it('부드러운 스크롤 세기', () => {
    expect(smoothLerp(10)).toBe(0.2)
    expect(smoothLerp(100)).toBe(0.04)
    expect(smoothLerp(50)).toBeGreaterThan(0.04)
  })
})

describe('숫자가 올라가기', () => {
  it('앞 · 뒤 글과 쉼표 · 소수점을 지킨다', () => {
    const p = countParts('누적 1,200+ 명')!
    expect(p).toMatchObject({ before: '누적 ', value: 1200, after: '+ 명', comma: true })
    expect(countText(p, 0)).toBe('누적 0+ 명')
    expect(countText(p, 0.5)).toBe('누적 600+ 명')
    expect(countText(p, 1)).toBe('누적 1,200+ 명')
    const d = countParts('4.8점')!
    expect(countText(d, 1)).toBe('4.8점')
    expect(countText(d, 0.5)).toBe('2.4점')
    expect(countParts('숫자 없음')).toBeNull()
    expect(countParts('0개')).toBeNull()
  })
})

describe('움직임 걸기', () => {
  it('페이지 표시 읽기 · 맨 위 단계 섹션', () => {
    document.body.innerHTML = `
      <div data-template="dyna" data-page-motion='{"snap":true,"trans":"scale"}'>
        <section data-section-root="a"><div data-section-root="a-in"></div></section>
        <section data-section-root="b"></section>
        <div data-placed="c" data-placed-parent="b"><div data-section-root="c"></div></div>
      </div>`
    expect(findMotion(document)).toMatchObject({ snap: true, trans: 'scale', smooth: false })
    expect(topSections(document).map((el) => el.getAttribute('data-section-root'))).toEqual([
      'a',
      'b',
    ])
    document.body.innerHTML = `<div data-page-motion="{bad"></div>`
    expect(findMotion(document).trans).toBe('none')
  })

  it('장면도 페이지 움직임도 없으면 도구를 불러오지 않는다', () => {
    const none = readMotion(null)
    expect(sceneSignature([], none, false)).toBe('')
    const stop = runScenes(document, [], none)
    expect(typeof stop).toBe('function')
    stop()
    const sig = sceneSignature([], readMotion({ progress: true }), false)
    expect(sig).not.toBe('')
    expect(sceneSignature([], readMotion({ progress: true }), true)).not.toBe(sig)
  })
})

describe('스튜디오 편집기 미리 보기 (T-415b)', () => {
  it('관리자가 보낸 스크롤 위치만 읽는다', () => {
    expect(readSceneScroll({ type: 'cms-scene-scroll', p: 0.25 })).toBe(0.25)
    expect(readSceneScroll({ type: 'cms-scene-scroll', p: 3 })).toBe(1)
    expect(readSceneScroll({ type: 'cms-scene-scroll', p: 'x' })).toBeNull()
    expect(readSceneScroll({ type: 'other', p: 0.5 })).toBeNull()
    expect(readSceneScroll(null)).toBeNull()
  })
})
