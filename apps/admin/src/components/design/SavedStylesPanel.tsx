import { useEffect, useRef, useState } from 'react'
import { registerPanelHistory } from '@/lib/panelHistory'
import { ChevronDown, ChevronRight, RefreshCw } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  SAVED_STYLES_KEY,
  type SavedStylesView,
  useSavedStylesEditor,
} from '@/hooks/useSavedStyles'
import {
  EditHistory,
  PREVIEW_FONTS,
  SAVED_LIMITS,
  SAVED_NAME_MAX,
  type SavedColorId,
  type SavedStyles,
  type SavedText,
  type SavedTextId,
  extractSavedStyles,
  isLight,
  isSavedColorLink,
  resolveColor,
  setSavedColor,
  setSavedText,
  usageText,
} from '@/lib/savedStyles'
import { TEXT_FONT_OPTIONS, WEIGHT_OPTIONS, parseHexInput } from '@/lib/textStyle'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'
import { NumIn } from './ElementDesignPanel'
import { Sec } from './elementPanelParts'
import './elementPanel.css'

/**
 * 저장한 스타일 (T-414b, 스튜디오 기획 16.7-13) — 아무것도 안 골랐을 때 오른쪽 칸.
 * 색 4개 · 글자 스타일 4개. 처음엔 지금 디자인에서 뽑아 만들고, 고치면 연결한 글 · 버튼이 모든 페이지에서
 * 같이 바뀐다(판은 바로, 홈페이지는 [발행] 뒤). ⌘Z · ⇧⌘Z 는 이 칸이 보이는 동안 이 값부터.
 */
export function SavedStylesPanel() {
  const canEdit = useCanEdit()
  const queryClient = useQueryClient()
  const looks = useDesignStore(
    (s) => s.boardLooks[s.device] ?? s.boardLooks.pc ?? s.boardLooks.mobile
  )
  const palette = useDesignStore((s) => s.palette)
  const setChromeHistory = useDesignStore((s) => s.setChromeHistory)
  const { view, styles, usage, change } = useSavedStylesEditor({
    onError: () => toast.error('저장한 스타일을 저장하지 못했어요. 다시 시도해 주세요.'),
  })
  const history = useRef(new EditHistory<SavedStyles>())
  const [open, setOpen] = useState<SavedTextId | null>(null)
  // 화면이 다시 그려지기 전에 연달아 바꾸거나 ⌘Z 를 눌러도 — 늘 지금 값에서
  const latest = () => queryClient.getQueryData<SavedStylesView>(SAVED_STYLES_KEY)?.styles ?? null
  const latestRef = useRef(latest)
  latestRef.current = latest

  // 마지막으로 이 칸을 고친 뒤 블록을 또 고쳤으면 ⌘Z 는 블록부터 — 고친 차례대로 되돌린다
  const blockMark = useRef(0)
  const editedAt = useRef(0)
  const blockSteps = () => useDesignSessionStore.getState().past.length
  useEffect(
    () =>
      // 페이지 전체 움직임 칸과 ⌘Z 를 나눠 쓴다 (T-415b)
      registerPanelHistory(
        {
          undo: () => {
            if (blockSteps() > blockMark.current) return false
            const cur = latestRef.current()
            const prev = cur ? history.current.undo(cur) : null
            if (prev) change(prev)
            return Boolean(prev)
          },
          redo: () => {
            const cur = latestRef.current()
            const next = cur ? history.current.redo(cur) : null
            if (next) change(next)
            return Boolean(next)
          },
          lastAt: () => editedAt.current,
          blockNewer: () => blockSteps() > blockMark.current,
        },
        setChromeHistory
      ),
    [change, setChromeHistory]
  )

  if (view.isLoading) return null
  const put = (key: string, edit: (cur: SavedStyles) => SavedStyles) => {
    const cur = latest()
    if (!canEdit || !cur) return
    history.current.push(cur, key)
    blockMark.current = blockSteps()
    editedAt.current = Date.now()
    change(edit(cur))
  }
  const extract = () => {
    if (!canEdit) return
    const cur = latest()
    if (cur) history.current.push(cur, 'extract')
    blockMark.current = blockSteps()
    editedAt.current = Date.now()
    change(extractSavedStyles(looks, palette))
    toast.success(
      cur
        ? '지금 디자인에서 다시 뽑았어요 — ⌘Z 로 되돌려요'
        : '지금 디자인에서 색 4개 · 글자 스타일 4개를 만들었어요'
    )
  }

  return (
    <div className="fg-panel" data-testid="saved-styles">
      <Sec
        title="저장한 스타일"
        acts={
          styles && canEdit ? (
            <button
              type="button"
              title="지금 디자인에서 다시 뽑기"
              aria-label="지금 디자인에서 다시 뽑기"
              onClick={extract}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : undefined
        }
      >
        {!styles ? (
          <>
            <p className="fg-note">
              색 4개 · 글자 스타일 4개(큰 제목 · 중간 제목 · 본문 · 작은 글)를 지금 디자인에서 뽑아
              만들어요. 글 · 버튼을 연결해 두면 스타일 하나만 고쳐도 모든 페이지가 같이 바뀌어요.
            </p>
            <div className="fg-row one" style={{ marginTop: 8 }}>
              <button type="button" className="fg-btn" disabled={!canEdit} onClick={extract}>
                <span>지금 디자인에서 만들기</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="fg-lb">색 — 고치면 쓰는 곳이 모두 바뀌어요</div>
            {styles.colors.map((c) => (
              <ColorRow
                key={c.id}
                id={c.id}
                name={c.name}
                value={c.value}
                uses={usage[c.id]}
                disabled={!canEdit}
                onValue={(value) =>
                  put(`c.${c.id}.value`, (s) => setSavedColor(s, c.id, { value }))
                }
                onName={(name) => put(`c.${c.id}.name`, (s) => setSavedColor(s, c.id, { name }))}
              />
            ))}
            <div className="fg-lb" style={{ marginTop: 10 }}>
              글자 스타일
            </div>
            {styles.texts.map((t) => (
              <TextRow
                key={t.id}
                text={t}
                styles={styles}
                uses={usage[t.id]}
                open={open === t.id}
                disabled={!canEdit}
                onToggle={() => setOpen(open === t.id ? null : t.id)}
                onChange={(key, patch) =>
                  put(`t.${t.id}.${key}`, (s) => setSavedText(s, t.id, patch))
                }
              />
            ))}
            <p className="fg-note" style={{ marginTop: 8 }}>
              글 · 버튼을 골라 [글자 스타일] · 저장한 색으로 연결해요. 연결한 글을 따로 고치면 그
              글만 연결이 풀려요. [발행]해야 홈페이지에 나와요.
            </p>
          </>
        )}
      </Sec>
    </div>
  )
}

function ColorRow({
  id,
  name,
  value,
  uses,
  disabled,
  onValue,
  onName,
}: {
  id: SavedColorId
  name: string
  value: string
  uses: number | undefined
  disabled: boolean
  onValue: (v: string) => void
  onName: (v: string) => void
}) {
  const [hex, setHex] = useState(value.slice(1).toUpperCase())
  useEffect(() => setHex(value.slice(1).toUpperCase()), [value])
  return (
    <div
      className="mb-1.5 grid grid-cols-[minmax(0,1fr)_64px_40px] items-center gap-1.5"
      data-saved-color={id}
    >
      <label className="fg-in">
        <span className="fg-sw" style={{ background: value }}>
          <input
            type="color"
            aria-label={`${name} 색`}
            value={value}
            disabled={disabled}
            onChange={(e) => onValue(e.target.value.toLowerCase())}
          />
        </span>
        <input
          type="text"
          aria-label={`${id} 이름`}
          value={name}
          maxLength={SAVED_NAME_MAX}
          disabled={disabled}
          onChange={(e) => onName(e.target.value)}
        />
      </label>
      <label className="fg-in">
        <input
          type="text"
          aria-label={`${name} 색 값`}
          value={hex}
          maxLength={7}
          disabled={disabled}
          onChange={(e) => {
            setHex(e.target.value)
            const next = parseHexInput(e.target.value)
            if (next && next.toLowerCase() !== value) onValue(next.toLowerCase())
          }}
        />
      </label>
      <span className="fg-note text-right">{usageText(uses)}</span>
    </div>
  )
}

function TextRow({
  text,
  styles,
  uses,
  open,
  disabled,
  onToggle,
  onChange,
}: {
  text: SavedText
  styles: SavedStyles
  uses: number | undefined
  open: boolean
  disabled: boolean
  onToggle: () => void
  onChange: (key: string, patch: Partial<Omit<SavedText, 'id'>>) => void
}) {
  const color = resolveColor(text.color, styles) ?? '#111111'
  const colorPick = isSavedColorLink(text.color) ? text.color : 'custom'
  return (
    <div className="mb-1.5 rounded-md border border-[#eee]" data-saved-text={text.id}>
      <button
        type="button"
        className="flex w-full items-center gap-1.5 px-2 py-1.5 text-left"
        aria-expanded={open}
        aria-label={`${text.name} 고치기`}
        onClick={onToggle}
      >
        {open ? (
          <ChevronDown className="h-3 w-3 shrink-0" aria-hidden />
        ) : (
          <ChevronRight className="h-3 w-3 shrink-0" aria-hidden />
        )}
        <span className="min-w-0 flex-1 truncate">
          <span
            className={isLight(color) ? 'rounded-[3px] bg-[#2c2c2c] px-1' : undefined}
            style={{
              fontFamily: PREVIEW_FONTS[text.font],
              fontWeight: text.weight,
              fontSize: Math.min(text.size, 22),
              lineHeight: 1.25,
              color,
            }}
          >
            {text.name}
          </span>
        </span>
        <span className="fg-note shrink-0">
          {text.size}px · {usageText(uses)}
        </span>
      </button>
      {open && (
        <div className="border-t border-[#eee] px-2 py-2">
          <div className="fg-row">
            <label className="fg-in" title="이름">
              <input
                type="text"
                aria-label={`${text.id} 이름`}
                value={text.name}
                maxLength={SAVED_NAME_MAX}
                disabled={disabled}
                onChange={(e) => onChange('name', { name: e.target.value })}
              />
            </label>
            <label className="fg-in fg-sel">
              <select
                aria-label={`${text.name} 글꼴`}
                value={text.font}
                disabled={disabled}
                onChange={(e) => onChange('font', { font: e.target.value as SavedText['font'] })}
              >
                {TEXT_FONT_OPTIONS.filter((o) => o.value).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="fg-row">
            <NumIn
              label={`${text.name} 크기 (PC)`}
              ic="PC"
              unit="px"
              value={text.size}
              min={SAVED_LIMITS.size[0]}
              max={SAVED_LIMITS.size[1]}
              onChange={(v) => v !== undefined && !disabled && onChange('size', { size: v })}
            />
            <NumIn
              label={`${text.name} 크기 (휴대폰)`}
              ic="휴"
              unit="px"
              value={text.mobileSize}
              min={SAVED_LIMITS.size[0]}
              max={SAVED_LIMITS.size[1]}
              onChange={(v) =>
                v !== undefined && !disabled && onChange('mobileSize', { mobileSize: v })
              }
            />
          </div>
          <div className="fg-row">
            <label className="fg-in fg-sel">
              <select
                aria-label={`${text.name} 굵기`}
                value={String(text.weight)}
                disabled={disabled}
                onChange={(e) => onChange('weight', { weight: Number(e.target.value) })}
              >
                {/* 뽑은 굵기가 목록에 없으면(100 · 200 · 900) 그 값도 */}
                {!WEIGHT_OPTIONS.some((o) => o.value === text.weight) && (
                  <option value={text.weight}>{text.weight}</option>
                )}
                {WEIGHT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <NumIn
              label={`${text.name} 줄 높이`}
              ic="↕"
              unit="px"
              value={text.lineHeight}
              min={SAVED_LIMITS.lineHeight[0]}
              max={SAVED_LIMITS.lineHeight[1]}
              onChange={(v) =>
                v !== undefined && !disabled && onChange('lineHeight', { lineHeight: v })
              }
            />
          </div>
          <div className="fg-row">
            <NumIn
              label={`${text.name} 글자 사이`}
              ic="↔"
              unit="px"
              step={0.1}
              value={text.letterSpacing}
              min={SAVED_LIMITS.letterSpacing[0]}
              max={SAVED_LIMITS.letterSpacing[1]}
              onChange={(v) =>
                v !== undefined && !disabled && onChange('letterSpacing', { letterSpacing: v })
              }
            />
            <label className="fg-in fg-sel">
              <span className="fg-sw" style={{ background: color }} />
              <select
                aria-label={`${text.name} 색`}
                value={colorPick}
                disabled={disabled}
                onChange={(e) =>
                  onChange('color', { color: e.target.value === 'custom' ? color : e.target.value })
                }
              >
                {styles.colors.map((c) => (
                  <option key={c.id} value={`@${c.id}`}>
                    {c.name}
                  </option>
                ))}
                <option value="custom">직접 고른 색</option>
              </select>
            </label>
          </div>
          {colorPick === 'custom' && (
            <div className="fg-row one">
              <label className="fg-in">
                <span className="fg-sw" style={{ background: color }}>
                  <input
                    type="color"
                    aria-label={`${text.name} 직접 고른 색`}
                    value={color}
                    disabled={disabled}
                    onChange={(e) => onChange('color', { color: e.target.value.toLowerCase() })}
                  />
                </span>
                <span className="fg-note">{color.toUpperCase()}</span>
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
