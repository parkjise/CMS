import { useState } from 'react'
import dayjs from 'dayjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { Button, Input, Modal, Toggle, toast } from '@cms/ui'
import { APPROVAL_KEY, type ApprovalView, ROLE_LABELS, useApproval } from '@/hooks/usePermissions'
import { api } from '@/lib/api'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useAuthStore } from '@/stores/authStore'

/** 팀원 · 권한 (T-286, 원본 CM-07 ① · G-3) — 관리자만. 서버 `/team` */

interface Member {
  id: string
  email: string
  role: string
  role_label: string
  is_active: boolean
  last_login_at: string | null
  created_at: string
}

const MEMBERS_KEY = ['team', 'members'] as const
const ROLE_HELP: Record<string, string> = {
  TENANT_ADMIN: '모두 — 설정 · 결제 · 팀원 · 승인 흐름까지',
  TENANT_PUBLISHER: '콘텐츠 · 페이지 작성 + 발행',
  TENANT_REVIEWER: '콘텐츠 · 페이지 작성 + 검토(검토 요청 기능과 함께)',
  TENANT_EDITOR: '콘텐츠 · 페이지 작성',
  TENANT_VIEWER: '조회만',
}
const ROLES = Object.keys(ROLE_HELP)

function useMembers() {
  return useQuery({
    queryKey: MEMBERS_KEY,
    queryFn: async (): Promise<Member[]> => {
      const { data } = await api.get('/v1/team/members')
      return data.data
    },
  })
}

export function TeamPage() {
  const queryClient = useQueryClient()
  const me = useAuthStore((s) => s.user?.id)
  const members = useMembers()
  const approval = useApproval().data
  const [adding, setAdding] = useState(false)
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: MEMBERS_KEY })
  const toggle = useMutation({
    mutationFn: async (enabled: boolean): Promise<ApprovalView> => {
      const { data } = await api.put('/v1/team/approval', { enabled })
      return data.data
    },
    onSuccess: (view) => queryClient.setQueryData(APPROVAL_KEY, view),
  })
  const changeRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: string }) => {
      await api.patch(`/v1/team/members/${id}`, { role })
    },
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/v1/team/members/${id}`)
    },
    onSuccess: refresh,
  })

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Users className="h-6 w-6 text-slate-400" aria-hidden />
            팀원 · 권한
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            함께 일하는 사람의 계정과 할 수 있는 일을 정해요.
          </p>
        </div>
        <Button type="button" onClick={() => setAdding(true)}>
          팀원 추가
        </Button>
      </div>

      <section className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
        <Toggle
          label="승인 흐름"
          description={
            approval?.enabled
              ? '켜져 있어요 — 발행 · 공개는 발행자 · 관리자만, 작성자 · 검토자는 초안까지 저장해요.'
              : '꺼져 있어요 — 작성할 수 있는 사람은 누구나 바로 발행해요(혼자 운영할 때).'
          }
          checked={approval?.enabled ?? false}
          disabled={toggle.isPending || !approval}
          onChange={(e) =>
            toggle.mutate(e.target.checked, {
              onSuccess: (view) =>
                toast.success(view.enabled ? '승인 흐름을 켰어요.' : '승인 흐름을 껐어요.'),
              onError: (err) => toast.error(pickErrorMessage(err, '승인 흐름을 바꾸지 못했어요.')),
            })
          }
        />
      </section>

      <section className="rounded-lg border border-slate-200 bg-white">
        {members.isLoading ? (
          <div className="h-32 animate-pulse bg-slate-50" />
        ) : members.isError ? (
          <p className="p-5 text-sm text-rose-600">팀원을 불러오지 못했어요.</p>
        ) : (
          <ul className="divide-y divide-slate-100" aria-label="팀원">
            {(members.data ?? []).map((m) => {
              const self = m.id === me
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">
                      {m.email}
                      {self && <span className="ml-2 text-xs text-slate-400">(나)</span>}
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.last_login_at
                        ? `최근 로그인 ${dayjs(m.last_login_at).format('YYYY.MM.DD')}`
                        : '로그인 전'}
                    </p>
                  </div>
                  <select
                    aria-label={`${m.email} 역할`}
                    value={m.role}
                    disabled={self || changeRole.isPending}
                    onChange={(e) =>
                      changeRole.mutate(
                        { id: m.id, role: e.target.value },
                        {
                          onSuccess: () =>
                            toast.success(
                              `${m.email} — ${ROLE_LABELS[e.target.value]}(으)로 바꿨어요.`
                            ),
                          onError: (err) =>
                            toast.error(pickErrorMessage(err, '역할을 바꾸지 못했어요.')),
                        }
                      )
                    }
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm disabled:bg-slate-50"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                  {!self && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        remove.mutate(m.id, {
                          onSuccess: () => toast.success(`${m.email} 계정을 지웠어요.`),
                          onError: (err) =>
                            toast.error(pickErrorMessage(err, '팀원을 지우지 못했어요.')),
                        })
                      }
                    >
                      지우기
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <dl className="grid gap-2 text-sm sm:grid-cols-2" aria-label="역할 설명">
        {ROLES.map((r) => (
          <div key={r} className="rounded-md bg-slate-50 p-3">
            <dt className="font-medium text-slate-800">{ROLE_LABELS[r]}</dt>
            <dd className="mt-0.5 text-xs text-slate-500">{ROLE_HELP[r]}</dd>
          </div>
        ))}
      </dl>

      <AddMemberModal
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(email, password) => {
          setAdding(false)
          setCreated({ email, password })
          refresh()
        }}
      />
      <Modal
        open={created !== null}
        onClose={() => setCreated(null)}
        title="팀원 계정을 만들었어요"
      >
        <div className="space-y-3 text-sm">
          <p className="text-slate-600">
            아래 임시 비밀번호는 지금 한 번만 보여요. 팀원에게 전하고, 첫 로그인 뒤 비밀번호를
            바꾸게 해 주세요.
          </p>
          <p className="rounded-md bg-slate-50 p-3 font-mono" aria-label="임시 비밀번호">
            {created?.email} / {created?.password}
          </p>
          <div className="flex justify-end">
            <Button type="button" onClick={() => setCreated(null)}>
              확인
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function AddMemberModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (email: string, password: string) => void
}) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('TENANT_EDITOR')
  const add = useMutation({
    mutationFn: async (): Promise<{ member: Member; temp_password: string }> => {
      const { data } = await api.post('/v1/team/members', { email: email.trim(), role })
      return data.data
    },
  })
  return (
    <Modal open={open} onClose={onClose} title="팀원 추가">
      <div className="space-y-4">
        <Input
          label="이메일"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">역할</span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]} — {ROLE_HELP[r]}
              </option>
            ))}
          </select>
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            loading={add.isPending}
            disabled={!email.includes('@')}
            onClick={() =>
              add.mutate(undefined, {
                onSuccess: (result) => {
                  setEmail('')
                  onCreated(result.member.email, result.temp_password)
                },
                onError: (err) => toast.error(pickErrorMessage(err, '팀원을 추가하지 못했어요.')),
              })
            }
          >
            추가
          </Button>
        </div>
      </div>
    </Modal>
  )
}
