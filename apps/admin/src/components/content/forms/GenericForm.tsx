import { useState } from 'react'
import { Input } from '@cms/ui'
import { FormField } from './FormField'
import { SaveBar } from './HeroBannerForm'
import { ImageUploadField } from './ImageUploadField'
import { LATEST_BOARD_KEY, LATEST_KEYS, POST_COUNT_KEY, latestSettings } from './latestBoard'
import { LatestBoardFields } from './LatestBoardFields'
import { ListField } from './ListField'
import { isImageKey, parseList } from './listValue'
import { getSetting, isRichSetting, strSetting } from './utils'
import type { SectionFormProps } from './types'
import { BASIC_SHAPE_KEYS, isBasicLayoutValue } from '@/lib/basicBlock'
import { fieldLabel } from '@/lib/fieldLabels'

// 게시판 샘플 글은 목록 편집기로 보여 주지 않는다 (실제 글은 문의 · 게시판 관리에서)
const RAW_LIST_TYPES = new Set(['BOARD', 'NOTICE_LATEST'])
// 게시판 섹션에서 고객이 고칠 칸이 아닌 것 — 샘플 글 · 게시판 종류 (T-139).
// 최신 글의 게시판 · 개수는 글자 칸이 아닌 선택 칸으로 따로 (T-185)
const HIDDEN_BOARD_KEYS = new Set(['items', 'sample_posts', 'board', ...LATEST_KEYS])
// 휴대폰 설정 탭(MobileSettingsForm)에서 스위치로 고치는 칸 — 글자 칸으로 보이지 않게 (T-328)
const MOBILE_KEYS = new Set(['mobile_hidden', 'mobile_image_url'])
// 항목마다 늘 보여 줄 칸 — 슬라이드별 휴대폰용 사진 (T-037-E).
// 목록이 비어 있어도 새 슬라이드가 같은 칸으로 만들어지게 전체 칸을 적는다
const EXTRA_ITEM_KEYS: Record<string, string[]> = {
  slides: ['image_url', 'mobile_image_url', 'title', 'copy_primary', 'copy_secondary', 'video_url'],
  // 새 위젯 (T-273) — 목록이 비어도 새 항목이 같은 칸으로
  cards: ['title', 'description', 'image_url', 'image_alt', 'link_url'],
  faq_items: ['question', 'answer'],
  // 숫자 섹션 (STATS, T-298)
  stats: ['number', 'label', 'icon_url'],
  // 레스토랑 템플릿 (oliva, T-303)
  hero_photos: ['image_url', 'alt', 'quote'],
  dishes: ['image_url', 'name_it', 'name', 'price', 'description'],
  extras: ['group_it', 'group', 'name', 'price'],
  principles: ['label', 'description'],
  wines: ['name_it', 'description', 'price'],
  service_times: ['label', 'value'],
  // 레스토랑 서브 페이지 (oliva, T-304)
  categories: ['label', 'href'],
  promises: ['name_it', 'title', 'description'],
  moments: ['image_url', 'title_it', 'meta', 'description'],
  carte_items: ['group_it', 'group', 'group_desc', 'name', 'price', 'description'],
  drinks: ['name', 'price', 'description'],
  guides: ['title', 'description'],
  materials: ['name_it', 'name', 'description'],
  seats: ['image_url', 'title', 'title_it', 'description'],
  scenes: ['image_url', 'name_it', 'name', 'description'],
  space_photos: ['image_url', 'title', 'description'],
  routes: ['icon', 'title', 'description', 'note'],
  checks: ['title', 'description'],
  steps: ['name_it', 'title', 'description'],
  faqs: ['question', 'answer'],
  // 병원형 템플릿 (luma, T-318a) — faqs 는 위 칸에 분류(category)가 더해진다
  infos: ['icon', 'title', 'status', 'sub', 'url'],
  figures: ['label', 'value', 'unit'],
  treatments: ['image_url', 'name', 'en', 'desc', 'url'],
  doctors: ['image_url', 'name', 'role', 'field', 'career', 'days'],
  spaces: ['image_url', 'tag', 'name', 'text'],
  youtube: ['image_url', 'title', 'date', 'url'],
  instagram: ['image_url', 'title', 'date', 'url'],
  hours_table: ['label', 'time', 'days', 'badges'],
  // 병원형 서브 페이지 (luma, T-318b) — spaces 는 위와 같음, 진료시간 페이지 시간표는 tag 를 쓴다
  values: ['label', 'title', 'text'],
  process_steps: ['title', 'text'],
  details: ['title', 'text'],
  profiles: ['image_url', 'caption', 'role', 'name', 'suffix', 'quote', 'description', 'career_title', 'career', 'fields'],
  machines: ['group', 'image_url', 'category', 'name', 'description', 'purpose'],
  // 병원형 진료 페이지 (luma, T-318c)
  points: ['title', 'text'],
  options: ['label', 'title', 'page'],
  treatment_steps: ['title', 'text'],
  // 치료사례 · 커뮤니티 카드 (luma, T-318d)
  posts: ['id', 'category', 'title', 'image_url', 'image_alt', 'tags', 'date', 'body'],
}

// 여러 줄로 고치는 글 칸
// care_items · topics — 줄마다 한 항목 (luma, T-318c · d)
const MULTILINE_KEYS = new Set(['body', 'description', 'text', 'paragraphs', 'note', 'notes', 'care_items', 'topics'])

/**
 * 매핑되지 않은 섹션 타입을 위한 fallback. 기존 settings를 그대로 편집.
 */
export function GenericForm({ section, isSaving, onSubmit }: SectionFormProps) {
  const isBoardSection = RAW_LIST_TYPES.has(section.section_type)
  const initial: Record<string, string> = Object.fromEntries(
    section.settings
      .filter((s) => !(isBoardSection && HIDDEN_BOARD_KEYS.has(s.field_key)))
      .filter((s) => !MOBILE_KEYS.has(s.field_key))
      // 기본 블록 모양 칸 · 배치 이름 (T-378c) — 디자인 › [모양] 에서 고른다
      .filter((s) => !BASIC_SHAPE_KEYS.has(s.field_key))
      .filter((s) => !(s.field_key === 'layout' && isBasicLayoutValue(s.field_value ?? '')))
      .map((s) => [s.field_key, getSetting(section.settings, s.field_key)])
  )
  const isNotice =
    section.section_type === 'NOTICE_LATEST' || getSetting(section.settings, 'board') === 'notice'
  const [values, setValues] = useState(initial)
  // 코드형 최신 공지 — 다른 게시판의 최신 글도 고를 수 있다 (T-185)
  const isLatest = section.section_type === 'NOTICE_LATEST'
  const [latest, setLatest] = useState({
    board: getSetting(section.settings, LATEST_BOARD_KEY),
    count: getSetting(section.settings, POST_COUNT_KEY),
  })

  // 목록 칸은 처음 값 기준으로 정한다 — 편집 중 잠깐 빈 목록이 돼도 편집기가 유지되게
  const [listKeys] = useState(
    () =>
      new Set(
        isBoardSection
          ? []
          : Object.entries(initial)
              .filter(([, v]) => parseList(v) !== null)
              .map(([k]) => k)
      )
  )

  // 여러 줄 칸도 처음 값 기준 — 샘플 제목처럼 줄바꿈이 든 글은 한 줄 칸이 줄을 지운다 (T-324).
  // 편집 중 줄바꿈을 지워도 칸이 바뀌지 않게
  const [multiline] = useState(
    () =>
      new Set(
        Object.entries(initial)
          .filter(([k, v]) => MULTILINE_KEYS.has(k) || v.includes('\n'))
          .map(([k]) => k)
      )
  )

  // 데이터 연결로 채우는 칸 (T-310) — 여기서 고쳐도 홈페이지는 연결 결과를 보여 줘 잠근다
  const bound = new Set(section.bound_keys ?? [])

  const handleSave = async () => {
    await onSubmit([
      ...Object.entries(values)
        .filter(([key]) => !bound.has(key))
        .map(([key, value]) =>
          // 목록 칸은 JSON 그대로 (T-037-E)
          listKeys.has(key)
            ? { field_key: key, field_value: value, value_type: 'JSON' as const }
            : strSetting(key, value)
        ),
      ...(isLatest ? latestSettings(latest) : []),
    ])
  }

  if (section.settings.length === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
          이 섹션은 아직 편집 가능한 항목이 없습니다.
        </div>
      </div>
    )
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        handleSave()
      }}
    >
      {isNotice && (
        <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-600">
          공지 글은{' '}
          <a href="/admin/boards" className="font-medium text-blue-600 underline">
            게시판 관리
          </a>
          에서 씁니다.
        </p>
      )}
      {isLatest && (
        <LatestBoardFields
          value={latest}
          onChange={setLatest}
          emptyLabel="공지사항 (기본)"
          defaultCount={4}
          hint="공개 글만 최신순으로 보여요. 고른 게시판을 찾을 수 없으면 공지사항을 보여 주고, 공개 글이 없으면 샘플 글이 보여요. 회원만 읽는 게시판은 고를 수 없어요."
        />
      )}
      {Object.entries(values).map(([key, value]) =>
        bound.has(key) ? (
          <BoundFieldNote key={key} label={fieldLabel(key)} />
        ) : listKeys.has(key) ? (
          <ListField
            key={key}
            field={key}
            value={value}
            sectionId={section.id}
            extraKeys={EXTRA_ITEM_KEYS[key]}
            onChange={(json) => setValues((prev) => ({ ...prev, [key]: json }))}
          />
        ) : isImageKey(key) ? (
          // 사진 하나인 칸도 주소 입력 대신 업로드 (T-125-B)
          <ImageUploadField
            key={key}
            label={fieldLabel(key)}
            context={key === 'bg_image_url' ? 'hero' : 'gallery'}
            sectionId={section.id}
            value={value}
            onChange={(url) => setValues((prev) => ({ ...prev, [key]: url }))}
          />
        ) : (
          <FormField key={key} label={fieldLabel(key)} rich={isRichSetting(section.settings, key)}>
            {multiline.has(key) ? (
              // 긴 글 칸 — 여러 줄로 (텍스트 위젯 본문 등 T-273, 줄바꿈 든 제목 T-324)
              <textarea
                aria-label={fieldLabel(key)}
                value={value}
                rows={MULTILINE_KEYS.has(key) ? 6 : 3}
                onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            ) : (
              <Input
                aria-label={fieldLabel(key)}
                value={value}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [key]: e.target.value }))
                }
              />
            )}
          </FormField>
        )
      )}
      <SaveBar isSaving={isSaving} />
    </form>
  )
}

/** 데이터 연결로 채우는 칸 안내 (T-310, 기획서 PM-05) */
function BoundFieldNote({ label }: { label: string }) {
  return (
    <p
      className="rounded-md border border-sky-200 bg-sky-50 p-3 text-sm text-sky-800"
      role="note"
    >
      <span className="font-medium">{label}</span> — 콘텐츠에 연결돼 있어 여기서 고칠 수 없어요.
      캔버스에서 그 칸을 누르면 원본 콘텐츠를 바로 고칠 수 있어요. 연결을 바꾸거나 해제하려면
      [데이터 연결] 탭으로 가 주세요.
    </p>
  )
}
