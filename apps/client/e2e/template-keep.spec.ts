import { expect, test } from '@playwright/test'
import {
  BACKEND_URL,
  CLIENT_URL,
  FULL_STACK,
  TEST_TENANT_ADMIN,
  apiLogin,
  authHeader,
  publishAllPages,
  visitWhileSwitching,
} from './helpers'

// ─────────────────────────────────────────────────────────────────────────
// T-359d · 전환 기획서 7장 필수 인수 테스트 — 다이나 → 루마 '내 콘텐츠 유지'
//  1) 새 템플릿에 없는 부모(business) · 자식(business-products) 페이지:
//     기존 주소 직접 접속 · PC 메뉴 위치 · 모바일 전체 메뉴
//  2) 원본 8장: 카드 8장 모두 한 번씩, 순서 · 대체 텍스트 · 링크
// 끝나면 템플릿을 두 번 되돌리고 적용하며 생긴 섹션을 지운다.
// ─────────────────────────────────────────────────────────────────────────

const { email, password, slug } = TEST_TENANT_ADMIN
const PARENT = 'business'
const CHILD = 'business-products'
const CARDS = Array.from({ length: 8 }, (_, i) => ({
  image_url: `/templates/dyna/1.0.0/corp/biz-lab.webp?n=${i + 1}`,
  image_alt: `제품 ${i + 1} 사진`,
  tag: `분류 ${i + 1}`,
  title: `제품 ${i + 1}`,
  description: `제품 ${i + 1} 설명`,
  link_url: `/products/${i + 1}`,
}))

interface Template {
  id: string
  locked: boolean
  renderer?: string
  code?: string | null
}
interface Section {
  id: string
  page_key?: string
  section_type: string
  settings: Array<{ field_key: string; field_value: string | null }>
}

test.describe('템플릿 전환 — 없는 페이지 · 카드 8장 (T-359d)', () => {
  test.skip(!FULL_STACK, '전체 스택 기동 후 E2E_FULL_STACK=1 로 활성화')

  test('부모 · 자식 페이지가 같은 주소 · 메뉴로 남고 카드 8장이 모두 보인다', async ({
    page,
    request,
  }) => {
    const { accessToken: token } = await apiLogin(request, email, password, slug)
    const headers = authHeader(token)
    const sections = async () =>
      (await (await request.get(`${BACKEND_URL}/api/v1/sections`, { headers })).json())
        .data as Section[]
    const list = (await (await request.get(`${BACKEND_URL}/api/v1/templates`, { headers })).json())
      .data as { templates: Template[] }
    const dyna = list.templates.find((t) => t.code === 'TPL_DYNA' && !t.locked)
    const luma = list.templates.find((t) => t.code === 'TPL_LUMA' && !t.locked)
    expect(dyna && luma, '다이나 · 루마 템플릿이 필요 — 시드 확인').toBeTruthy()
    const apply = async (id: string) => {
      // 바꾸기 · 되돌리기는 발행 안 한 수정이 있으면 막힌다 (T-363) — 먼저 발행
      await publishAllPages(request, token)
      const res = await request.post(`${BACKEND_URL}/api/v1/templates/apply`, {
        headers,
        data: { template_id: id, content_mode: 'keep' },
      })
      expect(res.ok(), await res.text()).toBeTruthy()
    }

    const before = new Set((await sections()).map((s) => s.id))
    let applied = 0
    try {
      await apply(dyna!.id)
      applied += 1
      const cards = (await sections()).find(
        (s) =>
          s.page_key === CHILD &&
          s.settings.some((v) => v.field_key === 'layout' && v.field_value === 'corp-cards')
      )
      expect(cards, '다이나 제품 페이지에 카드 블록이 있어야 한다').toBeTruthy()
      const saved = await request.post(`${BACKEND_URL}/api/v1/edit/batch-save`, {
        headers,
        data: {
          changes: [{ section_id: cards!.id, field: 'cards', value: JSON.stringify(CARDS) }],
        },
      })
      expect(saved.ok(), await saved.text()).toBeTruthy()

      await apply(luma!.id)
      applied += 1
      await publishAllPages(request, token)

      // 기존 주소 직접 접속 — 자식 · 부모 모두
      await visitWhileSwitching(
        page,
        `${CLIENT_URL}/${slug}/${CHILD}`,
        page.locator('[data-common-block="common-cards"]')
      )
      const block = page.locator('[data-common-block="common-cards"]')
      const alts = await block
        .locator('img')
        .evaluateAll((imgs) => imgs.map((img) => img.getAttribute('alt')))
      expect(alts).toEqual(CARDS.map((c) => c.image_alt))
      const links = await block
        .locator('a.cb-item-link')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href')))
      expect(links).toEqual(CARDS.map((c) => c.link_url))

      // PC 메뉴 — 부모 묶음 아래 자식
      await expect(page.locator(`header a[href$="/${CHILD}"]`).first()).toBeAttached()
      await expect(page.locator(`header a[href$="/${PARENT}"]`).first()).toBeAttached()

      // 모바일 전체 메뉴
      await page.setViewportSize({ width: 375, height: 800 })
      await page.getByRole('button', { name: '전체 메뉴 열기' }).click()
      const drawer = page.getByRole('navigation', { name: '모바일 전체 메뉴' })
      await expect(drawer.locator(`a[href$="/${CHILD}"]`).first()).toBeVisible()

      const parent = await page.goto(`${CLIENT_URL}/${slug}/${PARENT}`)
      expect(parent?.status()).toBe(200)
    } finally {
      // 루마 → 다이나 → 원래 템플릿, 적용하며 생긴 섹션은 지운다
      for (let i = 0; i < applied; i += 1) {
        // 바꾸기 · 되돌리기는 발행 안 한 수정이 있으면 막힌다 (T-363) — 먼저 발행
        await publishAllPages(request, token)
        const rb = await request.post(`${BACKEND_URL}/api/v1/templates/rollback`, { headers })
        expect(rb.ok(), await rb.text()).toBeTruthy()
      }
      for (const s of await sections()) {
        if (!before.has(s.id))
          await request.delete(`${BACKEND_URL}/api/v1/sections/${s.id}`, { headers })
      }
      await publishAllPages(request, token)
    }
  })
})
