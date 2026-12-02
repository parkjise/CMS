import { type Control, Controller, type FieldErrors } from 'react-hook-form'
import type { BoardField, BodyNode } from '@cms/types'
import { Input, Textarea, Toggle } from '@cms/ui'
import { RichTextEditor } from '@/components/boards/RichTextEditor'
import { type ContentFileValue, ContentFileInput } from '@/components/contents/ContentFileInput'
import { ContentGroupInput } from '@/components/contents/ContentGroupInput'
import { ContentReferenceInput } from '@/components/contents/ContentReferenceInput'
import { ImageUploadField } from '@/components/content/forms/ImageUploadField'
import type { CustomValues, GroupRow } from '@/lib/customFields'

interface CustomFieldInputsProps {
  fields: BoardField[]
  control: Control<CustomValues>
  errors: FieldErrors<CustomValues>
  /** 값을 고치면 그 칸의 오류를 지운다 */
  clearError?: (key: string) => void
  /** 고치는 콘텐츠 — 참조 칸에서 자기 자신은 고를 수 없다 (T-278) */
  itemId?: string
}

const INPUT_TYPES = { TEXT: 'text', NUMBER: 'number', DATE: 'date', PHONE: 'tel', EMAIL: 'email', URL: 'url' } as const

const titleOf = (field: BoardField): string => (field.is_required ? `${field.label} (필수)` : field.label)

function Hint({ field, error }: { field: BoardField; error?: string }) {
  if (error) {
    return (
      <p role="alert" className="mt-1.5 text-sm text-red-600">
        {error}
      </p>
    )
  }
  return field.help_text ? <p className="mt-1.5 text-sm text-slate-500">{field.help_text}</p> : null
}

/** 칸 정의대로 그리는 입력칸 (BM-06) — 글쓰기 화면과 필드 빌더 미리보기가 같이 쓴다 */
export function CustomFieldInputs({ fields, control, errors, clearError, itemId }: CustomFieldInputsProps) {
  return (
    <>
      {fields.map((field) => (
        <Controller
          key={field.id}
          name={field.field_key}
          control={control}
          render={({ field: { value, onChange: setValue } }) => {
            const error = errors[field.field_key]?.message as string | undefined
            const onChange = (next: unknown) => {
              clearError?.(field.field_key)
              setValue(next)
            }
            switch (field.field_type) {
              case 'TEXT':
              case 'NUMBER':
              case 'DATE':
              case 'PHONE':
              case 'EMAIL':
              case 'URL':
                return (
                  <Input
                    label={titleOf(field)}
                    type={INPUT_TYPES[field.field_type]}
                    min={field.min ?? undefined}
                    max={field.max ?? undefined}
                    maxLength={field.field_type === 'NUMBER' || field.field_type === 'DATE' ? undefined : 500}
                    placeholder={field.placeholder}
                    helperText={field.help_text || undefined}
                    error={error}
                    value={(value as string | number | null) ?? ''}
                    onChange={(e) => onChange(e.target.value)}
                  />
                )
              case 'TEXTAREA':
                return (
                  <Textarea
                    label={titleOf(field)}
                    rows={4}
                    maxLength={5000}
                    placeholder={field.placeholder}
                    helperText={field.help_text || undefined}
                    error={error}
                    value={(value as string | null) ?? ''}
                    onChange={(e) => onChange(e.target.value)}
                  />
                )
              case 'SELECT':
                return (
                  <div>
                    <label htmlFor={`field-${field.id}`} className="mb-1.5 block text-sm font-medium text-slate-700">
                      {titleOf(field)}
                    </label>
                    <select
                      id={`field-${field.id}`}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50"
                      value={(value as string | null) ?? ''}
                      onChange={(e) => onChange(e.target.value)}
                    >
                      <option value="">선택 안 함</option>
                      {field.options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <Hint field={field} error={error} />
                  </div>
                )
              case 'MULTI_SELECT': {
                const picked = (value as string[] | null) ?? []
                return (
                  <fieldset>
                    <legend className="mb-1.5 text-sm font-medium text-slate-700">{titleOf(field)}</legend>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                      {field.options.map((option) => (
                        <label key={option.value} className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={picked.includes(option.value)}
                            onChange={(e) =>
                              onChange(
                                e.target.checked
                                  ? [...picked, option.value]
                                  : picked.filter((v) => v !== option.value),
                              )
                            }
                          />
                          {option.label}
                        </label>
                      ))}
                    </div>
                    <Hint field={field} error={error} />
                  </fieldset>
                )
              }
              case 'BOOLEAN':
                return (
                  <div>
                    <Toggle
                      label={titleOf(field)}
                      checked={value === true}
                      onChange={(e) => onChange(e.target.checked)}
                    />
                    <Hint field={field} error={error} />
                  </div>
                )
              case 'RATING':
                return (
                  <fieldset>
                    <legend className="mb-1.5 text-sm font-medium text-slate-700">{titleOf(field)}</legend>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                      {[1, 2, 3, 4, 5].map((score) => (
                        <label key={score} className="flex items-center gap-1.5 text-sm text-slate-700">
                          <input
                            type="radio"
                            name={`field-${field.id}`}
                            checked={Number(value) === score}
                            onChange={() => onChange(score)}
                          />
                          {score}점
                        </label>
                      ))}
                      {!field.is_required && (
                        <label className="flex items-center gap-1.5 text-sm text-slate-500">
                          <input
                            type="radio"
                            name={`field-${field.id}`}
                            checked={!value}
                            onChange={() => onChange('')}
                          />
                          선택 안 함
                        </label>
                      )}
                    </div>
                    <Hint field={field} error={error} />
                  </fieldset>
                )
              case 'RICH_TEXT':
                // 서식 글 — 콘텐츠 유형 칸 (T-277), 본문과 같은 편집기
                return (
                  <div>
                    <p className="mb-2 text-sm font-medium text-slate-700">{titleOf(field)}</p>
                    <RichTextEditor
                      initial={Array.isArray(value) ? (value as BodyNode[]) : []}
                      editable
                      onChange={(next) => onChange(next)}
                    />
                    <Hint field={field} error={error} />
                  </div>
                )
              case 'VIDEO':
                // 동영상 주소 — 콘텐츠 유형 칸 (T-277)
                return (
                  <Input
                    label={titleOf(field)}
                    type="url"
                    maxLength={500}
                    placeholder={field.placeholder || 'https://www.youtube.com/watch?v=…'}
                    helperText={field.help_text || '유튜브 · 비메오 주소나 mp4 · webm 파일 주소'}
                    error={error}
                    value={(value as string | null) ?? ''}
                    onChange={(e) => onChange(e.target.value)}
                  />
                )
              case 'FILE':
                // 올린 파일 — 콘텐츠 유형 칸 (T-277)
                return (
                  <div>
                    <ContentFileInput
                      label={titleOf(field)}
                      value={(value as ContentFileValue | null) ?? null}
                      onChange={onChange}
                    />
                    <Hint field={field} error={error} />
                  </div>
                )
              case 'REFERENCE':
                // 다른 콘텐츠 고르기 — 콘텐츠 유형 칸 (T-278)
                return (
                  <ContentReferenceInput
                    label={titleOf(field)}
                    targetTypeId={field.target_type_id}
                    multiple={Boolean(field.multiple)}
                    value={Array.isArray(value) ? (value as string[]) : []}
                    onChange={onChange}
                    selfId={itemId}
                    helpText={field.help_text || undefined}
                    error={error}
                  />
                )
              case 'GROUP':
                // 같은 모양 줄 여러 개 — 콘텐츠 유형 칸 (T-278)
                return (
                  <ContentGroupInput
                    label={titleOf(field)}
                    subFields={field.sub_fields ?? []}
                    value={Array.isArray(value) ? (value as GroupRow[]) : []}
                    onChange={onChange}
                    helpText={field.help_text || undefined}
                    error={error}
                  />
                )
              case 'IMAGE':
                return (
                  <div>
                    <ImageUploadField
                      label={titleOf(field)}
                      context="board"
                      value={(value as string | null) ?? ''}
                      onChange={onChange}
                    />
                    <Hint field={field} error={error} />
                  </div>
                )
            }
          }}
        />
      ))}
    </>
  )
}
