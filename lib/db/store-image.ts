import { decodeImageDataUrl } from '@/lib/core/image'
import { getSupabaseServer } from '@/lib/supabase/server'

export type UploadResult = { ok: true; url: string } | { ok: false; error: string }

/** Puts an image in a public bucket, under the folder of the organization, and returns its public URL. */
export async function storeImage(
  bucket: 'club-photos' | 'tournament-posters',
  organizationId: string,
  dataUrl: string,
  noun: string,
): Promise<UploadResult> {
  const image = decodeImageDataUrl(dataUrl)
  if (!image.ok) return image
  const supabase = await getSupabaseServer()
  const path = `${organizationId}/${crypto.randomUUID()}.${image.extension}`
  const { error } = await supabase.storage.from(bucket).upload(path, image.bytes, { contentType: image.type })
  if (error) {
    console.error('image upload failed', { bucket, message: error.message })
    return { ok: false, error: `No se pudo subir ${noun}. Inténtalo de nuevo.` }
  }
  return { ok: true, url: supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl }
}
