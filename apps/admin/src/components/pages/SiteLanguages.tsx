import { useEffect, useState } from 'react'
import { Languages } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import { type SiteLocales, useSaveSiteLocales } from '@/hooks/useSiteLocales'
import { pickErrorMessage } from '@/lib/errorMessages'

interface SiteLanguagesProps {
  locales: SiteLocales
  canEdit: boolean
}

/**
 * 사이트 언어 (T-284, CM-08 · G-4) — 기본 언어(한국어)는 지금 주소 그대로, 켠 언어는
 * /{주소}/en … 처럼 따로. 켜면 그 언어 홈(홈 섹션을 복사한 숨김 페이지)을 만들고,
 * 끄면 그 언어 페이지는 홈페이지에서만 사라진다(지우지 않음).
 */
export function SiteLanguagesButton({ locales, canEdit }: SiteLanguagesProps) {
  const [open, setOpen] = useState(false)
  const on = locales.locales.filter((l) => l.is_on)
  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        <Languages className="mr-1 h-4 w-4" aria-hidden="true" />
        사이트 언어 {on.length}
      </Button>
      <SiteLanguagesModal
        open={open}
        onClose={() => setOpen(false)}
        locales={locales}
        canEdit={canEdit}
      />
    </>
  )
}

function SiteLanguagesModal({
  open,
  onClose,
  locales,
  canEdit,
}: SiteLanguagesProps & { open: boolean; onClose: () => void }) {
  const save = useSaveSiteLocales()
  const [picked, setPicked] = useState<string[]>([])
  useEffect(() => {
    if (open) setPicked(locales.locales.filter((l) => l.is_on).map((l) => l.code))
  }, [open, locales])

  const toggle = (code: string) =>
    setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code]))
  const turningOn = locales.locales.filter(
    (l) => picked.includes(l.code) && !l.is_on && !l.is_default
  )

  const submit = () =>
    save.mutate(picked, {
      onSuccess: () => {
        toast.success(
          turningOn.length > 0
            ? `${turningOn.map((l) => l.label).join(', ')} 홈을 숨김으로 만들었어요. 번역한 뒤 공개해 주세요.`
            : '사이트 언어를 저장했어요.'
        )
        onClose()
      },
      onError: (err) => toast.error(pickErrorMessage(err, '사이트 언어를 저장하지 못했어요.')),
    })

  return (
    <Modal open={open} onClose={onClose} title="사이트 언어">
      <div className="space-y-4 text-sm">
        <p className="text-slate-600">
          기본 언어(한국어) 주소는 그대로이고, 다른 언어는 <code>/en/소개</code>처럼 언어 주소
          아래에 따로 만들어요. 검색엔진에는 같은 페이지의 언어 버전을 알려 줘요(hreflang).
        </p>
        <ul className="space-y-2" aria-label="언어">
          {locales.locales.map((l) => (
            <li
              key={l.code}
              className="flex items-center justify-between rounded-md border border-slate-200 p-3"
            >
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={l.is_default || picked.includes(l.code)}
                  disabled={l.is_default || !canEdit}
                  onChange={() => toggle(l.code)}
                />
                <span className="font-medium text-slate-800">{l.label}</span>
                <span className="text-xs text-slate-400">
                  {l.is_default ? '기본 언어' : `/${l.code}`}
                </span>
              </label>
              {!l.is_default && l.home_page_id && (
                <span className="text-xs text-slate-500">
                  페이지 {l.page_count}개 · 언어 홈 {l.home_public ? '공개' : '숨김'}
                </span>
              )}
            </li>
          ))}
        </ul>
        {turningOn.length > 0 && (
          <p className="rounded-md bg-blue-50 p-3 text-xs text-blue-800" role="note">
            켜면 {turningOn.map((l) => l.label).join(', ')} 홈을 홈 섹션 복사본으로 만들어요. 숨김
            상태라 번역한 뒤 공개하면 홈페이지에 언어 바꾸기가 나타나요.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            닫기
          </Button>
          {canEdit && (
            <Button type="button" loading={save.isPending} onClick={submit}>
              저장
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
