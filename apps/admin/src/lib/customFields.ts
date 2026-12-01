import { z } from 'zod'
import type { BoardField, ContentGroupSubField, FieldType, GroupSubFieldType } from '@cms/types'

/** 칸 값 다루기 (T-142-B) — 최종 판단은 서버(services/board_field.py), 여기는 바로 알려 주는 용도 */

export const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'TEXT', label: '짧은 글' },
  { value: 'TEXTAREA', label: '긴 글' },
  { value: 'NUMBER', label: '숫자' },
  { value: 'DATE', label: '날짜' },
  { value: 'SELECT', label: '하나 고르기' },
  { value: 'MULTI_SELECT', label: '여러 개 고르기' },
  { value: 'BOOLEAN', label: '예 / 아니오' },
  { value: 'RATING', label: '별점 (1~5)' },
  { value: 'IMAGE', label: '사진' },
  { value: 'PHONE', label: '연락처' },
  { value: 'EMAIL', label: '이메일' },
  { value: 'URL', label: '링크' },
]

/** 콘텐츠 유형 칸에만 있는 종류 (T-277) — 게시판 칸 목록(FIELD_TYPES)에는 넣지 않는다 */
export const RICH_TEXT_TYPE: { value: FieldType; label: string } = { value: 'RICH_TEXT', label: '서식 글' }
export const CONTENT_ONLY_TYPES: { value: FieldType; label: string }[] = [
  { value: 'VIDEO', label: '동영상' },
  { value: 'FILE', label: '파일' },
]

/** 콘텐츠끼리 잇는 칸 (T-278) — 콘텐츠 유형 칸 목록 끝에 */
export const CONTENT_LINK_TYPES: { value: FieldType; label: string }[] = [
  { value: 'REFERENCE', label: '콘텐츠 참조' },
  { value: 'GROUP', label: '반복 그룹' },
]

/** 반복 그룹 안 칸 종류 (T-278) — 서버 content_schema.GROUP_SUB_TYPES 와 같게 */
export const GROUP_SUB_TYPES: { value: GroupSubFieldType; label: string }[] = [
  { value: 'TEXT', label: '짧은 글' },
  { value: 'TEXTAREA', label: '긴 글' },
  { value: 'NUMBER', label: '숫자' },
  { value: 'DATE', label: '날짜' },
  { value: 'SELECT', label: '하나 고르기' },
  { value: 'BOOLEAN', label: '예 / 아니오' },
  { value: 'IMAGE', label: '사진' },
  { value: 'URL', label: '링크' },
]
export const MAX_GROUP_SUB_FIELDS = 10
export const MAX_GROUP_ROWS = 30
export const MAX_REFERENCES = 20

export const fieldTypeLabel = (value: string): string =>
  [...FIELD_TYPES, RICH_TEXT_TYPE, ...CONTENT_ONLY_TYPES, ...CONTENT_LINK_TYPES].find((t) => t.value === value)
    ?.label ?? value

export type GroupRow = Record<string, unknown>

/** 반복 그룹 한 줄이 비었는지 */
export const isEmptyRow = (row: GroupRow): boolean => Object.values(row).every((v) => isEmptyValue(v))

/** 반복 그룹 줄마다 필수 칸 (서버 content_schema.clean_group 과 같은 메시지) */
export function groupRowsError(subs: ContentGroupSubField[], rows: GroupRow[]): string | null {
  const kept = rows.filter((row) => !isEmptyRow(row))
  if (kept.length > MAX_GROUP_ROWS) return `반복 그룹은 ${MAX_GROUP_ROWS}줄까지 넣을 수 있어요.`
  for (const [index, row] of kept.entries()) {
    const missing = subs.find((sub) => sub.is_required && isEmptyValue(row[sub.key]))
    if (missing) return `${index + 1}번째 줄 ${missing.label}: 필수 칸입니다.`
  }
  return null
}

/** 서버로 보낼 줄 — 빈 줄 · 빈 칸은 빼고, 숫자 칸은 숫자로 */
export function cleanGroupRows(subs: ContentGroupSubField[], rows: GroupRow[]): GroupRow[] {
  return rows
    .map((row) =>
      Object.fromEntries(
        subs
          .filter((sub) => !isEmptyValue(row[sub.key]))
          .map((sub) => [sub.key, sub.field_type === 'NUMBER' ? Number(row[sub.key]) : row[sub.key]]),
      ),
    )
    .filter((row) => Object.keys(row).length > 0)
}

/** 동영상 주소 — 유튜브 · 비메오 · mp4/webm (서버 content_item._VIDEO_PATTERNS 와 같은 규칙) */
export const VIDEO_URL_PATTERNS = [
  /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)[A-Za-z0-9_-]{6,20}(?:[?&#]\S*)?$/,
  /^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?\d{5,12}(?:[?#]\S*)?$/,
  /^https:\/\/[^\s/]+\/\S+\.(?:mp4|webm)(?:\?\S*)?$/i,
]
export const MSG_VIDEO_URL = '유튜브 · 비메오 주소나 mp4 · webm 파일 주소(https://)를 넣어 주세요.'

export const usesChoices = (type: FieldType): boolean => type === 'SELECT' || type === 'MULTI_SELECT'

export const MAX_FIELDS = 20
const TEXT_MAX = 200
const TEXTAREA_MAX = 5000
export const MSG_REQUIRED = '필수 칸입니다.'

export type CustomValues = Record<string, unknown>

export const isEmptyValue = (value: unknown): boolean =>
  value === null ||
  value === undefined ||
  (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0)

const schemaOf = (field: BoardField): z.ZodType => {
  const choices = field.options.map((o) => o.value)
  switch (field.field_type) {
    case 'TEXT':
      return z.string().max(TEXT_MAX, `${TEXT_MAX}자 이하로 입력해주세요.`)
    case 'TEXTAREA':
      return z.string().max(TEXTAREA_MAX, `${TEXTAREA_MAX}자 이하로 입력해주세요.`)
    case 'NUMBER': {
      let schema = z.coerce.number({ invalid_type_error: '올바른 숫자가 아닙니다.' })
      if (field.min !== null) schema = schema.min(field.min, `${field.min} 이상이어야 합니다.`)
      if (field.max !== null) schema = schema.max(field.max, `${field.max} 이하여야 합니다.`)
      return schema
    }
    case 'DATE':
      return z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '올바른 날짜가 아닙니다.')
    case 'SELECT':
      return z.string().refine((v) => choices.includes(v), '선택할 수 없는 값입니다.')
    case 'MULTI_SELECT':
      return z.array(z.string()).refine((v) => v.every((c) => choices.includes(c)), '선택할 수 없는 값입니다.')
    case 'BOOLEAN':
      return z.boolean()
    case 'RATING':
      return z.coerce.number().int().min(1).max(5)
    case 'IMAGE':
      return z.string().regex(/^(https?:\/\/|\/(?!\/))/i, '사진 주소가 올바르지 않습니다.')
    case 'PHONE':
      return z.string().regex(/^\s*\+?[0-9][0-9\- ()]{5,18}[0-9]\s*$/, '올바른 연락처가 아닙니다.')
    case 'EMAIL':
      return z.string().regex(/^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$/, '올바른 이메일 주소가 아닙니다.')
    case 'URL':
      return z.string().regex(/^\s*https?:\/\/[^\s/]+\S*\s*$/i, 'http:// 또는 https:// 로 시작하는 주소를 입력해주세요.')
    case 'RICH_TEXT':
      // 노드 목록 — 허용 서식 · 길이는 서버가 본다
      return z.array(z.unknown())
    case 'VIDEO':
      return z.string().refine((v) => VIDEO_URL_PATTERNS.some((p) => p.test(v.trim())), MSG_VIDEO_URL)
    case 'FILE':
      return z.object({ id: z.string() }).passthrough()
    case 'REFERENCE':
      // 콘텐츠 id 목록 (T-278) — 있는지는 서버가 본다
      return z
        .array(z.string())
        .refine((v) => field.multiple || v.length <= 1, '이 칸은 콘텐츠를 하나만 고를 수 있어요.')
        .refine((v) => v.length <= MAX_REFERENCES, `콘텐츠는 ${MAX_REFERENCES}개까지 고를 수 있어요.`)
    case 'GROUP':
      return z.array(z.record(z.unknown())).superRefine((rows, ctx) => {
        const message = groupRowsError(field.sub_fields ?? [], rows)
        if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, message })
      })
  }
}

interface ValidateOptions {
  /** 공개로 저장하는지 — 필수 칸은 공개할 때만 본다 */
  publishing: boolean
  /** 한 번도 공개한 적 없는 글인지 — 아니면 있던 값을 비우는 것만 막는다 (기획서 8.4) */
  first: boolean
  stored: CustomValues
}

/** 칸별 오류 메시지 {field_key: 메시지} */
export function validateCustomValues(
  fields: BoardField[],
  values: CustomValues,
  { publishing, first, stored }: ValidateOptions,
): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const field of fields) {
    const key = field.field_key
    const value = values[key]
    if (isEmptyValue(value)) {
      if (field.is_required && publishing && (first || key in stored)) errors[key] = MSG_REQUIRED
      continue
    }
    const parsed = schemaOf(field).safeParse(value)
    if (!parsed.success) errors[key] = parsed.error.issues[0]?.message ?? '값이 올바르지 않습니다.'
  }
  return errors
}

/** 서버로 보낼 값 — 빈 칸은 null 로 보내 비운다. 숫자는 입력칸이 글자라 숫자로 바꾼다 */
export function toCustomData(fields: BoardField[], values: CustomValues): CustomValues {
  return Object.fromEntries(
    fields.map(({ field_key: key, field_type: type }) => {
      const value = values[key]
      if (isEmptyValue(value)) return [key, null]
      if (type === 'GROUP') {
        const field = fields.find((f) => f.field_key === key)
        const rows = cleanGroupRows(field?.sub_fields ?? [], value as GroupRow[])
        return [key, rows.length ? rows : null]
      }
      return [key, type === 'NUMBER' || type === 'RATING' ? Number(value) : value]
    }),
  )
}

/** 폼 시작 값 — 새 글은 기본값, 고치는 글은 저장된 값 */
export function initialCustomValues(fields: BoardField[], stored: CustomValues | null): CustomValues {
  return Object.fromEntries(
    fields.map((field) => {
      const value = stored ? stored[field.field_key] : field.default_value
      if (value !== undefined && value !== null) return [field.field_key, value]
      if (['MULTI_SELECT', 'REFERENCE', 'GROUP'].includes(field.field_type)) return [field.field_key, []]
      if (field.field_type === 'BOOLEAN') return [field.field_key, null]
      return [field.field_key, '']
    }),
  )
}

/** 글 목록에 보여 줄 값 글자 */
export function fieldValueLabel(field: BoardField, value: unknown): string {
  const nameOf = (v: unknown) => field.options.find((o) => o.value === v)?.label ?? String(v)
  if (field.field_type === 'BOOLEAN') return value ? '예' : '아니오'
  if (field.field_type === 'RATING') return `★${Number(value)}`
  if (field.field_type === 'IMAGE') return '사진 있음'
  if (field.field_type === 'SELECT') return nameOf(value)
  if (field.field_type === 'MULTI_SELECT' && Array.isArray(value)) return value.map(nameOf).join(', ')
  if (field.field_type === 'REFERENCE' && Array.isArray(value)) return `콘텐츠 ${value.length}개`
  if (field.field_type === 'GROUP' && Array.isArray(value)) return `${value.length}줄`
  return String(value)
}

/** 서버 오류의 칸 이름 — custom_data.field_1 → field_1 */
export function customFieldOfError(error: unknown): string | null {
  const field = (error as { response?: { data?: { error?: { field?: unknown } } } })?.response?.data?.error?.field
  return typeof field === 'string' && field.startsWith('custom_data.') ? field.slice('custom_data.'.length) : null
}

/** 새 선택지의 내부 값 — 이름을 바꿔도 글의 값이 그대로이도록 이름과 따로 둔다 */
export function nextOptionValue(used: string[]): string {
  let number = 1
  while (used.includes(`opt_${number}`)) number += 1
  return `opt_${number}`
}
