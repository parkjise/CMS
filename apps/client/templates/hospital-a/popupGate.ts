/**
 * 메인 팝업이 열려 있는지 (목업 popup.js 의 mainPopupGate, T-299).
 * 팝업이 떠 있는 동안 메인 슬라이드 자동 넘김 · 영상을 멈추고, 닫히면 다시 움직인다.
 * 팝업과 슬라이드가 어느 쪽이 먼저 그려져도 맞도록 상태 + 구독으로 둔다.
 */
type Listener = (open: boolean) => void

let open = false
const listeners = new Set<Listener>()

export const popupGate = {
  isOpen: () => open,
  set(next: boolean) {
    if (open === next) return
    open = next
    listeners.forEach((listener) => listener(next))
  },
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
