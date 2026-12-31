'use client'
import { useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Camera,
  ChevronDown,
  Menu,
  Mic,
  Phone,
  Send,
  Smartphone,
  Sparkles,
  Tv,
  X,
} from 'lucide-react'
import type { FullPageNavLink } from './WellsBioFullPage'
import './linkcube-fullpage.css'

export interface LinkCubeFullPageProps {
  brandName: string
  headerSlot?: ReactNode
  navLinks: FullPageNavLink[]
  ctaHref: string
  visionTitle: string
  visionSubtitle: string
  addressLine: string
  phoneLine: string
  emailLine: string
  privacyHref: string
  onAction?: (href: string, label: string) => void
}

const CONCERN_CARDS = [
  {
    id: 'realestate',
    category: '부동산',
    bg: '#ecfdf5',
    question: '성수동 근처 전세 3억 이하 투룸 찾아줘',
    answer: '조건에 맞는 실제 매물과 전세자금대출 가능 여부를 한눈에 정리했어요.',
  },
  {
    id: 'job',
    category: '일자리',
    bg: '#eff6ff',
    question: '졸업하고 1년째 취준 중인데 받을 수 있는 수당 있어?',
    answer: '국민취업지원제도 유형별 수당 조건과 가까운 고용센터 신청 방법을 모았어요.',
  },
  {
    id: 'economy',
    category: '경제·금융',
    bg: '#fefce8',
    question: '올해 연말정산 뭐 바뀌었어? 나 뭐 챙겨야 해?',
    answer: '달라진 월세·신용카드 공제 한도와 꼭 챙겨야 할 증빙 서류를 출처와 함께 정리했어요.',
  },
  {
    id: 'education',
    category: '교육',
    bg: '#f5f3ff',
    question: '우리 애 내년 대학 가는데 국가장학금 언제 신청해?',
    answer: '1차·2차 신청 일정과 소득분위별 지원 금액 기준을 바로 확인할 수 있어요.',
  },
  {
    id: 'welfare',
    category: '복지·돌봄',
    bg: '#fff1f2',
    question: '애 둘 키우는 맞벌이인데 우리 집 받을 수 있는 지원금 알려줘',
    answer: '부모급여·아이돌봄·지자체 출산지원금 중 중복 수령 가능한 혜택을 추렸어요.',
  },
  {
    id: 'convenience',
    category: '생활편의',
    bg: '#f0f9ff',
    question: '다음 달 이사하는데 전입신고 언제까지 해야 돼?',
    answer: '이사 후 14일 이내 신고 방법과 확정일자·우편물 주소이전 체크리스트예요.',
  },
]

const KNOW_STEPS = [
  {
    num: '01',
    title: '국내 실시간 정보 검색',
    desc: '국내 검색 엔진 기반으로 방금 일어난 소식까지 출처와 함께 알려 줘요.',
    userMsg: '올해 연말정산 바뀐 항목 요약해 줘',
    aiMsg: '신용카드·전통시장 추가 공제와 주택청약 납입 한도가 상향되었어요. 홈택스 간소화 일정에 맞춰 신청 항목을 확인해 보세요.',
    source: '출처 · 국세청 2026 연말정산 안내',
  },
  {
    num: '02',
    title: '놓치기 쉬운 맞춤 혜택까지',
    desc: '내 조건에 맞는 정부·지자체 혜택을 찾아 주고 신청 방법도 안내해요.',
    userMsg: '청년 월세 지원 조건에 해당될까?',
    aiMsg: '만 19~34세 무주택 청년 요건을 충족하면 월 최대 20만 원씩 12개월 지원 대상이 될 수 있어요.',
    source: '출처 · 복지포털 맞춤 혜택 알리미',
  },
  {
    num: '03',
    title: '쓸수록 나에게 맞게 최적화',
    desc: '자주 묻는 관심사와 생활 패턴에 맞춰 필요한 정보만 먼저 보여 줘요.',
    userMsg: '오늘 출근길 날씨랑 우산 필요한지 알려줘',
    aiMsg: '오후 3시부터 서울 지역에 비 예보가 있어요. 접이식 우산을 챙기시는 걸 추천해요.',
    source: '출처 · 기상청 단기예보 연동',
  },
]

const ACCESS_MODES = [
  {
    id: 'voice',
    label: '말로 묻기 (음성 인식)',
    desc: '타자 입력이 번거로울 때 마이크를 누르고 평소 말하듯 편하게 물어보세요.',
  },
  {
    id: 'camera',
    label: '사진으로 묻기 (고지서 스캔)',
    desc: '각종 고지서나 안내문을 사진으로 찍으면 납부 기한과 금액을 쉽게 풀어 드려요.',
  },
  {
    id: 'call',
    label: '전화로 묻기 (100번 연결)',
    desc: '스마트폰 앱 사용이 어려우면 전용 안내 번호로 전화를 걸어 음성으로 질문하세요.',
  },
]

const FAQ_ITEMS = [
  {
    q: '링큐브(LinkCube)는 어떤 서비스인가요?',
    a: '누구나 AI를 쉽고 편리하게 이용할 수 있도록 생활 정보 검색, 특화 AI, 공공혜택 조회·신청 안내를 하나로 연결한 모두의 AI 서비스입니다.',
  },
  {
    q: '무료로 이용할 수 있나요?',
    a: '네. 일상적인 질문과 국내 정보 검색, 기본 혜택 조회 기능은 별도 이용료 없이 무료로 제공됩니다.',
  },
  {
    q: '어디에서 이용할 수 있나요?',
    a: '웹 브라우저와 모바일 앱은 물론 포털 연동, 스마트 TV, 음성 전화 안내까지 원하는 환경에서 바로 만날 수 있습니다.',
  },
  {
    q: 'AI를 처음 써보는 부모님도 쉽게 쓸 수 있나요?',
    a: '큰 글씨 모드와 말로 묻기, 고지서 사진 질문 등 시니어·초보자 친화 UI를 기본으로 제공합니다.',
  },
]

const PARTNERS = [
  '링크클라우드',
  '넥스트포털',
  '코어AI랩',
  '핀테크데이터',
  '에듀솔루션',
  '스마트홈테크',
  '메디케어AI',
  '모빌리티원',
  '그린에너지',
  '하이퍼칩스',
]

export function LinkCubeFullPage(props: LinkCubeFullPageProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [promptInput, setPromptInput] = useState('성수동 근처 전세 3억 이하 투룸 찾아줘')
  const [activeCategory, setActiveCategory] = useState('전체')
  const [knowIdx, setKnowIdx] = useState(0)
  const [largeText, setLargeText] = useState(false)
  const [accessIdx, setAccessIdx] = useState(0)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const categories = ['전체', '부동산', '일자리', '경제·금융', '교육', '복지·돌봄', '생활편의']
  const filteredConcerns =
    activeCategory === '전체'
      ? CONCERN_CARDS
      : CONCERN_CARDS.filter((c) => c.category === activeCategory)

  const activeKnow = KNOW_STEPS[knowIdx] ?? KNOW_STEPS[0]

  const handleLinkClick = (e: React.MouseEvent, href: string, label: string) => {
    if (props.onAction) {
      e.preventDefault()
      props.onAction(href, label)
    }
  }

  return (
    <div className="tlc-root" data-template-fullpage="FULLPAGE002">
      {props.headerSlot ? (
        props.headerSlot
      ) : (
        <header className="tlc-header">
          <div className="tlc-container tlc-header-inner">
            <a
              href="#top"
              className="tlc-logo"
              onClick={(e) => handleLinkClick(e, '#top', props.brandName)}
            >
              <span className="tlc-logo-mark" aria-hidden="true">
                L
              </span>
              <span>{props.brandName}</span>
            </a>

            <nav className="tlc-nav" aria-label="주 메뉴">
              {props.navLinks.map((nav) => (
                <a
                  key={nav.label}
                  href={nav.href}
                  onClick={(e) => handleLinkClick(e, nav.href, nav.label)}
                >
                  {nav.label}
                </a>
              ))}
            </nav>

            <div className="tlc-header-actions">
              <a
                href={props.ctaHref}
                className="tlc-cta-pill"
                onClick={(e) => handleLinkClick(e, props.ctaHref, '무료로 시작하기')}
              >
                무료로 시작하기
              </a>
              <button
                type="button"
                className="tlc-menu-btn"
                aria-label="메뉴 열기"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>

          {menuOpen && (
            <div className="tlc-drawer">
              {props.navLinks.map((nav) => (
                <a
                  key={nav.label}
                  href={nav.href}
                  onClick={(e) => {
                    setMenuOpen(false)
                    handleLinkClick(e, nav.href, nav.label)
                  }}
                >
                  {nav.label}
                </a>
              ))}
              <a
                href={props.ctaHref}
                className="tlc-cta-pill"
                onClick={(e) => {
                  setMenuOpen(false)
                  handleLinkClick(e, props.ctaHref, '무료로 시작하기')
                }}
              >
                무료로 시작하기
              </a>
            </div>
          )}
        </header>
      )}

      {/* 01. Hero */}
      <section className="tlc-hero" id="top">
        <div className="tlc-container">
          <div className="tlc-hero-badge">
            <Sparkles size={14} />
            <span>AI와 모두를 이음, {props.brandName}</span>
          </div>
          <h1>{props.visionTitle}</h1>
          <p className="tlc-hero-desc">{props.visionSubtitle}</p>

          <form
            className="tlc-prompt-bar"
            onSubmit={(e) => {
              e.preventDefault()
              props.onAction?.('#prompt', `질문 전송: ${promptInput}`)
            }}
          >
            <input
              type="text"
              value={promptInput}
              aria-label="AI에게 질문 입력"
              onChange={(e) => setPromptInput(e.target.value)}
            />
            <button type="submit" className="tlc-prompt-send" aria-label="질문 보내기">
              <Send size={17} />
            </button>
          </form>

          <div className="tlc-store-row">
            <button
              type="button"
              className="tlc-store-btn"
              onClick={() => props.onAction?.('#google-play', 'Google Play 앱 설치')}
            >
              Google Play에서 다운로드
            </button>
            <button
              type="button"
              className="tlc-store-btn outline"
              onClick={() => props.onAction?.('#app-store', 'App Store 앱 설치')}
            >
              App Store에서 다운로드
            </button>
          </div>
        </div>
      </section>

      {/* 02. Concern */}
      <section className="tlc-section" id="concern">
        <div className="tlc-container">
          <div className="tlc-section-head">
            <span className="tlc-eyebrow">저마다의 AI</span>
            <h2 className="tlc-section-title">생활 관심사 해결, 누구나 쉽게 쓰는 AI</h2>
            <p className="tlc-section-sub">
              내 상황에 맞는 정보부터 혜택과 필요한 절차까지 한 번에 안내해 드려요.
            </p>
          </div>

          <div className="tlc-tabs" role="group" aria-label="관심사 카테고리">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className="tlc-tab"
                aria-pressed={activeCategory === cat}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="tlc-concern-grid">
            {filteredConcerns.map((card) => (
              <article
                key={card.id}
                className="tlc-concern-card"
                style={{ background: card.bg }}
              >
                <span className="tlc-concern-tag">{card.category}</span>
                <h3>{card.question}</h3>
                <div className="tlc-concern-answer">{card.answer}</div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 03. Know */}
      <section className="tlc-section" id="know">
        <div className="tlc-container tlc-know-grid">
          <div>
            <span className="tlc-eyebrow">지금의 한국을 아는 AI</span>
            <h2 className="tlc-section-title">대한민국의 소식이 나의 혜택으로 돌아오는 AI</h2>
            <p className="tlc-section-sub" style={{ marginBottom: 28 }}>
              방금 일어난 일을 확인하고, 나에게 필요한 혜택까지 이어서 챙겨요.
            </p>

            <div className="tlc-step-list">
              {KNOW_STEPS.map((step, idx) => (
                <button
                  key={step.num}
                  type="button"
                  className="tlc-step-item"
                  aria-current={knowIdx === idx ? 'true' : undefined}
                  onClick={() => setKnowIdx(idx)}
                >
                  <div className="tlc-step-num">{step.num}</div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="tlc-phone-frame">
            <div className="tlc-phone-screen">
              <div className="tlc-phone-top">
                <span>9:41</span>
                <span>{props.brandName} AI</span>
              </div>
              <div className="tlc-chat-user">{activeKnow.userMsg}</div>
              <div className="tlc-chat-ai">
                {activeKnow.aiMsg}
                <div className="tlc-chat-source">{activeKnow.source}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 04. Where */}
      <section className="tlc-section tlc-surface-sec" id="where">
        <div className="tlc-container">
          <div className="tlc-section-head">
            <span className="tlc-eyebrow">어디서나 연결</span>
            <h2 className="tlc-section-title">AI와 모두를 이음, {props.brandName}</h2>
            <p className="tlc-section-sub">
              앱부터 포털, 스마트 TV, 전화까지 쓰던 곳에서 바로 검색하고 신청하세요.
            </p>
          </div>

          <div className="tlc-bento">
            <article className="tlc-bento-card wide">
              <div className="tlc-bento-icon">
                <Smartphone size={22} />
              </div>
              <h3>{props.brandName} 앱 · 웹</h3>
              <p>휴대폰 앱과 웹 브라우저에서 설치 없이 바로 대화를 시작할 수 있습니다.</p>
              <button
                type="button"
                className="tlc-cta-pill"
                style={{ alignSelf: 'flex-start', marginTop: 'auto' }}
                onClick={() => props.onAction?.('#web', '웹 바로 이용하기')}
              >
                웹 바로 이용하기 <ArrowRight size={14} />
              </button>
            </article>

            <article className="tlc-bento-card">
              <div className="tlc-bento-icon">
                <Sparkles size={22} />
              </div>
              <h3>포털 검색 연동</h3>
              <p>뉴스와 생활 검색 화면에서 AI 요약 답변을 바로 확인하세요.</p>
            </article>

            <article className="tlc-bento-card">
              <div className="tlc-bento-icon">
                <Tv size={22} />
              </div>
              <h3>스마트 TV 음성 질문</h3>
              <p>거실 TV 앞에서 리모컨 음성 버튼으로 편하게 물어보세요.</p>
            </article>

            <article className="tlc-bento-card">
              <div className="tlc-bento-icon">
                <Mic size={22} />
              </div>
              <h3>데스크톱 어시스턴트 (준비 중)</h3>
              <p>PC 작업 중에도 나만의 AI 에이전트에게 문의를 맡길 수 있어요.</p>
            </article>

            <article className="tlc-bento-card">
              <div className="tlc-bento-icon">
                <Phone size={22} />
              </div>
              <h3>전화로 바로 이음</h3>
              <p>앱 사용이 어렵다면 전용 안내 번호로 전화를 걸어 음성으로 이용하세요.</p>
            </article>
          </div>
        </div>
      </section>

      {/* 05. Accessibility */}
      <section className="tlc-section" id="access">
        <div className="tlc-container">
          <div className="tlc-section-head">
            <span className="tlc-eyebrow">AI 사각지대 없이</span>
            <h2 className="tlc-section-title">AI가 처음이어도 괜찮아요</h2>
            <p className="tlc-section-sub">
              큰 글씨 스위치, 음성 질문, 고지서 사진 스캔까지 누구나 쉽게 쓸 수 있습니다.
            </p>
          </div>

          <div className="tlc-access-grid">
            <div className="tlc-access-preview">
              <div className="tlc-access-toolbar">
                <strong>글씨는 크게, 화면은 단순하게</strong>
                <button
                  type="button"
                  className="tlc-toggle-btn"
                  aria-pressed={largeText}
                  onClick={() => setLargeText((v) => !v)}
                >
                  큰 글씨 {largeText ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className={`tlc-access-card ${largeText ? 'is-large' : ''}`}>
                <h4 style={{ margin: '0 0 8px' }}>무엇을 도와드릴까요?</h4>
                <p style={{ margin: 0, color: '#4b5563' }}>
                  큰 글씨 스위치를 켜면 화면의 글씨와 버튼이 크게 바뀌어 읽기 쉬워집니다.
                </p>
              </div>
            </div>

            <div className="tlc-access-list">
              {ACCESS_MODES.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  className="tlc-access-item"
                  aria-expanded={accessIdx === idx}
                  onClick={() => setAccessIdx(idx)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
                    {m.id === 'voice' ? (
                      <Mic size={18} />
                    ) : m.id === 'camera' ? (
                      <Camera size={18} />
                    ) : (
                      <Phone size={18} />
                    )}
                    <span>{m.label}</span>
                  </div>
                  {accessIdx === idx && (
                    <p style={{ margin: '10px 0 0', fontSize: 14, color: '#4b5563' }}>{m.desc}</p>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 06. Event */}
      <section className="tlc-section" id="event">
        <div className="tlc-container">
          <div className="tlc-section-head">
            <span className="tlc-eyebrow">{props.brandName} 론칭 기념 이벤트</span>
            <h2 className="tlc-section-title">음성 AI 이용하면 총 1,000명에게 경품을!</h2>
          </div>

          <div className="tlc-event-grid">
            <div className="tlc-event-banner">
              <div>
                <span className="tlc-eyebrow" style={{ color: '#fda4af' }}>
                  EVENT PERIOD
                </span>
                <h3 style={{ margin: '8px 0 12px', fontSize: 26, fontWeight: 800 }}>
                  2026.12.15 — 2027.01.31
                </h3>
                <p style={{ margin: 0, color: '#cbd5e1', fontSize: 14 }}>
                  음성으로 질문하고 이벤트 배너를 통해 응모하면 추첨을 통해 혜택을 드립니다.
                </p>
              </div>
              <button
                type="button"
                className="tlc-cta-pill"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => props.onAction?.('#event-join', '이벤트 응모 안내')}
              >
                참여 방법 확인하기
              </button>
            </div>

            <div className="tlc-prizes">
              <div className="tlc-prize-card">
                <span className="tlc-prize-badge">10명 추첨</span>
                <strong>프리미엄 건강 선물세트</strong>
              </div>
              <div className="tlc-prize-card">
                <span className="tlc-prize-badge">20명 추첨</span>
                <strong>모바일 상품권 5만원권</strong>
              </div>
              <div className="tlc-prize-card">
                <span className="tlc-prize-badge">20명 추첨</span>
                <strong>디저트 케이크 교환권</strong>
              </div>
              <div className="tlc-prize-card">
                <span className="tlc-prize-badge">950명 추첨</span>
                <strong>아메리카노 모바일 쿠폰</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 07. Partners */}
      <section className="tlc-section" id="partners">
        <div className="tlc-container">
          <div className="tlc-section-head">
            <span className="tlc-eyebrow">참여 기업</span>
            <h2 className="tlc-section-title">국내 기술 생태계로 누구나 AI를 누립니다</h2>
            <p className="tlc-section-sub">
              인프라부터 AI 모델, 생활 서비스까지 파트너 기업이 함께 만든 AI 풀스택 기술입니다.
            </p>
          </div>

          <div className="tlc-partner-grid">
            {PARTNERS.map((p) => (
              <div key={p} className="tlc-partner-chip">
                {p}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 08. FAQ */}
      <section className="tlc-section" id="faq">
        <div className="tlc-container">
          <div className="tlc-section-head">
            <span className="tlc-eyebrow">FAQ</span>
            <h2 className="tlc-section-title">자주 묻는 질문</h2>
          </div>

          <div className="tlc-faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div key={item.q} className="tlc-faq-item">
                  <button
                    type="button"
                    className="tlc-faq-q"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s',
                        flexShrink: 0,
                      }}
                    />
                  </button>
                  {isOpen && <div className="tlc-faq-a">{item.a}</div>}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* 09. Closing */}
      <section className="tlc-closing">
        <div className="tlc-container tlc-closing-grid">
          <div>
            <span className="tlc-eyebrow">AI와 모두를 이음, {props.brandName}</span>
            <h2 className="tlc-section-title" style={{ marginBottom: 20 }}>
              {props.visionTitle}
            </h2>
            <a
              href={props.ctaHref}
              className="tlc-cta-pill"
              onClick={(e) => handleLinkClick(e, props.ctaHref, '지금 무료로 시작하기')}
            >
              지금 무료로 시작하기 <ArrowRight size={15} />
            </a>
          </div>

          <div className="tlc-closing-cards">
            <div className="tlc-closing-card">
              <div>
                <strong>이용 문의</strong>
                <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
                  사용 방법·오류는 고객센터에서 도와드려요
                </div>
              </div>
              <button
                type="button"
                className="tlc-prompt-send"
                aria-label="이용 문의 바로가기"
                onClick={() => props.onAction?.('#support', '이용 문의 바로가기')}
              >
                <ArrowRight size={16} />
              </button>
            </div>
            <div className="tlc-closing-card">
              <div>
                <strong>기업·기관 제휴 문의</strong>
                <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
                  {props.emailLine}
                </div>
              </div>
              <button
                type="button"
                className="tlc-toggle-btn"
                onClick={() => props.onAction?.('#copy-email', `이메일 복사: ${props.emailLine}`)}
              >
                복사하기
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="tlc-footer">
        <div className="tlc-container">
          <div className="tlc-footer-top">
            <div>
              <strong style={{ color: '#ffffff', fontSize: 16 }}>{props.brandName}</strong>
              <p style={{ margin: '10px 0 4px' }}>{props.addressLine}</p>
              <p style={{ margin: 0 }}>{props.phoneLine}</p>
            </div>
            <a
              href={props.privacyHref}
              style={{ color: '#e5e7eb', textDecoration: 'none', fontWeight: 600 }}
              onClick={(e) => handleLinkClick(e, props.privacyHref, '개인정보처리방침')}
            >
              개인정보처리방침
            </a>
          </div>
          <div className="tlc-footer-bottom">
            <span>© {props.brandName}. All rights reserved.</span>
            <span>AI 기반 생활정보 안내 서비스</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
