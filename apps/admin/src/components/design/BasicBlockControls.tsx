import { useEffect, useState } from 'react'
import { useCanEdit } from '@/hooks/useCanEdit'
import { fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { usePages } from '@/hooks/usePages'
import {
  BASIC_FIELDS,
  type BasicLayout,
  LINK_KIND_LABEL,
  type LinkKind,
  basicChangeLabel,
  basicValue,
  linkFrom,
  linkInputOf,
  linkKindOf,
} from '@/lib/basicBlock'
import { pagePath } from '@/lib/pageKey'

const SEGMENT = 'inline-flex flex-wrap rounded-lg bg-slate-100 p-0.5'
const OPTION =
  'h-8 rounded-md px-2.5 text-xs text-slate-600 hover:bg-white aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-blue-700 aria-pressed:shadow-sm'
const INPUT =
  'h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-sm focus:border-blue-500 focus:outline-none aria-[invalid=true]:border-rose-400'

interface Props {
  pageId: string
  section: DraftSection
  layout: BasicLayout
}

/**
 * 기본 블록 모양 (T-378c, 스튜디오 기획 4장) — 버튼(크기 · 폭 · 모양 · 누르면), 구분선(두께 · 길이),
 * 이미지(비율 · 폭 · 보일 부분 · 모서리). 블록 칸 값이라 모든 화면에 같고, 바꾸면 저장 뒤 캔버스를
 * 다시 그린다 · ⌘Z 로 되돌린다. 캔버스 손잡이로도 버튼 크기 · 사진 비율을 바꾼다.
 */
export function BasicBlockControls({ pageId, section, layout }: Props) {
  const canEdit = useCanEdit()
  const { apply } = useDesignSession(pageId)
  const write = (key: string, value: string, label: string) => {
    const op = fieldsOp(section, [{ field: key, value }], `${section.label} · ${label}`)
    if (op) apply(op, { reload: true })
  }

  return (
    <fieldset disabled={!canEdit} className="min-w-0 space-y-3" aria-label="블록 모양">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {layout === 'common-button' ? '버튼' : layout === 'common-divider' ? '구분선' : '이미지'}
      </h3>
      {BASIC_FIELDS[layout].map((field) => {
        const current = basicValue(section, field)
        return (
          <div
            key={field.key}
            className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm text-slate-700"
          >
            <span id={`basic-${field.key}`}>{field.label}</span>
            <div role="group" aria-labelledby={`basic-${field.key}`} className={SEGMENT}>
              {field.options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={current === o.value}
                  onClick={() =>
                    current !== o.value &&
                    write(field.key, o.value, basicChangeLabel(layout, field.key, o.value))
                  }
                  className={OPTION}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        )
      })}
      {layout === 'common-button' && (
        <ButtonLink section={section} onSave={(url) => write('button_url', url, '버튼 누르면')} />
      )}
      {layout === 'common-button' && (
        <p className="text-[11px] text-slate-500">
          캔버스에서 버튼 오른쪽 손잡이를 좌우로 끌어도 크기가 바뀌어요. 휴대폰에서는 세로로 꽉 차게
          보여요.
        </p>
      )}
      {layout === 'common-image' && (
        <p className="text-[11px] text-slate-500">
          사진은 캔버스에서 두 번 눌러 바꿔요. 사진 아래 손잡이를 끌면 가까운 비율에 붙어요.
        </p>
      )}
    </fieldset>
  )
}

/** 버튼 누르면 — 페이지 · 전화 · 카카오 · 주소. 다 친 뒤 맞으면 저장 */
function ButtonLink({ section, onSave }: { section: DraftSection; onSave: (url: string) => void }) {
  const url = section.settings.find((s) => s.field_key === 'button_url')?.field_value ?? ''
  const [kind, setKind] = useState<LinkKind>(linkKindOf(url))
  const [input, setInput] = useState(linkInputOf(linkKindOf(url), url))
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const k = linkKindOf(url)
    setKind(k)
    setInput(linkInputOf(k, url))
    setError(null)
  }, [url])
  const pages = usePages().data?.pages ?? []

  const commit = (k: LinkKind, value: string) => {
    const result = linkFrom(k, value)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    if (result.url !== url) onSave(result.url)
  }

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm text-slate-700">
        <label htmlFor="basic-link-kind">누르면</label>
        <select
          id="basic-link-kind"
          value={kind}
          onChange={(e) => {
            const k = e.target.value as LinkKind
            setKind(k)
            setInput('')
            setError(null)
          }}
          className={INPUT}
        >
          {(Object.keys(LINK_KIND_LABEL) as LinkKind[]).map((k) => (
            <option key={k} value={k}>
              {LINK_KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-2 text-sm">
        <span />
        <div>
          {kind === 'page' ? (
            <select
              aria-label="이동할 페이지"
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                commit('page', e.target.value)
              }}
              className={INPUT}
            >
              <option value="">페이지 고르기</option>
              {pages.map((p) => (
                <option key={p.id} value={pagePath(p.page_key)}>
                  {p.title} ({pagePath(p.page_key)})
                </option>
              ))}
              {input && !pages.some((p) => pagePath(p.page_key) === input) && (
                <option value={input}>{input}</option>
              )}
            </select>
          ) : (
            <input
              aria-label={
                kind === 'tel' ? '전화번호' : kind === 'kakao' ? '카카오 채널 주소' : '이동할 주소'
              }
              inputMode={kind === 'tel' ? 'tel' : 'url'}
              placeholder={
                kind === 'tel'
                  ? '02-123-4567'
                  : kind === 'kakao'
                    ? 'https://pf.kakao.com/…'
                    : 'https://'
              }
              value={input}
              aria-invalid={!!error}
              onChange={(e) => setInput(e.target.value)}
              onBlur={() => input && commit(kind, input)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commit(kind, input)
                }
              }}
              className={INPUT}
            />
          )}
          {error && <p className="mt-0.5 text-xs text-rose-600">{error}</p>}
        </div>
      </div>
    </div>
  )
}
