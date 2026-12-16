import { resolve } from 'node:path'
import { compile } from 'sass'
import { describe, expect, it } from 'vitest'

/**
 * 편집 · 미리보기 띠 아래로 템플릿 헤더가 내려온다 (T-328)
 * 띠는 높이를 --preview-bar-h 로 알린다. 화면 위에 붙는 헤더가 이 값을 쓰지 않으면 띠와 겹친다.
 */
const headerTops = (key: string, selector: RegExp) => {
  const css = compile(resolve(__dirname, '..', 'templates', key, 'styles', 'index.scss'), {
    style: 'expanded',
  }).css
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, sel]) => sel.split(',').some((s) => selector.test(s.trim())))
    .flatMap(([, , body]) => [...body.matchAll(/(?:^|;|\s)top:\s*([^;]+);/g)].map((m) => m[1].trim()))
}

describe('템플릿 헤더가 편집 띠 아래로 (T-328)', () => {
  it.each([
    ['dyna', /(^|\s)\.header(--scrolled)?$/],
    ['oliva', /(^|\s)\.oliva-header$/],
    ['luma', /(^|\s)\.luma-header$/],
  ])('%s 헤더의 top 은 모두 --preview-bar-h 를 더한다', (key, selector) => {
    const tops = headerTops(key, selector)
    expect(tops.length).toBeGreaterThan(0)
    expect(tops.filter((t) => !t.includes('--preview-bar-h'))).toEqual([])
  })
})
