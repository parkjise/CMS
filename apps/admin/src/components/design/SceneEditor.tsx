import { useEffect, useRef, useState } from 'react'
import { Modal } from '@cms/ui'
import type { Page } from '@/hooks/usePages'
import { useAuthStore } from '@/stores/authStore'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { usePreviewPage } from '@/hooks/usePages'
import { buildSectionDraftUrl } from '@/lib/previewUrl'
import {
  PINNED_SCENES,
  SCENE_LEN,
  type SectionScene,
  pickScene,
  sceneOf,
  sceneScrollMessage,
  setScene,
} from '@/lib/scrollScene'
import type { SectionStyle } from '@/lib/styleSchema'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useDesignStore } from '@/stores/designStore'
import { NumIn } from './ElementDesignPanel'
import { usePageMotionControls } from '@/hooks/usePageMotionControls'
import { PageMotionFields } from './PageMotionSec'
import { SceneSelect } from './SceneSec'

/** 작은 화면 — PC 1440 × 900 을 이 폭으로 줄여 보여 준다 */
const VIEW_W = 300
const PAGE_W = 1440
const PAGE_H = 900
/** 맨 위에서 맨 아래까지 저절로 내려가는 시간 */
const PLAY_MS = 14000
/** 고친 뒤 미리 보기를 새로 불러오기까지 */
const RELOAD_MS = 900

interface Props {
  page: Page
  sections: DraftSection[]
}

/**
 * 스크롤 장면 편집기 (T-415b, 기획 16.5 · 목업) — 왼쪽에서 섹션마다 장면을 고르고, 오른쪽 작은 화면이
 * 실제 초안 미리보기를 저절로 스크롤하며 보여 준다. 막대를 끌면 그곳에서 멈춰 본다.
 */
export function SceneEditor({ page, sections }: Props) {
  const open = useDesignStore((s) => s.sceneOpen)
  const setOpen = useDesignStore((s) => s.setSceneOpen)
  if (!open) return null
  return <SceneWindow page={page} sections={sections} onClose={() => setOpen(false)} />
}

function SceneWindow({ page, sections, onClose }: Props & { onClose: () => void }) {
  const canEdit = useCanEdit()
  const { apply, flush } = useDesignSession(page.id)
  const { motion, put } = usePageMotionControls(page.id)
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  const { mutateAsync: requestPreview } = usePreviewPage()
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [edits, setEdits] = useState(0)
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(true)
  const frame = useRef<HTMLIFrameElement>(null)
  const tRef = useRef(0)
  const top = sections.filter((s) => !s.parent_section_id)

  // 처음 · 고친 뒤 — 저장을 마치고 미리보기 주소를 새로 받는다 (10분 토큰)
  useEffect(() => {
    let alive = true
    const timer = window.setTimeout(
      async () => {
        await flush()
        try {
          const { token, page_key } = await requestPreview(page.id)
          if (alive)
            setSrc(`${buildSectionDraftUrl(tenantSlug, token, page_key)}&scene=${Date.now()}`)
        } catch {
          if (alive) setFailed(true)
        }
      },
      edits ? RELOAD_MS : 0
    )
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [edits, flush, page.id, requestPreview, tenantSlug])

  // 저절로 스크롤 — 작은 화면에 위치를 보낸다
  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const next = (tRef.current + Math.min(60, now - last) / PLAY_MS) % 1
      last = now
      tRef.current = next
      setT(next)
      raf = window.requestAnimationFrame(step)
    }
    raf = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(raf)
  }, [playing])
  useEffect(() => {
    frame.current?.contentWindow?.postMessage(sceneScrollMessage(t), '*')
  }, [t])

  const putScene = (section: DraftSection, next: SectionScene | null, what: string) => {
    if (!canEdit) return
    const style = section.style as SectionStyle
    apply(
      {
        kind: 'style',
        sectionId: section.id,
        key: 'scene',
        label: `${section.label} · 스크롤 장면 ${what}`,
        before: style,
        after: setScene(style, next),
      },
      { reload: false }
    )
    setEdits((n) => n + 1)
  }
  const putMotion: typeof put = (patch, key) => {
    put(patch, key)
    setEdits((n) => n + 1)
  }
  const k = VIEW_W / PAGE_W

  return (
    <Modal open onClose={onClose} title={`스크롤 장면 · ${page.title} · PC`} size="2xl">
      <div
        className="fg-panel grid gap-4 md:grid-cols-[minmax(0,1fr)_auto]"
        data-testid="scene-editor"
      >
        <div className="min-w-0 space-y-3">
          <fieldset disabled={!canEdit} className="min-w-0 space-y-1.5">
            <div className="fg-lb">섹션마다 스크롤 장면 고르기</div>
            {top.map((section) => {
              const scene = sceneOf(section.style as SectionStyle)
              return (
                <div
                  key={section.id}
                  className="flex items-center gap-2"
                  data-scene-row={section.id}
                >
                  <b
                    className="w-28 shrink-0 truncate text-xs text-slate-800"
                    title={section.label}
                  >
                    {section.label}
                  </b>
                  <div className="min-w-[190px] flex-1">
                    <SceneSelect
                      label={`${section.label} 스크롤 장면`}
                      value={scene?.kind ?? 'none'}
                      onPick={(kind) => putScene(section, pickScene(scene, kind), '바꿈')}
                    />
                  </div>
                  {scene && PINNED_SCENES.includes(scene.kind) ? (
                    <div className="w-[76px] shrink-0">
                      <NumIn
                        label={`${section.label} 머무는 길이`}
                        unit="화면"
                        value={scene.len}
                        min={SCENE_LEN.min}
                        max={SCENE_LEN.max}
                        onChange={(v) =>
                          v !== undefined && putScene(section, { ...scene, len: v }, '머무는 길이')
                        }
                      />
                    </div>
                  ) : (
                    <span className="w-[76px] shrink-0" />
                  )}
                </div>
              )
            })}
          </fieldset>
          <fieldset disabled={!canEdit} className="min-w-0 border-t border-slate-100 pt-2.5">
            <div className="fg-lb">페이지 전체</div>
            <PageMotionFields motion={motion} put={putMotion} compact />
          </fieldset>
        </div>
        <div className="space-y-2">
          <div
            className="relative overflow-hidden rounded-md border border-slate-200 bg-slate-50"
            // 작은 화면 크기 — PC 화면 비율을 줄인 값 (Tailwind 로 표현할 수 없는 값)
            style={{ width: VIEW_W, height: PAGE_H * k }}
          >
            {src && !failed && (
              <iframe
                ref={frame}
                title="스크롤 장면 미리 보기"
                src={src}
                onLoad={() =>
                  frame.current?.contentWindow?.postMessage(sceneScrollMessage(tRef.current), '*')
                }
                className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
                style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${k})` }}
              />
            )}
            {failed && (
              <p className="p-3 text-xs text-slate-500">
                미리 보기를 열지 못했어요. 창을 닫았다 다시 열어 주세요.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="fg-btn !w-auto shrink-0 px-2"
              aria-pressed={playing}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? '❚❚ 멈춤' : '▶ 재생'}
            </button>
            <input
              type="range"
              aria-label="미리 보기 스크롤 위치"
              className="flex-1"
              min={0}
              max={1000}
              value={Math.round(t * 1000)}
              onChange={(e) => {
                setPlaying(false)
                tRef.current = Number(e.target.value) / 1000
                setT(tRef.current)
              }}
            />
            <span className="fg-note w-9 text-right">{Math.round(t * 100)}%</span>
          </div>
          <p className="fg-note" style={{ width: VIEW_W }}>
            스크롤을 저절로 내려 보여 줘요. 막대를 끌면 원하는 곳에서 멈춰 봐요. 고치면 잠깐 뒤 새로
            불러와요.
          </p>
        </div>
      </div>
      <div className="fg-panel mt-4 flex justify-end">
        <button type="button" className="fg-btn blue !w-auto px-4" onClick={onClose}>
          다 됐어요
        </button>
      </div>
    </Modal>
  )
}
