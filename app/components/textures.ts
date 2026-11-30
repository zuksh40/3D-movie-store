import * as THREE from 'three'
import type { Category } from '../lib/movies'
import { CABINET_TOP, CASE, shelvesOf } from './dimensions'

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
    const shelves = shelvesOf('movies')
    const boards = [...shelves.low, ...shelves.rows.map((y) => y - CASE.height / 2), CABINET_TOP]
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
  // series signs glow like neon tubes
  neon?: boolean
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
  drama: {
    label: 'DRAMA', plastic: '#5b3a86', board: '#efe6d4', header: '#3c2a58',
    text: ['#4b2c73', '#241240'], outline: '#ffffff',
  },
  crime: {
    label: 'CRIME', plastic: '#2b2b30', board: '#e8c21a', header: '#17171a',
    text: ['#17171a', '#000000'], outline: '#fff4b0',
  },
  fantasy: {
    label: 'FANTASY', plastic: '#2f6f5e', board: '#102b25', header: '#1b4a3e',
    text: ['#fff0b8', '#e2b640'], outline: '#08201a',
  },
  adventure: {
    label: 'ADVENTURE', plastic: '#8a5a1c', board: '#f0d59a', header: '#6e4214',
    text: ['#7a3d08', '#3f1c00'], outline: '#fff2d0',
  },
  mystery: {
    label: 'MYSTERY', plastic: '#26385e', board: '#0a1020', header: '#152344',
    text: ['#dbe6ff', '#7f9be0'], outline: '#050914',
  },
  family: {
    label: 'FAMILY', plastic: '#d4641f', board: '#fff3d6', header: '#e8872e',
    text: ['#ff7a1a', '#d43d00'], outline: '#ffffff',
  },
  tv_drama: {
    label: 'DRAMA SERIES', plastic: '#4a2f7a', board: '#140d2b', header: '#1d1440',
    text: ['#f3e2ff', '#c58bff'], outline: '#8b3dff', neon: true,
  },
  tv_comedy: {
    label: 'COMEDY SERIES', plastic: '#a8397c', board: '#1d0a1c', header: '#2c1030',
    text: ['#ffe3f4', '#ff6ec7'], outline: '#ff2fa8', neon: true,
  },
  tv_crime: {
    label: 'CRIME SERIES', plastic: '#7a2238', board: '#1c070c', header: '#2a0d18',
    text: ['#ffd9de', '#ff5470'], outline: '#ff1f4b', neon: true,
  },
  tv_scifi: {
    label: 'SCI-FI SERIES', plastic: '#12607a', board: '#041821', header: '#082a3a',
    text: ['#dbfbff', '#3ee8ff'], outline: '#00c2ff', neon: true,
  },
  tv_animation: {
    label: 'ANIMATED SERIES', plastic: '#2c7a3f', board: '#07190d', header: '#0e2c18',
    text: ['#e6ffe0', '#7dff6b'], outline: '#2ee83a', neon: true,
  },
  tv_action: {
    label: 'ACTION SERIES', plastic: '#a34a14', board: '#1f0d03', header: '#331807',
    text: ['#fff0d6', '#ffa23a'], outline: '#ff7300', neon: true,
  },
  tv_documentary: {
    label: 'DOCUMENTARIES', plastic: '#2f5f73', board: '#07131a', header: '#0f2430',
    text: ['#eafaff', '#9ad8ec'], outline: '#3aa9cf', neon: true,
  },
  tv_mystery: {
    label: 'MYSTERY SERIES', plastic: '#34347a', board: '#0a0a22', header: '#14143a',
    text: ['#e4e4ff', '#9a9aff'], outline: '#5a5aff', neon: true,
  },
  oscar: {
    label: 'ACADEMY AWARDS', plastic: '#a8842f', board: '#120c05', header: '#1a1208',
    text: ['#fff3c4', '#f0c24a', '#a9791b'], outline: '#241803',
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
  if (style.neon) {
    // a thin bright letter inside a wide soft glow
    ctx.font = `700 ${size * 0.82}px 'Trebuchet MS', sans-serif`
    ctx.save()
    ctx.shadowColor = style.outline
    ctx.shadowBlur = size / 3
    ctx.strokeStyle = style.outline
    ctx.lineWidth = size / 16
    ctx.strokeText(text, x, y, maxWidth)
    ctx.strokeText(text, x, y, maxWidth)
    ctx.restore()
  } else {
    ctx.strokeStyle = style.outline
    ctx.lineWidth = size / 11
    ctx.strokeText(text, x, y, maxWidth)
  }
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

// brown wood with the grain running along it
export function createWoodTexture() {
  return createTexture(512, 512, (ctx) => {
    const random = createRandom(7)
    ctx.fillStyle = '#e9d3b4'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 230; i++) {
      const y = random() * 512
      const wave = random() * 2.5
      ctx.strokeStyle = random() > 0.35
        ? `rgba(110, 66, 28, ${0.12 + random() * 0.25})`
        : `rgba(255, 238, 210, ${0.15 + random() * 0.25})`
      ctx.lineWidth = 0.5 + random() * 2.5
      ctx.beginPath()
      // whole sine periods, so the left and right edges meet
      for (let x = 0; x <= 512; x += 16) ctx.lineTo(x, y + Math.sin((x / 512) * Math.PI * 4 + i) * wave)
      ctx.stroke()
    }
  })
}

// deep blue panels with upright slats behind the series shelves
export function createLoungeBackTexture() {
  return createTexture(512, 1024, (ctx) => {
    ctx.fillStyle = '#18204a'
    ctx.fillRect(0, 0, 512, 1024)
    for (let x = 0; x < 512; x += 64) {
      const slat = ctx.createLinearGradient(x, 0, x + 64, 0)
      slat.addColorStop(0, '#0d1230')
      slat.addColorStop(0.5, '#2b3670')
      slat.addColorStop(1, '#0d1230')
      ctx.fillStyle = slat
      ctx.fillRect(x + 6, 0, 52, 1024)
    }
  })
}

// navy lounge carpet with a pattern of linked diamonds
export function createLoungeFloorTexture() {
  return createTexture(512, 512, (ctx) => {
    const random = createRandom(23)
    ctx.fillStyle = '#111634'
    ctx.fillRect(0, 0, 512, 512)
    ctx.lineWidth = 5
    for (let x = 0; x <= 512; x += 128) {
      for (let y = 0; y <= 512; y += 128) {
        ctx.strokeStyle = 'rgba(140, 100, 255, 0.5)'
        ctx.beginPath()
        ctx.moveTo(x, y - 58)
        ctx.lineTo(x + 58, y)
        ctx.lineTo(x, y + 58)
        ctx.lineTo(x - 58, y)
        ctx.closePath()
        ctx.stroke()
        ctx.fillStyle = 'rgba(255, 150, 80, 0.55)'
        ctx.fillRect(x + 58, y + 58, 10, 10)
      }
    }
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(120, 130, 220, 0.22)' : 'rgba(0, 0, 10, 0.4)'
      ctx.fillRect(random() * 512, random() * 512, 2, 2)
    }
  })
}

// dark ceiling with wooden slats
export function createLoungeCeilingTexture() {
  return createTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#121018'
    ctx.fillRect(0, 0, 256, 256)
    for (let x = 8; x < 256; x += 42) {
      ctx.fillStyle = '#6e4a30'
      ctx.fillRect(x, 0, 22, 256)
      ctx.fillStyle = '#8d6342'
      ctx.fillRect(x, 0, 5, 256)
    }
  })
}

export function createRedCarpetTexture() {
  return createTexture(512, 512, (ctx) => {
    const random = createRandom(31)
    ctx.fillStyle = '#7e0b14'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 15000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(215, 40, 52, 0.35)' : 'rgba(45, 0, 5, 0.35)'
      ctx.fillRect(random() * 512, random() * 512, 2.4, 2.4)
    }
  })
}

// folds of burgundy velvet
export function createVelvetTexture() {
  return createTexture(512, 512, (ctx) => {
    for (let x = 0; x < 512; x += 64) {
      const fold = ctx.createLinearGradient(x, 0, x + 64, 0)
      fold.addColorStop(0, '#1c0307')
      fold.addColorStop(0.45, '#6d101f')
      fold.addColorStop(1, '#1c0307')
      ctx.fillStyle = fold
      ctx.fillRect(x, 0, 64, 512)
    }
  })
}

// black coffered ceiling with gold ribs
export function createWinnersCeilingTexture() {
  return createTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#0e0b08'
    ctx.fillRect(0, 0, 256, 256)
    ctx.strokeStyle = '#8a6a22'
    ctx.lineWidth = 10
    ctx.strokeRect(0, 0, 256, 256)
    ctx.strokeStyle = '#3d2f10'
    ctx.lineWidth = 6
    ctx.strokeRect(30, 30, 196, 196)
  })
}

// the lettering over the way into a wing
export function createArchTexture(title: string, subtitle: string, color: string) {
  const texture = createTexture(1024, 220, (ctx) => {
    ctx.fillStyle = '#0a0809'
    ctx.fillRect(0, 0, 1024, 220)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = color
    ctx.shadowBlur = 26
    ctx.fillStyle = color
    ctx.font = "700 108px Georgia, 'Times New Roman', serif"
    ctx.fillText(title, 512, 88, 980)
    ctx.font = "600 40px 'Trebuchet MS', sans-serif"
    ctx.fillText(subtitle, 512, 176, 980)
  })
  return texture
}
