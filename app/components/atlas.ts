import * as THREE from 'three'
import type { Movie } from '../lib/movies'
import { drawTitleCard, loadImage, TITLE_CARD } from './posters'

// All shelf posters are packed into a few large pictures, so the graphics card can draw a whole
// shelf of different movies at once. The sheet with the posters nearest the entrance is ready
// before the doors open; the others fill in behind the loading screen's back.

const SIZE = 4096
const TILE = { width: 92, height: 138 } // one of TMDB's own poster sizes
const PADDING = 4 // keeps neighbours from bleeding into each other when seen from far away
const COLUMNS = Math.floor(SIZE / (TILE.width + PADDING * 2))
const ROWS = Math.floor(SIZE / (TILE.height + PADDING * 2))
const PER_SHEET = COLUMNS * ROWS
const DOWNLOADS_AT_ONCE = 32
// a poster that takes longer than this gets a drawn cover instead
const TIMEOUT = 12000

export const TILE_SCALE: [number, number] = [TILE.width / SIZE, TILE.height / SIZE]

export type Atlas = {
  sheets: THREE.CanvasTexture[]
  // for each movie: which sheet its poster is on, and where
  tiles: { sheet: number; u: number; v: number }[]
  dispose: () => void
}

function download(url: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), TIMEOUT)
    const finish = (image: HTMLImageElement | null) => {
      clearTimeout(timer)
      resolve(image)
    }
    loadImage(url, finish, () => finish(null))
  })
}

// `order` lists the movies from the most urgently needed to the least.
// Resolves once the first sheet is full.
export async function buildAtlas(
  movies: Movie[], order: number[], onProgress: (fraction: number) => void, signal: AbortSignal,
) {
  const contexts = Array.from({ length: Math.ceil(order.length / PER_SHEET) }, () => {
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Not enough memory for the poster sheets')
    ctx.fillStyle = '#1c1c20'
    ctx.fillRect(0, 0, SIZE, SIZE)
    return ctx
  })
  const place = (slot: number) => {
    const onSheet = slot % PER_SHEET
    return {
      sheet: Math.floor(slot / PER_SHEET),
      x: (onSheet % COLUMNS) * (TILE.width + PADDING * 2) + PADDING,
      y: Math.floor(onSheet / COLUMNS) * (TILE.height + PADDING * 2) + PADDING,
    }
  }

  const sheets = contexts.map((ctx) => {
    const texture = new THREE.CanvasTexture(ctx.canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
  })
  const tiles: Atlas['tiles'] = []
  order.forEach((index, slot) => {
    const { sheet, x, y } = place(slot)
    // texture coordinates start at the bottom of the picture
    tiles[index] = { sheet, u: x / SIZE, v: 1 - (y + TILE.height) / SIZE }
  })

  const paint = async (slot: number) => {
    const index = order[slot]
    const movie = movies[index]
    const image = movie.posterUrl ? await download(movie.posterUrl.replace('/w342/', '/w92/')) : null
    const { sheet, x, y } = place(slot)
    const ctx = contexts[sheet]
    if (image) {
      // drawn a little oversized first, so the padding carries the poster's own edge colours
      ctx.drawImage(image, x - PADDING, y - PADDING, TILE.width + PADDING * 2, TILE.height + PADDING * 2)
      ctx.drawImage(image, x, y, TILE.width, TILE.height)
    } else {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(TILE.width / TITLE_CARD.width, TILE.height / TITLE_CARD.height)
      drawTitleCard(ctx, movie, index)
      ctx.restore()
    }
  }

  const paintRange = async (first: number, end: number, each?: (done: number) => void) => {
    let next = first
    let done = 0
    await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, async () => {
      while (next < end && !signal.aborted) {
        await paint(next++)
        done++
        // a cancelled run must not move the progress bar of the one that replaced it
        if (!signal.aborted) each?.(done)
      }
    }))
  }

  const firstSheet = Math.min(order.length, PER_SHEET)
  await paintRange(0, firstSheet, (done) => onProgress(done / firstSheet))

  // the rest arrive while the visitor looks around; each sheet is sent to the graphics card once
  const fillRest = async () => {
    for (let sheet = 1; sheet < sheets.length && !signal.aborted; sheet++) {
      await paintRange(sheet * PER_SHEET, Math.min(order.length, (sheet + 1) * PER_SHEET))
      if (!signal.aborted) sheets[sheet].needsUpdate = true
    }
  }
  fillRest().catch((error) => console.error(error))

  const atlas: Atlas = {
    sheets,
    tiles,
    dispose: () => sheets.forEach((texture) => texture.dispose()),
  }
  return atlas
}
