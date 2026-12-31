import React, { useState, useRef, useLayoutEffect, useEffect } from 'react'
import {
  noticeVariants,
  type NoticePostItem,
  type NoticeScreen,
  type NoticeWriteDraft,
} from '../../apps/client/templates/shared/notice/Notice'
import sites from './sites.json'

type Design = {
  heading: string
  subheading: string
  bg: string
  fg: string
  accent: string
  titleSize: number
  radius: number
  showDate: boolean
  showPinBadge: boolean
  showSearch: boolean
}

const STORAGE_PREFIX = 'tenant-notice-lab.design.v1.'
const TRASH_KEY = 'tenant-notice-lab.deleted.v1'

function defaults(i: number): Design {
  const s = sites[i]
  return {
    heading: s.heading,
    subheading: s.subheading,
    bg: s.bg,
    fg: s.fg,
    accent: s.accent,
    titleSize: s.titleSize,
    radius: s.radius,
    showDate: true,
    showPinBadge: true,
    showSearch: true,
  }
}

function readDesign(i: number): Design {
  const base = defaults(i)
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + sites[i].id)
    if (!raw) return base
    const d = JSON.parse(raw)
    if (d && typeof d === 'object' && typeof d.heading === 'string') {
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

function NoticeFrame({
  index,
  design,
  mobile,
  screen,
  onScreenChange,
  onNotice,
}: {
  index: number
  design: Design
  mobile: boolean
  screen: NoticeScreen
  onScreenChange: (s: NoticeScreen) => void
  onNotice?: (msg: string) => void
}) {
  const Comp = noticeVariants[index]
  const s = sites[index]
  const [posts, setPosts] = useState<NoticePostItem[]>(() => s.posts as NoticePostItem[])
  const [selectedId, setSelectedId] = useState<string>(s.posts[0]?.id ?? '')
  const [category, setCategory] = useState('전체')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)

  const filtered = posts.filter((p) => {
    const matchCat = category === '전체' || p.category === category
    const kw = keyword.trim().toLowerCase()
    const matchKw =
      !kw ||
      p.title.toLowerCase().includes(kw) ||
      p.body.some((b) => b.toLowerCase().includes(kw))
    return matchCat && matchKw
  })

  const currentIdx = posts.findIndex((p) => p.id === selectedId)
  const currentPost = posts[currentIdx] ?? posts[0] ?? null
  const prevPost = currentIdx > 0 ? posts[currentIdx - 1] : null
  const nextPost = currentIdx >= 0 && currentIdx < posts.length - 1 ? posts[currentIdx + 1] : null

  function handleWriteSubmit(draft: NoticeWriteDraft) {
    const newPost: NoticePostItem = {
      id: 'new-' + Date.now(),
      title: draft.title,
      date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
      category: draft.category,
      pinned: draft.pinned,
      secret: draft.secret,
      attachment: draft.attachments.length > 0,
      author: draft.author,
      views: 1,
      summary: draft.body.split(/\r?\n/)[0] ?? '',
      body: draft.body.split(/\r?\n\s*\r?\n|\r?\n/).filter(Boolean),
      attachments: draft.attachments,
    }
    setPosts((prev) => [newPost, ...prev])
    setSelectedId(newPost.id)
    onScreenChange('view')
    onNotice?.(`[${s.id}] "${newPost.title}" 글이 등록되었습니다.`)
  }

  const styleVars = {
    '--tnt-bg': design.bg,
    '--tnt-fg': design.fg,
    '--tnt-accent': design.accent,
    '--tnt-title-size': `${design.titleSize}px`,
    '--tnt-radius': `${design.radius}px`,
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
        screen={screen}
        heading={design.heading}
        subheading={design.subheading}
        categories={s.categories}
        activeCategory={category}
        onCategoryChange={(c) => {
          setCategory(c)
          setPage(1)
        }}
        items={filtered}
        total={filtered.length}
        page={page}
        totalPages={1}
        keyword={keyword}
        showDate={design.showDate}
        showPinBadge={design.showPinBadge}
        showSearch={design.showSearch}
        canWrite
        canEdit
        post={currentPost}
        prevPost={prevPost}
        nextPost={nextPost}
        onSearch={(q) => {
          setKeyword(q)
          setPage(1)
        }}
        onPageChange={setPage}
        onSelectPost={(id) => {
          setSelectedId(id)
          onScreenChange('view')
        }}
        onNavigateScreen={onScreenChange}
        onSubmitWrite={handleWriteSubmit}
        onEditPost={() => onScreenChange('write')}
        onDeletePost={(id) => {
          setPosts((prev) => prev.filter((p) => p.id !== id))
          onScreenChange('list')
          onNotice?.(`[${s.id}] 게시글이 삭제되었습니다.`)
        }}
      />
    </div>
  )
}

function NoticeEditor({
  index,
  design,
  mobile,
  screen,
  onScreenChange,
  save,
  close,
}: {
  index: number
  design: Design
  mobile: boolean
  screen: NoticeScreen
  onScreenChange: (s: NoticeScreen) => void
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
    if (!draft.heading.trim()) {
      setError('게시판 제목을 입력하세요.')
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
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="공지사항 커스텀 편집">
      <form onSubmit={submit}>
        <div className="preview-bar">
          <strong>{sites[index].id} 커스텀</strong>
          <div className="switch">
            {(['list', 'view', 'write'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                aria-pressed={screen === sc}
                onClick={() => onScreenChange(sc)}
              >
                {sc === 'list' ? '리스트' : sc === 'view' ? '뷰' : '쓰기'}
              </button>
            ))}
          </div>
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

        <NoticeFrame
          index={index}
          design={draft}
          mobile={phone}
          screen={screen}
          onScreenChange={onScreenChange}
        />

        <div className="custom-fields">
          {error && <p role="alert">{error}</p>}
          <div className="custom-grid">
            <label>
              게시판 제목
              <input
                required
                value={draft.heading}
                onChange={(e) => setDraft({ ...draft, heading: e.target.value })}
              />
            </label>
            <label>
              보조 설명
              <input
                value={draft.subheading}
                onChange={(e) => setDraft({ ...draft, subheading: e.target.value })}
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
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 14 }}>
            <label style={{ display: 'inline-flex', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 0 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={draft.showDate}
                onChange={(e) => setDraft({ ...draft, showDate: e.target.checked })}
              />
              작성일 표시
            </label>
            <label style={{ display: 'inline-flex', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 0 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={draft.showPinBadge}
                onChange={(e) => setDraft({ ...draft, showPinBadge: e.target.checked })}
              />
              고정 배지 표시
            </label>
            <label style={{ display: 'inline-flex', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 0 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={draft.showSearch}
                onChange={(e) => setDraft({ ...draft, showSearch: e.target.checked })}
              />
              검색창 표시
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

function NoticePreviewDialog({
  index,
  design,
  mobile,
  screen,
  onScreenChange,
  close,
}: {
  index: number
  design: Design
  mobile: boolean
  screen: NoticeScreen
  onScreenChange: (s: NoticeScreen) => void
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
          {(['list', 'view', 'write'] as const).map((sc) => (
            <button
              key={sc}
              aria-pressed={screen === sc}
              onClick={() => onScreenChange(sc)}
            >
              {sc === 'list' ? '리스트' : sc === 'view' ? '뷰' : '쓰기'}
            </button>
          ))}
        </div>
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
        <NoticeFrame
          index={index}
          design={design}
          mobile={phone}
          screen={screen}
          onScreenChange={onScreenChange}
          onNotice={setNotice}
        />
      </div>
      {notice && <div className="notice">{notice}</div>}
    </dialog>
  )
}

export function NoticeLab() {
  const [editing, edit] = useState<number | null>(null)
  const [designs, setDesigns] = useState<Design[]>(() => sites.map((_, i) => readDesign(i)))
  const [screens, setScreens] = useState<NoticeScreen[]>(() => sites.map(() => 'list'))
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
      document.getElementById('nt-row-' + last.current)?.scrollIntoView({ block: 'center' })
    }
  }, [detailIdx])

  const visible = sites.map((_, i) => i).filter((i) => !deleted.includes(sites[i].id))
  const position = visible.indexOf(detailIdx)
  const idx = position < 0 ? -1 : detailIdx

  function setScreenFor(i: number, next: NoticeScreen) {
    setScreens((prev) => prev.map((s, k) => (k === i ? next : s)))
  }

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
          <NoticeEditor
            index={editing}
            design={designs[editing]}
            mobile={mobile}
            screen={screens[editing]}
            onScreenChange={(sc) => setScreenFor(editing, sc)}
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
              공지사항 목록 <span>{visible.length}</span>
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
              {s.id}　 /　 {s.designName} · 리스트·뷰·쓰기 세트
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
                {(['list', 'view', 'write'] as const).map((sc) => (
                  <button
                    key={sc}
                    aria-pressed={screens[idx] === sc}
                    onClick={() => setScreenFor(idx, sc)}
                  >
                    {sc === 'list' ? '리스트' : sc === 'view' ? '뷰' : '쓰기'}
                  </button>
                ))}
              </div>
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
                  구현본 ({screens[idx] === 'list' ? '리스트' : screens[idx] === 'view' ? '뷰' : '쓰기'} 화면){' '}
                  <small>직접 조작 가능</small>
                </h4>
                <NoticeFrame
                  index={idx}
                  design={designs[idx]}
                  mobile={mobile}
                  screen={screens[idx]}
                  onScreenChange={(sc) => setScreenFor(idx, sc)}
                  onNotice={setNotice}
                />
              </section>
            </div>
            <p className="note">{s.diff}</p>
            <footer>
              구현본의 게시글과 분류는 편집 가능한 예시입니다. 글 클릭 시 뷰 화면으로, 글쓰기 클릭 시 쓰기 화면으로 전환됩니다.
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
        <NoticeEditor
          index={editing}
          design={designs[editing]}
          mobile={mobile}
          screen={screens[editing]}
          onScreenChange={(sc) => setScreenFor(editing, sc)}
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
            공지사항 디자인 목록 <small>{visible.length}종 세트</small>
          </h1>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div className="switch">
              {(['list', 'view', 'write'] as const).map((sc) => (
                <button
                  key={sc}
                  aria-pressed={screens.every((x) => x === sc)}
                  onClick={() => setScreens(sites.map(() => sc))}
                >
                  전체 {sc === 'list' ? '리스트' : sc === 'view' ? '뷰' : '쓰기'}
                </button>
              ))}
            </div>
            <div className="switch">
              {['PC 1440', '모바일 390'].map((t, j) => (
                <button key={j} aria-pressed={mobile === !!j} onClick={() => change(!!j)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p>구현본을 클릭하면 큰 화면에서 리스트·뷰·쓰기 3종 화면을 직접 조작할 수 있습니다.</p>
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
            <article key={site.id} id={'nt-row-' + i}>
              <div className="catalog-title">
                <span>{site.id}</span>
                <h2>{site.name}</h2>
                <p>
                  {site.designName} · {site.industry}
                </p>
                <div className="switch" style={{ padding: 2 }}>
                  {(['list', 'view', 'write'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      aria-pressed={screens[i] === sc}
                      onClick={() => setScreenFor(i, sc)}
                    >
                      {sc === 'list' ? '리스트' : sc === 'view' ? '뷰' : '쓰기'}
                    </button>
                  ))}
                </div>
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
                  <NoticeFrame
                    index={i}
                    design={designs[i]}
                    mobile={mobile}
                    screen={screens[i]}
                    onScreenChange={(sc) => setScreenFor(i, sc)}
                    onNotice={setNotice}
                  />
                </div>
              </div>
            </article>
          )
        })}
        <a href="#root">맨 위로 ↑</a>
        {previewIndex !== null && (
          <NoticePreviewDialog
            index={previewIndex}
            design={designs[previewIndex]}
            mobile={mobile}
            screen={screens[previewIndex]}
            onScreenChange={(sc) => setScreenFor(previewIndex, sc)}
            close={() => openPreview(null)}
          />
        )}
      </main>
      {notice && <div className="notice">{notice}</div>}
    </>
  )
}
