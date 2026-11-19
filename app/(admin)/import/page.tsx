import { ImportView } from '@/app/(admin)/import/import-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Importar | AprendePadel' }

export default async function ImportPage() {
  await requireModule('classes')
  return <ImportView />
}
