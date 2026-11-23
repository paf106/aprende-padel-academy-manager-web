import Link from 'next/link'

export default function NotFound() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto grid min-h-[60vh] w-full max-w-xl content-center justify-items-start gap-3 px-5 py-10"
    >
      <h1 className="text-2xl font-semibold">No encontramos esta página</h1>
      <p className="text-sm text-muted-foreground">Puede que el enlace sea antiguo o que ya no exista.</p>
      <Link className="text-sm font-semibold text-brand hover:underline" href="/">
        Volver al resumen
      </Link>
    </main>
  )
}
