import { useTemplates } from '@/hooks/useTemplates'
import { type FloatingTemplate, hasQuickMenu } from '@/lib/floatingStudio'

/** 지금 템플릿 — 떠 있는 요소 기본값 · 퀵메뉴 유무 (T-380c) */
export function useFloatingTemplate(): FloatingTemplate {
  const templates = useTemplates().data
  const current = templates?.templates.find((t) => t.id === templates.current_template_id)
  return { isCode: current?.renderer === 'code', quickMenu: hasQuickMenu(current?.code) }
}
