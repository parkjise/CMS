import { type APIRequestContext, expect, test } from '@playwright/test'
import {
  ADMIN_URL,
  BACKEND_URL,
  CLIENT_URL,
  FULL_STACK,
  OTHER_TENANT_ADMIN,
  TEST_TENANT_ADMIN,
  apiLogin,
  authHeader,
  superLogin,
} from './helpers'

// ─────────────────────────────────────────────────────────────────────────
// T-292 · 원본 v3.0 PART C 3장 '필수 수용 기준' 1 ~ 10 (페이지 관리 · 콘텐츠 관리)
// 전제: 전체 스택(백엔드 · 시드 · 프론트 3개) — E2E_FULL_STACK=1 E2E_SUPER_PASSWORD=…
// 새로 만든 페이지 · 섹션 · 콘텐츠 · 유형은 끝나면 지우고, 켠 기능 스위치는 되돌린다.
// 기준 9(회귀 없음)는 같은 실행의 다른 E2E 전부 + 아래 확인으로 본다.
// ─────────────────────────────────────────────────────────────────────────

const { email, password, slug } = TEST_TENANT_ADMIN
const RUN = `v3${Date.now() % 1_000_000}`
const PAGE_KEY = `accept-${RUN}`
const FEATURES = ['CUSTOM_PAGES', 'CONTENT_MANAGE', 'AI_SITE_ASSIST']

test.describe.configure({ mode: 'serial' })

test.describe('원본 v3.0 수용 기준 1 ~ 10 (T-292)', () => {
  test.skip(!FULL_STACK, '전체 스택 기동 후 E2E_FULL_STACK=1 로 활성화')

  let token = ''
  let tenantId = ''
  let pageId = ''
  let textId = ''
  let gridId = ''
  let typeId = ''
  let publishedItem = ''
  let draftItem = ''
  // 정리는 afterAll 의 request 로 — 앞 테스트의 request 는 그 테스트가 끝나면 닫힌다
  const cleanup: Array<(request: APIRequestContext) => Promise<unknown>> = []

  const call = async (
    request: APIRequestContext,
    method: 'get' | 'post' | 'put' | 'patch' | 'delete',
    path: string,
    data?: unknown,
    as = token
  ) => {
    const res = await request[method](`${BACKEND_URL}/api/v1${path}`, {
      headers: authHeader(as),
      ...(data === undefined ? {} : { data }),
    })
    const text = await res.text()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 응답 모양이 API 마다 다르다
    let body: { data?: any; error?: { code: string; message: string; field?: string } } = {}
    try {
      body = JSON.parse(text)
    } catch {
      // 204 등 본문 없음
    }
    return { status: res.status(), body, text }
  }

  const publishPage = async (request: APIRequestContext) => {
    const res = await call(request, 'post', '/pages/publish', { page_keys: [PAGE_KEY] })
    expect(res.status, res.text).toBe(200)
  }

  test.beforeAll(async ({ request }) => {
    if (!FULL_STACK) return
    const login = await apiLogin(request, email, password, slug)
    token = login.accessToken
    tenantId = login.tenantId ?? ''
    // 이 시나리오에 필요한 기능 스위치 — 꺼져 있던 것만 켜고 끝나면 끈다
    const superToken = await superLogin(request)
    const listed = await request.get(`${BACKEND_URL}/api/super/v1/tenants/${tenantId}/features`, {
      headers: authHeader(superToken),
    })
    expect(listed.ok(), await listed.text()).toBeTruthy()
    const items = (await listed.json()).data.items as Array<{
      feature_id: string
      key: string
      is_enabled: boolean
    }>
    for (const key of FEATURES) {
      const feature = items.find((f) => f.key === key)
      expect(feature, `${key} 기능이 시드에 없음`).toBeTruthy()
      if (feature && !feature.is_enabled) {
        const toggle = (on: boolean, req: APIRequestContext = request) =>
          req.patch(
            `${BACKEND_URL}/api/super/v1/tenants/${tenantId}/features/${feature.feature_id}`,
            {
              headers: authHeader(superToken),
              data: { is_enabled: on, override_reason: 'E2E 수용 기준 (T-292)' },
            }
          )
        expect((await toggle(true)).ok()).toBeTruthy()
        cleanup.push(async (r) => {
          const off = await toggle(false, r)
          if (!off.ok()) throw new Error(`${key} 끄기 실패 ${off.status()}`)
        })
      }
    }
  })

  test.afterAll(async ({ request }) => {
    if (!FULL_STACK) return
    // 만든 순서의 반대로 — 섹션을 먼저 지워야 유형을 지울 수 있다
    const failed: string[] = []
    for (const undo of cleanup.reverse()) {
      const res = await undo(request).catch((err: unknown) => String(err))
      if (typeof res === 'string') failed.push(res)
    }
    // 정리가 안 되면 다음 E2E(기능 스위치를 전제로 한 화면)가 흔들린다 — 숨기지 않는다
    expect(failed, '정리 실패').toEqual([])
  })

  test('기준 1 · 8: 페이지를 만들고 위젯을 편집해 초안 저장 · 중복 주소는 막는다', async ({
    request,
  }) => {
    const created = await call(request, 'post', '/pages', {
      title: '수용 기준',
      page_key: PAGE_KEY,
    })
    expect(created.status, created.text).toBe(201)
    pageId = created.body.data.id
    cleanup.push((r) => call(r, 'delete', `/pages/${pageId}`))

    // 기준 8 — 같은 주소는 409
    const dup = await call(request, 'post', '/pages', { title: '또', page_key: PAGE_KEY })
    expect(dup.status).toBe(409)
    expect(dup.body.error?.code).toBe('CONFLICT')

    const text = await call(request, 'post', '/sections', {
      section_type: 'TEXT',
      page_key: PAGE_KEY,
      label: '소개 글',
    })
    expect(text.status, text.text).toBe(201)
    textId = text.body.data.id
    cleanup.push((r) => call(r, 'delete', `/sections/${textId}`))

    const saved = await call(request, 'patch', `/sections/${textId}`, {
      settings: [
        { field_key: 'section_title', field_value: `공개 제목 ${RUN}`, value_type: 'STRING' },
      ],
    })
    expect(saved.status, saved.text).toBe(200)
    const draft = await call(request, 'get', `/pages/${pageId}/draft`)
    expect(draft.status).toBe(200)
    expect(JSON.stringify(draft.body.data)).toContain(`공개 제목 ${RUN}`)
  })

  test('기준 2: 초안 미리보기와 공개 페이지가 분리된다', async ({ request, page }) => {
    await publishPage(request)
    await page.goto(`${CLIENT_URL}/${slug}/${PAGE_KEY}`)
    await expect(page.getByText(`공개 제목 ${RUN}`)).toBeVisible()

    // 발행 뒤 고친 것은 초안 — 공개 화면엔 그대로, 미리보기에만
    const edited = await call(request, 'patch', `/sections/${textId}`, {
      settings: [
        { field_key: 'section_title', field_value: `초안 제목 ${RUN}`, value_type: 'STRING' },
      ],
    })
    expect(edited.status).toBe(200)
    await page.goto(`${CLIENT_URL}/${slug}/${PAGE_KEY}`)
    await expect(page.getByText(`공개 제목 ${RUN}`)).toBeVisible()
    await expect(page.getByText(`초안 제목 ${RUN}`)).toHaveCount(0)

    const preview = await call(request, 'post', `/pages/${pageId}/preview`)
    expect(preview.status).toBe(200)
    await page.goto(
      `${CLIENT_URL}/${slug}/preview?draft=${encodeURIComponent(preview.body.data.token)}&page=${PAGE_KEY}`
    )
    await expect(page.getByText(`초안 제목 ${RUN}`)).toBeVisible()
  })

  test('기준 3: PC · 태블릿 · 모바일 미리보기', async ({ request, page }) => {
    const preview = await call(request, 'post', `/pages/${pageId}/preview`)
    const url = `${CLIENT_URL}/${slug}/preview?draft=${encodeURIComponent(preview.body.data.token)}&page=${PAGE_KEY}`
    for (const size of [
      { width: 1280, height: 800 },
      { width: 820, height: 1180 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size)
      await page.goto(url)
      await expect(page.getByText(`초안 제목 ${RUN}`)).toBeVisible()
      // 가로로 넘치지 않는다
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )
      expect(overflow, `${size.width}px 에서 가로 넘침`).toBeLessThanOrEqual(1)
    }
  })

  test('기준 4 · 8: 유형을 정의하고 칸대로 저장 · 필수 칸이 비면 공개 저장을 막는다', async ({
    request,
  }) => {
    const type = await call(request, 'post', '/contents/types', {
      name: `서비스 ${RUN}`,
      type_key: `svc${RUN}`,
    })
    expect(type.status, type.text).toBe(201)
    typeId = type.body.data.id
    cleanup.push((r) => call(r, 'delete', `/contents/types/${typeId}`))
    const fields = await call(request, 'put', `/contents/types/${typeId}/fields`, {
      fields: [{ label: '요금', field_key: 'price', field_type: 'NUMBER', is_required: true }],
    })
    expect(fields.status, fields.text).toBe(200)

    const missing = await call(request, 'post', '/contents/items', {
      type_id: typeId,
      title: '필수 빠짐',
      status: 'PUBLISHED',
    })
    expect(missing.status).toBe(400)
    expect(missing.body.error?.code).toBe('VALIDATION_ERROR')

    const ok = await call(request, 'post', '/contents/items', {
      type_id: typeId,
      title: `공개 서비스 ${RUN}`,
      summary: '발행된 서비스',
      status: 'PUBLISHED',
      data: { price: 30000 },
    })
    expect(ok.status, ok.text).toBe(201)
    publishedItem = ok.body.data.id
    cleanup.push((r) => call(r, 'delete', `/contents/items/${publishedItem}`))
    const got = await call(request, 'get', `/contents/items/${publishedItem}`)
    expect(Number(got.body.data.data.price)).toBe(30000)

    const draft = await call(request, 'post', '/contents/items', {
      type_id: typeId,
      title: `초안 서비스 ${RUN}`,
      status: 'DRAFT',
    })
    expect(draft.status, draft.text).toBe(201)
    draftItem = draft.body.data.id
    cleanup.push((r) => call(r, 'delete', `/contents/items/${draftItem}`))
  })

  test('기준 5: 서비스 카드 위젯이 발행된 콘텐츠를 필드 매핑으로 보여 준다', async ({
    request,
    page,
  }) => {
    const grid = await call(request, 'post', '/sections', {
      section_type: 'CARD_GRID',
      page_key: PAGE_KEY,
      label: '서비스 카드',
    })
    expect(grid.status, grid.text).toBe(201)
    gridId = grid.body.data.id
    cleanup.push((r) => call(r, 'delete', `/sections/${gridId}`))

    const bound = await call(request, 'put', `/sections/${gridId}/data-source`, {
      data_source: {
        mode: 'content',
        source: { kind: 'content_type', id: typeId },
        mapping: { title: 'title', description: 'summary' },
        empty_text: '준비 중이에요',
      },
    })
    expect(bound.status, bound.text).toBe(200)
    await publishPage(request)

    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(`${CLIENT_URL}/${slug}/${PAGE_KEY}`)
    await expect(page.getByText(`공개 서비스 ${RUN}`)).toBeVisible()
    await expect(page.getByText('발행된 서비스')).toBeVisible()
    // 초안 콘텐츠는 보이지 않는다
    await expect(page.getByText(`초안 서비스 ${RUN}`)).toHaveCount(0)
  })

  test('기준 6: 공통 콘텐츠를 바꾸기 전에 연결된 페이지와 영향 범위를 알려 준다', async ({
    request,
  }) => {
    const usage = await call(request, 'get', `/contents/types/${typeId}/usage`)
    expect(usage.status, usage.text).toBe(200)
    const rows = usage.body.data as Array<{ section_id: string; page_key: string }>
    expect(rows.some((r) => r.section_id === gridId && r.page_key === PAGE_KEY)).toBeTruthy()

    // 연결된 유형은 지울 수 없다 — 영향 안내
    const removed = await call(request, 'delete', `/contents/types/${typeId}`)
    expect(removed.status).toBe(409)
    expect(removed.body.error?.message ?? '').not.toBe('')
  })

  test('기준 7: 삭제 · 미발행 · 권한 · 빈 결과', async ({ request }) => {
    // 미발행 — 미리보기에도 발행된 것만
    const preview = await call(request, 'post', `/sections/${gridId}/data-source/preview`, {
      data_source: {
        mode: 'content',
        source: { kind: 'content_type', id: typeId },
        mapping: { title: 'title' },
        empty_text: '준비 중이에요',
      },
    })
    expect(preview.status, preview.text).toBe(200)
    const titles = (preview.body.data.items as Array<{ title: string }>).map((i) => i.title)
    expect(titles).toContain(`공개 서비스 ${RUN}`)
    expect(titles).not.toContain(`초안 서비스 ${RUN}`)

    // 권한 — 다른 사업체는 이 페이지 · 콘텐츠를 볼 수 없다
    const other = await apiLogin(
      request,
      OTHER_TENANT_ADMIN.email,
      OTHER_TENANT_ADMIN.password,
      OTHER_TENANT_ADMIN.slug
    )
    const peek = await call(
      request,
      'get',
      `/contents/items/${publishedItem}`,
      undefined,
      other.accessToken
    )
    expect([403, 404]).toContain(peek.status)
    const peekPage = await call(
      request,
      'get',
      `/pages/${pageId}/draft`,
      undefined,
      other.accessToken
    )
    expect([403, 404]).toContain(peekPage.status)

    // 삭제 → 빈 결과 (빈 결과 문구)
    const trashed = await call(request, 'delete', `/contents/items/${publishedItem}`)
    expect(trashed.status, trashed.text).toBe(200)
    const empty = await call(request, 'post', `/sections/${gridId}/data-source/preview`, {
      data_source: {
        mode: 'content',
        source: { kind: 'content_type', id: typeId },
        mapping: { title: 'title' },
        empty_text: '준비 중이에요',
      },
    })
    expect(empty.body.data.items).toEqual([])
    expect(empty.body.data.empty_text).toBe('준비 중이에요')
  })

  test('기준 9: 기존 홈페이지 · 관리자 화면이 그대로 열린다', async ({ page }) => {
    const home = await page.goto(`${CLIENT_URL}/${slug}`)
    expect(home?.status()).toBe(200)
    const admin = await page.goto(`${ADMIN_URL}/login`)
    expect(admin?.status()).toBe(200)
    await expect(page.locator('input[type="password"]').first()).toBeVisible()
  })

  test('기준 10: AI 생성물은 사용자 검토 없이 공개되지 않는다', async ({ request }) => {
    const publicBefore = await request.get(
      `${BACKEND_URL}/api/public/site/${slug}/content-types/${typeId}/items?limit=24`
    )
    const before = publicBefore.ok() ? ((await publicBefore.json()).data as unknown[]).length : 0

    const generated = await call(request, 'post', '/ai/center/draft', { topic: `수용 기준 ${RUN}` })
    // CI 에는 AI 키가 없어 502 — 있으면 200. 어느 쪽이든 자동 공개는 없다
    expect([200, 502]).toContain(generated.status)
    if (generated.status === 200) {
      const id = generated.body.data.id
      const unchecked = await call(request, 'post', `/ai/center/generations/${id}/import`, {
        type_id: typeId,
        checked: [],
      })
      expect(unchecked.status).toBe(400)
      const imported = await call(request, 'post', `/ai/center/generations/${id}/import`, {
        type_id: typeId,
        checked: ['fact', 'source', 'copyright', 'privacy'],
      })
      expect(imported.status, imported.text).toBe(201)
      const item = await call(request, 'get', `/contents/items/${imported.body.data.id}`)
      expect(item.body.data.status).toBe('DRAFT')
      cleanup.push((r) => call(r, 'delete', `/contents/items/${imported.body.data.id}`))
    } else {
      expect(generated.body.error?.code).toBe('AI_UNAVAILABLE')
    }
    const history = await call(request, 'get', '/ai/center/history')
    expect(history.status).toBe(200)
    const publicAfter = await request.get(
      `${BACKEND_URL}/api/public/site/${slug}/content-types/${typeId}/items?limit=24`
    )
    const after = publicAfter.ok() ? ((await publicAfter.json()).data as unknown[]).length : 0
    expect(after).toBe(before)
  })
})
