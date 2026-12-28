import { useTemplates } from '@/hooks/useTemplates'
import { canFreeMove } from '@/lib/fieldMove'

/** 지금 템플릿이 글 · 버튼 끌어 옮기기를 켰는지 (T-384a — 올리바 먼저) */
export function useFreeMove(): boolean {
  const templates = useTemplates().data
  return canFreeMove(templates?.templates.find((t) => t.id === templates.current_template_id)?.code)
}
