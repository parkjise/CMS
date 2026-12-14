import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { EditSwitch } from '../EditSwitch'

interface Profile {
  image_url?: string
  caption?: string
  role?: string
  name?: string
  suffix?: string
  quote?: string
  description?: string
  career_title?: string
  career?: string
  fields?: string
}

interface Props extends CodeSectionProps {
  reservationHref: string
}

/**
 * 의료진 소개 — 목업 sub/dental-doctors.html 프로필 (T-318b, CONTENT_BLOCK doctor-profiles)
 * 목업은 한 명, 여기선 의료진마다 한 덩어리.
 * 설정 키: link_label · profiles [{ image_url, caption, role, name, suffix, quote, description,
 *          career_title, career(줄마다 한 항목), fields(쉼표로) }]
 */
export function DoctorProfiles({ reservationHref, ...props }: Props) {
  const { section, editable } = props
  const { s, list, text, item, itemImage } = blockParts(props, 'luma-doctor-profiles')
  const profiles = list<Profile>('profiles')
  return (
    <div data-section-root={section.id} className="luma-doctor-profiles">
      {profiles.map((p, i) => {
        const nameId = `luma-doctor-${section.id}-${i}`
        const lines = (value?: string, by: RegExp = /\n/) =>
          (value ?? '')
            .split(by)
            .map((v) => v.trim())
            .filter(Boolean)
        return (
          <section key={i} className="luma-container luma-doctor-profile" aria-labelledby={nameId}>
            <figure className="luma-doctor-profile__portrait">
              {itemImage('profiles', i, '', '(min-width: 1025px) 40vw, 90vw', `${p.name ?? ''} ${p.suffix ?? ''}`.trim(), `${i + 1}번 의료진 사진`)}
              {(p.caption || editable) && <figcaption>{item('profiles', i, 'caption', 'span', undefined, `${i + 1}번 사진 아래 글`, { maxLength: 60 })}</figcaption>}
            </figure>
            <div className="luma-doctor-profile__body">
              {item('profiles', i, 'role', 'p', 'luma-eyebrow', `${i + 1}번 직함`, { maxLength: 30 })}
              <h2 id={nameId}>
                {item('profiles', i, 'name', 'strong', 'luma-doctor-profile__name', `${i + 1}번 이름`, { maxLength: 20 })}{' '}
                {item('profiles', i, 'suffix', 'span', undefined, `${i + 1}번 이름 뒤 호칭`, { maxLength: 20 })}
              </h2>
              {item('profiles', i, 'quote', 'p', 'luma-doctor-profile__quote u-pre-line', `${i + 1}번 인사말`, { multiline: true, maxLength: 120 })}
              {item('profiles', i, 'description', 'p', 'luma-doctor-profile__desc', `${i + 1}번 소개`, { multiline: true, maxLength: 400 })}
              <div className="luma-doctor-profile__career">
                {item('profiles', i, 'career_title', 'h3', undefined, `${i + 1}번 약력 제목`, { maxLength: 30 })}
                <EditSwitch
                  editable={editable}
                  editing={item('profiles', i, 'career', 'p', undefined, `${i + 1}번 약력 (줄마다 한 항목)`, { multiline: true, maxLength: 800 })}
                  view={
                    <ul>
                      {lines(p.career).map((line, j) => (
                        <li key={j}>{line}</li>
                      ))}
                    </ul>
                  }
                />
              </div>
              <EditSwitch
                editable={editable}
                editing={item('profiles', i, 'fields', 'p', 'luma-doctor-profile__fields', `${i + 1}번 진료 분야 (쉼표로)`, { maxLength: 120 })}
                view={
                  lines(p.fields, /,/).length > 0 ? (
                    <div className="luma-doctor-profile__fields">
                      {lines(p.fields, /,/).map((f, j) => (
                        <span key={j}>{f}</span>
                      ))}
                    </div>
                  ) : null
                }
              />
              {s('link_label') && (
                <a href={reservationHref} className="luma-sub-text-link">
                  {text('link_label', 'span', undefined, { maxLength: 30 })} <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
