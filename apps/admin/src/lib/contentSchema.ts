import type { ContentImpactChange, ContentSchemaChange } from '@/hooks/useContentTypes'
import { fieldTypeLabel } from '@/lib/customFields'

/** 칸 구성 변경 · 영향 글자 (T-278, CM-03 '스키마 버전 · 변경 영향 분석') */

/** 달라진 점 한 줄 — 서버 content_schema.diff 의 kind */
export function changeText(change: ContentSchemaChange): string {
  const name = change.label ? `'${change.label}'` : ''
  switch (change.kind) {
    case 'added':
      return `${name} 칸 추가 (${fieldTypeLabel(change.detail)})`
    case 'removed':
      return `${name} 칸 빼기`
    case 'type_changed':
      return `${name} 종류 바꿈 (이전: ${fieldTypeLabel(change.detail)})`
    case 'label_changed':
      return `${name} 이름 바꿈 (이전: '${change.detail}')`
    case 'required_on':
      return `${name} 필수로`
    case 'required_off':
      return `${name} 필수 해제`
    case 'options_removed':
      return `${name} 선택지 빼기: ${change.detail}`
    case 'options_added':
      return `${name} 선택지 추가: ${change.detail}`
    case 'reference_changed':
      return `${name} 참조할 유형 바꿈`
    case 'multiple_off':
      return `${name} 하나만 고르기로`
    case 'sub_added':
      return `${name} 그룹에 '${change.detail}' 칸 추가`
    case 'sub_removed':
      return `${name} 그룹에서 '${change.detail}' 칸 빼기`
    case 'sub_type_changed':
      return `${name} 그룹 '${change.detail}' 칸 종류 바꿈`
    case 'sub_options_removed':
      return `${name} 그룹 '${change.detail}' 칸 선택지 빼기`
    case 'sub_reordered':
      return `${name} 그룹 칸 순서 바꿈`
    case 'reordered':
      return '칸 순서 바꿈'
    default:
      return `${name} 설정 바꿈`
  }
}

/** 이 변경에 걸리는 콘텐츠 · 위젯 — 없으면 null */
export function impactText(change: ContentImpactChange): string | null {
  const parts: string[] = []
  if (change.items > 0) {
    const count = `콘텐츠 ${change.items}개${change.published_items ? `(공개 ${change.published_items}개)` : ''}`
    if (change.kind === 'required_on') parts.push(`비어 있는 ${count} — 공개 콘텐츠는 이 칸을 채워야 다시 저장돼요`)
    else if (change.kind === 'removed' || change.kind === 'sub_removed')
      parts.push(`값이 있는 ${count} — 값은 남지만 홈페이지에 보이지 않아요`)
    else parts.push(`값이 있는 ${count}`)
  }
  if (change.widgets > 0) parts.push(`이 칸을 쓰는 위젯 ${change.widgets}개`)
  return parts.length ? parts.join(' · ') : null
}

/** 저장 전에 물어볼 만한지 — 걸리는 콘텐츠 · 위젯 · 섹션이 있거나 막히는 변경 */
export function needsConfirm(changes: ContentImpactChange[], sectionCount: number): boolean {
  if (changes.length === 0) return false
  return sectionCount > 0 || changes.some((c) => c.blocking || c.items > 0 || c.widgets > 0)
}
