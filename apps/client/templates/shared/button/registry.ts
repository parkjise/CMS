export const buttonIds = [
  'BUTTON001',
  'BUTTON002',
  'BUTTON003',
  'BUTTON004',
  'BUTTON005',
  'BUTTON006',
  'BUTTON007',
  'BUTTON008',
  'BUTTON009',
  'BUTTON010',
] as const

export type SharedButtonId = (typeof buttonIds)[number]

export function isSharedButtonId(value: unknown): value is SharedButtonId {
  return typeof value === 'string' && (buttonIds as readonly string[]).includes(value)
}
