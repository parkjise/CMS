import { describe, expect, it } from 'vitest'
import { copyDesign, pasteDesign } from '@/lib/designClip'
import { designKeyOf } from '@/hooks/useDesignKeyboard'
import { DESIGN_SHORTCUTS, keyLabel } from '@/lib/designShortcuts'
import type { SectionStyle } from '@/lib/styleSchema'

const style = {
  text: {
    title: {
      pc: { font: 'serif', size: 40, color: '#ff0000', bold: true, margin: { t: 8 }, radius: 6, w: 300, h: 80 },
      mobile: { size: 28, padding: { l: 4 }, w: 200 },
    },
    photo: { pc: { fit: 'contain', radius: 12, opacity: 80, w: 500, ratioLock: true } },
  },
  move: { title: { pc: { x: 10, y: 0 } } },
  link: { title: { kind: 'page', page: 'about' } },
} as unknown as SectionStyle

describe('디자인만 복사 · 붙이기 (T-407)', () => {
  it('복사는 모양만 — 크기(w · h) · 비율 고정 · 옮긴 거리 · 링크는 빼고, 바꾼 게 없으면 null', () => {
    const clip = copyDesign(style, 'title', 'text', '제목')!
    expect(clip.pc).toEqual({ font: 'serif', size: 40, color: '#ff0000', bold: true, margin: { t: 8 }, radius: 6 })
    expect(clip.mobile).toEqual({ size: 28, padding: { l: 4 } })
    expect(copyDesign(style, 'photo', 'image', '사진')!.pc).toEqual({ fit: 'contain', radius: 12, opacity: 80 })
    expect(copyDesign({}, 'title', 'text', '제목')).toBeNull()
  })

  it('붙이기 — 같은 종류는 다, 글 → 사진은 여백 · 모서리 같은 공통 값만, 나머지 값은 그대로', () => {
    const clip = copyDesign(style, 'title', 'text', '제목')!
    const target = { text: { sub: { pc: { size: 16, w: 120, italic: true } } } } as unknown as SectionStyle
    expect(pasteDesign(target, 'sub', 'text', clip)!.text!.sub).toEqual({
      pc: { size: 40, w: 120, italic: true, font: 'serif', color: '#ff0000', bold: true, margin: { t: 8 }, radius: 6 },
      mobile: { size: 28, padding: { l: 4 } },
    })
    expect(pasteDesign({}, 'img', 'image', clip)!.text!.img).toEqual({
      pc: { margin: { t: 8 }, radius: 6 },
      mobile: { padding: { l: 4 } },
    })
    // 글 모양만 있는 디자인은 사진에 붙일 게 없다
    const onlyText = copyDesign({ text: { a: { pc: { color: '#111111' } } } } as unknown as SectionStyle, 'a', 'text', 'a')!
    expect(pasteDesign({}, 'img', 'image', onlyText)).toBeNull()
    // 붙인 값은 복사본 — 고쳐도 원래 디자인이 바뀌지 않는다
    const pasted = pasteDesign({}, 'sub', 'text', clip)!
    ;(pasted.text!.sub.pc!.margin as { t: number }).t = 99
    expect(clip.pc.margin).toEqual({ t: 8 })
  })

  it('애니메이션 · 마우스 올렸을 때도 옮긴다 — 글 ↔ 사진 서로, 그것만 있어도 복사 (T-410)', () => {
    const fx = {
      anim: { title: { kind: 'enter', fx: 'pop', dur: 700 } },
      hover: { title: { lift: 6, scale: 102, shadow: true, darken: 8 } },
    } as unknown as SectionStyle
    const clip = copyDesign(fx, 'title', 'text', '제목')!
    expect(clip.pc).toEqual({})
    const pasted = pasteDesign({ hover: { other: { lift: 2, scale: 100, shadow: false, darken: 0 } } }, 'img', 'image', clip)!
    expect(pasted.anim).toEqual({ img: { kind: 'enter', fx: 'pop', dur: 700 } })
    expect(pasted.hover).toEqual({
      other: { lift: 2, scale: 100, shadow: false, darken: 0 },
      img: { lift: 6, scale: 102, shadow: true, darken: 8 },
    })
    expect(pasted.text).toBeUndefined()
    // 붙인 값은 복사본
    ;(pasted.hover!.img as { lift: number }).lift = 30
    expect(clip.hover!.lift).toBe(6)
  })

  it('단축키 — 맥 Option 글자(ç · √)도 자판 자리로, ⌘ / 는 모음', () => {
    const base = { metaKey: true, ctrlKey: false, shiftKey: false, altKey: true }
    expect(designKeyOf({ ...base, key: 'ç', code: 'KeyC' })).toBe('copyDesign')
    expect(designKeyOf({ ...base, key: '√', code: 'KeyV' })).toBe('pasteDesign')
    expect(designKeyOf({ ...base, altKey: false, key: 'c', code: 'KeyC' })).toBeNull()
    expect(designKeyOf({ ...base, altKey: false, key: '/', code: 'Slash' })).toBe('shortcuts')
    expect(keyLabel('⌘', false)).toBe('Ctrl')
    expect(keyLabel('⌥', false)).toBe('Alt')
    const all = DESIGN_SHORTCUTS.flatMap((g) => g.items.map((i) => i.label))
    expect(all).toEqual(expect.arrayContaining(['디자인만 복사', '디자인만 붙이기', '이 단축키 모음']))
  })
})
