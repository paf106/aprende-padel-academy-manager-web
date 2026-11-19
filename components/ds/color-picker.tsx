'use client'

import { Check } from 'lucide-react'
import { offeredClubColors, type ClubColor } from '@/lib/classes/club-schema'
import { cn } from '@/lib/core/cn'

export const clubColorClasses: Record<ClubColor, string> = {
  brand: 'bg-success',
  info: 'bg-info',
  warning: 'bg-warning',
  danger: 'bg-danger',
  teal: 'bg-hue-teal',
  indigo: 'bg-hue-indigo',
  pink: 'bg-hue-pink',
  slate: 'bg-hue-slate',
}
const colorNames: Record<ClubColor, string> = {
  brand: 'Verde',
  info: 'Azul',
  warning: 'Naranja',
  danger: 'Rojo',
  teal: 'Turquesa',
  indigo: 'Índigo',
  pink: 'Rosa',
  slate: 'Gris azulado',
}

export function ColorPicker({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (value: ClubColor) => void
  label: string
}) {
  const colors = (offeredClubColors as readonly ClubColor[]).includes(value as ClubColor)
    ? offeredClubColors
    : [...offeredClubColors, value as ClubColor]
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={colorNames[color]}
          onClick={() => onChange(color)}
          className={cn(
            'grid size-9 max-sm:size-11 cursor-pointer place-items-center rounded-full text-white dark:text-black ring-offset-2 ring-offset-card transition-shadow',
            clubColorClasses[color],
            value === color && 'ring-2 ring-foreground/70',
          )}
        >
          {value === color ? <Check size={16} aria-hidden="true" /> : null}
        </button>
      ))}
    </div>
  )
}
