import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compile } from 'sass'
import { describe, expect, it } from 'vitest'
import { dynaManifest } from '@/templates/dyna/manifest'

/**
 * 다이나 기업형 목업 적용 — 공통 · 홈 (T-314a)
 * 목업 docs/mockups/design-templates/dyna (DYNATECH · 파랑 #0064ff · Archivo)
 */
const dir = resolve(__dirname, '..', 'templates', 'dyna')
const css = compile(resolve(dir, 'styles', 'index.scss'), { style: 'expanded' }).css
const template = readFileSync(resolve(dir, 'Template.tsx'), 'utf8')

describe('다이나 기업형 디자인 (T-314a)', () => {
  it('색 · 글꼴 · 모서리 토큰이 목업 값이다', () => {
    expect(css).toContain('--color-primary: #0064ff;')
    expect(css).toContain('--color-secondary: #f0f5fa;')
    expect(css).toContain('--spacing-container: 1400px;')
    expect(css).toMatch(/--font-body: "?'?Archivo/)
    // 매니페스트(관리자 디자인 기본값)도 같은 색
    expect(dynaManifest.css_variables.primary).toBe('#0064ff')
    expect(dynaManifest.css_variables.font_body).toContain('Archivo')
  })

  it('영문 디스플레이 서체는 Typekit 대신 Archivo', () => {
    expect(css).not.toContain('the-seasons')
    expect(template).not.toContain('typekit')
    expect(template).toContain('family=Archivo')
    // 한글 Pretendard 는 글자 범위별로 나눈 파일 (화면에 쓴 글자 묶음만 받는다)
    expect(template).toContain("import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'")
  })

  it('헤더 드롭다운 · 전체 메뉴 스타일이 있다', () => {
    expect(css).toContain('.header__sub-menu')
    expect(css).toContain('.all-menu--open')
    expect(css).toContain('.all-menu__card--brand')
    // 언어 선택은 다국어 기능이 없어 뺐다
    expect(css).not.toContain('header__lang')
  })

  it('넓은 화면에서 서브 탭은 헤더 아래에 붙는다', () => {
    expect(css).toMatch(/\.sub-nav\s*\{\s*position: sticky;\s*top: 80px;/)
  })
})
