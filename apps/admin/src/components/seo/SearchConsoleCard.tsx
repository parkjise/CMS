import { useState } from 'react'
import dayjs from 'dayjs'
import { CheckCircle2, RefreshCw } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import {
  browser,
  useChooseSearchConsoleSite,
  useConnectSearchConsole,
  useDisconnectSearchConsole,
  useSearchConsoleSites,
  useSearchConsoleStatus,
  useSyncSearchConsole,
} from '@/hooks/useSearchConsole'
import { useCanEdit } from '@/hooks/useCanEdit'
import { pickErrorMessage } from '@/lib/errorMessages'

/**
 * 구글 서치 콘솔 연결 (T-316) — 고객이 자기 구글 계정으로 읽기 권한을 준다.
 * 연결하면 콘텐츠 성과 화면의 검색 노출 · CTR 이 실제 숫자가 된다.
 */
export const SearchConsoleCard = () => {
  const canEdit = useCanEdit()
  const statusQuery = useSearchConsoleStatus()
  const status = statusQuery.data
  const [changing, setChanging] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const needsSite = status?.status === 'SITE_REQUIRED' || changing
  const sitesQuery = useSearchConsoleSites(Boolean(status?.connected) && needsSite)
  const connect = useConnectSearchConsole()
  const choose = useChooseSearchConsoleSite()
  const sync = useSyncSearchConsole()
  const disconnect = useDisconnectSearchConsole()

  const startConnect = () =>
    connect.mutate(undefined, {
      onSuccess: (url) => browser.goTo(url),
      onError: (err) => toast.error(pickErrorMessage(err, '구글 연결을 시작하지 못했어요.')),
    })

  if (statusQuery.isLoading || !status) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">
        구글 서치 콘솔 연결 상태를 불러오는 중…
      </div>
    )
  }

  return (
    <section
      aria-label="구글 서치 콘솔 연결"
      className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:p-6"
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-semibold text-slate-800">구글 서치 콘솔 연결</h3>
        {status.connected && status.status === 'CONNECTED' && (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            연결됨
          </span>
        )}
        {status.status === 'REAUTH_REQUIRED' && (
          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
            다시 연결 필요
          </span>
        )}
        {status.test_mode && (
          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
            시험 모드 — 가짜 데이터
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500">
        연결하면 콘텐츠 성과 화면의 검색 노출 · 클릭 · CTR · 평균 순위가 구글 실제 숫자로 바뀌어요.
        읽기 권한만 받아요.
      </p>

      {!status.configured && (
        <p className="mt-3 text-sm text-slate-600">
          구글 서치 콘솔 연결이 아직 준비되지 않았어요. 운영사에 문의해 주세요.
        </p>
      )}

      {status.configured && !status.connected && (
        <div className="mt-4 space-y-2">
          <p className="text-sm text-slate-700">
            서치 콘솔에 홈페이지를 등록한 구글 계정으로 연결하세요. 아직 등록하지 않았다면 위 [등록
            가이드 보기]부터 따라 해 주세요.
          </p>
          <Button
            type="button"
            loading={connect.isPending}
            disabled={!canEdit}
            onClick={startConnect}
          >
            구글로 연결
          </Button>
        </div>
      )}

      {status.connected && (
        <div className="mt-4 space-y-3">
          <dl className="grid gap-1 text-sm sm:grid-cols-[8rem_1fr]">
            <dt className="text-slate-500">구글 계정</dt>
            <dd className="text-slate-800">{status.google_email ?? '—'}</dd>
            <dt className="text-slate-500">서치 콘솔 사이트</dt>
            <dd className="break-all text-slate-800">{status.site_url ?? '아직 고르지 않음'}</dd>
            <dt className="text-slate-500">마지막으로 받은 때</dt>
            <dd className="text-slate-800">
              {status.last_synced_at
                ? dayjs(status.last_synced_at).format('YYYY-MM-DD HH:mm')
                : '아직 받지 않음 — 매일 새벽에 받아요'}
            </dd>
          </dl>

          {status.last_error && (
            <p className="text-sm text-rose-600" role="alert">
              {status.last_error}
            </p>
          )}

          {status.status === 'REAUTH_REQUIRED' && (
            <Button
              type="button"
              loading={connect.isPending}
              disabled={!canEdit}
              onClick={startConnect}
            >
              다시 연결
            </Button>
          )}

          {needsSite && status.status !== 'REAUTH_REQUIRED' && (
            <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
              <p className="text-sm font-medium text-slate-700">
                데이터를 가져올 사이트를 고르세요
              </p>
              {sitesQuery.isLoading && (
                <p className="text-sm text-slate-500">사이트 목록을 불러오는 중…</p>
              )}
              {sitesQuery.isError && (
                <p className="text-sm text-rose-600" role="alert">
                  {pickErrorMessage(sitesQuery.error, '사이트 목록을 불러오지 못했어요.')}
                </p>
              )}
              {sitesQuery.data && sitesQuery.data.sites.length === 0 && (
                <p className="text-sm text-slate-600">
                  이 구글 계정으로 볼 수 있는 서치 콘솔 사이트가 없어요. 서치 콘솔에{' '}
                  <code className="text-xs">{sitesQuery.data.homepage_url}</code> 을 등록한 뒤 다시
                  연결해 주세요.
                </p>
              )}
              <ul className="space-y-1">
                {sitesQuery.data?.sites.map((site) => (
                  <li key={site.site_url} className="flex flex-wrap items-center gap-2">
                    <code className="mr-auto break-all text-xs text-slate-700">
                      {site.site_url}
                    </code>
                    {site.recommended && (
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">
                        내 홈페이지 포함
                      </span>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={site.site_url === status.site_url ? 'primary' : 'secondary'}
                      disabled={!canEdit || choose.isPending}
                      onClick={() =>
                        choose.mutate(site.site_url, {
                          onSuccess: () => {
                            setChanging(false)
                            toast.success('사이트를 골랐어요. [지금 받기]로 바로 가져올 수 있어요.')
                          },
                          onError: (err) =>
                            toast.error(pickErrorMessage(err, '사이트를 고르지 못했어요.')),
                        })
                      }
                    >
                      {site.site_url === status.site_url ? '고른 사이트' : '이 사이트'}
                    </Button>
                  </li>
                ))}
              </ul>
              {changing && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setChanging(false)}>
                  그대로 두기
                </Button>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {status.status === 'CONNECTED' && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={sync.isPending}
                  disabled={!canEdit}
                  onClick={() =>
                    sync.mutate(undefined, {
                      onSuccess: () => toast.success('검색 데이터를 받았어요.'),
                      onError: (err) =>
                        toast.error(pickErrorMessage(err, '검색 데이터를 받지 못했어요.')),
                    })
                  }
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                  지금 받기
                </Button>
                {!changing && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!canEdit}
                    onClick={() => setChanging(true)}
                  >
                    사이트 바꾸기
                  </Button>
                )}
              </>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!canEdit}
              onClick={() => setConfirmOpen(true)}
            >
              연결 끊기
            </Button>
          </div>
        </div>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="구글 서치 콘솔 연결을 끊을까요?"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            구글에 받은 권한을 돌려주고, 지금까지 받은 검색 숫자도 지워요. 콘텐츠 성과 화면은 다시
            예시 데이터로 보여요. 나중에 다시 연결하면 새로 받아요.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setConfirmOpen(false)}>
              취소
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={disconnect.isPending}
              onClick={() =>
                disconnect.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmOpen(false)
                    setChanging(false)
                    toast.success('구글 서치 콘솔 연결을 끊었어요.')
                  },
                  onError: (err) => toast.error(pickErrorMessage(err, '연결을 끊지 못했어요.')),
                })
              }
            >
              연결 끊기
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  )
}
