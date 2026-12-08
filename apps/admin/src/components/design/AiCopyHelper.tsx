import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { Button, toast } from '@cms/ui'
import { api } from '@/lib/api'
import { fieldLabel } from '@/lib/fieldLabels'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useFeatureStore } from '@/stores/featureStore'

/** 문구로 고칠 수 있는 칸 — 제목 · 부제 · 설명 · 버튼 글자 (주소 · 색 · 모양 칸은 뺀다) */
const COPY_FIELD = /(title|heading|subtitle|description|desc|text|label)$/
const NOT_COPY = /(url|style|color|align|image|icon|tab|link)/

export interface CopyField {
  field_key: string
  field_value: string | null
  value_type: string
}

export const copyFields = (settings: CopyField[]) =>
  settings.filter(
    (s) => s.value_type === 'STRING' && COPY_FIELD.test(s.field_key) && !NOT_COPY.test(s.field_key)
  )

const TONES: Record<string, string> = {
  professional: '전문적으로',
  warm: '따뜻하게',
  energetic: '활기차게',
}

interface AiCopyHelperProps {
  sectionType: string
  settings: CopyField[]
  /** 캔버스에서 고른 칸 — 문구 칸이면 처음 고른 칸으로 */
  selectedField: string | null
  /** 고른 문구를 그 칸에 저장 (초안) */
  onApply: (fieldKey: string, value: string) => Promise<void>
}

/**
 * 디자인 편집기 [AI 문구 도우미] (T-292, 원본 PM-03 와이어프레임) — 홈페이지 인라인 편집의
 * 문구 추천과 같은 서버(`/ai/suggest-copy`, 같은 한도). 고른 문구는 **초안**에만 들어가고
 * 발행해야 홈페이지에 보인다 (원본 수용 기준 10 — AI 결과 자동 공개 없음).
 */
export function AiCopyHelper({ sectionType, settings, selectedField, onApply }: AiCopyHelperProps) {
  const enabled = useFeatureStore((s) => s.isEnabled('AI_COPY_SUGGEST'))
  const fields = copyFields(settings)
  const [field, setField] = useState(
    () => fields.find((f) => f.field_key === selectedField)?.field_key ?? fields[0]?.field_key ?? ''
  )
  const [tone, setTone] = useState('professional')
  const [applying, setApplying] = useState<string | null>(null)
  const suggest = useMutation({
    mutationFn: async (): Promise<string[]> => {
      const { data } = await api.post('/v1/ai/suggest-copy', {
        section_type: sectionType,
        field,
        current_value: fields.find((f) => f.field_key === field)?.field_value ?? '',
        tone,
        count: 3,
      })
      return data.data.suggestions
    },
    onError: (err) =>
      toast.error(pickErrorMessage(err, 'AI 문구를 받지 못했어요. 직접 써 주세요.')),
  })

  if (!enabled || fields.length === 0) return null
  return (
    <section
      aria-label="AI 문구 도우미"
      className="space-y-2 rounded-lg border border-violet-200 bg-violet-50/50 p-3"
    >
      <p className="flex items-center gap-1 text-sm font-semibold text-violet-900">
        <Sparkles className="h-4 w-4" aria-hidden />
        AI 문구 도우미
      </p>
      <div className="flex gap-2">
        <label className="flex-1 text-xs">
          <span className="sr-only">칸</span>
          <select
            aria-label="칸"
            value={field}
            onChange={(e) => {
              setField(e.target.value)
              suggest.reset()
            }}
            className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
          >
            {fields.map((f) => (
              <option key={f.field_key} value={f.field_key}>
                {fieldLabel(f.field_key)}
              </option>
            ))}
          </select>
        </label>
        <select
          aria-label="말투"
          value={tone}
          onChange={(e) => setTone(e.target.value)}
          className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
        >
          {Object.entries(TONES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        loading={suggest.isPending}
        onClick={() => suggest.mutate()}
      >
        문구 추천받기
      </Button>
      {suggest.data && (
        <ul className="space-y-1.5" aria-label="추천 문구">
          {suggest.data.map((text) => (
            <li key={text} className="flex items-start gap-2 rounded-md bg-white p-2 text-sm">
              <span className="flex-1">{text}</span>
              <button
                type="button"
                disabled={applying !== null}
                className="shrink-0 text-xs font-medium text-blue-600 hover:underline disabled:opacity-50"
                onClick={async () => {
                  setApplying(text)
                  try {
                    await onApply(field, text)
                  } finally {
                    setApplying(null)
                  }
                }}
              >
                넣기
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-slate-500">
        넣은 문구는 초안이에요. 확인한 뒤 발행해야 홈페이지에 보여요.
      </p>
    </section>
  )
}
