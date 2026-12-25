import type { ReactElement } from 'react'
import type { SectionSketchShape } from '@/lib/sectionTiles'

/** 회색 막대 · 상자로 그린 섹션 모양 (T-294, 원본 PM-04 미리보기 타일) — 그림 파일 없이 */

const BAR = 'rounded-sm bg-slate-300'
const BOX = 'rounded-sm bg-slate-200'

const Lines = ({ count = 2 }: { count?: number }) => (
  <div className="flex flex-1 flex-col justify-center gap-1">
    <div className={`${BAR} h-1.5 w-3/4`} />
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className={`${BAR} h-1 ${i % 2 ? 'w-2/3' : 'w-full'} opacity-60`} />
    ))}
  </div>
)

const SHAPES: Record<SectionSketchShape, () => ReactElement> = {
  button: () => (
    <div className="flex h-full items-center justify-center gap-1.5">
      <div className="h-3 w-10 rounded-sm bg-slate-400" />
      <div className="h-3 w-8 rounded-sm border border-slate-400" />
    </div>
  ),
  divider: () => (
    <div className="flex h-full items-center px-3">
      <div className="h-0.5 w-full bg-slate-400" />
    </div>
  ),
  image: () => (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-4">
      <div className={`${BOX} h-8 w-full bg-slate-300`} />
      <div className={`${BAR} h-1 w-1/3 opacity-60`} />
    </div>
  ),
  hero: () => (
    <div className={`${BOX} flex h-full flex-col items-center justify-center gap-1`}>
      <div className={`${BAR} h-1.5 w-1/2 bg-slate-400`} />
      <div className={`${BAR} h-1 w-1/3`} />
      <div className="mt-1 h-2 w-6 rounded-sm bg-slate-400" />
    </div>
  ),
  text: () => (
    <div className="flex h-full px-2">
      <Lines count={3} />
    </div>
  ),
  split: () => (
    <div className="flex h-full gap-2">
      <div className={`${BOX} w-2/5`} />
      <Lines />
    </div>
  ),
  'split-reverse': () => (
    <div className="flex h-full gap-2">
      <Lines />
      <div className={`${BOX} w-2/5`} />
    </div>
  ),
  cards: () => (
    <div className="grid h-full grid-cols-3 gap-1.5">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-1 rounded-sm border border-slate-200 p-1">
          <div className={`${BOX} flex-1`} />
          <div className={`${BAR} h-1 w-3/4`} />
        </div>
      ))}
    </div>
  ),
  gallery: () => (
    <div className="grid h-full grid-cols-4 grid-rows-2 gap-1">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className={BOX} />
      ))}
    </div>
  ),
  list: () => (
    <div className="flex h-full flex-col justify-center gap-1.5 px-1">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-1.5">
          <div className="h-1.5 w-1.5 rounded-full bg-slate-400" />
          <div className={`${BAR} h-1 flex-1`} />
        </div>
      ))}
    </div>
  ),
  faq: () => (
    <div className="flex h-full flex-col justify-center gap-1">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between rounded-sm border border-slate-200 px-1 py-0.5"
        >
          <div className={`${BAR} h-1 w-2/3`} />
          <span className="text-[8px] leading-none text-slate-400">{i === 0 ? '−' : '+'}</span>
        </div>
      ))}
    </div>
  ),
  cta: () => (
    <div className={`${BOX} flex h-full items-center justify-between gap-2 px-2`}>
      <div className={`${BAR} h-1.5 w-1/2 bg-slate-400`} />
      <div className="h-3 w-8 rounded-sm bg-slate-500" />
    </div>
  ),
  form: () => (
    <div className="flex h-full flex-col justify-center gap-1 px-3">
      <div className="h-2 rounded-sm border border-slate-300" />
      <div className="h-2 rounded-sm border border-slate-300" />
      <div className="h-3 rounded-sm border border-slate-300" />
      <div className="h-2 w-8 self-end rounded-sm bg-slate-400" />
    </div>
  ),
  map: () => (
    <div className={`${BOX} relative flex h-full items-center justify-center`}>
      <div className="absolute inset-x-0 top-1/2 h-px bg-slate-300" />
      <div className="absolute inset-y-0 left-1/3 w-px bg-slate-300" />
      <div className="relative h-3 w-3 rounded-full border-2 border-slate-500 bg-white" />
    </div>
  ),
  timeline: () => (
    <div className="flex h-full items-center px-1">
      <div className="relative flex flex-1 items-center justify-between">
        <div className="absolute inset-x-0 h-px bg-slate-300" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="relative h-2 w-2 rounded-full bg-slate-400" />
        ))}
      </div>
    </div>
  ),
  circles: () => (
    <div className="flex h-full items-center justify-around">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-7 w-7 rounded-full bg-slate-200" />
      ))}
    </div>
  ),
}

export function SectionSketch({ shape }: { shape: SectionSketchShape }) {
  const Shape = SHAPES[shape]
  return (
    <div className="h-14 rounded-md bg-slate-50 p-2" aria-hidden="true" data-shape={shape}>
      <Shape />
    </div>
  )
}
