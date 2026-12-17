import { ReadOnlyFieldset } from '@/components/layout/ReadOnlyFieldset'
import { type ReactNode, useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowDownRight,
  Check,
  Facebook,
  Instagram,
  MapPin,
  MessageCircle,
  Youtube,
} from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import { NotificationSettingsCard } from '@/components/sns/NotificationSettingsCard'
import { SnsChannelRow } from '@/components/sns/SnsChannelRow'
import { SnsPreview } from '@/components/sns/SnsPreview'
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
  URL_FORMAT_ERROR,
} from '@/lib/snsChannels'
import { PageTitle } from '@/components/layout/PageTitle'
import { LeaveGuard } from '@/components/site/LeaveGuard'

interface SnsDraft extends SnsChannelValues {
  show_in_footer: boolean
  show_floating: boolean
  floating_position: FloatingPosition
}

// 채널 로고 — 브랜드 색 바탕 (T-333, docs/mockups/sns-settings.html)
const LOGO = 'h-[26px] w-[26px]'
const CHANNEL_LOGO: Record<SnsChannelKey, { logo: ReactNode; className: string }> = {
  instagram_url: {
    logo: <Instagram className={LOGO} />,
    className: 'bg-[linear-gradient(35deg,#ffb335,#fa2063_45%,#9431d3_80%)] text-white',
  },
  facebook_url: {
    logo: <Facebook className={LOGO} fill="currentColor" strokeWidth={0} />,
    className: 'bg-[#1977f3] text-white',
  },
  youtube_url: { logo: <Youtube className={LOGO} />, className: 'bg-[#f20b20] text-white' },
  blog_url: { logo: 'N', className: 'bg-[#06bf57] text-white' },
  naver_url: { logo: <MapPin className={LOGO} />, className: 'bg-[#03b76a] text-white' },
  kakao_url: {
    logo: <MessageCircle className={LOGO} fill="currentColor" />,
    className: 'bg-[#ffe600] text-[#321c14]',
  },
}

const PREVIEW_LOGOS = Object.fromEntries(
  SNS_CHANNEL_KEYS.map((k) => [k, CHANNEL_LOGO[k].logo])
) as Record<SnsChannelKey, ReactNode>

const CARD =
  'min-w-0 rounded-2xl border border-[#e1e6ee] bg-white p-[18px] shadow-[0_2px_4px_#17306004] sm:p-6'

interface SwitchOptionProps {
  title: string
  detail: string
  checked: boolean
  onChange: (v: boolean) => void
}

/** 노출 위치 한 줄 — 글 오른쪽 스위치 (시안 .option) */
const SwitchOption = ({ title, detail, checked, onChange }: SwitchOptionProps) => (
  <label className="flex cursor-pointer items-center justify-between gap-3 py-[17px] [&+&]:border-t [&+&]:border-[#e1e6ee]">
    <span className="text-[15px] font-semibold text-[#19253a]">
      {title}
      <small className="mt-0.5 block text-[13px] font-normal text-[#657389]">{detail}</small>
    </span>
    <input
      type="checkbox"
      role="switch"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="relative h-[23px] w-10 flex-none cursor-pointer appearance-none rounded-full bg-[#c9d2df] transition-colors before:absolute before:left-[3px] before:top-[3px] before:h-[17px] before:w-[17px] before:rounded-full before:bg-white before:transition-transform checked:bg-[#295ff5] checked:before:translate-x-[17px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-[#bfd3ff] disabled:cursor-default"
    />
  </label>
)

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
    (t) => t.id === templatesQuery.data?.current_template_id
  )
  const places = templateSnsPlaces(currentTemplate)

  const edit = (patch: Partial<SnsDraft>) => setDraft((prev) => ({ ...(prev ?? saved), ...patch }))

  const save = async (): Promise<boolean> => {
    setConfirmOpen(false)
    const sent = current
    try {
      // 빈 칸 "" = 지우기 (서버 규칙)
      await updateMutation.mutateAsync({
        ...Object.fromEntries(SNS_CHANNEL_KEYS.map((k) => [k, sent[k].trim()])),
        show_in_footer: sent.show_in_footer,
        show_floating: sent.show_floating,
        floating_position: sent.floating_position,
      })
      // 저장하는 동안 더 고친 입력은 남긴다 — 보낸 값과 같을 때만 비운다 (T-336, QA 2026-12-17)
      setDraft((prev) => (prev && !sameDraft(prev, sent) ? prev : null))
      toast.success('SNS 설정을 저장했습니다.')
      return true
    } catch (e) {
      toast.error(pickErrorMessage(e, '저장하지 못했습니다. 다시 시도해 주세요.'))
      return false
    }
  }

  const handleSave = () => {
    if (!canSave) return
    if (deleted.length > 0) setConfirmOpen(true)
    else void save()
  }

  const deletedNames = deleted.map((k) => SNS_CHANNEL_LABEL[k]).join(', ')
  // 메뉴로 옮길 때 묻는다 (T-336) — 저장할 수 없는 상태면 [저장하고 이동]을 막고 까닭을 보여 준다
  const saveBlockedReason =
    over > 0
      ? `등록할 수 있는 채널 수를 ${over}개 넘었어요.`
      : hasInvalid
        ? URL_FORMAT_ERROR
        : !ready
          ? '저장된 설정을 불러오지 못해 저장할 수 없어요.'
          : undefined
  const kakaoMissing = current.show_floating && !current.kakao_url.trim()

  const actions = (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={() => setDraft(null)}
        disabled={!changed || updateMutation.isPending}
        className="max-md:flex-1"
      >
        변경 취소
      </Button>
      <Button type="button" onClick={handleSave} disabled={!canSave} className="max-md:flex-1">
        <Check className="h-4 w-4" aria-hidden />
        {updateMutation.isPending ? '저장 중…' : 'SNS 설정 저장'}
      </Button>
    </>
  )

  return (
    <div className="space-y-6 p-6 max-md:pb-24 md:p-8">
      <PageTitle
        title="SNS · 알림 설정"
        description="홈페이지에 연결할 공식 채널 주소와 표시 위치를 설정하세요."
        actions={
          canEdit ? (
            // 좁은 화면에서는 아래 탭 막대 바로 위에 고정 (시안 780px 이하)
            <div className="flex items-center gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:border-t max-md:border-[#e1e6ee] max-md:bg-white max-md:px-[4%] max-md:py-3">
              {actions}
            </div>
          ) : undefined
        }
      />

      {!canEdit && (
        <p
          className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600"
          role="note"
        >
          보기 전용 계정이라 저장된 값만 볼 수 있어요.
        </p>
      )}

      <ReadOnlyFieldset className="min-w-0 space-y-6">
        <div className="grid items-start gap-[22px] lg:grid-cols-[1.56fr_1fr]">
          {/* SNS 채널 */}
          <section className={CARD} aria-labelledby="sns-channels-title">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-[18px]">
              <h2
                id="sns-channels-title"
                className="text-lg font-bold tracking-tight text-[#19253a]"
              >
                SNS 채널
              </h2>
              {limit !== null && (
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#edf3ff] px-[9px] py-1 text-xs font-bold text-[#2456d9]">
                    {limitQuery.data?.plan}
                  </span>
                  <span
                    className={`text-sm font-semibold ${over ? 'text-[#c63540]' : 'text-[#19253a]'}`}
                  >
                    {count} / {limit}개
                  </span>
                </div>
              )}
            </div>
            {over > 0 && (
              <p role="alert" className="mb-2 text-[13px] text-[#c63540]">
                {limitQuery.data?.plan}에서는 최대 {limit}개까지 등록할 수 있습니다. 주소 {over}개를
                지워 주세요.
              </p>
            )}

            {snsQuery.isError ? (
              // 불러오지 못했으면 빈 칸으로 보여 주지 않는다 — 그대로 저장하면 저장된 주소가
              // 모두 지워진다 (T-330)
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
              >
                SNS 설정을 불러오지 못했습니다.
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => snsQuery.refetch()}
                >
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
                    logo={CHANNEL_LOGO[k].logo}
                    logoClass={CHANNEL_LOGO[k].className}
                    example={SNS_CHANNEL_EXAMPLE[k]}
                    value={current[k]}
                    savedValue={saved[k]}
                    onChange={(v) => edit({ [k]: v })}
                  />
                ))}
              </div>
            )}
          </section>

          <div className="grid min-w-0 gap-[18px]">
            {/* 홈페이지 미리보기 — 저장 전 입력값으로 (T-333) */}
            <SnsPreview
              values={current}
              showInFooter={current.show_in_footer}
              showFloating={current.show_floating}
              position={current.floating_position}
              logos={PREVIEW_LOGOS}
              footerPlace={places?.footer ?? null}
              footerChannels={places?.footerChannels}
            />

            {/* 노출 위치 — 저장된 값이 오기 전에는 막는다 (T-036-A) */}
            <section className={CARD} aria-labelledby="sns-places-title">
              <h2 id="sns-places-title" className="text-lg font-bold tracking-tight text-[#19253a]">
                노출 위치
              </h2>
              <fieldset disabled={!ready} className="min-w-0 disabled:opacity-60">
                <SwitchOption
                  title="푸터에 SNS 아이콘 표시"
                  detail={
                    places
                      ? `${places.footer}에 표시합니다.`
                      : '홈페이지 하단에 등록한 채널을 표시합니다.'
                  }
                  checked={current.show_in_footer}
                  onChange={(v) => edit({ show_in_footer: v })}
                />
                <SwitchOption
                  title="카카오톡 플로팅 버튼"
                  detail={
                    places
                      ? `${places.floating}에 표시합니다.`
                      : '화면 하단에 상담 버튼을 고정합니다.'
                  }
                  checked={current.show_floating}
                  onChange={(v) => edit({ show_floating: v })}
                />
                {places?.position !== false ? (
                  <div role="group" aria-label="버튼 위치" className="flex gap-2.5">
                    {(
                      [
                        ['BOTTOM_LEFT', '좌측 하단'],
                        ['BOTTOM_RIGHT', '우측 하단'],
                      ] as const
                    ).map(([value, text]) => {
                      const on = current.floating_position === value
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={on}
                          disabled={!current.show_floating}
                          onClick={() => edit({ floating_position: value })}
                          className={`inline-flex h-[41px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-1.5 text-sm font-semibold disabled:cursor-default disabled:opacity-45 sm:px-[15px] ${
                            on
                              ? 'border-[#5684ff] bg-[#eff5ff] text-[#295ff5]'
                              : 'border-[#d7dfea] bg-white text-[#5c6779] hover:bg-[#f0f5ff] hover:text-[#295ff5]'
                          }`}
                        >
                          {value === 'BOTTOM_LEFT' && (
                            <ArrowDownLeft className="h-[18px] w-[18px]" aria-hidden />
                          )}
                          {text}
                          {value === 'BOTTOM_RIGHT' && (
                            <ArrowDownRight className="h-[18px] w-[18px]" aria-hidden />
                          )}
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#657389]">
                    이 템플릿은 빠른 메뉴 안에 표시돼 위치를 고를 수 없어요.
                  </p>
                )}
                {kakaoMissing && (
                  <p className="mt-[5px] text-[13px] text-[#946018]" role="note">
                    카카오톡 채널 주소를 입력하면 상담 버튼이 표시됩니다.
                  </p>
                )}
                <p className="mt-3.5 text-[13px] text-[#657389]">
                  {places
                    ? '오시는 길 · 예약 안내 등 섹션 안의 SNS 링크는 노출 위치와 관계없이 보여요.'
                    : '템플릿에 따라 표시되는 곳이 다를 수 있어요. 저장 후 홈페이지에서 확인해 주세요.'}
                </p>
              </fieldset>
            </section>
          </div>
        </div>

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

      <LeaveGuard
        dirty={changed && canEdit}
        onSave={canSave ? save : undefined}
        saveBlockedReason={saveBlockedReason}
        message={
          deleted.length > 0
            ? `SNS 주소를 아직 저장하지 않았어요. 저장하면 ${deletedNames} 주소가 삭제돼요.`
            : 'SNS 주소 · 노출 위치를 아직 저장하지 않았어요.'
        }
      />

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="채널 주소를 삭제할까요?"
        size="sm"
      >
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
