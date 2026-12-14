import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Modal } from '@cms/ui'

const Harness = () => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        버전 이력
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="버전 이력">
        <p>내용</p>
      </Modal>
    </>
  )
}

describe('공용 Modal 초점 (T-319a)', () => {
  it('Esc 로 닫으면 연 버튼으로 초점이 돌아간다', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const opener = screen.getByRole('button', { name: '버전 이력' })
    await user.click(opener)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(document.activeElement).not.toBe(opener)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(opener)
  })

  it('닫기 버튼으로 닫아도 같다', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const opener = screen.getByRole('button', { name: '버전 이력' })
    await user.click(opener)
    await user.click(screen.getByRole('button', { name: '닫기' }))
    expect(document.activeElement).toBe(opener)
  })
})
