'use client'
import { useState, type CSSProperties } from 'react'
import {
  Orbit,
  Layers,
  Hexagon,
  Globe2,
  ChartSpline,
  Waypoints,
  Command,
  Aperture,
  Boxes,
  Wind,
} from 'lucide-react'
import { Stage, Counter } from './MotionSections'
import { Heading, Action, Photo, Pager } from './CompanySections'
import type { SharedSectionProps as Props } from './Sections'
import type { SectionCardItem as Card } from './resolve'
import './industry.css'

const marks = [
  Orbit,
  Layers,
  Hexagon,
  Globe2,
  ChartSpline,
  Waypoints,
  Command,
  Aperture,
  Boxes,
  Wind,
]
const step = (i: number) => ({ '--ix': i }) as CSSProperties
function useIndex(count: number) {
  const [index, select] = useState(0)
  return { index: index % Math.max(1, count), count, select }
}
function Copy({ a, p }: { a: Card; p: Props }) {
  return (
    <>
      {a.kicker && <small>{a.kicker}</small>}
      <h3>{a.title}</h3>
      {a.description && <p>{a.description}</p>}
      <Action item={a} onAction={p.onAction} />
    </>
  )
}
function Metrics(p: Props) {
  return (
    <Stage p={p} kind="glass" photo={p.imageUrl}>
      <Heading data={p} />
      <div className="ix-metrics">
        {p.items.map((a, i) => {
          const Icon = marks[i % marks.length]
          return (
            <article key={a.id} style={step(i)}>
              <Icon size={46} strokeWidth={1.2} />
              <h3>{a.title}</h3>
              <strong>
                <Counter value={a.value || ''} />
              </strong>
              {a.description && <p>{a.description}</p>}
              <Action item={a} onAction={p.onAction} />
            </article>
          )
        })}
      </div>
    </Stage>
  )
}
function Technology(p: Props) {
  const { index, select } = useIndex(p.items.length)
  const active = p.items[index]
  return (
    <Stage p={p} kind="tech-index">
      <div>
        <Heading data={p} />
        {active && (
          <div className="ix-statement" key={active.id}>
            <strong>{active.kicker || active.title}</strong>
            <p>{active.description}</p>
            <Action item={active} onAction={p.onAction} />
          </div>
        )}
      </div>
      <div className="ix-index">
        {p.items.map((a, i) => (
          <button
            type="button"
            key={a.id}
            style={step(i)}
            aria-pressed={index === i}
            onFocus={() => select(i)}
            onMouseEnter={() => select(i)}
            onClick={() => select(i)}
          >
            <span aria-hidden>{String(i + 1).padStart(2, '0')}</span>
            <b>{a.title}</b>
            {a.value && <em>{a.value}</em>}
          </button>
        ))}
      </div>
    </Stage>
  )
}
function Bulletin({ data: p, split = false }: { data: Props; split?: boolean }) {
  const feature = split && p.items.length > 1 ? p.items[p.items.length - 1] : null
  const items = feature ? p.items.slice(0, -1) : p.items
  const pager = useIndex(items.length)
  const order = items.slice(pager.index).concat(items.slice(0, pager.index)).slice(0, 3)
  return (
    <Stage p={p} kind={split ? 'dispatch' : 'bulletin'}>
      <div className="ix-news">
        <Heading data={p} />
        <div className="ix-row" key={order[0]?.id}>
          {order.map((a, i) => (
            <article key={a.id} style={step(i)}>
              <div className="ix-frame">
                <Photo src={a.imageUrl} />
              </div>
              <Copy a={a} p={p} />
            </article>
          ))}
        </div>
        <div className="ix-progress">
          <div>
            <span style={{ width: ((pager.index + 1) / Math.max(1, items.length)) * 100 + '%' }} />
          </div>
          <Pager {...pager} />
        </div>
      </div>
      {feature && (
        <article className="ix-event">
          <div className="ix-frame">
            <Photo src={feature.imageUrl} />
          </div>
          <Copy a={feature} p={p} />
        </article>
      )}
    </Stage>
  )
}
function News(p: Props) {
  return <Bulletin data={p} />
}
function Dispatch(p: Props) {
  return <Bulletin data={p} split />
}

function Network(p: Props) {
  const { index, select } = useIndex(p.items.length)
  const active = p.items[index]
  return (
    <Stage p={p} kind="atlas">
      <div className="ix-map">
        <svg viewBox="0 0 500 400" fill="none" stroke="currentColor" aria-hidden>
          <circle cx="250" cy="200" r="190" />
          {[60, 120, 160].map((r) => (
            <ellipse key={r} cx="250" cy="200" rx={r} ry="190" />
          ))}
          {[60, 125, 175].map((r) => (
            <ellipse key={r} cx="250" cy="200" rx="190" ry={r} />
          ))}
          <path
            stroke="var(--accent)"
            strokeDasharray="4 5"
            d="M90 255Q245 -50 420 155Q310 100 250 310Q225 147 90 255Z"
          />
        </svg>
        {p.items.map((a, i) => {
          const angle = i * 2.4 - 1.1,
            r = 15 + Math.sqrt((i + 1) / p.items.length) * 22
          return (
            <button
              key={a.id}
              type="button"
              style={{
                ...step(i),
                left: 50 + r * Math.cos(angle) + '%',
                top: 50 + r * Math.sin(angle) + '%',
              }}
              aria-pressed={index === i}
              onClick={() => select(i)}
              onMouseEnter={() => select(i)}
              onFocus={() => select(i)}
            >
              {a.title}
            </button>
          )
        })}
      </div>
      <div>
        <Heading data={p} />
        {active && (
          <article className="ix-location" key={active.id}>
            <Copy a={active} p={p} />
          </article>
        )}
      </div>
    </Stage>
  )
}
function Portal(p: Props) {
  const slides = p.items.filter((_, i) => i === 0 || i > 3)
  const pager = useIndex(slides.length),
    active = slides[pager.index]
  return (
    <Stage p={p} kind="portal">
      <Heading data={p} />
      <div className="ix-portal">
        {active && (
          <div className="ix-lead">
            <article className="ix-photo" key={active.id}>
              <Photo src={active.imageUrl} />
              <Copy a={active} p={p} />
            </article>
            <Pager {...pager} />
          </div>
        )}
        {p.items.slice(1, 4).map((a, i) => (
          <article key={a.id} className={i === 2 ? 'ix-photo' : 'ix-menu'} style={step(i + 1)}>
            {i === 2 && <Photo src={a.imageUrl} />}
            <Copy a={a} p={p} />
          </article>
        ))}
      </div>
    </Stage>
  )
}
function Living(p: Props) {
  return (
    <Stage p={p} kind="living">
      <Heading data={p} />
      <div className="ix-living">
        {p.items.map((a, i) => (
          <article className="ix-photo" key={a.id} style={step(i)}>
            <Photo src={a.imageUrl} />
            <Copy a={a} p={p} />
          </article>
        ))}
      </div>
    </Stage>
  )
}
function Fields(p: Props) {
  return (
    <Stage p={p} kind="sectors">
      <Heading data={p} />
      <div className="ix-fields">
        {p.items.map((a, i) => (
          <article key={a.id} style={step(i)}>
            <div>
              <Copy a={a} p={p} />
            </div>
            <div className="ix-frame">
              <Photo src={a.imageUrl} />
            </div>
          </article>
        ))}
      </div>
    </Stage>
  )
}
function Partners(p: Props) {
  return (
    <Stage p={p} kind="partners">
      <Heading data={p} />
      <div className="ix-partners">
        {p.items.map((a, i) => {
          const Icon = marks[i % marks.length]
          return (
            <article key={a.id} style={step(i)}>
              {a.imageUrl ? (
                <div className="ix-mark">
                  <Photo src={a.imageUrl} />
                </div>
              ) : (
                <Icon aria-hidden size={30} />
              )}
              <h3>{a.title}</h3>
              <Action item={a} onAction={p.onAction} />
            </article>
          )
        })}
      </div>
    </Stage>
  )
}
function Careers(p: Props) {
  return (
    <Stage p={p} kind="careers">
      <Heading data={p} />
      <div className="ix-careers">
        {p.items.map((a, i) => (
          <article key={a.id} style={step(i)}>
            <div className="ix-frame">
              <Photo src={a.imageUrl} />
            </div>
            <Copy a={a} p={p} />
          </article>
        ))}
      </div>
    </Stage>
  )
}
export const industrySections = [
  Metrics,
  Technology,
  News,
  Network,
  Portal,
  Living,
  Fields,
  Dispatch,
  Partners,
  Careers,
] as const
