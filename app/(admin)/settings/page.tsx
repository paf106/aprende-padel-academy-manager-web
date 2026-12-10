import pkg from '@/package.json'
import { SettingsView } from './settings-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Ajustes | AprendePadel' }

export default async function SettingsPage() {
  await requireModule('classes')
  return <SettingsView version={pkg.version} />
}
