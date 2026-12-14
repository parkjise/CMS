import { type Dispatch, type SetStateAction, useContext, useEffect, useState } from 'react'
import { UNSAFE_LocationContext } from 'react-router'

const PREFIX = 'back-state:'

/**
 * 뒤로 가기로 돌아오면 이어지는 상태 (T-319a) — 목록의 검색어 · 기간 · 쪽.
 * 글을 열었다가 뒤로 오면 같은 조건으로, 메뉴로 새로 들어오면 처음 상태로 시작한다.
 * 탭이 닫히면 사라진다 (sessionStorage).
 */
export function useBackState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  // 라우터 밖(부품만 그리는 테스트 등)이면 늘 처음 상태 — useNavigationType 은 라우터 밖에서 멈춘다
  const navigationType = useContext(UNSAFE_LocationContext)?.navigationType
  const storageKey = PREFIX + key
  const [value, setValue] = useState<T>(() => {
    if (navigationType !== 'POP') return initial
    try {
      const raw = sessionStorage.getItem(storageKey)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(value))
    } catch {
      // 저장 공간이 없으면 이어 보기만 안 된다
    }
  }, [storageKey, value])
  return [value, setValue]
}
