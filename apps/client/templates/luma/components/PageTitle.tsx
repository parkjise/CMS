interface Props {
  eyebrow: string
  title: string
}

/**
 * 사진 없는 상단 — 회원 · 약관 · 새 게시판 · 직접 만든 페이지 · 잠긴 페이지 (T-318a).
 * 목업 서브 상단(sub-visual)은 서브 페이지 작업(T-318b)에서 옮긴다.
 */
export function PageTitle({ eyebrow, title }: Props) {
  return (
    <section className="luma-page-title">
      <div className="luma-container">
        <p className="luma-eyebrow">{eyebrow}</p>
        <h1 className="luma-title">{title}</h1>
      </div>
    </section>
  )
}
