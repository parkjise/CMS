/**
 * 디자인 편집기 캔버스 메시지 (T-269) — 홈페이지 `apps/client/lib/designBridge.ts` 와 같은 모양.
 * `{ source: 'cms-design', type, sectionId, field }`
 */
export const DESIGN_SOURCE = 'cms-design'

export type DesignMessageType = 'ready' | 'select' | 'expired'

export interface DesignMessage {
  source: typeof DESIGN_SOURCE
  type: DesignMessageType
  sectionId: string | null
  field: string | null
}

const TYPES: ReadonlySet<string> = new Set(['ready', 'select', 'expired'])

export const designMessage = (
  type: DesignMessageType,
  sectionId: string | null = null,
  field: string | null = null,
): DesignMessage => ({ source: DESIGN_SOURCE, type, sectionId, field })

export function parseDesignMessage(data: unknown): DesignMessage | null {
  if (!data || typeof data !== 'object') return null
  const msg = data as Record<string, unknown>
  if (msg.source !== DESIGN_SOURCE || typeof msg.type !== 'string' || !TYPES.has(msg.type)) {
    return null
  }
  const text = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= 200 ? v : null)
  return designMessage(msg.type as DesignMessageType, text(msg.sectionId), text(msg.field))
}
