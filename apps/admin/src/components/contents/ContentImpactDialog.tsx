import { Button, Modal } from '@cms/ui'
import { UsageList } from '@/components/contents/UsageList'
import type { ContentFieldsImpact } from '@/hooks/useContentTypes'
import { changeText, impactText } from '@/lib/contentSchema'

interface ContentImpactDialogProps {
  impact: ContentFieldsImpact
  saving: boolean
  onSave: () => void
  onClose: () => void
}

/** 칸 저장 전 영향 (T-278, CM-03 '변경 영향 분석') — 막히는 변경이 있으면 저장할 수 없다 */
export function ContentImpactDialog({ impact, saving, onSave, onClose }: ContentImpactDialogProps) {
  const { changes, sections, blocked } = impact
  return (
    <Modal open onClose={onClose} title="칸 저장 전 확인" size="md">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {blocked
            ? '값이 있어 바꿀 수 없는 변경이 있어요. 표시한 줄을 되돌리고 다시 저장해 주세요.'
            : `저장하면 칸 구성이 버전 ${impact.next_version}(으)로 바뀌어요.`}
        </p>
        <ul className="space-y-2" aria-label="바뀌는 점">
          {changes.map((change, i) => {
            const effect = impactText(change)
            return (
              <li
                key={`${change.kind}-${change.field_key}-${i}`}
                className={`rounded-md border px-3 py-2 text-sm ${
                  change.blocking ? 'border-rose-200 bg-rose-50' : 'border-slate-200'
                }`}
              >
                <p className="font-medium text-slate-800">{changeText(change)}</p>
                {effect && <p className="mt-0.5 text-slate-600">{effect}</p>}
                {change.blocking && (
                  <p className="mt-0.5 text-rose-700" role="alert">
                    {change.message}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
        {sections.length > 0 && (
          <div>
            <p className="text-sm font-medium text-slate-700">
              이 유형을 보여 주는 섹션 {sections.length}개 — 칸 이름 · 순서가 홈페이지에도 바뀌어요
            </p>
            <div className="text-sm text-slate-600">
              <UsageList usage={sections} />
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            {blocked ? '확인' : '취소'}
          </Button>
          {!blocked && (
            <Button type="button" onClick={onSave} loading={saving}>
              그래도 저장
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
