'use client'

import { EllipsisVertical, LogOut, Settings } from 'lucide-react'
import Link from 'next/link'
import { useId, useRef, useTransition } from 'react'
import { logout } from '@/app/login/actions'
import { ThemeChoice } from '@/components/ds/theme-toggle'
import type { AdminProfile } from '@/lib/admin-profile'

const GAP = 8

const rowClass =
  'flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm hover:bg-muted focus-visible:bg-muted max-sm:min-h-11'

/** The content of the account menu: who is signed in, the theme, the settings and the way out. */
export function AccountPanel({ profile, onNavigate }: { profile: AdminProfile; onNavigate?: () => void }) {
  const [pending, startTransition] = useTransition()
  return (
    <div className="grid gap-1">
      <div className="px-3 py-2">
        <p translate="no" className="truncate text-sm font-semibold">
          {profile.organizationName}
        </p>
        <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
      </div>
      <div className="-mx-1.5 border-t border-border" />
      <div className="flex min-h-10 items-center justify-between gap-3 px-3 text-sm">
        Tema
        <ThemeChoice />
      </div>
      <Link href="/settings" onClick={onNavigate} className={rowClass}>
        Ajustes
        <Settings size={16} aria-hidden="true" className="text-muted-foreground" />
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => logout())}
        className={`${rowClass} disabled:opacity-50`}
      >
        {pending ? 'Saliendo…' : 'Cerrar sesión'}
        <LogOut size={16} aria-hidden="true" className="text-muted-foreground" />
      </button>
    </div>
  )
}

export function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase()
}

/** The signed-in person at the foot of the sidebar; it opens the account menu above it. */
export function UserMenu({ profile }: { profile: AdminProfile }) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  const place = () => {
    const button = trigger.current?.getBoundingClientRect()
    const box = menu.current
    if (!button || !box) return
    box.style.left = `${button.left}px`
    box.style.width = `${button.width}px`
    box.style.bottom = `${window.innerHeight - button.top + GAP}px`
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        popoverTarget={id}
        aria-haspopup="true"
        className="flex h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left hover:bg-muted"
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-strong"
        >
          {initials(profile.name)}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{profile.name}</span>
        <EllipsisVertical size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        aria-label="Cuenta"
        onBeforeToggle={(event) => {
          if (event.newState === 'open') place()
        }}
        onToggle={(event) => {
          if (event.newState === 'open') menu.current?.querySelector<HTMLElement>('a, button')?.focus()
        }}
        className="fixed inset-auto m-0 rounded-xl border border-border bg-card p-1.5 text-foreground shadow-xl"
      >
        <AccountPanel profile={profile} onNavigate={() => menu.current?.hidePopover()} />
      </div>
    </>
  )
}
