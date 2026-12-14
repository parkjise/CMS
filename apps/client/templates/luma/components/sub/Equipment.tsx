import { Fragment } from 'react'
import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { EquipmentTabs } from './EquipmentTabs'

interface Machine {
  group?: string
  image_url?: string
  category?: string
  name?: string
  description?: string
  purpose?: string
}

/**
 * 디지털 장비 — 목업 sub/dental-equipment.html (T-318b, CONTENT_BLOCK equipment)
 * 설정 키: image_url · image_alt · banner_label · banner_text · purpose_label ·
 *          machines [{ group, image_url, category, name, description, purpose }] · notes(줄마다 한 문단)
 * 분류 탭은 group 값으로 (처음 나온 순서). 장비 사진이 없으면 그림 자리 없이.
 */
export function Equipment(props: CodeSectionProps) {
  const { section, editable } = props
  const { s, list, text, item, itemImage, image, paras } = blockParts(props, 'luma-equipment')
  const machines = list<Machine>('machines')
  const groups = [...new Set(machines.map((m) => m.group?.trim() || '장비'))]
  const purposeLabel = s('purpose_label') || '활용 목적'
  const cards = groups.map((group) => {
    const numbered = machines.map((m, i) => ({ m, i })).filter(({ m }) => (m.group?.trim() || '장비') === group)
    return numbered.map(({ m, i }, n) => (
      <li className="luma-equipment__item" key={i}>
        <article className="luma-equipment-card">
          <div className="luma-equipment-card__visual">
            <span className="luma-equipment-card__number">{String(n + 1).padStart(2, '0')}</span>
            {(m.image_url || editable) && itemImage('machines', i, '', '(min-width: 1025px) 30vw, 90vw', `${m.name ?? ''} 그림`, `${i + 1}번 장비 그림`)}
          </div>
          <div className="luma-equipment-card__body">
            {item('machines', i, 'category', 'p', 'luma-equipment-card__category', `${i + 1}번 영문 분류`, { maxLength: 40 })}
            {item('machines', i, 'name', 'h3', 'luma-equipment-card__name', `${i + 1}번 장비 이름`, { maxLength: 40 })}
            {item('machines', i, 'description', 'p', 'luma-equipment-card__desc', `${i + 1}번 설명`, { multiline: true, maxLength: 300 })}
            {(m.purpose || editable) && (
              <p className="luma-equipment-card__purpose">
                <span>{purposeLabel}</span>
                {item('machines', i, 'purpose', 'span', undefined, `${i + 1}번 활용 목적`, { maxLength: 60 })}
              </p>
            )}
          </div>
        </article>
      </li>
    ))
  })
  return (
    <section data-section-root={section.id} className="luma-equipment" aria-label={s('banner_label') || '장비 안내'}>
      <div className="luma-container">
        {(s('image_url') || editable) && (
          <figure className="luma-equipment__banner">
            {image('image_url', '', '(min-width: 1320px) 1320px, 100vw', s('image_alt'))}
            <figcaption>
              {text('banner_label', 'span', undefined, { maxLength: 40 })}
              {text('banner_text', 'p', 'u-pre-line', { multiline: true, maxLength: 120 })}
            </figcaption>
          </figure>
        )}
        <div className="luma-equipment__catalog">
          <EquipmentTabs
            baseId={`luma-equipment-${section.id}`}
            tabs={groups.map((g, i) => ({ label: g, count: cards[i].length }))}
            panels={cards.map((list, i) => (
              <Fragment key={i}>
                <ul className="luma-equipment__grid">{list}</ul>
              </Fragment>
            ))}
            showAll={editable}
          />
          {(s('notes') || editable) && <div className="luma-equipment__notice">{paras('notes', undefined, 'line', 600)}</div>}
        </div>
      </div>
    </section>
  )
}
