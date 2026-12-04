'use server'

import { currentAdmin } from '@/lib/auth'
import { SESSION_EXPIRED } from '@/lib/security/identity'
import { storeImage, type UploadResult } from '@/lib/db/store-image'

/** Stores a club photo (already scaled down in the browser) and returns its public URL. */
export async function uploadClubPhoto(dataUrl: string): Promise<UploadResult> {
  const admin = await currentAdmin()
  if (!admin) return { ok: false, error: SESSION_EXPIRED }
  return storeImage('club-photos', admin.organizationId, dataUrl, 'la foto')
}
