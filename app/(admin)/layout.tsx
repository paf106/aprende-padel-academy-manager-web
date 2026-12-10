import { Suspense, type ReactNode } from 'react'
import { requireAdmin, requireAdminOrg } from '@/lib/auth'
import { getEnabledModules } from '@/lib/enabled-modules'
import { AppShell } from '@/components/app-shell'
import { getAdminProfile } from '@/lib/admin-profile'
import { AppDataProvider } from '@/lib/data/provider'
import type { AppData } from '@/lib/data/types'
import { loadAppData } from '@/lib/db/load'
import AdminLoading from './loading'

function Notice({ title, detail }: { title: string; detail: string }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-2 p-6"
    >
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </main>
  )
}

type Loaded = { data: AppData } | { error: unknown }

/** Waits for the organization's data and hands it to the pages; the menu and the top bar do not wait for it. */
async function DataGate({
  loading,
  authorEmail,
  children,
}: {
  loading: Promise<Loaded>
  authorEmail?: string
  children: ReactNode
}) {
  const loaded = await loading
  if ('error' in loaded) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-2 p-6">
        <h1 className="text-lg font-semibold">No se pudieron cargar los datos</h1>
        <p className="text-sm text-muted-foreground">
          {loaded.error instanceof Error ? loaded.error.message : 'Error desconocido'}
        </p>
      </div>
    )
  }
  return (
    <AppDataProvider initialData={loaded.data} authorEmail={authorEmail}>
      {children}
    </AppDataProvider>
  )
}

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const claims = await requireAdmin()
  if (!claims.app_metadata?.organization_id) {
    return (
      <Notice
        title="Tu usuario no tiene organización"
        detail="Pide que te asignen una organización para ver los datos."
      />
    )
  }
  // The token alone is not enough: the role may have been taken away since it was issued.
  await requireAdminOrg()
  // The data starts loading now but is not awaited here: the shell is sent as soon as the module list is known,
  // and the pages stream in behind a skeleton when the data arrives.
  const loading: Promise<Loaded> = loadAppData().then(
    (data) => ({ data }),
    (error: unknown) => ({ error }),
  )
  const [enabled, profile] = await Promise.all([getEnabledModules(), getAdminProfile()])
  return (
    <AppShell enabled={enabled} searchItems={[]} profile={profile}>
      <Suspense fallback={<AdminLoading />}>
        <DataGate loading={loading} authorEmail={typeof claims.email === 'string' ? claims.email : undefined}>
          {children}
        </DataGate>
      </Suspense>
    </AppShell>
  )
}
