import React, { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { SharedButton, type ButtonSize } from '../../apps/client/templates/shared/button/Button'
import type { SharedButtonId } from '../../apps/client/templates/shared/button/registry'
import sites from './sites.json'
// @ts-expect-error esbuild dataurl asset import
import glassBg from './glass-bg.jpg'

type Design = {
  label: string
  bg: string
  fg: string
  accent: string
}

const STORAGE_PREFIX = 'tenant-button-lab.design.v1.'
const TRASH_KEY = 'tenant-button-lab.deleted.v1'

function defaults(i: number): Design {
  const s = sites[i]
  return { label: s.label, bg: s.bg, fg: s.fg, accent: s.accent }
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

function ButtonShowcaseStage({
  id,
  design,
  darkCanvas,
  onNotice,
}: {
  id: SharedButtonId
  design: Design
  darkCanvas: boolean
  onNotice?: (msg: string) => void
}) {
  const [selected, setSelected] = useState(false)
  const [loading, setLoading] = useState(false)
  const [disabled, setDisabled] = useState(false)
  const [size, setSize] = useState<ButtonSize>('md')

  const styleVars = {
    '--tbt-bg': design.bg,
    '--tbt-fg': design.fg,
    '--tbt-accent': design.accent,
  } as React.CSSProperties

  const isGlass = id === 'BUTTON004'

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
        gap: 20,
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
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
        <SharedButton
          variant={id}
          label={design.label}
          size={size}
          selected={selected}
          loading={loading}
          disabled={disabled}
          style={styleVars}
          onClick={() => {
            setSelected((v) => !v)
            onNotice?.(`[${id}] "${design.label}" 클릭 (size=${size})`)
          }}
        />
        <SharedButton
          variant={id}
          label={`${design.label} (비활성)`}
          size={size}
          disabled
          style={styleVars}
        />
      </div>

      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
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
          aria-pressed={loading}
          onClick={() => setLoading((v) => !v)}
        >
          로딩 {loading ? 'ON' : 'OFF'}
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

function ButtonEditor({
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
      setError('버튼 문구를 입력하세요.')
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
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="버튼 커스텀">
      <form onSubmit={submit}>
        <div className="preview-bar">
          <strong>{s.id} 커스텀</strong>
          <button type="button" onClick={close}>
            취소
          </button>
          <button className="preview-close">저장</button>
        </div>
        <div style={{ padding: 20 }}>
          <ButtonShowcaseStage
            id={s.id as SharedButtonId}
            design={draft}
            darkCanvas={s.darkCanvas}
          />
        </div>
        <div className="custom-fields">
          {error && <p role="alert">{error}</p>}
          <div className="custom-grid">
            <label>
              버튼 문구
              <input
                required
                value={draft.label}
                onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              />
            </label>
            <label>
              배경색
              <input
                type="color"
                value={draft.bg.startsWith('#') ? draft.bg : '#111827'}
                onChange={(e) => setDraft({ ...draft, bg: e.target.value })}
              />
            </label>
            <label>
              글자색
              <input
                type="color"
                value={draft.fg.startsWith('#') ? draft.fg : '#ffffff'}
                onChange={(e) => setDraft({ ...draft, fg: e.target.value })}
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

export function ButtonLab() {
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
        <ButtonEditor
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
            버튼 컴포넌트 디자인 목록 <small>{visible.length}종</small>
          </h1>
        </div>
        <p>호버·포커스·눌림·선택·로딩·비활성 상태와 SM/MD/LG 크기 전환을 직접 테스트할 수 있습니다.</p>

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
                <p>{site.desc}</p>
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
              <ButtonShowcaseStage
                id={site.id as SharedButtonId}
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
