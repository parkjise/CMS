import type { PublicBoard } from '@cms/types'
import { SectionControls } from '@/components/edit/SectionControls'
import { BoardLatest } from './BoardLatest'
import { ContentList } from './ContentList'
import { ContactForm } from './ContactForm'
import { Gallery } from './Gallery'
import { HeroBanner } from './HeroBanner'
import { Intro } from './Intro'
import { MapLoader } from './MapLoader'
import { Services } from './Services'
import { CardGrid } from './CardGrid'
import { CardGridWithPosts } from './CardGridWithPosts'
import { CtaWidget } from './CtaWidget'
import { FaqWidget } from './FaqWidget'
import { TextWidget } from './TextWidget'
import type { SectionProps } from './types'
import { hasPostLinks } from '@/lib/dataSource'
import { isThemeRenderable } from '@/lib/themeSections'
import { isMobileHidden } from '@/lib/mobileSettings'
import { sectionStyleCss } from '@/lib/widgetStyle'

interface SectionRendererProps extends SectionProps {
  /** 사이트의 운영 중인 게시판 — 최신 글 섹션이 고른 게시판을 찾는다 (T-185) */
  boards?: PublicBoard[] | null
  /** 저장 전 미리보기 토큰 — 콘텐츠 연결 섹션이 초안도 함께 보여 준다 (T-261) */
  draftToken?: string
}

function SectionInner({ section, tenantSlug, boards, draftToken }: SectionRendererProps) {
  switch (section.section_type) {
    case 'HERO_BANNER':
      return <HeroBanner section={section} tenantSlug={tenantSlug} />
    case 'INTRO':
      return <Intro section={section} tenantSlug={tenantSlug} />
    case 'SERVICES':
      return <Services section={section} tenantSlug={tenantSlug} />
    case 'GALLERY':
      return <Gallery section={section} tenantSlug={tenantSlug} />
    case 'CONTACT':
      return <ContactForm section={section} tenantSlug={tenantSlug} />
    case 'MAP':
      return <MapLoader section={section} tenantSlug={tenantSlug} />
    case 'BOARD_LATEST':
      return <BoardLatest section={section} tenantSlug={tenantSlug} boards={boards} />
    case 'CONTENT_LIST':
      return <ContentList section={section} tenantSlug={tenantSlug} draftToken={draftToken} />
    // 새 위젯 (T-273)
    case 'TEXT':
      return <TextWidget section={section} tenantSlug={tenantSlug} />
    case 'CARD_GRID':
      // 게시판에 연결한 카드의 글 주소는 사이트 주소 규칙으로 (T-282)
      return hasPostLinks(section, 'cards') ? (
        <CardGridWithPosts section={section} tenantSlug={tenantSlug} />
      ) : (
        <CardGrid section={section} tenantSlug={tenantSlug} />
      )
    case 'CTA':
      return <CtaWidget section={section} tenantSlug={tenantSlug} />
    case 'FAQ':
      return <FaqWidget section={section} tenantSlug={tenantSlug} />
    default:
      // RESERVATION, PORTFOLIO, TEAM 은 추후 페이즈에서 구현
      return null
  }
}

export function SectionRenderer({ section, tenantSlug, boards, draftToken }: SectionRendererProps) {
  // 미지원 섹션 타입(RESERVATION 등)은 wrapper 없이 통과
  if (!isThemeRenderable(section)) return null
  const styleCss = sectionStyleCss(section.id, section.style)

  return (
    <div
      data-section-wrapper={section.id}
      data-display-order={section.display_order}
      // 휴대폰에서 숨기기 (T-037-D) — globals.css
      data-mobile-hidden={isMobileHidden(section) ? 'true' : undefined}
      className="section-wrapper"
    >
      {styleCss && (
        // 디자인 탭 값 (T-272) — 섹션마다 다른 계산 값이라 스타일시트로. 편집기 캔버스는 이 태그를 바로 바꾼다
        <style data-section-style={section.id}>{styleCss}</style>
      )}
      <SectionControls
        sectionId={section.id}
        label={section.label}
        mobileHidden={isMobileHidden(section)}
        connected={Boolean(section.bound_keys?.length)}
      />
      <SectionInner
        section={section}
        tenantSlug={tenantSlug}
        boards={boards}
        draftToken={draftToken}
      />
    </div>
  )
}
