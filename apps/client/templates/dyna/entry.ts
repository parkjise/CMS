/**
 * dyna 템플릿 전용 라우트용 엔트리 — 화면을 정적 import 해서
 * 이 템플릿의 CSS·JS 가 app/(code)/tpl-dyna 라우트에만 묶이게 한다 (기획서 11.11 #26).
 */
import type { CodeTemplateEntry } from '../shared/contracts'
import { dynaManifest } from './manifest'
import { dynaSample } from './sample-content'
import DynaTemplate from './Template'

export const dynaEntry: CodeTemplateEntry = {
  manifest: dynaManifest,
  sample: dynaSample,
  load: async () => ({ default: DynaTemplate }),
}
