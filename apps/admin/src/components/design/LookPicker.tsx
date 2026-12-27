import { useMemo, useState } from 'react'
import { Check, LayoutTemplate } from 'lucide-react'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useChooseLook, usePreviewHandlers } from '@/hooks/useChooseLook'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useTemplateLooks } from '@/hooks/useTemplateLooks'
import {
  type LookGroup,
  type LookOption,
  MOOD_LABEL,
  currentLook,
  lookKindOf,
  tagText,
} from '@/lib/looks'
import type { SectionStyle } from '@/lib/styleSchema'

interface LookPickerProps {
  pageId: string
  section: DraftSection
}

/**
 * 블록 [디자인 교체] (T-388, 스튜디오 기획 13장) — 같은 글 · 사진을 다르게 그리는 모양 고르기.
 * 고르면 캔버스에 바로(저장 뒤 다시 그림) · 되돌리기(⌘Z) 기록 · 공개 전까지 초안.
 * 다른 모양이 없거나 보기 전용 계정이면 흐리게 하고 이유를 보여 준다.
 */
export function LookPicker({ pageId, section }: LookPickerProps) {
  const looks = useTemplateLooks()
  const group = looks.data?.blocks?.[lookKindOf(section)]
  if (looks.isLoading) return null
  return (
    <section aria-labelledby="look-picker-title" className="space-y-2">
      <h3
        id="look-picker-title"
        className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500"
      >
        <LayoutTemplate className="h-3.5 w-3.5" aria-hidden />
        디자인 교체
      </h3>
      {group ? (
        <LookChoices pageId={pageId} section={section} group={group} />
      ) : (
        <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
          이 블록은 아직 다른 모양이 없어요. 글 · 사진 · 여백은 아래에서 바꿀 수 있어요.
        </p>
      )}
    </section>
  )
}

function LookChoices({ pageId, section, group }: LookPickerProps & { group: LookGroup }) {
  const canEdit = useCanEdit()
  const current = currentLook(group, section.style as SectionStyle | null)
  const moods = useMemo(
    () => [
      ...new Set(
        group.looks.map((l) => l.tags.mood).filter((m): m is NonNullable<typeof m> => Boolean(m))
      ),
    ],
    [group]
  )
  const [mood, setMood] = useState<string | null>(null)
  const shown = mood ? group.looks.filter((l) => l.tags.mood === mood) : group.looks

  const chooseLook = useChooseLook(pageId)
  const preview = usePreviewHandlers()
  const choose = (look: LookOption) => {
    if (!canEdit || look.key === current) return
    chooseLook(section, group, look)
  }

  return (
    <div className="space-y-2">
      {moods.length > 1 && (
        <div role="group" aria-label="분위기로 거르기" className="flex flex-wrap gap-1">
          {[null, ...moods].map((m) => (
            <button
              key={m ?? 'all'}
              type="button"
              aria-pressed={mood === m}
              onClick={() => setMood(m)}
              className={`h-6 rounded-full border px-2.5 text-[11px] font-medium ${
                mood === m
                  ? 'border-slate-800 bg-slate-800 text-white'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {m ? (MOOD_LABEL[m] ?? m) : '전체'}
            </button>
          ))}
        </div>
      )}
      <ul className="space-y-1.5" aria-label={`${section.label} 모양`}>
        {shown.map((look) => {
          const on = look.key === current
          return (
            <li key={look.key}>
              <button
                type="button"
                aria-pressed={on}
                // 보기 전용도 미리 보기는 된다 — disabled 면 마우스 올림을 받지 못한다
                aria-disabled={!canEdit && !on}
                onClick={() => choose(look)}
                {...preview(section.id, look)}
                className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${
                  on ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-400'
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300'
                  }`}
                >
                  {on && <Check className="h-3 w-3" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-900">
                    {look.label}
                    {look.key === group.default && (
                      <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                        처음 모양
                      </span>
                    )}
                  </span>
                  {tagText(look.tags) && (
                    <span className="block text-[11px] text-slate-500">{tagText(look.tags)}</span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-[11px] leading-relaxed text-slate-500">
        {canEdit
          ? '글 · 사진은 그대로예요. 새 모양의 빈 사진 칸엔 예시 사진이 들어가요. 공개 전까지는 초안이에요.'
          : '보기 전용 계정이라 모양을 바꿀 수 없어요.'}
      </p>
    </div>
  )
}
