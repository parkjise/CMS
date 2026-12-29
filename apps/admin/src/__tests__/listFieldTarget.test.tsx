import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { ListField } from '@/components/content/forms/ListField'

describe('목록 칸 — 캔버스에서 고른 칸으로 찾아가는 자리', () => {
  it('항목 · 항목 안 칸마다 data-field (slides.1 · slides.1.title)', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <ListField
          field="slides"
          sectionId="s1"
          value={JSON.stringify([{ title: '하나' }, { title: '둘' }])}
          onChange={() => {}}
        />
      </QueryClientProvider>,
    )
    expect(container.querySelector('[data-field="slides.1"]')).not.toBeNull()
    const cell = container.querySelector('[data-field="slides.1.title"]')
    expect(cell?.querySelector('input, textarea')).not.toBeNull()
  })
})
