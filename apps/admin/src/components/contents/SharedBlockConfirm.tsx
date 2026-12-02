import { type ReactNode, useRef, useState } from 'react'
import { Button, Modal, toast } from '@cms/ui'
import { useContentBlocks, useUnlinkBlock } from '@/hooks/useContentBlocks'
import { CONTENT_MANAGE } from '@/hooks/useContentTypes'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useFeatureOn } from '@/lib/navItems'

type Choice = 'all' | 'only' | 'cancel'

interface SharedBlockConfirm {
  /** 저장해도 되는지 — 공통 블록을 다른 곳에서도 쓰면 확인 창, [이 섹션만]이면 연결을 끊은 뒤 true */
  confirm: () => Promise<boolean>
  dialog: ReactNode
}

/**
 * 공통 콘텐츠 영향 확인 (T-283, PM-05 · CM-04) — 공통 블록(참조형)에 이어진 섹션을 저장하면
 * 블록과 이어진 다른 섹션도 함께 바뀌므로 "N곳에 영향"을 먼저 묻는다.
 * [연결 끊고 이 섹션만 저장] = 로컬 복사(값은 그대로 두고 이 섹션만 따로).
 */
export function useSharedBlockConfirm(section: {
  id: string
  block_id?: string | null
}): SharedBlockConfirm {
  const on = useFeatureOn(CONTENT_MANAGE)
  const blocks = useContentBlocks(on && Boolean(section.block_id)).data
  const unlink = useUnlinkBlock()
  const [open, setOpen] = useState(false)
  const resolver = useRef<((choice: Choice) => void) | null>(null)
  const block = section.block_id ? blocks?.find((b) => b.id === section.block_id) : undefined
  const others = (block?.usage ?? []).filter((u) => u.section_id !== section.id)

  const answer = (choice: Choice) => {
    setOpen(false)
    resolver.current?.(choice)
    resolver.current = null
  }

  const confirm = async (): Promise<boolean> => {
    if (!section.block_id || others.length === 0) return true
    const choice = await new Promise<Choice>((resolve) => {
      resolver.current = resolve
      setOpen(true)
    })
    if (choice === 'cancel') return false
    if (choice === 'only') {
      try {
        await unlink.mutateAsync(section.id)
        toast.success('연결을 끊었어요. 이 섹션만 바뀌어요.')
      } catch (err) {
        toast.error(pickErrorMessage(err, '연결을 끊지 못했어요.'))
        return false
      }
    }
    return true
  }

  const dialog = (
    <Modal open={open} onClose={() => answer('cancel')} title="공통 블록을 함께 쓰는 곳이 있어요">
      <div className="space-y-4 text-sm">
        <p className="text-slate-700">
          이 섹션은 공통 블록 <strong>{block?.name}</strong>에 이어져 있어요. 저장하면 다른{' '}
          <strong>{others.length}곳</strong>도 함께 바뀌어요.
        </p>
        <ul
          className="max-h-40 space-y-1 overflow-y-auto text-xs text-slate-500"
          aria-label="함께 바뀌는 곳"
        >
          {others.map((u) => (
            <li key={u.section_id}>
              {u.page_key === 'home' ? '홈' : u.page_key} · {u.label}
              {!u.is_active && ' (숨김)'}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => answer('cancel')}>
            취소
          </Button>
          <Button type="button" variant="secondary" onClick={() => answer('only')}>
            연결 끊고 이 섹션만 저장
          </Button>
          <Button type="button" onClick={() => answer('all')}>
            {others.length + 1}곳 모두 저장
          </Button>
        </div>
      </div>
    </Modal>
  )
  return { confirm, dialog }
}
