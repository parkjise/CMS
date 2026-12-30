import { Link } from 'react-router'
import { AlertTriangle, XCircle } from 'lucide-react'
import { Button, Modal } from '@cms/ui'
import type { CheckIssue, PageCheck } from '@/hooks/usePageVersions'
import { issueLink } from '@/lib/pageVersions'

/** 방문자가 누르면 못 가는 링크 — 없는 · 휴지통 · 비공개 페이지 (서버 page_check) */
const BROKEN_LINK = new Set(['LINK_BROKEN', 'LINK_TRASHED', 'LINK_PRIVATE'])

interface PublishCheckDialogProps {
  title: string
  check: PageCheck
  /** 경고만 있을 때 [그래도 발행] — 오류가 있으면 보이지 않는다 */
  onPublish: () => void
  onClose: () => void
  publishing?: boolean
  /** 페이지 말고 함께 공개될 것 — "떠 있는 요소 위치 변경됨" (T-380c) */
  notes?: string[]
  /** 있으면 [고치기]가 링크 대신 이것을 부른다 — 스튜디오에서 그 블록 고르기 (T-396b) */
  onIssue?: (issue: CheckIssue) => void
}

/**
 * 발행 전 검사 결과 (T-276, 페이지 기획서 PM-06) — 오류는 고쳐야 발행되고, 경고는 확인 뒤 발행할 수 있다.
 * 문제마다 그 섹션 편집 화면으로 가는 링크를 둔다.
 */
export function PublishCheckDialog({
  title,
  check,
  onPublish,
  onClose,
  publishing,
  notes = [],
  onIssue,
}: PublishCheckDialogProps) {
  const blocked = check.errors.length > 0
  const issues = check.errors.length + check.warnings.length
  // 고칠 링크 (T-417c, 목업 '발행 전에 고칠 링크 N개') — 지운 페이지 · 섹션 · 글로 가는 링크
  const brokenLinks = [...check.errors, ...check.warnings].filter((issue) => BROKEN_LINK.has(issue.code)).length
  return (
    <Modal open onClose={onClose} title={title} size="md">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {blocked
            ? `고쳐야 발행할 수 있는 문제가 ${check.errors.length}개 있어요.`
            : issues
              ? `확인해 볼 곳이 ${check.warnings.length}개 있어요. 그대로 발행해도 돼요.`
              : '이대로 발행할까요?'}
        </p>
        {brokenLinks > 0 && (
          <p role="note" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            <b className="mb-0.5 block text-sm">고칠 링크 {brokenLinks}개</b>
            없는 곳으로 가는 링크가 있어요. 방문자가 누르면 &lsquo;없는 페이지&rsquo;가 떠요. [고치기]로 그 요소를 골라 고쳐요.
          </p>
        )}
        {notes.length > 0 && (
          <ul aria-label="함께 공개" className="space-y-1 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
        {blocked && <IssueList label="오류 (발행 막힘)" issues={check.errors} tone="error" onIssue={onIssue} />}
        {check.warnings.length > 0 && (
          <IssueList label="경고" issues={check.warnings} tone="warning" onIssue={onIssue} />
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            {blocked ? '확인' : '취소'}
          </Button>
          {!blocked && (
            <Button type="button" onClick={onPublish} disabled={publishing}>
              {issues ? '그래도 발행' : '발행'}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}

function IssueList({
  label,
  issues,
  tone,
  onIssue,
}: {
  label: string
  issues: CheckIssue[]
  tone: 'error' | 'warning'
  onIssue?: (issue: CheckIssue) => void
}) {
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
            {issue.section_id &&
              (onIssue ? (
                <button
                  type="button"
                  onClick={() => onIssue(issue)}
                  className="shrink-0 text-xs font-medium text-blue-600 hover:underline"
                >
                  고치기
                </button>
              ) : (
                <Link to={issueLink(issue)} className="shrink-0 text-xs font-medium text-blue-600 hover:underline">
                  고치기
                </Link>
              ))}
          </li>
        ))}
      </ul>
    </section>
  )
}
