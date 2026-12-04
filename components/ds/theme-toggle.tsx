'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'

type Choice = 'system' | 'light' | 'dark'
const ORDER: readonly Choice[] = ['system', 'light', 'dark']
const NAMES: Record<Choice, string> = { system: 'automático', light: 'claro', dark: 'oscuro' }

const listeners = new Set<() => void>()
const stored = (): Choice => {
  // Storage can be blocked (private modes, strict settings): the device theme then.
  try {
    const value = localStorage.getItem('theme')
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return blockedChoice
  }
}
/** Where the choice is kept when storage is blocked: this visit only. */
let blockedChoice: Choice = 'system'
function apply(choice: Choice) {
  const dark =
    choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  // The color of the browser bar follows the chosen theme, not only the device one.
  const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
  for (const meta of bars) meta.dataset.original ??= meta.content
  const original = (forDark: boolean) =>
    bars.find((meta) => meta.media.includes('dark') === forDark)?.dataset.original
  for (const meta of bars) {
    const chosen = choice === 'system' ? undefined : original(choice === 'dark')
    meta.content = chosen ?? meta.dataset.original ?? meta.content
  }
}
function subscribe(onChange: () => void) {
  listeners.add(onChange)
  // Another tab changed the theme: this one follows.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== 'theme') return
    apply(stored())
    onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

/** Three choices: follow the device, always light, always dark. The device one keeps following it while the page is open. */
export function ThemeToggle() {
  const choice = useSyncExternalStore(subscribe, stored, () => 'system' as Choice)
  useEffect(() => {
    if (choice !== 'system') return
    const query = matchMedia('(prefers-color-scheme: dark)')
    const follow = () => apply('system')
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [choice])
  const next = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length]
  const Icon = choice === 'system' ? Monitor : choice === 'light' ? Sun : Moon
  return (
    <button
      type="button"
      aria-label={`Tema ${NAMES[choice]}. Cambiar a ${NAMES[next]}`}
      title={`Tema ${NAMES[choice]}`}
      onClick={() => {
        try {
          if (next === 'system') localStorage.removeItem('theme')
          else localStorage.setItem('theme', next)
        } catch {
          blockedChoice = next
        }
        apply(next)
        listeners.forEach((notify) => notify())
      }}
      className="grid size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2"
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  )
}

/**
 * Runs before the page is drawn: the dark class and, when the person chose a theme, the colour of the browser bar
 * (the same choice `apply` makes when they click).
 */
export const themeInitScript = `try{var t=localStorage.getItem('theme');var d=t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');if(t==='dark'||t==='light'){var bars=[].slice.call(document.querySelectorAll('meta[name="theme-color"]'));var want=bars.filter(function(m){return m.media.indexOf('dark')>-1===(t==='dark')})[0];bars.forEach(function(m){m.dataset.original=m.dataset.original||m.content});if(want)bars.forEach(function(m){m.content=want.dataset.original})}if(localStorage.getItem('sidebar-collapsed')==='1')document.documentElement.dataset.sidebar='collapsed'}catch(e){}`
