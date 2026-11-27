import * as THREE from 'three'
import type { Movie } from '../lib/movies'

const WIDTH = 256
const HEIGHT = 384

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word
    if (lines.length && ctx.measureText(joined).width <= maxWidth) lines[lines.length - 1] = joined
    else lines.push(word)
  }
  return lines
}

function createCanvasTexture(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { ctx: canvas.getContext('2d')!, texture }
}

export function createBackTexture(movie: Movie) {
  const { ctx, texture } = createCanvasTexture(WIDTH, HEIGHT)
  ctx.fillStyle = '#16171c'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.fillStyle = '#fff'
  ctx.font = 'bold 22px sans-serif'
  const title = wrapText(ctx, movie.title.toUpperCase(), WIDTH - 32)
  title.forEach((line, i) => ctx.fillText(line, 16, 38 + i * 26, WIDTH - 32))

  ctx.fillStyle = '#c4c7cf'
  ctx.font = '15px sans-serif'
  const top = 52 + title.length * 26
  const maxLines = Math.floor((HEIGHT - 60 - top) / 20)
  const lines = wrapText(ctx, movie.overview, WIDTH - 32)
  if (lines.length > maxLines) lines.splice(maxLines - 1, lines.length, '…')
  lines.forEach((line, i) => ctx.fillText(line, 16, top + i * 20, WIDTH - 32))

  // decorative barcode
  ctx.fillStyle = '#fff'
  ctx.fillRect(WIDTH - 112, HEIGHT - 52, 96, 36)
  ctx.fillStyle = '#000'
  for (let x = 0; x < 84; x += 4) ctx.fillRect(WIDTH - 106 + x, HEIGHT - 48, 1 + ((x * 7) % 3), 28)

  return texture
}

export function createSpineTexture(movie: Movie) {
  const { ctx, texture } = createCanvasTexture(64, HEIGHT)
  ctx.fillStyle = '#7d1620'
  ctx.fillRect(0, 0, 64, HEIGHT)
  ctx.translate(32, HEIGHT / 2)
  ctx.rotate(Math.PI / 2)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 24px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(movie.title.toUpperCase(), 0, 0, HEIGHT - 24)
  return texture
}

function drawCover(ctx: CanvasRenderingContext2D, movie: Movie, index: number) {
  const hue = (index * 47) % 360

  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT)
  sky.addColorStop(0, `hsl(${hue}, 65%, 55%)`)
  sky.addColorStop(1, `hsl(${(hue + 60) % 360}, 60%, 14%)`)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  // a simple shape so neighbouring covers look different
  ctx.fillStyle = `hsla(${(hue + 180) % 360}, 80%, 72%, 0.85)`
  ctx.beginPath()
  if (index % 3 === 0) {
    ctx.arc(WIDTH / 2, 140, 70, 0, Math.PI * 2)
  } else if (index % 3 === 1) {
    ctx.moveTo(WIDTH / 2, 60)
    ctx.lineTo(210, 220)
    ctx.lineTo(46, 220)
  } else {
    ctx.rect(70, 70, 116, 150)
  }
  ctx.fill()

  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
  ctx.fillRect(0, 240, WIDTH, HEIGHT - 240)

  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.font = 'bold 32px sans-serif'
  wrapText(ctx, movie.title.toUpperCase(), WIDTH - 24)
    .forEach((line, i) => ctx.fillText(line, WIDTH / 2, 280 + i * 34, WIDTH - 24))

  ctx.font = '20px sans-serif'
  ctx.fillText(movie.year, WIDTH / 2, HEIGHT - 12)
}

// Shows a drawn cover straight away, then swaps in the real poster once it has downloaded
export function createPosterTexture(movie: Movie, index: number, scale = 1) {
  const { ctx, texture } = createCanvasTexture(Math.round(WIDTH * scale), Math.round(HEIGHT * scale))
  ctx.scale(scale, scale)
  drawCover(ctx, movie, index)

  if (movie.posterUrl) {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      ctx.drawImage(image, 0, 0, WIDTH, HEIGHT)
      texture.needsUpdate = true
    }
    image.src = movie.posterUrl
  }

  return texture
}
