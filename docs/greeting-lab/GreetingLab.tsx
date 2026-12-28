import React, { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { greetingVariants } from '../../apps/client/templates/shared/greeting/Greeting'
import sites from './sites.json'

type Design = {
  brand: string
  kicker: string
  title: string
  lead: string
  body: string
  signer: string
  signature: string
  monogram: string
  ctaLabel: string
  ctaHref: string
  image: string
  bg: string
  fg: string
  accent: string
  titleSize: number
  radius: number
  ratio: string
}

const STORAGE_PREFIX = 'tenant-greeting-lab.design.v1.'
const TRASH_KEY = 'tenant-greeting-lab.deleted.v1'

function makeSceneSvg(scene: string, accent: string): string {
  const palettes: Record<string, [string, string, string]> = {
    clinic: ['#f3ebe5', '#dfd0c5', accent || '#b85d43'],
    forest: ['#e7ece4', '#b8c4b0', accent || '#5a6b4c'],
    arch: ['#e8e8e5', '#c9c9c3', accent || '#1d1d1b'],
    studio: ['#ebe8df', '#d5cfc0', accent || '#d95d39'],
    orbit: ['#1c1c1e', '#2c2c30', accent || '#60a5fa'],
  }
  const [c1, c2, c3] = palettes[scene] ?? palettes.clinic
  const svg =
    scene === 'clinic'
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="640" height="800" fill="url(#g)"/><circle cx="320" cy="285" r="108" fill="${c3}" opacity="0.22"/><path d="M165 690c0-102 70-175 155-175s155 73 155 175" fill="${c3}" opacity="0.28"/><circle cx="320" cy="278" r="64" fill="#fff" opacity="0.65"/><rect x="235" y="425" width="170" height="24" rx="12" fill="#fff" opacity="0.72"/></svg>`
      : scene === 'forest'
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="${c1}"/><circle cx="240" cy="240" r="190" fill="${c2}" opacity="0.55"/><circle cx="510" cy="290" r="220" fill="${c3}" opacity="0.28"/><path d="M0 490 Q220 420 440 470 T800 450 L800 600 L0 600Z" fill="${c3}" opacity="0.45"/><line x1="250" y1="120" x2="250" y2="540" stroke="#fff" stroke-width="6" opacity="0.45"/><line x1="520" y1="90" x2="520" y2="560" stroke="#fff" stroke-width="8" opacity="0.35"/></svg>`
        : scene === 'arch'
          ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500"><rect width="800" height="500" fill="${c1}"/><rect x="90" y="130" width="280" height="290" fill="${c2}"/><rect x="370" y="80" width="340" height="340" fill="${c3}" opacity="0.16"/><rect x="140" y="180" width="75" height="120" fill="#fff" opacity="0.82"/><rect x="245" y="180" width="75" height="120" fill="#fff" opacity="0.82"/><line x1="40" y1="420" x2="760" y2="420" stroke="${c3}" stroke-width="3" opacity="0.6"/></svg>`
          : scene === 'studio'
            ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500"><rect width="800" height="500" fill="${c1}"/><rect x="170" y="110" width="460" height="280" rx="18" fill="${c2}"/><circle cx="400" cy="250" r="95" fill="${c3}"/><circle cx="465" cy="195" r="28" fill="#fff" opacity="0.7"/></svg>`
            : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="${c1}"/><circle cx="400" cy="300" r="190" fill="none" stroke="${c3}" stroke-width="2" opacity="0.5"/><circle cx="400" cy="300" r="120" fill="none" stroke="#fff" stroke-width="1.5" opacity="0.35"/><circle cx="520" cy="180" r="26" fill="${c3}" opacity="0.85"/><rect x="260" y="275" width="280" height="50" rx="25" fill="${c2}" stroke="#fff" stroke-opacity="0.25"/></svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

function defaults(i: number): Design {
  const s = sites[i]
  return {
    brand: s.brand,
    kicker: s.kicker,
    title: s.title,
    lead: s.lead,
    body: s.body,
    signer: s.signer,
    signature: s.signature,
    monogram: s.monogram,
    ctaLabel: s.ctaLabel,
    ctaHref: s.ctaHref,
    image: '',
    bg: s.bg,
    fg: s.fg,
    accent: s.accent,
    titleSize: s.titleSize,
    radius: s.radius,
    ratio: s.ratio,
  }
}

function readDesign(i: number): Design {
  const base = defaults(i)
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + sites[i].id)
    if (!raw) return base
    const d = JSON.parse(raw)
    if (d && typeof d === 'object' && typeof d.brand === 'string' && typeof d.title === 'string') {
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

function GreetingFrame({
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
  const Comp = greetingVariants[index]
  const s = sites[index]
  const paragraphs = design.body
    .split(/\r?\n\s*\r?\n|\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  const imgSrc = design.image || makeSceneSvg(s.themeScene, design.accent)

  const styleVars = {
    '--tgr-bg': design.bg,
    '--tgr-fg': design.fg,
    '--tgr-accent': design.accent,
    '--tgr-title-size': `${design.titleSize}px`,
    '--tgr-radius': `${design.radius}px`,
    '--tgr-ratio': design.ratio,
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
        lead={design.lead}
        paragraphs={paragraphs}
        imageUrl={imgSrc}
        imageAlt={design.signer || design.brand}
        company={design.brand}
        signer={design.signer}
        signature={design.signature}
        monogram={design.monogram}
        ctaLabel={design.ctaLabel}
        ctaHref={design.ctaHref}
        highlights={s.highlights}
        onAction={(href) => onNotice?.(`[${s.id}] "${design.ctaLabel}" 선택 (${href})`)}
      />
    </div>
  )
}

function GreetingEditor({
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
  const [loading, busy] = useState(false)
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
    busy(true)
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
    } finally {
      busy(false)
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
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="인사말 커스텀 편집">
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
          <button className="preview-close" disabled={loading}>
            저장
          </button>
        </div>

        <GreetingFrame index={index} design={draft} mobile={phone} />

        <div className="custom-fields">
          {error && <p role="alert">{error}</p>}
          <div className="custom-grid">
            <label>
              브랜드·회사명
              <input
                value={draft.brand}
                onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
              />
            </label>
            <label>
              키커
              <input
                value={draft.kicker}
                onChange={(e) => setDraft({ ...draft, kicker: e.target.value })}
              />
            </label>
            <label>
              서명자
              <input
                value={draft.signer}
                onChange={(e) => setDraft({ ...draft, signer: e.target.value })}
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
              리드 문장
              <input
                value={draft.lead}
                onChange={(e) => setDraft({ ...draft, lead: e.target.value })}
              />
            </label>
            <label>
              버튼 문구
              <input
                value={draft.ctaLabel}
                onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
              />
            </label>
            <label>
              대표 이미지 (300KB 이하)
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
              배경색
              <input
                type="color"
                value={draft.bg}
                onChange={(e) => setDraft({ ...draft, bg: e.target.value })}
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
          <label>
            본문 (빈 줄로 문단 구분)
            <input
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
          </label>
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
                업로드 이미지 제거
              </button>
            )}
          </div>
        </div>
      </form>
    </dialog>
  )
}

function GreetingPreviewDialog({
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
        <GreetingFrame index={index} design={design} mobile={phone} onNotice={setNotice} />
      </div>
      {notice && <div className="notice">{notice}</div>}
    </dialog>
  )
}

export function GreetingLab() {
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
      document.getElementById('gr-row-' + last.current)?.scrollIntoView({ block: 'center' })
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
          <GreetingEditor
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
              인사말 목록 <span>{visible.length}</span>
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
                <GreetingFrame
                  index={idx}
                  design={designs[idx]}
                  mobile={mobile}
                  onNotice={setNotice}
                />
              </section>
            </div>
            <p className="note">{s.diff}</p>
            <footer>
              구현본의 브랜드명·인사말·이미지는 편집 가능한 예시입니다. 원본 사이트의 로고·사진을 사용하지 않았습니다.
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
        <GreetingEditor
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
            인사말 디자인 목록 <small>{visible.length}종</small>
          </h1>
          <div className="switch">
            {['PC 1440', '모바일 390'].map((t, j) => (
              <button key={j} aria-pressed={mobile === !!j} onClick={() => change(!!j)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <p>구현본을 클릭하면 큰 화면에서 직접 조작할 수 있습니다. 브랜드와 문구는 예시입니다.</p>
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
            <article key={site.id} id={'gr-row-' + i}>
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
                  <GreetingFrame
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
          <GreetingPreviewDialog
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
