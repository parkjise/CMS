import { useMemo } from 'react'

/**
 * 폼을 감싼 곳에 붙여 "입력칸을 고쳤다"를 알아챈다 (T-328) — 섹션 폼은 종류마다 달라
 * 각 폼 안 상태를 들여다보지 않고, 글자 · 선택 · 스위치 · 파일 입력 이벤트를 잡는다.
 */
export function useDirtyCapture(onDirty: () => void) {
  return useMemo(
    () => ({
      onInputCapture: onDirty,
      onChangeCapture: onDirty,
    }),
    [onDirty]
  )
}
