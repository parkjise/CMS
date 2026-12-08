import type {
  BodyNode,
  PublicFieldValue,
  PublicFileValue,
  PublicGroupCell,
  PublicReferenceValue,
} from '@cms/types'
import { videoEmbed } from '@/lib/videoEmbed'
import { RichBody } from '@/templates/shared/RichBody'

const isFile = (value: PublicFieldValue['value']): value is PublicFileValue =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && 'url' in value

const sizeText = (size: number): string =>
  size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(size / 1024))}KB`

/** 펼쳐 보여 줄 칸 — 서식 글 · 동영상 · 파일 (T-277) · 콘텐츠 참조 · 반복 그룹 (T-278) */
const MEDIA_TYPES = new Set(['RICH_TEXT', 'VIDEO', 'FILE', 'REFERENCE', 'GROUP'])

/** 펼쳐 보여 줄 칸이 있는지 — 없으면 그리지 않는다 */
export const hasMediaFields = (fields: PublicFieldValue[]): boolean => fields.some((f) => MEDIA_TYPES.has(f.field_type))

const cellText = (cell: PublicGroupCell): string => {
  if (cell.field_type === 'BOOLEAN') return cell.value ? '예' : '아니오'
  return String(cell.value)
}

/** 반복 그룹 칸 (T-278) — 줄마다 '이름 값' 묶음 */
const GroupRows = ({ rows }: { rows: PublicGroupCell[][] }) => (
  <ol className="space-y-2">
    {rows.map((row, i) => (
      <li key={i} className="rounded-md border border-current/10 px-3 py-2 text-sm">
        {row.map((cell) =>
          cell.field_type === 'IMAGE' ? (
            // eslint-disable-next-line @next/next/no-img-element -- 사업체가 올린 사진 주소
            <img key={cell.key} src={String(cell.value)} alt={cell.label} className="my-1 max-h-40 rounded" />
          ) : cell.field_type === 'URL' ? (
            <a key={cell.key} href={String(cell.value)} className="mr-3 underline underline-offset-2" rel="noopener">
              {cell.label}
            </a>
          ) : (
            <span key={cell.key} className="mr-3 inline-block">
              <span className="opacity-70">{cell.label}</span> {cellText(cell)}
            </span>
          ),
        )}
      </li>
    ))}
  </ol>
)

/** 콘텐츠 참조 칸 (T-278) — 고른 콘텐츠의 제목 · 요약 */
const ReferenceList = ({ items }: { items: PublicReferenceValue[] }) => (
  <ul className="flex flex-wrap gap-2">
    {items.map((ref) => (
      <li key={ref.id} className="flex items-center gap-2 rounded-full border border-current/15 py-1 pl-1 pr-3 text-sm">
        {ref.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- 사업체가 올린 사진 주소
          <img src={ref.thumbnail} alt="" className="h-6 w-6 rounded-full object-cover" />
        ) : (
          <span className="h-6 w-1" aria-hidden="true" />
        )}
        <span title={ref.summary || undefined}>{ref.title}</span>
      </li>
    ))}
  </ul>
)

interface ContentFieldMediaProps {
  fields: PublicFieldValue[]
  /** 칸 이름 줄 class — 테마형은 Tailwind, hospital-a 는 BEM */
  labelClassName: string
  className?: string
}

/**
 * 콘텐츠 칸 중 서식 그대로 보여 줄 것 (T-277) — 서식 글 · 동영상(유튜브 · 비메오 · mp4) · 파일 내려받기
 * · 고른 콘텐츠 · 반복 그룹 줄 (T-278).
 * 접는 답변(FAQ)처럼 링크 안이 아닌 곳에서만 쓴다 — 카드 · 목록 줄은 글자만(fieldValueText).
 */
export const ContentFieldMedia = ({ fields, labelClassName, className }: ContentFieldMediaProps) => {
  const shown = fields.filter((f) => MEDIA_TYPES.has(f.field_type))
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
        } else if (f.field_type === 'REFERENCE' && Array.isArray(f.value) && f.value.length) {
          inner = <ReferenceList items={f.value as PublicReferenceValue[]} />
        } else if (f.field_type === 'GROUP' && Array.isArray(f.value) && f.value.length) {
          inner = <GroupRows rows={f.value as PublicGroupCell[][]} />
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
