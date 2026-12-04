'use client'

import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ds/button'
import { Drawer } from '@/components/ds/drawer'
import { useToast } from '@/components/ds/toast'
import { ConfirmDialog } from './confirm-dialog'

export function FormDrawer({
  open,
  title,
  description,
  submitLabel = 'Guardar',
  submitVariant = 'primary',
  submitDisabled = false,
  requiredNote = true,
  onSubmit,
  onClose,
  children,
}: {
  open: boolean
  title: string
  description?: string
  submitLabel?: string
  submitVariant?: 'primary' | 'danger'
  submitDisabled?: boolean
  /** Shows the line about required fields; off for dialogs that are not forms of fields. */
  requiredNote?: boolean
  /** May be async: while it runs the form cannot be sent again. */
  onSubmit: () => void | Promise<unknown>
  onClose: () => void
  children: ReactNode
}) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [dirty, setDirty] = useState(false)
  const [asking, setAsking] = useState(false)
  const [pending, setPending] = useState(false)
  const toast = useToast()

  if (!open && (dirty || asking)) {
    setDirty(false)
    setAsking(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (pending) return
    // A money field holding text that is not an amount would be saved as the previous value: stop and show it.
    const unparsed = formRef.current?.querySelector<HTMLElement>('[data-unparsed]')
    if (unparsed) {
      unparsed.focus()
      return
    }
    setPending(true)
    try {
      await onSubmit()
    } catch (error) {
      console.error('form submit failed', error)
      toast('No se pudo guardar. Inténtalo de nuevo.', 'error')
    } finally {
      setPending(false)
    }
    // Once the errors are on screen, the first field with one gets the focus so it is read out.
    setTimeout(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }, 0)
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
              Volver
            </Button>
            <Button type="submit" variant={submitVariant} form={formId} disabled={pending || submitDisabled}>
              {submitLabel}
            </Button>
          </>
        }
      >
        <form
          ref={formRef}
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
          {requiredNote ? (
            <p className="text-xs text-muted-foreground">
              Los campos sin la marca «(opcional)» son obligatorios.
            </p>
          ) : null}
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
