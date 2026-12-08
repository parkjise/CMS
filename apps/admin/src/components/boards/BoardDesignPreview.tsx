import { useState } from 'react'
import { Image, Monitor, Smartphone, Tablet } from 'lucide-react'
import type { BoardDesign, BoardType } from '@cms/types'

interface BoardDesignPreviewProps {
  name: string
  type: BoardType
  design: BoardDesign
}

const SAMPLES = [
  '홈페이지 리뉴얼 오픈 안내',
  '새로운 서비스와 혜택을 소개합니다',
  '이용 안내 및 자주 묻는 질문',
  '함께 만드는 더 나은 경험',
]

/** Sample-only preview; no public content, requests or unsaved server writes. */
export function BoardDesignPreview({ name, type, design }: BoardDesignPreviewProps) {
  const [device, setDevice] = useState('pc')
  return (
    <section className="board-design-preview" aria-label="게시판 디자인 미리보기">
      <div className="board-preview-toolbar">
        <strong>사이트 미리보기</strong>
        <div className="board-preview-devices">
          {[
            { value: 'pc', label: 'PC', Icon: Monitor },
            { value: 'tablet', label: '태블릿', Icon: Tablet },
            { value: 'mobile', label: '모바일', Icon: Smartphone },
          ].map(({ value, label, Icon }) => (
            <button
              type="button"
              key={value}
              className={device === value ? 'is-active' : ''}
              aria-label={`${label} 미리보기`}
              aria-pressed={device === value}
              onClick={() => setDevice(value)}
            >
              <Icon size={16} aria-hidden />
            </button>
          ))}
        </div>
        <span>샘플 콘텐츠</span>
      </div>
      <div className={`board-preview-frame device-${device}`}>
        <div className="board-preview-browser">
          <span>● ● ●</span>
          <small>게시판 레이아웃 미리보기</small>
        </div>
        <div className="board-preview-hero">
          <small>BOARD</small>
          <h2>{name}</h2>
          <span>사이트의 다양한 소식을 확인해 보세요.</span>
        </div>
        <div className="board-preview-content">
          {type === 'FAQ' ? (
            SAMPLES.map((title, index) => (
              <details
                key={`${title}:${design.faq_first_open}`}
                name={design.faq_single_open ? 'preview-faq' : undefined}
                open={index === 0 && design.faq_first_open ? true : undefined}
              >
                <summary>Q. {title}</summary>
                <p>자주 문의하시는 내용에 대한 답변이 표시됩니다.</p>
              </details>
            ))
          ) : type === 'LIST' ? (
            SAMPLES.map((title, index) => (
              <div className="board-preview-list-row" key={title}>
                <span>
                  {index === 0 && <em>공지</em>}
                  {title}
                </span>
                {design.show_date && <time>2026.11.11</time>}
              </div>
            ))
          ) : (
            <div
              className={`board-preview-tiles columns-${device === 'mobile' ? 1 : device === 'tablet' ? 2 : design.columns}`}
            >
              {SAMPLES.map((title) => (
                <article key={title}>
                  {(type === 'GALLERY' || design.show_image) && (
                    <div
                      className={`board-preview-image ratio-${design.image_ratio.replace(':', '-')}`}
                    >
                      <Image size={28} aria-hidden />
                      <span>대표 이미지</span>
                    </div>
                  )}
                  <div className="board-preview-tile-text">
                    <strong>{title}</strong>
                    {type === 'CARD' && design.show_summary && (
                      <p>게시글의 요약 내용이 이곳에 표시됩니다.</p>
                    )}
                    {design.show_date && <time>2026.11.11</time>}
                  </div>
                </article>
              ))}
            </div>
          )}
          <div className="board-preview-pagination">
            ‹ <strong>1</strong> 2 3 ›
          </div>
        </div>
      </div>
      <p className="board-preview-caption">
        샘플 레이아웃입니다. 실제 사이트는 적용된 템플릿에 따라 다르게 표시될 수 있습니다.
      </p>
    </section>
  )
}
