import type { DraftSection } from '@/hooks/usePageDraft'
import { type BoardLayout, boxSize } from '@/lib/boardLayout'

interface BoardOverlayProps {
  layout: BoardLayout
  sections: DraftSection[]
  /** 고른 섹션 — 파란 틀 */
  selectedId: string | null
  /** 확대 비율 — 이름표 · 단추를 줄여 봐도 같은 크기로 */
  zoom: number
  /** 이름표를 보일지 — 나란히 볼 때는 지금 고치는 화면에만 */
  labels: boolean
  onSelect: (sectionId: string) => void
  onSlide: (sectionId: string, index: number) => void
}

/**
 * 디자인 판 위 덮개 (T-405b, 기획 16.2) — 판 모드 홈페이지가 보낸 섹션 자리에
 * 섹션 틀 · 이름 · 크기, 슬라이드 섹션 오른쪽 아래 [1 2 3] 단추를 그린다 (오른쪽 위는 떠 있는 헤더 메뉴와 겹친다).
 * 칸 고르기 · 고치기 · 끌기는 지금처럼 홈페이지 안 연결이 하고, 이 덮개는 바깥 표시만.
 */
export function BoardOverlay({ layout, sections, selectedId, zoom, labels, onSelect, onSlide }: BoardOverlayProps) {
  const byId = new Map(sections.map((s) => [s.id, s]))
  const k = 1 / zoom
  return (
    <div className="pointer-events-none absolute inset-0" data-testid="board-overlay">
      {layout.sections.map((sec) => {
        const section = byId.get(sec.id)
        const selected = sec.id === selectedId
        const name = section?.label ?? '섹션'
        return (
          <div
            key={sec.id}
            data-testid="board-section"
            data-section={sec.id}
            className={`absolute ${selected ? 'outline outline-2 outline-[#0d99ff]' : ''}`}
            style={{ top: sec.box.top, left: sec.box.left, width: sec.box.width, height: sec.box.height }}
          >
            {(labels || selected) && (
              <button
                type="button"
                onClick={() => onSelect(sec.id)}
                title={`${name} 고르기`}
                className={`pointer-events-auto absolute left-0 top-0 flex origin-top-left items-center gap-1.5 whitespace-nowrap rounded-br px-1.5 py-0.5 text-[11px] font-medium ${
                  selected ? 'bg-[#0d99ff] text-white' : 'bg-white/85 text-slate-600 hover:bg-white hover:text-[#007be5]'
                }`}
                style={{ transform: `scale(${k})` }}
              >
                <span>{name}</span>
                <small className={selected ? 'text-white/80' : 'text-slate-400'}>{boxSize(sec.box)}</small>
              </button>
            )}
            {sec.slides && (
              <div
                role="group"
                aria-label={`${name} 슬라이드`}
                className="pointer-events-auto absolute bottom-2 right-2 flex origin-bottom-right items-center gap-0.5 rounded-md bg-white/95 p-0.5 text-[11px] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_1px_4px_rgba(0,0,0,0.1)]"
                style={{ transform: `scale(${k})` }}
              >
                <span className="px-1 text-slate-500">슬라이드</span>
                {Array.from({ length: sec.slides.count }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={sec.slides?.current === i}
                    aria-label={`슬라이드 ${i + 1}`}
                    onClick={() => onSlide(sec.id, i)}
                    className={`h-5 min-w-5 rounded px-1 tabular-nums ${
                      sec.slides?.current === i ? 'bg-[#0d99ff] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
