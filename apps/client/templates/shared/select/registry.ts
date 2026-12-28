export const selectIds = [
  'SELECT001',
  'SELECT002',
  'SELECT003',
  'SELECT004',
  'SELECT005',
  'SELECT006',
  'SELECT007',
  'SELECT008',
  'SELECT009',
  'SELECT010',
] as const

export type SharedSelectId = (typeof selectIds)[number]

export function isSharedSelectId(value: unknown): value is SharedSelectId {
  return typeof value === 'string' && (selectIds as readonly string[]).includes(value)
}
