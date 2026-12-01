import { describe, expect, it } from 'vitest'
import { videoEmbed } from '@/lib/videoEmbed'

// 콘텐츠 동영상 칸 (T-277)
describe('videoEmbed', () => {
  it('유튜브 · 비메오는 퍼가기 주소, mp4 · webm 은 파일', () => {
    expect(videoEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3')).toEqual({
      kind: 'iframe',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
    })
    expect(videoEmbed('https://youtube.com/shorts/abcDEF12345')?.src).toContain('/embed/abcDEF12345')
    expect(videoEmbed('https://vimeo.com/76979871')).toEqual({
      kind: 'iframe',
      src: 'https://player.vimeo.com/video/76979871?dnt=1',
    })
    expect(videoEmbed('https://cdn.example.com/v/a.WEBM')).toEqual({ kind: 'file', src: 'https://cdn.example.com/v/a.WEBM' })
  })

  it('모르는 주소는 그리지 않는다', () => {
    expect(videoEmbed('http://youtu.be/dQw4w9WgXcQ')).toBeNull()
    expect(videoEmbed('https://evil.example/x')).toBeNull()
    expect(videoEmbed('javascript:alert(1)')).toBeNull()
  })
})
