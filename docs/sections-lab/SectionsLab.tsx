import React, { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { SharedSection } from '../../apps/client/templates/shared/sections/Sections'
import type { SectionCardItem } from '../../apps/client/templates/shared/sections/resolve'
import { isSharedSectionId } from '../../apps/client/templates/shared/sections/registry'
import sites from './sites.json'

type Device = 'pc' | 'tablet' | 'mobile'
const devices: Device[] = ['pc', 'tablet', 'mobile']
const widths = { pc: 1440, tablet: 768, mobile: 390 }
function shot(key: string, device: Device) {
  return key + { pc: '', tablet: 't', mobile: 'm' }[device] + '.jpg'
}
type Design = {
  items?: SectionCardItem[]
  imageUrl?: string
  kicker: string
  title: string
  subtitle: string
  bg: string
  fg: string
  accent: string
  titleSize: number
}

const STORAGE_PREFIX = 'tenant-sections-lab.design.v1.'
const TRASH_KEY = 'tenant-sections-lab.deleted.v1'

function defaults(i: number): Design {
  const s = sites[i]
  return {
    items: s.items,
    imageUrl: s.imageUrl,
    kicker: s.kicker,
    title: s.title,
    subtitle: s.subtitle,
    bg: s.bg,
    fg: s.fg,
    accent: s.accent,
    titleSize: s.titleSize,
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

function SectionFrame({
  index,
  design,
  mobile,
  onNotice,
}: {
  index: number
  design: Design
  mobile: Device
  onNotice?: (msg: string) => void
}) {
  const images = (window as Window & { shots?: Record<string, string> }).shots ?? {}
  const src = (key?: string) =>
    key?.startsWith('sample:') || key?.startsWith('art:') ? images[key] : key
  const box = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const width = widths[mobile]
  useLayoutEffect(() => {
    const outer = box.current,
      inner = content.current
    if (!outer || !inner) return
    function fit() {
      if (!outer || !inner) return
      const scale = Math.min(1, outer.clientWidth / width)
      inner.style.transform = 'scale(' + scale + ')'
      outer.style.height = inner.offsetHeight * scale + 'px'
    }
    const observer = new ResizeObserver(fit)
    observer.observe(outer)
    observer.observe(inner)
    fit()
    return () => observer.disconnect()
  }, [width])
  const s = sites[index]
  if (!isSharedSectionId(s.id)) return null
  const styleVars = {
    '--tsc-bg': design.bg,
    '--tsc-fg': design.fg,
    '--tsc-accent': design.accent,
    '--tsc-title-size': `${design.titleSize}px`,
  } as React.CSSProperties

  return (
    <div
      className="live"
      ref={box}
      style={{
        width: '100%',
        maxWidth: width,
        overflow: 'clip',
        marginInline: 'auto',
        ...styleVars,
      }}
    >
      <div ref={content} style={{ width, transformOrigin: 'top left' }}>
        <SharedSection
          key={s.id}
          variant={s.id}
          imageUrl={src(design.imageUrl ?? s.imageUrl)}
          kicker={design.kicker}
          title={design.title}
          subtitle={design.subtitle}
          items={(design.items || s.items).map((item) => ({
            ...item,
            imageUrl: src(item.imageUrl),
          }))}
          onAction={(href, label) => onNotice?.(`[${s.id}] "${label}" 클릭 (${href})`)}
        />
      </div>
    </div>
  )
}

function SectionEditor({
  index,
  design,
  mobile,
  save,
  close,
}: {
  index: number
  design: Design
  mobile: Device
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

  function updateItem(i: number, patch: Partial<SectionCardItem>) {
    setDraft((prev) => ({
      ...prev,
      items: (prev.items || sites[index].items).map((item, j) =>
        j === i ? { ...item, ...patch } : item
      ),
    }))
  }
  function upload(file: File | undefined, index?: number) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 512 * 1024) {
      setError('JPG, PNG, WebP 512KB 이하만 가능합니다.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const imageUrl = String(reader.result)
      if (index === undefined) setDraft((d) => ({ ...d, imageUrl }))
      else updateItem(index, { imageUrl })
      setError('')
    }
    reader.readAsDataURL(file)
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
      setError('브라우저 저장 공간을 확인하세요.')
      return
    }
    save(draft)
  }

  return (
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="섹션 커스텀 편집">
      <form onSubmit={submit}>
        <div className="preview-bar">
          <strong>{sites[index].id} 커스텀</strong>
          <div className="switch">
            {['PC', '태블릿', '모바일'].map((t, j) => (
              <button
                key={t}
                type="button"
                aria-pressed={phone === devices[j]}
                onClick={() => setPhone(devices[j])}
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

        <SectionFrame index={index} design={draft} mobile={phone} />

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
          {sites[index].platform === '거인소프트' && (
            <>
              <p>현재 브라우저에만 저장됩니다. 이미지당 JPG, PNG, WebP 512KB 이하</p>
              <label>
                제목 크기{' '}
                <input
                  type="range"
                  min="24"
                  max="88"
                  value={draft.titleSize}
                  onChange={(e) => setDraft({ ...draft, titleSize: +e.target.value })}
                />
              </label>
              {sites[index].imageUrl && (
                <label>
                  배경 사진
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => upload(e.target.files?.[0])}
                  />
                </label>
              )}
              {(draft.items || sites[index].items).map((item: SectionCardItem, i) => (
                <details key={item.id} style={{ paddingBlock: 12 }}>
                  <summary>
                    {i + 1}. {item.title}
                  </summary>
                  <div className="custom-grid">
                    {(
                      [
                        'title',
                        'description',
                        'value',
                        'kicker',
                        'category',
                        'ctaLabel',
                        'ctaHref',
                      ] as const
                    ).map((key, j) =>
                      (sites[index].items[i] as SectionCardItem)[key] ? (
                        <label key={key}>
                          {['항목명', '설명', '값', '보조 문구', '분류', '버튼명', '주소'][j]}
                          {sites[index].id === 'SUBCONTENT002' && key === 'description' ? (
                            <>
                              <small>한 줄에 한 건씩 입력하세요. 예시 03월|연구소 개소</small>
                              <textarea
                                rows={6}
                                style={{ width: '100%', font: 'inherit', padding: 8 }}
                                value={item[key]}
                                onChange={(e) => updateItem(i, { [key]: e.target.value })}
                              />
                            </>
                          ) : (
                            <input
                              value={item[key]}
                              onChange={(e) => updateItem(i, { [key]: e.target.value })}
                            />
                          )}
                        </label>
                      ) : null
                    )}
                    {item.imageUrl && (
                      <label>
                        항목 사진
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => upload(e.target.files?.[0], i)}
                        />
                      </label>
                    )}
                  </div>
                </details>
              ))}
            </>
          )}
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

function SectionPreviewDialog({
  index,
  design,
  mobile,
  close,
}: {
  index: number
  design: Design
  mobile: Device
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [phone, setPhone] = useState(mobile)
  const [notice, setNotice] = useState('')
  const [replay, play] = useState(0)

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
          <button aria-pressed={phone === 'pc'} onClick={() => setPhone('pc')}>
            PC 1440
          </button>
          <button aria-pressed={phone === 'tablet'} onClick={() => setPhone('tablet')}>
            태블릿 768
          </button>
          <button aria-pressed={phone === 'mobile'} onClick={() => setPhone('mobile')}>
            모바일 390
          </button>
        </div>
        {(sites[index].series ?? 1) >= 2 && (
          <button className="edit-design" onClick={() => play((n) => n + 1)}>
            모션 다시 보기
          </button>
        )}
        <button className="preview-close" onClick={() => dialog.current?.close()}>
          닫기 ×
        </button>
      </div>
      <div className={phone === 'mobile' ? 'preview-phone' : 'preview-pc'}>
        <SectionFrame
          key={phone + replay}
          index={index}
          design={design}
          mobile={phone}
          onNotice={setNotice}
        />
      </div>
      {notice && <div className="notice">{notice}</div>}
    </dialog>
  )
}

export function SectionsLab({
  initialCompany = 0,
  standalone = false,
}: { standalone?: boolean; initialCompany?: number } = {}) {
  const [company, selectSeries] = useState(
    initialCompany ||
      (location.hash === '#subcontent'
        ? 4
        : location.hash === '#company3'
          ? 3
          : location.hash === '#company2'
            ? 2
            : location.hash === '#company'
              ? 1
              : 0)
  )
  function filterCompany(series: number) {
    selectSeries(series)
    history.replaceState(
      null,
      '',
      location.pathname +
        location.search +
        ['#sections', '#company', '#company2', '#company3', '#subcontent'][series]
    )
  }
  const included = (site: (typeof sites)[number]) =>
    (!company && site.series !== 4) ||
    (site.platform === '거인소프트' && (site.series ?? 1) === company)
  const sub = company === 4
  const [hover, showHover] = useState(false)
  const [replay, play] = useState(0)
  const [editing, edit] = useState<number | null>(null)
  const [designs, setDesigns] = useState<Design[]>(() => sites.map((_, i) => readDesign(i)))
  const [detailIdx, setDetailIdx] = useState<number>(-1)
  const [mobile, change] = useState<Device>(() => (window.innerWidth < 640 ? 'mobile' : 'pc'))
  const [deleted, updateDeleted] = useState<string[]>(readTrash)
  const removed = sites.filter((site) => (site.series === 4) === sub && deleted.includes(site.id))
  const [previewIndex, openPreview] = useState<number | null>(() => {
    const index = sites.findIndex(
      (site) => site.id === location.hash.slice(1) && !deleted.includes(site.id)
    )
    return index < 0 ? null : index
  })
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
      {
        const row = document.getElementById('sc-row-' + last.current)
        row?.scrollIntoView({ block: 'center' })
        row?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
      }
    }
  }, [detailIdx])

  useEffect(() => {
    function back(e: KeyboardEvent) {
      if (e.key === 'Escape' && editing === null && previewIndex === null) setDetailIdx(-1)
    }
    window.addEventListener('keydown', back)
    return () => window.removeEventListener('keydown', back)
  }, [editing, previewIndex])
  const visible = sites
    .map((_, i) => i)
    .filter((i) => included(sites[i]) && !deleted.includes(sites[i].id))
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
    const hasMotion = (s.series ?? 1) >= 2
    const compareHover = hasMotion && mobile === 'pc' && hover
    const shotUrl = shots[compareHover ? s.refKey + 'hover.jpg' : shot(s.refKey, mobile)]
    return (
      <>
        {editing !== null && (
          <SectionEditor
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
              섹션 목록 <span>{visible.length}</span>
            </h3>
            {sites.map(
              (x, i) =>
                included(x) &&
                !deleted.includes(x.id) && (
                  <button key={x.id} aria-pressed={idx === i} onClick={() => setDetailIdx(i)}>
                    <small>{String(sub ? Number(x.id.slice(-3)) : i + 1).padStart(2, '0')}</small>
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
                {['PC 1440', '태블릿 768', '모바일 390'].map((t, j) => (
                  <button
                    key={j}
                    aria-pressed={mobile === devices[j]}
                    onClick={() => change(devices[j])}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {hasMotion && (
                <button className="edit-design" onClick={() => play((n) => n + 1)}>
                  모션 다시 보기
                </button>
              )}
              {hasMotion && mobile === 'pc' && (
                <button
                  className="edit-design"
                  aria-pressed={hover}
                  onClick={() => showHover(!hover)}
                >
                  {hover ? '원본 기본 상태' : '원본 포인터 이동 후'}
                </button>
              )}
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
            <div className={mobile === 'mobile' ? 'frames phone' : 'frames'}>
              <section>
                <h4>
                  원본 캡처 <small>{widths[mobile]} px</small>
                </h4>
                {!shotUrl && <p>이 너비의 원본 캡처가 없습니다.</p>}
                {shotUrl && (
                  <img
                    style={{ maxWidth: widths[mobile], marginInline: 'auto' }}
                    src={shotUrl}
                    alt={s.name + ' 원본'}
                  />
                )}
              </section>
              <section>
                <h4>
                  <i />
                  구현본 <small>직접 조작 가능</small>
                </h4>
                <SectionFrame
                  key={idx + '-' + mobile + '-' + replay}
                  index={idx}
                  design={designs[idx]}
                  mobile={mobile}
                  onNotice={setNotice}
                />
              </section>
            </div>
            <p className="note">{s.diff}</p>
            <footer>구현본의 카드·지표·포트폴리오 항목은 편집 가능한 예시입니다.</footer>
          </main>
        </div>
        {notice && <div className="notice">{notice}</div>}
      </>
    )
  }

  return (
    <>
      {editing !== null && (
        <SectionEditor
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
            {sub ? '서브 콘텐츠' : '메인 섹션'} 디자인 목록 <small>{visible.length}종</small>
          </h1>
          <div className="switch">
            {['PC 1440', '태블릿 768', '모바일 390'].map((t, j) => (
              <button
                key={j}
                aria-pressed={mobile === devices[j]}
                onClick={() => change(devices[j])}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        {(!sub || standalone) && (
          <div className="switch" style={{ flexWrap: 'wrap' }}>
            <button aria-pressed={!company} onClick={() => filterCompany(0)}>
              전체 섹션
            </button>
            <button aria-pressed={company === 1} onClick={() => filterCompany(1)}>
              거인소프트 1차 · 10종
            </button>
            <button aria-pressed={company === 2} onClick={() => filterCompany(2)}>
              거인소프트 2차 · 10종
            </button>
            <button aria-pressed={company === 3} onClick={() => filterCompany(3)}>
              거인소프트 3차 · 10종
            </button>
            {standalone && (
              <button aria-pressed={sub} onClick={() => filterCompany(4)}>
                서브 콘텐츠 · 5종
              </button>
            )}
          </div>
        )}
        <p>
          {sub
            ? '구현본을 클릭해 사업장 안내, 연혁, FAQ, 채용 절차, 실적 차트를 확인하세요.'
            : '원본 아래 구현본을 클릭해 제품 전환, 카테고리 필터, 카드 확장을 직접 확인하세요.'}
        </p>
        {temporary && <p role="alert">브라우저 저장소를 사용할 수 없어 이 창에서만 변경됩니다.</p>}
        {removed.length > 0 && (
          <details className="trash" open={!visible.length || undefined}>
            <summary>삭제한 항목 ({removed.length}) · 복원</summary>
            {sites.map(
              (site) =>
                removed.includes(site) && (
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
          if (!included(site) || deleted.includes(site.id)) return null
          const shotUrl = shots[shot(site.refKey, mobile)]
          return (
            <article key={site.id} id={'sc-row-' + i}>
              <div className="catalog-title">
                <span>{site.id}</span>
                <h2>{site.name}</h2>
                <p>
                  {site.designName} · {site.industry}
                </p>
                <a href={site.platformUrl} target="_blank" rel="noreferrer">
                  {site.platform} ↗
                </a>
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
              <div className={mobile === 'mobile' ? 'pair narrow' : 'pair'}>
                <div>
                  <b>원본</b>
                  {!shotUrl && <p>이 너비의 원본 캡처가 없습니다.</p>}
                  {shotUrl && (
                    <img
                      style={{ maxWidth: widths[mobile], marginInline: 'auto' }}
                      src={shotUrl}
                      alt={site.name + ' 원본'}
                    />
                  )}
                </div>
                <div className="preview-row">
                  <button
                    aria-haspopup="dialog"
                    aria-label={site.name + ' 구현본 크게 보기'}
                    onClick={() => openPreview(i)}
                  >
                    구현본 ⤢
                  </button>
                  <SectionFrame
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
          <SectionPreviewDialog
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
