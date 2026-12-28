import React, { useState, useRef, useLayoutEffect, useEffect } from 'react'
import {
  SharedSelect,
  type SelectOptionItem,
  type SelectSize,
} from '../../apps/client/templates/shared/select/Select'
import type { SharedSelectId } from '../../apps/client/templates/shared/select/registry'
import sites from './sites.json'
// @ts-expect-error esbuild dataurl asset import
import glassBg from './glass-bg.jpg'

type Design = {
  label: string
  placeholder: string
  accent: string
}

const SAMPLE_OPTIONS: SelectOptionItem[] = [
  { value: 'opt1', label: '제품 도입 상담', description: '전담 매니저가 1:1 맞춤 견적을 안내합니다.', badge: '추천' },
  { value: 'opt2', label: '파트너십 / ODM 문의', description: '공동 연구개발 및 대량 생산 협력을 논의합니다.' },
  { value: 'opt3', label: '기술 자료 및 카탈로그 요청', description: '최신 사양서와 인증 문서를 받아보실 수 있습니다.' },
  { value: 'opt4', label: '기타 일반 문의', description: '일반 고객지원 채널로 연결됩니다.' },
]

const STORAGE_PREFIX = 'tenant-select-lab.design.v1.'
const TRASH_KEY = 'tenant-select-lab.deleted.v1'

function defaults(i: number): Design {
  const s = sites[i]
  return { label: s.label, placeholder: s.placeholder, accent: s.accent }
}

function readDesign(i: number): Design {
  const base = defaults(i)
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + sites[i].id)
    if (!raw) return base
    const d = JSON.parse(raw)
    if (d && typeof d === 'object' && typeof d.label === 'string') return { ...base, ...d }
  } catch {}
  return base
}

function readTrash(): string[] {
  try {
    const values = JSON.parse(localStorage.getItem(TRASH_KEY) ?? '[]')
    return Array.isArray(values) ? values.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function SelectShowcaseStage({
  id,
  design,
  darkCanvas,
  onNotice,
}: {
  id: SharedSelectId
  design: Design
  darkCanvas: boolean
  onNotice?: (msg: string) => void
}) {
  const [size, setSize] = useState<SelectSize>('md')
  const [disabled, setDisabled] = useState(false)
  const [hasError, setHasError] = useState(false)

  const isGlass = id === 'SELECT008'

  return (
    <div
      style={{
        position: 'relative',
        padding: 28,
        borderRadius: 12,
        background: isGlass
          ? '#0b1021'
          : darkCanvas
            ? 'radial-gradient(circle at 20% 20%, #1e293b, #090d16)'
            : '#f8fafc',
        border: isGlass
          ? '1px solid rgba(255, 255, 255, 0.14)'
          : '1px solid rgba(15, 23, 42, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      {isGlass && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 12,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 0,
            backgroundImage: `url(${glassBg})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}
      <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start' }}>
        <SharedSelect
          variant={id}
          label={design.label}
          placeholder={design.placeholder}
          size={size}
          disabled={disabled}
          errorText={hasError ? '필수 항목을 선택해 주세요.' : undefined}
          helperText={!hasError ? '키보드 화살표(↑/↓)·Enter·Esc 조작을 지원합니다.' : undefined}
          options={SAMPLE_OPTIONS}
          style={{ ['--tsl-accent' as string]: design.accent, ...(darkCanvas ? { color: '#fff' } : {}) }}
          onChange={(val) => onNotice?.(`[${id}] "${val}" 선택됨`)}
          onChangeMultiple={(vals) => onNotice?.(`[${id}] ${vals.length}개 선택됨 (${vals.join(', ')})`)}
        />
      </div>

      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(['sm', 'md', 'lg'] as const).map((sz) => (
          <button
            key={sz}
            type="button"
            className="edit-design"
            aria-pressed={size === sz}
            onClick={() => setSize(sz)}
            style={size === sz ? { background: '#111827', color: '#fff' } : undefined}
          >
            {sz.toUpperCase()}
          </button>
        ))}
        <button
          type="button"
          className="edit-design"
          aria-pressed={hasError}
          onClick={() => setHasError((v) => !v)}
        >
          오류 상태 {hasError ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          className="edit-design"
          aria-pressed={disabled}
          onClick={() => setDisabled((v) => !v)}
        >
          비활성 {disabled ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  )
}

function SelectEditor({
  index,
  design,
  save,
  close,
}: {
  index: number
  design: Design
  save: (d: Design) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(design)
  const [error, setError] = useState('')
  const s = sites[index]

  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.label.trim()) {
      setError('라벨을 입력하세요.')
      return
    }
    try {
      localStorage.setItem(STORAGE_PREFIX + s.id, JSON.stringify(draft))
    } catch {
      setError('브라우저 저장 공간을 확인하세요.')
      return
    }
    save(draft)
  }

  return (
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="셀렉트 커스텀">
      <form onSubmit={submit}>
        <div className="preview-bar">
          <strong>{s.id} 커스텀</strong>
          <button type="button" onClick={close}>
            취소
          </button>
          <button className="preview-close">저장</button>
        </div>
        <div style={{ padding: 20 }}>
          <SelectShowcaseStage
            id={s.id as SharedSelectId}
            design={draft}
            darkCanvas={s.darkCanvas}
          />
        </div>
        <div className="custom-fields">
          {error && <p role="alert">{error}</p>}
          <div className="custom-grid">
            <label>
              라벨
              <input
                required
                value={draft.label}
                onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              />
            </label>
            <label>
              플레이스홀더
              <input
                value={draft.placeholder}
                onChange={(e) => setDraft({ ...draft, placeholder: e.target.value })}
              />
            </label>
            <label>
              강조색
              <input
                type="color"
                value={draft.accent.startsWith('#') ? draft.accent : '#5340c8'}
                onChange={(e) => setDraft({ ...draft, accent: e.target.value })}
              />
            </label>
          </div>
          <button
            type="button"
            className="edit-design"
            onClick={() => {
              setDraft(defaults(index))
              setError('')
            }}
          >
            기본 예시로 초기화
          </button>
        </div>
      </form>
    </dialog>
  )
}

export function SelectLab() {
  const [designs, setDesigns] = useState<Design[]>(() => sites.map((_, i) => readDesign(i)))
  const [deleted, setDeleted] = useState<string[]>(readTrash)
  const [editing, setEditing] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  const visible = sites.map((_, i) => i).filter((i) => !deleted.includes(sites[i].id))

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 2500)
    return () => clearTimeout(t)
  }, [notice])

  function saveTrash(next: string[]) {
    setDeleted(next)
    try {
      localStorage.setItem(TRASH_KEY, JSON.stringify(next))
    } catch {}
  }

  return (
    <>
      {editing !== null && (
        <SelectEditor
          index={editing}
          design={designs[editing]}
          close={() => setEditing(null)}
          save={(d) => {
            setDesigns(designs.map((v, j) => (j === editing ? d : v)))
            setEditing(null)
          }}
        />
      )}
      <main className="catalog">
        <div className="catalog-head">
          <h1>
            셀렉트 컴포넌트 디자인 목록 <small>{visible.length}종</small>
          </h1>
        </div>
        <p>단일 선택, 검색형 콤보박스, 다중 선택 칩, 모바일 바텀시트 및 오류·비활성·크기 상태를 직접 조작할 수 있습니다.</p>

        {deleted.length > 0 && (
          <details className="trash" open={!visible.length || undefined}>
            <summary>삭제한 항목 ({deleted.length}) · 복원</summary>
            {sites.map(
              (site) =>
                deleted.includes(site.id) && (
                  <div key={site.id}>
                    {site.id}　{site.name}
                    <button
                      type="button"
                      onClick={() => saveTrash(deleted.filter((id) => id !== site.id))}
                    >
                      복원
                    </button>
                  </div>
                )
            )}
          </details>
        )}

        {sites.map((site, i) => {
          if (deleted.includes(site.id)) return null
          return (
            <article key={site.id}>
              <div className="catalog-title">
                <span>{site.id}</span>
                <h2>{site.name}</h2>
                <p>
                  {site.platform} — {site.desc}
                </p>
                <button type="button" className="edit-design" onClick={() => setEditing(i)}>
                  커스텀
                </button>
                <button
                  type="button"
                  className="remove"
                  onClick={() => {
                    if (window.confirm(`${site.id}을(를) 이 브라우저 목록에서 삭제할까요?`)) {
                      saveTrash([...deleted, site.id])
                    }
                  }}
                >
                  삭제
                </button>
              </div>
              <SelectShowcaseStage
                id={site.id as SharedSelectId}
                design={designs[i]}
                darkCanvas={site.darkCanvas}
                onNotice={setNotice}
              />
            </article>
          )
        })}
      </main>
      {notice && <div className="notice">{notice}</div>}
    </>
  )
}
