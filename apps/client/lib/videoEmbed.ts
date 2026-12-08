/** 동영상 칸 주소 → 보여 줄 방법 (T-277) — 서버가 검사한 주소만 들어온다(content_item._VIDEO_PATTERNS) */
export type VideoEmbed = { kind: 'iframe'; src: string } | { kind: 'file'; src: string }

const YOUTUBE = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/
const VIMEO = /^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d{5,12})/
const FILE = /^https:\/\/[^\s/]+\/\S+\.(?:mp4|webm)(?:\?\S*)?$/i

export function videoEmbed(url: string): VideoEmbed | null {
  const youtube = url.match(YOUTUBE)
  // 쿠키를 남기지 않는 주소 — hospital-a 영상 목록과 같다
  if (youtube) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${youtube[1]}?rel=0` }
  const vimeo = url.match(VIMEO)
  if (vimeo) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}?dnt=1` }
  if (FILE.test(url)) return { kind: 'file', src: url }
  return null
}
