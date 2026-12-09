import type { SampleContent } from '../shared/contracts'
import sample from './sample-content.json'

/**
 * restaurant-oliva 샘플 콘텐츠 (기획서 11.8, T-303) — 목업 문구 · 사진.
 * 원본은 sample-content.json 하나 — 백엔드 복사본 app/data/templates/TPL_RESTAURANT_OLIVA.json 과 같아야 한다.
 * 전화 · 주소 · 대표 · 사업자번호는 가상의 값 (실제 가게 정보를 쓰지 않는다).
 */
export const restaurantOlivaSample = sample as unknown as SampleContent
