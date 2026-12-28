import type { TemplateLooks } from '../shared/looks'

/**
 * 루마 블록 · 헤더 · 푸터 모양 (T-387c, 스튜디오 기획 13.3).
 * 서버 app/data/templates/TPL_LUMA.looks.json 과 같아야 한다 (__tests__/looksLuma.test.tsx).
 */
export const lumaLooks: TemplateLooks = {
  blocks: {
    'CONTENT_BLOCK:treatments': {
      default: 'grid',
      looks: [
        {
          key: 'grid',
          label: '카드 격자',
          tags: {
            mood: 'clean',
            photo: 'medium',
            industries: ['hospital'],
          },
        },
        {
          key: 'big',
          label: '2칸 큰 사진',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['hospital', 'corporate'],
          },
        },
        {
          key: 'list',
          label: '사진 없는 목록',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['hospital'],
          },
        },
      ],
    },
    'CONTENT_BLOCK:doctors': {
      default: 'slider',
      looks: [
        {
          key: 'slider',
          label: '한 명씩 크게 넘기기',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['hospital'],
          },
        },
        {
          key: 'cards',
          label: '카드 3칸',
          tags: {
            mood: 'clean',
            photo: 'medium',
            industries: ['hospital', 'corporate'],
          },
        },
        {
          key: 'rows',
          label: '좌우 번갈아 줄',
          tags: {
            mood: 'warm',
            photo: 'medium',
            industries: ['hospital', 'corporate'],
          },
        },
      ],
    },
    'CONTENT_BLOCK:clinic-tour': {
      default: 'strip',
      looks: [
        {
          key: 'strip',
          label: '가로로 넘기기',
          tags: {
            mood: 'clean',
            photo: 'many',
            industries: ['hospital', 'stay'],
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
        },
        {
          key: 'mosaic',
          label: '큰 사진 + 작은 사진',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['hospital', 'stay'],
          },
        },
      ],
    },
    MAP: {
      default: 'split',
      looks: [
        {
          key: 'split',
          label: '지도 왼쪽 · 정보 오른쪽',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['all'],
          },
        },
        {
          key: 'full',
          label: '넓은 지도 위 정보 카드',
          tags: {
            mood: 'luxe',
            photo: 'few',
            industries: ['hospital', 'restaurant'],
          },
        },
        {
          key: 'stack',
          label: '정보 위 · 넓은 지도 아래',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['hospital'],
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
        label: '기본 (첫 화면 위 투명)',
        tags: {
          mood: 'clean',
          photo: 'few',
          industries: ['all'],
        },
      },
      {
        key: 'bar',
        label: '위 안내 띠 + 메뉴',
        tags: {
          mood: 'clean',
          photo: 'few',
          industries: ['hospital'],
        },
      },
      {
        key: 'solid',
        label: '처음부터 흰 바탕',
        tags: {
          mood: 'clean',
          photo: 'few',
          industries: ['hospital', 'corporate'],
        },
      },
    ],
  },
  footer: {
    default: 'basic',
    looks: [
      {
        key: 'basic',
        label: '기본 (여러 칸 정보)',
        tags: {
          mood: 'clean',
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
