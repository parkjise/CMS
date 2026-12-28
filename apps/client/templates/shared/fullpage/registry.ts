export const fullPageIds = ['FULLPAGE001', 'FULLPAGE002'] as const

export type SharedFullPageId = (typeof fullPageIds)[number]

export function isSharedFullPageId(value: unknown): value is SharedFullPageId {
  return typeof value === 'string' && (fullPageIds as readonly string[]).includes(value)
}
