/** AI 문구 추천 (T-292 → T-377 스튜디오 AI 패널) — 홈페이지 인라인 편집과 같은 서버 `/ai/suggest-copy` */

/** 문구로 고칠 수 있는 칸 — 제목 · 부제 · 설명 · 버튼 글자 (주소 · 색 · 모양 칸은 뺀다) */
const COPY_FIELD = /(title|heading|subtitle|description|desc|text|label)$/
const NOT_COPY = /(url|style|color|align|image|icon|tab|link)/

export interface CopyField {
  field_key: string
  field_value: string | null
  value_type: string
}

export const copyFields = <T extends CopyField>(settings: T[]): T[] =>
  settings.filter(
    (s) => s.value_type === 'STRING' && COPY_FIELD.test(s.field_key) && !NOT_COPY.test(s.field_key)
  )

/** 직접 쓴 요청 글자 수 (T-385) — 서버 `instruction` 칸과 같다 */
export const INSTRUCTION_MAX = 500

/** 빠른 요청 — 서버가 받는 말투 셋. 직접 쓴 요청은 말투 없이(기본 전문적인) 요청 문장으로 보낸다 */
export const TONES: { key: 'professional' | 'warm' | 'energetic'; label: string }[] = [
  { key: 'professional', label: '전문적인 말투로' },
  { key: 'warm', label: '따뜻한 말투로' },
  { key: 'energetic', label: '활기찬 말투로' },
]
