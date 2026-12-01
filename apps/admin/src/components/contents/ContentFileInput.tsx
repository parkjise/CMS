import { useRef, useState } from 'react'
import { FileText, Upload, X } from 'lucide-react'
import { api } from '@/lib/api'
import { pickErrorMessage } from '@/lib/errorMessages'

/** 파일 칸 값 (T-277) — 저장할 때 서버가 id 로 이름 · 주소 · 크기를 다시 채운다 */
export interface ContentFileValue {
  id: string
  name?: string
  url?: string
  size?: number
}

interface ContentFileInputProps {
  label: string
  value: ContentFileValue | null
  onChange: (value: ContentFileValue | null) => void
  disabled?: boolean
}

const ACCEPT = '.pdf,.hwp,.hwpx,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.jpg,.jpeg,.png,.gif'

const sizeText = (size?: number): string => {
  if (!size) return ''
  return size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(size / 1024))}KB`
}

/**
 * 콘텐츠 파일 칸 입력 (T-277, 기획서 CM-03 '미디어') — 게시판 첨부와 같은 종류 · 20MB 검사.
 * 올리면 바로 칸 값이 되고, 콘텐츠를 저장해야 붙는다.
 */
export function ContentFileInput({ label, value, onChange, disabled }: ContentFileInputProps) {
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      const { data } = await api.post('/v1/contents/files', form)
      onChange(data.data as ContentFileValue)
    } catch (err) {
      setError(pickErrorMessage(err, '파일을 올리지 못했어요.'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-slate-700">{label}</p>
      {value ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
          <FileText className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
          {value.url ? (
            <a href={value.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-blue-700 hover:underline">
              {value.name ?? '파일'}
            </a>
          ) : (
            <span className="min-w-0 truncate">{value.name ?? '파일'}</span>
          )}
          <span className="shrink-0 text-xs text-slate-400">{sizeText(value.size)}</span>
          {!disabled && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="ml-auto rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              aria-label={`${label} 파일 빼기`}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      ) : null}
      {!disabled && (
        <>
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" aria-hidden />
            {uploading ? '올리는 중…' : value ? '다른 파일로 바꾸기' : '파일 올리기'}
          </button>
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            className="hidden"
            aria-label={`${label} 파일 고르기`}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void upload(file)
            }}
          />
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
