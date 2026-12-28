'use client'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import './select.css'
import { selectIds, type SharedSelectId } from './registry'

export interface SelectOptionItem {
  value: string
  label: string
  description?: string
  badge?: string
  disabled?: boolean
}

export type SelectSize = 'sm' | 'md' | 'lg'

export interface SharedSelectProps {
  variant: SharedSelectId
  label?: string
  placeholder?: string
  helperText?: string
  errorText?: string
  size?: SelectSize
  disabled?: boolean
  options: SelectOptionItem[]
  value?: string
  values?: string[]
  onChange?: (value: string) => void
  onChangeMultiple?: (values: string[]) => void
  className?: string
  style?: CSSProperties
}

const VARIANT_CLASS: Record<SharedSelectId, string> = {
  SELECT001: 'tsl-v1',
  SELECT002: 'tsl-v2',
  SELECT003: 'tsl-v3',
  SELECT004: 'tsl-v4',
  SELECT005: 'tsl-v5',
  SELECT006: 'tsl-v6',
  SELECT007: 'tsl-v7',
  SELECT008: 'tsl-v8',
  SELECT009: 'tsl-v9',
  SELECT010: 'tsl-v10',
}

export function SharedSelect({
  variant,
  label,
  placeholder = '항목을 선택하세요',
  helperText,
  errorText,
  size = 'md',
  disabled = false,
  options,
  value,
  values,
  onChange,
  onChangeMultiple,
  className = '',
  style,
}: SharedSelectProps) {
  const index = selectIds.indexOf(variant)
  const resolvedVariant = selectIds[index >= 0 ? index : 0]
  const isMulti = resolvedVariant === 'SELECT004'
  const isSearchable = resolvedVariant === 'SELECT003'
  const isSheet = resolvedVariant === 'SELECT010'

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const [innerVal, setInnerVal] = useState(value ?? '')
  const [innerVals, setInnerVals] = useState<string[]>(values ?? [])

  const rootRef = useRef<HTMLDivElement>(null)
  const listboxId = useId()
  const labelId = useId()

  const currentVal = value !== undefined ? value : innerVal
  const currentVals = values !== undefined ? values : innerVals

  const filtered = isSearchable && query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  function selectSingle(val: string) {
    if (value === undefined) setInnerVal(val)
    onChange?.(val)
    setOpen(false)
  }

  function toggleMulti(val: string) {
    const next = currentVals.includes(val)
      ? currentVals.filter((v) => v !== val)
      : [...currentVals, val]
    if (values === undefined) setInnerVals(next)
    onChangeMultiple?.(next)
  }

  function handleTriggerKeyDown(e: React.KeyboardEvent) {
    if (disabled) return
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      if (!open) {
        e.preventDefault()
        setOpen(true)
        setActiveIdx(0)
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIdx((p) => (p + 1) % Math.max(1, filtered.length))
      } else if (e.key === 'Enter' && filtered[activeIdx] && !filtered[activeIdx].disabled) {
        e.preventDefault()
        if (isMulti) toggleMulti(filtered[activeIdx].value)
        else selectSingle(filtered[activeIdx].value)
      }
    } else if (e.key === 'ArrowUp' && open) {
      e.preventDefault()
      setActiveIdx((p) => (p - 1 + filtered.length) % Math.max(1, filtered.length))
    }
  }

  const selectedOption = options.find((o) => o.value === currentVal)
  const isFilled = isMulti ? currentVals.length > 0 : Boolean(selectedOption)

  const renderOptions = () => (
    <>
      {isSearchable && (
        <div className="tsl-search-box">
          <Search size={14} aria-hidden="true" style={{ opacity: 0.6 }} />
          <input
            type="text"
            placeholder="검색어 입력..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIdx(0)
            }}
          />
        </div>
      )}
      {filtered.length === 0 ? (
        <div style={{ padding: '12px 10px', fontSize: 13, color: 'var(--tsl-muted)' }}>
          일치하는 항목이 없습니다.
        </div>
      ) : (
        filtered.map((opt, idx) => {
          const isSel = isMulti ? currentVals.includes(opt.value) : currentVal === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={isSel}
              data-active={activeIdx === idx}
              disabled={opt.disabled}
              className="tsl-opt"
              onClick={() => (isMulti ? toggleMulti(opt.value) : selectSingle(opt.value))}
            >
              <div>
                <span style={{ display: 'block' }}>{opt.label}</span>
                {resolvedVariant === 'SELECT006' && opt.description && (
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--tsl-muted)', marginTop: 2 }}>
                    {opt.description}
                  </span>
                )}
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {opt.badge && (
                  <span
                    style={{
                      fontSize: 11,
                      padding: '2px 6px',
                      borderRadius: 6,
                      background: 'rgba(83, 64, 200, 0.1)',
                      color: 'var(--tsl-accent)',
                    }}
                  >
                    {opt.badge}
                  </span>
                )}
                {isSel && <Check size={15} aria-hidden="true" />}
              </span>
            </button>
          )
        })
      )}
    </>
  )

  return (
    <div
      ref={rootRef}
      className={`tsl-root ${VARIANT_CLASS[resolvedVariant]} ${className}`.trim()}
      data-tenant-select={resolvedVariant}
      data-size={size}
      data-open={open}
      data-filled={isFilled}
      data-error={Boolean(errorText)}
      style={style}
    >
      {label && (
        <label id={labelId} className="tsl-label">
          {label}
        </label>
      )}
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-labelledby={label ? labelId : undefined}
        className="tsl-trigger"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleTriggerKeyDown}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          {isMulti && currentVals.length > 0 ? (
            <div className="tsl-chips">
              {currentVals.map((val) => {
                const item = options.find((o) => o.value === val)
                return (
                  <span key={val} className="tsl-chip">
                    {item?.label ?? val}
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={`${item?.label ?? val} 제거`}
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleMulti(val)
                      }}
                    >
                      <X size={12} />
                    </span>
                  </span>
                )
              })}
            </div>
          ) : selectedOption ? (
            <span>{selectedOption.label}</span>
          ) : (
            <span className="tsl-placeholder">{placeholder}</span>
          )}
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {resolvedVariant === 'SELECT009' && isFilled && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="선택 초기화"
              onClick={(e) => {
                e.stopPropagation()
                selectSingle('')
              }}
            >
              <X size={14} />
            </span>
          )}
          <ChevronDown size={16} className="tsl-chev" aria-hidden="true" />
        </span>
      </button>

      {open &&
        (isSheet ? (
          <div className="tsl-sheet-backdrop" onClick={() => setOpen(false)}>
            <div
              id={listboxId}
              role="listbox"
              aria-label={label || '옵션 선택'}
              className="tsl-sheet"
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <strong>{label || placeholder}</strong>
                <button
                  type="button"
                  aria-label="닫기"
                  onClick={() => setOpen(false)}
                  style={{ border: 0, background: 'transparent', cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>
              {renderOptions()}
            </div>
          </div>
        ) : (
          <div
            id={listboxId}
            role="listbox"
            aria-multiselectable={isMulti || undefined}
            className="tsl-menu"
          >
            {renderOptions()}
          </div>
        ))}

      {errorText ? (
        <p className="tsl-err" role="alert">
          {errorText}
        </p>
      ) : (
        helperText && <p className="tsl-help">{helperText}</p>
      )}
    </div>
  )
}
