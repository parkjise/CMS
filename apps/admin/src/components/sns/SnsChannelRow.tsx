import { type ReactNode, useEffect, useRef, useState } from 'react'
import { CheckCircle2, ExternalLink, Info, Loader2, Trash2 } from 'lucide-react'
import { useTestSnsUrl } from '@/hooks/useSns'
import { isValidSnsUrl, URL_FORMAT_ERROR } from '@/lib/snsChannels'

interface SnsChannelRowProps {
  label: string
  /** 채널 로고 (브랜드 색 바탕 — T-333 시안) */
  logo: ReactNode
  logoClass: string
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
  logo,
  logoClass,
  example,
  value,
  savedValue,
  onChange,
}: SnsChannelRowProps) {
  const [blurred, setBlurred] = useState(false)
  const [test, setTest] = useState<TestState>(null)
  const testMutation = useTestSnsUrl()
  // 검사마다 번호 — 주소가 바뀌면 번호를 올려 늦게 온 결과를 버린다 (T-336, QA 2026-12-17)
  const requestId = useRef(0)

  const url = value.trim()

  // 주소를 바꾸면(입력 · 되돌리기 · 변경 취소) 이전 검사 상태를 지운다 — 원래 주소로 돌아와도 다시 검사할 수 있게
  useEffect(() => {
    requestId.current += 1
    setTest(null)
  }, [url])
  const invalid = url !== '' && !isValidSnsUrl(url)
  const showError = invalid && blurred
  const removed = url === '' && savedValue.trim() !== ''
  const result = test && test.url === url ? test.result : null
  const inputId = `sns-${label}`
  const msgId = `${inputId}-msg`

  const handleTest = async () => {
    requestId.current += 1
    const id = requestId.current
    setTest({ url, result: 'pending' })
    let ok = false
    try {
      ok = await testMutation.mutateAsync(url)
    } catch {
      ok = false
    }
    if (requestId.current === id) setTest({ url, result: ok ? 'ok' : 'fail' })
  }

  return (
    <div className="grid grid-cols-[42px_minmax(0,1fr)] gap-3.5 border-t border-[#e9edf3] py-4 last:pb-0">
      <span
        className={`flex h-[42px] w-[42px] items-center justify-center rounded-xl text-[22px] font-black ${logoClass}`}
        aria-hidden
      >
        {logo}
      </span>

      <div className="min-w-0">
        <label htmlFor={inputId} className="text-[15px] font-semibold text-[#19253a]">
          {label}
        </label>
        <div className="mt-[7px] flex flex-wrap items-center gap-1.5 lg:flex-nowrap">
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
            className={`h-[39px] min-w-0 flex-1 basis-56 rounded-lg border px-3 text-sm placeholder:text-[#8b98aa] focus:outline focus:outline-[3px] focus:outline-offset-1 focus:outline-[#bfd3ff] ${
              showError ? 'border-[#c63540]' : 'border-[#d8e0eb]'
            }`}
          />
          {url !== '' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTest}
                disabled={invalid || result === 'pending'}
                aria-label={`${label} 연결 테스트`}
                className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d7dfea] bg-white px-[11px] text-[13px] font-semibold text-[#19253a] hover:bg-[#f0f5ff] hover:text-[#295ff5] disabled:cursor-default disabled:opacity-45 disabled:hover:bg-white disabled:hover:text-[#19253a]"
              >
                {result === 'pending' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {result === 'pending' ? '확인 중…' : '연결 테스트'}
              </button>
              <button
                type="button"
                onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                disabled={invalid}
                aria-label={`${label} 열기`}
                title="새 탭에서 열기"
                className="inline-flex h-[34px] items-center rounded-lg px-1.5 text-[#657389] hover:bg-[#f0f5ff] hover:text-[#295ff5] disabled:opacity-45"
              >
                <ExternalLink className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setBlurred(false)
                }}
                aria-label={`${label} 삭제`}
                title="삭제"
                className="inline-flex h-[34px] items-center rounded-lg px-1.5 text-[#657389] hover:bg-[#f0f5ff] hover:text-[#c63540]"
              >
                <Trash2 className="h-[18px] w-[18px]" />
              </button>
            </div>
          )}
        </div>

        <div id={msgId} aria-live="polite" className="mt-[5px] text-[13px]">
          {showError ? (
            <p className="text-[#c63540]">{URL_FORMAT_ERROR}</p>
          ) : removed ? (
            <p className="text-[#946018]">
              저장하면 이 주소를 사용하는 홈페이지 링크가 삭제됩니다.{' '}
              <button
                type="button"
                onClick={() => onChange(savedValue)}
                className="font-semibold text-[#295ff5] hover:underline"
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
            <p className="inline-flex items-center gap-1 text-[#946018]">
              <Info className="h-3.5 w-3.5" aria-hidden />
              확인 불가 — 자동으로 확인할 수 없습니다. 직접 열어 주소를 확인해 주세요.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}
