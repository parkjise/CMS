import type { TemplateLooks } from '../shared/looks'

/**
 * 다이나 블록 · 헤더 · 푸터 모양 (T-387b, 스튜디오 기획 13.3).
 * 서버 app/data/templates/TPL_DYNA.looks.json 과 같아야 한다 (__tests__/looks.test.tsx).
 */
export const dynaLooks: TemplateLooks = {
  blocks: {
    SERVICES: {
      default: 'cards',
      looks: [
        {
          key: 'cards',
          label: '5칸 카드',
          tags: {
            mood: 'clean',
            photo: 'medium',
            industries: ['corporate', 'all'],
          },
        },
        {
          key: 'big',
          label: '2칸 큰 사진',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['corporate', 'stay'],
          },
        },
        {
          key: 'list',
          label: '작은 사진 목록',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['corporate', 'hospital'],
          },
        },
      ],
    },
    STATS: {
      default: 'bento',
      looks: [
        {
          key: 'bento',
          label: '숫자 카드 모음',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['corporate'],
          },
        },
        {
          key: 'split',
          label: '제목 왼쪽 · 숫자 4칸',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['corporate', 'hospital'],
          },
        },
        {
          key: 'photo',
          label: '사진 바탕 위 숫자',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['corporate'],
          },
          fill: {
            background_image_url: '/templates/dyna/1.0.0/head_slide2.jpg',
          },
        },
      ],
    },
    INTRO: {
      default: 'gallery',
      looks: [
        {
          key: 'gallery',
          label: '돌아가는 사진',
          tags: {
            mood: 'clean',
            photo: 'medium',
            industries: ['all'],
          },
        },
        {
          key: 'split',
          label: '글 왼쪽 · 사진 오른쪽',
          tags: {
            mood: 'clean',
            photo: 'medium',
            industries: ['all'],
          },
        },
        {
          key: 'grid',
          label: '가운데 글 · 사진 3칸',
          tags: {
            mood: 'luxe',
            photo: 'many',
            industries: ['corporate'],
          },
        },
      ],
    },
    NOTICE_LATEST: {
      default: 'list',
      looks: [
        {
          key: 'list',
          label: '목록',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['all'],
          },
        },
        {
          key: 'cards',
          label: '카드 3칸',
          tags: {
            mood: 'clean',
            photo: 'few',
            industries: ['corporate'],
          },
        },
        {
          key: 'feature',
          label: '대표 글 + 목록',
          tags: {
            mood: 'luxe',
            photo: 'few',
            industries: ['corporate', 'restaurant'],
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
        label: '기본 (떠 있는 둥근 띠)',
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
          industries: ['corporate', 'hospital'],
        },
      },
      {
        key: 'full',
        label: '가장자리까지 꽉 찬 띠',
        tags: {
          mood: 'clean',
          photo: 'few',
          industries: ['corporate'],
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
