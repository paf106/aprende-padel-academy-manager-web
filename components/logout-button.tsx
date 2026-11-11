'use client'
import { LogOut } from 'lucide-react'
import { useTransition } from 'react'
import { logout } from '@/app/login/actions'
import { cn } from '@/lib/core/cn'

export function LogoutButton({ collapsed = false }: { collapsed?: boolean }) {
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      onClick={() => startTransition(() => logout())}
      disabled={pending}
      aria-label={collapsed ? 'Cerrar sesión' : undefined}
      title={collapsed ? 'Cerrar sesión' : undefined}
      className={cn(
        'flex h-10 cursor-pointer items-center gap-3 rounded-xl text-sm text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50',
        collapsed ? 'mx-auto w-10 justify-center' : 'px-3',
      )}
    >
      <LogOut size={18} aria-hidden="true" />
      {collapsed ? null : pending ? 'Saliendo…' : 'Cerrar sesión'}
    </button>
  )
}
