import { getJson } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { ImageEditButtons, TemplateImage } from '../../../shared/TemplateImage'
import { TemplateListText } from '../../../shared/TemplateListText'
import { blockLook, lookClass } from '../../../shared/looks'
import { dynaLooks } from '../../looks'

const LOOKS = dynaLooks.blocks.STATS

interface StatItem {
  number: string
  label: string
  icon_url?: string
}

/** 목업 배치(3번째가 세로로 긴 카드)는 카드가 정확히 5개일 때만 — 그 밖은 고른 격자 */
const BENTO_COUNT = 5

/**
 * 숫자 카드 — 목업 sections/data-sect.html (T-298)
 * 설정 키: eyebrow · title · description (인라인 편집) · stats [{ number, label, icon_url }]
 * 숫자 · 설명 · 아이콘은 편집 모드에서도, 카드 추가 · 순서는 관리자(AD-02)에서
 */
export function Stats({ section, editable }: CodeSectionProps) {
  const stats = getJson<StatItem[]>(section.settings, 'stats', [])
  const titleId = `data-sect-title-${section.id}`
  const look = blockLook(dynaLooks, section)
  // 목업 배치는 기본 모양에서만 — 다른 모양은 고른 격자 (칸 수 · 보일 개수가 먹도록)
  const bento = look === LOOKS.default && stats.length === BENTO_COUNT

  return (
    <section data-section-root={section.id} className={`data-sect${lookClass('data-sect', look, LOOKS)}`} aria-labelledby={titleId}>
      {look === 'photo' && (
        // 사진 바탕 (T-387b) — 고를 때 예시 사진, 지우면 '이미지 없음'
        <div className="data-sect__bg" data-style-media>
          <TemplateImage
            section={section}
            editable={editable}
            field="background_image_url"
            className="data-sect__bg-image"
            sizes="100vw"
            maxWidth={1920}
            alt=""
            loading="lazy"
            placeholder
          />
        </div>
      )}
      <div className="page-container data-sect__inner">
        <header className="section-head">
          <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="section-head__eyebrow" lang="en" maxLength={40} />
          <TemplateText
            section={section}
            editable={editable}
            field="title"
            as="h2"
            id={titleId}
            className="section-head__title"
            multiline
            maxLength={80}
          />
          <TemplateText
            section={section}
            editable={editable}
            field="description"
            as="p"
            className="section-head__desc"
            multiline
            maxLength={200}
          />
        </header>

        <ul
          data-style-grid={look === LOOKS.default ? undefined : ''}
          className={`data-sect__grid${bento ? ' data-sect__grid--bento' : ''}`}
        >
          {stats.map((stat, i) => (
            <li data-style-card className="data-sect__card" key={`${stat.number}-${i}`}>
              <div className="data-sect__text-box">
                <TemplateListText
                  section={section}
                  editable={editable}
                  field="stats"
                  index={i}
                  itemKey="number"
                  as="p"
                  className="data-sect__num"
                  maxLength={12}
                  label={`${i + 1}번 숫자`}
                />
                <TemplateListText
                  section={section}
                  editable={editable}
                  field="stats"
                  index={i}
                  itemKey="label"
                  as="h3"
                  className="data-sect__desc"
                  maxLength={60}
                  label={`${i + 1}번 설명`}
                />
              </div>
              {stat.icon_url && (
                <div data-style-media className="data-sect__media" aria-hidden="true">
                  <TemplateImage
                    section={section}
                    // 버튼은 카드 아래쪽에 따로 — 그림이 작아 버튼이 그림을 가린다
                    editable={false}
                    item={{ field: 'stats', index: i, key: 'icon_url' }}
                    className="data-sect__image"
                    sizes="(min-width: 1024px) 200px, 125px"
                    maxWidth={400}
                    alt=""
                    loading="lazy"
                  />
                </div>
              )}
              <ImageEditButtons
                section={section}
                editable={editable}
                item={{ field: 'stats', index: i, key: 'icon_url' }}
                label={`${i + 1}번 아이콘`}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
