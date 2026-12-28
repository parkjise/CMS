import { expect, test } from '@playwright/test'
import {
  BACKEND_URL,
  CLIENT_URL,
  FULL_STACK,
  TEST_TENANT_ADMIN,
  apiLogin,
  authHeader,
  publishAllPages,
} from './helpers'

// ─────────────────────────────────────────────────────────────────────────
// T-361 · 템플릿 전환안 미리보기 — 다이나에서 루마 전환안을 만들어 내 홈페이지로 미리본다.
//  - 미리보기는 루마로 그려지고, 실제 홈페이지 · 블록은 그대로
//  - 미리보기에서는 문의 등 보내는 요청이 서버에 닿지 않는다
// 끝나면 다이나 적용을 되돌리고 생긴 섹션을 지운다.
// ─────────────────────────────────────────────────────────────────────────

const { email, password, slug } = TEST_TENANT_ADMIN

interface Template {
  id: string
  locked: boolean
  code?: string | null
}

test.describe('템플릿 전환안 미리보기 (T-361)', () => {
  test.skip(!FULL_STACK, '전체 스택 기동 후 E2E_FULL_STACK=1 로 활성화')

  test('전환안대로 바꾼 내 홈페이지를 보여 주고 실제 홈페이지는 그대로', async ({
    page,
    request,
  }) => {
    const { accessToken: token } = await apiLogin(request, email, password, slug)
    const headers = authHeader(token)
    const sectionIds = async () =>
      (
        (await (await request.get(`${BACKEND_URL}/api/v1/sections`, { headers })).json())
          .data as Array<{
          id: string
        }>
      )
        .map((s) => s.id)
        .sort()
    const list = (await (await request.get(`${BACKEND_URL}/api/v1/templates`, { headers })).json())
      .data as { templates: Template[] }
    const dyna = list.templates.find((t) => t.code === 'TPL_DYNA' && !t.locked)
    const luma = list.templates.find((t) => t.code === 'TPL_LUMA' && !t.locked)
    expect(dyna && luma, '다이나 · 루마 템플릿이 필요 — 시드 확인').toBeTruthy()

    const before = new Set(await sectionIds())
    let applied = false
    try {
      // 바꾸기 · 되돌리기는 발행 안 한 수정이 있으면 막힌다 (T-363) — 먼저 발행
      await publishAllPages(request, token)
      const res = await request.post(`${BACKEND_URL}/api/v1/templates/apply`, {
        headers,
        data: { template_id: dyna!.id, content_mode: 'keep' },
      })
      expect(res.ok(), await res.text()).toBeTruthy()
      applied = true

      const made = await request.post(
        `${BACKEND_URL}/api/v1/templates/${luma!.id}/transition-plans`,
        {
          headers,
        }
      )
      expect(made.status(), await made.text()).toBe(201)
      const plan = (await made.json()).data as { id: string; version: number }
      const link = await request.post(`${BACKEND_URL}/api/v1/transition-plans/${plan.id}/preview`, {
        headers,
      })
      expect(link.ok(), await link.text()).toBeTruthy()
      const { token: previewToken, version } = (await link.json()).data as {
        token: string
        version: number
      }

      const ids = await sectionIds()
      const site = await request.get(
        `${BACKEND_URL}/api/public/site/${slug}/transition/${previewToken}`
      )
      expect(site.ok(), await site.text()).toBeTruthy()
      expect(((await site.json()).data as { template: { code: string } }).template.code).toBe(
        'TPL_LUMA'
      )

      // 미리보기 화면 — 루마로 그리고, 보내는 요청은 서버에 닿지 않는다
      const sent: string[] = []
      page.on('request', (req) => {
        if (req.method() !== 'GET' && req.url().includes('/api/public/')) sent.push(req.url())
      })
      const res2 = await page.goto(
        `${CLIENT_URL}/${slug}/preview?plan=${previewToken}&v=${version}`
      )
      expect(res2?.status()).toBe(200)
      await expect(page.getByRole('status').first()).toContainText(
        `전환안 미리보기 · 버전 ${version}`
      )
      await expect(page.locator('.luma-main').first()).toBeAttached()
      expect(sent).toEqual([])

      // 실제 홈페이지 · 블록은 그대로 (미리보기 전후)
      expect(await sectionIds()).toEqual(ids)
      const live = await request.get(`${BACKEND_URL}/api/public/site/${slug}`)
      expect(((await live.json()).data as { template: { code: string } }).template.code).toBe(
        'TPL_DYNA'
      )
    } finally {
      if (applied) {
        // 바꾸기 · 되돌리기는 발행 안 한 수정이 있으면 막힌다 (T-363) — 먼저 발행
        await publishAllPages(request, token)
        const rb = await request.post(`${BACKEND_URL}/api/v1/templates/rollback`, { headers })
        expect(rb.ok(), await rb.text()).toBeTruthy()
      }
      for (const id of await sectionIds()) {
        if (!before.has(id))
          await request.delete(`${BACKEND_URL}/api/v1/sections/${id}`, { headers })
      }
      await publishAllPages(request, token)
    }
  })
})
