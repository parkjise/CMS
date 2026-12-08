import { useEffect, useId, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import { useLocation } from 'react-router'

interface BoardPageTitleProps {
  title: string
  description: string
}

function TitleHelp({ title, description }: BoardPageTitleProps) {
  const id = useId()
  const [intro, setIntro] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const open = !dismissed && (intro || hovered || focused)

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 10_000)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="board-title-row">
      <h1>{title}</h1>
      <div
        className="board-title-help"
        onMouseEnter={() => {
          setHovered(true)
          setDismissed(false)
        }}
        onMouseLeave={() => setHovered(false)}
      >
        <button
          type="button"
          className="board-help-trigger"
          aria-label={`${title} 도움말`}
          aria-describedby={open ? id : undefined}
          onFocus={() => {
            setFocused(true)
            setDismissed(false)
          }}
          onBlur={() => setFocused(false)}
          onClick={() => {
            setIntro(false)
            setDismissed((value) => !value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setIntro(false)
              setDismissed(true)
            }
          }}
        >
          <CircleHelp size={17} aria-hidden="true" />
        </button>
        {open && (
          <div id={id} role="tooltip" className="board-help-tooltip">
            {description}
          </div>
        )}
      </div>
    </div>
  )
}

/** Route-keyed so every page entry receives its own ten-second introduction. */
export function BoardPageTitle(props: BoardPageTitleProps) {
  const location = useLocation()
  return <TitleHelp key={location.key} {...props} />
}
