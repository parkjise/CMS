const menuToggle = document.querySelector('.header__toggle')
const navigation = document.querySelector('.header__nav')
const closeMenu = () => {
  navigation.classList.remove('header__nav--open')
  menuToggle.setAttribute('aria-expanded', 'false')
  menuToggle.setAttribute('aria-label', '메뉴 열기')
}
menuToggle.addEventListener('click', () => {
  const open = menuToggle.getAttribute('aria-expanded') !== 'true'
  navigation.classList.toggle('header__nav--open', open)
  menuToggle.setAttribute('aria-expanded', String(open))
  menuToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기')
})
navigation.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMenu()
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    closeMenu()
    menuToggle.focus()
  }
})
window.matchMedia('(min-width: 768px)').addEventListener('change', (event) => {
  if (event.matches) closeMenu()
})
document.querySelectorAll('[data-filter]').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach((item) => {
      const active = item === button
      item.classList.toggle('filters__button--active', active)
      item.setAttribute('aria-pressed', String(active))
    })
    document.querySelectorAll('[data-category]').forEach((card) => {
      card.hidden =
        button.dataset.filter !== 'all' && card.dataset.category !== button.dataset.filter
    })
  })
})
const kind = document.querySelector('#kind')
const model = document.querySelector('#model')
document.querySelectorAll('[data-model]').forEach((button) => {
  button.addEventListener('click', () => {
    kind.value = '휴대폰 구매 상담'
    model.value = button.dataset.model
    document.querySelector('#inquiry').scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
    model.focus({ preventScroll: true })
  })
})
document.querySelectorAll('[data-plan]').forEach((link) => {
  link.addEventListener('click', () => {
    kind.value = link.dataset.plan
  })
})
const dialog = document.querySelector('.consult-dialog')
document.querySelector('.inquiry__form').addEventListener('submit', (event) => {
  event.preventDefault()
  const message = document.querySelector('#message').value.trim()
  document.querySelector('.consult-dialog__content').textContent =
    `상담 유형: ${kind.value}\n관심 기종: ${model.value.trim() || '미정'}\n문의 내용: ${message || '미입력'}`
  dialog.showModal()
})
dialog.querySelector('button').addEventListener('click', () => dialog.close())

const stories = document.querySelector('.customer-stories')
if (stories) {
  // A single native horizontal list on mobile; preserve the two desktop rails.
  const mobileCards = document.createElement('ul')
  mobileCards.className = 'customer-stories__cards'
  mobileCards.setAttribute('aria-label', '상담 경험 예시')
  const storyCards = [
    ...stories.querySelectorAll(
      '.customer-stories__group:not(.customer-stories__group--copy) > li'
    ),
  ]
  const originalGroups = storyCards.map((card) => card.parentElement)
  const storyBreakpoint = window.matchMedia('(max-width: 767px)')
  const arrangeStories = () => {
    if (storyBreakpoint.matches) {
      stories.querySelector('.customer-stories__layout').append(mobileCards)
      storyCards.forEach((card) => mobileCards.append(card))
    } else {
      storyCards.forEach((card, index) => originalGroups[index].append(card))
      mobileCards.remove()
    }
  }
  storyBreakpoint.addEventListener('change', arrangeStories)
  arrangeStories()
  const pause = stories.querySelector('.customer-stories__pause')
  pause.addEventListener('click', () => {
    const paused = stories.classList.toggle('customer-stories--paused')
    pause.setAttribute('aria-pressed', String(paused))
    pause.textContent = paused ? '카드 움직임 재생하기 ▷' : '카드 움직임 멈추기 Ⅱ'
  })
}
