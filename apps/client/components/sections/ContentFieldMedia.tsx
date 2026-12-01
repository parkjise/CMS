import type { BodyNode, PublicFieldValue, PublicFileValue } from '@cms/types'
import { videoEmbed } from '@/lib/videoEmbed'
import { RichBody } from '@/templates/shared/RichBody'

const isFile = (value: PublicFieldValue['value']): value is PublicFileValue =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && 'url' in value

const sizeText = (size: number): string =>
  size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(size / 1024))}KB`

/** 서식 글 · 동영상 · 파일 칸이 있는지 — 없으면 그리지 않는다 */
export const hasMediaFields = (fields: PublicFieldValue[]): boolean =>
  fields.some((f) => f.field_type === 'RICH_TEXT' || f.field_type === 'VIDEO' || f.field_type === 'FILE')

interface ContentFieldMediaProps {
  fields: PublicFieldValue[]
  /** 칸 이름 줄 class — 테마형은 Tailwind, hospital-a 는 BEM */
  labelClassName: string
  className?: string
}

/**
 * 콘텐츠 칸 중 서식 그대로 보여 줄 것 (T-277) — 서식 글 · 동영상(유튜브 · 비메오 · mp4) · 파일 내려받기.
 * 접는 답변(FAQ)처럼 링크 안이 아닌 곳에서만 쓴다 — 카드 · 목록 줄은 글자만(fieldValueText).
 */
export const ContentFieldMedia = ({ fields, labelClassName, className }: ContentFieldMediaProps) => {
  const shown = fields.filter((f) => f.field_type === 'RICH_TEXT' || f.field_type === 'VIDEO' || f.field_type === 'FILE')
  if (!shown.length) return null
  return (
    <>
      {shown.map((f) => {
        let inner = null
        if (f.field_type === 'RICH_TEXT' && Array.isArray(f.value) && f.value.length) {
          inner = <RichBody nodes={f.value as BodyNode[]} />
        } else if (f.field_type === 'VIDEO' && typeof f.value === 'string') {
          const embed = videoEmbed(f.value)
          if (embed?.kind === 'iframe') {
            inner = (
              <div className="relative aspect-video w-full overflow-hidden rounded-lg">
                <iframe
                  src={embed.src}
                  title={f.label}
                  loading="lazy"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full border-0"
                />
              </div>
            )
          } else if (embed?.kind === 'file') {
            // 사업체가 올린 홍보 영상 — 자막 칸은 없다
            inner = <video src={embed.src} controls preload="metadata" className="w-full rounded-lg" />
          }
        } else if (f.field_type === 'FILE' && isFile(f.value)) {
          inner = (
            <a href={f.value.url} download={f.value.name} className="underline underline-offset-2">
              {f.value.name} <span className="text-xs opacity-70">({sizeText(f.value.size)})</span>
            </a>
          )
        }
        if (!inner) return null
        return (
          <div key={f.key} className={className ?? 'mt-4'} data-media-field={f.key} data-field-type={f.field_type}>
            <p className={labelClassName}>{f.label}</p>
            {inner}
          </div>
        )
      })}
    </>
  )
}
