import { ReadOnlyFieldset } from '@/components/layout/ReadOnlyFieldset'
import { useEffect, useMemo, useState } from 'react'
import {
  Facebook,
  Instagram,
  type LucideIcon,
  MapPin,
  MessageCircle,
  PenSquare,
  Youtube,
} from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import { NotificationSettingsCard } from '@/components/sns/NotificationSettingsCard'
import { SnsChannelRow } from '@/components/sns/SnsChannelRow'
import { useNotificationSettings } from '@/hooks/useNotificationSettings'
import {
  type FloatingPosition,
  type SnsSettings,
  useSnsLimit,
  useSnsSettings,
  useUpdateSns,
} from '@/hooks/useSns'
import { useTemplates } from '@/hooks/useTemplates'
import { useCanEdit } from '@/hooks/useCanEdit'
import { pickErrorMessage } from '@/lib/errorMessages'
import {
  countChannels,
  EMPTY_CHANNELS,
  isValidSnsUrl,
  SNS_CHANNEL_EXAMPLE,
  SNS_CHANNEL_KEYS,
  SNS_CHANNEL_LABEL,
  type SnsChannelKey,
  type SnsChannelValues,
  templateSnsPlaces,
} from '@/lib/snsChannels'
import { PageTitle } from '@/components/layout/PageTitle'

interface SnsDraft extends SnsChannelValues {
  show_in_footer: boolean
  show_floating: boolean
  floating_position: FloatingPosition
}

const CHANNEL_ICON: Record<SnsChannelKey, { icon: LucideIcon; bg: string }> = {
  instagram_url: { icon: Instagram, bg: 'bg-pink-50 text-pink-600' },
  facebook_url: { icon: Facebook, bg: 'bg-blue-50 text-blue-600' },
  youtube_url: { icon: Youtube, bg: 'bg-red-50 text-red-600' },
  blog_url: { icon: PenSquare, bg: 'bg-emerald-50 text-emerald-600' },
  naver_url: { icon: MapPin, bg: 'bg-green-50 text-green-700' },
  kakao_url: { icon: MessageCircle, bg: 'bg-yellow-50 text-yellow-700' },
}

// 처음엔 푸터 · 플로팅 모두 노출, 우측 하단 (서버 기본값과 같다)
const fromServer = (data: SnsSettings | null | undefined): SnsDraft => ({
  ...EMPTY_CHANNELS,
  ...Object.fromEntries(SNS_CHANNEL_KEYS.map((k) => [k, data?.[k] ?? ''])),
  show_in_footer: data?.show_in_footer ?? true,
  show_floating: data?.show_floating ?? true,
  floating_position: data?.floating_position ?? 'BOTTOM_RIGHT',
})

const sameDraft = (a: SnsDraft, b: SnsDraft) =>
  SNS_CHANNEL_KEYS.every((k) => a[k].trim() === b[k].trim()) &&
  a.show_in_footer === b.show_in_footer &&
  a.show_floating === b.show_floating &&
  a.floating_position === b.floating_position

/**
 * SNS · 알림 설정 (AD-03). T-331 — SNS 기획서 v1.0 4~6장:
 * 스위치 없이 입력칸 6개, 입력 중 채널 수 · 한도, 지운 주소 되돌리기 · 저장 전 확인,
 * 연결 테스트 '응답 확인 / 확인 불가', [변경 취소], 템플릿별 노출 위치 안내.
 */
export function SnsPage() {
  const canEdit = useCanEdit()
  const snsQuery = useSnsSettings()
  const limitQuery = useSnsLimit()
  const templatesQuery = useTemplates()
  const updateMutation = useUpdateSns()
  const notifQuery = useNotificationSettings()

  const saved = useMemo(() => fromServer(snsQuery.data), [snsQuery.data])
  // null = 고치지 않음(저장값 그대로). 다시 불러와도 고치던 내용은 덮지 않는다
  const [draft, setDraft] = useState<SnsDraft | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const current = draft ?? saved
  const changed = draft !== null && !sameDraft(draft, saved)

  const count = countChannels(current)
  const limit = limitQuery.data?.channel_limit ?? null
  const over = limit !== null && count > limit ? count - limit : 0
  const hasInvalid = SNS_CHANNEL_KEYS.some((k) => current[k].trim() && !isValidSnsUrl(current[k]))
  const deleted = SNS_CHANNEL_KEYS.filter((k) => saved[k].trim() && !current[k].trim())
  const ready = !snsQuery.isLoading && !snsQuery.isError
  const canSave = ready && changed && over === 0 && !hasInvalid && !updateMutation.isPending

  const currentTemplate = templatesQuery.data?.templates.find(
    (t) => t.id === templatesQuery.data?.current_template_id,
  )
  const places = templateSnsPlaces(currentTemplate)

  // 고친 채 창을 닫으면 묻는다
  useEffect(() => {
    if (!changed) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [changed])

  const edit = (patch: Partial<SnsDraft>) => setDraft((prev) => ({ ...(prev ?? saved), ...patch }))

  const save = async () => {
    setConfirmOpen(false)
    try {
      // 빈 칸 "" = 지우기 (서버 규칙)
      await updateMutation.mutateAsync({
        ...Object.fromEntries(SNS_CHANNEL_KEYS.map((k) => [k, current[k].trim()])),
        show_in_footer: current.show_in_footer,
        show_floating: current.show_floating,
        floating_position: current.floating_position,
      })
      setDraft(null)
      toast.success('SNS 설정을 저장했습니다.')
    } catch (e) {
      toast.error(pickErrorMessage(e, '저장하지 못했습니다. 다시 시도해 주세요.'))
    }
  }

  const handleSave = () => {
    if (!canSave) return
    if (deleted.length > 0) setConfirmOpen(true)
    else void save()
  }

  const deletedNames = deleted.map((k) => SNS_CHANNEL_LABEL[k]).join(', ')
  const kakaoMissing = current.show_floating && !current.kakao_url.trim()

  return (
    <div className="space-y-6 p-6 md:p-8">
      <PageTitle
        title="SNS · 알림 설정"
        description="홈페이지에 연결할 공식 채널 주소와 표시 위치를 설정하세요."
      />

      {!canEdit && (
        <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600" role="note">
          보기 전용 계정이라 저장된 값만 볼 수 있어요.
        </p>
      )}

      <ReadOnlyFieldset className="min-w-0 space-y-6">
        {/* SNS 채널 */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="sns-channels-title">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 id="sns-channels-title" className="text-base font-semibold text-slate-900">
              SNS 채널
            </h2>
            {limit !== null && (
              <div className="flex items-center gap-2 text-sm">
                <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                  {limitQuery.data?.plan}
                </span>
                <span className={over ? 'font-semibold text-rose-600' : 'font-medium text-slate-700'}>
                  {count} / {limit}개
                </span>
              </div>
            )}
          </div>
          {over > 0 && (
            <p role="alert" className="mb-2 text-sm text-rose-600">
              {limitQuery.data?.plan}에서는 최대 {limit}개까지 등록할 수 있습니다. 주소 {over}개를 지워 주세요.
            </p>
          )}

          {snsQuery.isError ? (
            // 불러오지 못했으면 빈 칸으로 보여 주지 않는다 — 그대로 저장하면 저장된 주소가
            // 모두 지워진다 (T-330)
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
            >
              SNS 설정을 불러오지 못했습니다.
              <Button type="button" size="sm" variant="secondary" onClick={() => snsQuery.refetch()}>
                다시 시도
              </Button>
            </div>
          ) : snsQuery.isLoading ? (
            <div className="space-y-2" aria-label="불러오는 중">
              {SNS_CHANNEL_KEYS.map((k) => (
                <div key={k} className="h-16 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : (
            <div>
              {SNS_CHANNEL_KEYS.map((k) => (
                <SnsChannelRow
                  key={k}
                  label={SNS_CHANNEL_LABEL[k]}
                  icon={CHANNEL_ICON[k].icon}
                  iconBg={CHANNEL_ICON[k].bg}
                  example={SNS_CHANNEL_EXAMPLE[k]}
                  value={current[k]}
                  savedValue={saved[k]}
                  onChange={(v) => edit({ [k]: v })}
                />
              ))}
            </div>
          )}

          {/* 노출 위치 — 저장된 값이 오기 전에는 막는다 (T-036-A) */}
          <fieldset
            disabled={!ready}
            className="mt-5 space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 disabled:opacity-60"
          >
            <legend className="px-1 text-sm font-medium text-slate-700">노출 위치</legend>
            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={current.show_in_footer}
                onChange={(e) => edit({ show_in_footer: e.target.checked })}
              />
              <span>
                푸터에 SNS 표시
                {places && <span className="block text-xs text-slate-500">{places.footer}</span>}
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={current.show_floating}
                onChange={(e) => edit({ show_floating: e.target.checked })}
              />
              <span>
                카카오톡 상담 버튼 표시
                {places && <span className="block text-xs text-slate-500">{places.floating}</span>}
              </span>
            </label>
            {places?.position !== false ? (
              <label className="flex items-center gap-2 pl-6 text-sm text-slate-700">
                버튼 위치
                <select
                  value={current.floating_position}
                  disabled={!current.show_floating}
                  onChange={(e) => edit({ floating_position: e.target.value as FloatingPosition })}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm disabled:opacity-50"
                >
                  <option value="BOTTOM_RIGHT">우측 하단</option>
                  <option value="BOTTOM_LEFT">좌측 하단</option>
                </select>
              </label>
            ) : (
              <p className="pl-6 text-xs text-slate-500">
                이 템플릿은 빠른 메뉴 안에 표시돼 위치를 고를 수 없어요.
              </p>
            )}
            {kakaoMissing && (
              <p className="pl-6 text-xs text-amber-700" role="note">
                카카오톡 채널 주소를 입력하면 상담 버튼이 표시됩니다.
              </p>
            )}
            <p className="text-xs text-slate-500">
              {places
                ? '오시는 길 · 예약 안내 등 섹션 안의 SNS 링크는 노출 위치와 관계없이 보여요.'
                : '템플릿에 따라 표시되는 곳이 다를 수 있어요. 저장 후 홈페이지에서 확인해 주세요.'}
            </p>
          </fieldset>

          <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setDraft(null)} disabled={!changed || updateMutation.isPending}>
              변경 취소
            </Button>
            <Button type="button" onClick={handleSave} disabled={!canSave}>
              {updateMutation.isPending ? '저장 중…' : 'SNS 설정 저장'}
            </Button>
          </div>
        </section>

        {/* 알림 채널 — SNS 와 따로 불러오고 저장한다 */}
        {notifQuery.isLoading ? (
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white" />
        ) : notifQuery.data ? (
          <NotificationSettingsCard settings={notifQuery.data} />
        ) : (
          <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            알림 설정을 불러오지 못했습니다.
          </div>
        )}
      </ReadOnlyFieldset>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="채널 주소를 삭제할까요?" size="sm">
        <p className="text-sm text-slate-700">
          {deletedNames} 주소를 삭제합니다. 이 주소를 쓰는 홈페이지 링크
          {deleted.includes('kakao_url') ? '와 카카오톡 상담 버튼' : ''}도 사라집니다.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setConfirmOpen(false)}>
            계속 편집
          </Button>
          <Button type="button" onClick={() => void save()}>
            삭제 후 저장
          </Button>
        </div>
      </Modal>
    </div>
  )
}
