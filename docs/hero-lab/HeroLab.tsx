import React, { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { heroVariants } from '../../apps/client/templates/shared/hero/Hero'
import type { HeroTransition } from '../../apps/client/templates/shared/hero/resolve'
import sites from './sites.json'

type Design = {
  kicker: string
  title: string
  subtitle: string
  ctaLabel: string
  ctaHref: string
  secondaryLabel: string
  secondaryHref: string
  announcementLabel: string
  announcementHref: string
  image: string
  bg: string
  fg: string
  accent: string
  titleSize: number
  transition: HeroTransition
  autoPlayMs: number
}

const STORAGE_PREFIX = 'tenant-hero-lab.design.v2.'
const TRASH_KEY = 'tenant-hero-lab.deleted.v1'

function defaults(i: number): Design {
  const s = sites[i]
  return {
    kicker: s.kicker,
    title: s.title,
    subtitle: s.subtitle,
    ctaLabel: s.ctaLabel,
    ctaHref: s.ctaHref,
    secondaryLabel: s.secondaryLabel,
    secondaryHref: s.secondaryHref,
    announcementLabel: s.announcementLabel,
    announcementHref: s.announcementHref,
    image: s.imageUrl || '',
    bg: s.bg,
    fg: s.fg,
    accent: s.accent,
    titleSize: s.titleSize,
    transition: (s.transition as HeroTransition) || 'fade',
    autoPlayMs: s.autoPlayMs ?? 4500,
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

function HeroFrame({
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
  const Comp = heroVariants[index]
  const s = sites[index]
  const slides = (s.slides ?? []).map((sl, k) => ({
    ...sl,
    imageUrl: k === 0 && design.image !== s.imageUrl ? design.image : sl.imageUrl || design.image,
  }))

  const styleVars = {
    '--thr-bg': design.bg,
    '--thr-fg': design.fg,
    '--thr-accent': design.accent,
    '--thr-title-size': `${design.titleSize}px`,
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
        kicker={design.kicker}
        title={design.title}
        subtitle={design.subtitle}
        imageUrl={design.image}
        imageAlt={design.title}
        ctaLabel={design.ctaLabel}
        ctaHref={design.ctaHref}
        secondaryLabel={design.secondaryLabel}
        secondaryHref={design.secondaryHref}
        announcementLabel={design.announcementLabel}
        announcementHref={design.announcementHref}
        slides={slides}
        stats={s.stats}
        transition={design.transition}
        autoPlayMs={design.autoPlayMs}
        onAction={(href, label) => onNotice?.(`[${s.id}] "${label}" 클릭 (${href})`)}
      />
    </div>
  )
}

function HeroEditor({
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

  async function upload(file: File) {
    setError('')
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 307200) {
      setError('300KB 이하의 PNG, JPG, WebP 이미지를 선택하세요.')
      return
    }
    try {
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      setDraft((d) => ({ ...d, image: url }))
    } catch {
      setError('이미지를 열 수 없습니다.')
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.title.trim()) {
      setError('제목을 입력하세요.')
      return
    }
    try {
      localStorage.setItem(STORAGE_PREFIX + sites[index].id, JSON.stringify(draft))
    } catch {
      setError('브라우저 저장 공간을 확인하거나 더 작은 이미지를 선택하세요.')
      return
    }
    save(draft)
  }

  return (
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="히어로 커스텀 편집">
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

        <HeroFrame index={index} design={draft} mobile={phone} />

        <div className="custom-fields">
          {error && <p role="alert">{error}</p>}
          <div className="custom-grid">
            <label>
              키커
              <input
                value={draft.kicker}
                onChange={(e) => setDraft({ ...draft, kicker: e.target.value })}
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
              부제목
              <input
                value={draft.subtitle}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
              />
            </label>
            <label>
              주 버튼 문구
              <input
                value={draft.ctaLabel}
                onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
              />
            </label>
            <label>
              보조 버튼 문구
              <input
                value={draft.secondaryLabel}
                onChange={(e) => setDraft({ ...draft, secondaryLabel: e.target.value })}
              />
            </label>
            <label>
              배경·쇼케이스 이미지 URL (Unsplash 등)
              <input
                placeholder="https://images.unsplash.com/..."
                value={draft.image.startsWith('data:') ? '' : draft.image}
                onChange={(e) => setDraft({ ...draft, image: e.target.value })}
              />
            </label>
            <label>
              이미지 파일 업로드 (300KB 이하)
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) upload(f)
                }}
              />
            </label>
            <label>
              슬라이드 전환 효과
              <select
                style={{ font: 'inherit', border: '1px solid #d6d9e5', borderRadius: 8, padding: 10 }}
                value={draft.transition}
                onChange={(e) => setDraft({ ...draft, transition: e.target.value as HeroTransition })}
              >
                <option value="slide">가로 슬라이드</option>
                <option value="fade">크로스 페이드</option>
                <option value="zoom">줌 전환</option>
              </select>
            </label>
            <label>
              자동 재생 간격
              <select
                style={{ font: 'inherit', border: '1px solid #d6d9e5', borderRadius: 8, padding: 10 }}
                value={draft.autoPlayMs}
                onChange={(e) => setDraft({ ...draft, autoPlayMs: Number(e.target.value) })}
              >
                <option value={4500}>4.5초</option>
                <option value={3000}>3초</option>
                <option value={0}>자동 재생 끔</option>
              </select>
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
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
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
            {draft.image && (
              <button
                type="button"
                className="edit-design"
                onClick={() => setDraft({ ...draft, image: '' })}
              >
                이미지 제거
              </button>
            )}
          </div>
        </div>
      </form>
    </dialog>
  )
}

function HeroPreviewDialog({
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

  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 2200)
    return () => clearTimeout(t)
  }, [notice])

  return (
    <dialog
      className="gnb-preview"
      ref={dialog}
      onClose={close}
      aria-label={sites[index].name + ' 구현본'}
    >
      <div className="preview-bar">
        <strong>
          {sites[index].id}　{sites[index].designName}
        </strong>
        <div className="switch">
          <button aria-pressed={!phone} onClick={() => setPhone(false)}>
            PC 1440
          </button>
          <button aria-pressed={phone} onClick={() => setPhone(true)}>
            모바일 390
          </button>
        </div>
        <button className="preview-close" onClick={() => dialog.current?.close()}>
          닫기 ×
        </button>
      </div>
      <div className={phone ? 'preview-phone' : 'preview-pc'}>
        <HeroFrame index={index} design={design} mobile={phone} onNotice={setNotice} />
      </div>
      {notice && <div className="notice">{notice}</div>}
    </dialog>
  )
}

export function HeroLab() {
  const [editing, edit] = useState<number | null>(null)
  const [designs, setDesigns] = useState<Design[]>(() => sites.map((_, i) => readDesign(i)))
  const [detailIdx, setDetailIdx] = useState<number>(-1)
  const [mobile, change] = useState(() => window.innerWidth < 640)
  const [previewIndex, openPreview] = useState<number | null>(null)
  const [deleted, updateDeleted] = useState<string[]>(readTrash)
  const [temporary, setTemporary] = useState(false)
  const [notice, setNotice] = useState('')
  const last = useRef(-1)

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 2200)
    return () => clearTimeout(t)
  }, [notice])

  useLayoutEffect(() => {
    if (detailIdx >= 0) {
      last.current = detailIdx
      window.scrollTo(0, 0)
    } else if (last.current >= 0) {
      document.getElementById('hr-row-' + last.current)?.scrollIntoView({ block: 'center' })
    }
  }, [detailIdx])

  const visible = sites.map((_, i) => i).filter((i) => !deleted.includes(sites[i].id))
  const position = visible.indexOf(detailIdx)
  const idx = position < 0 ? -1 : detailIdx

  function saveTrash(next: string[]) {
    updateDeleted(next)
    try {
      localStorage.setItem(TRASH_KEY, JSON.stringify(next))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
  }

  const shots = (window as Window & { shots?: Record<string, string> }).shots ?? {}

  if (idx >= 0) {
    const s = sites[idx]
    const shotUrl = shots[s.refKey + (mobile ? 'm' : '') + '.jpg'] || shots[s.refKey + '.jpg']
    return (
      <>
        {editing !== null && (
          <HeroEditor
            index={editing}
            design={designs[editing]}
            mobile={mobile}
            close={() => edit(null)}
            save={(d) => {
              setDesigns(designs.map((v, j) => (j === editing ? d : v)))
              edit(null)
            }}
          />
        )}
        <div className="shell">
          <aside>
            <h3>
              히어로 목록 <span>{visible.length}</span>
            </h3>
            {sites.map(
              (x, i) =>
                !deleted.includes(x.id) && (
                  <button key={x.id} aria-pressed={idx === i} onClick={() => setDetailIdx(i)}>
                    <small>{String(i + 1).padStart(2, '0')}</small>
                    {x.name}
                  </button>
                )
            )}
          </aside>
          <main>
            <button type="button" className="back-list" onClick={() => setDetailIdx(-1)}>
              ← 전체 목록
            </button>
            <div className="over">
              {s.id}　 /　 {s.designName} · {s.industry}
            </div>
            <div className="row">
              <h1>{s.name}</h1>
              <div className="switch">
                <button
                  disabled={position === 0}
                  onClick={() => setDetailIdx(visible[position - 1])}
                  aria-label="이전"
                >
                  ←
                </button>
                <button
                  disabled={position === visible.length - 1}
                  onClick={() => setDetailIdx(visible[position + 1])}
                  aria-label="다음"
                >
                  →
                </button>
              </div>
            </div>
            <p>{s.desc}</p>
            <div className="row toolbar">
              <div className="switch">
                {['PC 1440', '모바일 390'].map((t, j) => (
                  <button key={j} aria-pressed={mobile === !!j} onClick={() => change(!!j)}>
                    {t}
                  </button>
                ))}
              </div>
              <button className="edit-design" onClick={() => edit(idx)}>
                커스텀
              </button>
              <a href={s.url} target="_blank" rel="noreferrer">
                원본 사이트 ↗
              </a>
              <a href={s.platformUrl} target="_blank" rel="noreferrer">
                {s.platform} ↗
              </a>
            </div>
            <div className={mobile ? 'frames phone' : 'frames'}>
              <section>
                <h4>
                  원본 캡처 <small>{mobile ? '390' : '1440'} px</small>
                </h4>
                {shotUrl && <img src={shotUrl} alt={s.name + ' 원본'} />}
              </section>
              <section>
                <h4>
                  <i />
                  구현본 <small>직접 조작 가능</small>
                </h4>
                <HeroFrame index={idx} design={designs[idx]} mobile={mobile} onNotice={setNotice} />
              </section>
            </div>
            <p className="note">{s.diff}</p>
            <footer>
              구현본의 사진은 Unsplash 무료 이미지이며, 커스텀에서 URL 교체 또는 직접 업로드할 수 있습니다.
            </footer>
          </main>
        </div>
        {notice && <div className="notice">{notice}</div>}
      </>
    )
  }

  return (
    <>
      {editing !== null && (
        <HeroEditor
          index={editing}
          design={designs[editing]}
          mobile={mobile}
          close={() => edit(null)}
          save={(d) => {
            setDesigns(designs.map((v, j) => (j === editing ? d : v)))
            edit(null)
          }}
        />
      )}
      <main className="catalog">
        <div className="catalog-head">
          <h1>
            메인 히어로 디자인 목록 <small>{visible.length}종</small>
          </h1>
          <div className="switch">
            {['PC 1440', '모바일 390'].map((t, j) => (
              <button key={j} aria-pressed={mobile === !!j} onClick={() => change(!!j)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <p>구현본을 클릭하면 큰 화면에서 슬라이드 전환·자동재생·Ken Burns 모션을 직접 조작할 수 있습니다.</p>
        {temporary && (
          <p role="alert">브라우저 저장소를 사용할 수 없어 이 창에서만 변경됩니다.</p>
        )}
        {deleted.length > 0 && (
          <details className="trash" open={!visible.length || undefined}>
            <summary>삭제한 항목 ({deleted.length}) · 복원</summary>
            {sites.map(
              (site) =>
                deleted.includes(site.id) && (
                  <div key={site.id}>
                    {site.id}　{site.name} ({site.designName})
                    <button onClick={() => saveTrash(deleted.filter((id) => id !== site.id))}>
                      복원
                    </button>
                  </div>
                )
            )}
          </details>
        )}
        {sites.map((site, i) => {
          if (deleted.includes(site.id)) return null
          const shotUrl =
            shots[site.refKey + (mobile ? 'm' : '') + '.jpg'] || shots[site.refKey + '.jpg']
          return (
            <article key={site.id} id={'hr-row-' + i}>
              <div className="catalog-title">
                <span>{site.id}</span>
                <h2>{site.name}</h2>
                <p>
                  {site.designName} · {site.industry}
                </p>
                <a href={site.url} target="_blank" rel="noreferrer">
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
                <button className="edit-design" onClick={() => edit(i)}>
                  커스텀
                </button>
                <button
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
                  {shotUrl && <img src={shotUrl} alt={site.name + ' 원본'} />}
                </div>
                <div className="preview-row">
                  <button
                    aria-haspopup="dialog"
                    aria-label={site.name + ' 구현본 크게 보기'}
                    onClick={() => openPreview(i)}
                  >
                    구현본 ⤢
                  </button>
                  <HeroFrame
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
          <HeroPreviewDialog
            index={previewIndex}
            design={designs[previewIndex]}
            mobile={mobile}
            close={() => openPreview(null)}
          />
        )}
      </main>
      {notice && <div className="notice">{notice}</div>}
    </>
  )
}
