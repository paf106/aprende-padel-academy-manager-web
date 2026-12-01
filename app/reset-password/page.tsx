import { ResetForm } from '@/app/reset-password/reset-form'

export const metadata = { title: 'Nueva contraseña | AprendePadel' }

export default function ResetPasswordPage() {
  return (
    <main id="main-content" className="grid min-h-screen place-items-center bg-background p-5">
      <ResetForm />
    </main>
  )
}
