import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useChooseLook, usePreviewHandlers, UNDO_TOAST_MS } from '@/hooks/useChooseLook'
import { useDesignSession } from '@/hooks/useDesignSession'
import { useLibraryInsert } from '@/hooks/useLibraryInsert'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useTemplateLooks } from '@/hooks/useTemplateLooks'
import { LOOK_KEY } from '@/lib/designOps'
import { type LibraryKind, sectionKind } from '@/lib/designLibrary'
import { type LookOption, currentLook, lookKindOf, styleWithLook, tagText } from '@/lib/looks'
import type { SectionStyle } from '@/lib/styleSchema'

interface LibraryLookSwapProps {
  page: Page
  section: DraftSection
  /** 이 페이지에 더 넣을 수 있는 종류 — [대신 새로 넣기] */
  addable: LibraryKind[]
  canAdd: boolean
}

/**
 * 디자인 라이브러리 — 고른 블록의 다른 모양 (T-388b, 목업 3장 ①).
 * [교체] 는 그 블록 모양을 바꾸고, [대신 새로 넣기] 는 지금 블록을 두고 그 모양으로 하나 더 넣는다.
 * 카드에 마우스를 올리면 캔버스에서 미리 본다.
 */
export function LibraryLookSwap({ page, section, addable, canAdd }: LibraryLookSwapProps) {
  const looks = useTemplateLooks()
  const canEdit = useCanEdit()
  const choose = useChooseLook(page.id)
  const preview = usePreviewHandlers()
  const { insert, undo, busy } = useLibraryInsert(page)
  const { apply, flush } = useDesignSession(page.id)
  const group = looks.data?.blocks?.[lookKindOf(section)]
  if (!group) return null
  const current = currentLook(group, section.style as SectionStyle | null)
  const kind = sectionKind(section)
  const insertable =
    canAdd &&
    addable.some(
      (k) => k.section_type === kind.section_type && (k.variant ?? null) === (kind.variant ?? null)
    )

  const addCopy = async (look: LookOption) => {
    const fresh = await insert({ ...kind, label: section.label }, section.id)
    if (!fresh) return
    if (look.key !== group.default) {
      const style = (fresh.style ?? {}) as SectionStyle
      apply(
        {
          kind: 'style',
          sectionId: fresh.id,
          key: LOOK_KEY,
          label: `${fresh.label} · 디자인 ‘${look.label}’`,
          before: style,
          after: styleWithLook(style, group, look.key),
        },
        { reload: true }
      )
      await flush()
    }
    toast.action(
      `‘${look.label}’ 모양으로 하나 더 넣었어요.`,
      { label: '되돌리기', onClick: () => void undo(fresh.id) },
      { duration: UNDO_TOAST_MS }
    )
  }

  return (
    <section aria-labelledby="lib-look-swap" className="space-y-2 rounded-lg bg-[#f5f8ff] p-2.5">
      <h3 id="lib-look-swap" className="text-xs font-semibold text-slate-700">
        ‘{section.label}’ 다른 디자인
      </h3>
      <ul className="space-y-1.5">
        {group.looks.map((look) => {
          const on = look.key === current
          return (
            <li
              key={look.key}
              {...preview(section.id, look)}
              className={`rounded-lg border bg-white p-2 ${on ? 'border-blue-600' : 'border-[#e6e6e6] hover:border-[#0d99ff]'}`}
            >
              <b className="block text-[13px] text-slate-900">{look.label}</b>
              {tagText(look.tags) && (
                <small className="block text-[11px] text-slate-500">{tagText(look.tags)}</small>
              )}
              <div className="mt-1.5 flex flex-wrap gap-1">
                {on ? (
                  <span className="inline-flex h-7 items-center rounded-md bg-slate-100 px-2 text-xs text-slate-600">
                    쓰는 중
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`${look.label}(으)로 교체`}
                    aria-disabled={!canEdit}
                    onClick={() => canEdit && choose(section, group, look)}
                    className="h-7 rounded-md bg-blue-600 px-2.5 text-xs font-medium text-white hover:bg-blue-700 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                  >
                    교체
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`${look.label} 모양으로 대신 새로 넣기`}
                  disabled={!insertable || busy}
                  title={
                    insertable
                      ? '지금 블록은 두고 아래에 하나 더 넣어요'
                      : '이 페이지에는 더 넣을 수 없어요'
                  }
                  onClick={() => void addCopy(look)}
                  className="h-7 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  대신 새로 넣기
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {!canEdit && (
        <p className="text-[11px] text-slate-500">보기 전용 계정이라 미리 보기만 돼요.</p>
      )}
    </section>
  )
}
