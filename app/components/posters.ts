import * as THREE from 'three'
import { isSeries, type Movie, type MovieDetails } from '../lib/movies'
import { SECTION_STYLE, createRandom } from './textures'

const WIDTH = 256
const HEIGHT = 384
// the space drawTitleCard draws in
export const TITLE_CARD = { width: WIDTH, height: HEIGHT }

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word
    if (lines.length && ctx.measureText(joined).width <= maxWidth) lines[lines.length - 1] = joined
    else lines.push(word)
  }
  return lines
}

// writes wrapped lines, ending with … if they don't all fit, and returns the next free y
function drawParagraph(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lineHeight: number, maxLines: number,
) {
  const lines = wrapText(ctx, text, width)
  if (lines.length > maxLines) {
    lines.length = Math.max(maxLines, 0)
    if (lines.length) lines[lines.length - 1] += ' …'
  }
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight, width))
  return y + lines.length * lineHeight
}

function createCanvasTexture(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 16
  return { ctx: canvas.getContext('2d')!, texture }
}

// calls back once the image has downloaded; `failed` runs if it can't be
// how many pictures are still on their way
let pending = 0
export const pendingImages = () => pending

export function loadImage(url: string, done: (image: HTMLImageElement) => void, failed?: () => void) {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  pending++
  const finish = () => {
    pending--
    done(image)
  }
  // decoded in the background first, so drawing it later doesn't stall a frame
  image.onload = () => image.decode().then(finish, finish)
  image.onerror = () => {
    pending--
    failed?.()
  }
  image.src = url
}

// fills the box with the image, trimming what doesn't fit instead of stretching it
function drawCropped(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / image.width, h / image.height)
  const sw = w / scale
  const sh = h / scale
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h)
}

// the cover used when there is no poster; drawn in a 256 x 384 space
export function drawTitleCard(ctx: CanvasRenderingContext2D, movie: Movie, index: number) {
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

// the art under the clear sleeve of the case held in the hand
export function createFrontTexture(movie: Movie, index: number) {
  const { ctx, texture } = createCanvasTexture(780, 1170)
  ctx.scale(780 / WIDTH, 1170 / HEIGHT)
  drawTitleCard(ctx, movie, index)
  if (movie.posterUrl) {
    loadImage(movie.posterUrl.replace('/w342/', '/w780/'), (image) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      drawCropped(ctx, image, 0, 0, 780, 1170)
      drawAwardSeal(ctx, movie)
      texture.needsUpdate = true
    })
  }
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  drawAwardSeal(ctx, movie)
  ctx.restore()
  return texture
}

// the gold seal stuck on the front of award winners
function drawAwardSeal(ctx: CanvasRenderingContext2D, movie: Movie) {
  const count = movie.awards?.length
  if (!count) return
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.translate(660, 120)
  const gold = ctx.createLinearGradient(-90, -90, 90, 90)
  gold.addColorStop(0, '#fff0b0')
  gold.addColorStop(0.5, '#d8a62c')
  gold.addColorStop(1, '#8a6210')
  ctx.fillStyle = gold
  ctx.beginPath()
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2
    const radius = i % 2 ? 92 : 102
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
  }
  ctx.fill()
  ctx.fillStyle = '#2a1c02'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 66px Georgia, serif'
  ctx.fillText(String(count), 0, -16)
  ctx.font = 'bold 19px sans-serif'
  ctx.fillText('ACADEMY', 0, 28)
  ctx.fillText(count === 1 ? 'AWARD' : 'AWARDS', 0, 50)
  ctx.restore()
}

// a code like "BPF-002", always the same for the same movie
export function tapeCode(movie: Movie) {
  const number = [...movie.id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 1000, 7)
  const letters = `${movie.category[0]}${movie.title.replace(/[^a-z]/gi, '').slice(0, 2)}`.toUpperCase()
  return `${letters}-${String(number).padStart(3, '0')}`
}

function drawBarcode(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, seed: number) {
  const random = createRandom(seed + 5)
  ctx.fillStyle = '#fff'
  ctx.fillRect(x, y, width, height)
  ctx.fillStyle = '#000'
  for (let bar = x + 10; bar < x + width - 12;) {
    const thickness = 2 + Math.floor(random() * 4)
    ctx.fillRect(bar, y + 8, thickness, height - 28)
    bar += thickness + 2 + Math.floor(random() * 3)
  }
  ctx.font = '16px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(`0 ${String(seed * 7919).padStart(11, '4').slice(0, 11)}`, x + width / 2, y + height - 6)
  ctx.textAlign = 'left'
}

// back of the sleeve: tagline, stills, story, credits, barcode and the shop's sticker
export function createBackTexture(movie: Movie, details: MovieDetails, index: number) {
  const W = 800
  const H = 1200
  const { ctx, texture } = createCanvasTexture(W, H)
  const photos: (HTMLImageElement | null)[] = [null, null, null]
  const accent = SECTION_STYLE[movie.category].plastic

  const draw = () => {
    const background = ctx.createLinearGradient(0, 0, 0, H)
    background.addColorStop(0, '#26110f')
    background.addColorStop(0.5, '#0d0d11')
    background.addColorStop(1, '#070709')
    ctx.fillStyle = background
    ctx.fillRect(0, 0, W, H)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#ffd23c'
    ctx.font = "italic 900 54px Impact, 'Arial Black', sans-serif"
    let y = drawParagraph(ctx, movie.title.toUpperCase(), W / 2, 78, W - 70, 56, 2)
    if (details.tagline) {
      ctx.fillStyle = '#f1ece0'
      ctx.font = 'italic bold 25px Georgia, serif'
      y = drawParagraph(ctx, details.tagline, W / 2, y, W - 90, 30, 2)
    }

    // one wide still above two smaller ones
    const top = y - 8
    const boxes: [number, number, number, number][] = [[34, top, W - 68, 290], [34, top + 300, 361, 165], [405, top + 300, 361, 165]]
    boxes.forEach(([x, boxY, w, h], i) => {
      const photo = photos[i]
      if (photo) {
        drawCropped(ctx, photo, x, boxY, w, h)
      } else {
        const fill = ctx.createLinearGradient(x, boxY, x + w, boxY + h)
        fill.addColorStop(0, `hsl(${(index * 47 + i * 40) % 360}, 35%, 30%)`)
        fill.addColorStop(1, '#101014')
        ctx.fillStyle = fill
        ctx.fillRect(x, boxY, w, h)
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'
      ctx.lineWidth = 3
      ctx.strokeRect(x, boxY, w, h)
    })

    ctx.textAlign = 'left'
    // award winners list their awards between the stills and the story
    let storyTop = top + 510
    if (movie.awards?.length) {
      ctx.fillStyle = '#ffd96a'
      ctx.font = 'bold 21px Georgia, serif'
      ctx.fillText(`ACADEMY AWARDS \u00b7 ${movie.awards.length} WON`, 40, storyTop)
      ctx.font = '17px sans-serif'
      ctx.fillStyle = '#f2e6c2'
      for (const award of movie.awards.slice(0, 6)) {
        storyTop += 24
        ctx.fillText(`\u2605 ${award.label}: ${award.winner}`, 40, storyTop, W - 80)
      }
      storyTop += 36
    }
    ctx.fillStyle = '#e6e3da'
    ctx.font = '23px Georgia, serif'
    y = drawParagraph(ctx, movie.overview, 40, storyTop, W - 80, 29, Math.floor((945 - storyTop) / 29) + 1)

    ctx.fillStyle = '#ffd23c'
    ctx.font = 'bold 21px sans-serif'
    if (details.cast.length) drawParagraph(ctx, `STARRING ${details.cast.join(' · ').toUpperCase()}`, 40, 982, W - 80, 25, 2)

    // the small, tightly packed credit block printed on real cases
    ctx.fillStyle = '#a9a69d'
    ctx.font = "17px 'Arial Narrow', sans-serif"
    const credits = [
      details.directors.length
        ? `${isSeries(movie) ? 'CREATED' : 'DIRECTED'} BY ${details.directors.join(', ').toUpperCase()}`
        : '',
      details.genres.join(' / ').toUpperCase(),
      [movie.year, details.seasons ? `${details.seasons} SEASONS` : details.runtime ? `${details.runtime} MIN` : '', 'COLOUR', 'WIDESCREEN 2.39:1', 'ENGLISH 5.1'].filter(Boolean).join('  •  '),
    ].filter(Boolean)
    credits.forEach((line, i) => ctx.fillText(line, 40, 1045 + i * 22, W - 80))

    ctx.fillStyle = accent
    ctx.fillRect(0, 1108, W, 92)
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 30px sans-serif'
    ctx.fillText(SECTION_STYLE[movie.category].label, 40, 1165)
    drawBarcode(ctx, 536, 1114, 228, 78, index + 1)

    // the rental shop's sticker, slightly crooked
    ctx.save()
    ctx.translate(262, 1118)
    ctx.rotate(-0.025)
    ctx.fillStyle = '#f4f1e4'
    ctx.fillRect(0, 0, 250, 70)
    ctx.fillStyle = '#17171a'
    ctx.font = 'bold 22px monospace'
    ctx.fillText(tapeCode(movie), 14, 29)
    ctx.font = '17px monospace'
    ctx.fillText('PLEASE REWIND', 14, 55)
    ctx.restore()

    texture.needsUpdate = true
  }

  draw()
  details.photos.slice(0, 3).forEach((url, i) => loadImage(url, (image) => {
    photos[i] = image
    draw()
  }))
  return texture
}

export function createSpineTexture(movie: Movie) {
  const { ctx, texture } = createCanvasTexture(128, 1024)
  ctx.fillStyle = SECTION_STYLE[movie.category].plastic
  ctx.fillRect(0, 0, 128, 1024)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
  ctx.fillRect(12, 110, 104, 800)
  ctx.save()
  ctx.translate(64, 510)
  ctx.rotate(Math.PI / 2)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 56px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(movie.title.toUpperCase(), 0, 0, 760)
  ctx.restore()
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 28px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(movie.year, 64, 965)
  ctx.fillText('DVD', 64, 68)
  return texture
}

export function createDiscTexture(movie: Movie) {
  const { ctx, texture } = createCanvasTexture(512, 512)
  const face = ctx.createConicGradient(0, 256, 256)
  const stops = ['#c9ced6', '#8f98a6', '#e8ecf0', '#a9b6c9', '#d8c9d6', '#8f98a6', '#c9ced6']
  stops.forEach((color, i) => face.addColorStop(i / (stops.length - 1), color))
  ctx.fillStyle = face
  ctx.fillRect(0, 0, 512, 512)
  ctx.fillStyle = '#16161a'
  ctx.textAlign = 'center'
  ctx.font = 'bold 38px sans-serif'
  drawParagraph(ctx, movie.title.toUpperCase(), 256, 100, 300, 42, 2)
  ctx.font = '24px sans-serif'
  ctx.fillText(`${tapeCode(movie)}  ·  ${movie.year}`, 256, 400)
  ctx.fillText('DVD VIDEO', 256, 435)
  return texture
}

// a big shop poster: the movie's art over a gold band with its score
export function createShowcaseTexture(movie: Movie, index: number) {
  const W = 600
  const H = 960
  const ART = 840
  const { ctx, texture } = createCanvasTexture(W, H)

  const draw = (image: HTMLImageElement | null) => {
    if (image) {
      drawCropped(ctx, image, 0, 0, W, ART)
    } else {
      ctx.save()
      ctx.scale(W / WIDTH, ART / HEIGHT)
      drawTitleCard(ctx, movie, index)
      ctx.restore()
    }
    ctx.fillStyle = '#0c0b09'
    ctx.fillRect(0, ART, W, H - ART)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffcf3d'
    ctx.font = "italic 900 58px Impact, 'Arial Black', sans-serif"
    const score = movie.rating === null ? '' : `\u2605 ${movie.rating.toFixed(1)}   `
    ctx.fillText(`${score}TOP RATED`, W / 2, ART + 44, W - 40)
    ctx.fillStyle = '#f1ede2'
    ctx.font = 'bold 28px sans-serif'
    ctx.fillText(movie.title.toUpperCase(), W / 2, ART + 92, W - 40)
    ctx.strokeStyle = '#ffcf3d'
    ctx.lineWidth = 8
    ctx.strokeRect(4, 4, W - 8, H - 8)
    texture.needsUpdate = true
  }

  draw(null)
  if (movie.posterUrl) loadImage(movie.posterUrl.replace('/w342/', '/w500/'), draw)
  return texture
}
