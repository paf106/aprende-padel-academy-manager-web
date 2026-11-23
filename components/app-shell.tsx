'use client'

import {
  CalendarDays,
  CalendarRange,
  ChevronsLeft,
  ChevronsRight,
  CreditCard,
  FileUp,
  Settings,
  Trophy,
  GraduationCap,
  LayoutDashboard,
  MapPin,
  Menu,
  Search,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { getModuleRoutes, type ModuleId } from '@/lib/modules'
import { cn } from '@/lib/core/cn'
import dynamic from 'next/dynamic'
import type { CommandItem } from '@/components/ds/command-palette'
import { ThemeToggle } from '@/components/ds/theme-toggle'
import { TopbarSlotContext } from '@/components/ds/topbar-actions'
import { LogoutButton } from '@/components/logout-button'

const icons: Record<string, LucideIcon> = {
  '/': LayoutDashboard,
  '/classes': CalendarDays,
  '/groups': Users,
  '/courses': CalendarRange,
  '/students': GraduationCap,
  '/teachers': UserRound,
  '/clubs': MapPin,
  '/payments': CreditCard,
  '/tournaments': Trophy,
  '/import': FileUp,
  '/settings': Settings,
}

// Opened with Ctrl+K or from the phone menu: loaded in the background after the page is usable.
const CommandPalette = dynamic(() => import('@/components/ds/command-palette').then((m) => m.CommandPalette))

const COLLAPSE_KEY = 'sidebar-collapsed'
const subscribeStorage = (cb: () => void) => {
  window.addEventListener('storage', cb)
  return () => window.removeEventListener('storage', cb)
}

export function AppShell({
  enabled,
  searchItems,
  children,
}: {
  enabled: ModuleId[]
  searchItems: readonly CommandItem[]
  children: ReactNode
}) {
  const pathname = usePathname()
  const storedCollapsed = useSyncExternalStore(
    subscribeStorage,
    () => localStorage.getItem(COLLAPSE_KEY) === '1',
    () => false,
  )
  const [override, setOverride] = useState<boolean | null>(null)
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreButton = useRef<HTMLButtonElement>(null)
  const moreMenu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!moreOpen) return
    moreMenu.current?.querySelector<HTMLElement>('button, a')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMoreOpen(false)
      moreButton.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (!moreMenu.current?.contains(target) && !moreButton.current?.contains(target)) setMoreOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [moreOpen])
  const collapsed = override ?? storedCollapsed

  const primary = [{ href: '/', label: 'Resumen' }, ...getModuleRoutes(enabled, 'primary')]
  const secondary = getModuleRoutes(enabled, 'secondary')
  const MOBILE_MAIN = ['/', '/classes', '/students', '/payments']
  const mobileMain = primary.filter((item) => MOBILE_MAIN.includes(item.href))
  const mobileMore = [...primary.filter((item) => !MOBILE_MAIN.includes(item.href)), ...secondary]
  const commands: CommandItem[] = [
    ...[...primary, ...secondary].map((r) => ({ id: r.href, label: r.label, href: r.href, group: 'Ir a' })),
    ...searchItems,
  ]
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))
  const sectionTitle = [...primary, ...secondary].find((item) => isActive(item.href))?.label ?? ''

  const toggle = () => {
    const next = !collapsed
    setOverride(next)
    localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0')
    // The widths follow this attribute (also set by the start-up script), so a stored choice shows from the first paint.
    if (next) document.documentElement.dataset.sidebar = 'collapsed'
    else delete document.documentElement.dataset.sidebar
  }

  return (
    <TopbarSlotContext.Provider value={actionsSlot}>
      <div className="min-h-screen bg-background">
        <aside
          aria-label="Navegación del panel"
          className={cn(
            'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-card px-3 py-5 transition-[width] duration-200 md:flex',
            'w-[248px] [[data-sidebar=collapsed]_&]:w-[72px]',
          )}
        >
          <Link
            href="/"
            className={cn('mb-8 flex items-center gap-3', collapsed ? 'justify-center' : 'px-2')}
            aria-label="AprendePadel, inicio"
          >
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand font-bold text-brand-foreground"
            >
              A
            </span>
            {collapsed ? null : (
              <span translate="no" className="text-[0.9375rem] font-semibold tracking-tight">
                AprendePadel
              </span>
            )}
          </Link>
          <nav aria-label="Principal" className="grid gap-1">
            {primary.map((item) => (
              <NavLink key={item.href} {...item} active={isActive(item.href)} collapsed={collapsed} />
            ))}
          </nav>
          {secondary.length ? (
            <nav aria-label="Más secciones" className="mt-4 grid gap-1 border-t border-border pt-4">
              {secondary.map((item) => (
                <NavLink key={item.href} {...item} active={isActive(item.href)} collapsed={collapsed} />
              ))}
            </nav>
          ) : null}
          <div className="mt-auto grid gap-1">
            <LogoutButton collapsed={collapsed} />
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
              className={cn(
                'flex h-10 cursor-pointer items-center gap-3 rounded-xl text-sm text-muted-foreground hover:bg-muted hover:text-foreground',
                collapsed ? 'mx-auto w-10 justify-center' : 'px-3',
              )}
            >
              {collapsed ? (
                <ChevronsRight size={18} aria-hidden="true" />
              ) : (
                <ChevronsLeft size={18} aria-hidden="true" />
              )}
              {collapsed ? null : 'Contraer'}
            </button>
          </div>
        </aside>

        <div
          className={cn(
            'pb-24 transition-[padding] duration-200 md:pb-0',
            'md:pl-[248px] [[data-sidebar=collapsed]_&]:md:pl-[72px]',
          )}
        >
          <header className="sticky top-0 z-20 flex min-h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur md:px-8">
            <p className="min-w-0 truncate text-base font-semibold tracking-tight sm:text-lg">
              {sectionTitle}
            </p>
            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
              <div ref={setActionsSlot} className="flex min-w-0 items-center gap-2" />
              <ThemeToggle />
            </div>
          </header>
          <div id="main-content" tabIndex={-1} className="min-w-0 focus-visible:outline-none">
            {children}
          </div>
        </div>

        <nav
          aria-label="Navegación móvil"
          className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-1 overflow-x-auto border-t border-border bg-card/95 p-2 pb-[calc(env(safe-area-inset-bottom)+8px)] backdrop-blur md:hidden"
        >
          {mobileMain.map((item) => {
            const Icon = icons[item.href] ?? LayoutDashboard
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={cn(
                  'flex min-w-16 flex-1 shrink-0 flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[0.75rem] font-medium',
                  isActive(item.href) ? 'bg-brand-soft text-brand-strong' : 'text-muted-foreground',
                )}
              >
                <Icon size={18} aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
          <button
            ref={moreButton}
            type="button"
            aria-expanded={moreOpen}
            aria-controls="more-menu"
            onClick={() => setMoreOpen((v) => !v)}
            className={cn(
              'flex min-w-16 flex-1 shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[0.75rem] font-medium',
              moreOpen || mobileMore.some((item) => isActive(item.href))
                ? 'bg-brand-soft text-brand-strong'
                : 'text-muted-foreground',
            )}
          >
            <Menu size={18} aria-hidden="true" />
            Más
          </button>
        </nav>
        {moreOpen ? (
          <div
            ref={moreMenu}
            id="more-menu"
            role="group"
            aria-label="Más secciones"
            className="fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-30 grid gap-1 rounded-card border border-border bg-card p-2 shadow-xl md:hidden"
          >
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false)
                window.dispatchEvent(new Event('open-command-palette'))
              }}
              className="flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm hover:bg-muted"
            >
              <Search size={18} aria-hidden="true" />
              Buscar
            </button>
            {mobileMore.map((item) => {
              const Icon = icons[item.href] ?? LayoutDashboard
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className="flex h-11 items-center gap-3 rounded-xl px-3 text-sm hover:bg-muted aria-[current=page]:text-brand"
                >
                  <Icon size={18} aria-hidden="true" />
                  {item.label}
                </Link>
              )
            })}
            <LogoutButton />
          </div>
        ) : null}
        <CommandPalette items={commands} />
      </div>
    </TopbarSlotContext.Provider>
  )
}

function NavLink({
  href,
  label,
  active,
  collapsed,
}: {
  href: string
  label: string
  active: boolean
  collapsed: boolean
}) {
  const Icon = icons[href] ?? LayoutDashboard
  return (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-10 items-center gap-3 rounded-xl text-sm font-medium transition-colors',
        collapsed ? 'mx-auto w-10 justify-center' : 'px-3',
        active
          ? 'bg-brand-soft text-brand-strong'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      <Icon size={18} aria-hidden="true" className="shrink-0" />
      {collapsed ? null : label}
    </Link>
  )
}
