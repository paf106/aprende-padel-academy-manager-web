import { fitWithin } from '@/lib/core/image'

/** Reads a file, scales it down in the browser and returns a WebP data URL. */
export async function resizeImageToDataUrl(file: File, max = 1200, quality = 0.82) {
  const bitmap = await createImageBitmap(file)
  const { width, height } = fitWithin(bitmap.width, bitmap.height, max)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return canvas.toDataURL('image/webp', quality)
}
