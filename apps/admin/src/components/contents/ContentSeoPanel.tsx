import { Input, Textarea, Toggle } from '@cms/ui'
import { ImageUploadField } from '@/components/content/forms/ImageUploadField'
import type { ContentSeo } from '@/hooks/useContentItems'

export const SEO_TITLE_MAX = 60
export const SEO_DESCRIPTION_MAX = 160

interface ContentSeoPanelProps {
  value: ContentSeo
  onChange: (value: ContentSeo) => void
  /** 비웠을 때 대신 쓰는 값 — 콘텐츠 제목 · 요약 · 대표 사진 */
  fallback: { title: string; description: string; image: string }
  error?: string
}

/** SEO 메타 (T-279, CM-02) — 검색 결과 · 공유 미리보기, 비우면 콘텐츠 값을 쓴다 */
export function ContentSeoPanel({ value, onChange, fallback, error }: ContentSeoPanelProps) {
  const set = (patch: Partial<ContentSeo>) => onChange({ ...value, ...patch })
  const shownTitle = value.title.trim() || fallback.title.trim() || '제목 없음'
  const shownDescription = value.description.trim() || fallback.description.trim()

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5" aria-label="검색 · 공유 (SEO)">
      <div>
        <h2 className="font-semibold text-slate-900">검색 · 공유 (SEO)</h2>
        <p className="mt-0.5 text-sm text-slate-500">비워 두면 콘텐츠 제목 · 요약 · 대표 사진을 써요.</p>
      </div>
      <Input
        label="검색 제목"
        value={value.title}
        maxLength={SEO_TITLE_MAX}
        placeholder={fallback.title}
        helperText={`${value.title.length}/${SEO_TITLE_MAX}자`}
        onChange={(e) => set({ title: e.target.value })}
      />
      <Textarea
        label="검색 설명"
        value={value.description}
        maxLength={SEO_DESCRIPTION_MAX}
        rows={2}
        placeholder={fallback.description}
        helperText={`${value.description.length}/${SEO_DESCRIPTION_MAX}자`}
        onChange={(e) => set({ description: e.target.value })}
      />
      <div>
        <ImageUploadField
          label="공유 이미지"
          value={value.image ?? ''}
          context="board"
          onChange={(url) => set({ image: url || null })}
        />
        {error && (
          <p role="alert" className="mt-1.5 text-sm text-red-600">
            {error}
          </p>
        )}
      </div>
      <Toggle
        label="검색엔진에 싣지 않기"
        checked={value.noindex}
        onChange={(e) => set({ noindex: e.target.checked })}
      />
      <div className="rounded-md bg-slate-50 p-3" aria-label="검색 결과 미리보기">
        <p className="text-xs text-slate-500">검색 결과에서 이렇게 보여요</p>
        <p className="mt-1 truncate text-base text-blue-700">{shownTitle}</p>
        <p className="line-clamp-2 text-sm text-slate-600">{shownDescription || '설명이 없어요.'}</p>
        {value.noindex && <p className="mt-1 text-xs text-amber-700">검색엔진에 싣지 않아요.</p>}
      </div>
    </section>
  )
}
