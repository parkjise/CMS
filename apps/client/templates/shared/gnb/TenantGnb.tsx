import { ResponsiveImg } from '../ResponsiveImg'
import { Gnb, type Entry } from './Gnb'
import type { GnbId } from './registry'
import { resolveGnb, type GnbContext } from './resolve'

export type TenantGnbProps = GnbContext & { variant: GnbId; actions?: Entry[] }

// 서버에서 CMS 데이터를 해석하고 클라이언트에는 표시와 이동에 필요한 값만 넘긴다.
export function TenantGnb({ variant, actions, ...context }: TenantGnbProps) {
  const { brand, logoUrl, account, ...props } = resolveGnb(context)
  return (
    <div data-tenant-gnb={variant}>
      <Gnb
        variant={variant}
        {...props}
        actions={actions ?? account}
        logo={
          logoUrl ? (
            <ResponsiveImg src={logoUrl} sizes="200px" maxWidth={640} alt={brand} />
          ) : (
            <span>{brand}</span>
          )
        }
      />
    </div>
  )
}
