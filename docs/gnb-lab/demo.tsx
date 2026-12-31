import React, { useState, useRef, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { gnbVariants } from '../../apps/client/templates/shared/gnb/Gnb'
import { GreetingLab } from '../greeting-lab/GreetingLab'
import { NoticeLab } from '../notice-lab/NoticeLab'
import { HeroLab } from '../hero-lab/HeroLab'
import { SectionsLab } from '../sections-lab/SectionsLab'
import { LoginLab } from '../login-lab/LoginLab'
import { SubHeroLab } from '../sub-hero-lab/SubHeroLab'
import { ButtonLab } from '../button-lab/ButtonLab'
import { SelectLab } from '../select-lab/SelectLab'
import sites from './sites.json'
import './demo.css'
type Design = { brand: string; logo: string; items: string[]; actions: string[]; subs: string[] }
const storageKey = (i: number) => 'tenant-gnb-lab.design.v1.' + sites[i].id
function defaults(i: number): Design {
  const { brand, items, actions, subs } = sites[i]
  return { brand, items, actions, subs, logo: '' }
}
function readDesign(i: number): Design {
  const base = defaults(i)
  try {
    const d = JSON.parse(localStorage.getItem(storageKey(i)) || 'null')
    if (
      d &&
      typeof d.brand === 'string' &&
      typeof d.logo === 'string' &&
      (!d.logo || /^data:image\/(png|jpeg|webp);base64,/.test(d.logo)) &&
      (['items', 'actions', 'subs'] as const).every(
        (k) =>
          Array.isArray(d[k]) &&
          d[k].length === base[k].length &&
          d[k].every((v: unknown) => typeof v === 'string')
      )
    )
      return d
  } catch {}
  return base
}
const Designs = React.createContext<Design[]>([])
function Brand({ n, design }: { n: number; design: Design }) {
  return design.logo ? (
    <img className="custom-logo" src={design.logo} alt={design.brand} />
  ) : (
    <span className={'word w' + n}>{design.brand}</span>
  )
}
function Editor({
  index,
  design,
  save,
  close,
  mobile,
}: {
  index: number
  design: Design
  save: (d: Design) => void
  close: () => void
  mobile: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(design),
    [error, setError] = useState(''),
    [loading, busy] = useState(false),
    [phone, setPhone] = useState(mobile)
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
      const img = new Image()
      img.src = url
      await img.decode()
      setDraft((d) => ({ ...d, logo: url }))
    } catch {
      setError('이미지를 열 수 없습니다. 다른 파일을 선택하세요.')
    } finally {
      busy(false)
    }
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const next = {
      brand: draft.brand.trim(),
      logo: draft.logo,
      items: draft.items.map((v) => v.trim()),
      actions: draft.actions.map((v) => v.trim()),
      subs: draft.subs.map((v) =>
        v
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
          .join(',')
      ),
    }
    if (!next.brand || [...next.items, ...next.actions, ...next.subs].some((v) => !v)) {
      setError('빈 항목에 이름을 입력하세요.')
      return
    }
    try {
      localStorage.setItem(storageKey(index), JSON.stringify(next))
    } catch {
      setError('브라우저 저장 공간을 확인하거나 더 작은 로고를 선택하세요.')
      return
    }
    save(next)
  }
  function field(k: 'items' | 'actions' | 'subs', j: number, title: string) {
    return (
      <label key={k + j}>
        {title}
        <input
          required
          maxLength={k === 'subs' ? 180 : 24}
          value={draft[k][j]}
          onChange={(e) =>
            setDraft({ ...draft, [k]: draft[k].map((v, i) => (i === j ? e.target.value : v)) })
          }
        />
      </label>
    )
  }
  return (
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="로고와 메뉴 편집">
      <form onSubmit={submit}>
        <div className="preview-bar">
          <strong>GNB-{String(index + 1).padStart(3, '0')} 커스텀</strong>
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
        <div className={phone ? 'preview-phone' : 'preview-pc'}>
          <Frame index={index} preview={false} mobile={phone} compact override={draft} />
        </div>
        <div className="custom-fields">
          <p>
            이 브라우저의 해당 구현본에만 저장됩니다. 이미지가 없으면 브랜드명을 로고로 표시합니다.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="custom-grid">
            <label>
              브랜드명
              <input
                aria-label="브랜드명"
                required
                maxLength={28}
                value={draft.brand}
                onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
              />
            </label>
            <label>
              로고 이미지 (PNG, JPG, WebP · 300KB 이하)
              <input
                type="file"
                disabled={loading}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) upload(file)
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          {draft.logo && (
            <button
              type="button"
              className="edit-design"
              disabled={loading}
              onClick={() => setDraft({ ...draft, logo: '' })}
            >
              이미지 제거
            </button>
          )}
          <h3>메인 메뉴</h3>
          <div className="custom-grid">
            {draft.items.map((_, i) => field('items', i, '메뉴 ' + (i + 1)))}
          </div>
          {!!draft.actions.length && (
            <>
              <h3>보조 버튼</h3>
              <div className="custom-grid">
                {draft.actions.map((_, i) => field('actions', i, '버튼 ' + (i + 1)))}
              </div>
            </>
          )}
          {!!draft.subs.length && (
            <>
              <h3>하위 메뉴</h3>
              <p>여러 항목은 쉼표로 구분하세요.</p>
              {draft.subs.map((_, i) => field('subs', i, draft.items[i]))}
            </>
          )}
          <button
            className="edit-design"
            type="button"
            disabled={loading}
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
function Frame({
  index: i,
  mobile,
  preview,
  compact = false,
  full = false,
  override,
}: {
  index: number
  mobile: boolean
  preview: boolean
  compact?: boolean
  full?: boolean
  override?: Design
}) {
  const s = sites[i],
    n = i + 1,
    Component = gnbVariants[i]
  const [msg, send] = useState(''),
    [scale, resize] = useState(1),
    ref = useRef<HTMLDivElement>(null)
  const width = mobile ? 390 : 1440,
    height = full
      ? mobile
        ? 844
        : 810
      : compact
        ? mobile
          ? 145
          : 165
        : mobile
          ? 410
          : preview
            ? 440
            : 195
  useLayoutEffect(() => {
    const o = new ResizeObserver(([r]) => resize(r.contentRect.width / width))
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [width])
  const entry = (label: string) => ({ label, href: '#' + encodeURIComponent(label) })
  const designs = React.useContext(Designs),
    design = override ?? designs[i]
  const items = design.items.map((label, j) => ({
    ...entry(label),
    key: 'item' + j,
    children: design.subs[j]?.split(',').map((v, k) => ({ ...entry(v.trim()), key: 'sub' + k })),
  }))
  const open = preview && n !== 10
  return (
    <div ref={ref} className="live" inert={compact} style={{ height: scale * height }}>
      <div
        className={'canvas c' + n + (preview ? ' preview' : '')}
        style={{ width, height, backgroundColor: s.color, transform: 'scale(' + scale + ')' }}
      >
        <Component
          key={String(preview) + mobile}
          logo={<Brand n={n} design={design} />}
          items={items}
          actions={design.actions.map((v, j) => ({ ...entry(v), key: 'action' + j }))}
          initialOpen={open}
          onUtility={send}
          onNavigate={(x) => send(x.label)}
        />
        {msg && (
          <button className="notice" onClick={() => send('')}>
            {msg} 선택됨　×
          </button>
        )}
      </div>
    </div>
  )
}
function Preview({ index, mobile, close }: { index: number; mobile: boolean; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [phone, setPhone] = useState(mobile)
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={dialog} className="gnb-preview" aria-labelledby="preview-title" onClose={close}>
      <div className="preview-bar">
        <strong id="preview-title">{sites[index].name} 구현본</strong>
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
        <Frame key={String(phone)} index={index} mobile={phone} preview={false} full />
      </div>
    </dialog>
  )
}
function currentIndex() {
  const id = Number(location.hash.slice(1))
  return sites.findIndex((site) => site.id === id)
}
const trashKey = 'tenant-gnb-lab.deleted.v1'
function readTrash(): number[] {
  try {
    const values = JSON.parse(localStorage.getItem(trashKey) ?? '[]')
    return sites
      .filter((site) => Array.isArray(values) && values.includes(site.id))
      .map((site) => site.id)
  } catch {
    return []
  }
}
function Demo() {
  const [editing, edit] = useState<number | null>(null),
    [designs, setDesigns] = useState(() => sites.map((_, i) => readDesign(i)))
  const [requested, set] = useState(currentIndex),
    [mobile, change] = useState(window.innerWidth < 640),
    [expand, show] = useState(false)
  const last = useRef(-1)
  const [previewIndex, openPreview] = useState<number | null>(null)
  const [deleted, updateDeleted] = useState(readTrash)
  const [temporary, setTemporary] = useState(false)
  const [tab, switchTab] = useState<'gnb' | 'greeting' | 'notice' | 'hero' | 'sections' | 'subcontent' | 'login' | 'sub-hero' | 'button' | 'select'>(() => location.hash === '#subcontent' ? 'subcontent' : location.hash === '#login' ? 'login' : ['#company','#company2','#company3','#sections'].includes(location.hash) ? 'sections' : 'gnb')
  const [companyOnly, setCompanyOnly] = useState(location.hash === '#company3' ? 3 : location.hash === '#company2' ? 2 : location.hash === '#company' ? 1 : 0)
  function setTab(next: typeof tab) {
    if (['#company','#company2','#company3','#login','#sections','#subcontent'].includes(location.hash) || next==='login'||next==='sections'||next==='subcontent') {
      history.replaceState(null,'',location.pathname + location.search + (next==='subcontent'||next==='sections'||next==='login'?'#'+next:''))
      set(-1)
    }
    setCompanyOnly(0)
    switchTab(next)
  }
  const visible = sites.map((_, i) => i).filter((i) => !deleted.includes(sites[i].id))
  const position = visible.indexOf(requested)
  const idx = position < 0 ? -1 : requested
  function saveTrash(next: number[]) {
    updateDeleted(next)
    try {
      localStorage.setItem(trashKey, JSON.stringify(next))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
  }
  React.useEffect(() => {
    function sync() {
      setCompanyOnly(location.hash === '#company3' ? 3 : location.hash === '#company2' ? 2 : location.hash === '#company' ? 1 : 0)
      if (location.hash === '#subcontent') switchTab('subcontent')
      else if (location.hash === '#login') switchTab('login')
      else if (['#company','#company2','#company3','#sections'].includes(location.hash)) switchTab('sections')
      else if (currentIndex() >= 0) switchTab('gnb')
      set(currentIndex())
      show(false)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useLayoutEffect(() => {
    if (idx >= 0) {
      last.current = idx
      window.scrollTo(0, 0)
    } else if (last.current >= 0)
      document.getElementById('row-' + last.current)?.scrollIntoView({ block: 'center' })
  }, [idx])
  const s = sites[idx],
    mode = mobile ? 'm' : expand ? 'h' : ''
  function select(i: number) {
    location.hash = String(sites[i].id)
  }
  return (
    <Designs.Provider value={designs}>
      {editing !== null && (
        <Editor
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
      <header className="mast">
        <b>
          <i />
          TENANT <em>UI</em>
        </b>
        <nav className="mast-tabs" aria-label="컴포넌트 카테고리">
          <button type="button" aria-pressed={tab === 'gnb'} onClick={() => setTab('gnb')}>
            GNB (11)
          </button>
          <button type="button" aria-pressed={tab === 'greeting'} onClick={() => setTab('greeting')}>
            인사말 (6)
          </button>
          <button type="button" aria-pressed={tab === 'notice'} onClick={() => setTab('notice')}>
            공지사항 (6)
          </button>
          <button type="button" aria-pressed={tab === 'hero'} onClick={() => setTab('hero')}>
            히어로 (6)
          </button>
          <button type="button" aria-pressed={tab === 'sections'} onClick={() => setTab('sections')}>
            메인 섹션 (40)
          </button>
          <button type="button" aria-pressed={tab === 'sub-hero'} onClick={() => setTab('sub-hero')}>
            서브 히어로 (6)
          </button>
          <button type="button" aria-pressed={tab === 'subcontent'} onClick={() => setTab('subcontent')}>
            서브 콘텐츠 (5)
          </button>
          <button type="button" aria-pressed={tab === 'button'} onClick={() => setTab('button')}>
            버튼 (10)
          </button>
          <button type="button" aria-pressed={tab === 'login'} onClick={() => setTab('login')}>로그인 (5)</button>
          <button type="button" aria-pressed={tab === 'select'} onClick={() => setTab('select')}>
            셀렉트 (10)
          </button>
        </nav>
        <small>
          {tab === 'subcontent' ? '10　 SUB CONTENT COLLECTION' : tab === 'select'
            ? '09　 SELECT COLLECTION'
            : tab === 'login' ? '08　 LOGIN COLLECTION' : tab === 'gnb'
            ? '01　 GNB COLLECTION'
            : tab === 'greeting'
              ? '02　 GREETING COLLECTION'
              : tab === 'notice'
                ? '03　 NOTICE COLLECTION'
                : tab === 'hero'
                  ? '04　 HERO COLLECTION'
                  : tab === 'sections'
                    ? '05　 SECTIONS COLLECTION'
                    : tab === 'sub-hero'
                      ? '06　 SUB HERO COLLECTION'
                      : '07　 BUTTON COLLECTION'}
        </small>
      </header>
      {tab === 'greeting' ? (
        <GreetingLab />
      ) : tab === 'notice' ? (
        <NoticeLab />
      ) : tab === 'hero' ? (
        <HeroLab />
      ) : tab === 'subcontent' ? (
        <SectionsLab key="subcontent" initialCompany={4} />
      ) : tab === 'sections' ? (
        <SectionsLab key={String(companyOnly)} initialCompany={companyOnly} />
      ) : tab === 'sub-hero' ? (
        <SubHeroLab />
      ) : tab === 'login' ? (
        <LoginLab />
      ) : tab === 'button' ? (
        <ButtonLab />
      ) : tab === 'select' ? (
        <SelectLab />
      ) : idx < 0 ? (
        <main className="catalog">
          <div className="catalog-head">
            <h1>
              GNB 디자인 목록 <small>{visible.length}종</small>
            </h1>
            <div className="switch">
              {['PC 1440', '모바일 390'].map((t, j) => (
                <button key={j} aria-pressed={mobile === !!j} onClick={() => change(!!j)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <p>
            구현본을 클릭하면 큰 화면에서 메뉴를 직접 열어볼 수 있습니다. 로고와 배경은 예시입니다.
          </p>
          {temporary && (
            <p role="alert">브라우저 저장소를 사용할 수 없어 이 창에서만 변경됩니다.</p>
          )}
          {deleted.length > 0 && (
            <details className="trash" open={!visible.length || undefined}>
              <summary>삭제한 항목 ({deleted.length}) · 복원</summary>
              {sites.map(
                (site, i) =>
                  deleted.includes(site.id) && (
                    <div key={site.id}>
                      GNB-{String(i + 1).padStart(3, '0')}　{site.name}
                      <button onClick={() => saveTrash(deleted.filter((id) => id !== site.id))}>
                        복원
                      </button>
                    </div>
                  )
              )}
            </details>
          )}
          {sites.map(
            (site, i) =>
              !deleted.includes(site.id) && (
                <article key={site.id} id={'row-' + i}>
                  <div className="catalog-title">
                    <span>GNB-{String(i + 1).padStart(3, '0')}</span>
                    <h2>{site.name}</h2>
                    <p>{site.type}</p>
                    <a href={site.url} target="_blank" rel="noreferrer">
                      원본 사이트 ↗
                    </a>
                    <a href={'#' + site.id}>상세 비교 →</a>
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
                        )
                          saveTrash([...deleted, site.id])
                      }}
                    >
                      삭제
                    </button>
                  </div>
                  <div className={mobile ? 'pair narrow' : 'pair'}>
                    <div>
                      <b>원본</b>
                      <img
                        src={
                          (window as Window & { shots: Record<string, string> }).shots[
                            site.id + (mobile ? 'm' : '') + '.jpg'
                          ]
                        }
                        alt={site.name + ' 원본 헤더'}
                      />
                    </div>
                    <div className="preview-row">
                      <button
                        aria-haspopup="dialog"
                        aria-label={site.name + ' 구현본 크게 보기'}
                        onClick={() => openPreview(i)}
                      >
                        구현본 ⤢
                      </button>
                      <Frame
                        key={String(mobile)}
                        index={i}
                        mobile={mobile}
                        preview={false}
                        compact
                      />
                    </div>
                  </div>
                </article>
              )
          )}
          <a href="#root">맨 위로 ↑</a>
          {previewIndex !== null && (
            <Preview index={previewIndex} mobile={mobile} close={() => openPreview(null)} />
          )}
        </main>
      ) : (
        <div className="shell">
          <aside>
            <h3>
              구성 목록 <span>{visible.length}</span>
            </h3>
            {sites.map(
              (x, i) =>
                !deleted.includes(x.id) && (
                  <button key={i} aria-pressed={idx === i} onClick={() => select(i)}>
                    <small>{String(i + 1).padStart(2, '0')}</small>
                    {x.name}
                  </button>
                )
            )}
          </aside>
          <main>
            <a className="back-list" href="#list">
              ← 전체 목록
            </a>
            <div className="over">
              GNB — {String(idx + 1).padStart(2, '0')}　 /　 {s.type}
            </div>
            <div className="row">
              <h1>{s.name}</h1>
              <div className="switch">
                <button
                  disabled={position === 0}
                  onClick={() => select(visible[position - 1])}
                  aria-label="이전"
                >
                  ←
                </button>
                <button
                  disabled={position === visible.length - 1}
                  onClick={() => select(visible[position + 1])}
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
                  <button
                    key={j}
                    aria-pressed={mobile === !!j}
                    onClick={() => {
                      change(!!j)
                      show(false)
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {!mobile && idx !== 2 && (
                <button className="state" aria-pressed={expand} onClick={() => show(!expand)}>
                  {expand
                    ? '기본 상태 보기'
                    : idx === 9
                      ? '헤더 전환 보기'
                      : idx === 3
                        ? '메뉴 펼침 비교'
                        : '호버 비교'}
                </button>
              )}
              <button className="edit-design" onClick={() => edit(idx)}>
                커스텀
              </button>
              <a href={s.url} target="_blank" rel="noreferrer">
                원본 사이트 ↗
              </a>
              <a
                href={'https://www.gdweb.co.kr/sub/view.asp?str_no=' + s.id}
                target="_blank"
                rel="noreferrer"
              >
                GDWEB ↗
              </a>
            </div>
            <div className={mobile ? 'frames phone' : 'frames'}>
              <section>
                <h4>
                  원본 캡처 <small>{mobile ? '390' : 1440} px</small>
                </h4>
                <img
                  key={idx + mode}
                  src={
                    (window as Window & { shots: Record<string, string> }).shots[
                      s.id + mode + '.jpg'
                    ]
                  }
                  alt={s.name + ' 원본 헤더'}
                />
              </section>
              <section>
                <h4>
                  <i />
                  구현본 <small>직접 조작 가능</small>
                </h4>
                <Frame key={idx + mode} index={idx} mobile={mobile} preview={expand} />
              </section>
            </div>
            <p className="note">
              {mobile ? '모바일 원본은 헤더만 캡처했습니다. 구현본에서 버튼을 눌러보세요.' : s.note}
            </p>
            <footer>
              구현본의 로고와 메뉴는 편집 가능한 예시입니다. 배경과 하위 링크는 예시입니다. 구현본은
              페이지 이동 대신 선택 결과를 표시합니다.
            </footer>
          </main>
        </div>
      )}
    </Designs.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<Demo />)
