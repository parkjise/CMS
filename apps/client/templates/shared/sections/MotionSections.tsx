'use client'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChartNoAxesCombined,
  FlaskConical,
  Globe2,
  Landmark,
  Layers,
  Leaf,
  Lightbulb,
  Medal,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Users,
  Workflow,
} from 'lucide-react'
import { Wrap, Heading, Photo, Action, Pager } from './CompanySections'
import type { SharedSectionProps as Props } from './Sections'
import type { SectionCardItem } from './resolve'
import './motion.css'

const symbols = [
  ChartNoAxesCombined,
  Landmark,
  ShieldCheck,
  Building2,
  Users,
  Globe2,
  Workflow,
  Lightbulb,
]
const order = (i: number) => ({ '--step': i }) as CSSProperties

function useScene() {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [entered, setEntered] = useState(false)
  const [reduced, reduce] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!window.matchMedia || !window.IntersectionObserver) {
      setVisible(true)
      setEntered(true)
      reduce(true)
      return
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => reduce(media.matches)
    change()
    media.addEventListener('change', change)
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting)
        if (entry.isIntersecting) setEntered(true)
      },
      { threshold: 0.04 }
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      media.removeEventListener('change', change)
    }
  }, [])
  return { ref, visible, entered, reduced }
}
export function Stage({
  p,
  kind,
  children,
  photo,
}: {
  p: Props
  kind: string
  children: ReactNode
  photo?: string
}) {
  const scene = useScene()
  return (
    <div ref={scene.ref} className="mc" data-ready={scene.entered || scene.reduced}>
      <Wrap data={p} kind={kind} photo={photo}>
        {children}
      </Wrap>
    </div>
  )
}

function MotionHeading({ data }: { data: Props }) {
  if (data.renderTitle) return <Heading data={data} />
  const split = () => (
    <h2 className="mc-split" aria-label={data.title}>
      {Array.from(data.title).map((letter, i) =>
        /\s/.test(letter) ? (
          letter
        ) : (
          <span key={i} aria-hidden="true" style={order(Math.min(i, 28))}>
            {letter}
          </span>
        )
      )}
    </h2>
  )
  return <Heading data={{ ...data, renderTitle: split }} />
}
function Deck({ p, kind }: { p: Props; kind: 'choice' | 'values' | 'press' }) {
  const scene = useScene()
  const [pos, move] = useState(0)
  const [paused, pause] = useState(false)
  const [hover, point] = useState(false)
  const [focused, focus] = useState(false)
  const start = useRef<number | null>(null)
  const count = p.items.length
  const current = pos % Math.max(1, count)
  const loop = count > 1 && !scene.reduced
  const [reset, skipTransition] = useState(false)
  const slides = count > 1 ? [...p.items, ...p.items.slice(0, 3)] : p.items
  function select(index: number) {
    skipTransition(false)
    move(loop && current === count - 1 && index === 0 ? count : index)
  }
  const auto = !scene.reduced && scene.visible && !paused && !hover && !focused && count > 1
  useEffect(() => {
    if (!auto) return
    const timer = window.setInterval(
      () => {
        skipTransition(false)
        move((i) => (i % count) + 1)
      },
      kind === 'values' ? 4000 : 5000
    )
    return () => window.clearInterval(timer)
  }, [count, auto, kind])
  const press = kind === 'press'
  return (
    <div
      ref={scene.ref}
      className="mc"
      data-ready={scene.entered || scene.reduced}
      onMouseEnter={() => point(true)}
      onMouseLeave={() => point(false)}
      onFocus={(e) => focus(e.target.matches(':focus-visible'))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) focus(false)
      }}
    >
      <Wrap data={p} kind={kind} photo={p.imageUrl}>
        <div className="mc-lead">
          {kind === 'values' ? <Heading data={p} /> : <MotionHeading data={p} />}
          <div className="mc-controls">
            <Pager count={count} index={current} select={select} />
            {count > 1 && !scene.reduced && (
              <button
                type="button"
                className="mc-stop"
                onClick={() => {
                  pause(!paused)
                  focus(false)
                }}
                aria-label={paused ? '자동 재생' : '자동 재생 일시정지'}
              >
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
            )}
          </div>
        </div>
        <div
          className="mc-window"
          onTouchStart={(e) => {
            start.current = e.touches[0].clientX
          }}
          onTouchEnd={(e) => {
            if (start.current === null || !count) return
            const distance = start.current - e.changedTouches[0].clientX
            if (Math.abs(distance) > 45) select((current + count + (distance > 0 ? 1 : -1)) % count)
            start.current = null
          }}
        >
          <div
            className="mc-track"
            onTransitionEnd={(e) => {
              if (e.target === e.currentTarget && pos === count) {
                skipTransition(true)
                move(0)
              }
            }}
            style={
              {
                '--pos': loop && pos === count ? count : current,
                transition: reset ? 'none' : undefined,
              } as CSSProperties
            }
          >
            {slides.map((a, i) => {
              const source = i % count
              const Icon = symbols[source % symbols.length]
              return (
                <div
                  key={a.id + '-' + i}
                  className="mc-stopover"
                  aria-hidden={i >= count}
                  data-color={source % 3}
                  style={order(i)}
                  data-current={current === source}
                  onFocus={(e) => {
                    if (i < count && e.target.matches(':focus-visible')) select(i)
                  }}
                >
                  <div className="mc-sheet">
                    {!press && <Icon size={44} strokeWidth={1.3} />}
                    {a.kicker && <small>{a.kicker}</small>}
                    <h3>{a.title}</h3>
                    <p>{a.description}</p>
                    {a.value && <span>{a.value}</span>}
                    <Action item={a} onAction={p.onAction} duplicate={i >= count} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </Wrap>
    </div>
  )
}
function Choice(p: Props) {
  return <Deck p={p} kind="choice" />
}
function Values(p: Props) {
  return <Deck p={p} kind="values" />
}
function Press(p: Props) {
  return <Deck p={p} kind="press" />
}

function Research(p: Props) {
  return (
    <Stage p={p} kind="research" photo={p.imageUrl}>
      <MotionHeading data={p} />
      <div className="mc-links">
        {p.items.map((a, i) => {
          const Icon = [FlaskConical, Leaf, Layers][i % 3]
          return (
            <div key={a.id} style={order(i)}>
              <Icon size={52} strokeWidth={1.2} />
              <h3>{a.title}</h3>
              <Action item={a} onAction={p.onAction} />
            </div>
          )
        })}
      </div>
    </Stage>
  )
}
function Solutions(p: Props) {
  return (
    <Stage p={p} kind="solutions">
      <Heading data={p} />
      <div className="mc-solutions">
        {p.items.map((a, i) => (
          <div key={a.id} style={order(i)}>
            <h3>{a.title}</h3>
            <div className="co-visual">
              <Photo src={a.imageUrl} />
              <Plus />
            </div>
            <Action item={a} onAction={p.onAction} />
          </div>
        ))}
      </div>
    </Stage>
  )
}
function Channels(p: Props) {
  const [offset, set] = useState(0)
  const current = offset % Math.max(1, p.items.length)
  const selected = p.items[current]
  return (
    <Stage p={p} kind="channels">
      <Heading data={p} />
      {selected && (
        <>
          <div className="mc-channel-view">
            <div key={selected.id} className="mc-channel-photo">
              <Photo src={selected.imageUrl || p.imageUrl} />
            </div>
            <div className="mc-channel-caption" aria-live="polite" aria-atomic="true">
              <div key={selected.id}>
                <h3>{selected.title}</h3>
                {selected.description && <p>{selected.description}</p>}
              </div>
              <Action item={selected} onAction={p.onAction} />
            </div>
          </div>
          <div className="mc-channel-menu">
            <div role="group" aria-label={p.title}>
              {p.items.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={i === current}
                  onClick={() => set(i)}
                >
                  <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <span>{item.title}</span>
                  <ArrowRight aria-hidden="true" />
                </button>
              ))}
            </div>
            <Pager count={p.items.length} index={current} select={set} />
          </div>
        </>
      )}
    </Stage>
  )
}
function Tile({ item: a, onAction }: { item: SectionCardItem; onAction: Props['onAction'] }) {
  return (
    <div
      className="mc-tile"
      onPointerEnter={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const x = (e.clientX - rect.left) / rect.width - 0.5,
          y = (e.clientY - rect.top) / rect.height - 0.5
        const horizontal = Math.abs(x) > Math.abs(y)
        e.currentTarget.style.setProperty('--dx', horizontal ? Math.sign(x) * 101 + '%' : '0%')
        e.currentTarget.style.setProperty('--dy', horizontal ? '0%' : Math.sign(y) * 101 + '%')
      }}
    >
      <Photo src={a.imageUrl} />
      <span>{a.title}</span>
      <div className="mc-overlay">
        <h3>{a.title}</h3>
        <Action item={a} onAction={onAction} />
      </div>
    </div>
  )
}
function Lineup(p: Props) {
  return (
    <Stage p={p} kind="lineup">
      <Heading data={p} />
      <div className="mc-tiles">
        {p.items.map((a) => (
          <Tile key={a.id} item={a} onAction={p.onAction} />
        ))}
      </div>
    </Stage>
  )
}
export function Counter({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current,
      match = value.match(/^([\d,]+)(.*)$/)
    if (
      !el ||
      !match ||
      !window.IntersectionObserver ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      return
    const amount = Number(match[1].replaceAll(',', ''))
    if (!Number.isFinite(amount)) return
    let frame = 0
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      const start = performance.now()
      const tick = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - start) / 3000))
        el.textContent =
          t === 1
            ? value
            : Math.floor(amount * (1 - (1 - t) ** 3)).toLocaleString('en-US') + match[2]
        if (t < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      el.textContent = value
    }
  }, [value])
  return (
    <span aria-label={value}>
      <span aria-hidden="true" ref={ref}>
        {value}
      </span>
    </span>
  )
}
function Index(p: Props) {
  return (
    <Stage p={p} kind="metrics">
      <div className="mc-lime">
        <Heading data={p} />
        <dl>
          {p.items.map((a) => (
            <div key={a.id}>
              <dt>{a.title}</dt>
              <dd>
                <Counter value={a.value || ''} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mc-icons">
        {p.items.map((a, i) => {
          const Icon = symbols[(i + 3) % symbols.length]
          return (
            <div key={a.id}>
              <Icon size={42} strokeWidth={1.15} />
              <Action item={a} onAction={p.onAction} />
            </div>
          )
        })}
      </div>
    </Stage>
  )
}
function History(p: Props) {
  const [offset, set] = useState(0)
  const current = offset % Math.max(1, p.items.length)
  return (
    <Stage p={p} kind="history">
      <div>
        <Heading data={p} />
        <Pager index={current} count={p.items.length} select={set} />
      </div>
      <div
        className="mc-years"
        style={{ '--max': p.items.length, '--pos': current } as CSSProperties}
      >
        {p.items.map((a, i) => {
          const Icon = [Medal, Building2, Globe2, Landmark][i % 4]
          return (
            <div key={a.id} data-current={i === current}>
              <button
                type="button"
                onClick={() => set(i)}
                aria-pressed={i === current}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) set(i)
                }}
              >
                {a.title}
                <Icon size={54} strokeWidth={1.1} />
              </button>
              <p>{a.description}</p>
            </div>
          )
        })}
      </div>
    </Stage>
  )
}
function Mosaic(p: Props) {
  return (
    <Stage p={p} kind="mosaic">
      <MotionHeading data={p} />
      <div className="mc-mosaic">
        {p.items.map((a) => (
          <div key={a.id}>
            <Photo src={a.imageUrl} />
            <h3>{a.title}</h3>
            <Action item={a} onAction={p.onAction} />
            <ArrowUpRight />
          </div>
        ))}
      </div>
    </Stage>
  )
}
export const motionSections = [
  Choice,
  Research,
  Solutions,
  Channels,
  Lineup,
  Values,
  Index,
  History,
  Mosaic,
  Press,
] as const
