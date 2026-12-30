import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Sec, Tog } from '@/components/design/elementPanelParts'
import { fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import { useBoards, usePosts } from '@/hooks/useBoards'
import { type DraftSection, usePageDraft } from '@/hooks/usePageDraft'
import { usePages } from '@/hooks/usePages'
import {
  inlineLinkText,
  inlineLinks,
  removeInlineLink,
  type ElementLink,
  type ElementLinkKind,
  LINK_KINDS,
  type LinkSource,
  linkProblem,
  linkSourceOf,
  linkText,
  setStyleLink,
  toUrlValue,
  withKind,
} from '@/lib/elementLink'
import { pairedUrlField, readField } from '@/lib/fieldPath'
import { pageImages } from '@/lib/mediaImages'
import type { SectionStyle } from '@/lib/styleSchema'
import type { StyleChange } from '@/components/design/TextStyleControls'
import { useDesignStore } from '@/stores/designStore'

interface LinkSecProps {
  pageId: string
  section: DraftSection
  field: string
  kind: 'text' | 'image' | 'button'
  style: SectionStyle
  onChange: StyleChange
}

const KIND_WORD = { text: '글', image: '사진', button: '버튼' } as const

const plus = (
  <svg
    viewBox="0 0 16 16"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    aria-hidden="true"
  >
    <path d="M8 3.5v9M3.5 8h9" />
  </svg>
)
const minus = (
  <svg
    viewBox="0 0 16 16"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    aria-hidden="true"
  >
    <path d="M3.5 8h9" />
  </svg>
)

/** 이 요소의 링크가 어디에 있는지 — 디자인 값 · 템플릿 주소 칸 · 템플릿이 정함 */
function useLinkSource(
  section: DraftSection,
  field: string,
  kind: LinkSecProps['kind'],
  style: SectionStyle
): LinkSource {
  const device = useDesignStore((s) => s.device)
  const boardKind = useDesignStore(
    (s) =>
      s.boardLayouts[device === 'mobile' ? 'mobile' : 'pc']?.fields.find(
        (f) => f.sectionId === section.id && f.field === field
      )?.kind ?? null
  )
  const loose = kind === 'button' || boardKind === 'button'
  const urlField = kind === 'image' ? null : pairedUrlField(section.settings, field, loose)
  const urlValue = urlField ? readField(section.settings, urlField) : ''
  return linkSourceOf({ style, field, kind, boardKind, urlField, urlValue })
}

/**
 * 링크 칸 (T-417b, 스튜디오 기획 16.3-1 · 목업 linkSec) — 판에서는 링크가 동작하지 않아 여기서 정한다.
 * 글 · 사진은 `style.link`(＋ 로 달고 － 로 뺀다), 템플릿이 준 주소 칸이 있는 버튼 · 링크는 그 칸에
 * 주소 글자로(page: · post: · #section- · #consult — 홈페이지가 바꾼다), 주소 칸이 없는 템플릿 링크는 🔒.
 */
export function LinkSec({ pageId, section, field, kind, style, onChange }: LinkSecProps) {
  const source = useLinkSource(section, field, kind, style)
  // 발행 창 [고치기]로 왔으면 이 영역을 보이게 (T-417c)
  const box = useRef<HTMLDivElement>(null)
  const focusKey = `${section.id}:${field}`
  const linkFocus = useDesignStore((s) => s.linkFocus)
  useEffect(() => {
    if (linkFocus !== focusKey) return
    box.current?.scrollIntoView?.({ block: 'center' })
    useDesignStore.getState().setLinkFocus(null)
  }, [linkFocus, focusKey])
  const { apply } = useDesignSession(pageId)
  const pageList = usePages().data?.pages
  const inline = kind === 'text' ? inlineLinks(readField(section.settings, field)) : []
  const removeInline = (index: number) => {
    const value = removeInlineLink(readField(section.settings, field), index)
    const op = fieldsOp(
      section,
      [{ field, value, format: 'rich' }],
      `${section.label} · 글 안 링크 뺌`
    )
    if (op) apply(op)
  }
  // 글 안 링크 (T-417c, 목업 inlBox) — 판의 [🔗 링크] 막대로 걸고 여기서 하나씩 뺀다
  const partHint =
    kind === 'text' ? (
      <>
        <div className="fg-lb" style={{ marginTop: 10 }}>
          글 안 링크{inline.length ? ` ${inline.length}개` : ''}
        </div>
        {inline.length ? (
          <ul aria-label="글 안 링크" className="fg-inlineLinks">
            {inline.map((x, i) => (
              <li key={`${i}-${x.href}`} className="fg-styleRow">
                <span className="t">“{x.text}”</span>
                <small>
                  {inlineLinkText(x.href, {
                    pageTitle: (key) =>
                      key === 'home'
                        ? '홈'
                        : (pageList?.find((p) => p.page_key === key)?.title ?? null),
                  })}
                </small>
                <button
                  type="button"
                  className="fg-iconbtn"
                  title="이 링크 빼기"
                  aria-label={`“${x.text}” 링크 빼기`}
                  onClick={() => removeInline(i)}
                >
                  {minus}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="fg-note">
            글을 두 번 눌러 고칠 때 몇 글자를 고르면 [🔗 링크] 단추가 나와요 (⌘K · Ctrl+K 도 돼요).
          </p>
        )}
      </>
    ) : null
  const stored = source.mode === 'fixed' ? null : source.link
  const [draft, setDraft] = useState<ElementLink | null>(stored)
  const [open, setOpen] = useState(Boolean(stored) || source.mode === 'field')
  const storedKey = JSON.stringify(stored)
  useEffect(() => {
    setDraft(JSON.parse(storedKey) as ElementLink | null)
  }, [storedKey])

  if (source.mode === 'fixed') {
    return (
      <div ref={box}>
        <Sec title="링크">
          <p className="fg-note">🔒 템플릿이 정한 링크예요. 여기서는 바꿀 수 없어요.</p>
          <Link to="/admin/site/menu" className="fg-btn" style={{ marginTop: 6 }}>
            <span>메뉴 관리에서 바꾸기</span>
            <span className="r">↗</span>
          </Link>
        </Sec>
      </div>
    )
  }

  const label = (what: string) => `${section.label} · 링크 ${what}`
  const save = (next: ElementLink) => {
    setDraft(next)
    if (linkProblem(next)) return
    if (source.mode === 'field') {
      const value = toUrlValue(next)
      if (value === null || value === source.value) return
      const op = fieldsOp(section, [{ field: source.urlField, value }], label('고침'))
      if (op) apply(op)
      return
    }
    onChange(setStyleLink(style, field, next), `link.${field}`, label('고침'))
  }
  const remove = () => {
    setDraft(null)
    setOpen(false)
    onChange(setStyleLink(style, field, null), `link.${field}`, label('뺌'))
  }

  // 링크 없음 — 글 · 사진만 (버튼 주소 칸은 늘 있다)
  if (source.mode === 'style' && !open && !draft) {
    return (
      <div ref={box}>
        <Sec
          title="링크"
          acts={
            <button
              type="button"
              title="링크 걸기"
              aria-label="링크 걸기"
              onClick={() => {
                setOpen(true)
                setDraft({ kind: 'page' })
              }}
            >
              {plus}
            </button>
          }
        >
          <p className="fg-note">
            {KIND_WORD[kind]} 전체에 링크가 없어요 — ＋ 로 걸어요. 판에서는 눌러도 가지 않아요.
          </p>
          {partHint}
        </Sec>
      </div>
    )
  }

  const link = draft ?? { kind: 'page' as ElementLinkKind }
  return (
    <div ref={box}>
      <Sec
        title="링크"
        acts={
          source.mode === 'style' ? (
            <button type="button" title="링크 빼기" aria-label="링크 빼기" onClick={remove}>
              {minus}
            </button>
          ) : undefined
        }
      >
        <LinkFields
          pageId={pageId}
          link={link}
          fieldMode={source.mode === 'field'}
          legacy={source.mode === 'field' && !source.link ? source.value : ''}
          onChange={save}
        />
        {partHint}
      </Sec>
    </div>
  )
}

interface LinkFieldsProps {
  pageId: string
  /** 창 안 — 치는 대로 바로 (저장은 창의 [저장]) */
  live?: boolean
  link: ElementLink
  /** 템플릿 주소 칸에 쓴다 — 새 탭은 템플릿이 정한다 */
  fieldMode: boolean
  /** 주소 칸의 지금 값이 고를 수 없는 형식(예전 /경로 등)이면 그 값 */
  legacy: string
  onChange: (link: ElementLink) => void
}

export function LinkFields({
  pageId,
  live = false,
  link,
  fieldMode,
  legacy,
  onChange,
}: LinkFieldsProps) {
  const pages = usePages().data?.pages ?? []
  const draft = usePageDraft(pageId).data
  const pageTitle = (key: string) => pages.find((p) => p.page_key === key)?.title ?? null
  const sections = (draft?.sections ?? []).filter((s) => !s.parent_section_id)
  const sectionLabel = (id: string) => sections.find((s) => s.id === id)?.label ?? null
  const problem = linkProblem(link)
  const gone =
    link.kind === 'page' &&
    link.page &&
    pages.length > 0 &&
    link.page !== 'home' &&
    !pageTitle(link.page)

  return (
    <>
      <div className="fg-lb">누르면 어디로 갈까요</div>
      <div className="fg-row one">
        <label className="fg-in fg-sel">
          <select
            aria-label="링크 가는 곳"
            value={link.kind}
            onChange={(e) => {
              const next = withKind(link, e.target.value as ElementLinkKind)
              // 페이지는 첫 페이지를 미리 골라 바로 걸리게 (목업처럼)
              if (next.kind === 'page' && !next.page)
                next.page = pages.find((p) => p.page_key !== 'home')?.page_key ?? 'home'
              onChange(next)
            }}
          >
            {LINK_KINDS.map(([k, name, icon]) => (
              <option key={k} value={k}>
                {icon} {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {legacy && <p className="fg-note">지금 주소: {legacy} — 위에서 고르면 바뀌어요.</p>}

      {link.kind === 'page' && (
        <div className="fg-row one">
          <label className="fg-in fg-sel">
            <select
              aria-label="링크 페이지"
              value={link.page ?? ''}
              onChange={(e) => onChange({ ...link, page: e.target.value })}
            >
              <option value="">페이지 고르기</option>
              <option value="home">홈 /</option>
              {pages
                .filter((p) => p.page_key !== 'home')
                .map((p) => (
                  <option key={p.page_key} value={p.page_key}>
                    {p.parent_key ? '　└ ' : ''}
                    {p.title} /{p.page_key}
                    {p.is_public ? '' : ' (비공개)'}
                  </option>
                ))}
              {gone && <option value={link.page}>⚠ 지운 페이지 — /{link.page}</option>}
            </select>
          </label>
        </div>
      )}
      {link.kind === 'anchor' && (
        <>
          <div className="fg-row one">
            <label className="fg-in fg-sel">
              <select
                aria-label="링크 섹션"
                value={link.section ?? ''}
                onChange={(e) => onChange({ ...link, section: e.target.value })}
              >
                <option value="">섹션 고르기</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="fg-note">누르면 이 페이지의 그 섹션으로 부드럽게 내려가요.</p>
        </>
      )}
      {link.kind === 'url' && (
        <>
          <TextIn
            live={live}
            label="링크 주소"
            value={link.url ?? ''}
            placeholder="https://"
            onCommit={(v) => onChange({ ...link, url: v })}
          />
          {!fieldMode && (
            <Tog
              label="새 탭으로 열기"
              on={Boolean(link.newTab)}
              onToggle={() => onChange({ ...link, newTab: !link.newTab })}
            />
          )}
        </>
      )}
      {link.kind === 'tel' && (
        <>
          <TextIn
            live={live}
            label="전화번호"
            value={link.tel ?? ''}
            placeholder="02-1234-5678"
            onCommit={(v) => onChange({ ...link, tel: v })}
          />
          <p className="fg-note">
            휴대폰에서 누르면 바로 전화가 걸려요.
            {fieldMode ? ' 번호를 넣어 주세요.' : ' 비우면 사이트 정보의 대표 번호를 써요.'}
          </p>
        </>
      )}
      {link.kind === 'email' && (
        <TextIn
          live={live}
          label="이메일 주소"
          value={link.email ?? ''}
          placeholder="hello@example.com"
          onCommit={(v) => onChange({ ...link, email: v })}
        />
      )}
      {link.kind === 'consult' && (
        <p className="fg-note">
          페이지를 떠나지 않고 간편상담 창이 떠요 (퀵메뉴가 없으면 문의 페이지로). 받은 문의는
          관리자 [문의]에 쌓여요.
        </p>
      )}
      {link.kind === 'file' && (
        <FileFields sections={draft?.sections ?? []} link={link} live={live} onChange={onChange} />
      )}
      {link.kind === 'post' && <PostFields link={link} onChange={onChange} />}

      {gone && (
        <p className="fg-warn">
          ⚠ 이 페이지는 지웠어요. 다른 페이지로 바꿔 주세요 — 그대로 두면 발행 전 검사에서 알려요.
        </p>
      )}
      {problem && !gone && <p className="fg-warn">{problem}</p>}
      <div className="fg-linkTo" data-testid="link-to">
        {linkText(link, { pageTitle, sectionLabel })}
      </div>
    </>
  )
}

/** 글자 칸 — 치는 동안은 그대로, 칸을 떠나거나 Enter 면 저장 */
function TextIn({
  live,
  label,
  value,
  placeholder,
  onCommit,
}: {
  live?: boolean
  label: string
  value: string
  placeholder: string
  onCommit: (value: string) => void
}) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  const commit = () => {
    if (text.trim() !== value) onCommit(text.trim())
  }
  return (
    <div className="fg-row one">
      <label className="fg-in">
        <input
          aria-label={label}
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            setText(e.target.value)
            if (live) onCommit(e.target.value.trim())
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            }
          }}
        />
      </label>
    </div>
  )
}

function FileFields({
  sections,
  link,
  live,
  onChange,
}: {
  sections: DraftSection[]
  link: ElementLink
  live?: boolean
  onChange: (l: ElementLink) => void
}) {
  const files = useMemo(() => pageImages(sections), [sections])
  return (
    <>
      <TextIn
        live={live}
        label="파일 주소"
        value={link.url ?? ''}
        placeholder="https://"
        onCommit={(v) => onChange({ ...link, url: v })}
      />
      {files.length > 0 && (
        <div className="fg-row one">
          <label className="fg-in fg-sel">
            <select
              aria-label="이 페이지 파일"
              value=""
              onChange={(e) => e.target.value && onChange({ ...link, url: e.target.value })}
            >
              <option value="">이 페이지에 올린 사진 · 파일에서 고르기</option>
              {files.map((f) => (
                <option key={f} value={f}>
                  {f.split('/').pop()}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <p className="fg-note">누르면 새 탭에서 파일을 내려받아요.</p>
    </>
  )
}

function PostFields({ link, onChange }: { link: ElementLink; onChange: (l: ElementLink) => void }) {
  const boards = useBoards().data ?? []
  const board = boards.find((b) => b.slug === link.board)
  const posts = usePosts(board?.id ?? '', { page: 1, size: 50, status: 'PUBLISHED' }, { enabled: Boolean(board) }).data?.items ?? []
  return (
    <>
      <div className="fg-row one">
        <label className="fg-in fg-sel">
          <select
            aria-label="링크 게시판"
            value={link.board ?? ''}
            onChange={(e) => onChange({ kind: 'post', board: e.target.value })}
          >
            <option value="">게시판 고르기</option>
            {boards.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {board && (
        <div className="fg-row one">
          <label className="fg-in fg-sel">
            <select
              aria-label="링크 게시글"
              value={link.post ?? ''}
              onChange={(e) => onChange({ ...link, post: e.target.value })}
            >
              <option value="">글 고르기</option>
              {posts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                  {p.status === 'PUBLISHED' ? '' : ' (공개 안 함)'}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </>
  )
}
