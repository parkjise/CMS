'use client'
import { useLoginForm } from '@/hooks/member/useMemberForms'
import SocialButtons from '@/components/member/SocialButtons'
import LockNotice from '@/components/member/LockNotice'
import { Login, type LoginDesign } from './Login'
import type { CodeTemplateProps } from '../contracts'

export function TenantLogin({
  tenantSlug,
  onCustomDomain,
  next,
  ...design
}: LoginDesign &
  Pick<CodeTemplateProps, 'tenantSlug' | 'onCustomDomain'> & { next?: string | null }) {
  const login = useLoginForm(tenantSlug, next)
  return (
    <Login
      {...design}
      next={next}
      memberPath={(onCustomDomain ? '' : '/' + tenantSlug) + '/member'}
      form={login.form}
      onSubmit={login.onSubmit}
      disabled={login.pending || login.locked}
      action={login.pending ? '로그인 중…' : design.action}
      feedback={
        login.locked ? (
          <LockNotice remaining={login.lockRemaining} />
        ) : login.formError ? (
          <div role="alert">{login.formError}</div>
        ) : null
      }
      social={<SocialButtons slug={tenantSlug} mode="login" returnTo={login.target} />}
    />
  )
}
