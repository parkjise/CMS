import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(__dirname, '..')
const SHARED = join(root, 'templates/shared')
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

describe('코드형 템플릿 공용 화면 (T-302)', () => {
  it('공용 화면 · 스타일은 특정 템플릿 폴더를 불러오지 않는다', () => {
    const offenders = walk(SHARED)
      .filter((file) => /\.(tsx?|scss)$/.test(file))
      .filter((file) =>
        /(from|import|@use|@forward)\s+['"][^'"\n]*(hospital-a|restaurant-oliva)\//.test(readFileSync(file, 'utf8')),
      )
    expect(offenders).toEqual([])
  })

  it('게시판 · 회원 · 약관 · 팝업 · 연결 섹션 화면과 스타일이 공용 폴더에 있다 (T-302 · T-304)', () => {
    for (const path of [
      'board/CustomBoard.tsx',
      'member/MemberScreen.tsx',
      'policy/PolicyView.tsx',
      'popup/MainPopup.tsx',
      'popup/popupGate.ts',
      'connect/ContentList.tsx',
      'connect/BoardConnect.tsx',
      'ids.ts',
      'styles/connect/_content-list.scss',
      'styles/_mixins.scss',
      'styles/_breakpoints.scss',
      'styles/board/_board-form.scss',
      'styles/member/_mypage.scss',
      'styles/policy/_policy-view.scss',
      'styles/popup/_popup.scss',
      'styles/remixicon-subset.css',
    ]) {
      expect(statSync(join(SHARED, path)).isFile(), path).toBe(true)
    }
  })
})
