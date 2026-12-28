import React, { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { WellsBioFullPage } from '../../apps/client/templates/shared/fullpage/WellsBioFullPage'
import { LinkCubeFullPage } from '../../apps/client/templates/shared/fullpage/LinkCubeFullPage'
import sites from './sites.json'

type Design = {
  brandName: string
  visionTitle: string
  visionSubtitle: string
  accent: string
}

const STORAGE_PREFIX = 'tenant-fullpage-lab.design.v1.'
const TRASH_KEY = 'tenant-fullpage-lab.deleted.v1'

function defaults(i: number): Design {
  const s = sites[i]
  return {
    brandName: s.brandName,
    visionTitle: s.visionTitle,
    visionSubtitle: s.visionSubtitle,
    accent: s.accent,
  }
}

function readDesign(i: number): Design {
  const base = defaults(i)
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + sites[i].id)
    if (!raw) return base
    const d = JSON.parse(raw)
    if (d && typeof d === 'object' && typeof d.brandName === 'string') {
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

function FullPageFrame({
  id,
  design,
  mobile,
  onNotice,
}: {
  id: string
  design: Design
  mobile: boolean
  onNotice?: (msg: string) => void
}) {
  if (id === 'FULLPAGE002') {
    return (
      <div
        className="live"
        style={{
          width: mobile ? 390 : '100%',
          marginInline: mobile ? 'auto' : undefined,
        }}
      >
        <div
          style={{
            ['--tlc-accent' as string]: design.accent,
            ['--tlc-accent-dark' as string]: design.accent,
          }}
        >
          <LinkCubeFullPage
            brandName={design.brandName}
            navLinks={[
              { label: '일상 속 AI', href: '#concern' },
              { label: '맞춤 기능', href: '#know' },
              { label: '어디서나 연결', href: '#where' },
              { label: '쉬운 접근성', href: '#access' },
              { label: '런칭 이벤트', href: '#event' },
              { label: '자주 묻는 질문', href: '#faq' },
            ]}
            ctaHref="#top"
            visionTitle={design.visionTitle}
            visionSubtitle={design.visionSubtitle}
            addressLine="서울특별시 종로구 세종대로 링큐브 스퀘어"
            phoneLine="Tel 02-0000-0000"
            emailLine="contact@linkcube.example"
            privacyHref="#privacy"
            onAction={(href, label) => onNotice?.(`[FULLPAGE002] "${label}" 클릭 (${href})`)}
          />
        </div>
      </div>
    )
  }

  return (
    <div
      className="live"
      style={{
        width: mobile ? 390 : '100%',
        marginInline: mobile ? 'auto' : undefined,
        ['--tfp-accent' as string]: design.accent,
      }}
    >
      <WellsBioFullPage
        brandName={design.brandName}
        navLinks={[
          { label: '회사소개', href: '#about' },
          { label: '제품안내', href: '#products' },
          { label: '핵심기술', href: '#tech' },
          { label: '미디어룸', href: '#media' },
          { label: '고객지원', href: '#contact' },
        ]}
        shopHref="#shop"
        heroSlides={[
          {
            id: 's1',
            tabLabel: '01 INNOVATING DIAGNOSTICS',
            title: 'Connecting Diagnostics, Creating a Healthier World',
            subtitle: '정밀 체외진단 솔루션으로 전 세계의 건강한 일상을 연결합니다.',
            imageUrl:
              'https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=1400&q=80',
          },
          {
            id: 's2',
            tabLabel: '02 CONNECTING DIAGNOSTICS',
            title: 'Precision Biosensor & Molecular Platform',
            subtitle: '고감도 바이오센서와 신속 분자진단 기술로 현장 진단의 기준을 높입니다.',
            imageUrl:
              'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1400&q=80',
          },
          {
            id: 's3',
            tabLabel: '03 TECHNOLOGY FOR LIFE',
            title: 'Global Healthcare & ODM Partner',
            subtitle: '글로벌 GMP 인증 생산라인을 기반으로 맞춤형 진단기기를 공급합니다.',
            imageUrl:
              'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1400&q=80',
          },
        ]}
        visionTitle={design.visionTitle}
        visionSubtitle={design.visionSubtitle}
        techAreas={[
          {
            id: 't1',
            title: '바이오센서',
            description: '극미량 시료에서도 높은 민감도를 구현하는 전기화학 센서',
            imageUrl:
              'https://images.unsplash.com/photo-1581093458791-9f3c3900df4b?auto=format&fit=crop&w=800&q=80',
          },
          {
            id: 't2',
            title: '분자진단',
            description: '다중 실시간 PCR 기반의 초고속 감염병 분자진단 패널',
            imageUrl:
              'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80',
          },
          {
            id: 't3',
            title: '면역진단',
            description: '형광 면역크로마토그래피로 15분 내 정량 판독 제공',
            imageUrl:
              'https://images.unsplash.com/photo-1576086213369-97a306d36557?auto=format&fit=crop&w=800&q=80',
          },
          {
            id: 't4',
            title: '웰니스',
            description: '일상 속 건강 지표를 모니터링하는 개인 맞춤형 헬스케어 기기',
            imageUrl:
              'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?auto=format&fit=crop&w=800&q=80',
          },
        ]}
        businessPillars={[
          {
            id: 'b1',
            badge: '01 · IVD BUSINESS',
            title: '체외진단 사업',
            description: '감염성·만성 질환을 아우르는 글로벌 인증 체외진단 키트와 분석 장비',
          },
          {
            id: 'b2',
            badge: '02 · HEALTHCARE',
            title: '헬스케어 사업',
            description: '병원과 가정을 연결하는 스마트 현장진단 및 디지털 헬스 솔루션',
          },
          {
            id: 'b3',
            badge: '03 · ODM / OEM',
            title: 'ODM / OEM',
            description: '설계·시약 배합·대량 생산·인허가까지 원스톱 위탁 개발 생산',
          },
        ]}
        inquiryHref="#inquiry"
        resourcesHref="#resources"
        endingTitle={`건강한 미래, ${design.brandName}에서 시작됩니다.`}
        endingSubtitle="진단에서 일상 속 건강관리까지 새로운 가치를 제공합니다."
        endingImageUrl="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80"
        addressLine="서울특별시 강서구 마곡중앙로 바이오 R&D 센터"
        phoneLine="Tel 02-0000-0000 · Email contact@novabio.example"
        privacyHref="#privacy"
        familySites={[
          { label: `${design.brandName} R&D 센터`, href: '#rnd' },
          { label: '글로벌 파트너 포털', href: '#partner' },
        ]}
        onAction={(href, label) => onNotice?.(`[FULLPAGE001] "${label}" 클릭 (${href})`)}
      />
    </div>
  )
}

function FullPageEditor({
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
    if (!draft.brandName.trim()) {
      setError('브랜드명을 입력하세요.')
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
    <dialog className="custom-editor" ref={dialog} onClose={close} aria-label="전체페이지 커스텀">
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
        <FullPageFrame id={sites[index].id} design={draft} mobile={phone} />
        <div className="custom-fields">
          {error && <p role="alert">{error}</p>}
          <div className="custom-grid">
            <label>
              브랜드명
              <input
                required
                value={draft.brandName}
                onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              />
            </label>
            <label>
              비전 제목
              <input
                value={draft.visionTitle}
                onChange={(e) => setDraft({ ...draft, visionTitle: e.target.value })}
              />
            </label>
            <label>
              비전 설명
              <input
                value={draft.visionSubtitle}
                onChange={(e) => setDraft({ ...draft, visionSubtitle: e.target.value })}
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

function FullPagePreviewDialog({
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
    <dialog className="preview" ref={dialog} onClose={close} aria-label={s.name + ' 크게 보기'}>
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
      <FullPageFrame id={s.id} design={design} mobile={phone} onNotice={setNotice} />
    </dialog>
  )
}

export function FullPageLab() {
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
    const shotUrl = shots[mobile ? s.shots.mobile : s.shots.pc]
    return (
      <>
        {editing !== null && (
          <FullPageEditor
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
                <FullPageFrame id={s.id} design={designs[detailIdx]} mobile={mobile} onNotice={setNotice} />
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
        <FullPageEditor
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
            전체페이지 템플릿 목록 <small>{visible.length}종</small>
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
        <p>원본 사이트의 전체 페이지 흐름을 CMS 공용 템플릿 계약으로 구현했습니다.</p>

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
                  onClick={() => {
                    if (window.confirm(site.name + '을(를) 이 브라우저 목록에서 삭제할까요?')) {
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
                    onClick={() => setPreviewIndex(i)}
                  >
                    구현본 ⤢
                  </button>
                  <FullPageFrame id={site.id} design={designs[i]} mobile={mobile} onNotice={setNotice} />
                </div>
              </div>
            </article>
          )
        })}
        {previewIndex !== null && (
          <FullPagePreviewDialog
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
