import { describe, expect, it } from 'vitest'
import { decodeImageDataUrl } from '@/lib/core/image'

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const dataUrl = (type: string, bytes: Buffer) => `data:${type};base64,${bytes.toString('base64')}`

describe('decodeImageDataUrl', () => {
  it('accepts an image whose bytes match its declared type', () => {
    const result = decodeImageDataUrl(dataUrl('image/png', png))
    expect(result).toMatchObject({ ok: true, type: 'image/png', extension: 'png' })
  })
  it('refuses a file that says it is a jpeg but is a png', () => {
    expect(decodeImageDataUrl(dataUrl('image/jpeg', png))).toEqual({
      ok: false,
      error: 'El archivo no es una imagen válida',
    })
  })
  it('refuses types that are not images we accept', () => {
    expect(decodeImageDataUrl('data:image/svg;base64,AAAA').ok).toBe(false)
    expect(decodeImageDataUrl('not a data url').ok).toBe(false)
  })
  it('refuses an image over 5 MB', () => {
    const big = Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)])
    expect(decodeImageDataUrl(dataUrl('image/png', big))).toEqual({
      ok: false,
      error: 'La imagen no puede superar los 5 MB',
    })
  })
})
