import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { Button, Modal } from '@cms/ui'
import { useDesignSession } from '@/hooks/useDesignSession'
import { isDirty, useDesignSessionStore } from '@/stores/designSessionStore'

/**
 * 이탈 경고 (T-271, PM-03) — 저장 안 된 변경이 있으면 창 닫기 · 새로고침은 브라우저 확인,
 * 편집기 안 이동([뒤로] 등)은 [저장하고 나가기] · [저장하지 않고 나가기] · [머무르기].
 */
export function LeaveGuard({ pageId }: { pageId: string }) {
  const dirty = useDesignSessionStore(isDirty)
  const { flush } = useDesignSession(pageId)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  if (blocker.state !== 'blocked') return null
  return (
    <Modal open onClose={() => blocker.reset()} title="저장되지 않은 변경이 있어요" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-slate-700">지금 나가면 저장하지 못한 변경이 사라져요.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => blocker.reset()}>
            머무르기
          </Button>
          <Button type="button" variant="secondary" onClick={() => blocker.proceed()}>
            저장하지 않고 나가기
          </Button>
          <Button
            type="button"
            onClick={async () => {
              if (await flush()) blocker.proceed()
              else blocker.reset()
            }}
          >
            저장하고 나가기
          </Button>
        </div>
      </div>
    </Modal>
  )
}
