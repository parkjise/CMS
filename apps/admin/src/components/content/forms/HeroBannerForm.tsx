import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Input } from '@cms/ui'
import { SAVE_BAR_SLOT_ID } from '@/components/layout/saveBarSlot'
import { useCanEdit } from '@/hooks/useCanEdit'
import { CharCounter } from './CharCounter'
import { FormField } from './FormField'
import { ImageUploadField } from './ImageUploadField'
import { useSectionPreview } from './previewContext'
import { getSetting, isRichSetting, strSetting, urlSetting } from './utils'
import type { SectionFormProps } from './types'

const MAIN_TITLE_MAX = 40
const SUB_COPY_MAX = 80
const CTA_TEXT_MAX = 20

export function HeroBannerForm({ section, isSaving, onSubmit }: SectionFormProps) {
  const [mainTitle, setMainTitle] = useState(getSetting(section.settings, 'main_title'))
  const [subCopy, setSubCopy] = useState(getSetting(section.settings, 'sub_copy'))
  const [bgImage, setBgImage] = useState(getSetting(section.settings, 'bg_image_url'))
  const [ctaText, setCtaText] = useState(getSetting(section.settings, 'cta_text'))
  const [ctaUrl, setCtaUrl] = useState(getSetting(section.settings, 'cta_url'))
  // 버튼 스타일 · 새 창 열기 (기획서 AD-02-B, T-088-A) — 홈페이지 편집 모드 팝업과 같은 값
  const [ctaStyle, setCtaStyle] = useState(
    getSetting(section.settings, 'cta_style') === 'outline' ? 'outline' : 'filled'
  )
  const [ctaNewTab, setCtaNewTab] = useState(
    getSetting(section.settings, 'cta_new_tab') === 'true'
  )

  const overLimit =
    mainTitle.length > MAIN_TITLE_MAX ||
    subCopy.length > SUB_COPY_MAX ||
    ctaText.length > CTA_TEXT_MAX

  const handleSave = async () => {
    await onSubmit([
      strSetting('main_title', mainTitle),
      strSetting('sub_copy', subCopy),
      urlSetting('bg_image_url', bgImage),
      strSetting('cta_text', ctaText),
      urlSetting('cta_url', ctaUrl),
      strSetting('cta_style', ctaStyle),
      strSetting('cta_new_tab', ctaNewTab ? 'true' : 'false'),
    ])
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!overLimit) handleSave()
      }}
    >
      <FormField
        label="메인 타이틀"
        rich={isRichSetting(section.settings, 'main_title')}
        trailing={<CharCounter current={mainTitle.length} max={MAIN_TITLE_MAX} />}
      >
        <Input
          value={mainTitle}
          onChange={(e) => setMainTitle(e.target.value)}
          placeholder="예: 강남 통증의학과 OO의원"
        />
      </FormField>

      <FormField
        label="서브 카피"
        rich={isRichSetting(section.settings, 'sub_copy')}
        trailing={<CharCounter current={subCopy.length} max={SUB_COPY_MAX} />}
      >
        <Input
          value={subCopy}
          onChange={(e) => setSubCopy(e.target.value)}
          placeholder="비수술 관절·척추 치료"
        />
      </FormField>

      <ImageUploadField
        label="배경 이미지"
        value={bgImage}
        onChange={setBgImage}
        sectionId={section.id}
        context="hero"
        hint="1920x1080 권장. WebP 로 자동 변환됩니다."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormField
          label="CTA 버튼 문구"
          trailing={<CharCounter current={ctaText.length} max={CTA_TEXT_MAX} />}
        >
          <Input
            value={ctaText}
            onChange={(e) => setCtaText(e.target.value)}
            placeholder="문의하기"
          />
        </FormField>
        <FormField label="CTA 링크">
          <Input
            type="url"
            value={ctaUrl}
            onChange={(e) => setCtaUrl(e.target.value)}
            placeholder="https://..."
          />
        </FormField>
        <FormField label="버튼 스타일" htmlFor="cta-style">
          <select
            id="cta-style"
            value={ctaStyle}
            onChange={(e) => setCtaStyle(e.target.value === 'outline' ? 'outline' : 'filled')}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="filled">채워진 버튼</option>
            <option value="outline">테두리 버튼</option>
          </select>
        </FormField>
        <FormField label="새 창 열기">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={ctaNewTab}
              onChange={(e) => setCtaNewTab(e.target.checked)}
            />
            버튼을 누르면 새 탭에서 열기
          </label>
        </FormField>
      </div>

      <SaveBar isSaving={isSaving} disabled={overLimit} />
    </form>
  )
}

// ── 공통 저장 바 (다른 폼에서도 쓸 수 있도록 export) ─────────────────────

/**
 * 섹션 폼 저장 바. T-337: 관리자 화면 아래 고정 자리(사이트 관리 저장 막대와 같은 곳 · 모양)로 옮긴다 —
 * 버튼은 폼 밖에 그려지므로 `form` 속성으로 이 폼을 제출한다.
 * 디자인 편집기 속성 패널(`data-save-bar-inline`) · 레이아웃 밖에서는 제자리에 그린다.
 */
export function SaveBar({
  isSaving,
  disabled,
}: {
  isSaving: boolean
  disabled?: boolean
}) {
  // 편집 화면이면 [미리보기] — 저장하지 않고 홈페이지 모습을 새 탭으로 (T-206)
  const preview = useSectionPreview()
  const canEdit = useCanEdit()
  const markerRef = useRef<HTMLSpanElement>(null)
  const fallbackId = useId()
  const [target, setTarget] = useState<{ slot: HTMLElement; formId: string } | null>(null)

  useLayoutEffect(() => {
    const marker = markerRef.current
    const form = marker?.closest('form')
    const slot = document.getElementById(SAVE_BAR_SLOT_ID)
    if (!marker || !form || !slot || marker.closest('[data-save-bar-inline]')) return
    if (!form.id) form.id = `section-form-${fallbackId.replace(/:/g, '')}`
    setTarget({ slot, formId: form.id })
  }, [fallbackId])

  const buttons = (formId?: string) => (
    <>
      {disabled && <span className="text-xs text-rose-600">글자 수 제한을 확인해주세요.</span>}
      {preview && (
        <Button
          type="submit"
          form={formId}
          variant="secondary"
          onClick={preview.markPreview}
          disabled={isSaving || disabled || preview.isPreviewing}
        >
          {preview.isPreviewing ? '여는 중...' : '미리보기'}
        </Button>
      )}
      <Button type="submit" form={formId} disabled={isSaving || disabled}>
        {isSaving ? '저장 중...' : '변경사항 저장'}
      </Button>
    </>
  )

  if (target) {
    return (
      <>
        <span ref={markerRef} hidden />
        {canEdit &&
          createPortal(
            <div
              data-testid="save-bar"
              className="z-10 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-white/95 px-6 py-3 shadow-[0_-2px_8px_rgba(15,23,42,0.04)] backdrop-blur md:px-8"
            >
              {buttons(target.formId)}
            </div>,
            target.slot
          )}
      </>
    )
  }
  return (
    <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
      <span ref={markerRef} hidden />
      {buttons()}
    </div>
  )
}
