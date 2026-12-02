import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { useContentItems } from '@/hooks/useContentItems'
import { MAX_REFERENCES } from '@/lib/customFields'

interface ContentReferenceInputProps {
  label: string
  /** 고를 수 있는 유형 */
  targetTypeId: string | null | undefined
  multiple: boolean
  value: string[]
  onChange: (value: string[]) => void
  /** 자기 자신은 고를 수 없다 */
  selfId?: string
  helpText?: string
  error?: string
}

/**
 * 콘텐츠 참조 칸 입력 (T-278, 원본 CM-03 '참조 필드') — 고른 유형의 콘텐츠를 하나 또는 여러 개.
 * 휴지통 콘텐츠는 목록에 없고, 이미 고른 것이 지워졌으면 '찾을 수 없는 콘텐츠'로 보여 뺄 수 있게 한다.
 */
export function ContentReferenceInput({
  label,
  targetTypeId,
  multiple,
  value,
  onChange,
  selfId,
  helpText,
  error,
}: ContentReferenceInputProps) {
  const [q, setQ] = useState('')
  const { data, isLoading } = useContentItems({ page: 1, size: 100, type_id: targetTypeId ?? undefined, q: q || undefined })
  // 검색해도 고른 콘텐츠 이름은 남도록 전체 목록도 함께 (검색어 없을 때와 같은 키)
  const { data: all } = useContentItems({ page: 1, size: 100, type_id: targetTypeId ?? undefined })
  const titles = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of [...(all?.items ?? []), ...(data?.items ?? [])]) map.set(item.id, item.title)
    return map
  }, [all, data])
  const options = (data?.items ?? []).filter((item) => item.id !== selfId)

  if (!targetTypeId) {
    return <p className="text-sm text-amber-700">{label}: 참조할 유형이 정해지지 않았어요. 유형 설정에서 골라 주세요.</p>
  }

  const pick = (id: string) => {
    if (value.includes(id)) onChange(value.filter((v) => v !== id))
    else onChange(multiple ? [...value, id].slice(0, MAX_REFERENCES) : [id])
  }

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-slate-700">{label}</legend>
      {value.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2" aria-label={`${label} 고른 콘텐츠`}>
          {value.map((id) => (
            <li key={id} className="flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-sm">
              <span className={titles.has(id) ? 'text-slate-700' : 'text-rose-600'}>
                {titles.get(id) ?? '찾을 수 없는 콘텐츠'}
              </span>
              <button
                type="button"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                aria-label={`${titles.get(id) ?? '찾을 수 없는 콘텐츠'} 빼기`}
                onClick={() => onChange(value.filter((v) => v !== id))}
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        type="search"
        aria-label={`${label} 검색`}
        placeholder="제목으로 찾기"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="mb-2 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm"
      />
      <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200">
        {isLoading ? (
          <p className="p-3 text-sm text-slate-400">불러오는 중…</p>
        ) : options.length === 0 ? (
          <p className="p-3 text-sm text-slate-400">고를 수 있는 콘텐츠가 없어요.</p>
        ) : (
          options.map((item) => (
            <label key={item.id} className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={`ref-${label}`}
                checked={value.includes(item.id)}
                onChange={() => pick(item.id)}
              />
              <span className="flex-1">{item.title}</span>
              {item.status !== 'PUBLISHED' && <span className="text-xs text-amber-600">초안 — 홈페이지에 안 보여요</span>}
            </label>
          ))
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      ) : (
        <p className="mt-1.5 text-sm text-slate-500">
          {helpText || (multiple ? `여러 개를 고를 수 있어요 (최대 ${MAX_REFERENCES}개).` : '하나만 고를 수 있어요.')}
        </p>
      )}
    </fieldset>
  )
}
