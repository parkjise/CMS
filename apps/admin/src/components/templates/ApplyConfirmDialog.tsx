import { useEffect, useState } from 'react'
import { Link, useInRouterContext } from 'react-router'
import { Button, Modal } from '@cms/ui'
import {
  useSwitchDetail,
  type ContentMode,
  type TemplateItem,
  type TemplateSwitchImpact,
} from '@/hooks/useTemplates'
import KeepStyleOption from './KeepStyleOption'
import { SwitchDetailPanel } from './SwitchDetailPanel'

interface ApplyConfirmDialogProps {
  template: TemplateItem | null
  /** 바꾸면 보관 · 되살림 · 새로 시작하는 수 (T-308) — 못 읽었으면 없음 */
  impact?: TemplateSwitchImpact
  /** 아직 템플릿을 적용한 적 없는 새 사업체 — 지킬 내용이 없으니 샘플로 시작을 추천 (T-324) */
  fresh?: boolean
  isApplying: boolean
  /** keepStyle: 내가 정한 블록 디자인도 옮기기 (T-373) — 내 콘텐츠 유지일 때만 */
  onConfirm: (contentMode: ContentMode, keepStyle: boolean) => void
  onClose: () => void
}

/**
 * 템플릿 적용 확인 (AD-06, 기획서 11.8)
 * - 기본: 내 콘텐츠 유지 (디자인만 교체, 코드형은 새 템플릿에만 있는 섹션을 샘플로 추가)
 * - 샘플이 있는 템플릿: '샘플로 교체' 선택 가능 → 경고 문구 + 버튼 문구 변경
 * - 템플릿별 구성 보관 (T-308, 11.12): 보관되는 블록 · 되살아나는 구성 · 처음 구성으로
 *   시작하는 페이지 수를 알린다
 * - 바뀌는 내용 자세히 보기 (T-354): 페이지 · 블록 · 메뉴 · 페이지 설정마다 결과와 이유
 * - 내 콘텐츠를 지키는 코드형 전환은 [미리보기에서 확인하고 적용]이 먼저 (T-363) —
 *   [적용하기]도 서버에서 같은 검사(막힌 블록 · 주소 충돌 · 발행 안 한 수정)를 거친다
 * - 내가 정한 디자인 유지 (T-373): 기본 꺼짐, 켜면 못 옮기는 값을 미리 보여 준다
 */
export function ApplyConfirmDialog({
  template,
  impact,
  fresh = false,
  isApplying,
  onConfirm,
  onClose,
}: ApplyConfirmDialogProps) {
  const canReplace = Boolean(template?.has_sample_content)
  const isCode = template?.renderer === 'code'
  // 추천 — 새 사업체는 샘플로 시작, 쓰던 홈페이지가 있으면 내 콘텐츠 유지 (T-324)
  const recommended: ContentMode = fresh && canReplace ? 'replace_with_sample' : 'keep'
  const [mode, setMode] = useState<ContentMode>(recommended)
  const [keepStyle, setKeepStyle] = useState(false)

  // 다른 템플릿을 열면 항상 추천부터 · 디자인은 새 템플릿 디자인부터
  useEffect(() => {
    setMode(recommended)
    setKeepStyle(false)
  }, [template?.id, recommended])

  const replace = canReplace && mode === 'replace_with_sample'
  const inRouter = useInRouterContext()
  // 내 콘텐츠를 지키는 코드형 전환 — 미리보기에서 확인하고 적용하기를 먼저 권한다
  const reviewFirst = isCode && !replace && !fresh && Boolean(template) && inRouter
  // 지킬 내용이 있는 코드형 전환만 — 켜면 전환 확인 계산(자세히 보기와 같은 결과)을 읽는다
  const styleChoice = isCode && !replace && !fresh && Boolean(template)
  // 자세히 보기와 같은 계산 · 캐시 — 유지를 골랐을 때 (T-374)
  const detail = useSwitchDetail(template?.id ?? null, styleChoice && keepStyle, true)

  return (
    <Modal
      open={template !== null}
      onClose={onClose}
      title="이 템플릿을 적용할까요?"
      size={isCode && !fresh ? 'lg' : 'sm'}
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-700">
          <span className="font-semibold">{template?.name}</span> 템플릿을
          적용합니다.
        </p>

        {canReplace && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium text-slate-900">
              지금 홈페이지 내용은 어떻게 할까요?
            </legend>
            <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50">
              <input
                type="radio"
                name="content-mode"
                value="keep"
                checked={mode === 'keep'}
                onChange={() => setMode('keep')}
                className="mt-0.5"
              />
              <span>
                <span className="block font-medium text-slate-900">
                  내 콘텐츠 유지{recommended === 'keep' && ' (추천)'}
                </span>
                <span className="text-slate-600">
                  {impact && impact.archived_count > 0
                    ? '지금 구성은 보관하고, 다시 이 템플릿으로 오면 그대로 되살립니다.'
                    : '작성한 문구·이미지는 그대로 두고 디자인만 바꿉니다.'}
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-rose-500 has-[:checked]:bg-rose-50">
              <input
                type="radio"
                name="content-mode"
                value="replace_with_sample"
                checked={mode === 'replace_with_sample'}
                onChange={() => setMode('replace_with_sample')}
                className="mt-0.5"
              />
              <span>
                <span className="block font-medium text-slate-900">
                  템플릿 샘플로 교체{recommended === 'replace_with_sample' && ' (추천)'}
                </span>
                <span className="text-slate-600">
                  템플릿 디자인에 맞춘 샘플 문구·이미지로 새로 시작합니다.
                </span>
              </span>
            </label>
          </fieldset>
        )}

        {replace && fresh ? (
          <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            템플릿 샘플 문구·이미지로 홈페이지를 채워 시작해요. 사업체 정보와
            문구는 적용 뒤 바로 고칠 수 있어요.
          </p>
        ) : replace ? (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
          >
            지금 홈페이지의 문구·이미지가 템플릿 샘플로 바뀝니다. 기존 내용은
            지워지지 않고 보관되며, 7일 안에 [이전 템플릿으로 롤백]으로 되살릴 수
            있습니다.
          </p>
        ) : (
          <ul className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            {impact && impact.archived_count > 0 ? (
              <li>
                · 지금 템플릿에서 쓰던 블록 {impact.archived_count}개는 보관돼요. 이
                템플릿으로 다시 바꾸면 그대로 돌아와요.
              </li>
            ) : (
              <>
                <li>· 디자인(색상·폰트·레이아웃)만 바뀝니다.</li>
                <li>· 작성하신 텍스트·이미지 콘텐츠는 그대로 유지됩니다.</li>
              </>
            )}
            {impact && impact.restored_count > 0 && (
              <li>
                · 이 템플릿을 쓰던 때 구성(블록 {impact.restored_count}개)이 그대로
                돌아와요.
              </li>
            )}
            {isCode && impact && impact.fresh_page_count > 0 && (
              <li>
                · {impact.fresh_page_count}개 페이지는 이 템플릿 처음 구성(샘플)으로
                시작해요.
              </li>
            )}
            {isCode && impact && (impact.carried_count ?? 0) > 0 && (
              <li>
                · 지금 템플릿에서 직접 고친 블록 {impact.carried_count}개의 글·이미지는
                새 템플릿의 같은 블록으로 옮겨요.
              </li>
            )}
            {isCode && impact?.menu_carried && (
              <li>· 직접 고친 메뉴 이름 · 순서도 새 템플릿 메뉴로 옮겨요.</li>
            )}
            {isCode && !impact && (
              <li>· 새 템플릿에만 있는 섹션은 샘플 내용으로 추가됩니다.</li>
            )}
            {impact && impact.archived_count > 0 && (
              <li>· 콘텐츠 · 게시판 글 · 사업체 정보는 그대로예요.</li>
            )}
            <li>· 적용 후 7일 안에는 이전 상태로 롤백할 수 있습니다.</li>
          </ul>
        )}

        {styleChoice && (
          <KeepStyleOption
            checked={keepStyle}
            onChange={setKeepStyle}
            styles={detail.data?.styles}
            loading={detail.isLoading}
            disabled={isApplying}
          />
        )}

        {/* 바뀌는 내용 펼쳐 보기 (T-354) — 지킬 내용이 있는 코드형 전환만 */}
        {isCode && !replace && !fresh && template && (
          <SwitchDetailPanel
            key={template.id}
            templateId={template.id}
            keepStyle={styleChoice && keepStyle}
          />
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} disabled={isApplying}>
            취소
          </Button>
          {reviewFirst && template && (
            <Link
              to={`/admin/templates/${template.id}/transition`}
              className="inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              미리보기에서 확인하고 적용
            </Link>
          )}
          <Button
            variant={replace ? 'danger' : reviewFirst ? 'secondary' : 'primary'}
            onClick={() =>
              onConfirm(replace ? 'replace_with_sample' : 'keep', styleChoice && keepStyle)
            }
            disabled={isApplying}
          >
            {isApplying ? '적용 중…' : replace ? '샘플로 교체하기' : '적용하기'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
