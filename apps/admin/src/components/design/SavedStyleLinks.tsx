import { Unlink } from 'lucide-react'
import type { SectionStyle } from '@/lib/styleSchema'
import {
  type SavedStyles,
  type SavedTextId,
  SAVED_TEXT_IDS,
  detachPreset,
  isSavedColorLink,
  linkPreset,
  presetOf,
  textOf,
  usageText,
} from '@/lib/savedStyles'

/**
 * 요소 디자인 칸의 저장한 스타일 연결 (T-414b, 스튜디오 기획 16.7-13) — [글자 스타일] 고르기 · 저장한 색 견본.
 * 연결한 글은 스타일 값이 보이고, 따로 고치면 지금 모양을 그 글에 옮겨 적고 연결을 푼다.
 */
export function PresetRow({
  field,
  style,
  styles,
  usage,
  onChange,
}: {
  field: string
  style: SectionStyle
  styles: SavedStyles
  usage: Record<string, number>
  onChange: (next: SectionStyle, what: string) => void
}) {
  const preset = presetOf(style, field)
  const text = preset ? textOf(styles, preset) : undefined
  return (
    <>
      <div className="fg-lb">글자 스타일</div>
      <div className="fg-row r3" data-testid="preset-row">
        <label className="fg-in fg-sel">
          <select
            aria-label="글자 스타일"
            value={preset ?? ''}
            onChange={(e) => {
              const id = e.target.value as SavedTextId | ''
              if (!id) onChange(detachPreset(style, field, styles), '글자 스타일 연결 풀기')
              else if ((SAVED_TEXT_IDS as readonly string[]).includes(id)) {
                onChange(
                  linkPreset(style, field, id),
                  `글자 스타일 '${textOf(styles, id)?.name ?? id}'`
                )
              }
            }}
          >
            <option value="">스타일 없음</option>
            {styles.texts.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.size}px
              </option>
            ))}
          </select>
        </label>
        <span className="fg-note self-center">
          {preset ? `${usageText(usage[preset])}에서 씀` : ''}
        </span>
        {preset ? (
          <button
            type="button"
            className="fg-iconbtn"
            title="스타일과 끊기 — 이 글만 따로"
            aria-label="글자 스타일 연결 풀기"
            onClick={() => onChange(detachPreset(style, field, styles), '글자 스타일 연결 풀기')}
          >
            <Unlink className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : (
          <span />
        )}
      </div>
      {text && (
        <p className="fg-note new" style={{ margin: '-2px 0 8px' }}>
          &apos;{text.name}&apos; 스타일을 따라요. 아래 칸을 고치면 이 글만 연결이 풀려요 — 스타일
          자체는 아무것도 안 골랐을 때 [저장한 스타일]에서 고쳐요.
        </p>
      )}
    </>
  )
}

export function SavedColorChips({
  label,
  value,
  styles,
  usage,
  onPick,
}: {
  label: string
  value: string | undefined
  styles: SavedStyles
  usage: Record<string, number>
  onPick: (v: string) => void
}) {
  const linked = isSavedColorLink(value)
    ? styles.colors.find((c) => `@${c.id}` === value)
    : undefined
  return (
    <>
      <div className="mt-1.5 grid grid-cols-4 gap-1" role="group" aria-label={`${label} 저장한 색`}>
        {styles.colors.map((c) => {
          const on = `@${c.id}` === value
          return (
            <button
              key={c.id}
              type="button"
              title={`저장한 색 '${c.name}' 쓰기`}
              aria-label={`${label} 저장한 색 ${c.name}`}
              aria-pressed={on}
              className={`flex h-6 min-w-0 items-center gap-1 rounded-[5px] border px-1 text-[10px] ${
                on
                  ? 'border-[#0d99ff] bg-[#e5f4ff] text-[#0b6fc2]'
                  : 'border-[#e6e6e6] text-[#5c5c5c]'
              }`}
              onClick={() => onPick(`@${c.id}`)}
            >
              <i
                className="h-3 w-3 shrink-0 rounded-sm"
                style={{ background: c.value, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.12)' }}
              />
              <span className="truncate">{c.name}</span>
            </button>
          )
        })}
      </div>
      {linked && (
        <p className="fg-note" style={{ marginTop: 4 }}>
          저장한 색 &apos;{linked.name}&apos;을 써요 — 그 색을 고치면 {usageText(usage[linked.id])}
          이 같이 바뀌어요.
        </p>
      )}
    </>
  )
}
