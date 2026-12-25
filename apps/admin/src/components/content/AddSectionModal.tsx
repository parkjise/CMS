import { useEffect, useState } from 'react'
import { Button, Input, Modal, toast } from '@cms/ui'
import { type SectionLimits, useCreateSection } from '@/hooks/useSections'
import { pickErrorMessage } from '@/lib/errorMessages'
import { type BlockMode, useAddBlockSection, useContentBlocks } from '@/hooks/useContentBlocks'
import { CONTENT_MANAGE } from '@/hooks/useContentTypes'
import { useFeatureOn } from '@/lib/navItems'
import { sectionTileInfo } from '@/lib/sectionTiles'
import { SectionSketch } from './SectionSketch'

/** 공통 블록에서 더하기 (T-260) — 종류 칸 값 */
const BLOCK_PREFIX = 'block:'

interface AddSectionModalProps {
  open: boolean
  limits: SectionLimits
  /** 넣을 페이지 (T-241) — 없으면 홈 */
  pageKey?: string
  onClose: () => void
  /** 넣을 자리 안내 (T-378a, 스튜디오 블록 사이 ＋) — 창 위와 완료 알림에 보인다. 없으면 맨 아래 */
  placeText?: string
}

/** 종류 칸 값 — 코드형 사진+글은 배치(variant)마다 따로 (T-241) */
const kindOf = (t: { section_type: string; variant?: string | null }) =>
  t.variant ? `${t.section_type}:${t.variant}` : t.section_type

/** 섹션 추가 — 종류는 서버가 알려 준 addable_types 중에서 (기획서 AD-02, T-037-A) */
export function AddSectionModal({ open, limits, pageKey = 'home', onClose, placeText }: AddSectionModalProps) {
  const create = useCreateSection()
  const addBlock = useAddBlockSection()
  const contentsOn = useFeatureOn(CONTENT_MANAGE)
  const addableTypes = new Set(limits.addable_types.map((t) => t.section_type))
  // 이 페이지 템플릿이 그릴 수 있는 종류의 블록만
  const blocks = (useContentBlocks(open && contentsOn).data ?? []).filter((b) =>
    addableTypes.has(b.section_type)
  )
  const [kind, setKind] = useState('')
  const [label, setLabel] = useState('')
  const [mode, setMode] = useState<BlockMode>('reference')
  const pickedBlock = kind.startsWith(BLOCK_PREFIX)
    ? blocks.find((b) => `${BLOCK_PREFIX}${b.id}` === kind)
    : undefined

  useEffect(() => {
    if (open) {
      setKind(limits.addable_types[0] ? kindOf(limits.addable_types[0]) : '')
      setLabel('')
      setMode('reference')
    }
  }, [open, limits.addable_types])

  const handleSubmit = () => {
    if (pickedBlock) {
      addBlock.mutate(
        { id: pickedBlock.id, page_key: pageKey, mode },
        {
          onSuccess: () => {
            toast.success(`공통 블록 '${pickedBlock.name}'으로 섹션을 추가했습니다.`)
            onClose()
          },
          onError: (err) => toast.error(pickErrorMessage(err, '섹션을 추가하지 못했습니다.')),
        }
      )
      return
    }
    const picked = limits.addable_types.find((t) => kindOf(t) === kind)
    if (!picked) return
    create.mutate(
      {
        section_type: picked.section_type,
        variant: picked.variant ?? undefined,
        label: label.trim() || undefined,
        page_key: pageKey,
      },
      {
        onSuccess: (section) => {
          toast.success(`'${section.label}' 섹션을 추가했습니다. ${placeText ?? '이 페이지 맨 아래에 보입니다.'}`)
          onClose()
        },
        onError: (err) => {
          toast.error(pickErrorMessage(err, '섹션을 추가하지 못했습니다.'))
        },
      }
    )
  }

  const remaining = limits.limit === null ? null : Math.max(limits.limit - limits.count, 0)

  return (
    <Modal open={open} onClose={onClose} title="섹션 추가" size="lg">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          handleSubmit()
        }}
      >
        {placeText && (
          <p className="rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-800" data-testid="add-place">
            {placeText}
          </p>
        )}
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-slate-900">
            어떤 섹션을 추가할까요?
          </legend>
          {/* 섹션 라이브러리 타일 (T-294, 원본 PM-04) — 도식 그림 · 이름 · 한 줄 설명 */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="section-library">
            {limits.addable_types.map((t) => {
              const info = sectionTileInfo(t.section_type, t.variant)
              const id = `section-kind-${kindOf(t)}`
              return (
                <label
                  key={kindOf(t)}
                  className="flex cursor-pointer flex-col gap-2 rounded-lg border border-slate-200 p-2.5 text-sm transition hover:border-slate-300 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-300"
                >
                  <SectionSketch shape={info.shape} />
                  <span className="flex items-start gap-1.5">
                    <input
                      type="radio"
                      name="section-type"
                      className="mt-0.5"
                      value={kindOf(t)}
                      checked={kind === kindOf(t)}
                      onChange={() => setKind(kindOf(t))}
                      aria-label={t.label}
                      aria-describedby={id}
                    />
                    <span className="min-w-0">
                      <span className="block font-medium text-slate-900">{t.label}</span>
                      <span id={id} className="block text-xs text-slate-500">
                        {info.description}
                      </span>
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        {blocks.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium text-slate-900">공통 블록에서</legend>
            <div className="grid gap-2">
              {blocks.map((b) => (
                <label
                  key={b.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-violet-500 has-[:checked]:bg-violet-50"
                >
                  <input
                    type="radio"
                    name="section-type"
                    value={`${BLOCK_PREFIX}${b.id}`}
                    checked={kind === `${BLOCK_PREFIX}${b.id}`}
                    onChange={() => setKind(`${BLOCK_PREFIX}${b.id}`)}
                  />
                  {b.name}
                  <span className="text-xs text-slate-400">
                    {b.type_label} · {b.usage.length}곳에서 사용
                  </span>
                </label>
              ))}
            </div>
            {pickedBlock && (
              <div className="space-y-1 text-sm" role="radiogroup" aria-label="블록 쓰는 방식">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="block-mode"
                    checked={mode === 'reference'}
                    onChange={() => setMode('reference')}
                  />
                  함께 쓰기 — 블록을 고치면 이 섹션도 바뀌어요
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="block-mode"
                    checked={mode === 'copy'}
                    onChange={() => setMode('copy')}
                  />
                  복사해서 쓰기 — 값만 가져오고 이후 따로
                </label>
              </div>
            )}
          </fieldset>
        )}

        {!pickedBlock && (
          <div className="space-y-1.5">
            <label htmlFor="new-section-label" className="text-sm font-medium text-slate-700">
              섹션 이름 (선택)
            </label>
            <Input
              id="new-section-label"
              value={label}
              maxLength={100}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="비워 두면 종류 이름으로"
            />
          </div>
        )}

        <p className="text-xs text-slate-500">
          시작 문구가 들어간 채로 맨 아래에 추가됩니다. 저장 후 내용을 바꿔 주세요.
          {remaining !== null && ` (앞으로 ${remaining}개 더 추가할 수 있어요)`}
        </p>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" disabled={!kind || create.isPending || addBlock.isPending}>
            {create.isPending || addBlock.isPending ? '추가 중...' : '추가'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
