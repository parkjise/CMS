/**
 * 캔버스에서는 화면을 멈춘다 — 고치는 곳이라 슬라이드 자동 넘김 · 손으로 넘기기 · 애니메이션 ·
 * 영상 자동 재생 · 서서히 나타나기를 끈다. 방문자 화면 · 미리보기는 그대로.
 */

/** 애니메이션 · 전환을 끝 모습으로 바로 — 서서히 나타나는 글도 처음부터 보인다 */
export const FREEZE_CSS = `
*, *::before, *::after {
  animation-duration: 0s !important;
  animation-delay: 0s !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0s !important;
  transition-delay: 0s !important;
  scroll-behavior: auto !important;
}
`

interface SwiperLike {
  autoplay?: { running?: boolean; stop?: () => void }
  allowTouchMove?: boolean
  slides?: ArrayLike<Element>
  params?: { loop?: boolean }
  slideTo?: (index: number, speed?: number) => void
  slideToLoop?: (index: number, speed?: number) => void
}

const swiperOf = (el: Element | null): SwiperLike | null =>
  ((el as (Element & { swiper?: SwiperLike }) | null)?.swiper ?? null)

/** 화면의 슬라이드 · 영상을 멈춘다 — 다시 그려져 새로 생긴 것도 (부를 때마다 한 번) */
export function stopMotion(doc: Document): void {
  for (const el of Array.from(doc.querySelectorAll('.swiper, .swiper-container'))) {
    const swiper = swiperOf(el)
    if (!swiper) continue
    if (swiper.autoplay?.running) swiper.autoplay.stop?.()
    swiper.allowTouchMove = false
  }
  for (const video of Array.from(doc.querySelectorAll('video'))) {
    video.autoplay = false
    if (!video.paused) video.pause()
  }
}

/**
 * 고른 칸이 안 보이는 슬라이드 안이면 그 슬라이드로 — 2번 · 3번 슬라이드 글을 고칠 때
 * (자동 넘김은 꺼 두었으니 왼쪽 목록 · 오른쪽 패널에서 고르면 넘어간다)
 */
export function revealSlide(el: Element | null): void {
  const slide = el?.closest('.swiper-slide')
  if (!slide) return
  const swiper = swiperOf(slide.closest('.swiper, .swiper-container'))
  if (!swiper?.slides) return
  const loopIndex = slide.getAttribute('data-swiper-slide-index')
  if (swiper.params?.loop && loopIndex !== null && swiper.slideToLoop) {
    swiper.slideToLoop(Number(loopIndex), 0)
    return
  }
  const index = Array.prototype.indexOf.call(swiper.slides, slide)
  if (index >= 0) swiper.slideTo?.(index, 0)
}

/** 캔버스가 켜져 있는 동안 — 멈춤 CSS, 새로 그려질 때마다 다시 멈춤, 재생은 바로 멈춤. 끄면 되돌린다 */
export function freezeCanvas(doc: Document): () => void {
  const style = doc.createElement('style')
  style.setAttribute('data-design-freeze', '')
  style.textContent = FREEZE_CSS
  doc.head.appendChild(style)
  stopMotion(doc)
  let timer: number | undefined
  const view = doc.defaultView
  const observer =
    typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver(() => {
          view?.clearTimeout(timer)
          timer = view?.setTimeout(() => stopMotion(doc), 150)
        })
  observer?.observe(doc.body, { childList: true, subtree: true })
  // Swiper 는 그린 뒤 조금 있다 만들어진다 — 처음 몇 초는 몇 번 더
  const early = [300, 1000, 2500].map((ms) => view?.setTimeout(() => stopMotion(doc), ms))
  const onPlay = (e: Event) => {
    const video = e.target as HTMLVideoElement | null
    if (video?.tagName === 'VIDEO') video.pause()
  }
  doc.addEventListener('play', onPlay, true)
  return () => {
    style.remove()
    observer?.disconnect()
    view?.clearTimeout(timer)
    for (const t of early) view?.clearTimeout(t)
    doc.removeEventListener('play', onPlay, true)
  }
}
