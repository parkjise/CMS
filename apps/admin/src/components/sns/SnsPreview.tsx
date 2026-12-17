import { useState, type ReactNode } from 'react'
import { Info, Menu, Monitor, Smartphone } from 'lucide-react'
import type { FloatingPosition } from '@/hooks/useSns'
import {
  isValidSnsUrl,
  SNS_CHANNEL_LABEL,
  type SnsChannelKey,
  type SnsChannelValues,
} from '@/lib/snsChannels'
import { useAuthStore } from '@/stores/authStore'

// 푸터에 그리는 순서 — 카카오톡이 맨 앞 (시안)
const FOOTER_ORDER: SnsChannelKey[] = [
  'kakao_url',
  'instagram_url',
  'facebook_url',
  'youtube_url',
  'blog_url',
  'naver_url',
]

interface SnsPreviewProps {
  values: SnsChannelValues
  showInFooter: boolean
  showFloating: boolean
  position: FloatingPosition
  /** 채널 로고 (SNS 채널 칸과 같은 것) */
  logos: Record<SnsChannelKey, ReactNode>
  /** 지금 템플릿에서 실제로 보이는 곳 — 모르면 null */
  footerPlace: string | null
  /** 템플릿 푸터가 그리는 채널 — 없으면 모두 (T-336) */
  footerChannels?: SnsChannelKey[]
}

/**
 * 홈페이지 미리보기 (AD-03, T-333 — 시안 docs/mockups/sns-settings.html).
 * 저장 전 입력값으로 푸터 아이콘 · 카카오톡 버튼이 어떻게 보일지 간단히 그린다.
 * 템플릿마다 실제 모양은 다르다 — 아래 안내로 알려 준다.
 */
export function SnsPreview({
  values,
  showInFooter,
  showFloating,
  position,
  logos,
  footerPlace,
  footerChannels,
}: SnsPreviewProps) {
  const [mobile, setMobile] = useState(false)
  const user = useAuthStore((s) => s.user)
  const tenantSlug = useAuthStore((s) => s.tenantSlug)
  const name = user?.tenant_name || tenantSlug || '내 홈페이지'

  const valid = FOOTER_ORDER.filter((k) => isValidSnsUrl(values[k].trim()))
  // 템플릿 푸터가 그리지 않는 채널은 미리보기에서도 빼고 따로 알린다 (T-336, QA 2026-12-17)
  const shown = footerChannels ? valid.filter((k) => footerChannels.includes(k)) : valid
  const hidden = showInFooter ? valid.filter((k) => !shown.includes(k)) : []
  const kakao = values.kakao_url.trim()
  const bubble = showFloating && isValidSnsUrl(kakao)
  const left = position === 'BOTTOM_LEFT'

  const deviceButton = (on: boolean, label: string, icon: ReactNode, onClick: () => void) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-7 w-9 items-center justify-center rounded-md ${
        on
          ? 'bg-white text-[#295ff5] shadow-[0_1px_4px_#1930501f]'
          : 'text-[#657389] hover:text-[#295ff5]'
      }`}
    >
      {icon}
    </button>
  )

  return (
    <section
      className="min-w-0 rounded-2xl border border-[#e1e6ee] bg-white p-[18px] shadow-[0_2px_4px_#17306004] sm:p-6"
      aria-labelledby="sns-preview-title"
    >
      <div className="flex items-center justify-between gap-2 pb-[18px]">
        <h2 id="sns-preview-title" className="text-lg font-bold tracking-tight text-[#19253a]">
          홈페이지 미리보기
        </h2>
        <div className="flex gap-0.5 rounded-lg bg-[#f0f3f8] p-[3px]">
          {deviceButton(!mobile, 'PC 미리보기', <Monitor className="h-[18px] w-[18px]" />, () =>
            setMobile(false)
          )}
          {deviceButton(
            mobile,
            '모바일 미리보기',
            <Smartphone className="h-[18px] w-[18px]" />,
            () => setMobile(true)
          )}
        </div>
      </div>

      <div className="grid justify-items-center rounded-[10px] bg-[#eef2f8] px-3.5 py-[18px]">
        <div
          data-testid="sns-preview-site"
          className={`relative overflow-hidden rounded-[7px] bg-white shadow-[0_3px_10px_#2639531a] transition-[width] duration-200 ${
            mobile ? 'w-[176px]' : 'w-full'
          }`}
        >
          <div className="flex h-[34px] items-center justify-between px-3.5 font-serif text-xs font-bold tracking-[1px] text-[#153541]">
            <span className="truncate">{name}</span>
            <Menu className="h-[15px] w-[15px] flex-none" aria-hidden />
          </div>
          <div className="flex h-32 flex-col justify-center bg-[linear-gradient(120deg,#123238,#2c5b63_55%,#8fb3b0)] px-[18px] text-white">
            <b className="truncate font-serif text-[22px] font-normal tracking-[.08em]">{name}</b>
            <span className="mt-1 text-[11px] opacity-80">홈페이지 첫 화면</span>
          </div>
          <div
            className={`min-h-[76px] bg-[#203439] px-4 py-3.5 text-white ${
              bubble ? (left ? 'pl-[62px]' : 'pr-[62px]') : ''
            }`}
          >
            <b className="block truncate text-xs">{name}</b>
            {showInFooter && shown.length > 0 && (
              <div className="mt-[7px] flex flex-wrap gap-[9px]" data-testid="sns-preview-footer">
                {shown.map((k) => (
                  <a
                    key={k}
                    href={values[k].trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`미리보기: ${SNS_CHANNEL_LABEL[k]}`}
                    title={`${SNS_CHANNEL_LABEL[k]} 열기`}
                    className="flex h-[18px] w-[18px] items-center justify-center text-sm font-black hover:opacity-80 [&_svg]:h-[18px] [&_svg]:w-[18px]"
                  >
                    {logos[k]}
                  </a>
                ))}
              </div>
            )}
          </div>
          {bubble && (
            <a
              href={kakao}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="미리보기: 카카오톡 상담 버튼"
              data-testid={`sns-preview-bubble-${left ? 'left' : 'right'}`}
              className={`absolute bottom-4 flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#ffe600] text-[#321c14] shadow-[0_3px_8px_#0002] [&_svg]:h-6 [&_svg]:w-6 ${
                left ? 'left-3.5' : 'right-3.5'
              }`}
            >
              {logos.kakao_url}
            </a>
          )}
        </div>
      </div>
      {hidden.length > 0 && (
        <p
          className="mt-3.5 flex items-start gap-1.5 text-[13px] text-[#946018]"
          data-testid="sns-preview-hidden"
        >
          <Info className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
          지금 템플릿 푸터에는 {hidden.map((k) => SNS_CHANNEL_LABEL[k]).join(', ')}
          {' '}아이콘이 없어 푸터에는 보이지 않아요.
        </p>
      )}
      <p className="mt-3.5 flex items-start gap-1.5 text-[13px] text-[#657389]">
        <Info className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
        {footerPlace
          ? '저장하면 적용될 모습을 간단히 보여 줍니다. 실제 모양은 지금 템플릿을 따라요.'
          : '공통 푸터와 상담 버튼에 적용될 모습입니다. 템플릿에 따라 모양이 다를 수 있어요.'}
      </p>
    </section>
  )
}
