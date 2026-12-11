/** ALBA subpages — hospital partial / includes:loaded convention. */
document.addEventListener('includes:loaded', () => {
  if (!document.body.classList.contains('dental-sub-page')) return
  const currentPage = `${document.body.dataset.subPage}.html`
  document.querySelectorAll('.dental-header a').forEach((link) => {
    if (link.getAttribute('href') === currentPage) {
      link.setAttribute(
        'aria-current',
        link.classList.contains('dental-nav-link') ? 'true' : 'page'
      )
    }
  })
  initSubLocationMenu()
  initSubCta()
  initSubEquipment()
  initSubSpaceGallery()

  // Shared footer and floating menu point to real pages on subpages.
  const destinations = {
    '#reservation': 'reservation.html',
    '#location': 'visit.html',
    '#about': 'about.html',
    '#doctors': 'doctors.html',
    '#treatments': 'general.html',
    '#faq': 'faq.html',
    '#media': 'media.html',
  }
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    const destination = destinations[link.getAttribute('href')]
    if (destination) {
      link.href = destination
      link.removeAttribute('data-consult-open')
    }
  })

  document.querySelectorAll('button[data-consult-open]').forEach((button) => {
    button.removeAttribute('aria-haspopup')
    button.removeAttribute('aria-expanded')
    button.setAttribute('aria-label', '진료 예약·상담 페이지로 이동')
    button.addEventListener('click', () => {
      window.location.href = 'reservation.html'
    })
  })

  const input = document.getElementById('faq-search')
  const filters = [...document.querySelectorAll('[data-faq-filter]')]
  let category = '전체'
  const filterQuestions = () => {
    const term = input.value.trim().toLocaleLowerCase()
    let count = 0
    document.querySelectorAll('#faq-results details').forEach((item) => {
      const visible =
        (category === '전체' || item.dataset.category === category) &&
        item.textContent.toLocaleLowerCase().includes(term)
      item.hidden = !visible
      if (!visible) item.open = false
      if (visible) count++
    })
    document.getElementById('faq-empty').hidden = count !== 0
  }
  if (input) {
    input.addEventListener('input', filterQuestions)
    filters.forEach((button) =>
      button.addEventListener('click', () => {
        category = button.dataset.faqFilter
        filters.forEach((item) => item.setAttribute('aria-pressed', String(item === button)))
        filterQuestions()
      })
    )
  }

  const form = document.getElementById('sub-reservation-form')
  if (form) {
    const date = form.elements.date
    const today = new Date()
    date.min = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const status = document.getElementById('reservation-status')
      if (date.value < date.min) {
        date.setCustomValidity('오늘 이후의 날짜를 선택해 주세요.')
        date.reportValidity()
        return
      }
      status.textContent =
        '입력 내용을 확인했습니다. 현재는 디자인 미리보기로, 예약이 접수되지 않습니다. 실제 예약은 대표전화로 문의해 주세요.'
    })
    date.addEventListener('input', () => date.setCustomValidity(''))
  }

  if (
    window.gsap &&
    window.ScrollTrigger &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    gsap.registerPlugin(ScrollTrigger)
    initSubScrollImage()
    ScrollTrigger.batch('[data-sub-reveal]', {
      start: 'top 92%',
      once: true,
      onEnter: (elements) =>
        gsap.fromTo(
          elements,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }
        ),
    })
    ScrollTrigger.refresh()
  }
})

// Native disclosure buttons preserve real page links and animate the panel height.
function initSubLocationMenu() {
  const nav = document.querySelector('.dental-sub-top-menu')
  if (!nav) return
  const locations = [...nav.querySelectorAll('[data-location-dropdown]')]
  const setOpen = (location, open) => {
    location.classList.toggle('is-open', open)
    location.querySelector('button').setAttribute('aria-expanded', String(open))
    const panel = location.querySelector('.dental-sub-top-menu__panel')
    panel.setAttribute('aria-hidden', String(!open))
    panel.inert = !open
  }
  const closeAll = (except = null) =>
    locations.forEach((item) => {
      if (item !== except) setOpen(item, false)
    })
  locations.forEach((location) => {
    const button = location.querySelector('button')
    const links = [...location.querySelectorAll('.dental-sub-top-menu__list a')]
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true'
      closeAll(location)
      setOpen(location, open)
    })
    location.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        setOpen(location, false)
        button.focus()
        event.preventDefault()
        return
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      closeAll(location)
      setOpen(location, true)
      const index = links.indexOf(document.activeElement)
      if (event.key === 'Home') links[0]?.focus()
      else if (event.key === 'End') links.at(-1)?.focus()
      else if (event.key === 'ArrowDown') links[(index + 1) % links.length]?.focus()
      else links[index <= 0 ? links.length - 1 : index - 1]?.focus()
    })
  })
  document.addEventListener('pointerdown', (event) => {
    if (!nav.contains(event.target)) closeAll()
  })
  document.addEventListener('focusin', (event) => {
    locations.forEach((location) => {
      if (!location.contains(event.target)) setOpen(location, false)
    })
  })
}

function initSubCta() {
  const sections = document.querySelectorAll('[data-cta-observe]')
  if (
    !sections.length ||
    !('IntersectionObserver' in window) ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-active')
        observer.unobserve(entry.target)
      })
    },
    { threshold: window.matchMedia('(max-width: 640px)').matches ? 0.2 : 0.35 }
  )
  sections.forEach((section) => {
    section.classList.add('is-animated')
    observer.observe(section)
    // Keep keyboard users from tabbing into a visually unrevealed CTA.
    section.addEventListener('focusin', () => section.classList.add('is-active'), { once: true })
  })
}

// Reveal from 30% to the full viewport over a longer, softly scrubbed scroll range.
function initSubScrollImage() {
  document.querySelectorAll('[data-scroll-image]').forEach((figure) => {
    const container = figure.closest('.dental-container')
    const image = figure.querySelector('img')
    if (!container || !image) return
    const contentWidth = () => {
      const style = getComputedStyle(container)
      return container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    }
    const viewportWidth = () => document.documentElement.clientWidth
    const originalRadius = () =>
      getComputedStyle(figure).getPropertyValue('--scroll-image-radius').trim()
    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: figure,
        start: () =>
          Math.max(
            0,
            figure.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.8
          ),
        end: () => `+=${Math.max(800, window.innerHeight * 1.15)}`,
        scrub: 1.8,
        invalidateOnRefresh: true,
      },
    })
    timeline.fromTo(
      figure,
      {
        width: () => viewportWidth() * 0.3,
        marginLeft: () => (contentWidth() - viewportWidth() * 0.3) / 2,
      },
      {
        width: viewportWidth,
        marginLeft: () => (contentWidth() - viewportWidth()) / 2,
        duration: 1,
      },
      0
    )
    timeline.fromTo(image, { borderRadius: originalRadius }, { borderRadius: 0, duration: 1 }, 0)
    const caption = figure.querySelector('[data-scroll-image-caption]')
    if (caption) {
      timeline.fromTo(caption, { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.65)
    }
  })
}

// Equipment categories use semantic tabs with keyboard navigation.
function initSubEquipment() {
  const tabs = [...document.querySelectorAll('[data-equipment-tab]')]
  if (!tabs.length) return
  const items = [...document.querySelectorAll('.dental-equipment__item')]
  const activate = (selected, focus = false) => {
    const animate = window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (animate) {
      gsap.killTweensOf(items)
      gsap.set(items, { clearProps: 'opacity,transform' })
    }
    tabs.forEach((tab) => {
      const active = tab === selected
      tab.classList.toggle('is-active', active)
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active
    })
    if (focus) selected.focus()
    if (animate) {
      const panel = document.getElementById(selected.getAttribute('aria-controls'))
      gsap.fromTo(
        panel.querySelectorAll('.dental-equipment__item'),
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'opacity,transform',
        }
      )
    }
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      if (tab.getAttribute('aria-selected') !== 'true') activate(tab)
    })
    tab.addEventListener('keydown', (event) => {
      let next
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
      else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = tabs.length - 1
      else return
      event.preventDefault()
      activate(tabs[next], true)
    })
  })
}

// Three visible clinic-space slides, with duplicated neighbors for seamless edge coverage.
function initSubSpaceGallery() {
  const gallery = document.querySelector('[data-space-gallery]')
  if (!gallery) return
  const rail = gallery.querySelector('.dental-space__rail')
  const originals = [...rail.querySelectorAll('.dental-space__slide')]
  const thumbs = [...gallery.querySelectorAll('[data-space-index]')]
  const counter = gallery.querySelector('[data-space-count]')
  const progress = gallery.querySelector('[data-space-progress]')
  const total = originals.length
  if (!total) return
  const cloneSlide = (slide) => {
    const copy = slide.cloneNode(true)
    copy.setAttribute('aria-hidden', 'true')
    copy.removeAttribute('aria-label')
    copy.removeAttribute('role')
    copy.inert = true
    copy.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'))
    copy.querySelectorAll('img').forEach((image) => {
      image.alt = ''
    })
    return copy
  }
  const before = document.createDocumentFragment()
  const after = document.createDocumentFragment()
  originals.forEach((slide) => {
    before.append(cloneSlide(slide))
    after.append(cloneSlide(slide))
  })
  rail.prepend(before)
  rail.append(after)
  const slides = [...rail.querySelectorAll('.dental-space__slide')]
  let physical = total
  let index = 0
  let frame = 0
  let settleTimer
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const update = () => {
    const railBounds = rail.getBoundingClientRect()
    const center = railBounds.left + railBounds.width / 2
    let distance = Infinity
    slides.forEach((slide, i) => {
      const bounds = slide.getBoundingClientRect()
      const delta = Math.abs(bounds.left + bounds.width / 2 - center)
      if (delta < distance) {
        physical = i
        distance = delta
      }
    })
    index = physical % total
    thumbs.forEach((thumb, i) => thumb.setAttribute('aria-pressed', String(index === i)))
    counter.innerHTML = `${String(index + 1).padStart(2, '0')} <span>/ ${String(total).padStart(2, '0')}</span>`
    progress.style.width = `${100 / total}%`
    progress.style.transform = `translateX(${index * 100}%)`
    frame = 0
  }
  const go = (next, smooth = true) => {
    const bounds = slides[next].getBoundingClientRect()
    const railBounds = rail.getBoundingClientRect()
    const left =
      bounds.left - railBounds.left + rail.scrollLeft - (railBounds.width - bounds.width) / 2
    rail.scrollTo({ left, behavior: smooth && !reducedMotion.matches ? 'smooth' : 'instant' })
    if (!smooth) update()
  }
  const normalize = () => {
    update()
    if (physical < total || physical >= total * 2) go(index + total, false)
  }
  gallery
    .querySelector('[data-space-prev]')
    .addEventListener('click', () => go(Math.max(0, physical - 1)))
  gallery
    .querySelector('[data-space-next]')
    .addEventListener('click', () => go(Math.min(slides.length - 1, physical + 1)))
  thumbs.forEach((thumb, i) =>
    thumb.addEventListener('click', () => {
      const nearest = [i, i + total, i + total * 2].reduce((best, candidate) =>
        Math.abs(candidate - physical) < Math.abs(best - physical) ? candidate : best
      )
      go(nearest)
    })
  )
  rail.addEventListener(
    'scroll',
    () => {
      if (!frame) frame = requestAnimationFrame(update)
      clearTimeout(settleTimer)
      settleTimer = setTimeout(normalize, 180)
    },
    { passive: true }
  )
  rail.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') go(Math.min(slides.length - 1, physical + 1))
    else if (event.key === 'ArrowLeft') go(Math.max(0, physical - 1))
    else if (event.key === 'Home') go(total)
    else if (event.key === 'End') go(total * 2 - 1)
    else return
    event.preventDefault()
  })
  if ('ResizeObserver' in window) new ResizeObserver(() => go(index + total, false)).observe(rail)
  requestAnimationFrame(() => go(total, false))
}
