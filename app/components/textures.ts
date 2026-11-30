import * as THREE from 'three'
import type { Category } from '../lib/movies'
import { CABINET_TOP, LOW_BOARDS, ROW_HEIGHTS, CASE } from './dimensions'

// Surface textures drawn in code, so the project needs no image files

// repeatable "random" numbers, so the store looks the same on every visit
export function createRandom(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function createTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 16
  return texture
}

// black rental-store carpet with pale and blue flecks; one tile covers about 1.2 m
export function createFloorTexture() {
  return createTexture(512, 512, (ctx) => {
    const random = createRandom(11)
    ctx.fillStyle = '#191b20'
    ctx.fillRect(0, 0, 512, 512)
    const flecks = ['#3a3e47', '#555a66', '#757a83', '#2c4268', '#0a0b0e', '#939490']
    for (let i = 0; i < 16000; i++) {
      ctx.fillStyle = flecks[Math.floor(random() * flecks.length)]
      const size = 1 + random() * 2.4
      ctx.fillRect(random() * 512, random() * 512, size, size * (0.5 + random()))
    }
  })
}

// one grey square of a suspended ceiling, 0.6 m wide
export function createCeilingTexture() {
  return createTexture(256, 256, (ctx) => {
    const random = createRandom(3)
    ctx.fillStyle = '#8f8e89'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = random() > 0.35 ? 'rgba(45, 44, 40, 0.35)' : 'rgba(210, 208, 200, 0.25)'
      const size = 1 + random() * 2
      ctx.fillRect(random() * 256, random() * 256, size, size)
    }
    // metal grid with a shadow beside it
    ctx.strokeStyle = '#4d4c49'
    ctx.lineWidth = 8
    ctx.strokeRect(0, 0, 256, 256)
    ctx.strokeStyle = '#b9b8b2'
    ctx.lineWidth = 3
    ctx.strokeRect(0, 0, 256, 256)
  })
}

// perforated backing board, 1 m wide and as tall as the cabinet, with soft shade under each shelf
export function createPegboardTexture() {
  const width = 512
  const height = 1280
  const pixels = height / CABINET_TOP
  return createTexture(width, height, (ctx) => {
    ctx.fillStyle = '#77745f'
    ctx.fillRect(0, 0, width, height)
    for (let y = 8; y < height; y += 16) {
      for (let x = 8; x < width; x += 16) {
        ctx.fillStyle = 'rgba(255, 250, 220, 0.2)'
        ctx.beginPath()
        ctx.arc(x, y + 1.2, 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#23221b'
        ctx.beginPath()
        ctx.arc(x, y, 2.8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    const boards = [...LOW_BOARDS, ...ROW_HEIGHTS.map((y) => y - CASE.height / 2), CABINET_TOP]
    for (const board of boards) {
      const top = height - (board - 0.035) * pixels
      const shade = ctx.createLinearGradient(0, top, 0, top + 0.2 * pixels)
      shade.addColorStop(0, 'rgba(0, 0, 0, 0.8)')
      shade.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = shade
      ctx.fillRect(0, top, width, 0.2 * pixels)
    }
  })
}

// printed spine shared by all the decorative stacks; each one is tinted its own colour
export function createStackSpineTexture() {
  return createTexture(64, 512, (ctx) => {
    ctx.fillStyle = '#d8d8d8'
    ctx.fillRect(0, 0, 64, 512)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(10, 18, 44, 40)
    // blocks standing in for the printed title
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
    for (let y = 92; y < 400; y += 22) ctx.fillRect(22, y, 20, 12 + ((y / 22) % 3) * 3)
    ctx.fillStyle = '#222222'
    ctx.fillRect(10, 440, 44, 48)
    ctx.strokeStyle = '#000000'
    ctx.lineWidth = 5
    ctx.strokeRect(0, 0, 64, 512)
  })
}

export const SECTION_STYLE: Record<Category, {
  label: string
  plastic: string
  board: string
  header: string
  text: string[]
  outline: string
}> = {
  action: {
    label: 'ACTION', plastic: '#a50f16', board: '#0b0b0d', header: '#c4561a',
    text: ['#fff3a0', '#ffb01f', '#e0350f'], outline: '#5c0d00',
  },
  comedy: {
    label: 'COMEDY', plastic: '#c18a08', board: '#f2c718', header: '#b8191c',
    text: ['#d81f1f', '#b30f12'], outline: '#fff4c2',
  },
  romance: {
    label: 'ROMANCE', plastic: '#9c1f58', board: '#f4dbe4', header: '#8f2457',
    text: ['#d6256f', '#8d0f45'], outline: '#ffffff',
  },
  horror: {
    label: 'HORROR', plastic: '#4d0b0d', board: '#0a0202', header: '#3d0606',
    text: ['#ff4a3d', '#a50000'], outline: '#2a0000',
  },
  animation: {
    label: 'ANIMATION', plastic: '#1c8a52', board: '#4fc3f0', header: '#1f8fc4',
    text: ['#fff45c', '#ffb300'], outline: '#14315f',
  },
  scifi: {
    label: 'SCI-FI', plastic: '#0f4f96', board: '#05101f', header: '#102f5a',
    text: ['#e2fcff', '#3fd8ff', '#1f74ff'], outline: '#02182e',
  },
  thriller: {
    label: 'THRILLER', plastic: '#3a5660', board: '#e6e4da', header: '#1b3038',
    text: ['#22363d', '#05090a'], outline: '#ffffff',
  },
}

function drawLabel(
  ctx: CanvasRenderingContext2D, category: Category, text: string, x: number, y: number, size: number, maxWidth: number,
) {
  const style = SECTION_STYLE[category]
  const fill = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2)
  style.text.forEach((color, i) => fill.addColorStop(i / Math.max(1, style.text.length - 1), color))
  ctx.font = `italic 900 ${size}px Impact, 'Arial Black', sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = style.outline
  ctx.lineWidth = size / 11
  ctx.strokeText(text, x, y, maxWidth)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y, maxWidth)
}

export function createSignTexture(category: Category, arrow: 'left' | 'right' | null = null) {
  const label = SECTION_STYLE[category].label
  const text = arrow === 'left' ? `◄ ${label}` : arrow === 'right' ? `${label} ►` : label
  return createTexture(1024, 288, (ctx) => {
    ctx.fillStyle = SECTION_STYLE[category].board
    ctx.fillRect(0, 0, 1024, 288)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.lineWidth = 8
    ctx.strokeRect(14, 14, 996, 260)
    drawLabel(ctx, category, text, 512, 150, 170, 940)
  })
}

// the coloured strip along the top of a cabinet, 2.4 m of it per repeat
export function createHeaderTexture(category: Category) {
  return createTexture(1024, 192, (ctx) => {
    const style = SECTION_STYLE[category]
    ctx.fillStyle = style.header
    ctx.fillRect(0, 0, 1024, 192)
    // a framed panel with the section's name, between two plain art panels
    for (const [x, hue] of [[24, 205], [760, 28]]) {
      const art = ctx.createLinearGradient(x, 0, x + 240, 192)
      art.addColorStop(0, `hsl(${hue}, 55%, 35%)`)
      art.addColorStop(1, `hsl(${hue + 40}, 60%, 9%)`)
      ctx.fillStyle = art
      ctx.fillRect(x, 20, 240, 152)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
      for (let i = 0; i < 12; i++) ctx.fillRect(x + 10 + i * 19, 28, 10, 8)
    }
    ctx.fillStyle = style.board
    ctx.fillRect(288, 38, 448, 116)
    drawLabel(ctx, category, style.label, 512, 100, 84, 410)
  })
}

export function createExitTexture() {
  return createTexture(256, 96, (ctx) => {
    ctx.fillStyle = '#140202'
    ctx.fillRect(0, 0, 256, 96)
    ctx.fillStyle = '#ff3b30'
    ctx.font = 'bold 66px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('EXIT', 128, 52)
  })
}
