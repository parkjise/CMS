import { useRef, useState } from 'react'
import { CheckCircle2, ExternalLink, Info, Loader2, type LucideIcon, Trash2 } from 'lucide-react'
import { Button } from '@cms/ui'
import { useTestSnsUrl } from '@/hooks/useSns'
import { isValidSnsUrl, URL_FORMAT_ERROR } from '@/lib/snsChannels'

interface SnsChannelRowProps {
  label: string
  icon: LucideIcon
  iconBg: string
  /** 빈 칸에 흐리게 보이는 예시 (저장하지 않는다) */
  example: string
  value: string
  /** 마지막으로 저장한 주소 — 지우면 [되돌리기]로 돌아온다 */
  savedValue: string
  onChange: (v: string) => void
}

type TestState = { url: string; result: 'pending' | 'ok' | 'fail' } | null

/**
 * SNS 채널 한 줄 (AD-03, T-331 — SNS 기획서 v1.0 4장).
 * 스위치 없이 입력칸이 늘 보인다. 주소를 넣으면 등록, 비우면 저장할 때 삭제.
 */
export function SnsChannelRow({
  label,
  icon: Icon,
  iconBg,
  example,
  value,
  savedValue,
  onChange,
}: SnsChannelRowProps) {
  const [blurred, setBlurred] = useState(false)
  const [test, setTest] = useState<TestState>(null)
  const testMutation = useTestSnsUrl()
  // 검사 중에 주소를 바꾸면 늦게 온 결과를 버린다
  const latest = useRef(value)
  latest.current = value

  const url = value.trim()
  const invalid = url !== '' && !isValidSnsUrl(url)
  const showError = invalid && blurred
  const removed = url === '' && savedValue.trim() !== ''
  const result = test && test.url === url ? test.result : null
  const inputId = `sns-${label}`
  const msgId = `${inputId}-msg`

  const handleTest = async () => {
    setTest({ url, result: 'pending' })
    let ok = false
    try {
      ok = await testMutation.mutateAsync(url)
    } catch {
      ok = false
    }
    if (latest.current.trim() === url) setTest({ url, result: ok ? 'ok' : 'fail' })
  }

  return (
    <div className="flex gap-3 border-t border-slate-100 py-4 first:border-t-0">
      <span
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md ${iconBg}`}
        aria-hidden
      >
        <Icon className="h-5 w-5" />
      </span>

      <div className="min-w-0 flex-1">
        <label htmlFor={inputId} className="text-sm font-medium text-slate-900">
          {label}
        </label>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <input
            id={inputId}
            type="url"
            inputMode="url"
            spellCheck={false}
            value={value}
            placeholder={example}
            aria-label={`${label} 주소`}
            aria-invalid={showError}
            aria-describedby={msgId}
            onChange={(e) => {
              onChange(e.target.value)
              setBlurred(false)
            }}
            onBlur={() => setBlurred(true)}
            className={`h-10 min-w-0 flex-1 basis-60 rounded-md border px-3 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-200 ${
              showError ? 'border-rose-500' : 'border-slate-300'
            }`}
          />
          {url !== '' && (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleTest}
                disabled={invalid || result === 'pending'}
                aria-label={`${label} 연결 테스트`}
              >
                {result === 'pending' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {result === 'pending' ? '확인 중…' : '연결 테스트'}
              </Button>
              <button
                type="button"
                onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                disabled={invalid}
                aria-label={`${label} 열기`}
                title="새 탭에서 열기"
                className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
              >
                <ExternalLink className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setBlurred(false)
                }}
                aria-label={`${label} 삭제`}
                title="삭제"
                className="rounded-md p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div id={msgId} aria-live="polite" className="mt-1 text-xs">
          {showError ? (
            <p className="text-rose-600">{URL_FORMAT_ERROR}</p>
          ) : removed ? (
            <p className="text-amber-700">
              저장하면 이 주소를 사용하는 홈페이지 링크가 삭제됩니다.{' '}
              <button
                type="button"
                onClick={() => onChange(savedValue)}
                className="font-medium text-blue-600 underline-offset-2 hover:underline"
              >
                되돌리기
              </button>
            </p>
          ) : result === 'ok' ? (
            <p className="inline-flex items-center gap-1 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              응답 확인
            </p>
          ) : result === 'fail' ? (
            <p className="inline-flex items-center gap-1 text-amber-700">
              <Info className="h-3.5 w-3.5" aria-hidden />
              확인 불가 — 자동으로 확인할 수 없습니다. 직접 열어 주소를 확인해 주세요.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}
