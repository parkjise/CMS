'use client'

import type { ReactNode } from 'react'
import { InquiryDryRunContext } from './submitInquiry'

/** 이 안의 문의 폼은 검사까지만 하고 보내지 않는다 — 검수 화면용 (T-358) */
export const InquiryDryRun = ({ children }: { children: ReactNode }) => (
  <InquiryDryRunContext.Provider value>{children}</InquiryDryRunContext.Provider>
)
