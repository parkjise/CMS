'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { SectionControls } from '@/components/edit/SectionControls'
import { selectEditingUi, useEditStore } from '@/lib/editStore'
import type { CodeSectionControl } from '@/lib/codeSectionControls'

interface Host {
  section: CodeSectionControl
  element: HTMLElement
}

/**
 * 코드형 템플릿 편집 모드의 섹션 컨트롤 (T-308, 기획서 11.12) — 위/아래 이동 · 숨기기.
 *
 * 코드형 섹션은 감싸개 없이 템플릿 마크업 그대로라, 편집 모드일 때만 섹션 맨 바깥
 * (`data-section-root`)에 테마형과 같은 표식(`data-section-wrapper` · `data-display-order`)을
 * 달고 그 안에 테마형 SectionControls 를 띄운다. 맨 바깥이 `display: contents` 감싸개면
 * (게시판) 첫 요소에. 샘플 섹션(아직 사업체 섹션이 아닌 것)은 고칠 수 없어 빼고 받는다.
 */
export function CodeSectionControls({ sections }: { sections: CodeSectionControl[] }) {
  const isEditMode = useEditStore(selectEditingUi)
  const [hosts, setHosts] = useState<Host[]>([])

  useEffect(() => {
    if (!isEditMode) {
      setHosts([])
      return
    }
    const found: Host[] = []
    for (const section of sections) {
      const root = document.querySelector<HTMLElement>(
        `[data-section-root="${CSS.escape(section.id)}"]`
      )
      if (!root) continue
      const element =
        getComputedStyle(root).display === 'contents'
          ? (root.firstElementChild as HTMLElement | null)
          : root
      if (!element) continue
      element.dataset.sectionWrapper = section.id
      element.dataset.displayOrder = String(section.display_order)
      found.push({ section, element })
    }
    setHosts(found)
    return () => {
      for (const { element } of found) {
        delete element.dataset.sectionWrapper
        delete element.dataset.displayOrder
      }
    }
  }, [isEditMode, sections])

  if (!isEditMode) return null
  return (
    <>
      {hosts.map(({ section, element }) =>
        createPortal(
          <SectionControls
            sectionId={section.id}
            label={section.label}
            mobileHidden={section.mobileHidden}
            connected={section.connected}
          />,
          element,
          section.id
        )
      )}
    </>
  )
}
