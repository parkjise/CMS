import { test, expect } from '@playwright/test'
import { compile } from 'sass'
import { resolve } from 'node:path'

const LONG_BRAND = '아주긴상호명으로등록된우리동네가족건강의원'
const css = compile(resolve(__dirname, '../templates/dyna/styles/index.scss')).css
// 실제 템플릿 SCSS + Tailwind preflight에 해당하는 기본 리셋. React 동작은 단위 시험에서 확인한다.
const reset =
  '*{box-sizing:border-box}body,h1,ul{margin:0;padding:0}ul{list-style:none}a{color:inherit;text-decoration:none}button{font:inherit}body{font-family:Arial,sans-serif}'
// 헤더 오른쪽 아이콘 (T-314a) — 회원 기능이 켜져 있으면 회원 아이콘 + 전체 메뉴, 꺼져 있으면 전체 메뉴만
const accounts = {
  guest: '<a class="header__action-btn header__action-btn--user" href="/demo/member/login" aria-label="로그인"><i class="ri-user-line"></i></a>',
  member: '<a class="header__action-btn header__action-btn--user" href="/demo/member/mypage" aria-label="마이페이지"><i class="ri-user-line"></i></a>',
  off: '',
}
interface FixtureOptions {
  account: keyof typeof accounts
  logo: boolean
  brand?: string
  collapsed?: boolean
}
// CSS 레이아웃 픽스처: 제품의 Header 마크업/클래스에 대응하며 실제 앱/로그인 요청은 실행하지 않는다.
const fixture = ({ account, logo, brand = LONG_BRAND, collapsed = false }: FixtureOptions) => {
  const image = logo
    ? '<img class="header__logo-image" width="26" height="30" alt="" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2226%22 height=%2230%22%3E%3Crect width=%2226%22 height=%2230%22 fill=%22blue%22/%3E%3C/svg%3E">'
    : ''
  return `<style>${reset}${css}</style><div data-template="dyna">
    <header class="header${collapsed ? ' header--collapsed' : ''}"><div class="header__inner">
      <h1 class="header__logo"><a class="header__logo-link" href="/demo">${image}<span class="header__logo-name" title="${brand}">${brand}</span></a></h1>
      <nav class="header__nav"><ul class="header__menu"><li class="header__menu-item"><a class="header__menu-link" href="/demo/about">소개</a></li></ul></nav>
      <div class="header__actions">${accounts[account]}
        <button class="header__menu-toggle header__action-btn" aria-label="전체 메뉴 열기">☰</button>
      </div>
    </div></header></div>`
}

for (const width of [320, 390, 768]) {
  for (const account of ['guest', 'member', 'off'] as const) {
    for (const logo of [false, true]) {
      test(`${width}px ${account} 로고 ${logo}: 긴 상호와 오른쪽 아이콘이 겹치지 않는다`, async ({
        page,
      }, testInfo) => {
        await page.setViewportSize({ width, height: 800 })
        await page.setContent(fixture({ account, logo }))
        const bounds = await page.locator('.header__inner').evaluate((inner) => ({
          width: inner.clientWidth,
          scroll: inner.scrollWidth,
        }))
        expect(bounds.scroll).toBeLessThanOrEqual(bounds.width)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width
        )
        await expect(page.getByRole('button', { name: '전체 메뉴 열기' })).toBeInViewport({
          ratio: 1,
        })
        // 좁은 화면은 상단 메뉴 대신 전체 메뉴 버튼
        await expect(page.locator('.header__nav')).toBeHidden()
        const brandBox = await page.locator('.header__logo').boundingBox()
        const actionsBox = await page.locator('.header__actions').boundingBox()
        expect(brandBox!.x + brandBox!.width).toBeLessThanOrEqual(actionsBox!.x)
        for (const item of await page.locator('.header__actions a, .header__actions button').all()) {
          await expect(item).toBeInViewport({ ratio: 1 })
        }
        // 긴 상호는 말줄임 (한 줄)
        expect(
          await page.locator('.header__logo-name').evaluate((el) => el.getClientRects().length)
        ).toBe(1)
        await expect(page.getByRole('link', { name: LONG_BRAND })).toHaveAttribute('href', '/demo')
        if (width === 390 && account === 'guest' && logo) {
          await page.screenshot({ path: testInfo.outputPath('mobile-header.png') })
        }
      })
    }
  }
}

test('넓은 화면: 메뉴가 넘치면 숨기고 전체 메뉴 버튼, 짧은 상호는 메뉴와 함께', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.setContent(
    fixture({ account: 'member', logo: true, collapsed: true, brand: LONG_BRAND.repeat(4) })
  )
  expect(
    await page.locator('.header__inner').evaluate((el) => el.scrollWidth <= el.clientWidth)
  ).toBe(true)
  await expect(page.locator('.header__nav')).toBeHidden()
  await expect(page.getByRole('button', { name: '전체 메뉴 열기' })).toBeVisible()
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.setContent(fixture({ account: 'guest', logo: true, brand: '데모 의원' }))
  // 기업형 목업: 넓은 화면에서도 전체 메뉴 버튼은 늘 보인다
  await expect(page.getByRole('button', { name: '전체 메뉴 열기' })).toBeVisible()
  await expect(page.getByRole('link', { name: '소개' })).toBeVisible()
  expect(
    await page.locator('.header__logo-name').evaluate((el) => el.scrollWidth <= el.clientWidth)
  ).toBe(true)
})
