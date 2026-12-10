'use client'

import { useEffect, useState, type ReactNode } from 'react'

const DURATION = 250

/**
 * A table row that opens and closes by height. While it closes it stays in the page until the animation ends (the
 * content cannot take the focus meanwhile); with reduced motion it goes away at once. It is only built while open or
 * closing, so a long table does not carry the details of every row.
 */
export function CollapsibleRow({
  open,
  colSpan,
  className,
  cellClassName,
  children,
}: {
  open: boolean
  colSpan: number
  className?: string
  cellClassName?: string
  children: ReactNode
}) {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)

  useEffect(() => {
    if (open || !mounted) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => setMounted(false), reduce ? 0 : DURATION)
    return () => clearTimeout(timer)
  }, [open, mounted])

  if (!mounted) return null
  return (
    <tr className={className}>
      <td colSpan={colSpan} className="p-0">
        <div className="collapse-body" data-state={open ? 'open' : 'closed'} inert={!open}>
          <div className="min-h-0 overflow-hidden">
            <div className={cellClassName}>{children}</div>
          </div>
        </div>
      </td>
    </tr>
  )
}
