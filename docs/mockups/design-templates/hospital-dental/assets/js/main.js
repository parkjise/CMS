/**
 * Alba Dental — Main Script (GSAP 인터랙션)
 */
document.addEventListener('includes:loaded', () => {
  initHeader();
  initLang();
  initTodayInfo();
  initDoctors();
  initClinicTour();
  initMedia();
  initKakaoMap();
  initFaq();
  initQuickMenu();
  if (!document.body.classList.contains('dental-sub-page')) initGsap();
});

// ── 헤더: 스크롤 시 화이트 전환 + ELEV 스타일 메가메뉴 호버 + 모바일 드로어 ──
function initHeader() {
  const header = document.getElementById('header');
  const toggle = document.getElementById('dentalMenuToggle');
  const drawer = document.getElementById('dentalDrawer');
  const backdrop = document.getElementById('dentalDrawerBackdrop');
  if (!header) return;

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // ELEV 클리닉 스타일 1뎁스 메가메뉴 호버 인터랙션 (150ms 디바운스)
  const navList = header.querySelector('.dental-nav-list');
  const navItems = header.querySelectorAll('.dental-nav-list__item');
  let navCloseTimer = null;

  if (navList && navItems.length) {
    navItems.forEach((item) => {
      item.addEventListener('mouseenter', () => {
        clearTimeout(navCloseTimer);
        navItems.forEach((other) => other.classList.toggle('is-open', other === item));
        header.classList.add('is-hovered');
      });
    });

    navList.addEventListener('mouseleave', () => {
      clearTimeout(navCloseTimer);
      navCloseTimer = setTimeout(() => {
        navItems.forEach((item) => item.classList.remove('is-open'));
        header.classList.remove('is-hovered');
      }, 150);
    });

    // 키보드 접근성 대응
    navItems.forEach((item) => {
      const link = item.querySelector('.dental-nav-link');
      link?.addEventListener('focus', () => {
        clearTimeout(navCloseTimer);
        navItems.forEach((other) => other.classList.toggle('is-open', other === item));
        header.classList.add('is-hovered');
      });
    });

    header.addEventListener('focusout', (e) => {
      if (!header.contains(e.relatedTarget)) {
        navItems.forEach((item) => item.classList.remove('is-open'));
        header.classList.remove('is-hovered');
      }
    });
  }

  const setOpen = (open) => {
    header.classList.toggle('is-open', open);
    drawer.classList.toggle('is-open', open);
    backdrop.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  toggle?.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  backdrop?.addEventListener('click', () => setOpen(false));
  drawer?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  window.addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false));
}

// ── 오늘 진료 상태 / 요일 하이라이트 (CMS 진료시간 연동 가정) ──
function initTodayInfo() {
  // 월·목 야간(~20:30), 화·수·금(~18:30), 토(~14:00), 일 휴진
  const HOURS = { 0: null, 1: [9.5, 20.5], 2: [9.5, 18.5], 3: [9.5, 18.5], 4: [9.5, 20.5], 5: [9.5, 18.5], 6: [9.5, 14] };
  const now = new Date();
  const day = now.getDay();
  const t = now.getHours() + now.getMinutes() / 60;
  const today = HOURS[day];
  const status = document.getElementById('todayStatus');
  const fmt = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`;

  document.querySelectorAll('.dental-hours li[data-days]').forEach((li) => {
    const days = li.dataset.days;
    if (days !== 'all' && days.split(',').includes(String(day)) && today) li.classList.add('is-today');
  });
  if (!status) return;

  if (!today) {
    status.textContent = '오늘은 휴진입니다';
  } else if (t >= today[0] && t < today[1]) {
    status.dataset.open = 'true';
    status.textContent = `진료 중 · ${fmt(today[1])}까지`;
  } else if (t < today[0]) {
    status.textContent = `오늘 ${fmt(today[0])} 진료 시작`;
  } else {
    status.textContent = '오늘 진료가 종료되었습니다';
  }
}

// ── 다국어 드롭다운 ──
function initLang() {
  const wrap = document.getElementById('dentalLang');
  const btn = document.getElementById('dentalLangBtn');
  const cur = document.getElementById('dentalLangCurrent');
  if (!wrap || !btn) return;
  const setOpen = (open) => {
    wrap.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!wrap.classList.contains('is-open'));
  });
  wrap.querySelectorAll('[data-lang]').forEach((opt) =>
    opt.addEventListener('click', () => {
      wrap.querySelectorAll('[data-lang]').forEach((o) => o.setAttribute('aria-selected', String(o === opt)));
      cur.textContent = opt.dataset.lang;
      document.documentElement.lang = { KOR: 'ko', ENG: 'en', JPN: 'ja', CHN: 'zh' }[opt.dataset.lang];
      setOpen(false);
    }),
  );
  document.addEventListener('click', () => setOpen(false));
  window.addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false));
}

// ── 의료진 슬라이더 (페이드 + 타원 포트레이트 전환) ──
function initDoctors() {
  const section = document.getElementById('doctors');
  const root = document.getElementById('dentalDocs');
  if (!section || !root) return;
  const slides = [...root.querySelectorAll('.dental-doc')];
  const tabs = [...section.querySelectorAll('#docPager button')];
  let idx = 0;
  let busy = false;

  const go = (next) => {
    if (busy || next === idx) return;
    next = (next + slides.length) % slides.length;
    const from = slides[idx];
    const to = slides[next];
    tabs.forEach((t, i) => {
      t.classList.toggle('is-active', i === next);
      t.setAttribute('aria-selected', String(i === next));
    });
    if (!window.gsap) {
      from.classList.remove('is-active');
      to.classList.add('is-active');
      idx = next;
      return;
    }
    busy = true;
    const items = (el) => [el.querySelector('.dental-doc__photo'), ...el.querySelectorAll('.dental-doc__body > *')];
    gsap.to(items(from), {
      opacity: 0,
      y: -14,
      duration: 0.25,
      stagger: 0.02,
      ease: 'power2.in',
      onComplete: () => {
        from.classList.remove('is-active');
        to.classList.add('is-active');
        gsap.set(items(from), { clearProps: 'all' });
        gsap.fromTo(
          items(to),
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: 'power3.out', onComplete: () => (busy = false) },
        );
        gsap.fromTo(to.querySelector('.dental-doc__photo'), { scale: 0.95 }, { scale: 1, duration: 0.6, ease: 'power3.out' });
        idx = next;
        ScrollTrigger.refresh();
      },
    });
  };

  document.getElementById('docPrev')?.addEventListener('click', () => go((idx - 1 + slides.length) % slides.length));
  document.getElementById('docNext')?.addEventListener('click', () => go((idx + 1) % slides.length));
  tabs.forEach((t, i) => t.addEventListener('click', () => go(i)));
}

// ── 카카오맵 (JavaScript 키 필요 · 없으면 OSM 임시 지도로 대체) ──
// 1) https://developers.kakao.com 에서 앱 생성 → JavaScript 키 발급
// 2) 플랫폼(Web) 에 사용 도메인 등록 (예: http://localhost:8090)
// 3) 아래 KAKAO_JS_KEY 에 발급받은 키 입력
const KAKAO_JS_KEY = 'YOUR_KAKAO_JAVASCRIPT_KEY';

function initKakaoMap() {
  const el = document.getElementById('kakaoMap');
  if (!el) return;
  const lat = Number(el.dataset.lat);
  const lng = Number(el.dataset.lng);
  const name = el.dataset.name || '';

  const fallback = () => {
    const d = 0.004;
    el.innerHTML = `<iframe title="${name} 위치 지도" loading="lazy"
      src="https://www.openstreetmap.org/export/embed.html?bbox=${lng - d * 1.6}%2C${lat - d}%2C${lng + d * 1.6}%2C${lat + d}&layer=mapnik&marker=${lat}%2C${lng}"></iframe>`;
  };

  if (!KAKAO_JS_KEY || KAKAO_JS_KEY.startsWith('YOUR_')) return fallback();

  const draw = () => {
    kakao.maps.load(() => {
      const center = new kakao.maps.LatLng(lat, lng);
      const map = new kakao.maps.Map(el, { center, level: 3 });
      map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
      const pin = document.createElement('div');
      pin.className = 'dental-map-pin';
      pin.innerHTML = `<span>${name}</span>`;
      new kakao.maps.CustomOverlay({ map, position: center, content: pin, yAnchor: 1.3 });
      new kakao.maps.Marker({ map, position: center });
    });
  };

  if (window.kakao && window.kakao.maps) return draw();
  const sc = document.createElement('script');
  sc.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_JS_KEY}&autoload=false`;
  sc.onload = draw;
  sc.onerror = fallback;
  document.head.appendChild(sc);
}

// ── 미디어 (YouTube / Instagram) 탭 및 슬라이더 인터랙션 ──
function initMedia() {
  const tabs = document.querySelectorAll('.dental-media__tab');
  const panels = document.querySelectorAll('.dental-media__panel');
  if (!tabs.length || !panels.length) return;

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('aria-controls');
      tabs.forEach((t) => {
        const isActive = t === tab;
        t.classList.toggle('is-active', isActive);
        t.setAttribute('aria-selected', String(isActive));
      });

      panels.forEach((p) => {
        const isActive = p.id === targetId;
        p.classList.toggle('is-active', isActive);
        if (isActive) {
          p.removeAttribute('hidden');
        } else {
          p.setAttribute('hidden', '');
        }
      });

      if (window.ScrollTrigger) ScrollTrigger.refresh();
    });
  });

  // 페이지네이션 닷 클릭 및 모바일 스크롤 연동
  panels.forEach((panel) => {
    const dots = panel.querySelectorAll('.dental-media__dot');
    const track = panel.querySelector('.dental-media__track');
    const cards = panel.querySelectorAll('.dental-media__card');

    dots.forEach((dot, idx) => {
      dot.addEventListener('click', () => {
        dots.forEach((d) => d.classList.remove('is-active'));
        dot.classList.add('is-active');

        if (track && cards[idx] && window.innerWidth <= 640) {
          cards[idx].scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
        }
      });
    });

    // 모바일 스와이프 시 활성 닷 업데이트
    if (track && dots.length) {
      let isTicking = false;
      track.addEventListener(
        'scroll',
        () => {
          if (!isTicking) {
            window.requestAnimationFrame(() => {
              const scrollLeft = track.scrollLeft;
              const cardWidth = cards[0]?.offsetWidth || 1;
              const activeIndex = Math.min(Math.round(scrollLeft / cardWidth), dots.length - 1);
              dots.forEach((d, i) => d.classList.toggle('is-active', i === activeIndex));
              isTicking = false;
            });
            isTicking = true;
          }
        },
        { passive: true }
      );
    }
  });
}

// ── ELEV 스타일 FAQ 아코디언 & 카테고리 필터 ──
function initFaq() {
  const tabs = document.querySelectorAll('.dental-faq-sect__tab');
  const items = document.querySelectorAll('.dental-faq-item');

  // 카테고리 필터링
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const cat = tab.dataset.cat;
      tabs.forEach((t) => t.classList.toggle('is-active', t === tab));

      items.forEach((item) => {
        const itemCat = item.dataset.cat;
        const match = cat === 'all' || itemCat === cat;
        item.classList.toggle('is-hidden', !match);
        // 닫기
        const btn = item.querySelector('.dental-faq-item__q');
        const panel = item.querySelector('.dental-faq-item__a');
        if (btn && panel) {
          btn.setAttribute('aria-expanded', 'false');
          panel.style.height = '0';
        }
      });
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    });
  });

  // 아코디언 토글
  items.forEach((item) => {
    const btn = item.querySelector('.dental-faq-item__q');
    const panel = item.querySelector('.dental-faq-item__a');
    if (!btn || !panel) return;

    btn.addEventListener('click', () => {
      const isOpen = btn.getAttribute('aria-expanded') === 'true';

      // 다른 열린 아코디언 닫기
      items.forEach((other) => {
        if (other !== item) {
          const oBtn = other.querySelector('.dental-faq-item__q');
          const oPanel = other.querySelector('.dental-faq-item__a');
          if (oBtn && oPanel) {
            oBtn.setAttribute('aria-expanded', 'false');
            if (window.gsap) {
              gsap.to(oPanel, { height: 0, duration: 0.35, ease: 'power2.inOut' });
            } else {
              oPanel.style.height = '0';
            }
          }
        }
      });

      btn.setAttribute('aria-expanded', String(!isOpen));
      if (window.gsap) {
        if (isOpen) {
          gsap.to(panel, { height: 0, duration: 0.35, ease: 'power2.inOut' });
        } else {
          gsap.set(panel, { height: 'auto' });
          gsap.from(panel, { height: 0, duration: 0.45, ease: 'power3.out' });
        }
      } else {
        panel.style.height = isOpen ? '0' : 'auto';
      }
      setTimeout(() => {
        if (window.ScrollTrigger) ScrollTrigger.refresh();
      }, 400);
    });
  });
}

// ── 치과 둘러보기 슬라이더 (LU 치과 loca_sect 레퍼런스) ──
function initClinicTour() {
  const slider = document.getElementById('tourSlider');
  const prevBtn = document.getElementById('tourPrev');
  const nextBtn = document.getElementById('tourNext');
  const progressFill = document.getElementById('tourProgress');
  if (!slider) return;

  const cards = slider.querySelectorAll('.dental-tour__card');
  if (!cards.length) return;

  const updateProgress = () => {
    const maxScroll = slider.scrollWidth - slider.clientWidth;
    if (maxScroll <= 0) {
      if (progressFill) progressFill.style.width = '100%';
      return;
    }
    const ratio = slider.scrollLeft / maxScroll;
    const minPercent = 100 / cards.length;
    const currentPercent = minPercent + ratio * (100 - minPercent);
    if (progressFill) {
      progressFill.style.width = `${Math.min(Math.max(currentPercent, minPercent), 100)}%`;
    }
    if (prevBtn) prevBtn.disabled = slider.scrollLeft <= 5;
    if (nextBtn) nextBtn.disabled = slider.scrollLeft >= maxScroll - 5;
  };

  const getScrollStep = () => {
    const card = slider.querySelector('.dental-tour__card');
    return card ? card.offsetWidth + 24 : 380;
  };

  prevBtn?.addEventListener('click', () => {
    slider.scrollBy({ left: -getScrollStep(), behavior: 'smooth' });
  });

  nextBtn?.addEventListener('click', () => {
    slider.scrollBy({ left: getScrollStep(), behavior: 'smooth' });
  });

  slider.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  updateProgress();

  // 마우스 드래그 지원
  let isDown = false;
  let startX = 0;
  let scrollLeft = 0;

  slider.addEventListener('mousedown', (e) => {
    isDown = true;
    startX = e.pageX - slider.offsetLeft;
    scrollLeft = slider.scrollLeft;
  });
  window.addEventListener('mouseup', () => {
    isDown = false;
  });
  slider.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    e.preventDefault();
    const x = e.pageX - slider.offsetLeft;
    const walk = (x - startX) * 1.5;
    slider.scrollLeft = scrollLeft - walk;
  });
}

// ── LU치과 스타일 플로팅 퀵메뉴 & TOP 버튼 & 간편예약 모달 패널 (templates 포팅) ──
function initQuickMenu() {
  const topBtn = document.getElementById('dentalQuickTop');

  if (topBtn) {
    const onScroll = () => {
      const show = window.scrollY > 250;
      topBtn.classList.toggle('is-visible', show);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    topBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // ── 간편예약 패널 (templates/components/quick-menu.html 로직 완벽 포팅) ──
  const panel = document.getElementById('dentalConsultPanel');
  const backdrop = document.getElementById('dentalConsultBackdrop');
  const closeBtn = document.getElementById('dentalConsultClose');
  const form = document.getElementById('dentalConsultForm');
  const status = document.getElementById('dentalConsultStatus');
  const openers = document.body.classList.contains('dental-sub-page') ? [] : document.querySelectorAll('[data-consult-open], a[href="#reservation"]');

  if (!panel || !form) return;

  let lastOpener = null;

  const setPanel = (open, opener = null) => {
    panel.classList.toggle('is-open', open);
    backdrop?.classList.toggle('is-open', open);
    panel.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open && window.innerWidth <= 768 ? 'hidden' : '';

    openers.forEach((btn) => {
      if (btn.hasAttribute('aria-expanded')) {
        btn.setAttribute('aria-expanded', String(open));
      }
    });

    if (open) {
      if (opener) lastOpener = opener;
      if (status) {
        status.textContent = '';
        status.className = 'dental-consult-status';
      }
      setTimeout(() => {
        panel.querySelector('input')?.focus({ preventScroll: true });
      }, 100);
    } else {
      if (lastOpener && typeof lastOpener.focus === 'function') {
        lastOpener.focus();
      }
    }
  };

  openers.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      // 퀵메뉴 내 버튼 또는 cta 카드 클릭 시 모달 열기
      if (btn.matches('[data-consult-open]') || btn.matches('.dental-cta__card') || btn.matches('.dental-header__btn')) {
        e.preventDefault();
        const isOpen = panel.classList.contains('is-open');
        setPanel(!isOpen, btn);
      }
    });
  });

  closeBtn?.addEventListener('click', () => setPanel(false));
  backdrop?.addEventListener('click', () => setPanel(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('is-open')) {
      setPanel(false);
    }
  });

  // 폼 검증 및 제출
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!status) return;

    const nameInput = form.querySelector('#consult-name');
    const phoneInput = form.querySelector('#consult-phone');
    const topicSelect = form.querySelector('#consult-topic');
    const agreeCall = form.querySelector('#consult-agree-call');
    const agreePrivacy = form.querySelector('#consult-agree-privacy');

    if (!nameInput?.value.trim()) {
      status.textContent = '성함을 입력해주세요.';
      status.className = 'dental-consult-status is-error';
      nameInput?.focus();
      return;
    }

    if (!phoneInput?.value.trim() || phoneInput.value.trim().length < 8) {
      status.textContent = '올바른 연락처를 입력해주세요.';
      status.className = 'dental-consult-status is-error';
      phoneInput?.focus();
      return;
    }

    if (!topicSelect?.value) {
      status.textContent = '진료 상담 분야를 선택해주세요.';
      status.className = 'dental-consult-status is-error';
      topicSelect?.focus();
      return;
    }

    if (!agreeCall?.checked) {
      status.textContent = '상담 연락 수신 동의가 필요합니다.';
      status.className = 'dental-consult-status is-error';
      agreeCall?.focus();
      return;
    }

    if (!agreePrivacy?.checked) {
      status.textContent = '개인정보 수집 및 이용 동의가 필요합니다.';
      status.className = 'dental-consult-status is-error';
      agreePrivacy?.focus();
      return;
    }

    status.textContent = '✓ 간편예약 신청이 접수되었습니다. 확인 후 곧 연락드리겠습니다.';
    status.className = 'dental-consult-status';
    form.reset();

    setTimeout(() => {
      setPanel(false);
    }, 2500);
  });
}

// ── GSAP: 차분하고 스무스한 인터랙션 ──
function initGsap() {
  if (!window.gsap || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add('is-gsap');

  // Hero 인트로 타임라인
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  tl.from('.dental-hero__img', { scale: 1.3, duration: 2.2, ease: 'power2.out' }, 0)
    .from('[data-hero="eyebrow"]', { y: 20, opacity: 0, duration: 1 }, 0.3)
    .from('[data-hero="line"]', { yPercent: 110, duration: 1.3, stagger: 0.15 }, 0.4)
    .from('[data-hero="desc"]', { y: 24, opacity: 0, duration: 1 }, 0.9)
    .from('[data-hero="cta"] > *', { y: 24, opacity: 0, duration: 1, stagger: 0.1 }, 1.05);

  // Hero 패럴랙스
  gsap.to('.dental-hero__bg', {
    yPercent: 14,
    ease: 'none',
    scrollTrigger: { trigger: '.dental-hero', start: 'top top', end: 'bottom top', scrub: true },
  });
  gsap.to('.dental-hero__inner', {
    yPercent: -10,
    opacity: 0.2,
    ease: 'none',
    scrollTrigger: { trigger: '.dental-hero', start: 'top top', end: 'bottom 30%', scrub: true },
  });

  // 일반 reveal (섹션 내 형제 요소 stagger)
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.fromTo(els, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.1, ease: 'power3.out' }),
  });

  // 이미지 마스크 reveal
  gsap.utils.toArray('[data-reveal-img]').forEach((el) => {
    gsap.fromTo(
      el,
      { clipPath: 'inset(12% 8% 12% 8% round 24px)', scale: 0.96 },
      {
        clipPath: 'inset(0% 0% 0% 0% round 0px)',
        scale: 1,
        duration: 1.6,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      },
    );
  });

  // About 서브 이미지 패럴랙스
  gsap.to('.dental-about__img-sub', {
    yPercent: -18,
    ease: 'none',
    scrollTrigger: { trigger: '.dental-about', start: 'top bottom', end: 'bottom top', scrub: 1 },
  });

  // 숫자 카운트업
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count);
    const obj = { v: 0 };
    ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: true,
      onEnter: () =>
        gsap.to(obj, { v: target, duration: 1.8, ease: 'power2.out', onUpdate: () => (el.textContent = Math.round(obj.v)) }),
    });
  });

  // 진료과목 카드 약한 패럴랙스 (짝수 열 오프셋)
  gsap.utils.toArray('.dental-treat__item').forEach((item, i) => {
    if (i % 2 === 1 && window.innerWidth > 1180) {
      gsap.to(item, {
        y: 48,
        ease: 'none',
        scrollTrigger: { trigger: '.dental-treat__grid', start: 'top bottom', end: 'bottom top', scrub: 1 },
      });
    }
  });

  // 푸터 워드마크
  gsap.from('.dental-footer__word', {
    yPercent: 40,
    opacity: 0,
    duration: 1.6,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.dental-footer__word', start: 'top 100%', once: true },
  });

  ScrollTrigger.refresh();
}

