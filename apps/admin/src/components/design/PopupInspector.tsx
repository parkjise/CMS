import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { DEFAULT_POPUP_LAYOUT, type PopupLayout } from '@cms/types'
import { Modal, toast } from '@cms/ui'
import { X } from 'lucide-react'
import { FLOATING_KEY, useFloatingEditor } from '@/hooks/useFloatingLayout'
import { usePopups } from '@/hooks/usePopups'
import { POPUP_MOBILE_LABELS, POPUP_SIZE_LABELS, popupLiveNow } from '@/lib/floatingStudio'
import { PlacementEditor } from '@/components/design/PlacementEditor'
import { PopupForm } from '@/pages/PopupsPage'
import { useDesignStore } from '@/stores/designStore'

const LABEL = 'mb-1.5 block text-xs font-semibold text-slate-500'

interface PopupInspectorProps {
  popupId: string
}

/**
 * 오른쪽 패널 — 고른 팝업 (T-381, 스튜디오 기획 5.3).
 * PC 는 자유 배치(비우면 가운데) · 크기, 휴대폰은 가운데 · 아래 시트만. 이미지 · 링크 · 기간은
 * 팝업 관리와 같은 폼으로 고친다. 위치는 초안에 저장되고 [발행] 때 함께 공개된다.
 */
export function PopupInspector({ popupId }: PopupInspectorProps) {
  const queryClient = useQueryClient()
  const device = useDesignStore((s) => s.device)
  const setDevice = useDesignStore((s) => s.setDevice)
  const view = useDesignStore((s) => s.view)
  const setView = useDesignStore((s) => s.setView)
  // 나란히 볼 때는 고칠 기기만, 아니면 캔버스도 그 화면으로
  const pickDevice = (d: 'pc' | 'mobile') => (view === 'both' ? setDevice(d) : setView(d))
  const setTarget = useDesignStore((s) => s.setFloatingTarget)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const { popups, changePopup, view: floatingView } = useFloatingEditor({
    onSaved: reloadCanvas,
    onError: () => toast.error('팝업 위치를 저장하지 못했어요. 다시 시도해 주세요.'),
  })
  const full = usePopups().data?.find((p) => p.id === popupId) ?? null
  const [editing, setEditing] = useState(false)
  const entry = popups.find((p) => p.id === popupId)

  if (floatingView.isLoading) return <p className="p-4 text-sm text-slate-500">불러오는 중…</p>
  if (!entry) {
    return (
      <div className="space-y-3 p-4 text-sm text-slate-600">
        <p>이 팝업을 찾지 못했어요. 지워졌을 수 있어요.</p>
        <button type="button" onClick={() => setTarget(null)} className="text-blue-600 hover:underline">
          닫기
        </button>
      </div>
    )
  }

  const layout: PopupLayout = { ...DEFAULT_POPUP_LAYOUT, ...entry.layout }
  const set = (patch: Partial<PopupLayout>) => changePopup(popupId, { ...layout, ...patch })
  const mobile = device === 'mobile'

  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4" aria-label={`팝업 ${entry.title} 설정`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate text-sm font-semibold text-slate-900">팝업 · {entry.title}</h2>
        <button
          type="button"
          onClick={() => setTarget(null)}
          aria-label="팝업 닫기"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-[#f2f3f7]"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {full && !popupLiveNow(full) && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
          지금은 꺼져 있거나 기간 밖이라 홈페이지에 안 보여요. 스튜디오에서는 위치를 정할 수 있게 띄워 둬요.
        </p>
      )}

      <div role="radiogroup" aria-label="고칠 화면" className="grid grid-cols-2 gap-1 rounded-lg bg-[#f2f3f7] p-1">
        {(['pc', 'mobile'] as const).map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={(d === 'mobile') === mobile}
            onClick={() => pickDevice(d)}
            className={`h-7 rounded-md text-xs font-semibold ${(d === 'mobile') === mobile ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
          >
            {d === 'pc' ? 'PC' : '모바일'}
          </button>
        ))}
      </div>

      {mobile ? (
        <section aria-labelledby="popup-mobile" className="space-y-2">
          <span id="popup-mobile" className={LABEL}>
            휴대폰에서 뜨는 곳
          </span>
          <Choice
            label="휴대폰에서 뜨는 곳"
            options={POPUP_MOBILE_LABELS}
            value={layout.mobile}
            onChange={(mobileMode) => set({ mobile: mobileMode })}
          />
          <p className="text-xs text-slate-500">
            휴대폰은 화면이 작아 자유롭게 놓지 않아요. 팝업이 여러 개면 첫 팝업 값을 따라 한 창에서 넘겨 봐요.
          </p>
        </section>
      ) : (
        <>
          <PlacementEditor
            placement={layout.pc}
            onChange={(pc) => set({ pc })}
            emptyText="지금은 화면 가운데예요. 9칸을 누르거나 캔버스에서 끌어 옮겨요. 가운데 팝업이 여럿이면 나란히 놓여요."
            resetLabel="가운데로"
            note="끌어 놓을 때 가장자리 8px 안이면 착 붙어요. 자리를 정한 팝업끼리는 겹칠 수 있으니 캔버스에서 확인해 주세요."
          />
          <section aria-labelledby="popup-size" className="space-y-2">
            <span id="popup-size" className={LABEL}>
              크기
            </span>
            <Choice label="크기" options={POPUP_SIZE_LABELS} value={layout.size} onChange={(size) => set({ size })} />
          </section>
        </>
      )}

      <section className="space-y-2">
        <span className={LABEL}>내용</span>
        <p className="text-xs text-slate-500">이미지 · 링크 · 기간은 팝업 관리와 같은 값이에요. 고치면 바로 저장돼요.</p>
        <button
          type="button"
          disabled={!full}
          onClick={() => setEditing(true)}
          className="h-8 w-full rounded-md border border-[#e6e6e6] text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          이미지 · 링크 · 기간 고치기
        </button>
      </section>

      {editing && full && (
        <Modal open onClose={() => setEditing(false)} title="팝업 고치기" size="md">
          <PopupForm
            popup={full}
            onClose={() => {
              setEditing(false)
              void queryClient.invalidateQueries({ queryKey: FLOATING_KEY })
              reloadCanvas()
            }}
          />
        </Modal>
      )}
    </div>
  )
}

function Choice<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Record<K, string>
  value: K
  onChange: (value: K) => void
}) {
  const keys = Object.keys(options) as K[]
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-1 rounded-lg bg-[#f2f3f7] p-1 ${keys.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          onClick={() => onChange(k)}
          className={`h-7 rounded-md text-xs font-semibold ${value === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
        >
          {options[k]}
        </button>
      ))}
    </div>
  )
}
