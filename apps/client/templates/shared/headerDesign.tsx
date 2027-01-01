import type { ReactNode } from 'react'
import type { FloatingLayout, HeaderStyle } from '@cms/types'
import HeaderNotice from './HeaderNotice'
import { dockCss, footerCss, footerSupports, readDockStyle, readFooterStyle } from './footerStyle'
import {
  headerCss,
  headerHidden,
  headerSupports,
  noticeHref,
  readHeaderStyle,
  type HeaderTemplate,
} from './headerStyle'

export interface HeaderDesign {
  style: HeaderStyle | null
  /** 이 페이지에서 헤더를 그리지 않는다 */
  hidden: boolean
  /** 본문 맨 앞에 둘 <style> — 없으면 null */
  css: ReactNode
  /** 위 안내 띠 — 없으면 null */
  notice: ReactNode
  /** 헤더 뿌리에 다는 표시 */
  attrs: Record<string, string>
}

interface Options {
  pageKey: string | undefined
  /** 이 페이지 첫 블록이 메인 비주얼 (겹치기가 되는 페이지) */
  visual?: boolean
  /** 템플릿 모양 '위 안내 띠'(영업시간 · 전화)가 헤더 안에 있다 — 높이에 더한다 */
  bar?: boolean
  toPage: (key: string) => string | undefined
}

/** 템플릿이 헤더 디자인(T-413a)을 그릴 때 한 번 부른다 */
export function headerDesign(
  layout: FloatingLayout | null | undefined,
  tpl: HeaderTemplate,
  { pageKey, visual = false, bar = false, toPage }: Options
): HeaderDesign {
  const style = readHeaderStyle(layout)
  const hidden = headerHidden(style, pageKey)
  const text = style?.notice?.text ? style.notice : null
  const css = headerCss(style, tpl, { visual, hidden, notice: Boolean(text) || bar })
  return {
    style,
    hidden,
    css: css ? <style data-header-css="">{css}</style> : null,
    notice:
      text && !hidden ? <HeaderNotice notice={text} href={noticeHref(text.href, toPage)} /> : null,
    attrs: { 'data-header-style': '', 'data-header-supports': headerSupports(tpl) },
  }
}

export interface FooterDesign {
  /** 푸터 · 떠 있는 버튼 묶음 <style> — 없으면 null */
  css: ReactNode
  /** 푸터 뿌리에 다는 표시 */
  attrs: Record<string, string>
}

/** 푸터 · 떠 있는 버튼 묶음 디자인 (T-413b) — 템플릿이 한 번 부른다 */
export function footerDesign(
  layout: FloatingLayout | null | undefined,
  tpl: HeaderTemplate
): FooterDesign {
  const css = footerCss(readFooterStyle(layout), tpl) + dockCss(readDockStyle(layout), tpl)
  return {
    css: css ? <style data-footer-css="">{css}</style> : null,
    attrs: { 'data-footer-style': '', 'data-footer-supports': footerSupports(tpl) },
  }
}
