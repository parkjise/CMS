import { resolve } from 'node:path'
import { compile } from 'sass'
import { describe, expect, it } from 'vitest'

/**
 * 루마 메가메뉴가 헤더에 딱 붙는다 (T-325)
 * 헤더에 backdrop-filter 가 걸리면 헤더가 position: fixed 메가메뉴의 기준이 되어,
 * top 에 더한 미리보기 띠 높이(--preview-bar-h)만큼 메뉴가 아래로 떠 보였다.
 */
const dir = resolve(__dirname, '..', 'templates', 'luma')
const css = compile(resolve(dir, 'styles', 'index.scss'), { style: 'expanded' }).css

/** 선택자 → 선언 블록 (중첩 없는 expanded 출력 기준) */
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
  sel: sel.trim(),
  body,
}))

describe('루마 헤더 메가메뉴 위치 (T-325)', () => {
  it('헤더 자체에는 backdrop-filter 가 없다 — 고정 메뉴 기준이 화면으로 남는다', () => {
    const offenders = rules.filter(
      (r) =>
        r.sel.split(',').some((s) => /\.luma-header(\.|:hover|\s*$)/.test(s.trim()) && !s.includes('::')) &&
        /backdrop-filter/.test(r.body),
    )
    expect(offenders.map((r) => r.sel)).toEqual([])
  })

  it('흐림 효과는 헤더 가상 요소에서 유지된다', () => {
    const blur = rules.find((r) => r.sel.includes('.luma-header:hover::before'))
    expect(blur?.body).toMatch(/backdrop-filter: blur\(14px\)/)
  })

  it('메가메뉴는 화면 기준 헤더 아래(미리보기 띠 + 헤더 높이)에 놓인다', () => {
    const wrap = rules.find((r) => r.sel.endsWith(' .luma-depth2-wrap') && r.sel.split(',').length === 1)
    expect(wrap?.body).toMatch(/position: fixed/)
    expect(wrap?.body).toMatch(/top: calc\(var\(--header-h\) \+ var\(--preview-bar-h, 0px\)\)/)
  })
})
