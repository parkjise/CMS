import type { DraftSection } from '@/hooks/usePageDraft'
import { type FieldGroup, GROUP_GAP_MAX, removeGroup, setGroup } from '@/lib/fieldGroup'
import type { SectionStyle } from '@/lib/styleSchema'
import { NumIn, Seg } from './ElementDesignPanel'
import { I } from './elementIcons'
import { Sec } from './elementPanelParts'

interface GroupSecProps {
  section: DraftSection
  group: FieldGroup
  style: SectionStyle
  onChange: (after: SectionStyle, key: string, label: string) => void
}

/**
 * 자동 간격 묶음 칸 (T-408b, 목업 groupSec) — 묶인 요소를 고르면. 방향 · 간격 바꾸기, [묶음 풀기].
 * 홈페이지가 그린 뒤 재서 칸 사이를 맞추므로 숨기거나 글이 길어져도 간격이 그대로다
 */
export function GroupSec({ section, group, style, onChange }: GroupSecProps) {
  const label = (what: string) => `${section.label} · 자동 간격 묶음 ${what}`
  return (
    <Sec title="자동 간격 묶음">
      <div className="fg-row">
        <Seg
          label="묶음 방향"
          value={group.dir}
          options={[
            ['v', '세로', '세로로 쌓기'],
            ['h', '가로', '가로로 놓기'],
          ]}
          onPick={(v) =>
            onChange(
              setGroup(style, group.id, { dir: v === 'h' ? 'h' : 'v' }),
              `groups.${group.id}.dir`,
              label('방향')
            )
          }
        />
        <NumIn
          label="묶음 간격"
          unit="px"
          value={group.gap}
          min={0}
          max={GROUP_GAP_MAX}
          onChange={(v) =>
            onChange(
              setGroup(style, group.id, { gap: v ?? 0 }),
              `groups.${group.id}.gap`,
              label('간격')
            )
          }
        />
      </div>
      <p className="fg-note">
        {group.fields.length}개가 묶여 있어요. 하나를 숨기거나 글이 길어지면 나머지가 저절로 간격을
        맞춰요. 하나를 끌면 묶음 전체가 같이 움직여요.
      </p>
      <button
        type="button"
        className="fg-btn"
        style={{ marginTop: 6 }}
        onClick={() => onChange(removeGroup(style, group.id), `groups.${group.id}`, label('풀기'))}
      >
        {I.minus}
        <span>묶음 풀기</span>
      </button>
    </Sec>
  )
}
