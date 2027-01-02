import { Play } from 'lucide-react'
import { usePageMotionControls } from '@/hooks/usePageMotionControls'
import {
  MOTION_TRANS,
  type MotionTrans,
  type PageMotion,
  SMOOTH_AMT,
  TRANS_LABEL,
} from '@/lib/scrollScene'
import { useDesignStore } from '@/stores/designStore'
import { Fill, NumIn, Seg } from './ElementDesignPanel'
import { Sec, Tog } from './elementPanelParts'

/** 켜고 끄기 · 세기 · 막대 색 · 넘어가기 — 칸 · 편집기 창이 같은 줄 */
export function PageMotionFields({
  motion,
  put,
  compact = false,
}: {
  motion: PageMotion
  put: (patch: Partial<PageMotion>, key: string) => void
  compact?: boolean
}) {
  return (
    <>
      <Tog
        label="부드러운 스크롤"
        on={motion.smooth}
        onToggle={() => put({ smooth: !motion.smooth }, 'smooth')}
      />
      {motion.smooth && !compact && (
        <div className="fg-range">
          <input
            type="range"
            aria-label="부드러운 스크롤 세기 막대"
            min={SMOOTH_AMT.min}
            max={SMOOTH_AMT.max}
            value={motion.smoothAmt}
            onChange={(e) => put({ smoothAmt: Number(e.target.value) }, 'smoothAmt')}
          />
          <NumIn
            label="부드러운 스크롤 세기"
            unit="%"
            value={motion.smoothAmt}
            min={SMOOTH_AMT.min}
            max={SMOOTH_AMT.max}
            onChange={(v) => v !== undefined && put({ smoothAmt: v }, 'smoothAmt')}
          />
        </div>
      )}
      <Tog
        label={compact ? '한 화면씩 넘기기' : '한 화면씩 넘기기 (섹션마다 멈춤)'}
        on={motion.snap}
        onToggle={() => put({ snap: !motion.snap }, 'snap')}
      />
      <Tog
        label={compact ? '스크롤 진행 막대' : '위에 스크롤 진행 막대'}
        on={motion.progress}
        onToggle={() => put({ progress: !motion.progress }, 'progress')}
      />
      {motion.progress && !compact && (
        <Fill
          label="진행 막대 색"
          value={motion.pcolor}
          palette={false}
          onChange={(pcolor) => put({ pcolor }, 'pcolor')}
        />
      )}
      <div className="fg-lb mt-1.5">섹션 사이 넘어가기</div>
      <div className="fg-row one">
        <Seg
          label="섹션 사이 넘어가기"
          value={motion.trans}
          options={MOTION_TRANS.map((k) => [k, TRANS_LABEL[k]])}
          onPick={(v) => put({ trans: v as MotionTrans }, 'trans')}
        />
      </div>
    </>
  )
}

/**
 * 페이지 전체 움직임 (T-415b, 기획 16.5 · 목업) — 아무것도 안 골랐을 때. 코드형 템플릿만(홈페이지가 코드형에서 그린다).
 * 고치면 초안, 그 페이지를 [발행]하면 홈페이지에 나온다.
 */
export function PageMotionSec({ pageId }: { pageId: string }) {
  const setSceneOpen = useDesignStore((s) => s.setSceneOpen)
  const { view, motion, put, canEdit } = usePageMotionControls(pageId)
  if (view.isLoading) return null
  return (
    <div className="border-b border-[#e6e6e6] px-4 py-3" data-testid="page-motion">
      <div className="fg-panel">
        <Sec title="페이지 전체 움직임">
          <fieldset disabled={!canEdit} className="min-w-0">
            <PageMotionFields motion={motion} put={put} />
          </fieldset>
          <button type="button" className="fg-btn blue mt-2.5" onClick={() => setSceneOpen(true)}>
            <Play className="h-3.5 w-3.5" aria-hidden />
            <span>스크롤 장면 편집기 열기</span>
          </button>
          <p className="fg-note mt-1.5">
            섹션마다 스크롤 장면을 정하고, 페이지 전체가 스크롤에 맞춰 어떻게 움직이는지 한 번에
            봐요.
            {view.data?.has_draft && ' 고친 움직임은 이 페이지를 [발행]하면 홈페이지에 나와요.'}
          </p>
        </Sec>
      </div>
    </div>
  )
}
