'use server'

import { requireAdminOrg } from '@/lib/auth'
import { storeImage, type UploadResult } from '@/lib/db/store-image'

/** Stores a club photo (already scaled down in the browser) and returns its public URL. */
export async function uploadClubPhoto(dataUrl: string): Promise<UploadResult> {
  const { organizationId } = await requireAdminOrg()
  return storeImage('club-photos', organizationId, dataUrl, 'la foto')
}
