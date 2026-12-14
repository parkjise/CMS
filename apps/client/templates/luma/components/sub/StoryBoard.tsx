import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { BoardFilter, type BoardEntry } from './BoardFilter'

export interface Story {
  id?: string
  category?: string
  title?: string
  image_url?: string
  image_alt?: string
  /** 쉼표로 나눈 태그 (# 없이) */
  tags?: string
  /** YYYY-MM-DD */
  date?: string
  /** 상세 본문 — 빈 줄로 문단 */
  body?: string
}

interface StoryBoardProps extends CodeSectionProps {
  /** reviews — 치료사례 · 후기 카드, media — 미디어룸 카드 */
  variant: 'reviews' | 'media'
  /** 상세 주소 — 페이지의 /{id} */
  detailHref: (id: string) => string
  /** 목록 주소 */
  listHref: string
  /** 상세 주소로 들어왔을 때의 글 id */
  detailId?: string
}

const dotDate = (date = '') => date.replaceAll('-', '. ')
const tagsOf = (tags = '') =>
  tags
    .split(',')
    .map((t) => t.trim().replace(/^#/, ''))
    .filter(Boolean)
const storyId = (story: Story, i: number) => story.id || String(i + 1)

/**
 * 카드 게시판 — 목업 sub/dental-cases · review · media (+ -view) (T-318d, CONTENT_BLOCK story-board)
 * 설정 키: variant · filter_label · search_label · notice · meta_label · card_label · note · post_note ·
 *   back_label · page_size · posts [{ id, category, title, image_url, image_alt, tags, date, body }]
 * 분류 버튼은 글의 분류에서 순서대로 뽑는다. 상세 주소(/{페이지}/{id})면 그 글을 보여 준다.
 */
export function StoryBoard(props: StoryBoardProps) {
  const { section, editable, variant, detailHref, listHref, detailId } = props
  const { s, list, text, item, itemImage, id } = blockParts(props, `luma-story-${variant}`)
  const posts = list<Story>('posts')
  const block = variant === 'media' ? 'luma-media-room' : 'luma-reviews'

  if (detailId !== undefined) {
    const index = posts.findIndex((p, i) => storyId(p, i) === detailId)
    const post = posts[index]
    return (
      <section data-section-root={section.id} className="luma-post luma-container" aria-labelledby={id}>
        <header className="luma-post__head">
          <p className="luma-eyebrow">{s('post_eyebrow') || s('eyebrow')}</p>
          <h1 id={id}>{post ? post.title : '게시물을 찾을 수 없습니다.'}</h1>
          {post?.date && <time dateTime={post.date}>{dotDate(post.date)}</time>}
        </header>
        <div className="luma-post__content">
          {post ? (
            <>
              {post.image_url && itemImage('posts', index, 'luma-post__image', '(min-width: 1025px) 900px, 100vw', post.title ?? '', '글 사진')}
              {(post.body ?? '')
                .split(/\n\s*\n/)
                .map((p) => p.trim())
                .filter(Boolean)
                .map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              {(s('post_note') || editable) && text('post_note', 'p', 'luma-community-note', { maxLength: 160 })}
            </>
          ) : (
            <p>목록에서 다른 게시물을 확인해 주세요.</p>
          )}
        </div>
        <a className="luma-post__back" href={listHref}>
          {s('back_label') || '목록으로'} <span aria-hidden="true">→</span>
        </a>
      </section>
    )
  }

  const categories = [...new Set(posts.map((p) => p.category?.trim() ?? '').filter(Boolean))]
  const entries: BoardEntry[] = posts.map((post, i) => {
    const tags = tagsOf(post.tags)
    const href = detailHref(storyId(post, i))
    const node =
      variant === 'media' ? (
        <a className={`${block}__card`} href={href}>
          <div className={`${block}__image`}>
            {itemImage('posts', i, '', '(min-width: 1025px) 33vw, 100vw', post.image_alt ?? '', `${i + 1}번 사진`)}
            {post.category && <span className={`${block}__badge`}>{post.category}</span>}
            <span className={`${block}__open`} aria-hidden="true">
              ↗
            </span>
          </div>
          <div className={`${block}__body`}>
            {(s('card_label') || editable) && text('card_label', 'p', `${block}__label`, { maxLength: 30 })}
            {item('posts', i, 'title', 'h3', undefined, `${i + 1}번 제목`, { maxLength: 80 })}
            {post.date && <time dateTime={post.date}>{dotDate(post.date)}</time>}
          </div>
        </a>
      ) : (
        <a className={`${block}__card`} href={href}>
          <div className={`${block}__image`}>
            {itemImage('posts', i, '', '(min-width: 1025px) 33vw, 100vw', post.image_alt ?? '', `${i + 1}번 그림`)}
            {s('sample_badge') && <span className={`${block}__sample`}>{s('sample_badge')}</span>}
          </div>
          <div className={`${block}__body`}>
            <p className={`${block}__category`}>
              {post.category} <span aria-hidden="true">↗</span>
            </p>
            {item('posts', i, 'title', 'h3', undefined, `${i + 1}번 제목`, { maxLength: 80 })}
            {tags.length > 0 && (
              <div className={`${block}__tags`}>
                {tags.map((t) => (
                  <span key={t}>#{t}</span>
                ))}
              </div>
            )}
            <p className={`${block}__meta`}>
              {s('meta_label')}
              {s('meta_label') && post.date && <span aria-hidden="true"> · </span>}
              {dotDate(post.date)}
            </p>
          </div>
        </a>
      )
    return {
      category: post.category?.trim() ?? '',
      search: [post.category, post.title, ...tags].join(' '),
      node,
    }
  })

  return (
    <section data-section-root={section.id} className={`${block} luma-container`} aria-label={s('list_label') || undefined}>
      <BoardFilter
        editable={editable}
        block={block}
        entries={entries}
        categories={categories}
        filterLabel={s('filter_label') || '분류'}
        searchLabel={s('search_label') || '검색'}
        pageSize={Number(s('page_size')) || (variant === 'media' ? 9 : 6)}
        notice={s('notice') || editable ? text('notice', 'p', `${block}__notice`, { maxLength: 200 }) : undefined}
        note={s('note') || editable ? text('note', 'p', 'luma-community-note', { maxLength: 200 }) : undefined}
      />
    </section>
  )
}
