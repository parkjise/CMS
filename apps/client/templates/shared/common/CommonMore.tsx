import type { CodeSectionProps } from '../contracts'
import { blockParts } from '../blockParts'
import { Heading, SAFE_LINK } from './CommonParts'
import { type Item, isTrue, keyOf, str } from './CommonList'

/**
 * 공통 블록 3차 (T-358, 전환 기획서 4.3) — 표 · 지도 · 문의 폼 · 조직도 · 직원 소개.
 *
 * 표는 행 · 열을, 조직도는 계층(맨 위 → 부서)을 그대로 그린다 — 보존할 수 없는 모양은 받지 않는다.
 * 칸 이름은 콘텐츠 연결 위젯과 같다 (백엔드 data_binding.COMMON_WIDGETS).
 */

/** 표 열 수 상한 — 백엔드 data_binding.TABLE_COLUMNS 와 같게 */
export const TABLE_COLUMNS = 6

export const CommonTable = (props: CodeSectionProps) => {
  const { list, item, s } = blockParts(props, 'common-table')
  const columns = list<Item>('columns').slice(0, TABLE_COLUMNS)
  const rows = list<Item>('rows')
  const keys = columns.map((_, i) => `c${i + 1}`)
  const name = s('title') || '표'
  const caption = s('caption')
  return (
    <>
      <Heading {...props} />
      {/* 작은 화면에서는 표 안에서만 가로로 밀어 본다 — 키보드로도 (tabIndex) */}
      <div
        className="cb-table-wrap"
        role="region"
        aria-label={`${name} (가로로 밀어 보기)`}
        tabIndex={0}
      >
        <table className="cb-table" aria-label={caption ? undefined : name}>
          {caption && <caption className="cb-table__caption">{caption}</caption>}
          {columns.length > 0 && (
            <thead>
              <tr>
                {columns.map((col, i) => (
                  <th scope="col" key={keyOf(col, i)}>
                    {item('columns', i, 'label', 'span', undefined, `${i + 1}번 열 이름`, {
                      maxLength: 40,
                    })}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((row, r) => (
              <tr
                className={isTrue(row, 'highlight') ? 'is-highlight' : undefined}
                key={keyOf(row, r)}
              >
                {keys.map((key, c) => {
                  const cell = item('rows', r, key, 'span', undefined, `${r + 1}행 ${c + 1}열`, {
                    maxLength: 200,
                    multiline: true,
                  })
                  return c === 0 ? (
                    <th scope="row" key={key}>
                      {cell}
                    </th>
                  ) : (
                    <td key={key}>{cell}</td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** 지도 퍼가기 주소 — 카카오 · 네이버 · 구글 지도만 (다른 주소는 그리지 않는다) */
export const MAP_EMBED =
  /^https:\/\/(map\.kakao\.com|(m\.)?map\.naver\.com|www\.google\.com\/maps|maps\.google\.com)(\/|\?|$)/i

const MapLink = ({ url, label }: { url: string; label: string }) =>
  SAFE_LINK.test(url) ? (
    <a className="cb-item-link" href={url} target="_blank" rel="noopener noreferrer">
      {label}
      <span className="cb-sr-only"> (새 창)</span>
    </a>
  ) : null

export const CommonMap = (props: CodeSectionProps) => {
  const { s, text } = blockParts(props, 'common-map')
  const mapUrl = s('map_embed_url')
  const phone = s('phone')
  return (
    <>
      <Heading {...props} />
      <div className="cb-map">
        {MAP_EMBED.test(mapUrl) ? (
          <div className="cb-map__frame">
            <iframe
              src={mapUrl}
              title={`${s('title') || '위치'} 지도`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        ) : (
          props.editable && (
            <p className="cb-map__empty">
              지도 퍼가기 주소(카카오 · 네이버 · 구글 지도)를 넣으면 여기에 지도가 보여요.
            </p>
          )
        )}
        <div className="cb-map__info">
          {(s('address') || props.editable) && (
            <address className="cb-map__address">
              {text('address', 'span', undefined, { maxLength: 200 })}
            </address>
          )}
          {phone && (
            <a className="cb-map__phone" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>
              {phone}
            </a>
          )}
          {text('description', 'p', 'cb-map__desc cb-pre-line', {
            maxLength: 600,
            multiline: true,
          })}
          <p className="cb-map__links">
            <MapLink url={s('kakao_url')} label="카카오맵에서 보기" />
            <MapLink url={s('naver_url')} label="네이버 지도에서 보기" />
          </p>
        </div>
      </div>
    </>
  )
}

/** 조직도 — 맨 위 칸 + 부서 칸, 목록 속 목록으로 계층을 그대로 (다이나 corp-org 와 같은 모양) */
export const CommonOrg = (props: CodeSectionProps) => {
  const { list, item, text } = blockParts(props, 'common-org')
  const branches = list<Item>('branches')
  return (
    <>
      <Heading {...props} />
      <ul className="cb-org" role="list">
        <li className="cb-org__root">
          <div className="cb-org__node cb-org__node--root">
            {text('root_label', 'span', 'cb-org__label', { maxLength: 30 })}
            {text('root_title', 'h3', 'cb-org__title', { maxLength: 40 })}
            {text('root_text', 'p', 'cb-org__text', { maxLength: 120 })}
          </div>
          {branches.length > 0 && (
            <ul className="cb-org__branches" role="list">
              {branches.map((branch, i) => (
                <li
                  className={`cb-org__node${isTrue(branch, 'highlight') ? ' is-highlight' : ''}`}
                  key={keyOf(branch, i)}
                >
                  {item('branches', i, 'title', 'h4', 'cb-org__title', `${i + 1}번 부서`, {
                    maxLength: 40,
                  })}
                  {(str(branch, 'text') || props.editable) &&
                    item(
                      'branches',
                      i,
                      'text',
                      'p',
                      'cb-org__text cb-pre-line',
                      `${i + 1}번 설명`,
                      {
                        maxLength: 200,
                        multiline: true,
                      }
                    )}
                </li>
              ))}
            </ul>
          )}
        </li>
      </ul>
    </>
  )
}

/** 직원 소개 — 사진 · 직책 · 이름 · 전문 분야 · 소개 (루마 의료진과 같은 종류로 연결) */
export const CommonTeam = (props: CodeSectionProps) => {
  const { list, item, itemImage } = blockParts(props, 'common-team')
  const members = list<Item>('members')
  return (
    <>
      <Heading {...props} />
      <ul className="cb-grid cb-team" role="list">
        {members.map((member, i) => (
          <li className="cb-team__member" key={keyOf(member, i)}>
            {(str(member, 'image_url') || props.editable) && (
              <div className="cb-team__photo">
                {itemImage(
                  'members',
                  i,
                  'cb-team__image',
                  '(max-width: 768px) 50vw, 25vw',
                  str(member, 'image_alt') || str(member, 'name'),
                  `${i + 1}번 사진`
                )}
              </div>
            )}
            {item('members', i, 'role', 'p', 'cb-team__role', `${i + 1}번 직책`, { maxLength: 40 })}
            {item('members', i, 'name', 'h3', 'cb-team__name', `${i + 1}번 이름`, {
              maxLength: 40,
            })}
            {(str(member, 'field') || props.editable) &&
              item('members', i, 'field', 'p', 'cb-team__field', `${i + 1}번 전문 분야`, {
                maxLength: 80,
              })}
            {(str(member, 'description') || props.editable) &&
              item(
                'members',
                i,
                'description',
                'p',
                'cb-team__desc cb-pre-line',
                `${i + 1}번 소개`,
                {
                  maxLength: 400,
                  multiline: true,
                }
              )}
          </li>
        ))}
      </ul>
    </>
  )
}
