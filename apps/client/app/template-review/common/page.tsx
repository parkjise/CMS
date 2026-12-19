import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { fetchPublicSite } from '@/lib/publicSite'
import type { PublicSection } from '@/lib/publicSite.types'
import { CODE_TEMPLATE_MANIFESTS } from '@/templates/manifests'
import { CommonBlock } from '@/templates/shared/common/CommonBlock'
import { commonStyleCss, commonStyleOf } from '@/templates/shared/common/commonStyle'
import { COMMON_LAYOUTS } from '@/templates/shared/common/layouts'
import { reviewSection } from '@/templates/shared/common/reviewSamples'
import { BoardConnect } from '@/templates/shared/connect/BoardConnect'
import { ContentList } from '@/templates/shared/connect/ContentList'
import { InquiryDryRun } from '@/templates/shared/inquiry/InquiryDryRun'
// 세 템플릿 스타일 — 모두 [data-template='키'] 안으로 묶여 있어 한 화면에 함께 불러도 섞이지 않는다
import '@/templates/shared/styles/remixicon-subset.css'
import '@/templates/dyna/styles/index.scss'
import '@/templates/oliva/styles/index.scss'
import '@/templates/luma/styles/index.scss'
import { isReviewOpen } from './reviewAccess'

/**
 * 공통 블록 검수 화면 (T-358, 전환 기획서 4.3) — 공통 블록 전체를 템플릿마다 그 템플릿 스타일로.
 * 개발 · 미리보기 환경에서만 연다 (운영은 TEMPLATE_REVIEW=1 일 때만, 아니면 404). 검색엔진 수집 막음.
 *
 * - ?t=dyna|oliva|luma  템플릿
 * - ?w=mobile           휴대폰 폭(375px) — 미디어 쿼리가 맞게 iframe 으로 그린다
 * - ?slug=사업체        게시판 · 콘텐츠 목록 블록을 그 사업체 실제 데이터로 (없으면 안내만)
 * - ?frame=1            iframe 안쪽 (탭 없이 블록만)
 */

export const metadata: Metadata = {
  title: '공통 블록 검수',
  robots: { index: false, follow: false },
}

interface Props {
  searchParams: Promise<Record<string, string | undefined>>
}

const TABS = CODE_TEMPLATE_MANIFESTS.map((m) => ({ key: m.key, name: m.name }))

const query = (params: Record<string, string | undefined>) =>
  `?${new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1]))).toString()}`

/** 그 사업체의 게시판 · 콘텐츠 연결 블록 (모든 페이지에서) */
async function connectedSections(slug: string) {
  const site = await fetchPublicSite(slug)
  if (!site) return null
  // site.sections 는 모든 공개 페이지의 섹션 (page_key 로 나뉨)
  const pick = site.sections.filter(
    (s: PublicSection) => s.section_type === 'BOARD_LATEST' || s.section_type === 'CONTENT_LIST'
  )
  return { site, sections: pick }
}

export default async function CommonReviewPage({ searchParams }: Props) {
  if (!isReviewOpen()) notFound()
  const params = await searchParams
  const manifest =
    CODE_TEMPLATE_MANIFESTS.find((m) => m.key === params.t) ?? CODE_TEMPLATE_MANIFESTS[0]
  const key = manifest.key
  const slug = params.slug?.trim() || ''
  const connected = slug ? await connectedSections(slug) : null
  const frame = params.frame === '1'

  const blocks = (
    <div data-template={key}>
      <style
        data-common-style={key}
        dangerouslySetInnerHTML={{ __html: commonStyleCss(key, commonStyleOf(manifest)) }}
      />
      <InquiryDryRun>
        {COMMON_LAYOUTS.map((layout) => (
          <div key={layout} data-review-layout={layout}>
            {!frame && (
              <p className="bg-slate-800 px-4 py-1 font-mono text-xs text-white">{layout}</p>
            )}
            <CommonBlock
              section={reviewSection(layout)}
              tenantSlug={slug || 'review'}
              editable={false}
            />
          </div>
        ))}
      </InquiryDryRun>
      {connected?.sections.map((section) => (
        <div key={section.id} data-review-layout={section.section_type}>
          {!frame && (
            <p className="bg-slate-800 px-4 py-1 font-mono text-xs text-white">
              {section.section_type} · {slug}
            </p>
          )}
          {section.section_type === 'CONTENT_LIST' ? (
            <ContentList section={section} tenantSlug={slug} editable={false} />
          ) : (
            <BoardConnect
              section={section}
              tenantSlug={slug}
              editable={false}
              boards={connected.site.boards}
              noticeBoard={connected.site.notice_board}
              hrefFor={() => '#'}
            />
          )}
        </div>
      ))}
    </div>
  )
  if (frame) return blocks

  const mobile = params.w === 'mobile'
  const tabClass = (on: boolean) =>
    `rounded-md px-3 py-1.5 text-sm font-medium ${on ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300'}`
  return (
    <main>
      <header className="sticky top-0 z-50 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <h1 className="mr-2 text-base font-bold text-slate-900">공통 블록 검수</h1>
        <nav aria-label="템플릿" className="flex gap-2">
          {TABS.map((tab) => (
            <a
              key={tab.key}
              href={query({ t: tab.key, w: params.w, slug })}
              className={tabClass(tab.key === key)}
              aria-current={tab.key === key ? 'page' : undefined}
            >
              {tab.name}
            </a>
          ))}
        </nav>
        <nav aria-label="화면 폭" className="flex gap-2">
          <a
            href={query({ t: key, slug })}
            className={tabClass(!mobile)}
            aria-current={!mobile ? 'page' : undefined}
          >
            PC
          </a>
          <a
            href={query({ t: key, w: 'mobile', slug })}
            className={tabClass(mobile)}
            aria-current={mobile ? 'page' : undefined}
          >
            휴대폰 375px
          </a>
        </nav>
        <form className="ml-auto flex items-center gap-2 text-sm">
          <input type="hidden" name="t" value={key} />
          {mobile && <input type="hidden" name="w" value="mobile" />}
          <label htmlFor="review-slug" className="text-slate-600">
            게시판 · 콘텐츠 목록 사업체
          </label>
          <input
            id="review-slug"
            name="slug"
            defaultValue={slug}
            placeholder="슬러그"
            className="w-32 rounded border border-slate-300 px-2 py-1"
          />
          <button type="submit" className="rounded bg-slate-900 px-3 py-1 text-white">
            보기
          </button>
        </form>
        <p className="w-full text-xs text-slate-500">
          {slug
            ? connected
              ? `${slug} 의 게시판 · 콘텐츠 연결 블록 ${connected.sections.length}개를 맨 아래에 그렸어요.`
              : `${slug} 사업체를 찾지 못했어요.`
            : '게시판 · 콘텐츠 목록은 실제 데이터가 있어야 그려져요 — 사업체 슬러그를 넣으면 맨 아래에 나와요.'}{' '}
          문의 폼은 검사까지만 하고 보내지 않아요.
        </p>
      </header>
      {mobile ? (
        <div className="flex justify-center bg-slate-200 py-6">
          <iframe
            title={`${manifest.name} 휴대폰 폭`}
            src={`/template-review/common${query({ t: key, slug, frame: '1' })}`}
            className="h-[80vh] w-[375px] border border-slate-400 bg-white"
          />
        </div>
      ) : (
        blocks
      )}
    </main>
  )
}
