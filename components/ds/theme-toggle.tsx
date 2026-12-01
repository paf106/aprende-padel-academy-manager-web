'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'

type Choice = 'system' | 'light' | 'dark'
const ORDER: readonly Choice[] = ['system', 'light', 'dark']
const NAMES: Record<Choice, string> = { system: 'automático', light: 'claro', dark: 'oscuro' }

const listeners = new Set<() => void>()
const stored = (): Choice => {
  const value = localStorage.getItem('theme')
  return value === 'light' || value === 'dark' ? value : 'system'
}
function apply(choice: Choice) {
  const dark =
    choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}
function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => void listeners.delete(onChange)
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
        if (next === 'system') localStorage.removeItem('theme')
        else localStorage.setItem('theme', next)
        apply(next)
        listeners.forEach((notify) => notify())
      }}
      className="grid size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2"
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  )
}

export const themeInitScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');if(localStorage.getItem('sidebar-collapsed')==='1')document.documentElement.dataset.sidebar='collapsed'}catch(e){}`
