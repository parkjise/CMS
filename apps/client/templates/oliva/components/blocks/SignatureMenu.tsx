import { getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateListText } from '../../../shared/TemplateListText'
import { ImageEditButtons, TemplateImage } from '../../../shared/TemplateImage'
import { ArrowIcon } from '../ArrowIcon'

interface Dish {
  image_url?: string
  name_it?: string
  name: string
  price?: string
  description?: string
}

interface Extra {
  group_it?: string
  group?: string
  name: string
  price?: string
}

/** 이어진 같은 묶음(group_it + group)끼리 모은다 — 관리자에서는 한 줄 목록으로 고친다 */
const groupExtras = (extras: Extra[]) => {
  const groups: { key: string; it: string; kr: string; items: { item: Extra; index: number }[] }[] = []
  extras.forEach((item, index) => {
    const key = `${item.group_it ?? ''}|${item.group ?? ''}`
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.items.push({ item, index })
    else groups.push({ key, it: item.group_it ?? '', kr: item.group ?? '', items: [{ item, index }] })
  })
  return groups
}

/**
 * 대표 메뉴 — 목업 sections/signature-menu.html (T-303, CONTENT_BLOCK menu-showcase)
 * 설정 키: eyebrow · title · button_label · button_url · dishes [{ image_url, name_it, name, price, description }] ·
 *          extras [{ group_it, group, name, price }] · notice
 * 가운데 카드는 목업처럼 아래로 내려 세로로 긴 사진 (3개일 때만)
 */
export function SignatureMenu({ section, editable }: CodeSectionProps) {
  const dishes = getJson<Dish[]>(section.settings, 'dishes', [])
  const extras = getJson<Extra[]>(section.settings, 'extras', [])
  const buttonUrl = getString(section.settings, 'button_url')
  const titleId = `oliva-menu-title-${section.id}`
  const moreId = `oliva-menu-more-${section.id}`
  const offset = dishes.length === 3

  return (
    <section data-section-root={section.id} className="oliva-menu" id="menu" aria-labelledby={titleId}>
      <div className="oliva-menu__inner">
        <div className="oliva-menu__header">
          <div className="oliva-menu__title-group">
            <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" lang="it" maxLength={40} />
            <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-menu__title" maxLength={60} />
          </div>
          {buttonUrl && (
            <a href={buttonUrl === '#menu-more' ? `#${moreId}` : buttonUrl} className="oliva-btn oliva-btn--outline">
              <TemplateText section={section} editable={editable} field="button_label" as="span" maxLength={20} />
              <ArrowIcon />
            </a>
          )}
        </div>

        <div className="oliva-menu__grid">
          {dishes.map((dish, i) => {
            const isOffset = offset && i === 1
            return (
              <article className={`oliva-dish-card${isOffset ? ' oliva-dish-card--offset' : ''}`} key={`${dish.name}-${i}`}>
                {dish.image_url && (
                  <div className={`oliva-dish-card__media${isOffset ? ' oliva-dish-card__media--tall' : ''}`}>
                    <TemplateImage
                      section={section}
                      editable={false}
                      item={{ field: 'dishes', index: i, key: 'image_url' }}
                      className="oliva-dish-card__img"
                      sizes="(min-width: 821px) 33vw, 100vw"
                      maxWidth={900}
                      alt={dish.name}
                      loading="lazy"
                    />
                  </div>
                )}
                <ImageEditButtons section={section} editable={editable} item={{ field: 'dishes', index: i, key: 'image_url' }} label={`${i + 1}번 요리 사진`} />
                <TemplateListText section={section} editable={editable} field="dishes" index={i} itemKey="name_it" as="p" className="oliva-dish-card__name-it" lang="it" maxLength={40} label={`${i + 1}번 요리 원어 이름`} />
                <div className="oliva-dish-card__row">
                  <TemplateListText section={section} editable={editable} field="dishes" index={i} itemKey="name" as="h3" className="oliva-dish-card__name-kr" maxLength={30} label={`${i + 1}번 요리 이름`} />
                  <TemplateListText section={section} editable={editable} field="dishes" index={i} itemKey="price" as="span" className="oliva-dish-card__price" maxLength={12} label={`${i + 1}번 요리 가격`} />
                </div>
                <TemplateListText section={section} editable={editable} field="dishes" index={i} itemKey="description" as="p" className="oliva-dish-card__desc" maxLength={60} label={`${i + 1}번 요리 설명`} />
              </article>
            )
          })}
        </div>

        {(extras.length > 0 || getString(section.settings, 'notice')) && (
          <div className="oliva-menu-more" id={moreId}>
            <div className="oliva-menu-more__divider" />
            <div className="oliva-menu-more__groups">
              {groupExtras(extras).map((group) => (
                <div className="oliva-menu-group" key={group.key}>
                  <div className="oliva-menu-group__header">
                    {group.it && <h3 className="oliva-menu-group__title-it" lang="it">{group.it}</h3>}
                    {group.kr && <span className="oliva-menu-group__title-kr">{group.kr}</span>}
                  </div>
                  <ul className="oliva-menu-group__list">
                    {group.items.map(({ item, index }) => (
                      <li className="oliva-menu-item" key={`${item.name}-${index}`}>
                        <TemplateListText section={section} editable={editable} field="extras" index={index} itemKey="name" as="span" className="oliva-menu-item__name" markClass="oliva-mark" maxLength={30} label={`${index + 1}번 메뉴 이름`} />
                        <TemplateListText section={section} editable={editable} field="extras" index={index} itemKey="price" as="span" className="oliva-menu-item__price" maxLength={12} label={`${index + 1}번 메뉴 가격`} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <TemplateText section={section} editable={editable} field="notice" as="p" className="oliva-menu-more__notice" maxLength={200} />
          </div>
        )}
      </div>
    </section>
  )
}
