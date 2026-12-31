'use client'
import { pageHref, type CodeTemplateProps } from '../contracts'
import { WellsBioFullPage, type FullPageCardItem, type FullPageHeroSlide } from './WellsBioFullPage'
import { LinkCubeFullPage } from './LinkCubeFullPage'
import type { SharedFullPageId } from './registry'

const DEFAULT_SLIDES: FullPageHeroSlide[] = [
  {
    id: 'slide-1',
    tabLabel: '01 INNOVATING DIAGNOSTICS',
    title: 'Connecting Diagnostics, Creating a Healthier World',
    subtitle: '정밀 체외진단 솔루션으로 전 세계의 건강한 일상을 연결합니다.',
    imageUrl:
      'https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'slide-2',
    tabLabel: '02 CONNECTING DIAGNOSTICS',
    title: 'Precision Biosensor & Molecular Platform',
    subtitle: '고감도 바이오센서와 신속 분자진단 기술로 현장 진단의 기준을 높입니다.',
    imageUrl:
      'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'slide-3',
    tabLabel: '03 TECHNOLOGY FOR LIFE',
    title: 'Global Healthcare & ODM Partner',
    subtitle: '글로벌 GMP 인증 생산라인을 기반으로 맞춤형 진단기기를 공급합니다.',
    imageUrl:
      'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1400&q=80',
  },
]

const DEFAULT_TECH: FullPageCardItem[] = [
  {
    id: 'biosensor',
    title: '바이오센서',
    description: '극미량 시료에서도 높은 민감도와 재현성을 구현하는 차세대 전기화학 센서',
    imageUrl:
      'https://images.unsplash.com/photo-1581093458791-9f3c3900df4b?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'molecular',
    title: '분자진단',
    description: '다중 실시간 PCR 및 등온증폭 기반의 초고속 감염병 분자진단 패널',
    imageUrl:
      'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'immuno',
    title: '면역진단',
    description: '형광 및 래피드 면역크로마토그래피 기술로 15분 내 정량 판독 제공',
    imageUrl:
      'https://images.unsplash.com/photo-1576086213369-97a306d36557?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'wellness',
    title: '웰니스',
    description: '일상 속 건강 지표를 손쉽게 모니터링하는 개인 맞춤형 헬스케어 디바이스',
    imageUrl:
      'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?auto=format&fit=crop&w=800&q=80',
  },
]

const DEFAULT_PILLARS: FullPageCardItem[] = [
  {
    id: 'ivd',
    badge: '01 · IVD BUSINESS',
    title: '체외진단 사업',
    description: '호흡기·감염성 질환부터 만성질환까지 아우르는 글로벌 인증 체외진단 키트와 분석 장비',
  },
  {
    id: 'healthcare',
    badge: '02 · HEALTHCARE',
    title: '헬스케어 사업',
    description: '병원과 가정을 연결하는 스마트 POCT 현장진단 및 디지털 헬스 솔루션',
  },
  {
    id: 'odm',
    badge: '03 · ODM / OEM',
    title: 'ODM / OEM',
    description: '설계·시약 배합·대량 생산·인허가까지 원스톱으로 지원하는 위탁 개발 생산',
  },
]

export function TenantFullPage({
  site: _site,
  tenantSlug,
  onCustomDomain,
  previewQuery,
  siteInfo,
  headerSlot,
  variant = 'FULLPAGE001',
}: CodeTemplateProps & { variant?: SharedFullPageId }) {
  const link = (key: string) => pageHref(tenantSlug, key, previewQuery, { noSlug: onCustomDomain })
  const brandName = siteInfo.company_name || (variant === 'FULLPAGE002' ? '링큐브' : 'NovaBio')

  if (variant === 'FULLPAGE002') {
    return (
      <LinkCubeFullPage
        brandName={brandName}
        headerSlot={headerSlot}
        navLinks={[
          { label: '일상 속 AI', href: link('about') },
          { label: '맞춤 기능', href: link('products') },
          { label: '어디서나 연결', href: link('tech') },
          { label: '쉬운 접근성', href: link('notice') },
          { label: '자주 묻는 질문', href: link('contact') },
        ]}
        ctaHref={link('contact')}
        visionTitle="모두의 삶마다, 저마다의 답을"
        visionSubtitle="생활 관심사를 해결하고 누구나 쉽게 만나는 AI 안내 서비스입니다."
        addressLine={siteInfo.address || '서울특별시 종로구 세종대로 링큐브 스퀘어'}
        phoneLine={`Tel ${siteInfo.phone || '02-0000-0000'}`}
        emailLine={siteInfo.email || 'contact@linkcube.example'}
        privacyHref={link('privacy')}
      />
    )
  }

  return (
    <WellsBioFullPage
      brandName={brandName}
      headerSlot={headerSlot}
      navLinks={[
        { label: '회사소개', href: link('about') },
        { label: '제품안내', href: link('products') },
        { label: '핵심기술', href: link('tech') },
        { label: '미디어룸', href: link('notice') },
        { label: '고객지원', href: link('contact') },
      ]}
      shopHref={link('shop')}
      heroSlides={DEFAULT_SLIDES}
      visionTitle="한 생명에 대한 책임감으로 정확한 진단을 만듭니다"
      visionSubtitle="정밀한 데이터와 끊임없는 R&D 투자를 통해 글로벌 의료 현장에 신뢰할 수 있는 진단 기준을 제시합니다."
      techAreas={DEFAULT_TECH}
      businessPillars={DEFAULT_PILLARS}
      inquiryHref={link('contact')}
      resourcesHref={link('resources')}
      endingTitle={`건강한 미래, ${brandName}에서 시작됩니다.`}
      endingSubtitle="진단에서 일상 속 건강관리까지 새로운 가치를 제공합니다."
      endingImageUrl="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80"
      addressLine={siteInfo.address || '서울특별시 강서구 마곡중앙로 바이오 R&D 센터'}
      phoneLine={`Tel ${siteInfo.phone || '02-0000-0000'} · Email ${siteInfo.email || 'contact@novabio.example'}`}
      privacyHref={link('privacy')}
      familySites={[
        { label: 'NovaBio R&D 센터', href: link('about') },
        { label: '글로벌 파트너 포털', href: link('contact') },
      ]}
    />
  )
}
