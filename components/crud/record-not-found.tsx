import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { EmptyState } from '@/components/ds/empty-state'
import { PageContainer } from '@/components/ds/page-header'

/** What a detail page shows when the record does not exist (any more). */
export function RecordNotFound({
  title,
  listHref,
  listLabel,
}: {
  title: string
  listHref: string
  listLabel: string
}) {
  return (
    <PageContainer>
      <EmptyState
        icon={ArrowLeft}
        title={title}
        description="Puede que se haya eliminado."
        action={
          <Link href={listHref} className="text-sm font-semibold text-brand">
            {listLabel}
          </Link>
        }
      />
    </PageContainer>
  )
}
