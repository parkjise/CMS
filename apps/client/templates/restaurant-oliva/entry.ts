/**
 * restaurant-oliva 템플릿 전용 라우트용 엔트리 — 화면을 정적 import 해서
 * 이 템플릿의 CSS·JS 가 app/(code)/tpl-restaurant-oliva 라우트에만 묶이게 한다 (기획서 11.11 #26).
 */
import type { CodeTemplateEntry } from '../shared/contracts'
import { restaurantOlivaManifest } from './manifest'
import { restaurantOlivaSample } from './sample-content'
import RestaurantOlivaTemplate from './Template'

export const restaurantOlivaEntry: CodeTemplateEntry = {
  manifest: restaurantOlivaManifest,
  sample: restaurantOlivaSample,
  load: async () => ({ default: RestaurantOlivaTemplate }),
}
