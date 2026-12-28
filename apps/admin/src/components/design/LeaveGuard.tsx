import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { Button, Modal } from '@cms/ui'
import { useDesignSession } from '@/hooks/useDesignSession'
import { isDirty, useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

/**
 * 이탈 경고 (T-271, PM-03) — 저장 안 된 변경이 있으면 창 닫기 · 새로고침은 브라우저 확인,
 * 편집기 안 이동([뒤로] 등)은 [저장하고 나가기] · [저장하지 않고 나가기] · [머무르기].
 */
export function LeaveGuard({ pageId }: { pageId: string }) {
  const sessionDirty = useDesignSessionStore(isDirty)
  // 속성 패널 입력칸에 저장하지 않은 글 (T-328) — 이건 flush 로 저장되지 않는다
  const formDirty = useDesignStore((s) => s.formDirty)
  const dirty = sessionDirty || formDirty
  const { flush } = useDesignSession(pageId)
  // 막을지는 옮기는 순간의 값으로 — 저장 직후 바로 옮길 때(새 주소로) 지난 화면 값으로 막지 않게 (T-377)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (isDirty(useDesignSessionStore.getState()) || useDesignStore.getState().formDirty) &&
      currentLocation.pathname !== nextLocation.pathname,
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
        <p className="text-sm text-slate-700">
          {formDirty
            ? '오른쪽 입력칸에서 고친 내용을 아직 저장하지 않았어요. 지금 나가면 사라져요.'
            : '지금 나가면 저장하지 못한 변경이 사라져요.'}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => blocker.reset()}>
            머무르기
          </Button>
          <Button type="button" variant="secondary" onClick={() => blocker.proceed()}>
            저장하지 않고 나가기
          </Button>
          {/* 입력칸 글은 폼 [저장]으로만 — 머무른 뒤 저장하게 한다 */}
          {!formDirty && (
            <Button
              type="button"
              onClick={async () => {
                if (await flush()) blocker.proceed()
                else blocker.reset()
              }}
            >
              저장하고 나가기
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
