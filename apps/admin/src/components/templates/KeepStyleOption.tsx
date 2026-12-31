import type { SwitchStyleMove } from '@/hooks/useTemplates'
import { pathLabel } from '@/lib/fieldPath'
import { DEVICE_LABEL, STYLE_FIELDS, type StyleDevice } from '@/lib/styleSchema'

interface KeepStyleOptionProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** 전환 확인 계산 결과 — 아직 못 읽었으면 없음 */
  styles?: SwitchStyleMove[]
  loading?: boolean
  disabled?: boolean
}

const fieldLabel = (key: string): string =>
  STYLE_FIELDS.find((f) => f.key === key)?.label ?? key

// 글자 스타일(T-378b)은 기기가 아니라 'text' — 칸 경로를 화면 이름으로
const PART_LABEL: Record<string, string> = {
  text: '글자',
  move: '옮긴 자리',
  groups: '자동 간격 묶음',
  link: '링크',
  look: '블록 모양',
  anim: '애니메이션',
  hover: '마우스 올렸을 때',
  cards: '카드 묶음',
  card: '카드 하나',
}
const deviceLabel = (device: string): string =>
  PART_LABEL[device] ?? DEVICE_LABEL[device as StyleDevice] ?? device
// 애니메이션(T-409)은 칸 경로 또는 '*'(블록 전체)
const keyLabel = (device: string, key: string): string =>
  device === 'anim' && key === '*'
    ? '블록 전체'
    : device === 'text' || device === 'move' || device === 'link' || device === 'anim' || device === 'hover'
      ? pathLabel(key)
      : device === 'groups'
        ? '묶음'
        : device === 'cards' || device === 'card'
          ? '카드'
        : fieldLabel(key)

/**
 * 내가 정한 디자인 유지 (T-373, QA P1-02)
 * - 기본은 꺼짐 — 새 템플릿 디자인으로 바뀐다
 * - 켜면 직접 바꾼 글자 크기 · 굵기 · 색 · 여백을 새 템플릿의 같은 블록에 옮기고,
 *   못 옮기는 값은 바꾸기 전에 이유와 함께 보여 준다 (서버가 적용과 같은 계산으로 돌려준 목록)
 */
const KeepStyleOption = ({
  checked,
  onChange,
  styles,
  loading = false,
  disabled = false,
}: KeepStyleOptionProps) => {
  const moved = (styles ?? []).filter((s) => s.kept_count > 0)
  const dropped = (styles ?? []).filter((s) => s.dropped.length > 0)
  return (
    <div className="rounded-lg border border-slate-200 p-3 text-sm">
      <label className="flex cursor-pointer gap-3">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5"
        />
        <span>
          <span className="block font-medium text-slate-900">내가 정한 디자인 유지</span>
          <span className="text-slate-600">
            직접 바꾼 글자 크기 · 굵기 · 색 · 여백을 새 템플릿의 같은 블록에 옮겨요. 끄면 새
            템플릿 디자인으로 바뀌어요.
          </span>
        </span>
      </label>
      {checked && (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3" aria-live="polite">
          {loading && !styles ? (
            <p className="text-slate-500">옮길 디자인을 확인하고 있어요…</p>
          ) : (styles ?? []).length === 0 ? (
            <p className="text-slate-600">직접 바꾼 블록 디자인이 없어요.</p>
          ) : (
            <>
              {moved.length > 0 && (
                <p className="text-slate-700">블록 {moved.length}개의 디자인을 옮겨요.</p>
              )}
              {dropped.length > 0 && (
                <div>
                  <p className="font-medium text-amber-800">옮기지 못하는 값</p>
                  <ul className="mt-1 space-y-1 text-slate-600">
                    {dropped.map((block) => (
                      <li key={block.section_id}>
                        <span className="font-medium text-slate-800">
                          {block.page_title} · {block.label}
                        </span>
                        <ul className="ml-3">
                          {block.dropped.map((d) => (
                            <li key={`${d.device}-${d.key}`}>
                              {deviceLabel(d.device)} {keyLabel(d.device, d.key)} — {d.message}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default KeepStyleOption
