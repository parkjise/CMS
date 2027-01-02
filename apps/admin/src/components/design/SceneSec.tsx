import { Play } from 'lucide-react'
import type { DraftSection } from '@/hooks/usePageDraft'
import {
  PINNED_SCENES,
  SCENE_KINDS,
  SCENE_LABEL,
  SCENE_LEN,
  SCENE_NOTE,
  type SceneKind,
  type SectionScene,
  pickScene,
  sceneOf,
  setScene,
} from '@/lib/scrollScene'
import type { SectionStyle } from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'
import { Fill, NumIn } from './ElementDesignPanel'
import { Sec, Tog } from './elementPanelParts'
import type { StyleChange } from './TextStyleControls'

interface Props {
  section: DraftSection
  style: SectionStyle
  onChange: StyleChange
}

/** 장면 고르기 — 섹션 칸 · 편집기 창이 함께 쓴다 */
export function SceneSelect({
  label,
  value,
  onPick,
}: {
  label: string
  value: SceneKind | 'none'
  onPick: (kind: SceneKind | 'none') => void
}) {
  return (
    <label className="fg-in">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onPick(e.target.value as SceneKind | 'none')}
      >
        {(['none', ...SCENE_KINDS] as const).map((k) => (
          <option key={k} value={k}>
            {SCENE_LABEL[k]}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * 섹션 스크롤 장면 (T-415b, 기획 16.5 · 목업) — 저장은 style.scene, 블록 디자인과 같이 초안 · 발행.
 * 판에서는 움직이지 않고 보라색 표시만. [페이지 전체 장면 보기] 로 편집기 창.
 */
export function SceneSec({ section, style, onChange }: Props) {
  const setSceneOpen = useDesignStore((s) => s.setSceneOpen)
  const scene = sceneOf(style)
  const kind = scene?.kind ?? 'none'
  const put = (next: SectionScene | null, key: string, what: string) =>
    onChange(setScene(style, next), `scene.${key}`, `${section.label} · 스크롤 장면 ${what}`)

  return (
    <div
      className="fg-panel overflow-hidden rounded-md border border-slate-200"
      data-testid="scene-design"
    >
      <Sec title="스크롤 장면">
        <div className="fg-row one">
          <SceneSelect
            label="스크롤 장면"
            value={kind}
            onPick={(k) => put(pickScene(scene, k), 'kind', k === 'none' ? '없앰' : SCENE_LABEL[k])}
          />
        </div>
        {scene && PINNED_SCENES.includes(scene.kind) && (
          <>
            <div className="fg-lb mt-1.5">얼마나 머물까요</div>
            <div className="fg-range">
              <input
                type="range"
                aria-label="머무는 길이 막대"
                min={SCENE_LEN.min}
                max={SCENE_LEN.max}
                value={scene.len}
                onChange={(e) =>
                  put({ ...scene, len: Number(e.target.value) }, 'len', '머무는 길이')
                }
              />
              <NumIn
                label="머무는 길이"
                unit="화면"
                value={scene.len}
                min={SCENE_LEN.min}
                max={SCENE_LEN.max}
                onChange={(v) => v !== undefined && put({ ...scene, len: v }, 'len', '머무는 길이')}
              />
            </div>
            <Tog
              label="휴대폰에서도 그대로"
              on={scene.mobile}
              onToggle={() => put({ ...scene, mobile: !scene.mobile }, 'mobile', '휴대폰')}
            />
            {!scene.mobile && (
              <p className="fg-note">휴대폰은 화면이 좁아 서서히 나타나기로 바꿔 보여 줘요.</p>
            )}
          </>
        )}
        {scene?.kind === 'bgchange' && (
          <>
            <div className="fg-lb">바뀔 색</div>
            <Fill
              label="바뀔 색"
              value={scene.to}
              onChange={(to) => put({ ...scene, to }, 'to', '바뀔 색')}
            />
          </>
        )}
        <p className="fg-note mt-1.5">{SCENE_NOTE[kind]}</p>
        <button type="button" className="fg-btn mt-1.5" onClick={() => setSceneOpen(true)}>
          <Play className="h-3.5 w-3.5" aria-hidden />
          <span>페이지 전체 장면 보기</span>
        </button>
      </Sec>
    </div>
  )
}
