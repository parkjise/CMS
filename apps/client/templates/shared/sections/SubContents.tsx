'use client'

import { useId, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  ChevronDown,
  ClipboardCheck,
  MessagesSquare,
  UserRoundCheck,
  FileText,
  Handshake,
} from 'lucide-react'
import { Stage } from './MotionSections'
import { Heading, Photo, Action } from './CompanySections'
import type { SharedSectionProps as Props } from './Sections'
import './subContents.css'

const order = (i: number) => ({ '--sc-delay': Math.min(i, 6) * 90 + 'ms' }) as CSSProperties

function Offices(p: Props) {
  return (
    <Stage p={p} kind="sc-offices">
      <Heading data={p} />
      {p.items.map((a, i) => (
        <article key={a.id} className="sc-enter" style={order(i)}>
          {a.imageUrl && (
            <div className="sc-shot">
              <Photo src={a.imageUrl} />
            </div>
          )}
          <div>
            {a.kicker && <small>{a.kicker}</small>}
            <h3>{a.title}</h3>
            <dl>
              {[
                ['주소', a.description],
                ['대표전화', a.value],
                ['운영시간', a.category],
              ].map(
                ([label, text]) =>
                  text && (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{text}</dd>
                    </div>
                  )
              )}
            </dl>
            <Action item={a} onAction={p.onAction} />
          </div>
        </article>
      ))}
    </Stage>
  )
}

function Milestones(p: Props) {
  return (
    <Stage p={p} kind="sc-years">
      <Heading data={p} />
      {p.items.map((a, i) => (
        <article key={a.id} className="sc-enter" style={order(i)}>
          <div>
            <h3>{a.title}</h3>
            {a.imageUrl && (
              <div className="sc-shot">
                <Photo src={a.imageUrl} />
              </div>
            )}
          </div>
          <div>
            {a.description?.split('\n').map((line, j) => {
              const parts = line.split('|')
              return (
                <p key={j}>
                  {parts.length > 1 && <b>{parts.shift()}</b>}
                  <span>{parts.join('|')}</span>
                </p>
              )
            })}
            <Action item={a} onAction={p.onAction} />
          </div>
        </article>
      ))}
    </Stage>
  )
}

function Questions(p: Props) {
  const uid = useId()
  const [filter, setFilter] = useState('')
  const [opened, open] = useState<string | null>(null)
  const groups = [...new Set(p.items.map((a) => a.category).filter((x): x is string => !!x))]
  const active = groups.includes(filter) ? filter : ''
  return (
    <Stage p={p} kind="sc-faq">
      <Heading data={p} />
      {groups.length > 0 && (
        <div className="sc-filters">
          {['', ...groups].map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={active === g}
              onClick={() => {
                setFilter(g)
                open(null)
              }}
            >
              {g || '전체'}
            </button>
          ))}
        </div>
      )}
      {p.items
        .filter((a) => !active || a.category === active)
        .map((a, i) => {
          const show = opened === a.id,
            id = uid + '-' + i
          return (
            <article className="sc-enter" key={a.id} style={order(i)}>
              <h3>
                <button
                  type="button"
                  aria-expanded={show}
                  aria-controls={id}
                  onClick={() => open(show ? null : a.id)}
                >
                  {a.category && <small>{a.category}</small>}
                  <b aria-hidden>Q</b>
                  <span>{a.title}</span>
                  <ChevronDown aria-hidden />
                </button>
              </h3>
              <div className="sc-answer" id={id} aria-hidden={!show} inert={!show}>
                <div>
                  <div>
                    <p>{a.description}</p>
                    <Action item={a} onAction={p.onAction} />
                  </div>
                </div>
              </div>
            </article>
          )
        })}
    </Stage>
  )
}

const steps = [FileText, ClipboardCheck, MessagesSquare, UserRoundCheck, Handshake]
function Process(p: Props) {
  return (
    <Stage p={p} kind="sc-steps">
      <Heading data={p} />
      <ol>
        {p.items.map((a, i) => {
          const Icon = steps[i % steps.length]
          return (
            <li className="sc-enter" key={a.id} style={order(i)}>
              <small>{a.kicker || String(i + 1).padStart(2, '0')}</small>
              <h3>{a.title}</h3>
              <div className="sc-symbol">
                {a.imageUrl ? (
                  <Photo src={a.imageUrl} />
                ) : (
                  <Icon aria-hidden size={46} strokeWidth={1.25} />
                )}
              </div>
              {a.value && <strong>{a.value}</strong>}
              <p>{a.description}</p>
              <Action item={a} onAction={p.onAction} />
              <ArrowRight className="sc-arrow" size={21} aria-hidden />
            </li>
          )
        })}
      </ol>
    </Stage>
  )
}

function Results(p: Props) {
  const [table, setTable] = useState(false)
  const nums = p.items.map((a) => Number.parseFloat(a.value?.replaceAll(',', '') || ''))
  const magnitudes = nums.map((n) => (Number.isFinite(n) ? n : 0))
  const low = Math.min(0, ...magnitudes),
    high = Math.max(0, ...magnitudes)
  const span = high - low || 1
  return (
    <Stage p={p} kind="sc-results">
      <Heading data={p} />
      {p.items.length > 0 && (
        <div className="sc-report sc-enter">
          <div className="sc-toolbar">
            <button type="button" aria-pressed={!table} onClick={() => setTable(false)}>
              그래프
            </button>
            <button type="button" aria-pressed={table} onClick={() => setTable(true)}>
              표
            </button>
          </div>
          {table ? (
            <table>
              <caption>{p.title}</caption>
              <thead>
                <tr>
                  <th scope="col">구분</th>
                  <th scope="col">실적</th>
                </tr>
              </thead>
              <tbody>
                {p.items.map((a) => (
                  <tr key={a.id}>
                    <th scope="row">{a.title}</th>
                    <td>{a.value || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="sc-scroll" tabIndex={0} role="group" aria-label={p.title}>
              <div className="sc-bars" style={{ minWidth: p.items.length * 62 + 'px' }}>
                <div className="sc-zero" style={{ bottom: (-low / span) * 100 + '%' }} />
                {p.items.map((a, i) => (
                  <div key={a.id} className="sc-col">
                    <div
                      className="sc-bar"
                      data-negative={magnitudes[i] < 0}
                      style={{
                        ...order(i),
                        bottom: ((Math.min(0, magnitudes[i]) - low) / span) * 100 + '%',
                        height: (Math.abs(magnitudes[i]) / span) * 100 + '%',
                      }}
                    >
                      <strong>{a.value || '—'}</strong>
                    </div>
                    <span>{a.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Stage>
  )
}
export const subContents = [Offices, Milestones, Questions, Process, Results] as const
