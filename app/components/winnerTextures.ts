import * as THREE from 'three'
import type { Winner } from '../lib/movies'
import { loadImage } from './posters'

// The pictures covering the room of the latest Best Picture. Each is drawn at once with plain
// colours, then redrawn as its stills and portraits arrive.

const SERIF = "Georgia, 'Times New Roman', serif"

function canvasTexture(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { ctx: canvas.getContext('2d')!, texture }
}

// fills the box with the image, trimming what doesn't fit instead of stretching it
function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / image.width, h / image.height)
  const sw = w / scale
  const sh = h / scale
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h)
}

// draws now, and again each time one of the pictures downloads
function withImages(
  texture: THREE.CanvasTexture, urls: (string | null | undefined)[], draw: (images: (HTMLImageElement | null)[]) => void,
) {
  const images: (HTMLImageElement | null)[] = urls.map(() => null)
  draw(images)
  urls.forEach((url, i) => {
    if (url) loadImage(url, (image) => {
      images[i] = image
      draw(images)
      texture.needsUpdate = true
    })
  })
}

function frameBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.strokeStyle = '#c9a54a'
  ctx.lineWidth = 8
  ctx.strokeRect(x, y, w, h)
  ctx.strokeStyle = '#3a2b0a'
  ctx.lineWidth = 3
  ctx.strokeRect(x - 9, y - 9, w + 18, h + 18)
}

// the row of holes along the edges of a strip of film
function filmEdge(ctx: CanvasRenderingContext2D, y: number, width: number) {
  ctx.fillStyle = '#050505'
  ctx.fillRect(0, y, width, 54)
  ctx.fillStyle = '#d8d2c0'
  for (let x = 14; x < width; x += 52) ctx.fillRect(x, y + 14, 26, 26)
}

// a side wall: scenes from the film, like frames on a giant strip of film
export function createSceneWall(scenes: string[]) {
  const W = 2048
  const H = 668
  const { ctx, texture } = canvasTexture(W, H)
  withImages(texture, [scenes[0], scenes[1], scenes[2]], (images) => {
    ctx.fillStyle = '#0b0807'
    ctx.fillRect(0, 0, W, H)
    filmEdge(ctx, 26, W)
    filmEdge(ctx, H - 80, W)
    images.forEach((image, i) => {
      const x = 40 + i * 668
      if (image) {
        cover(ctx, image, x, 118, 632, 432)
      } else {
        const fill = ctx.createLinearGradient(x, 118, x + 632, 550)
        fill.addColorStop(0, '#4a1b14')
        fill.addColorStop(1, '#0e0a09')
        ctx.fillStyle = fill
        ctx.fillRect(x, 118, 632, 432)
      }
      frameBox(ctx, x, 118, 632, 432)
    })
  })
  return texture
}

// the wall facing the door: one great scene, the title across it, and the lead's portrait
export function createFeatureWall(winner: Winner) {
  const W = 2048
  const H = 668
  const { ctx, texture } = canvasTexture(W, H)
  withImages(texture, [winner.scenes[3] ?? winner.scenes[0], winner.lead?.photoUrl], ([scene, portrait]) => {
    ctx.fillStyle = '#100a08'
    ctx.fillRect(0, 0, W, H)
    if (scene) cover(ctx, scene, 0, 0, W, H)
    const shade = ctx.createLinearGradient(0, 0, 0, H)
    shade.addColorStop(0, 'rgba(0, 0, 0, 0.72)')
    shade.addColorStop(0.45, 'rgba(0, 0, 0, 0.1)')
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.82)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, W, H)

    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffe49a'
    ctx.font = `bold 118px ${SERIF}`
    ctx.fillText(winner.title.toUpperCase(), W / 2, 140, W - 90)
    ctx.fillStyle = '#f6efdf'
    ctx.font = `italic 40px ${SERIF}`
    if (winner.tagline) ctx.fillText(winner.tagline, W / 2, 200, W - 200)

    if (winner.lead) {
      const x = W - 430
      ctx.fillStyle = '#0a0706'
      ctx.fillRect(x, 232, 310, 410)
      if (portrait) cover(ctx, portrait, x, 232, 310, 340)
      frameBox(ctx, x, 232, 310, 410)
      ctx.fillStyle = '#ffe49a'
      ctx.font = `bold 30px ${SERIF}`
      ctx.fillText(winner.lead.name, x + 155, 604, 296)
      ctx.fillStyle = '#e6dcc4'
      ctx.font = `italic 22px ${SERIF}`
      ctx.fillText(`as ${winner.lead.character}`, x + 155, 632, 296)
    }
  })
  return texture
}

// the list of what the film won, beside the way in
export function createAwardsPlaque(winner: Winner) {
  const W = 760
  const H = 560
  const { ctx, texture } = canvasTexture(W, H)
  ctx.fillStyle = '#120d06'
  ctx.fillRect(0, 0, W, H)
  frameBox(ctx, 16, 16, W - 32, H - 32)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffe49a'
  ctx.font = `bold 40px ${SERIF}`
  ctx.fillText('ACADEMY AWARDS', W / 2, 78)
  ctx.font = `24px ${SERIF}`
  ctx.fillText(`${winner.title} · ceremony ${winner.awards[0]?.year ?? ''}`, W / 2, 116, W - 70)
  const step = Math.min(74, 390 / Math.max(1, winner.awards.length))
  winner.awards.forEach((award, i) => {
    const y = 168 + i * step
    ctx.fillStyle = '#f0c24a'
    ctx.font = 'bold 25px sans-serif'
    ctx.fillText(`★ ${award.label.toUpperCase()}`, W / 2, y, W - 70)
    ctx.fillStyle = '#f4efe2'
    ctx.font = `24px ${SERIF}`
    ctx.fillText(award.winner, W / 2, y + 30, W - 70)
  })
  return texture
}

export function createPosterWall(winner: Winner) {
  const { ctx, texture } = canvasTexture(500, 750)
  withImages(texture, [winner.posterUrl], ([poster]) => {
    ctx.fillStyle = '#1a1009'
    ctx.fillRect(0, 0, 500, 750)
    if (poster) {
      cover(ctx, poster, 0, 0, 500, 750)
    } else {
      ctx.fillStyle = '#ffe49a'
      ctx.textAlign = 'center'
      ctx.font = `bold 54px ${SERIF}`
      winner.title.toUpperCase().split(' ').forEach((word, i) => ctx.fillText(word, 250, 250 + i * 70, 460))
    }
    frameBox(ctx, 12, 12, 476, 726)
  })
  return texture
}

// over the door, on the aisle's side
export function createDoorSign(winner: Winner) {
  const { ctx, texture } = canvasTexture(1024, 256)
  ctx.fillStyle = '#0d0905'
  ctx.fillRect(0, 0, 1024, 256)
  frameBox(ctx, 14, 14, 996, 228)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#f0c24a'
  ctx.font = 'bold 44px sans-serif'
  ctx.fillText(`LATEST BEST PICTURE · ${winner.awards[0]?.year ?? ''}`, 512, 90, 950)
  ctx.fillStyle = '#fff3cf'
  ctx.font = `bold 78px ${SERIF}`
  ctx.fillText(winner.title.toUpperCase(), 512, 190, 950)
  return texture
}

// the brass plate on the figure's stand
export function createPlinthPlate(winner: Winner) {
  const { ctx, texture } = canvasTexture(768, 192)
  const brass = ctx.createLinearGradient(0, 0, 768, 192)
  brass.addColorStop(0, '#e8c96a')
  brass.addColorStop(0.5, '#a67f2a')
  brass.addColorStop(1, '#d9b552')
  ctx.fillStyle = brass
  ctx.fillRect(0, 0, 768, 192)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#1d1302'
  ctx.font = `bold 58px ${SERIF}`
  ctx.fillText(winner.lead?.name ?? winner.title, 384, 78, 720)
  ctx.font = `italic 34px ${SERIF}`
  if (winner.lead) ctx.fillText(`as ${winner.lead.character} in ${winner.title}`, 384, 142, 720)
  return texture
}

// a soft round pool of light to lay on the floor
export function createLightPool() {
  const { ctx, texture } = canvasTexture(256, 256)
  const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  glow.addColorStop(0, 'rgba(255, 220, 160, 0.55)')
  glow.addColorStop(1, 'rgba(255, 220, 160, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 256, 256)
  return texture
}
