import type { TemplateLooks } from '../shared/looks'

/**
 * 올리바 블록 · 헤더 · 푸터 모양 (T-387a, 스튜디오 기획 13.3).
 * 서버 app/data/templates/TPL_OLIVA.looks.json 과 같아야 한다 (__tests__/looks.test.ts).
 * tags: 분위기(luxe 고급 · warm 따뜻함 · clean 깔끔함) · 사진 비중 · 어울리는 업종 — 라이브러리 필터 · 나중 AI 고르기
 */
export const olivaLooks: TemplateLooks = {
  blocks: {
    'CONTENT_BLOCK:menu-showcase': {
      default: 'cards',
      looks: [
        {
          key: 'cards',
          label: '3칸 카드',
          tags: {
            mood: 'warm',
            photo: 'medium',
            industries: ['restaurant', 'cafe'],
          },
        },
        {
          key: 'photo',
          label: '2칸 큰 사진',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['restaurant', 'stay'],
          },
        },
        {
          key: 'list',
          label: '메뉴판 목록',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['restaurant', 'cafe'],
          },
        },
      ],
    },
    INTRO: {
      default: 'center',
      looks: [
        {
          key: 'center',
          label: '가운데 글',
          tags: {
            mood: 'warm',
            photo: 'few',
            industries: ['all'],
          },
        },
        {
          key: 'split',
          label: '글 왼쪽 · 사진 오른쪽',
          tags: {
            mood: 'warm',
            photo: 'medium',
            industries: ['all'],
          },
          fill: {
            image_url: '/templates/oliva/1.0.0/pasta-making.webp',
          },
        },
        {
          key: 'cover',
          label: '넓은 사진 위 글',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['restaurant', 'stay'],
          },
          fill: {
            image_url: '/templates/oliva/1.0.0/candlelit-table.webp',
          },
        },
      ],
    },
    'CONTENT_BLOCK:space-gallery': {
      default: 'feature',
      looks: [
        {
          key: 'feature',
          label: '큰 사진 + 작은 사진',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['restaurant', 'stay'],
          },
        },
        {
          key: 'grid',
          label: '같은 크기 격자',
          tags: {
            mood: 'clean',
            photo: 'many',
            industries: ['all'],
          },
          fill: {
            photos: [
              {
                image_url: '/templates/oliva/1.0.0/rattan-chairs.webp',
                caption: '창가 자리',
              },
              {
                image_url: '/templates/oliva/1.0.0/linen-table.webp',
                caption: '린넨 테이블',
              },
              {
                image_url: '/templates/oliva/1.0.0/table-detail.webp',
                caption: '테이블 세팅',
              },
              {
                image_url: '/templates/oliva/1.0.0/evening-hall.webp',
                caption: '저녁의 홀',
              },
            ],
          },
        },
        {
          key: 'strip',
          label: '가로로 넘기기',
          tags: {
            mood: 'warm',
            photo: 'many',
            industries: ['restaurant', 'cafe'],
          },
          fill: {
            photos: [
              {
                image_url: '/templates/oliva/1.0.0/rattan-chairs.webp',
                caption: '창가 자리',
              },
              {
                image_url: '/templates/oliva/1.0.0/linen-table.webp',
                caption: '린넨 테이블',
              },
              {
                image_url: '/templates/oliva/1.0.0/table-detail.webp',
                caption: '테이블 세팅',
              },
              {
                image_url: '/templates/oliva/1.0.0/evening-hall.webp',
                caption: '저녁의 홀',
              },
            ],
          },
        },
      ],
    },
    MAP: {
      default: 'columns',
      looks: [
        {
          key: 'columns',
          label: '3단 정보',
          tags: {
            mood: 'luxe',
            photo: 'few',
            industries: ['all'],
          },
        },
        {
          key: 'map',
          label: '정보 왼쪽 · 지도 사진 오른쪽',
          tags: {
            mood: 'clean',
            photo: 'medium',
            industries: ['all'],
          },
          fill: {
            map_image_url: '/templates/oliva/1.0.0/evening-hall.webp',
          },
        },
        {
          key: 'cover',
          label: '넓은 사진 위 정보 카드',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['restaurant', 'stay'],
          },
          fill: {
            map_image_url: '/templates/oliva/1.0.0/dining-room.webp',
          },
        },
      ],
    },
  },
  header: {
    default: 'basic',
    looks: [
      {
        key: 'basic',
        label: '기본 (로고 왼쪽)',
        tags: {
          mood: 'luxe',
          photo: 'few',
          industries: ['all'],
        },
      },
      {
        key: 'center',
        label: '가운데 로고',
        tags: {
          mood: 'luxe',
          photo: 'few',
          industries: ['restaurant', 'stay'],
        },
      },
      {
        key: 'bar',
        label: '위 안내 띠 + 메뉴',
        tags: {
          mood: 'clean',
          photo: 'few',
          industries: ['restaurant', 'hospital'],
        },
      },
    ],
  },
  footer: {
    default: 'basic',
    looks: [
      {
        key: 'basic',
        label: '기본 (어두운 바탕)',
        tags: {
          mood: 'luxe',
          photo: 'few',
          industries: ['all'],
        },
      },
      {
        key: 'simple',
        label: '한 줄 간단',
        tags: {
          mood: 'clean',
          photo: 'few',
          industries: ['all'],
        },
      },
    ],
  },
}
