'use client'

import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ds/button'
import { Drawer } from '@/components/ds/drawer'
import { ConfirmDialog } from './confirm-dialog'

export function FormDrawer({
  open,
  title,
  description,
  submitLabel = 'Guardar',
  onSubmit,
  onClose,
  children,
}: {
  open: boolean
  title: string
  description?: string
  submitLabel?: string
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}) {
  const formId = useId()
  const [dirty, setDirty] = useState(false)
  const [asking, setAsking] = useState(false)

  if (!open && (dirty || asking)) {
    setDirty(false)
    setAsking(false)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  const requestClose = () => {
    if (!open) return
    if (dirty) setAsking(true)
    else onClose()
  }
  const markDirty = () => setDirty(true)

  return (
    <>
      <Drawer
        open={open}
        onClose={requestClose}
        guard={dirty}
        title={title}
        description={description}
        footer={
          <>
            <Button variant="secondary" onClick={requestClose}>
              Cancelar
            </Button>
            <Button type="submit" form={formId}>
              {submitLabel}
            </Button>
          </>
        }
      >
        <form
          id={formId}
          onSubmit={submit}
          onInput={markDirty}
          onChange={markDirty}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('[role="option"], [aria-label^="Quitar"]')) markDirty()
          }}
          noValidate
          className="grid gap-4"
        >
          {children}
        </form>
      </Drawer>
      <ConfirmDialog
        open={asking}
        title="¿Descartar los cambios?"
        description="Has modificado el formulario y no lo has guardado. Si sales ahora, se perderán esos cambios."
        confirmLabel="Descartar cambios"
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false)
          setDirty(false)
          onClose()
        }}
      />
    </>
  )
}
