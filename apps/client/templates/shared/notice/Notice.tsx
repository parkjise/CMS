'use client'
import { useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Lock,
  Paperclip,
  Pin,
  Search,
} from 'lucide-react'
import './notice.css'
import { noticeIds, type NoticeId } from './registry'

export type NoticeScreen = 'list' | 'view' | 'write'

export interface NoticeAttachmentItem {
  name: string
  size?: string
  href?: string
}

export interface NoticePostItem {
  id: string
  title: string
  date: string
  category?: string
  pinned?: boolean
  secret?: boolean
  attachment?: boolean
  author?: string
  views?: number
  summary?: string
  body: string[]
  attachments?: NoticeAttachmentItem[]
}

export interface NoticeWriteDraft {
  title: string
  category: string
  pinned: boolean
  secret: boolean
  author: string
  body: string
  attachments: NoticeAttachmentItem[]
}

export interface NoticeProps {
  screen?: NoticeScreen
  heading?: string
  subheading?: string
  categories?: string[]
  activeCategory?: string
  onCategoryChange?: (category: string) => void
  items: NoticePostItem[]
  total?: number
  page?: number
  totalPages?: number
  keyword?: string
  emptyText?: string
  showDate?: boolean
  showPinBadge?: boolean
  showSearch?: boolean
  showPagination?: boolean
  post?: NoticePostItem | null
  prevPost?: { id: string; title: string } | null
  nextPost?: { id: string; title: string } | null
  itemHref?: (id: string) => string
  listHref?: string
  writeHref?: string
  prevHref?: string | null
  nextHref?: string | null
  pageHref?: (p: number) => string
  canWrite?: boolean
  canEdit?: boolean
  onSearch?: (keyword: string) => void
  onPageChange?: (page: number) => void
  onSelectPost?: (id: string) => void
  onNavigateScreen?: (screen: NoticeScreen) => void
  onSubmitWrite?: (draft: NoticeWriteDraft) => void
  onEditPost?: (id: string) => void
  onDeletePost?: (id: string) => void
  className?: string
}

function NoticePostBadges({
  item,
  showPinBadge = true,
}: {
  item: Pick<NoticePostItem, 'pinned' | 'category' | 'secret' | 'attachment'>
  showPinBadge?: boolean
}) {
  return (
    <>
      {item.pinned && showPinBadge && (
        <span className="tnt-badge tnt-badge--pin">
          <Pin size={11} aria-hidden="true" />
          공지
        </span>
      )}
      {item.category && <span className="tnt-badge">{item.category}</span>}
      {item.secret && <Lock size={13} aria-label="비밀글" />}
      {item.attachment && <Paperclip size={13} aria-label="첨부파일" />}
    </>
  )
}

function NoticeToolbar({
  keyword = '',
  showSearch = true,
  canWrite = false,
  writeHref,
  onSearch,
  onNavigateScreen,
}: Pick<
  NoticeProps,
  'keyword' | 'showSearch' | 'canWrite' | 'writeHref' | 'onSearch' | 'onNavigateScreen'
>) {
  const [query, setQuery] = useState(keyword)

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    onSearch?.(query.trim())
  }

  return (
    <div className="tnt-toolbar">
      {showSearch ? (
        <form className="tnt-search" onSubmit={handleSearch} role="search">
          <input
            type="search"
            className="tnt-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              if (e.target.value === '') onSearch?.('')
            }}
            placeholder="제목 또는 내용 검색"
            aria-label="공지사항 검색"
          />
          <button type="submit" className="tnt-btn" aria-label="검색">
            <Search size={15} aria-hidden="true" />
            <span>검색</span>
          </button>
        </form>
      ) : (
        <span />
      )}
      {canWrite &&
        (writeHref && !onNavigateScreen ? (
          <a href={writeHref} className="tnt-btn tnt-btn--primary">
            글쓰기
          </a>
        ) : (
          <button
            type="button"
            className="tnt-btn tnt-btn--primary"
            onClick={() => onNavigateScreen?.('write')}
          >
            글쓰기
          </button>
        ))}
    </div>
  )
}

function NoticePagination({
  page = 1,
  totalPages = 1,
  pageHref,
  onPageChange,
}: Pick<NoticeProps, 'page' | 'totalPages' | 'pageHref' | 'onPageChange'>) {
  if (totalPages <= 1) return null
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
  return (
    <nav className="tnt-pagination" aria-label="페이지 이동">
      {pages.map((p) =>
        pageHref && !onPageChange ? (
          <a
            key={p}
            href={pageHref(p)}
            className="tnt-page-btn"
            aria-current={p === page ? 'page' : undefined}
          >
            {p}
          </a>
        ) : (
          <button
            key={p}
            type="button"
            className="tnt-page-btn"
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onPageChange?.(p)}
          >
            {p}
          </button>
        )
      )}
    </nav>
  )
}

function NoticeDetailPanel({
  post,
  prevPost,
  nextPost,
  listHref,
  prevHref,
  nextHref,
  canEdit,
  onNavigateScreen,
  onSelectPost,
  onEditPost,
  onDeletePost,
}: Pick<
  NoticeProps,
  | 'post'
  | 'prevPost'
  | 'nextPost'
  | 'listHref'
  | 'prevHref'
  | 'nextHref'
  | 'canEdit'
  | 'onNavigateScreen'
  | 'onSelectPost'
  | 'onEditPost'
  | 'onDeletePost'
>) {
  if (!post) {
    return (
      <div className="tnt-empty">
        <p>선택한 게시글을 찾을 수 없습니다.</p>
        <button
          type="button"
          className="tnt-btn"
          style={{ marginTop: 12 }}
          onClick={() => onNavigateScreen?.('list')}
        >
          목록으로
        </button>
      </div>
    )
  }

  return (
    <article className="tnt-view-card" aria-label={post.title}>
      <header className="tnt-view-head">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <NoticePostBadges item={post} />
        </div>
        <h2 className="tnt-view-title">{post.title}</h2>
        <div className="tnt-view-meta">
          <time dateTime={post.date}>{post.date}</time>
          {post.author && <span>작성자 {post.author}</span>}
          {typeof post.views === 'number' && <span>조회 {post.views.toLocaleString()}</span>}
        </div>
      </header>

      <div className="tnt-view-body">
        {post.body.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}

        {post.attachments && post.attachments.length > 0 && (
          <div className="tnt-view-attach">
            <span className="tnt-view-attach-title">첨부파일 ({post.attachments.length})</span>
            {post.attachments.map((file, idx) => (
              <a
                key={idx}
                href={file.href || '#download'}
                className="tnt-view-attach-link"
                onClick={(e) => {
                  if (!file.href || file.href === '#download') e.preventDefault()
                }}
              >
                <Paperclip size={14} aria-hidden="true" />
                <span>{file.name}</span>
                {file.size && <span style={{ opacity: 0.65 }}>({file.size})</span>}
              </a>
            ))}
          </div>
        )}
      </div>

      {(prevPost || nextPost) && (
        <nav className="tnt-view-nav" aria-label="이전글·다음글">
          {prevPost ? (
            <a
              href={prevHref ?? '#prev'}
              className="tnt-view-nav-item"
              onClick={(e) => {
                if (onSelectPost) {
                  e.preventDefault()
                  onSelectPost(prevPost.id)
                }
              }}
            >
              <span>
                <ChevronLeft size={12} style={{ verticalAlign: 'middle' }} /> 이전글
              </span>
              <strong>{prevPost.title}</strong>
            </a>
          ) : (
            <div className="tnt-view-nav-item" aria-disabled="true" style={{ opacity: 0.5 }}>
              <span>이전글</span>
              <strong>이전 글이 없습니다</strong>
            </div>
          )}
          {nextPost ? (
            <a
              href={nextHref ?? '#next'}
              className="tnt-view-nav-item"
              onClick={(e) => {
                if (onSelectPost) {
                  e.preventDefault()
                  onSelectPost(nextPost.id)
                }
              }}
            >
              <span>
                다음글 <ChevronRight size={12} style={{ verticalAlign: 'middle' }} />
              </span>
              <strong>{nextPost.title}</strong>
            </a>
          ) : (
            <div className="tnt-view-nav-item" aria-disabled="true" style={{ opacity: 0.5 }}>
              <span>다음글</span>
              <strong>다음 글이 없습니다</strong>
            </div>
          )}
        </nav>
      )}

      <div className="tnt-view-foot">
        {listHref && !onNavigateScreen ? (
          <a href={listHref} className="tnt-btn">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>목록으로</span>
          </a>
        ) : (
          <button type="button" className="tnt-btn" onClick={() => onNavigateScreen?.('list')}>
            <ArrowLeft size={15} aria-hidden="true" />
            <span>목록으로</span>
          </button>
        )}

        {canEdit && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="tnt-btn" onClick={() => onEditPost?.(post.id)}>
              수정
            </button>
            <button
              type="button"
              className="tnt-btn tnt-btn--danger"
              onClick={() => onDeletePost?.(post.id)}
            >
              삭제
            </button>
          </div>
        )}
      </div>
    </article>
  )
}

function NoticeWritePanel({
  categories = ['일반', '안내', '업데이트'],
  onSubmitWrite,
  onNavigateScreen,
  listHref,
}: Pick<NoticeProps, 'categories' | 'onSubmitWrite' | 'onNavigateScreen' | 'listHref'>) {
  const selectable = categories.filter((c) => c !== '전체')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(selectable[0] ?? '안내')
  const [author, setAuthor] = useState('관리자')
  const [pinned, setPinned] = useState(false)
  const [secret, setSecret] = useState(false)
  const [body, setBody] = useState('')
  const [attachments, setAttachments] = useState<NoticeAttachmentItem[]>([])
  const [error, setError] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setError('제목을 입력해 주세요.')
      return
    }
    if (!body.trim()) {
      setError('본문 내용을 입력해 주세요.')
      return
    }
    setError('')
    onSubmitWrite?.({
      title: title.trim(),
      category,
      pinned,
      secret,
      author: author.trim() || '관리자',
      body: body.trim(),
      attachments,
    })
  }

  return (
    <form className="tnt-write-form" onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="tnt-error" role="alert">
          {error}
        </div>
      )}

      <div className="tnt-field-row">
        <label className="tnt-field">
          <span className="tnt-field-label">분류</span>
          <select
            className="tnt-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {(selectable.length > 0 ? selectable : ['공지']).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="tnt-field">
          <span className="tnt-field-label">작성자</span>
          <input
            type="text"
            className="tnt-input"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            maxLength={30}
          />
        </label>
      </div>

      <label className="tnt-field">
        <span className="tnt-field-label">제목</span>
        <input
          type="text"
          className="tnt-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="공지 제목을 입력하세요"
          maxLength={120}
          required
        />
      </label>

      <div className="tnt-checks">
        <label className="tnt-check">
          <input
            type="checkbox"
            checked={pinned}
            onChange={(e) => setPinned(e.target.checked)}
          />
          <span>상단 고정 공지</span>
        </label>
        <label className="tnt-check">
          <input
            type="checkbox"
            checked={secret}
            onChange={(e) => setSecret(e.target.checked)}
          />
          <span>비밀글로 등록</span>
        </label>
      </div>

      <label className="tnt-field">
        <span className="tnt-field-label">본문 (빈 줄로 문단 구분)</span>
        <textarea
          className="tnt-textarea"
          rows={7}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="안내할 내용을 입력하세요"
          required
        />
      </label>

      <div className="tnt-field">
        <span className="tnt-field-label">첨부파일 (선택)</span>
        <input
          type="file"
          className="tnt-input"
          multiple
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []).map((f) => ({
              name: f.name,
              size: `${Math.max(1, Math.round(f.size / 1024))}KB`,
            }))
            if (files.length > 0) setAttachments((prev) => [...prev, ...files])
          }}
        />
        {attachments.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            {attachments.map((f, i) => (
              <span key={i} className="tnt-badge">
                {f.name} ({f.size})
                <button
                  type="button"
                  style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 0 }}
                  aria-label={`${f.name} 제거`}
                  onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="tnt-write-actions">
        {listHref && !onNavigateScreen ? (
          <a href={listHref} className="tnt-btn">
            취소
          </a>
        ) : (
          <button type="button" className="tnt-btn" onClick={() => onNavigateScreen?.('list')}>
            취소
          </button>
        )}
        <button type="submit" className="tnt-btn tnt-btn--primary">
          등록하기
        </button>
      </div>
    </form>
  )
}

function postLinkProps(
  item: NoticePostItem,
  itemHref?: (id: string) => string,
  onSelectPost?: (id: string) => void
) {
  return {
    href: itemHref ? itemHref(item.id) : `#post-${item.id}`,
    onClick: (e: React.MouseEvent) => {
      if (onSelectPost) {
        e.preventDefault()
        onSelectPost(item.id)
      }
    },
  }
}

function NoticeShell({
  variantClass,
  heading = '공지사항',
  subheading,
  screen = 'list',
  props,
  listContent,
}: {
  variantClass: string
  heading?: string
  subheading?: string
  screen?: NoticeScreen
  props: NoticeProps
  listContent: React.ReactNode
}) {
  return (
    <section className={`tnt-root ${variantClass} ${props.className ?? ''}`.trim()} aria-label={heading}>
      <div className="tnt-inner">
        <div className="tnt-head">
          <div>
            <h2 className="tnt-title">{heading}</h2>
            {subheading && <p className="tnt-sub">{subheading}</p>}
          </div>
          {screen !== 'list' && (
            <button
              type="button"
              className="tnt-btn tnt-btn--sm"
              onClick={() => props.onNavigateScreen?.('list')}
            >
              목록 보기
            </button>
          )}
        </div>

        {screen === 'list' && listContent}
        {screen === 'view' && <NoticeDetailPanel {...props} />}
        {screen === 'write' && <NoticeWritePanel {...props} />}
      </div>
    </section>
  )
}

/** 01. 클린 모던 핀테크 리스트형 (토스 공지사항) */
export function CleanFintechNotice(props: NoticeProps) {
  const { items, showDate = true, showPinBadge = true, keyword, emptyText = '등록된 공지사항이 없습니다.' } = props
  return (
    <NoticeShell
      variantClass="tnt-v1"
      heading={props.heading ?? '공지사항'}
      subheading={props.subheading}
      screen={props.screen}
      props={props}
      listContent={
        <>
          <NoticeToolbar {...props} />
          {items.length === 0 ? (
            <div className="tnt-empty">{keyword ? '검색 결과가 없습니다.' : emptyText}</div>
          ) : (
            <ul className="tnt-v1-list">
              {items.map((item) => (
                <li key={item.id}>
                  <a className="tnt-v1-row" {...postLinkProps(item, props.itemHref, props.onSelectPost)}>
                    <div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                        <NoticePostBadges item={item} showPinBadge={showPinBadge} />
                      </div>
                      <span className="tnt-v1-row-title">{item.title}</span>
                      {showDate && <time className="tnt-v1-row-date">{item.date}</time>}
                    </div>
                    <ChevronRight size={17} aria-hidden="true" style={{ opacity: 0.45, flexShrink: 0 }} />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {props.showPagination !== false && <NoticePagination {...props} />}
        </>
      }
    />
  )
}

/** 02. 카드 그리드·필터 칩형 (카카오 뉴스 아카이브) */
export function CardArchiveNotice(props: NoticeProps) {
  const {
    items,
    categories = ['전체', '보도자료', '서비스 안내', '업데이트'],
    activeCategory = '전체',
    onCategoryChange,
    showDate = true,
    showPinBadge = true,
    keyword,
    emptyText = '등록된 소식이 없습니다.',
  } = props

  return (
    <NoticeShell
      variantClass="tnt-v2"
      heading={props.heading ?? '새소식 아카이브'}
      subheading={props.subheading}
      screen={props.screen}
      props={props}
      listContent={
        <>
          <div style={{ marginBottom: 16 }}>
            <div className="tnt-tabs" role="group" aria-label="분류 필터">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="tnt-tab"
                  aria-pressed={activeCategory === cat}
                  onClick={() => onCategoryChange?.(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <NoticeToolbar {...props} />
          {items.length === 0 ? (
            <div className="tnt-empty">{keyword ? '검색 결과가 없습니다.' : emptyText}</div>
          ) : (
            <div className="tnt-v2-grid">
              {items.map((item) => (
                <a
                  key={item.id}
                  className="tnt-v2-card"
                  {...postLinkProps(item, props.itemHref, props.onSelectPost)}
                >
                  <div>
                    <div className="tnt-v2-card-top">
                      <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
                        <NoticePostBadges item={item} showPinBadge={showPinBadge} />
                      </span>
                      {showDate && <time>{item.date}</time>}
                    </div>
                    <h3 className="tnt-v2-card-title">{item.title}</h3>
                    <p className="tnt-v2-card-sum">{item.summary || item.body[0] || ''}</p>
                  </div>
                </a>
              ))}
            </div>
          )}
          {props.showPagination !== false && <NoticePagination {...props} />}
        </>
      }
    />
  )
}

/** 03. 좌측 분류 사이드바 + 라인 리스트형 (사쿠라이 치과) */
export function ClinicSidebarNotice(props: NoticeProps) {
  const {
    items,
    categories = ['전체', '진료 안내', '휴진 공지', '병원 소식'],
    activeCategory = '전체',
    onCategoryChange,
    showDate = true,
    showPinBadge = true,
    keyword,
    emptyText = '안내 사항이 없습니다.',
  } = props

  return (
    <NoticeShell
      variantClass="tnt-v3"
      heading={props.heading ?? '원내 공지'}
      subheading={props.subheading}
      screen={props.screen}
      props={props}
      listContent={
        <>
          <NoticeToolbar {...props} />
          <div className="tnt-v3-layout">
            <aside className="tnt-v3-side" aria-label="공지 분류">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="tnt-v3-side-btn"
                  aria-pressed={activeCategory === cat}
                  onClick={() => onCategoryChange?.(cat)}
                >
                  <span>{cat}</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              ))}
            </aside>
            <div>
              {items.length === 0 ? (
                <div className="tnt-empty">{keyword ? '검색 결과가 없습니다.' : emptyText}</div>
              ) : (
                items.map((item) => (
                  <a
                    key={item.id}
                    className="tnt-v3-row"
                    {...postLinkProps(item, props.itemHref, props.onSelectPost)}
                  >
                    {showDate ? <time style={{ fontSize: 13, color: 'var(--tnt-muted)' }}>{item.date}</time> : <span />}
                    <span>
                      <NoticePostBadges item={item} showPinBadge={showPinBadge} />
                    </span>
                    <span style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{item.title}</span>
                    <ArrowRight size={15} aria-hidden="true" style={{ opacity: 0.6 }} />
                  </a>
                ))
              )}
              {props.showPagination !== false && <NoticePagination {...props} />}
            </div>
          </div>
        </>
      }
    />
  )
}

/** 04. 다크 타임라인·릴리스 피드형 (Linear Changelog) */
export function DarkTimelineNotice(props: NoticeProps) {
  const {
    items,
    categories = ['전체', '업데이트', '점검', '공지'],
    activeCategory = '전체',
    onCategoryChange,
    showDate = true,
    showPinBadge = true,
    keyword,
    emptyText = '업데이트 내역이 없습니다.',
  } = props

  return (
    <NoticeShell
      variantClass="tnt-v4"
      heading={props.heading ?? '릴리스 & 공지'}
      subheading={props.subheading}
      screen={props.screen}
      props={props}
      listContent={
        <>
          <div style={{ marginBottom: 14 }}>
            <div className="tnt-tabs" role="group" aria-label="릴리스 분류">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="tnt-tab"
                  aria-pressed={activeCategory === cat}
                  onClick={() => onCategoryChange?.(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <NoticeToolbar {...props} />
          {items.length === 0 ? (
            <div className="tnt-empty">{keyword ? '검색 결과가 없습니다.' : emptyText}</div>
          ) : (
            <div>
              {items.map((item) => (
                <div className="tnt-v4-item" key={item.id}>
                  <div className="tnt-v4-date">
                    <span className="tnt-v4-dot" aria-hidden="true" />
                    {showDate && <time>{item.date}</time>}
                  </div>
                  <a className="tnt-v4-link" {...postLinkProps(item, props.itemHref, props.onSelectPost)}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                      <NoticePostBadges item={item} showPinBadge={showPinBadge} />
                    </div>
                    <h3 style={{ margin: '0 0 8px', fontSize: 19, fontWeight: 700, transition: 'color 0.16s ease' }}>
                      {item.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, color: 'var(--tnt-muted)' }}>
                      {item.summary || item.body[0] || ''}
                    </p>
                  </a>
                </div>
              ))}
            </div>
          )}
          {props.showPagination !== false && <NoticePagination {...props} />}
        </>
      }
    />
  )
}

/** 05. 뉴스룸 피처드·아카이브형 (Stripe Newsroom) */
export function NewsroomArchiveNotice(props: NoticeProps) {
  const { items, showDate = true, showPinBadge = true, keyword, emptyText = '등록된 보도자료가 없습니다.' } = props
  const featured = items[0]
  const rest = items.slice(1)

  return (
    <NoticeShell
      variantClass="tnt-v5"
      heading={props.heading ?? '뉴스룸'}
      subheading={props.subheading}
      screen={props.screen}
      props={props}
      listContent={
        <>
          <NoticeToolbar {...props} />
          {items.length === 0 ? (
            <div className="tnt-empty">{keyword ? '검색 결과가 없습니다.' : emptyText}</div>
          ) : (
            <>
              {featured && (
                <a className="tnt-v5-featured" {...postLinkProps(featured, props.itemHref, props.onSelectPost)}>
                  <div>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                      <NoticePostBadges item={featured} showPinBadge={showPinBadge} />
                    </div>
                    <h3 style={{ margin: '0 0 10px', fontSize: 'clamp(20px, 2.2cqi, 26px)', lineHeight: 1.32 }}>
                      {featured.title}
                    </h3>
                    <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--tnt-muted)' }}>
                      {featured.summary || featured.body[0] || ''}
                    </p>
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--tnt-accent)' }}>
                      자세히 읽기 ›
                    </span>
                  </div>
                  <div className="tnt-v5-featured-box">
                    <div style={{ opacity: 0.78, fontSize: 12, marginBottom: 6 }}>FEATURED NOTICE</div>
                    <div>{featured.date}</div>
                  </div>
                </a>
              )}
              {rest.length > 0 && (
                <div className="tnt-v5-grid">
                  {rest.map((item) => (
                    <a
                      key={item.id}
                      className="tnt-v5-row"
                      {...postLinkProps(item, props.itemHref, props.onSelectPost)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                        <span style={{ display: 'inline-flex', gap: 5 }}>
                          <NoticePostBadges item={item} showPinBadge={showPinBadge} />
                        </span>
                        {showDate && <time style={{ fontSize: 12.5, color: 'var(--tnt-muted)' }}>{item.date}</time>}
                      </div>
                      <strong style={{ fontSize: 16, lineHeight: 1.4 }}>{item.title}</strong>
                      <span style={{ fontSize: 13.5, color: 'var(--tnt-muted)' }}>
                        {item.summary || item.body[0] || ''}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
          {props.showPagination !== false && <NoticePagination {...props} />}
        </>
      }
    />
  )
}

/** 06. 라임 필 탭 + 3열 보도자료·공지 카드 그리드형 (웰스바이오 미디어룸) */
export function BioPressNotice(props: NoticeProps) {
  const {
    items,
    categories = ['전체', '보도자료', '회사소식', '자료실'],
    activeCategory = '전체',
    onCategoryChange,
    showDate = true,
    showPinBadge = true,
    keyword,
    emptyText = '등록된 자료가 없습니다.',
  } = props

  return (
    <NoticeShell
      variantClass="tnt-v6"
      heading={props.heading ?? '보도자료'}
      subheading={props.subheading}
      screen={props.screen}
      props={props}
      listContent={
        <>
          <div style={{ marginBottom: 16 }}>
            <div className="tnt-tabs" role="group" aria-label="미디어 분류">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="tnt-tab"
                  aria-pressed={activeCategory === cat}
                  onClick={() => onCategoryChange?.(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <NoticeToolbar {...props} />
          {items.length === 0 ? (
            <div className="tnt-empty">{keyword ? '검색 결과가 없습니다.' : emptyText}</div>
          ) : (
            <div className="tnt-v6-grid">
              {items.map((item) => (
                <a
                  key={item.id}
                  className="tnt-v6-card"
                  {...postLinkProps(item, props.itemHref, props.onSelectPost)}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                      <span style={{ display: 'inline-flex', gap: 5 }}>
                        <NoticePostBadges item={item} showPinBadge={showPinBadge} />
                      </span>
                      {showDate && <time style={{ fontSize: 12.5, color: 'var(--tnt-muted)' }}>{item.date}</time>}
                    </div>
                    <h3 style={{ margin: '0 0 8px', fontSize: 17, lineHeight: 1.4 }}>{item.title}</h3>
                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--tnt-muted)', lineHeight: 1.6 }}>
                      {item.summary || item.body[0] || ''}
                    </p>
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    원문 보기 <ChevronRight size={14} aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          )}
          {props.showPagination !== false && <NoticePagination {...props} />}
        </>
      }
    />
  )
}

export const noticeVariants = [
  CleanFintechNotice,
  CardArchiveNotice,
  ClinicSidebarNotice,
  DarkTimelineNotice,
  NewsroomArchiveNotice,
  BioPressNotice,
] as const

export function Notice({ variant, ...props }: NoticeProps & { variant: NoticeId }) {
  const index = noticeIds.indexOf(variant)
  const Component = noticeVariants[index >= 0 ? index : 0]
  return <Component {...props} />
}
