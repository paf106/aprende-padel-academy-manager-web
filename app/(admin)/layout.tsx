import { requireAdmin } from '@/lib/auth'
import { getEnabledModules } from '@/lib/enabled-modules'
import { AppShell } from '@/components/app-shell'
import { AppDataProvider } from '@/lib/data/provider'
import { loadAppData } from '@/lib/db/load'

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
  const [loaded, enabled] = await Promise.all([
    loadAppData().then(
      (data) => ({ data }),
      (error: unknown) => ({ error }),
    ),
    getEnabledModules(),
  ])
  if ('error' in loaded) {
    const { error } = loaded
    return (
      <Notice
        title="No se pudieron cargar los datos"
        detail={error instanceof Error ? error.message : 'Error desconocido'}
      />
    )
  }
  return (
    <AppDataProvider
      initialData={loaded.data}
      authorEmail={typeof claims.email === 'string' ? claims.email : undefined}
    >
      <AppShell enabled={enabled} searchItems={[]}>
        {children}
      </AppShell>
    </AppDataProvider>
  )
}
