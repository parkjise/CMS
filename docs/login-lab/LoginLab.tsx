import { useState, useRef, useLayoutEffect, type CSSProperties } from 'react'
import { DemoLogin } from '../../apps/client/templates/shared/login/DemoLogin'
import type { LoginDesign } from '../../apps/client/templates/shared/login/Login'
import { loginIds, type LoginId } from '../../apps/client/templates/shared/login/registry'
import sources from './sources.json'
import './lab.css'

const cases = [
  [
    '센터 스택',
    '무신사',
    '가입 버튼을 강조한 단일 열',
    'FRAME/01',
    '회원 로그인',
    '하나의 계정으로 나만의 컬렉션을 관리하세요.',
    '#191a1e',
    '#f6f6f6',
    4,
  ],
  [
    '레이크 뷰',
    'Mantine',
    '고정 폭 폼과 전면 풍경 일러스트',
    'Stillbay',
    '다시 만나 반가워요',
    '로그인하고 다음 여행을 준비하세요.',
    '#17594d',
    '#ffffff',
    8,
  ],
  [
    '아치 카드',
    'shadcn/ui',
    '기하학 일러스트와 폼을 묶은 분할 카드',
    'Forma',
    '스튜디오 로그인',
    '저장해 둔 작업을 이어 가세요.',
    '#9a351e',
    '#f5efe6',
    8,
  ],
  [
    '나이트 데스크',
    'MUI',
    '브랜드 메시지와 독립된 로그인 카드',
    'Orbitlane',
    '팀의 모든 작업을 한곳에서.',
    '공유한 문서와 프로젝트를 이어서 관리하세요.',
    '#5941d9',
    '#111426',
    8,
  ],
  [
    '북 클럽',
    '예스24',
    '타이틀 구분선과 도서 프로모션 패널',
    '페이지온',
    '회원 로그인',
    '나의 서재와 독서 기록을 확인하세요.',
    '#5633ad',
    '#f4f4f8',
    8,
  ],
] as const
function defaults(id: LoginId): LoginDesign {
  const [, , , brand, title, description, accent, background, radius] = cases[loginIds.indexOf(id)]
  return { variant: id, brand, title, description, accent, background, radius, action: '로그인' }
}
const sizes = [
  [1440, 900, '', 'PC'],
  [768, 1024, 't', '태블릿'],
  [390, 844, 'm', '모바일'],
] as const
type Mode = '보기' | '비교' | '설정'
type Entry = { design: LoginDesign; deleted: boolean }
function read(id: LoginId): Entry {
  try {
    const value = JSON.parse(localStorage.getItem('login.lab.v1.' + id) || 'null')
    if (value?.design?.variant === id) return value
  } catch {}
  return { design: defaults(id), deleted: false }
}

function Frame({
  design,
  device,
  focus = false,
  staticView = false,
}: {
  design: LoginDesign
  device: number
  focus?: boolean
  staticView?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, height] = sizes[device]
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current!
    const resize = () => setScale(Math.min(1, el.clientWidth / width))
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    return () => observer.disconnect()
  }, [width])
  useLayoutEffect(() => {
    if (focus)
      ref.current
        ?.querySelector<HTMLInputElement>('input[type=password]')
        ?.focus({ preventScroll: true })
  }, [focus, design.variant, device])
  return (
    <div ref={ref} className="ll-frame" style={{ height: height * scale, maxWidth: width }}>
      <div
        inert={staticView}
        style={
          {
            width,
            height,
            overflow: staticView ? 'hidden' : 'auto',
            transform: 'scale(' + scale + ')',
            transformOrigin: 'top left',
            '--ls-height': height + 'px',
          } as CSSProperties
        }
      >
        <DemoLogin key={design.variant} {...design} />
      </div>
    </div>
  )
}

function Editor({ value, update }: { value: LoginDesign; update: (value: LoginDesign) => void }) {
  return (
    <div className="ll-edit">
      {(['brand', 'title', 'description', 'action', 'accent', 'background', 'radius'] as const).map(
        (key, i) => (
          <label key={key}>
            {['브랜드', '제목', '설명', '버튼 문구', '강조색', '배경색', '모서리 (px)'][i]}
            <input
              type={i === 6 ? 'range' : i >= 4 ? 'color' : 'text'}
              value={value[key]}
              min={0}
              max={30}
              onChange={(e) =>
                update({ ...value, [key]: i === 6 ? Number(e.target.value) : e.target.value })
              }
            />
          </label>
        )
      )}
      {(['logoUrl', 'artwork'] as const).map((key) =>
        key === 'artwork' && ['LOGIN001', 'LOGIN004'].includes(value.variant) ? null : (
          <div key={key}>
            <label>
              {key === 'logoUrl' ? '로고' : '일러스트'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  if (file.size > 512 * 1024 || !/^image\/(png|jpeg|webp)$/.test(file.type))
                    return alert('PNG, JPG, WebP 512KB 이하만 가능합니다.')
                  const reader = new FileReader()
                  reader.onload = () => update({ ...value, [key]: String(reader.result) })
                  reader.readAsDataURL(file)
                }}
              />
            </label>
            {value[key] && (
              <button onClick={() => update({ ...value, [key]: undefined })}>이미지 제거</button>
            )}
          </div>
        )
      )}
      <small>
        PNG · JPG · WebP 각 512KB 이하
        <br />
        설정과 삭제는 현재 브라우저에만 저장됩니다.
      </small>
      <button onClick={() => update(defaults(value.variant))}>기본값 초기화</button>
    </div>
  )
}

export function LoginLab() {
  const [entries, setEntries] = useState(
    () => Object.fromEntries(loginIds.map((id) => [id, read(id)])) as Record<LoginId, Entry>
  )
  const [trash, setTrash] = useState(false)
  const [device, setDevice] = useState(() =>
    window.innerWidth < 600 ? 2 : window.innerWidth < 960 ? 1 : 0
  )
  const [mode, setMode] = useState<Mode>('보기')
  const [draft, setDraft] = useState<LoginDesign>(() => defaults(loginIds[0]))
  const [focus, setFocus] = useState(false)
  const [mounted, setMounted] = useState(false)
  const modal = useRef<HTMLDialogElement>(null)
  const ids = loginIds.filter((id) => entries[id].deleted === trash)
  const active = draft.variant
  function save(id: LoginId, entry: Entry) {
    try {
      localStorage.setItem('login.lab.v1.' + id, JSON.stringify(entry))
    } catch {
      alert('브라우저 저장 공간을 확인해주세요. 변경 내용을 저장하지 못했습니다.')
      return false
    }
    setEntries({ ...entries, [id]: entry })
    return true
  }
  function open(id: LoginId, next: Mode) {
    setFocus(false)
    setMode(next)
    setDraft(entries[id].design)
    const dialog = modal.current!
    if (!dialog.open) dialog.showModal()
    setMounted(true)
    dialog.scrollTop = 0
  }
  function step(delta: number) {
    open(ids[(ids.indexOf(active) + delta + ids.length) % ids.length], mode)
  }
  const controls = (
    <div className="ll-controls">
      {sizes.map(([w, , , label], i) => (
        <button key={w} aria-pressed={device === i} onClick={() => setDevice(i)}>
          {label} {w}
        </button>
      ))}
    </div>
  )
  function compare(id: LoginId, detail = false) {
    const design = entries[id].design
    const file = id + sizes[device][2] + (detail && focus ? 'f' : '') + '.jpg'
    return (
      <div className="ll-compare">
        <div className="ll-label">원본 · {cases[loginIds.indexOf(id)][1]}</div>
        <img
          className="ll-shot"
          alt={id + ' 원본'}
          style={{ maxWidth: sizes[device][0] }}
          src={(window as unknown as { shots: Record<string, string> }).shots[file]}
        />
        <div className="ll-label">구현본 · {design.brand}</div>
        <div className="ll-live">
          <Frame design={design} device={device} staticView={!detail} focus={detail && focus} />
          {!detail && (
            <button aria-label={id + ' 구현본 열기'} onClick={() => open(id, '보기')}>
              <span>전체 화면 열기 ↗</span>
            </button>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className="ll-root">
      <div className="ll-top">
        <div>
          <strong>MEMBER　/　SIGN IN</strong>
          <h1>
            로그인 화면 <small>{ids.length}종</small>
          </h1>
        </div>
        {controls}
        <button onClick={() => setTrash(!trash)}>
          {trash ? '목록으로' : '삭제 목록 (' + (loginIds.length - ids.length) + ')'}
        </button>
      </div>
      <div className="ll-grid">
        {ids.map((id) => {
          const i = loginIds.indexOf(id),
            [name, site, summary] = cases[i]
          return (
            <div key={id} className="ll-item">
              <div className="ll-meta">
                <strong>{id}</strong>
                <h2>{name}</h2>
                <p>{summary}</p>
                <a href={sources[i]} target="_blank" rel="noreferrer">
                  {site} 원본 ↗
                </a>
                　
                <a href={new URL(sources[i]).origin} target="_blank" rel="noreferrer">
                  홈페이지 ↗
                </a>
              </div>
              {!trash && compare(id)}
              <div className="ll-controls">
                {!trash && (
                  <>
                    <button onClick={() => open(id, '보기')}>구현본</button>
                    <button onClick={() => open(id, '비교')}>상세 비교</button>
                    <button onClick={() => open(id, '설정')}>커스텀</button>
                  </>
                )}
                <button
                  onClick={() => {
                    if (trash || confirm(id + '을 이 브라우저 목록에서 삭제할까요?'))
                      save(id, { ...entries[id], deleted: !trash })
                  }}
                >
                  {trash ? '복원' : '삭제'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
      {!ids.length && (
        <p>
          {trash
            ? '삭제된 항목이 없습니다.'
            : '모든 항목이 삭제되었습니다. 삭제 목록에서 복원할 수 있습니다.'}
        </p>
      )}
      <dialog
        ref={modal}
        aria-label="로그인 디자인 상세"
        onClose={() => {
          setMode('보기')
          setFocus(false)
          setMounted(false)
        }}
      >
        <div className="ll-bar">
          <strong>{active}</strong>
          {mode !== '설정' && (
            <>
              <button onClick={() => step(-1)}>이전</button>
              <button onClick={() => step(1)}>다음</button>
            </>
          )}
          {controls}
          {mode === '비교' && (
            <button aria-pressed={focus} onClick={() => setFocus(!focus)}>
              비밀번호 포커스
            </button>
          )}
          {mode === '설정' ? (
            <button
              onClick={() => {
                if (save(active, { design: draft, deleted: false })) modal.current?.close()
              }}
            >
              저장
            </button>
          ) : (
            <>
              <button onClick={() => open(active, mode === '보기' ? '비교' : '보기')}>
                {mode === '보기' ? '상세 비교' : '구현본'}
              </button>
              <button onClick={() => open(active, '설정')}>커스텀</button>
            </>
          )}
          <button onClick={() => modal.current?.close()}>
            {mode === '설정' ? '취소' : '닫기'} ×
          </button>
        </div>
        <div className="ll-note">
          미리보기 전용 · 실제 계정 정보를 입력하지 마세요. 입력한 값은 전송하거나 저장하지
          않습니다.
        </div>
        {mounted &&
          (mode === '비교' ? (
            compare(active, true)
          ) : (
            <div className={'ll-stage ' + (mode === '설정' ? 'll-split' : '')}>
              {mode === '설정' && <Editor value={draft} update={setDraft} />}
              <Frame design={draft} device={device} />
            </div>
          ))}
      </dialog>
    </div>
  )
}
