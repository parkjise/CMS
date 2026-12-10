/** 페이지 접근 권한 (T-305, 와이어프레임 PM-02) — 화면 공용 값 · 검사 */
import type { PageAccessLevel } from '@/hooks/usePages'

/** 목록 · 페이지 제목 옆 표시 */
export const ACCESS_BADGE: Record<Exclude<PageAccessLevel, 'PUBLIC'>, string> = {
  MEMBERS: '회원만',
  PASSWORD: '비밀번호',
}

export const ACCESS_PASSWORD_MIN = 4
export const ACCESS_PASSWORD_MAX = 20

/** 고를 수 있는 접근 권한 — 순서대로 */
export const ACCESS_OPTIONS: { value: PageAccessLevel; label: string; hint: string }[] = [
  { value: 'PUBLIC', label: '누구나', hint: '방문자 모두 볼 수 있어요.' },
  { value: 'MEMBERS', label: '회원만', hint: '홈페이지에 로그인한 회원만 볼 수 있어요.' },
  { value: 'PASSWORD', label: '비밀번호', hint: '비밀번호를 아는 방문자만 볼 수 있어요.' },
]

/** 비밀번호 칸 문제 — 처음 PASSWORD 로 바꿀 때는 필수, 이미 있으면 비워 두면 그대로 */
export const accessPasswordError = (
  level: PageAccessLevel,
  password: string,
  hasPassword: boolean
): string | undefined => {
  if (level !== 'PASSWORD') return undefined
  if (!password) return hasPassword ? undefined : '페이지 비밀번호를 입력해 주세요.'
  if (password.length < ACCESS_PASSWORD_MIN || password.length > ACCESS_PASSWORD_MAX)
    return `비밀번호는 ${ACCESS_PASSWORD_MIN}~${ACCESS_PASSWORD_MAX}자로 입력해 주세요.`
  return undefined
}
