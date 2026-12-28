import type { PublicSection } from '@/lib/publicSite.types'
import type { CommonLayout } from './layouts'

/**
 * 공통 블록 검수 화면 예시 (T-358) — 모든 공통 배치를 한 번씩, 긴 한글 · 많은 항목 · 새 창 링크 ·
 * 강조 행처럼 깨지기 쉬운 경우를 일부러 넣는다. 사진은 템플릿 공용 이미지만 쓴다.
 */

const D = '/templates/dyna/1.0.0'
const L = '/templates/luma/1.0.0'
const LONG =
  '긴 한글 문장이 칸 안에서 단어 단위로 줄바꿈되는지 확인하는 예시 문장입니다. 띄어쓰기없이아주길게이어지는낱말도칸밖으로넘치지않아야합니다.'

const body = [
  {
    type: 'paragraph',
    content: [
      { type: 'text', text: '첫 문단 — ' },
      { type: 'text', text: '굵게', marks: [{ type: 'bold' }] },
      { type: 'text', text: ' 와 링크 ' },
      {
        type: 'text',
        text: '새 창',
        marks: [{ type: 'link', attrs: { href: 'https://example.com', target: '_blank' } }],
      },
    ],
  },
  {
    type: 'bulletList',
    content: [1, 2, 3].map((n) => ({
      type: 'listItem',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: `목록 ${n}` }] }],
    })),
  },
  { type: 'paragraph', content: [{ type: 'text', text: LONG }] },
]

const many = <T>(n: number, make: (i: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => make(i))

export const REVIEW_SAMPLES: Record<CommonLayout, Record<string, unknown>> = {
  'common-heading': { eyebrow: 'HEADING', title: '제목 블록\n두 줄 제목', subtitle: LONG },
  'common-richtext': { title: '서식 본문', body },
  'common-media': {
    title: '사진과 글 (대표 인사말)',
    eyebrow: 'GREETING',
    image_url: `${D}/corp/ceo-portrait.webp`,
    image_alt: '대표 사진',
    body: '첫 문단입니다.\n\n둘째 문단입니다. ' + LONG,
    company: '예시 주식회사',
    signer: '홍길동',
    button_label: '자세히 보기',
    button_url: '/about',
    image_side: 'right',
  },
  'common-button': {
    button_label: '상담 신청',
    button_url: '/contact',
    secondary_label: '새 창 링크',
    secondary_url: 'https://example.com',
    button_size: 'lg',
    button_width: 'wide',
    secondary_new_window: 'true',
  },
  'common-cards': {
    title: '카드 7장',
    items: many(7, (i) => ({
      id: `c${i}`,
      tag: `꼬리표 ${i + 1}`,
      title: i === 0 ? LONG.slice(0, 60) : `카드 ${i + 1}`,
      description: '설명 글입니다.',
      image_url: `${D}/corp/${['biz-lab', 'biz-robot', 'biz-circuit', 'biz-engineer', 'biz-hydrogen', 'biz-machining', 'biz-robot-arm'][i]}.webp`,
      image_alt: `카드 ${i + 1} 사진`,
      link_url: i % 2 ? 'https://example.com' : '/about',
      new_window: i % 2 === 1,
    })),
  },
  'common-list': {
    title: '번호 목록',
    numbered: 'true',
    items: many(5, (i) => ({
      id: `l${i}`,
      title: `항목 ${i + 1}`,
      description: i ? '설명' : LONG,
      link_url: '/about',
    })),
  },
  'common-gallery': {
    title: '갤러리',
    photos: ['office-hero', 'network-hq', 'network-factory', 'news-office', 'support-hero'].map(
      (name, i) => ({
        id: `g${i}`,
        image_url: `${D}/corp/${name}.webp`,
        alt: `사진 ${i + 1}`,
        caption: i ? `사진 설명 ${i + 1}` : '',
      })
    ),
  },
  'common-timeline': {
    title: '연혁',
    events: many(6, (i) => ({
      id: `t${i}`,
      year: String(2026 - i),
      month: i % 2 ? `${i + 1}월` : '',
      event: i ? `주요 일 ${i + 1}` : LONG,
      highlight: i === 0,
    })),
  },
  'common-faq': {
    title: '자주 묻는 질문',
    faqs: many(4, (i) => ({
      id: `f${i}`,
      question: `질문 ${i + 1}?`,
      answer: i ? '답변입니다.' : `${LONG}\n두 번째 줄`,
    })),
  },
  'common-table': {
    title: '요금 비교표',
    caption: '부가세 별도 · 강조 행은 추천 요금제',
    columns: ['요금제', '월 요금', '페이지 수', '저장 공간', '고객 지원', '비고'].map(
      (label, i) => ({ id: `col${i}`, label })
    ),
    rows: [
      { id: 'r1', c1: '베이직', c2: '9,900원', c3: '5', c4: '1GB', c5: '메일', c6: '' },
      {
        id: 'r2',
        c1: '스탠다드',
        c2: '19,900원',
        c3: '20',
        c4: '10GB',
        c5: '메일 · 전화',
        c6: '추천',
        highlight: true,
      },
      {
        id: 'r3',
        c1: '프리미엄',
        c2: '39,900원',
        c3: '무제한',
        c4: '100GB',
        c5: '전담 매니저',
        c6: LONG.slice(0, 40),
      },
    ],
  },
  'common-map': {
    title: '오시는 길',
    address: '서울특별시 강남구 테헤란로 123, 예시빌딩 10층',
    phone: '02-1234-5678',
    description: '지하철 2호선 강남역 3번 출구에서 걸어서 5분\n건물 뒤편 주차장 이용',
    map_embed_url: 'https://www.google.com/maps?q=%EA%B0%95%EB%82%A8%EC%97%AD&output=embed',
    kakao_url: 'https://map.kakao.com/?q=%EA%B0%95%EB%82%A8%EC%97%AD',
    naver_url: 'https://map.naver.com/p/search/%EA%B0%95%EB%82%A8%EC%97%AD',
  },
  'common-form': {
    title: '문의하기',
    subtitle: '검수 화면에서는 실제로 보내지 않습니다.',
    types: ['견적 문의', '제휴 제안', '기타'],
    privacy_text: '수집 항목: 이름 · 연락처 · 이메일\n보유 기간: 3년',
    submit_label: '문의 보내기',
  },
  'common-org': {
    title: '조직도',
    root_label: 'CEO',
    root_title: '대표이사',
    root_text: '회사 운영 총괄',
    branches: ['경영지원본부', '연구개발본부', '생산본부', '영업본부', '품질보증팀'].map(
      (title, i) => ({
        id: `b${i}`,
        title,
        text: i ? '' : '인사 · 재무 · 총무',
        highlight: i === 1,
      })
    ),
  },
  'common-team': {
    title: '직원 소개',
    members: many(5, (i) => ({
      id: `m${i}`,
      role: i ? '팀장' : '대표',
      name: `직원 ${i + 1}`,
      field: i === 2 ? LONG.slice(0, 50) : '전문 분야',
      description: '소개 글입니다.',
      image_url: `${L}/doctor-${(i % 3) + 1}.webp`,
      image_alt: '',
    })),
  },
  // 기본 블록 (T-378c)
  'common-divider': { divider_weight: 'thick', divider_length: 'short' },
  'common-image': {
    image_url: `${L}/doctor-1.webp`,
    image_alt: '진료실',
    caption: '사진 설명',
    photo_ratio: '16:9',
    photo_width: 'center',
    photo_focus: 'top',
    photo_radius: '12',
  },
  // 빈 섹션 (T-384b)
  'common-spacer': { spacer_height: 'sm' },
}

/** 검수용 섹션 — 실제 섹션과 같은 모양 (값은 글자 그대로, 목록은 JSON) */
export const reviewSection = (layout: CommonLayout): PublicSection =>
  ({
    id: `review-${layout}`,
    section_type: 'CONTENT_BLOCK',
    label: layout,
    display_order: 0,
    is_active: true,
    page_key: 'review',
    settings: Object.entries({ layout, ...REVIEW_SAMPLES[layout] }).map(([field_key, value]) => ({
      field_key,
      field_value: typeof value === 'string' ? value : JSON.stringify(value),
      value_type: 'STRING',
    })),
  }) as unknown as PublicSection
