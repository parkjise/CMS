'use client'

import { EditableButton } from '@/components/edit/EditableButton'
import { EditableText } from '@/components/edit/EditableText'
import { HeroBgImageEditor } from '@/components/edit/HeroBgImageEditor'
import { useEditStore, selectFieldDraft } from '@/lib/editStore'
import { parseButtonStyle, parseNewTab } from '@/lib/buttonStyle'
import { getString, getValueType } from '@/lib/sectionSettings'
import { mobileImage } from '@/lib/mobileSettings'
import type { SectionProps } from './types'

export function HeroBanner({ section }: SectionProps) {
  const mainTitle = getString(section.settings, 'main_title')
  const subCopy = getString(section.settings, 'sub_copy')
  const bgImage = getString(section.settings, 'bg_image_url')
  const ctaText = getString(section.settings, 'cta_text')
  const ctaUrl = getString(section.settings, 'cta_url')
  const ctaStyle = parseButtonStyle(getString(section.settings, 'cta_style'))
  const ctaNewTab = parseNewTab(getString(section.settings, 'cta_new_tab'))

  const pending = useEditStore(
    (s) => selectFieldDraft(s, `${section.id}:bg_image_url`),
  )
  const currentBgImage = pending?.new_value ?? bgImage
  // 휴대폰용 배경 (T-037-D) — 없으면 PC 이미지
  const mobileBg = mobileImage(section) || currentBgImage
  const layer = (url: string) =>
    `linear-gradient(var(--color-overlay), var(--color-overlay)), url(${url})`

  return (
    <section
      data-section-id={section.id}
      data-section-type="HERO_BANNER"
      className={`relative flex min-h-[60vh] items-center justify-center bg-[var(--color-primary)] px-6 py-24 text-center md:min-h-[80vh]${
        currentBgImage ? ' bg-cover bg-center bg-[image:var(--hero-bg-mobile)] md:bg-[image:var(--hero-bg)]' : ''
      }`}
      style={
        currentBgImage
          ? ({
              '--hero-bg': layer(currentBgImage),
              '--hero-bg-mobile': layer(mobileBg),
            } as React.CSSProperties)
          : undefined
      }
    >
      <HeroBgImageEditor
        sectionId={section.id}
        field="bg_image_url"
        initialUrl={bgImage}
      />

      <div className="max-w-3xl">
        {mainTitle && (
          <EditableText
            as="h1"
            sectionId={section.id}
            field="main_title"
            valueType={getValueType(section.settings, 'main_title')}
            formatting
            initialValue={mainTitle}
            maxLength={40}
            className="text-3xl font-bold leading-tight text-[color:var(--color-on-primary)] md:text-5xl"
          />
        )}
        {subCopy && (
          <div className="mt-4">
            <EditableText
              as="p"
              sectionId={section.id}
              field="sub_copy"
            valueType={getValueType(section.settings, 'sub_copy')}
            formatting
              initialValue={subCopy}
              maxLength={80}
              className="text-base text-[color:var(--color-on-primary)]/90 md:text-lg"
            />
          </div>
        )}
        {/* 편집 모드에서는 버튼을 누르면 문구 · 링크 편집 팝업 (T-065-B) */}
        <EditableButton
          sectionId={section.id}
          textField="cta_text"
          urlField="cta_url"
          initialText={ctaText}
          initialUrl={ctaUrl}
          maxLength={20}
          styleField="cta_style"
          newTabField="cta_new_tab"
          initialStyle={ctaStyle}
          initialNewTab={ctaNewTab}
          className="mt-8 inline-flex items-center rounded-[var(--border-radius-base)] px-6 py-3 text-sm font-medium transition"
          variantClassName={{
            filled:
              'bg-[var(--color-background)] text-[color:var(--color-text-primary)] hover:bg-[var(--color-surface-strong)]',
            outline:
              'border-2 border-[color:var(--color-on-primary)] bg-transparent text-[color:var(--color-on-primary)] hover:bg-white/10',
          }}
        />
      </div>
    </section>
  )
}
