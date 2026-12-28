'use client'
import { useState, type ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  FileText,
  FolderOpen,
  MessageSquare,
  Plus,
} from 'lucide-react'
import { ResponsiveImg } from '../ResponsiveImg'
import type { SharedSectionProps as Props } from './Sections'
import type { SectionCardItem as Card } from './resolve'
import './company.css'

export function Photo({ src }: { src?: string }) {
  return src ? (
    <ResponsiveImg
      alt=""
      src={src}
      loading="lazy"
      sizes="(max-width: 800px) 100vw, 60vw"
      className="co-photo"
    />
  ) : null
}
export function Action({
  item,
  onAction,
  duplicate,
}: {
  duplicate?: boolean
  item: Card
  onAction: Props['onAction']
}) {
  const { ctaHref: href, ctaLabel: label } = item
  if (!label || !href || !/^(?:https?:\/\/|mailto:|tel:|\/(?!\/)|#|\?)/i.test(href)) return null
  return (
    <a
      className="co-link"
      tabIndex={duplicate ? -1 : undefined}
      href={href}
      onClick={
        onAction
          ? (e) => {
              e.preventDefault()
              onAction(href, label)
            }
          : undefined
      }
    >
      {label}
      <ArrowUpRight size={18} />
    </a>
  )
}
export function Heading({ data: p }: { data: Props }) {
  return (
    <div className="co-heading">
      {p.kicker && <span className="co-tag">{p.kicker}</span>}
      {p.renderTitle ? p.renderTitle() : <h2>{p.title}</h2>}
      {p.renderSubtitle ? p.renderSubtitle() : p.subtitle && <p>{p.subtitle}</p>}
    </div>
  )
}
export function Wrap({
  data: p,
  kind,
  children,
  photo,
}: {
  data: Props
  kind: string
  children: ReactNode
  photo?: string
}) {
  return (
    <section aria-label={p.title} className={'co-root co-' + kind + ' ' + (p.className || '')}>
      {photo && (
        <div className="co-back">
          <Photo key={photo} src={photo} />
        </div>
      )}
      <div className="co-body">{children}</div>
    </section>
  )
}
export function Pager({
  index,
  count,
  select,
}: {
  index: number
  count: number
  select: (i: number) => void
}) {
  if (count < 2) return null
  return (
    <div className="co-pager">
      <button
        type="button"
        aria-label="이전 항목"
        onClick={() => select((index + count - 1) % count)}
      >
        <ArrowLeft />
      </button>
      <span aria-live="polite">
        {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
      </span>
      <button type="button" aria-label="다음 항목" onClick={() => select((index + 1) % count)}>
        <ArrowRight />
      </button>
    </div>
  )
}
function Product(p: Props) {
  const [selected, set] = useState(0)
  const i = selected % Math.max(p.items.length, 1),
    a = p.items[i]
  return (
    <Wrap data={p} kind="product">
      <div>
        <Heading data={p} />
        {a && (
          <div key={a.id} className="co-fade">
            <h3>{a.title}</h3>
            <p>{a.description}</p>
            <Action item={a} onAction={p.onAction} />
          </div>
        )}
        <Pager index={i} count={p.items.length} select={set} />
      </div>
      <div key={a?.id} className="co-visual co-fade">
        <Photo src={a?.imageUrl || p.imageUrl} />
      </div>
    </Wrap>
  )
}
function Profile(p: Props) {
  return (
    <Wrap data={p} kind="profile">
      <Heading data={p} />
      <dl>
        {p.items.map((a) => (
          <div key={a.id}>
            <dt>{a.title}</dt>
            <dd>
              {a.value || a.description}
              <Action item={a} onAction={p.onAction} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="co-visual">
        <Photo src={p.imageUrl || p.items[0]?.imageUrl} />
      </div>
    </Wrap>
  )
}
function Business(p: Props) {
  const [selected, set] = useState(0)
  const i = selected % Math.max(1, p.items.length)
  return (
    <Wrap data={p} kind="business">
      <Heading data={p} />
      <div className="co-cards">
        {p.items.map((a, j) => (
          <div key={a.id} className="co-card" data-current={i === j}>
            <div className="co-visual">
              <Photo src={a.imageUrl} />
            </div>
            <div>
              <small>{a.kicker}</small>
              <h3>{a.title}</h3>
              <p>{a.description}</p>
              <Action item={a} onAction={p.onAction} />
            </div>
          </div>
        ))}
      </div>
      <Pager index={i} count={p.items.length} select={set} />
    </Wrap>
  )
}
function Resources(p: Props) {
  return (
    <Wrap data={p} kind="resources" photo={p.imageUrl}>
      <Heading data={p} />
      <div className="co-files">
        {p.items.map((a, i) => {
          const Icon = [FileText, FolderOpen, MessageSquare][i % 3]
          return (
            <div key={a.id}>
              <Icon size={40} strokeWidth={1.2} />
              <h3>{a.title}</h3>
              <p>{a.description}</p>
              <Action item={a} onAction={p.onAction} />
            </div>
          )
        })}
      </div>
    </Wrap>
  )
}
function Media(p: Props) {
  const [category, set] = useState('')
  const categories = Array.from(new Set(p.items.map((a) => a.category || '').filter(Boolean)))
  const filter = categories.includes(category) ? category : ''
  return (
    <Wrap data={p} kind="media">
      <Heading data={p} />
      <div className="co-index">
        {categories.length > 0 && (
          <div className="co-filter">
            {['', ...categories].map((c) => (
              <button type="button" key={c} aria-pressed={filter === c} onClick={() => set(c)}>
                {c || '전체'}
              </button>
            ))}
          </div>
        )}
        <div className="co-stories">
          {p.items
            .filter((a) => !filter || filter === a.category)
            .map((a) => (
              <div className="co-story co-fade" key={a.id}>
                <div>
                  <small>{a.category}</small> {a.kicker}
                  <h3>{a.title}</h3>
                  <p>{a.description}</p>
                  <Action item={a} onAction={p.onAction} />
                </div>
                {a.imageUrl && (
                  <div className="co-visual">
                    <Photo src={a.imageUrl} />
                  </div>
                )}
              </div>
            ))}
        </div>
      </div>
    </Wrap>
  )
}
function Range(p: Props) {
  const [active, set] = useState(0)
  return (
    <Wrap data={p} kind="range">
      <Heading data={p} />
      <div className="co-strip">
        {p.items.map((a, i) => {
          const open = i === active % Math.max(1, p.items.length)
          return (
            <div key={a.id} data-open={open}>
              <Photo src={a.imageUrl} />
              <button
                type="button"
                aria-expanded={open}
                onClick={() => set(i)}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') set(i)
                }}
              >
                <span>{a.title}</span>
                <Plus />
              </button>
              {open && (
                <div className="co-fade">
                  <p>{a.description}</p>
                  <Action item={a} onAction={p.onAction} />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Wrap>
  )
}
function Journal(p: Props) {
  const [offset, set] = useState(0)
  const start = offset % Math.max(1, p.items.length)
  return (
    <Wrap data={p} kind="journal" photo={p.imageUrl || p.items[0]?.imageUrl}>
      <Heading data={p} />
      <div className="co-reel">
        {[...p.items.slice(start), ...p.items.slice(0, start)].slice(0, 2).map((a) => (
          <div key={a.id} className="co-fade">
            <div>
              <small>{a.kicker}</small>
              <h3>{a.title}</h3>
              <p>{a.description}</p>
              <Action item={a} onAction={p.onAction} />
            </div>
            <div className="co-visual">
              <Photo src={a.imageUrl} />
            </div>
          </div>
        ))}
      </div>
      <Pager index={start} count={p.items.length} select={set} />
    </Wrap>
  )
}
function Services(p: Props) {
  const [active, set] = useState(0)
  const selected = p.items[active % Math.max(1, p.items.length)]
  return (
    <Wrap data={p} kind="services">
      <div>
        <Heading data={p} />
        {selected && (
          <div className="co-fade" key={selected.id}>
            <p>{selected.description}</p>
            <Action item={selected} onAction={p.onAction} />
          </div>
        )}
      </div>
      <div className="co-orbs">
        {p.items.map((a, i) => (
          <button type="button" key={a.id} aria-pressed={a === selected} onClick={() => set(i)}>
            <span className="co-visual">
              <Photo src={a.imageUrl} />
            </span>
            <span>{a.title}</span>
          </button>
        ))}
      </div>
    </Wrap>
  )
}
function Fields(p: Props) {
  const [active, set] = useState(0)
  const selected = p.items[active % Math.max(1, p.items.length)]
  return (
    <Wrap data={p} kind="fields" photo={selected?.imageUrl || p.imageUrl}>
      <Heading data={p} />
      <div className="co-fields-list">
        {p.items.map((a, i) => (
          <div key={a.id}>
            <button
              type="button"
              aria-pressed={a === selected}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') set(i)
              }}
              onClick={() => set(i)}
            >
              <span>{a.title}</span>
              <ArrowDownRight />
            </button>
            {selected === a && (
              <div className="co-fade">
                <p>{a.description}</p>
                <Action item={a} onAction={p.onAction} />
              </div>
            )}
          </div>
        ))}
      </div>
    </Wrap>
  )
}
function Figures(p: Props) {
  return (
    <Wrap data={p} kind="figures" photo={p.imageUrl || p.items[0]?.imageUrl}>
      <Heading data={p} />
      <dl>
        {p.items.map((a) => (
          <div key={a.id}>
            <dt>{a.title}</dt>
            <dd>{a.value || a.description}</dd>
            <dd>
              <Action item={a} onAction={p.onAction} />
            </dd>
          </div>
        ))}
      </dl>
    </Wrap>
  )
}
export const companySections = [
  Product,
  Profile,
  Business,
  Resources,
  Media,
  Range,
  Journal,
  Services,
  Fields,
  Figures,
] as const
