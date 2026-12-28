export const loginIds = ['LOGIN001', 'LOGIN002', 'LOGIN003', 'LOGIN004', 'LOGIN005'] as const
export type LoginId = (typeof loginIds)[number]
export function isLoginId(value: unknown): value is LoginId {
  return loginIds.some((id) => id === value)
}
