import { useEffect, useRef, useState } from 'react'
import { ExternalLink, LayoutTemplate, Monitor, Smartphone, Tablet } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { type Page, usePreviewPage } from '@/hooks/usePages'
import { previewBox } from '@/lib/designCanvas'
import { buildSectionDraftUrl } from '@/lib/previewUrl'
import { type DesignDevice, useDesignStore } from '@/stores/designStore'

interface StudioPreviewProps {
  page: Page
}

const DEVICES: { key: DesignDevice; label: string; icon: typeof Monitor }[] = [
  { key: 'pc', label: 'PC', icon: Monitor },
  { key: 'tablet', label: '태블릿', icon: Tablet },
  { key: 'mobile', label: '모바일', icon: Smartphone },
]

/** 휴대폰 · 태블릿 테두리 두께 + 바깥 여백 — 줄일 때 이만큼 남긴다 */
const BEZEL_ROOM = 64

/**
 * 스튜디오 미리보기 (T-376, 스튜디오 기획 3장 · 목업) — 팝업 창 없이 스튜디오 화면 자체가 미리보기로 바뀐다.
 * 양쪽 패널 · 도구 막대 · 확대 상자를 덮고 회색 바탕에 공개 전 홈페이지(초안 미리보기 주소)만 보인다.
 * PC 는 화면 폭에 꽉 차게, 태블릿 · 모바일은 기기 테두리로 가운데. [편집으로 돌아가기] · Esc 로 돌아간다.
 * 안에서 스크롤 · 메뉴로 페이지 이동이 되고, 편집 단축키는 막는다(useDesignKeyboard).
 */
export function StudioPreview({ page }: StudioPreviewProps) {
  const device = useDesignStore((s) => s.previewing)
  const setPreviewing = useDesignStore((s) => s.setPreviewing)
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  const siteName = useAuthStore((s) => s.user?.tenant_name || s.tenantSlug) ?? ''
  const { mutateAsync: requestPreview } = usePreviewPage()
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const stageRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => setStage({ width: el.clientWidth, height: el.clientHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // 열 때 한 번 공개 전 주소를 받는다 (10분 토큰) — 기기를 바꿔도 같은 주소
  useEffect(() => {
    let alive = true
    requestPreview(page.id)
      .then(({ token, page_key }) => {
        if (alive) setSrc(buildSectionDraftUrl(tenantSlug, token, page_key))
      })
      .catch(() => {
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [requestPreview, page.id, tenantSlug])

  // Esc 로 돌아가기 — 편집기의 Esc(선택 풀기)보다 먼저
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopImmediatePropagation()
      setPreviewing(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [setPreviewing])

  if (!device) return null
  const framed = device !== 'pc'
  const box = previewBox(
    device,
    stage.width - (framed ? BEZEL_ROOM : 0),
    stage.height - (framed ? BEZEL_ROOM : 0),
  )
  const newTabUrl = src ? `${src}${device === 'pc' ? '' : `&device=${device}`}` : null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${page.title} 미리보기`}
      className="fixed inset-0 z-50 flex flex-col bg-[#e9e9ee]"
    >
      <header className="relative flex min-h-[52px] shrink-0 flex-wrap items-center gap-x-2 gap-y-2 border-b border-[#e6e6e6] bg-white px-3 py-2 text-xs lg:flex-nowrap lg:py-0">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#1e1e21] text-white">
            <LayoutTemplate className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <b className="hidden text-[15px] tracking-tight text-slate-900 sm:inline">Studio</b>
          <span className="mx-1 h-5 border-l border-[#e6e6e6]" aria-hidden />
          <span className="truncate font-semibold text-slate-800">
            {siteName ? `${siteName} · ` : ''}
            {page.title}
          </span>
          <span className="shrink-0 rounded-full bg-[#eef1ff] px-2 py-0.5 text-[11px] font-semibold text-[#007be5]">
            미리보기
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="미리보기 기기"
          className="flex items-center gap-0.5 rounded-[9px] bg-[#f0f0f1] p-[3px] max-lg:mx-auto lg:absolute lg:left-1/2 lg:-translate-x-1/2"
        >
          {DEVICES.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={device === key}
              aria-label={label}
              title={label}
              onClick={() => setPreviewing(key)}
              className={`inline-flex h-7 w-9 items-center justify-center rounded-md ${
                device === key ? 'bg-white text-slate-900 shadow-[0_1px_4px_rgba(20,19,38,0.11)]' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="hidden text-slate-500 xl:inline">공개 전 화면이에요 · Esc</span>
          {newTabUrl && (
            <a
              href={newTabUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="새 탭에서 열기"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e6e6e6] px-2.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">새 탭</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setPreviewing(null)}
            className="inline-flex h-8 items-center whitespace-nowrap rounded-lg bg-[#0d99ff] px-3.5 text-[13px] font-semibold text-white hover:bg-[#0b8ae6]"
          >
            편집으로 돌아가기
          </button>
        </div>
      </header>

      <div
        ref={stageRef}
        data-testid="preview-stage"
        className={`relative flex min-h-0 flex-1 justify-center overflow-hidden ${framed ? 'items-center' : 'items-start'}`}
      >
        {failed ? (
          <p role="alert" className="m-auto text-sm text-slate-600">
            미리보기를 열지 못했어요. 잠시 뒤 다시 눌러 주세요.
          </p>
        ) : src ? (
          // 기기 크기로 그리고 자리에 맞게 줄인다 — 재는 값이라 style
          <div
            className="shrink-0"
            style={{ width: box.width * box.scale, height: box.height * box.scale }}
          >
            <iframe
              key={`${src}:${device}`}
              src={src}
              title={`${page.title} 미리보기 (${DEVICES.find((d) => d.key === device)?.label})`}
              data-device={device}
              className={`block origin-top-left bg-white ${
                device === 'mobile'
                  ? 'rounded-[28px] shadow-[0_0_0_10px_#1e1e21,0_20px_60px_rgba(0,0,0,0.2)]'
                  : device === 'tablet'
                    ? 'rounded-[22px] shadow-[0_0_0_12px_#1e1e21,0_20px_60px_rgba(0,0,0,0.2)]'
                    : ''
              }`}
              style={{
                width: box.width,
                height: box.height,
                transform: box.scale < 1 ? `scale(${box.scale})` : undefined,
              }}
            />
          </div>
        ) : (
          <div
            className="m-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600"
            aria-label="불러오는 중"
          />
        )}
      </div>
    </div>
  )
}
