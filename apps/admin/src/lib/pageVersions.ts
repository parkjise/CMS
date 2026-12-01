import { type CheckIssue, type DiffSection, DRAFT_REF, type PageVersions } from '@/hooks/usePageVersions'
import { adminPagePath } from '@/lib/pageKey'

/** 버전이 생긴 까닭 (T-276) */
export const VERSION_SOURCE_LABEL: Record<string, string> = {
  publish: '발행',
  auto: '자동 발행',
  rollback: '되돌리기',
  backup: '초안 보관',
  migration: '처음 버전',
}

export const versionSourceLabel = (source: string): string => VERSION_SOURCE_LABEL[source] ?? source

export const CHANGE_LABEL: Record<DiffSection['change'], string> = {
  added: '추가',
  removed: '삭제',
  changed: '변경',
}

const VALUE_MAX = 140

/**
 * 비교 화면에 보여 줄 칸 값 — 서식 글은 글자만, 목록(JSON)은 'N개 항목', 길면 줄인다.
 * 빈 값은 '(비어 있음)'.
 */
export const diffValueText = (value: string | null): string => {
  const raw = (value ?? '').trim()
  if (!raw) return '(비어 있음)'
  if (raw.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) return `${parsed.length}개 항목`
    } catch {
      // 목록이 아니면 글자 그대로
    }
  }
  const text = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  if (!text) return '(비어 있음)'
  return text.length > VALUE_MAX ? `${text.slice(0, VALUE_MAX)}…` : text
}

/** 그 밖의 바뀐 점 (칸 말고) — 숨김 · 순서 · 디자인 · 이름 · 위치 */
export const sectionNotes = (section: DiffSection): string[] => {
  const notes: string[] = []
  if (section.renamed) notes.push(`이름: ${section.renamed.before ?? ''} → ${section.renamed.after ?? ''}`)
  if (section.visibility === 'hidden') notes.push('숨김으로 바뀜')
  if (section.visibility === 'shown') notes.push('보이게 바뀜')
  if (section.moved) notes.push('순서 바뀜')
  if (section.parent_changed) notes.push('묶음(상위) 바뀜')
  if (section.style_changed) notes.push('디자인(여백 · 배경 등) 바뀜')
  return notes
}

/** 문제를 고치러 갈 곳 — 섹션이 있으면 섹션 편집, 없으면 페이지 */
export const issueLink = (issue: CheckIssue): string =>
  issue.section_id
    ? adminPagePath(issue.page_key, `/sections/${issue.section_id}`)
    : adminPagePath(issue.page_key)

/** 페이지 발행 · 버전 화면 주소 (T-276, PM-06) */
export const versionsPagePath = (key: string): string => adminPagePath(key, '/versions')

/** 처음 비교 — 초안에 바뀐 것이 있으면 공개본(없으면 마지막) ↔ 초안, 아니면 바로 앞 버전 ↔ 마지막 */
export const defaultPair = (data: PageVersions): [string, string] | null => {
  const [latest, previous] = data.versions
  if (!latest) return null
  if (data.draft_version === null) return [String(data.published_version ?? latest.version), DRAFT_REF]
  if (!previous) return null
  return [String(previous.version), String(latest.version)]
}
