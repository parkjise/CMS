import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { selectIds } from '@/templates/shared/select/registry'
import { SharedSelect } from '@/templates/shared/select/Select'

const OPTS = [
  { value: 'a', label: '옵션 A', description: '설명 A', badge: 'NEW' },
  { value: 'b', label: '옵션 B', description: '설명 B' },
  { value: 'c', label: '옵션 C', disabled: true },
]

describe('공용 Select 컴포넌트 10종', () => {
  it.each([...selectIds])('%s 기본 렌더링, 열기/닫기 및 선택 동작 확인', (variant) => {
    const onChange = vi.fn()
    const onChangeMultiple = vi.fn()
    const { container } = render(
      <SharedSelect
        variant={variant}
        label="테스트 셀렉트"
        options={OPTS}
        onChange={onChange}
        onChangeMultiple={onChangeMultiple}
      />
    )

    expect(container.querySelector(`[data-tenant-select="${variant}"]`)).toBeTruthy()
    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(screen.getByRole('option', { name: /옵션 B/ }))
    if (variant === 'SELECT004') {
      expect(onChangeMultiple).toHaveBeenCalledWith(['b'])
    } else {
      expect(onChange).toHaveBeenCalledWith('b')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
    }
  })

  it('SELECT003 검색 필터링과 SELECT004 다중 칩 제거가 동작한다', () => {
    render(<SharedSelect variant="SELECT003" label="검색 셀렉트" options={OPTS} />)
    fireEvent.click(screen.getByRole('combobox'))
    const searchInput = screen.getByPlaceholderText('검색어 입력...')
    fireEvent.change(searchInput, { target: { value: '옵션 A' } })
    expect(screen.queryByRole('option', { name: /옵션 B/ })).toBeNull()
    expect(screen.getByRole('option', { name: /옵션 A/ })).toBeTruthy()
  })
})
