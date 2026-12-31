/**
 * 스튜디오 단축키 모음 (T-407, 목업 메뉴 '단축키 모음 ⌘ /') — 창은 이 목록만 보여 준다.
 * 단축키를 새로 넣으면 여기에도 적는다 (useDesignKeyboard · CanvasFrame · CanvasToolbar · 판 designBridge).
 */
export interface Shortcut {
  /** ⌘ 는 맥 기준 — 그 밖에는 Ctrl 로 바꿔 보인다 */
  keys: string[]
  label: string
}

export interface ShortcutGroup {
  title: string
  items: Shortcut[]
}

export const DESIGN_SHORTCUTS: ShortcutGroup[] = [
  {
    title: '고르기 · 움직이기',
    items: [
      { keys: ['V'], label: '고르기 도구' },
      { keys: ['H'], label: '손 도구 — 판 끌어 옮기기' },
      { keys: ['Space'], label: '누른 채 끌면 판 옮기기' },
      { keys: ['B'], label: '블록 넣기' },
      { keys: ['Esc'], label: '고른 것 풀기' },
      { keys: ['Shift', '누르기'], label: '여러 개 고르기 — 더하기 · 빼기 (같은 섹션)' },
      { keys: ['↑ ↓ ← →'], label: '고른 글 1px 옮기기 (Shift 면 10px, 여러 개면 다 같이)' },
      { keys: ['⌥', '↑ / ↓'], label: '고른 섹션 위 · 아래로' },
      { keys: ['Delete'], label: '고른 섹션 지우기 (확인 창)' },
    ],
  },
  {
    title: '확대 · 축소',
    items: [
      { keys: ['⌘', '+'], label: '확대' },
      { keys: ['⌘', '−'], label: '축소' },
      { keys: ['⌘', '0'], label: '100%' },
      { keys: ['Shift', '1'], label: '화면에 맞추기' },
    ],
  },
  {
    title: '고치기',
    items: [
      { keys: ['⌘', 'Z'], label: '되돌리기' },
      { keys: ['⌘', 'Shift', 'Z'], label: '다시 하기' },
      { keys: ['⌘', 'B'], label: '고른 글 굵게' },
      { keys: ['⌘', 'I'], label: '고른 글 기울임' },
      { keys: ['⌘', 'K'], label: '글을 고치다 고른 글자에 링크' },
      { keys: ['⌘', '⌥', 'C'], label: '디자인만 복사' },
      { keys: ['⌘', '⌥', 'V'], label: '디자인만 붙이기' },
    ],
  },
  {
    title: '보기',
    items: [
      { keys: ['⌥'], label: '누르고 있으면 고른 것과 마우스 밑 요소 사이 거리' },
      { keys: ['⌘', 'P'], label: '미리보기' },
      { keys: ['⌘', '/'], label: '이 단축키 모음' },
    ],
  },
]

/** 맥이 아니면 ⌘ → Ctrl, ⌥ → Alt */
export function keyLabel(key: string, mac: boolean): string {
  if (mac) return key
  if (key === '⌘') return 'Ctrl'
  if (key === '⌥') return 'Alt'
  return key
}
