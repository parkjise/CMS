import { Modal } from '@cms/ui'
import { DESIGN_SHORTCUTS, keyLabel } from '@/lib/designShortcuts'
import { useDesignStore } from '@/stores/designStore'

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** 단축키 모음 (T-407) — ⌘ / 또는 왼쪽 위 메뉴 */
export const ShortcutsDialog = () => {
  const open = useDesignStore((s) => s.shortcutsOpen)
  const setOpen = useDesignStore((s) => s.setShortcutsOpen)
  if (!open) return null
  const mac = isMac()
  return (
    <Modal open onClose={() => setOpen(false)} title="단축키 모음" size="lg">
      <div className="grid gap-5 sm:grid-cols-2">
        {DESIGN_SHORTCUTS.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h3 className="mb-1.5 text-xs font-semibold text-slate-500">{group.title}</h3>
            <ul className="divide-y divide-slate-100 text-sm">
              {group.items.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="text-slate-700">{item.label}</span>
                  <span className="flex shrink-0 gap-1">
                    {item.keys.map((key) => (
                      <kbd
                        key={key}
                        className="min-w-6 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-center font-sans text-xs text-slate-700"
                      >
                        {keyLabel(key, mac)}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}

export default ShortcutsDialog
