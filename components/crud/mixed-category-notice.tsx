import { Notice } from '@/components/ds/notice'
import { fullName, type Student } from '@/lib/data/types'

const WORDS = {
  class: { title: 'Esta clase', the: 'la clase' },
  group: { title: 'Este grupo', the: 'el grupo' },
  course: { title: 'Este curso', the: 'el curso' },
} as const

/** The warning shown when students of another category are in a class, group or course (it sets capacity and pay). */
export function MixedCategoryNotice({ people, of }: { people: readonly Student[]; of: keyof typeof WORDS }) {
  if (people.length === 0) return null
  const words = WORDS[of]
  return (
    <Notice tone="warning">
      {words.title} mezcla categorías: {people.map(fullName).join(', ')}{' '}
      {people.length === 1 ? 'es de' : 'son de'} otra categoría que {words.the}.
    </Notice>
  )
}
