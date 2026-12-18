import type { ComponentType } from 'react'
import { BoardLatestForm } from './BoardLatestForm'
import { ContentListForm } from './ContentListForm'
import { ContactForm } from './ContactForm'
import { GalleryForm } from './GalleryForm'
import { GenericForm } from './GenericForm'
import { HeroBannerForm } from './HeroBannerForm'
import { IntroForm } from './IntroForm'
import { MapForm } from './MapForm'
import { ServicesForm } from './ServicesForm'
import type { SectionFormProps } from './types'

export type SectionFormComponent = ComponentType<SectionFormProps>

export const SECTION_FORMS: Record<string, SectionFormComponent> = {
  HERO_BANNER: HeroBannerForm,
  INTRO: IntroForm,
  SERVICES: ServicesForm,
  GALLERY: GalleryForm,
  MAP: MapForm,
  CONTACT: ContactForm,
  BOARD_LATEST: BoardLatestForm,
  CONTENT_LIST: ContentListForm,
}

/**
 * 코드형 템플릿(다이나 · 올리바 · 루마)의 같은 종류 섹션이 쓰는 칸 — 이 중 하나라도 있으면
 * 테마형 전용 폼(intro_text · services_list …)이 아니라 섹션에 실제로 있는 칸을 보여 주는
 * 기본 폼을 쓴다. 전용 폼은 홈페이지가 읽지 않는 칸에 저장했다 (T-350, 고객 QA 2026-12-18)
 */
const CODE_SHAPE_KEYS: Record<string, string[]> = {
  INTRO: ['eyebrow', 'title', 'description'],
  SERVICES: ['eyebrow', 'title', 'cards'],
  MAP: ['eyebrow', 'title', 'directions', 'map_embed_url'],
}

export function getFormForType(
  sectionType: string,
  settings: { field_key: string }[] = []
): SectionFormComponent {
  const Form = SECTION_FORMS[sectionType]
  if (!Form) return GenericForm
  const codeKeys = CODE_SHAPE_KEYS[sectionType]
  if (codeKeys && settings.some((s) => codeKeys.includes(s.field_key))) return GenericForm
  return Form
}
