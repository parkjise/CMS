import { Link } from 'react-router'
import { AlertTriangle, XCircle } from 'lucide-react'
import { Button, Modal } from '@cms/ui'
import type { CheckIssue, PageCheck } from '@/hooks/usePageVersions'
import { issueLink } from '@/lib/pageVersions'

interface PublishCheckDialogProps {
  title: string
  check: PageCheck
  /** 경고만 있을 때 [그래도 발행] — 오류가 있으면 보이지 않는다 */
  onPublish: () => void
  onClose: () => void
  publishing?: boolean
}

/**
 * 발행 전 검사 결과 (T-276, 페이지 기획서 PM-06) — 오류는 고쳐야 발행되고, 경고는 확인 뒤 발행할 수 있다.
 * 문제마다 그 섹션 편집 화면으로 가는 링크를 둔다.
 */
export function PublishCheckDialog({ title, check, onPublish, onClose, publishing }: PublishCheckDialogProps) {
  const blocked = check.errors.length > 0
  return (
    <Modal open onClose={onClose} title={title} size="md">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {blocked
            ? `고쳐야 발행할 수 있는 문제가 ${check.errors.length}개 있어요.`
            : `확인해 볼 곳이 ${check.warnings.length}개 있어요. 그대로 발행해도 돼요.`}
        </p>
        {blocked && <IssueList label="오류 (발행 막힘)" issues={check.errors} tone="error" />}
        {check.warnings.length > 0 && <IssueList label="경고" issues={check.warnings} tone="warning" />}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            {blocked ? '확인' : '취소'}
          </Button>
          {!blocked && (
            <Button type="button" onClick={onPublish} disabled={publishing}>
              그래도 발행
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}

function IssueList({ label, issues, tone }: { label: string; issues: CheckIssue[]; tone: 'error' | 'warning' }) {
  const Icon = tone === 'error' ? XCircle : AlertTriangle
  const color = tone === 'error' ? 'text-red-600' : 'text-amber-600'
  return (
    <section aria-label={label}>
      <h3 className={`mb-1.5 text-xs font-semibold ${color}`}>{label}</h3>
      <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {issues.map((issue, i) => (
          <li key={`${issue.code}-${issue.section_id}-${issue.field_key}-${i}`} className="flex items-start gap-2 px-3 py-2 text-sm">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} aria-hidden />
            <div className="min-w-0 flex-1">
              {issue.section_label && <p className="text-xs text-slate-500">{issue.section_label}</p>}
              <p className="text-slate-800">{issue.message}</p>
            </div>
            {issue.section_id && (
              <Link to={issueLink(issue)} className="shrink-0 text-xs font-medium text-blue-600 hover:underline">
                고치기
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
