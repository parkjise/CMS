import { useMemo } from 'react'

/**
 * 폼을 감싼 곳에 붙여 "입력칸을 고쳤다"를 알아챈다 (T-328) — 섹션 폼은 종류마다 달라
 * 각 폼 안 상태를 들여다보지 않고, 글자 · 선택 · 스위치 · 파일 입력 이벤트를 잡는다.
 *
 * 캡처 단계(onInputCapture)로 잡으면 입력칸 자신의 onChange 보다 먼저 다시 그려져
 * (이탈 경고 useBlocker 갱신), React 가 입력칸을 예전 값으로 되돌려 첫 글자가 사라진다.
 * 그래서 입력칸이 먼저 값을 받은 뒤 올라오는 버블 단계에서 잡는다.
 */
export function useDirtyCapture(onDirty: () => void) {
  return useMemo(
    () => ({
      onInput: onDirty,
      onChange: onDirty,
    }),
    [onDirty]
  )
}
