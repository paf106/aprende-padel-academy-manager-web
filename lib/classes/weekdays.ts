/** Monday to Sunday as dropdown options: value is the ISO weekday (1 to 7). */
export const WEEKDAY_OPTIONS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map(
  (label, index) => ({ value: String(index + 1), label }),
)
