/** A group of radio buttons with a legend only for screen readers, for choices inside a dialog ("only this / the following"). */
export function RadioChoice<V extends string>({
  legend,
  name,
  value,
  onChange,
  options,
}: {
  legend: string
  name: string
  value: V
  onChange: (value: V) => void
  options: readonly (readonly [V, string])[]
}) {
  return (
    <fieldset className="mt-4 grid gap-2 text-sm">
      <legend className="sr-only">{legend}</legend>
      {options.map(([optionValue, label]) => (
        <label key={optionValue} className="flex cursor-pointer items-center gap-2">
          <input
            type="radio"
            name={name}
            className="size-4 accent-[var(--brand)]"
            checked={value === optionValue}
            onChange={() => onChange(optionValue)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  )
}
