import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import type { ContentGroupSubField } from '@cms/types'
import { Button, Toggle } from '@cms/ui'
import { ImageUploadField } from '@/components/content/forms/ImageUploadField'
import { type GroupRow, MAX_GROUP_ROWS } from '@/lib/customFields'

interface ContentGroupInputProps {
  label: string
  subFields: ContentGroupSubField[]
  value: GroupRow[]
  onChange: (value: GroupRow[]) => void
  helpText?: string
  error?: string
}

const INPUT_TYPES = { TEXT: 'text', NUMBER: 'number', DATE: 'date', URL: 'url' } as const

/**
 * 반복 그룹 칸 입력 (T-278, 원본 CM-03 '반복 · 그룹 필드') — 같은 모양 줄을 더하고 빼고 옮긴다.
 * 빈 줄은 저장할 때 빠진다. 줄이 있으면 그 줄의 필수 칸은 채워야 한다.
 */
export function ContentGroupInput({ label, subFields, value, onChange, helpText, error }: ContentGroupInputProps) {
  const rows = value
  const setCell = (index: number, key: string, cell: unknown) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: cell } : row)))
  const move = (index: number, delta: number) => {
    const next = [...rows]
    const [row] = next.splice(index, 1)
    next.splice(index + delta, 0, row)
    onChange(next)
  }

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-slate-700">{label}</legend>
      {rows.length === 0 && <p className="mb-2 text-sm text-slate-400">아직 줄이 없어요.</p>}
      <ol className="space-y-2">
        {rows.map((row, index) => (
          <li key={index} className="rounded-lg border border-slate-200 p-3" aria-label={`${label} ${index + 1}번째 줄`}>
            <div className="grid gap-2 sm:grid-cols-2">
              {subFields.map((sub) => (
                <SubInput
                  key={sub.key}
                  sub={sub}
                  rowLabel={`${index + 1}번째 줄`}
                  value={row[sub.key]}
                  onChange={(cell) => setCell(index, sub.key, cell)}
                />
              ))}
            </div>
            <div className="mt-2 flex justify-end gap-1">
              <button
                type="button"
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                aria-label={`${index + 1}번째 줄 위로`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                aria-label={`${index + 1}번째 줄 아래로`}
                disabled={index === rows.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                aria-label={`${index + 1}번째 줄 빼기`}
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="mt-2"
        disabled={rows.length >= MAX_GROUP_ROWS}
        onClick={() => onChange([...rows, {}])}
      >
        <Plus className="mr-1 h-4 w-4" aria-hidden="true" />줄 추가
      </Button>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      ) : (
        helpText && <p className="mt-1.5 text-sm text-slate-500">{helpText}</p>
      )}
    </fieldset>
  )
}

interface SubInputProps {
  sub: ContentGroupSubField
  rowLabel: string
  value: unknown
  onChange: (value: unknown) => void
}

function SubInput({ sub, rowLabel, value, onChange }: SubInputProps) {
  const title = sub.is_required ? `${sub.label} (필수)` : sub.label
  const aria = `${rowLabel} ${sub.label}`
  switch (sub.field_type) {
    case 'TEXT':
    case 'NUMBER':
    case 'DATE':
    case 'URL':
      return (
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">{title}</span>
          <input
            aria-label={aria}
            type={INPUT_TYPES[sub.field_type]}
            maxLength={sub.field_type === 'TEXT' || sub.field_type === 'URL' ? 500 : undefined}
            value={(value as string | number | null) ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-300 px-3"
          />
        </label>
      )
    case 'TEXTAREA':
      return (
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block text-slate-600">{title}</span>
          <textarea
            aria-label={aria}
            rows={2}
            maxLength={5000}
            value={(value as string | null) ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
      )
    case 'SELECT':
      return (
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">{title}</span>
          <select
            aria-label={aria}
            value={(value as string | null) ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3"
          >
            <option value="">선택 안 함</option>
            {(sub.choices ?? []).map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      )
    case 'BOOLEAN':
      return (
        <div className="pt-6">
          <Toggle label={title} size="sm" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        </div>
      )
    case 'IMAGE':
      return (
        <div className="sm:col-span-2">
          <ImageUploadField label={title} context="board" value={(value as string | null) ?? ''} onChange={onChange} />
        </div>
      )
  }
}
