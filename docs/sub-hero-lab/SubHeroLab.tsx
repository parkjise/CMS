import React, { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { subHeroVariants } from '../../apps/client/templates/shared/sub-hero/SubHero'
import sites from './sites.json'

type Design = {
  eyebrow: string
  displayTitle: string
  title: string
  subtitle: string
  bg: string
  fg: string
  accent: string
}

const STORAGE_PREFIX = 'tenant-sub-hero-lab.design.v1.'
const TRASH_KEY = 'tenant-sub-hero-lab.deleted.v1'

function defaults(i: number): Design {
  const s = sites[i]
  return {
    eyebrow: s.eyebrow,
    displayTitle: s.displayTitle,
    title: s.title,
    subtitle: s.subtitle,
    bg: s.bg,
    fg: s.fg,
    accent: s.accent,
  }
}

function readDesign(i: number): Design {
  const base = defaults(i)
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + sites[i].id)
    if (!raw) return base
    const d = JSON.parse(raw)
    if (d && typeof d === 'object' && typeof d.title === 'string') {
      return { ...base, ...d }
    }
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

function SubHeroFrame({
  index,
  design,
  mobile,
  onNotice,
}: {
  index: number
  design: Design
  mobile: boolean
  onNotice?: (msg: string) => void
}) {
  const Comp = subHeroVariants[index]
  const s = sites[index]
  const styleVars = {
    '--tsh-bg': design.bg,
    '--tsh-fg': design.fg,
    '--tsh-accent': design.accent,
  } as React.CSSProperties

  return (
    <div
      className="live"
      style={{
        width: mobile ? 390 : '100%',
        marginInline: mobile ? 'auto' : undefined,
        ...styleVars,
      }}
    >
      <Comp
        eyebrow={design.eyebrow}
        displayTitle={design.displayTitle}
        title={design.title}
        subtitle={design.subtitle}
        imageUrl={s.imageUrl}
        imageCaption={s.imageCaption}
        breadcrumbs={s.breadcrumbs}
        tabs={s.tabs}
        ctaLabel={s.ctaLabel}
        ctaHref={s.ctaHref}
        onNavigate={(href, label) => onNotice?.(`[${s.id}] "${label}" 클릭 (${href})`)}
      />
    </div>
  )
}

function SubHeroEditor({
  index,
  design,
  mobile,
  save,
  close,
}: {
  index: number
  design: Design
  mobile: boolean
  save: (d: Design) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(design)
  const [error, setError] = useState('')
  const [phone, setPhone] = useState(mobile)

  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.title.trim()) {
      setError('제목을 입력하세요.')
      return
    }
    try {
      localStorage.setItem(STORAGE_PREFIX + sites[index].id, JSON.stringify(draft))
    } catch {
      setError('브라우저 저장 공간을 확인하세요.')
      return
    }
    save(draft)
  }

  return (
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="서브 히어로 커스텀 편집">
      <form onSubmit={submit}>
        <div className="preview-bar">
          <strong>{sites[index].id} 커스텀</strong>
          <div className="switch">
            {['PC', '모바일'].map((t, j) => (
              <button
                key={t}
                type="button"
                aria-pressed={phone === !!j}
                onClick={() => setPhone(!!j)}
              >
                {t}
              </button>
            ))}
          </div>
          <button type="button" onClick={close}>
            취소
          </button>
          <button className="preview-close">저장</button>
        </div>

        <SubHeroFrame index={index} design={draft} mobile={phone} />

        <div className="custom-fields">
          {error && <p role="alert">{error}</p>}
          <div className="custom-grid">
            <label>
              아이브로우
              <input
                value={draft.eyebrow}
                onChange={(e) => setDraft({ ...draft, eyebrow: e.target.value })}
              />
            </label>
            <label>
              장식 영문 타이틀
              <input
                value={draft.displayTitle}
                onChange={(e) => setDraft({ ...draft, displayTitle: e.target.value })}
              />
            </label>
            <label>
              제목
              <input
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              보조 설명
              <input
                value={draft.subtitle}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
              />
            </label>
            <label>
              배경색
              <input
                type="color"
                value={draft.bg}
                onChange={(e) => setDraft({ ...draft, bg: e.target.value })}
              />
            </label>
            <label>
              글자색
              <input
                type="color"
                value={draft.fg}
                onChange={(e) => setDraft({ ...draft, fg: e.target.value })}
              />
            </label>
            <label>
              강조색
              <input
                type="color"
                value={draft.accent}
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

function SubHeroPreviewDialog({
  index,
  design,
  mobile,
  close,
}: {
  index: number
  design: Design
  mobile: boolean
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [phone, setPhone] = useState(mobile)
  const [notice, setNotice] = useState('')
  const s = sites[index]

  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog
      className="preview"
      ref={dialog}
      onClose={close}
      aria-label={s.name + ' 서브 히어로 구현본 크게 보기'}
    >
      <div className="preview-bar">
        <strong>
          {s.id} · {s.name}
        </strong>
        <div className="switch">
          {['PC', '모바일'].map((t, j) => (
            <button
              key={t}
              type="button"
              aria-pressed={phone === !!j}
              onClick={() => setPhone(!!j)}
            >
              {t}
            </button>
          ))}
        </div>
        <button type="button" className="preview-close" onClick={close}>
          닫기 (Esc)
        </button>
      </div>
      {notice && (
        <div className="notice" role="status" style={{ margin: '12px 24px 0' }}>
          {notice}
        </div>
      )}
      <SubHeroFrame index={index} design={design} mobile={phone} onNotice={setNotice} />
    </dialog>
  )
}

export function SubHeroLab() {
  const [designs, setDesigns] = useState<Design[]>(() => sites.map((_, i) => readDesign(i)))
  const [deleted, setDeleted] = useState<string[]>(readTrash)
  const [mobile, setMobile] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [detailIdx, setDetailIdx] = useState<number | null>(null)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  const shots = (window as unknown as { shots?: Record<string, string> }).shots ?? {}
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

  if (detailIdx !== null) {
    const s = sites[detailIdx]
    const pos = visible.indexOf(detailIdx)
    const shotUrl = shots[mobile ? s.shots.mobile : s.shots.pc]
    return (
      <>
        {editing !== null && (
          <SubHeroEditor
            index={editing}
            design={designs[editing]}
            mobile={mobile}
            close={() => setEditing(null)}
            save={(d) => {
              setDesigns(designs.map((v, j) => (j === editing ? d : v)))
              setEditing(null)
            }}
          />
        )}
        <div className="detail">
          <main className="main">
            <div className="row topbar">
              <button type="button" className="back" onClick={() => setDetailIdx(null)}>
                ← 목록
              </button>
              <div className="pager">
                <button
                  type="button"
                  disabled={pos <= 0}
                  onClick={() => setDetailIdx(visible[pos - 1])}
                  aria-label="이전"
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={pos >= visible.length - 1}
                  onClick={() => setDetailIdx(visible[pos + 1])}
                  aria-label="다음"
                >
                  →
                </button>
              </div>
            </div>
            <h2>
              <span>{s.id}</span> {s.name}
            </h2>
            <p>{s.note}</p>
            <div className="row toolbar">
              <div className="switch">
                {['PC 1440', '모바일 390'].map((t, j) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={mobile === !!j}
                    onClick={() => setMobile(!!j)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <button type="button" className="edit-design" onClick={() => setEditing(detailIdx)}>
                커스텀
              </button>
              <a href={s.pageUrl} target="_blank" rel="noreferrer">
                원본 사이트 ↗
              </a>
            </div>
            <div className={mobile ? 'frames phone' : 'frames'}>
              <section>
                <h4>
                  원본 캡처 <small>{mobile ? '390' : '1440'} px</small>
                </h4>
                {shotUrl && <img src={shotUrl} alt={s.origin + ' 원본'} />}
              </section>
              <section>
                <h4>
                  <i />
                  구현본 <small>직접 조작 가능</small>
                </h4>
                <SubHeroFrame
                  index={detailIdx}
                  design={designs[detailIdx]}
                  mobile={mobile}
                  onNotice={setNotice}
                />
              </section>
            </div>
          </main>
        </div>
        {notice && <div className="notice">{notice}</div>}
      </>
    )
  }

  return (
    <>
      {editing !== null && (
        <SubHeroEditor
          index={editing}
          design={designs[editing]}
          mobile={mobile}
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
            서브 히어로 디자인 목록 <small>{visible.length}종 (일본 사이트 제외)</small>
          </h1>
          <div className="switch">
            {['PC 1440', '모바일 390'].map((t, j) => (
              <button
                key={t}
                type="button"
                aria-pressed={mobile === !!j}
                onClick={() => setMobile(!!j)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <p>원본 서브페이지 캡처와 공용 Sub Hero 컴포넌트 구현본을 나란히 비교하고 조작할 수 있습니다.</p>

        {deleted.length > 0 && (
          <details className="trash" open={!visible.length || undefined}>
            <summary>삭제한 항목 ({deleted.length}) · 복원</summary>
            {sites.map(
              (site) =>
                deleted.includes(site.id) && (
                  <div key={site.id}>
                    {site.id}　{site.name} ({site.origin})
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
          const shotUrl = shots[mobile ? site.shots.mobile : site.shots.pc]
          return (
            <article key={site.id}>
              <div className="catalog-title">
                <span>{site.id}</span>
                <h2>{site.name}</h2>
                <p>
                  {site.origin} · {site.country} · {site.industry}
                </p>
                <a href={site.pageUrl} target="_blank" rel="noreferrer">
                  원본 사이트 ↗
                </a>
                <button
                  type="button"
                  style={{
                    background: '#efedff',
                    color: '#5340c8',
                    fontWeight: 'bold',
                    padding: '9px 12px',
                    borderRadius: 8,
                    fontSize: 13,
                  }}
                  onClick={() => setDetailIdx(i)}
                >
                  상세 비교 →
                </button>
                <button type="button" className="edit-design" onClick={() => setEditing(i)}>
                  커스텀
                </button>
                <button
                  type="button"
                  className="remove"
                  aria-label={site.name + ' 목록에서 삭제'}
                  onClick={() => {
                    if (
                      window.confirm(
                        site.name +
                          '을(를) 이 브라우저의 목록에서 삭제할까요?\n삭제한 항목에서 복원할 수 있습니다. CMS와 소스 파일은 유지됩니다.'
                      )
                    ) {
                      saveTrash([...deleted, site.id])
                    }
                  }}
                >
                  삭제
                </button>
              </div>
              <div className={mobile ? 'pair narrow' : 'pair'}>
                <div>
                  <b>원본</b>
                  {shotUrl && <img src={shotUrl} alt={site.origin + ' 원본'} />}
                </div>
                <div className="preview-row">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={site.name + ' 구현본 크게 보기'}
                    onClick={() => setPreviewIndex(i)}
                  >
                    구현본 ⤢
                  </button>
                  <SubHeroFrame
                    index={i}
                    design={designs[i]}
                    mobile={mobile}
                    onNotice={setNotice}
                  />
                </div>
              </div>
            </article>
          )
        })}
        <a href="#root">맨 위로 ↑</a>
        {previewIndex !== null && (
          <SubHeroPreviewDialog
            index={previewIndex}
            design={designs[previewIndex]}
            mobile={mobile}
            close={() => setPreviewIndex(null)}
          />
        )}
      </main>
      {notice && <div className="notice">{notice}</div>}
    </>
  )
}
