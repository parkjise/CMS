import { useCanEdit } from '@/hooks/useCanEdit'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { RotateCcw, Undo2 } from 'lucide-react'
import { Button, toast } from '@cms/ui'
import { AiRecommendCard } from '@/components/templates/AiRecommendCard'
import { ApplyConfirmDialog } from '@/components/templates/ApplyConfirmDialog'
import { CustomizePanel } from '@/components/templates/CustomizePanel'
import { ResetTemplateDialog } from '@/components/templates/ResetTemplateDialog'
import { SampleBlocksDialog } from '@/components/templates/SampleBlocksDialog'
import { RollbackReasonDialog } from '@/components/templates/RollbackReasonDialog'
import { IndustryFilterTabs } from '@/components/templates/IndustryFilterTabs'
import { TemplateCard } from '@/components/templates/TemplateCard'
import {
  type ContentMode,
  type IndustryType,
  type RollbackRequest,
  type SampleBlock,
  type SwitchDesignReset,
  type TemplateItem,
  sellableTemplates,
  useApplyTemplate,
  useCustomizeTemplate,
  useResetTemplate,
  useRollbackTemplate,
  useSwitchImpact,
  useTemplates,
} from '@/hooks/useTemplates'
import { buildSitePageUrl, openTemplatePreview, previewTemplateRef } from '@/lib/previewUrl'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'
import { applyResultMessage } from '@/lib/templateApply'
import { pickErrorMessage } from '@/lib/errorMessages'
import { PageTitle } from '@/components/layout/PageTitle'

export function TemplatesPage() {
  const canEdit = useCanEdit()
  const [industry, setIndustry] = useState<IndustryType | null>(null)
  const [pendingApply, setPendingApply] = useState<TemplateItem | null>(null)
  // 적용 뒤 예시 내용이 남은 블록 — 전환 검토 화면에서 넘어오거나 바로 적용한 결과 (T-372)
  const location = useLocation()
  const navigate = useNavigate()
  const [sampleBlocks, setSampleBlocks] = useState<SampleBlock[]>(
    () => (location.state as { sampleBlocks?: SampleBlock[] } | null)?.sampleBlocks ?? []
  )
  // 정한 디자인이 바뀐 블록 (T-374)
  const [designReset, setDesignReset] = useState<SwitchDesignReset[]>(
    () => (location.state as { designReset?: SwitchDesignReset[] } | null)?.designReset ?? []
  )
  const closeSampleBlocks = () => {
    setSampleBlocks([])
    setDesignReset([])
    // 새로고침 · 뒤로 가기로 다시 뜨지 않게
    if (location.state) navigate(location.pathname, { replace: true, state: null })
  }

  const tenantSlug = useAuthStore((s) => s.tenantSlug)
  const { data, isLoading } = useTemplates(industry ?? undefined)
  // 추천은 업종 필터와 상관없이 전체 목록에서 찾는다
  const { data: allTemplates } = useTemplates()
  const recommendEnabled = useFeatureStore((s) => s.isEnabled('AI_TEMPLATE_RECOMMEND'))
  // AI 추천 카드 높이는 기능 여부 · 목록에 따라 달라진다 — 둘 다 알고 난 뒤 한 번에 그려
  // 화면이 밀리지 않게 (T-043-A)
  const featuresSettled = useFeatureStore((s) => s.settled)
  const bodyReady = featuresSettled && allTemplates !== undefined
  const applyMutation = useApplyTemplate()
  const rollbackMutation = useRollbackTemplate()
  // 초기화면으로 되돌리기 (T-329)
  const resetMutation = useResetTemplate()
  const [resetOpen, setResetOpen] = useState(false)
  // 롤백 확인 · 사유 (T-365b)
  const [rollbackOpen, setRollbackOpen] = useState(false)
  // 적용 확인 창 — 보관 · 되살림 블록 수 (T-308)
  const { data: impact } = useSwitchImpact(pendingApply?.id ?? null)
  const customizeMutation = useCustomizeTemplate()

  const currentId = data?.current_template_id ?? null
  const hasApplied = currentId !== null

  const currentTemplate = data?.templates.find((t) => t.id === currentId)
  // 판매 중인 코드형 + 지금 쓰는 템플릿만 (T-312)
  const visible = data ? sellableTemplates(data.templates, currentId) : []
  const customizeDefaults = {
    primary: currentTemplate?.css_variables.primary ?? '#1a73e8',
    accent: currentTemplate?.css_variables.accent ?? '#1a73e8',
    font_heading: currentTemplate?.css_variables.font_heading ?? 'Pretendard',
    font_body: currentTemplate?.css_variables.font_body ?? 'Pretendard',
  }

  const handlePreview = (template: TemplateItem) => {
    if (!tenantSlug) {
      toast.error('미리보기를 위한 사이트 정보를 찾을 수 없습니다.')
      return
    }
    // 미리보기는 언제나 템플릿 원본(예시 내용) — 적용 중이어도 (T-369).
    // 내 내용은 [내 홈페이지 보기] 나 미리보기 띠의 [내 내용]으로
    openTemplatePreview(tenantSlug, previewTemplateRef(template))
  }

  const handleViewSite = () => {
    if (!tenantSlug) {
      toast.error('홈페이지 주소를 찾을 수 없습니다.')
      return
    }
    window.open(buildSitePageUrl(tenantSlug, 'home'), '_blank', 'noopener,noreferrer')
  }

  const handleConfirmApply = (contentMode: ContentMode, keepStyle: boolean) => {
    if (!pendingApply) return
    const name = pendingApply.name
    applyMutation.mutate({ templateId: pendingApply.id, contentMode, keepStyle }, {
      onSuccess: (result) => {
        toast.success(applyResultMessage(name, contentMode, result.added_section_count, result.carried_count))
        setPendingApply(null)
        setSampleBlocks(result.sample_blocks ?? [])
        setDesignReset(result.design_reset ?? [])
      },
      // 직접 만든 페이지 주소가 새 템플릿 페이지와 같으면 409 — 어느 페이지인지 알려 준다 (T-242)
      onError: (err) => toast.error(pickErrorMessage(err, '템플릿을 적용하지 못했어요.')),
    })
  }

  const handleRollback = (body: RollbackRequest) => {
    rollbackMutation.mutate(body, {
      onSuccess: (result) => {
        setRollbackOpen(false)
        toast.success(
          result
            ? '이전 템플릿 상태로 롤백했습니다.'
            : '템플릿을 적용하기 전으로 되돌렸어요. 다시 템플릿을 골라 주세요.',
        )
      },
      // 초기화 7일이 지나면 서버 안내 그대로 (T-329)
      onError: (error) => toast.error(pickErrorMessage(error, '롤백할 변경 이력이 없습니다.')),
    })
  }

  const handleReset = () => {
    resetMutation.mutate(undefined, {
      onSuccess: () => {
        setResetOpen(false)
        toast.success('초기화면으로 되돌렸어요. 7일 안에는 [이전 템플릿으로 롤백]으로 되돌릴 수 있어요.')
      },
      onError: (error) => toast.error(pickErrorMessage(error, '초기화면으로 되돌리지 못했어요.')),
    })
  }

  const handleCustomize = (cssOverrides: Record<string, string>) => {
    customizeMutation.mutate(cssOverrides, {
      onSuccess: () => toast.success('커스터마이징을 저장했습니다.'),
    })
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      {/* 헤더 */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle
          title="템플릿 선택"
          description="홈페이지 디자인을 선택하고 색상·폰트를 조정하세요. 콘텐츠는 그대로 유지됩니다."
        />
        {canEdit && (
          // 버튼 두 개를 한 줄 · 같은 높이로, 안내 문구는 그 아래 오른쪽 (T-341 — 세로로 쌓여 깨져 보였다)
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={!hasApplied || rollbackMutation.isPending}
                onClick={() => setRollbackOpen(true)}
              >
                <RotateCcw className="mr-1 h-4 w-4" aria-hidden />
                {rollbackMutation.isPending ? '롤백 중…' : '이전 템플릿으로 롤백'}
              </Button>
              <Button
                variant="secondary"
                disabled={!hasApplied || resetMutation.isPending}
                onClick={() => setResetOpen(true)}
              >
                <Undo2 className="mr-1 h-4 w-4" aria-hidden />
                초기화면으로 되돌리기
              </Button>
            </div>
            <span className="text-xs text-slate-500">롤백은 변경 후 7일 이내에 할 수 있어요.</span>
            {rollbackOpen && (
              <RollbackReasonDialog
                open
                isPending={rollbackMutation.isPending}
                onConfirm={handleRollback}
                onClose={() => setRollbackOpen(false)}
              />
            )}
            <ResetTemplateDialog
              open={resetOpen}
              templateName={currentTemplate?.name ?? ''}
              isPending={resetMutation.isPending}
              onConfirm={handleReset}
              onClose={() => setResetOpen(false)}
            />
          </div>
        )}
      </div>

      <SampleBlocksDialog blocks={sampleBlocks} designReset={designReset} onClose={closeSampleBlocks} />

      {!bodyReady ? (
        <div
          key="templates-loading"
          role="status"
          aria-label="템플릿 불러오는 중"
          className="h-[40rem] animate-pulse rounded-xl bg-slate-100/70"
        />
      ) : (
        <div key="templates-ready" className="space-y-6">
          {/* AI 템플릿 추천 (기획서 13.4, T-070-A) */}
          {canEdit && (
            <AiRecommendCard
              enabled={recommendEnabled}
              templates={allTemplates?.templates ?? []}
              currentId={currentId}
              onApply={setPendingApply}
              onPreview={handlePreview}
            />
          )}

          {/* 업종 필터 */}
          <IndustryFilterTabs value={industry} onChange={setIndustry} />

          {/* 템플릿 그리드 */}
          {isLoading ? (
            <div key="grid-loading" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[16/10] animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : visible.length > 0 ? (
            <div key="grid-ready" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  isCurrent={template.id === currentId}
                  onApply={setPendingApply}
                  onPreview={handlePreview}
                  onViewSite={handleViewSite}
                  readOnly={!canEdit}
                />
              ))}
            </div>
          ) : (
            <p className="py-16 text-center text-sm text-slate-500">
              이 업종 템플릿은 준비 중이에요. [전체] 탭이나 범용 템플릿을 확인해 주세요.
            </p>
          )}
        </div>
      )}

      {/* 커스터마이징 패널 — 템플릿이 바뀌거나 저장한 값을 읽어 오면 그 값으로 다시 연다
          (목록을 받기 전에 열리면 기본값으로 굳던 것, T-351) */}
      {canEdit && (
        <CustomizePanel
          key={`${currentId ?? 'none'}:${JSON.stringify(data?.current_css_overrides ?? {})}`}
          disabled={!hasApplied}
          isSaving={customizeMutation.isPending}
          defaults={customizeDefaults}
          saved={data?.current_css_overrides}
          onSave={handleCustomize}
        />
      )}

      <ApplyConfirmDialog
        template={pendingApply}
        impact={impact}
        fresh={!hasApplied}
        isApplying={applyMutation.isPending}
        onConfirm={handleConfirmApply}
        onClose={() => setPendingApply(null)}
      />
    </div>
  )
}
