import { ForgotForm } from '@/app/forgot-password/forgot-form'

export const metadata = { title: 'Recuperar contraseña | AprendePadel' }

export default function ForgotPasswordPage() {
  return (
    <main id="main-content" className="grid min-h-screen place-items-center bg-background p-5">
      <ForgotForm />
    </main>
  )
}
