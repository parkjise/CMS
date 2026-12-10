import type { PageAccessLevel } from '@/hooks/usePages'
import { ACCESS_OPTIONS, ACCESS_PASSWORD_MAX } from '@/lib/pageAccess'

interface PageAccessFieldProps {
  level: PageAccessLevel
  /** 저장된 값 — 회원 기능이 꺼져도 이미 '회원만'이면 그대로 보여 준다 */
  saved: PageAccessLevel
  password: string
  hasPassword: boolean
  /** 잠글 수 없는 이유 (홈 · 게시판 페이지) */
  lockProblem?: string | null
  memberEnabled: boolean
  error?: string
  onLevelChange: (level: PageAccessLevel) => void
  onPasswordChange: (password: string) => void
}

/** 페이지 접근 권한 (T-305, 와이어프레임 PM-02 '공개 및 접근 권한') */
export function PageAccessField({
  level,
  saved,
  password,
  hasPassword,
  lockProblem,
  memberEnabled,
  error,
  onLevelChange,
  onPasswordChange,
}: PageAccessFieldProps) {
  if (lockProblem && saved === 'PUBLIC') {
    return (
      <div>
        <p className="text-sm font-medium text-slate-700">접근 권한</p>
        <p className="mt-1 text-sm text-slate-500">누구나 볼 수 있어요. {lockProblem}</p>
      </div>
    )
  }
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-slate-700">접근 권한</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {ACCESS_OPTIONS.map((option) => {
          const blocked = option.value === 'MEMBERS' && !memberEnabled && saved !== 'MEMBERS'
          return (
            <label
              key={option.value}
              className={`flex gap-3 rounded-lg border p-3 text-sm ${
                level === option.value ? 'border-blue-600 bg-blue-50' : 'border-slate-200'
              } ${blocked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
            >
              <input
                type="radio"
                name="page-access"
                className="mt-0.5"
                checked={level === option.value}
                disabled={blocked}
                onChange={() => onLevelChange(option.value)}
              />
              <span>
                <span className="block font-medium text-slate-900">{option.label}</span>
                <span className="mt-0.5 block text-slate-500">
                  {blocked ? '방문자 회원 기능이 꺼져 있어 고를 수 없어요.' : option.hint}
                </span>
              </span>
            </label>
          )
        })}
      </div>
      {!memberEnabled && level === 'MEMBERS' && (
        <p className="text-sm text-amber-700">
          방문자 회원 기능이 꺼져 있어 지금은 아무도 이 페이지를 볼 수 없어요. 누구나로 바꾸거나
          회원 기능을 켜 주세요.
        </p>
      )}
      {level === 'PASSWORD' && (
        <div className="space-y-1.5">
          <label htmlFor="page-access-password" className="text-sm font-medium text-slate-700">
            페이지 비밀번호
          </label>
          <input
            id="page-access-password"
            type="password"
            autoComplete="new-password"
            value={password}
            maxLength={ACCESS_PASSWORD_MAX}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder={hasPassword ? '바꿀 때만 새 비밀번호를 입력하세요' : '4~20자'}
            aria-invalid={Boolean(error)}
            aria-describedby="page-access-password-help"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          />
          <p
            id="page-access-password-help"
            className={`text-xs ${error ? 'text-red-600' : 'text-slate-500'}`}
            role={error ? 'alert' : undefined}
          >
            {error ??
              (hasPassword
                ? '저장된 비밀번호가 있어요. 바꾸면 이미 들어온 방문자도 다시 입력해야 해요.'
                : '방문자에게 따로 알려 주세요. 저장 뒤에는 다시 볼 수 없어요.')}
          </p>
        </div>
      )}
      {level !== 'PUBLIC' && (
        <p className="text-xs text-slate-500">
          메뉴에는 그대로 보이고, 들어오면 {level === 'MEMBERS' ? '로그인' : '비밀번호'} 안내가 먼저
          나와요. 검색엔진에는 노출되지 않아요.
        </p>
      )}
    </fieldset>
  )
}
