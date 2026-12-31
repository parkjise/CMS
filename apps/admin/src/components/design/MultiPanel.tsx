import { type ReactNode, useState } from 'react'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useFreeMove } from '@/hooks/useFreeMove'
import { pathLabel } from '@/lib/fieldPath'
import { makeGroup, sharedGroup } from '@/lib/fieldGroup'
import { isMovableField } from '@/lib/fieldMove'
import type { SectionStyle } from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'
import { NumIn, Seg } from './ElementDesignPanel'
import { I } from './elementIcons'
import { Sec } from './elementPanelParts'
import { GroupSec } from './GroupSec'

const icon = (d: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {d}
  </svg>
)
const M = {
  grid: icon(
    <>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </>
  ),
  vt: icon(
    <>
      <path d="M4 4h16" />
      <rect x="7" y="7" width="4" height="12" rx="1" />
      <rect x="13" y="7" width="4" height="7" rx="1" />
    </>
  ),
  vm: icon(
    <>
      <path d="M4 12h16" />
      <rect x="7" y="5" width="4" height="14" rx="1" />
      <rect x="13" y="8" width="4" height="8" rx="1" />
    </>
  ),
  vb: icon(
    <>
      <path d="M4 20h16" />
      <rect x="7" y="5" width="4" height="12" rx="1" />
      <rect x="13" y="10" width="4" height="7" rx="1" />
    </>
  ),
  stack: icon(
    <>
      <rect x="5" y="4" width="14" height="6" rx="1" />
      <rect x="5" y="14" width="14" height="6" rx="1" />
    </>
  ),
  row: icon(
    <>
      <rect x="4" y="5" width="6" height="14" rx="1" />
      <rect x="14" y="5" width="6" height="14" rx="1" />
    </>
  ),
  gap: icon(
    <>
      <path d="M5 4h14M5 20h14" />
      <path d="M12 8v8M9 11l3-3 3 3M9 13l3 3 3-3" />
    </>
  ),
}

interface MultiPanelProps {
  section: DraftSection
  fields: string[]
  style: SectionStyle
  onChange: (after: SectionStyle, key: string, label: string) => void
}

/**
 * 여러 개 고름 (T-408a, 스튜디오 기획 16.3 · 목업 multiPanel) — Shift 로 고른 칸들.
 * 줄 맞추기 · 같은 간격은 옮기기를 켠 템플릿에서 글 · 버튼만 (사진 · 연결한 목록 칸은 제자리).
 * 디자인 붙이기는 고른 칸마다 — 종류가 맞는 모양만.
 */
export function MultiPanel({ section, fields, style, onChange }: MultiPanelProps) {
  const clip = useDesignStore((s) => s.designClip)
  const requestArrange = useDesignStore((s) => s.requestArrange)
  const freeMove = useFreeMove()
  const [dir, setDir] = useState<'v' | 'h'>('v')
  const [gap, setGap] = useState(24)
  const movable = fields.filter((f) => isMovableField(section, f))
  const canArrange = freeMove && movable.length > 1
  const arrange = (action: string, space?: number) =>
    requestArrange(section.id, movable, action, space)
  const group = sharedGroup(style, fields)
  // 묶기 (T-408b) — 지금 판에 보이는 차례대로(세로면 위부터, 가로면 왼쪽부터)
  const makeGroupNow = () => {
    const { boardLayouts, device } = useDesignStore.getState()
    const boxes = boardLayouts[device === 'mobile' ? 'mobile' : 'pc']?.fields ?? []
    const at = (f: string) => {
      const box = boxes.find((b) => b.sectionId === section.id && b.field === f)?.box
      return box ? (dir === 'v' ? box.top : box.left) : 0
    }
    const ordered = [...movable].sort((a, b) => at(a) - at(b))
    const after = makeGroup(style, ordered, dir, gap)
    if (after)
      onChange(after, 'groups', `${section.label} · ${ordered.length}개 자동 간격으로 묶음`)
  }

  return (
    <div className="fg-panel -mx-4 -mt-4" data-testid="multi-design">
      <div className="fg-top">
        <span className="ico">{M.grid}</span>
        <span className="t">
          {fields.length}개 고름
          <small>{section.label}</small>
        </span>
        <button
          type="button"
          className="fg-iconbtn"
          title={
            clip ? `디자인 붙이기 (⌘⌥V) — ${clip.label}` : '디자인 붙이기 (⌘⌥V) — 먼저 복사해요'
          }
          aria-label="고른 요소에 디자인 붙이기"
          disabled={!clip}
          style={clip ? undefined : { opacity: 0.35 }}
          onClick={() => useDesignStore.getState().keyHandler?.('pasteDesign')}
        >
          {I.paste}
        </button>
      </div>
      <div className="fg-scope">
        <span className="min-w-0 flex-1">Shift 를 누른 채 누르면 더하거나 빼요</span>
      </div>
      <Sec title="고른 요소">
        <ul className="space-y-0.5 text-xs text-slate-600" aria-label="고른 요소">
          {fields.map((f) => (
            <li key={f} className="truncate">
              {pathLabel(f)}
            </li>
          ))}
        </ul>
      </Sec>
      <Sec title="줄 맞추기">
        <div className="fg-row">
          <Seg
            label="가로 줄 맞추기"
            value=""
            disabled={!canArrange}
            options={[
              ['l', I.hl, '왼쪽 맞춤'],
              ['c', I.hc, '가운데 맞춤'],
              ['r', I.hr, '오른쪽 맞춤'],
            ]}
            onPick={(v) => arrange(v)}
          />
          <Seg
            label="세로 줄 맞추기"
            value=""
            disabled={!canArrange}
            options={[
              ['t', M.vt, '위 맞춤'],
              ['m', M.vm, '가운데 줄 맞춤'],
              ['b', M.vb, '아래 맞춤'],
            ]}
            onPick={(v) => arrange(v)}
          />
        </div>
      </Sec>
      <Sec title="같은 간격으로 놓기">
        <div className="fg-row">
          <Seg
            label="간격 방향"
            value={dir}
            disabled={!canArrange}
            options={[
              [
                'v',
                <>
                  {M.stack}
                  <span>세로로</span>
                </>,
                '세로로',
              ],
              [
                'h',
                <>
                  {M.row}
                  <span>가로로</span>
                </>,
                '가로로',
              ],
            ]}
            onPick={(v) => setDir(v === 'h' ? 'h' : 'v')}
          />
          <NumIn
            label="간격"
            ic={M.gap}
            unit="px"
            value={gap}
            min={0}
            max={400}
            onChange={(v) => setGap(v ?? 0)}
          />
        </div>
        <button
          type="button"
          className="fg-btn"
          disabled={!canArrange}
          style={canArrange ? undefined : { opacity: 0.45 }}
          onClick={() => arrange(dir, gap)}
        >
          {M.gap}
          <span>지금 한 번 맞추기</span>
        </button>
      </Sec>
      {group ? (
        <GroupSec section={section} group={group} style={style} onChange={onChange} />
      ) : (
        <Sec title="자동 간격으로 묶기">
          <button
            type="button"
            className="fg-btn blue"
            disabled={!canArrange}
            style={canArrange ? undefined : { opacity: 0.45 }}
            onClick={makeGroupNow}
          >
            <span>묶기</span>
          </button>
          <p className="fg-note" style={{ marginTop: 6 }}>
            위 방향 · 간격으로 묶어요. 묶으면 하나를 숨기거나 글이 길어져도 나머지가 저절로 같은
            간격을 지켜요.
          </p>
        </Sec>
      )}
      {!canArrange && (
        <p className="fg-note px-4 pb-3">
          {freeMove
            ? '줄 맞추기 · 같은 간격은 글 · 버튼이 2개 이상일 때 돼요. 사진 · 연결한 목록 칸은 제자리에 둬요.'
            : '이 템플릿은 아직 글을 옮길 수 없어서 줄 맞추기 · 같은 간격을 쓸 수 없어요.'}
        </p>
      )}
    </div>
  )
}
