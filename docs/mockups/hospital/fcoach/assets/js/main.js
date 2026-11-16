// F-COACH Interactive Logic
document.addEventListener('includes:loaded', () => {
  initAccordion();
  initQuiz();
  initSmoothScroll();
});

// Fallback in case includes:loaded already fired or partials are inline
if (document.readyState === 'complete' || document.readyState === 'interactive') {
  setTimeout(() => {
    initAccordion();
    initQuiz();
    initSmoothScroll();
  }, 100);
}

function initAccordion() {
  const triggers = document.querySelectorAll('.fc-accordion__trigger');
  triggers.forEach((btn) => {
    // Avoid double binding
    if (btn._hasAccordionBound) return;
    btn._hasAccordionBound = true;

    btn.addEventListener('click', () => {
      const item = btn.closest('.fc-accordion__item');
      if (!item) return;
      const isOpen = item.classList.contains('is-open');

      // Optional: close other accordions in the same group
      const parent = item.parentElement;
      if (parent) {
        parent.querySelectorAll('.fc-accordion__item').forEach((sibling) => {
          if (sibling !== item) {
            sibling.classList.remove('is-open');
            const siblingBtn = sibling.querySelector('.fc-accordion__trigger');
            if (siblingBtn) siblingBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }

      if (isOpen) {
        item.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      } else {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });
}

function initQuiz() {
  const checkboxes = document.querySelectorAll('.quiz-check');
  const alertBox = document.getElementById('quizAlert');
  if (!checkboxes.length || !alertBox) return;

  function updateRisk() {
    const checkedCount = document.querySelectorAll('.quiz-check:checked').length;
    if (checkedCount === 0) {
      alertBox.textContent = '💡 체크박스를 선택하여 창업 리스크 위험도를 점검해 보세요.';
      alertBox.style.background = 'rgba(255, 255, 255, 0.08)';
      alertBox.style.borderColor = 'rgba(255, 255, 255, 0.2)';
      alertBox.style.color = '#FFFFFF';
    } else if (checkedCount === 1) {
      alertBox.textContent = '⚠️ 1개 주의 항목 감지: 가맹 계약서 독소조항을 면밀히 검토할 필요가 있습니다.';
      alertBox.style.background = 'rgba(234, 179, 8, 0.15)';
      alertBox.style.borderColor = '#EAB308';
      alertBox.style.color = '#FDE047';
    } else {
      alertBox.textContent = `🚨 ${checkedCount}개 위험 항목 감지! 본사 마진 거품 및 폐업 위험성이 매우 높으므로 계약 보류를 강력 권고합니다.`;
      alertBox.style.background = 'rgba(193, 14, 63, 0.18)';
      alertBox.style.borderColor = 'var(--fc-accent)';
      alertBox.style.color = '#FFA4BD';
    }
  }

  checkboxes.forEach((cb) => {
    if (cb._hasQuizBound) return;
    cb._hasQuizBound = true;
    cb.addEventListener('change', updateRisk);
  });
}

function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    if (anchor._hasScrollBound) return;
    anchor._hasScrollBound = true;

    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
}

