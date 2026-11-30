import * as THREE from 'three'
import type { Movie } from '../lib/movies'
import { drawTitleCard, loadImage, TITLE_CARD } from './posters'

// All shelf posters are downloaded up front and packed into a few large pictures. The graphics card
// can then draw a whole shelf of different movies at once, and nothing has to load while walking.

const SIZE = 4096
const TILE = { width: 154, height: 231 } // one of TMDB's own poster sizes
const PADDING = 4 // keeps neighbours from bleeding into each other when seen from far away
const COLUMNS = Math.floor(SIZE / (TILE.width + PADDING * 2))
const ROWS = Math.floor(SIZE / (TILE.height + PADDING * 2))
const PER_SHEET = COLUMNS * ROWS
const DOWNLOADS_AT_ONCE = 24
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

export async function buildAtlas(movies: Movie[], onProgress: (done: number) => void, signal: AbortSignal) {
  const contexts = Array.from({ length: Math.ceil(movies.length / PER_SHEET) }, () => {
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    return canvas.getContext('2d')!
  })
  const place = (index: number) => {
    const slot = index % PER_SHEET
    return {
      sheet: Math.floor(index / PER_SHEET),
      x: (slot % COLUMNS) * (TILE.width + PADDING * 2) + PADDING,
      y: Math.floor(slot / COLUMNS) * (TILE.height + PADDING * 2) + PADDING,
    }
  }

  let next = 0
  let done = 0
  const worker = async () => {
    while (next < movies.length && !signal.aborted) {
      const index = next++
      const movie = movies[index]
      const image = movie.posterUrl ? await download(movie.posterUrl.replace('/w342/', '/w154/')) : null
      const { sheet, x, y } = place(index)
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
      // a cancelled run must not move the progress bar of the one that replaced it
      if (!signal.aborted) onProgress(++done)
    }
  }
  await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, worker))

  const sheets = contexts.map((ctx) => {
    const texture = new THREE.CanvasTexture(ctx.canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
  })
  const atlas: Atlas = {
    sheets,
    tiles: movies.map((_, index) => {
      const { sheet, x, y } = place(index)
      // texture coordinates start at the bottom of the picture
      return { sheet, u: x / SIZE, v: 1 - (y + TILE.height) / SIZE }
    }),
    dispose: () => sheets.forEach((texture) => texture.dispose()),
  }
  return atlas
}
