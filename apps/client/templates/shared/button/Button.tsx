'use client'
import type { CSSProperties, MouseEventHandler, ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Loader2 } from 'lucide-react'
import './button.css'
import { buttonIds, type SharedButtonId } from './registry'
import { pageHref } from '../contracts'

export type ButtonSize = 'sm' | 'md' | 'lg'

export interface SharedButtonProps {
  variant: SharedButtonId
  label?: string
  children?: ReactNode
  size?: ButtonSize
  disabled?: boolean
  loading?: boolean
  selected?: boolean
  href?: string
  target?: string
  type?: 'button' | 'submit' | 'reset'
  onClick?: MouseEventHandler<HTMLElement>
  className?: string
  style?: CSSProperties
}

const VARIANT_CLASS: Record<SharedButtonId, string> = {
  BUTTON001: 'tbt-v1',
  BUTTON002: 'tbt-v2',
  BUTTON003: 'tbt-v3',
  BUTTON004: 'tbt-v4',
  BUTTON005: 'tbt-v5',
  BUTTON006: 'tbt-v6',
  BUTTON007: 'tbt-v7',
  BUTTON008: 'tbt-v8',
  BUTTON009: 'tbt-v9',
  BUTTON010: 'tbt-v10',
}

export function SharedButton({
  variant,
  label,
  children,
  size = 'md',
  disabled = false,
  loading = false,
  selected,
  href,
  target,
  type = 'button',
  onClick,
  className = '',
  style,
}: SharedButtonProps) {
  const index = buttonIds.indexOf(variant)
  const resolvedVariant = buttonIds[index >= 0 ? index : 0]
  const cls = `tbt-btn ${VARIANT_CLASS[resolvedVariant]} ${className}`.trim()
  const isDisabled = disabled || loading

  const content = (
    <>
      {loading && <Loader2 size={15} className="tbt-spin" aria-hidden="true" />}
      <span>{children ?? label}</span>
      {resolvedVariant === 'BUTTON001' && !loading && (
        <ArrowRight size={15} className="tbt-ico" aria-hidden="true" />
      )}
      {resolvedVariant === 'BUTTON006' && !loading && (
        <span className="tbt-v6-badge" aria-hidden="true">
          <ArrowUpRight size={14} />
        </span>
      )}
    </>
  )

  if (href && !isDisabled) {
    return (
      <a
        href={href}
        target={target}
        rel={target === '_blank' ? 'noopener noreferrer' : undefined}
        className={cls}
        data-size={size}
        data-tenant-button={resolvedVariant}
        aria-pressed={selected}
        onClick={onClick}
        style={style}
      >
        {content}
      </a>
    )
  }

  return (
    <button
      type={type}
      className={cls}
      data-size={size}
      data-tenant-button={resolvedVariant}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      aria-pressed={selected}
      onClick={onClick}
      style={style}
    >
      {content}
    </button>
  )
}

export interface TenantButtonProps extends Omit<SharedButtonProps, 'href'> {
  tenantSlug: string
  pageKey?: string
  href?: string
  previewQuery?: string
  onCustomDomain?: boolean
}

export function TenantButton({
  tenantSlug,
  pageKey,
  href,
  previewQuery,
  onCustomDomain,
  ...rest
}: TenantButtonProps) {
  const resolvedHref = pageKey
    ? pageHref(tenantSlug, pageKey, previewQuery, { noSlug: onCustomDomain })
    : href

  return <SharedButton {...rest} href={resolvedHref} />
}
