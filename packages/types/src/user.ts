/** 팀 역할 (T-286) — 작성자 · 검토자 · 발행자는 콘텐츠 · 페이지만 */
export type UserRole =
  | 'SUPER_ADMIN'
  | 'TENANT_ADMIN'
  | 'TENANT_VIEWER'
  | 'TENANT_EDITOR'
  | 'TENANT_REVIEWER'
  | 'TENANT_PUBLISHER'

export interface User {
  id: string
  tenant_id: string
  email: string
  role: UserRole
  last_login_at: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  /** 사업체 주소 (T-319a) — 슈퍼 어드민 · 예전 서버 응답에는 없다 */
  tenant_slug?: string | null
  /** 사업체 이름 (T-324) — 관리자 상단에 주소 대신 보인다 */
  tenant_name?: string | null
}

export interface AuthTokenPayload {
  sub: string
  tenant_id: string
  role: UserRole
  is_super_admin: boolean
  exp: number
}

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  access_token: string
  token_type: 'bearer'
  user: User
}
