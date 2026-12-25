import { useEffect, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { isUploadableImage, useUploadImage } from '@/hooks/useUploadImage'
import { pickErrorMessage } from '@/lib/errorMessages'
import { pathLabel, readField } from '@/lib/fieldPath'
import { imageFieldsOf, isImageField, pageImages } from '@/lib/mediaImages'
import { clientOrigin } from '@/lib/previewUrl'
import { useDesignStore } from '@/stores/designStore'

/**
 * 스튜디오 왼쪽 [미디어] 패널 (T-377, 목업 미디어) — 이 페이지에 쓰인 사진과 [사진 가져오기].
 * 캔버스에서 사진 칸을 고른 뒤 사진을 누르면 그 사진으로 바뀐다(초안 · ⌘Z).
 */
export function MediaPanel({ pageId, sections }: { pageId: string; sections: DraftSection[] }) {
  const canEdit = useCanEdit()
  const selection = useDesignStore((s) => s.selection)
  const section = sections.find((s) => s.id === selection.sectionId)
  // 캔버스에서 사진 칸을 골랐으면 그 칸, 아니면 고른 블록의 사진 칸 가운데 하나를 여기서 고른다
  // (사진에 칸 표시가 없는 템플릿도 바꿀 수 있게)
  const fields = section ? imageFieldsOf(section) : []
  const fieldKeys = fields.join(',')
  const [chosen, setChosen] = useState('')
  useEffect(() => {
    const keys = fieldKeys ? fieldKeys.split(',') : []
    setChosen(isImageField(selection.field) && keys.includes(selection.field as string) ? (selection.field as string) : (keys[0] ?? ''))
  }, [fieldKeys, selection.field])
  const imageField = section && chosen ? chosen : null
  const current = section && imageField ? readField(section.settings, imageField) : ''
  const upload = useUploadImage()
  const { apply } = useDesignSession(pageId)
  const [uploaded, setUploaded] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const images = [...uploaded.filter((u) => !pageImages(sections).includes(u)), ...pageImages(sections)]

  const pick = (url: string) => {
    if (!section || !imageField) {
      toast.info('사진이 있는 블록을 먼저 골라 주세요.')
      return
    }
    const op = fieldsOp(section, [{ field: imageField, value: url }], `${section.label} · 사진 바꿈`)
    if (!op) {
      toast.error('고른 사진 칸을 찾지 못했어요.')
      return
    }
    apply(op)
  }

  const onFile = (file: File | undefined) => {
    if (!file) return
    if (!isUploadableImage(file)) {
      toast.error('20MB 이하 사진 파일만 올릴 수 있어요.')
      return
    }
    upload.mutate(
      { file, sectionId: section?.id, context: 'gallery' },
      {
        onSuccess: ({ url }) => {
          setUploaded((list) => [url, ...list])
          if (section && imageField) pick(url)
          else toast.success('사진을 올렸어요. 사진 칸을 고른 뒤 누르면 바뀌어요.')
        },
        onError: (err) => toast.error(pickErrorMessage(err, '사진을 올리지 못했어요.')),
      },
    )
  }

  return (
    <div className="space-y-2 px-3 pb-3">
      {canEdit && (
        <>
          <button
            type="button"
            disabled={upload.isPending}
            onClick={() => fileRef.current?.click()}
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#e6e6e6] bg-white text-[13px] font-semibold text-slate-800 hover:bg-[#f2f3f7] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" aria-hidden />
            {upload.isPending ? '올리는 중…' : '사진 가져오기'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="사진 파일"
            onChange={(e) => {
              onFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </>
      )}
      {section && fields.length > 0 && (
        <label className="block text-xs text-slate-600">
          <span className="mb-1 block font-semibold">{section.label} · 바꿀 사진</span>
          <select
            aria-label="바꿀 사진 칸"
            value={chosen}
            onChange={(e) => setChosen(e.target.value)}
            className="h-8 w-full rounded-md border border-[#e6e6e6] bg-white px-2 text-xs"
          >
            {fields.map((f) => (
              <option key={f} value={f}>
                {pathLabel(f)}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="rounded-lg bg-[#f5f6f8] p-2.5 text-xs leading-relaxed text-slate-600">
        {imageField
          ? '사진을 누르면 고른 사진 칸이 그 사진으로 바뀌어요. ⌘Z 로 되돌려요.'
          : section
            ? '이 블록에는 사진 칸이 없어요. 사진이 있는 블록을 골라 주세요.'
            : '캔버스나 레이어에서 사진이 있는 블록을 고른 뒤, 여기서 사진을 누르세요.'}
      </p>
      <p className="pt-1 text-xs font-semibold text-slate-500">이 페이지 사진 {images.length}개</p>
      {images.length === 0 ? (
        <p className="text-xs text-slate-500">아직 사진이 없어요.</p>
      ) : (
        <ul aria-label="사진" className="grid grid-cols-2 gap-1.5">
          {images.map((url) => (
            <li key={url}>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => pick(url)}
                aria-label={`사진 쓰기 ${url.split('/').pop() ?? ''}`}
                aria-pressed={url === current}
                className={`block aspect-[4/3] w-full overflow-hidden rounded-md bg-slate-100 ${
                  url === current ? 'ring-2 ring-[#0d99ff]' : 'hover:ring-2 hover:ring-slate-300'
                }`}
              >
                {/* 템플릿 예시 사진은 홈페이지 안 경로 — 홈페이지 주소를 붙여 보여 준다 */}
                <img
                  src={url.startsWith('/') && !url.startsWith('//') ? `${clientOrigin()}${url}` : url}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
