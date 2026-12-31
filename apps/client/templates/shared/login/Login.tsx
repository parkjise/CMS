'use client'
import { ResponsiveImg } from '../ResponsiveImg'
import { useId, useState, type CSSProperties, type ReactNode, type FormEventHandler } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import type { LoginValues } from '@/lib/memberSchemas'
import type { LoginId } from './registry'
import './login.css'

export type LoginDesign = {
  variant: LoginId
  brand: string
  logoUrl?: string
  title?: string
  description?: string
  action?: string
  accent?: string
  background?: string
  radius?: number
  artwork?: string
}
type Props = LoginDesign & {
  form: UseFormReturn<LoginValues>
  onSubmit: FormEventHandler<HTMLFormElement>
  disabled: boolean
  feedback?: ReactNode
  social?: ReactNode
  memberPath?: string
  next?: string | null
  onDemoLink?: (label: string) => void
}

function Artwork({ variant, artwork }: Pick<LoginDesign, 'variant' | 'artwork'>) {
  const id = useId()
  if (artwork) return <div className="ls-art" style={{ backgroundImage: `url("${artwork}")` }} />
  return (
    <div className="ls-art" aria-hidden="true">
      {variant === 'LOGIN002' ? (
        <svg viewBox="0 0 900 900" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={id} x2="0" y2="1">
              <stop stopColor="#9ebeba" />
              <stop offset=".56" stopColor="#ffe6ba" />
              <stop offset=".57" stopColor="#a2c5ba" />
              <stop offset="1" stopColor="#326668" />
            </linearGradient>
          </defs>
          <path fill={`url(#${id})`} d="M0 0h900v900H0z" />
          <circle cx="568" cy="318" r="90" fill="#fff8da" />
          <path fill="#a2afa0" d="M0 410Q140 300 310 400T680 363T940 310V520H0Z" />
          <path fill="#648e87" d="M0 342Q105 324 280 426T680 475L900 410V520H0Z" />
          <path fill="#386b65" d="M900 345Q765 375 703 434T340 523H900Z" />
          <path fill="#214d49" d="M0 405Q215 452 315 509L490 533H0Z" />
          {Array.from({ length: 90 }, (_, i) => (
            <path
              key={i}
              fill="#214d49"
              transform={`translate(${i * 4} ${420 + i * 1.29}) scale(${(0.65 + 0.35 * Math.cos(i * 47)) * (1 - i / 112)})`}
              d="M-22 35L-9 2H-18L-6 -29H-12L0 -81L13 -29H7L18 2H10L24 35Z"
            />
          ))}
          {Array.from({ length: 50 }, (_, i) => (
            <rect
              key={i}
              x={522 + Math.sin(i * 39) * 66}
              y={531 + i * 4.8}
              width={18 + i * 0.91}
              height={2}
              fill="#ffeec1"
              opacity={1 - i / 50}
            />
          ))}
          <path fill="#113b3c" d="M900 576Q825 660 680 725T162 900H900Z" />
          <path
            d="M328 244q12 -3 21 6q10 -15 24 -15M398 208q8 -2 15 6q7 -12 19 -11"
            stroke="#294c49"
            fill="none"
            strokeWidth="3"
          />
        </svg>
      ) : variant === 'LOGIN003' ? (
        <svg viewBox="0 0 450 600" preserveAspectRatio="xMidYMid slice">
          <path fill="#ffaf70" d="M0 0h450v600H0z" />
          <circle cx="225" cy="243" r="158" fill="#ffebbd" />
          <path fill="#cc482a" d="M0 229Q255 235 255 600H0Z" />
          <path fill="#48261e" d="M450 210h-62v56h-58v56h-58v56h-58v56h-58v56H98v56H40v54h410Z" />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M${245 + i * 24} 620v-85a245 245 0 0 1 245 -245`}
              fill="none"
              stroke="#ffae72"
              strokeWidth="3"
            />
          ))}
        </svg>
      ) : (
        <svg viewBox="0 0 380 480" preserveAspectRatio="xMidYMid slice">
          <path fill="#e2dafa" d="M0 0h380v480H0z" />
          <circle cx="190" cy="240" r="152" fill="#beafea" />
          <g transform="rotate(-15 190 240)">
            {Array.from({ length: 3 }, (_, i) => (
              <g key={i} transform={`translate(${i * 8} ${-i * 9})`}>
                <rect x="95" y="141" width="175" height="232" rx="9" fill="#322459" />
                <rect x="100" y="132" width="170" height="232" rx="7" fill="#fff6db" />
              </g>
            ))}
            <rect x="115" y="108" width="174" height="231" rx="6" fill="#5335ae" />
            <path d="M131 108v231" stroke="#9577ee" strokeWidth="3" />
            {Array.from({ length: 12 }, (_, i) => (
              <ellipse
                key={i}
                cx="211"
                cy="188"
                rx="11"
                ry="34"
                transform={`rotate(${i * 30} 211 210)`}
                fill="#ffdf77"
              />
            ))}
            <path d="M158 292h104m-84 11h64" stroke="#fff" strokeWidth="4" />
          </g>
        </svg>
      )}
    </div>
  )
}
export function Login({
  variant,
  brand,
  logoUrl,
  title = variant === 'LOGIN004' ? '다시 만나 반갑습니다' : '로그인',
  description,
  action = '로그인',
  artwork,
  accent,
  background,
  radius,
  form,
  onSubmit,
  disabled,
  feedback,
  social,
  memberPath,
  next,
  onDemoLink,
}: Props) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const {
    register,
    formState: { errors },
  } = form
  const link = (path: string, label: string) =>
    memberPath ? (
      <a href={memberPath + '/' + path}>{label}</a>
    ) : (
      <button type="button" onClick={() => onDemoLink?.(label)}>
        {label}
      </button>
    )
  const logo = (
    <div className="ls-brand">
      {logoUrl ? (
        <ResponsiveImg src={logoUrl} sizes="240px" maxWidth={640} alt={brand} />
      ) : (
        <>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            {variant === 'LOGIN001' ? (
              <path d="M1 1h30v9H11v5h15v7H11v9H1Z" />
            ) : variant === 'LOGIN002' ? (
              <>
                <path d="M2 17A14 14 0 0 1 30 17ZM1 20h30l-3 4H4ZM6 27h20l-5 4H11Z" />
              </>
            ) : variant === 'LOGIN003' ? (
              <path d="M1 31V16A15 15 0 0 1 31 16V31H19V17a3 3 0 0 0-6 0v14Z" />
            ) : variant === 'LOGIN004' ? (
              <g transform="rotate(-35 16 16)">
                <ellipse
                  cx="16"
                  cy="16"
                  rx="15"
                  ry="8"
                  fill="none"
                  stroke="#bea9ff"
                  strokeWidth="2"
                />
                <circle cx="16" cy="16" r="6" />
              </g>
            ) : (
              <path d="M1 4Q8 4 14 8V30Q8 26 1 26ZM31 4Q24 4 18 8V30Q24 26 31 26Z" />
            )}
          </svg>
          {brand}
        </>
      )}
    </div>
  )
  const info = (
    <div className="ls-info">
      {logo}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  )
  return (
    <div
      className="login-screen"
      data-login={variant}
      style={
        {
          '--ls-color': accent,
          '--ls-page': background,
          '--ls-radius': radius === undefined ? undefined : radius + 'px',
        } as CSSProperties
      }
    >
      <div className="ls-layout">
        {variant === 'LOGIN004' && info}
        <div className="ls-panel">
          {variant === 'LOGIN004' ? <h2>계정으로 로그인</h2> : info}
          <form
            method="post"
            onSubmit={onSubmit}
            noValidate
            autoComplete={memberPath ? 'on' : 'off'}
          >
            {(['email', 'password'] as const).map((key) => {
              const password = key === 'password',
                error = errors[key]?.message
              return (
                <div key={key} className="ls-field">
                  <label htmlFor={id + key}>{password ? '비밀번호' : '이메일'}</label>
                  <div className="ls-control">
                    <input
                      id={id + key}
                      type={!password ? 'email' : visible ? 'text' : 'password'}
                      placeholder={password ? '비밀번호 입력' : 'name@example.com'}
                      autoComplete={memberPath ? (password ? 'current-password' : 'email') : 'off'}
                      aria-invalid={!!error}
                      aria-describedby={error ? id + key + '-error' : undefined}
                      required
                      {...register(key)}
                    />
                    {password && (
                      <button
                        type="button"
                        aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'}
                        onClick={() => setVisible(!visible)}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          aria-hidden="true"
                        >
                          <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                          <circle cx="12" cy="12" r="3" />
                          {visible && <path d="M3 3l18 18" />}
                        </svg>
                      </button>
                    )}
                  </div>
                  {error && (
                    <div id={id + key + '-error'} role="alert">
                      {error}
                    </div>
                  )}
                </div>
              )
            })}
            <label className="ls-remember">
              <input type="checkbox" {...register('remember_me')} />
              로그인 상태 유지
            </label>
            {feedback}
            <button type="submit" disabled={disabled}>
              {action}
            </button>
          </form>
          <div className="ls-links">
            {link('find-email', '이메일 찾기')}
            {link('find-password', '비밀번호 찾기')}
          </div>
          {social}
          <div className="ls-join">
            {link('join' + (next ? '?next=' + encodeURIComponent(next) : ''), '회원가입')}
          </div>
        </div>
        {variant !== 'LOGIN001' && variant !== 'LOGIN004' && (
          <Artwork variant={variant} artwork={artwork} />
        )}
      </div>
    </div>
  )
}
