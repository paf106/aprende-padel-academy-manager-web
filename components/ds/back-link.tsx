import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

/** The link back to the list a record belongs to, shown above its title. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft size={14} aria-hidden="true" /> {children}
    </Link>
  )
}
